import { pool } from '../db/pool.js';
import { seedDatabase } from '../db/seed.js';
import { emitSimulationTick, eventBus, type DomainEvent, type SimulationPatchBundle } from './eventBus.js';
import { generateLiveOperations, pruneSimulatedData } from './liveOps.js';
import {
  mapBaggageRow,
  mapFlightRow,
  mapMaintenanceRow,
  mapSecurityRow,
} from '../routes/mappers.js';

// The reference dashboard advances speed * 1000 ms of simulated time per
// tick and ticks every `1000 / sqrt(speed)` ms. We keep that cadence but add
// a small time boost so 1x still visibly progresses (the clock moves, flights
// board and depart) instead of crawling in real time.
const BASE_SIM_SECONDS_PER_TICK = Math.max(1, Number(process.env.SIMULATION_BASE_SECONDS || 10));
const PRUNE_EVERY_TICKS = 60;

export interface SimulationStateSnapshot {
  simTime: string;
  startTime: string;
  endTime: string;
  speed: number; // default: 1 (1x real-time)
  running: boolean;
  tickCount: number;
}

function addPatch<K extends keyof SimulationPatchBundle>(patches: SimulationPatchBundle, key: K, item: unknown) {
  const existing = patches[key] as unknown[] | undefined;
  if (existing) {
    existing.push(item);
  } else {
    (patches as Record<string, unknown[]>)[key] = [item];
  }
}

class SimulationEngine {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private isTicking = false;
  private resetting = false;
  private state: SimulationStateSnapshot = {
    simTime: new Date('2024-11-11T06:00:00Z').toISOString(),
    startTime: new Date('2024-11-11T00:00:00Z').toISOString(),
    endTime: new Date('2024-11-11T23:59:00Z').toISOString(),
    speed: Number(process.env.SIMULATION_DEFAULT_SPEED || 1),
    running: true,
    tickCount: 0,
  };

  async init(): Promise<void> {
    try {
      const res = await pool.query<{
        sim_time: Date;
        start_time: Date;
        end_time: Date;
        speed: number;
        running: boolean;
        tick_count: string;
      }>('SELECT sim_time, start_time, end_time, speed, running, tick_count FROM simulation_state WHERE id = 1');

      if (res.rows[0]) {
        const row = res.rows[0];
        this.state = {
          simTime: row.sim_time.toISOString(),
          startTime: row.start_time.toISOString(),
          endTime: row.end_time.toISOString(),
          speed: row.speed || 1,
          running: row.running,
          tickCount: Number(row.tick_count),
        };
      }
    } catch (err) {
      console.warn('[Simulation] init skipped:', err instanceof Error ? err.message : err);
    }

    if (this.state.running) {
      this.scheduleNextTick();
    }
  }

  getState(): SimulationStateSnapshot {
    return { ...this.state };
  }

  private scheduleNextTick(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (!this.state.running || this.resetting) return;

    // Ported from AirportOpsDashboard App.tsx:
    // Faster speed = shorter interval between ticks, bounded >= 100ms
    const interval = Math.max(100, Math.round(1000 / Math.sqrt(Math.max(1, this.state.speed))));
    this.timer = setTimeout(() => {
      void this.tick().finally(() => {
        if (this.state.running && !this.resetting) {
          this.scheduleNextTick();
        }
      });
    }, interval);
  }

  async setRunning(running: boolean): Promise<SimulationStateSnapshot> {
    this.state.running = running;
    await pool.query(
      'UPDATE simulation_state SET running = $1, updated_at = NOW() WHERE id = 1',
      [running],
    );
    if (running) {
      this.scheduleNextTick();
    } else if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    emitSimulationTick({ simulation: this.getState(), patches: {} });
    return this.getState();
  }

  async toggle(): Promise<SimulationStateSnapshot> {
    return this.setRunning(!this.state.running);
  }

  async setSpeed(speed: number): Promise<SimulationStateSnapshot> {
    const safeSpeed = Math.max(1, Math.min(240, Math.round(speed)));
    this.state.speed = safeSpeed;
    await pool.query(
      'UPDATE simulation_state SET speed = $1, updated_at = NOW() WHERE id = 1',
      [safeSpeed],
    );
    if (this.state.running) {
      this.scheduleNextTick();
    }
    emitSimulationTick({ simulation: this.getState(), patches: {} });
    return this.getState();
  }

  async reset(): Promise<SimulationStateSnapshot> {
    const wasRunning = this.state.running;
    this.resetting = true;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    // Wait for a tick that is already talking to PostgreSQL; truncating tables
    // underneath it would otherwise produce noisy FK/connection errors.
    const waitUntil = Date.now() + 5000;
    while (this.isTicking && Date.now() < waitUntil) {
      await new Promise((resolve) => setTimeout(resolve, 25));
    }

    try {
      await seedDatabase({ force: true });
      await this.init();
    } finally {
      this.resetting = false;
    }

    if (wasRunning) {
      this.scheduleNextTick();
    } else {
      await this.setRunning(false);
    }

    // Tell every connected client to drop locally merged rows and resync.
    emitSimulationTick({
      simulation: this.getState(),
      patches: {},
      reset: true,
    });
    return this.getState();
  }

  private async recordEvent(evt: DomainEvent): Promise<void> {
    await pool.query(
      `INSERT INTO domain_events (id, type, timestamp, severity, title, description, entity_id, acknowledged)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (id) DO NOTHING`,
      [evt.id, evt.type, evt.timestamp, evt.severity, evt.title, evt.description, evt.entityId, evt.acknowledged],
    );
    eventBus.emit(evt);
  }

  async tick(): Promise<void> {
    if (!this.state.running || this.isTicking || this.resetting) return;
    this.isTicking = true;

    try {
      const currentSimMs = new Date(this.state.simTime).getTime();
      const startMs = new Date(this.state.startTime).getTime();
      const endMs = new Date(this.state.endTime).getTime();

      // Advance simulated time. Ported from AirportOpsDashboard useStore.ts
      // (speed * 1000 ms per tick) with a demo-friendly base multiplier.
      let nextTime = new Date(currentSimMs + this.state.speed * 1000 * BASE_SIM_SECONDS_PER_TICK);
      if (nextTime.getTime() > endMs) {
        nextTime = new Date(startMs);
      }

      this.state.simTime = nextTime.toISOString();
      this.state.tickCount += 1;

      await pool.query(
        'UPDATE simulation_state SET sim_time = $1, tick_count = $2, updated_at = NOW() WHERE id = 1',
        [nextTime, this.state.tickCount],
      );

      const patches: SimulationPatchBundle = {};

      // 1. Flight status transitions for flights in the active window.
      // Only inspect flights whose departure/arrival is near the current
      // simulated time so this stays fast while the day loops at 120x.
      const flightsRes = await pool.query<{
        flight_id: string;
        airline_name: string;
        origin: string;
        destination: string;
        scheduled_departure_at: Date;
        estimated_departure_at: Date;
        estimated_arrival_at: Date;
        status: string;
        delay_minutes: number;
        gate: string;
        terminal: string;
      }>(
        `SELECT flight_id, airline_name, origin, destination, scheduled_departure_at,
                estimated_departure_at, estimated_arrival_at, status, delay_minutes, gate, terminal
         FROM flights
         WHERE status NOT IN ('Cancelled', 'Arrived')
           AND estimated_departure_at <= $1::timestamptz + INTERVAL '6 hours'
           AND estimated_arrival_at >= $1::timestamptz - INTERVAL '6 hours'`,
        [nextTime],
      );

      for (const f of flightsRes.rows) {
        const schedDep = f.scheduled_departure_at;
        const estDep = f.estimated_departure_at;
        const estArr = f.estimated_arrival_at;

        let newStatus = f.status;
        if (nextTime >= estArr) {
          newStatus = 'Arrived';
        } else if (nextTime >= estDep && nextTime < estArr) {
          newStatus = 'Departed';
        } else if (nextTime >= new Date(estDep.getTime() - 30 * 60_000) && nextTime < estDep) {
          newStatus = 'Boarding';
        } else if (f.delay_minutes > 0 && nextTime >= schedDep && nextTime < estDep) {
          newStatus = 'Delayed';
        } else if (nextTime < schedDep) {
          newStatus = 'Scheduled';
        }

        if (newStatus !== f.status) {
          const updated = await pool.query(
            'UPDATE flights SET status = $1, updated_at = $2 WHERE flight_id = $3 RETURNING *',
            [newStatus, nextTime, f.flight_id],
          );
          if (updated.rows[0]) addPatch(patches, 'flights', mapFlightRow(updated.rows[0]));

          await this.recordEvent({
            id: `evt-flt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            type:
              newStatus === 'Delayed'
                ? 'flight:delayed'
                : newStatus === 'Departed'
                  ? 'flight:departed'
                  : newStatus === 'Arrived'
                    ? 'flight:arrived'
                    : 'flight:status-change',
            timestamp: nextTime.toISOString(),
            severity: newStatus === 'Delayed' ? 'warning' : 'info',
            title: `${f.flight_id} → ${newStatus}`,
            description: `${f.airline_name} ${f.origin} → ${f.destination} at ${f.terminal}/${f.gate}${f.delay_minutes > 0 ? ` (${f.delay_minutes}m delay)` : ''}`,
            entityId: f.flight_id,
            acknowledged: false,
          });
        }
      }

      // 2. Stochastic flight delay / recovery simulation
      if (Math.random() < 0.04) {
        const randFlight = await pool.query<{
          flight_id: string;
          airline_name: string;
          origin: string;
          destination: string;
          delay_minutes: number;
          gate: string;
          terminal: string;
          estimated_departure_at: Date;
          estimated_arrival_at: Date;
        }>(
          `SELECT flight_id, airline_name, origin, destination, delay_minutes, gate, terminal,
                  estimated_departure_at, estimated_arrival_at
           FROM flights
           WHERE status NOT IN ('Arrived', 'Cancelled')
           ORDER BY RANDOM() LIMIT 1`,
        );
        const f = randFlight.rows[0];
        if (f) {
          const addedDelay = 5 + Math.floor(Math.random() * 20);
          const nextDelay = Math.min(180, f.delay_minutes + addedDelay);
          const nextEstDep = new Date(f.estimated_departure_at.getTime() + addedDelay * 60_000);
          const nextEstArr = new Date(f.estimated_arrival_at.getTime() + addedDelay * 60_000);
          const updated = await pool.query(
            `UPDATE flights
             SET delay_minutes = $1, delay_category = 'Moderate', status = 'Delayed',
                 estimated_departure_at = $2, estimated_arrival_at = $3, updated_at = $4
             WHERE flight_id = $5
             RETURNING *`,
            [nextDelay, nextEstDep, nextEstArr, nextTime, f.flight_id],
          );
          if (updated.rows[0]) addPatch(patches, 'flights', mapFlightRow(updated.rows[0]));

          await this.recordEvent({
            id: `evt-dly-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            type: 'flight:delayed',
            timestamp: nextTime.toISOString(),
            severity: 'warning',
            title: `${f.flight_id} delayed +${addedDelay}m`,
            description: `${f.airline_name} ${f.origin} → ${f.destination} (${f.terminal}/${f.gate}, total ${nextDelay}m)`,
            entityId: f.flight_id,
            acknowledged: false,
          });
        }
      }

      // 3. Random security queue spike
      if (Math.random() < 0.03) {
        const secRes = await pool.query<{
          screening_id: string;
          pnr_code: string;
          queue_position: number;
          gate: string;
          terminal: string;
          wait_seconds: number;
        }>(
          `SELECT screening_id, pnr_code, queue_position, gate, terminal, wait_seconds
           FROM security_screening ORDER BY RANDOM() LIMIT 1`,
        );
        const ss = secRes.rows[0];
        if (ss) {
          const nextQueue = Math.min(12, (ss.queue_position ?? 0) + 2);
          const escalate = nextQueue >= 7;
          const updated = await pool.query(
            `UPDATE security_screening
             SET queue_position = $1, is_escalated = $2, wait_seconds = $3
             WHERE screening_id = $4
             RETURNING *`,
            [nextQueue, escalate, ss.wait_seconds + 30, ss.screening_id],
          );
          if (updated.rows[0]) addPatch(patches, 'security', mapSecurityRow(updated.rows[0]));

          if (escalate || nextQueue >= 5) {
            await this.recordEvent({
              id: `evt-sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              type: 'security:queue-spike',
              timestamp: nextTime.toISOString(),
              severity: escalate ? 'critical' : 'warning',
              title: `Queue spike: ${ss.terminal}/${ss.gate}`,
              description: `${ss.pnr_code} queue #${nextQueue}, ~${Math.round((ss.wait_seconds + 30) / 60)}m wait`,
              entityId: ss.screening_id,
              acknowledged: false,
            });
          }
        }
      }

      // 4. Random baggage mishandling / delay
      if (Math.random() < 0.02) {
        const bagRes = await pool.query<{
          baggage_id: string;
          bag_tag: string;
          flight_number: string;
          area: string;
        }>(
          `SELECT baggage_id, bag_tag, flight_number, area
           FROM baggage WHERE is_delayed = FALSE ORDER BY RANDOM() LIMIT 1`,
        );
        const bag = bagRes.rows[0];
        if (bag) {
          const updated = await pool.query(
            `UPDATE baggage SET is_delayed = TRUE, status = 'Delayed', handled_at = $1
             WHERE baggage_id = $2
             RETURNING *`,
            [nextTime, bag.baggage_id],
          );
          if (updated.rows[0]) addPatch(patches, 'baggage', mapBaggageRow(updated.rows[0]));

          await this.recordEvent({
            id: `evt-bag-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: 'bag:mishandled',
            timestamp: nextTime.toISOString(),
            severity: 'critical',
            title: `Bag ${bag.bag_tag} delayed`,
            description: `Flight ${bag.flight_number} — held at ${bag.area}`,
            entityId: bag.baggage_id,
            acknowledged: false,
          });
        }
      }

      // 5. Random maintenance alert / resolution
      if (Math.random() < 0.015) {
        const maintRes = await pool.query<{
          work_order_id: string;
          aircraft_registration: string;
          issue_description: string;
          component: string;
          is_critical: boolean;
        }>(
          `SELECT work_order_id, aircraft_registration, issue_description, component, is_critical
           FROM maintenance_logs ORDER BY RANDOM() LIMIT 1`,
        );
        const ml = maintRes.rows[0];
        if (ml) {
          const nextCritical = !ml.is_critical;
          const updated = await pool.query(
            `UPDATE maintenance_logs
             SET is_critical = $1, priority = $2, closed_at = CASE WHEN $1 THEN NULL ELSE $3::timestamptz END
             WHERE work_order_id = $4
             RETURNING *`,
            [nextCritical, nextCritical ? 1 : 5, nextTime, ml.work_order_id],
          );
          if (updated.rows[0]) addPatch(patches, 'maintenance', mapMaintenanceRow(updated.rows[0]));

          await this.recordEvent({
            id: `evt-mx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: nextCritical ? 'maintenance:opened' : 'maintenance:resolved',
            timestamp: nextTime.toISOString(),
            severity: nextCritical ? 'critical' : 'info',
            title: `Maintenance ${nextCritical ? 'Alert' : 'Cleared'}: ${ml.aircraft_registration}`,
            description: `${ml.component} · ${ml.issue_description}`,
            entityId: ml.work_order_id,
            acknowledged: false,
          });
        }
      }

      // 6. Create the new operational rows that "arrive" during this tick so
      // every module keeps receiving fresh entries at any speed.
      const live = await generateLiveOperations(nextTime, new Date(endMs), this.state.tickCount);
      for (const [key, rows] of Object.entries(live.patches) as Array<[keyof SimulationPatchBundle, unknown[]]>) {
        if (!rows || rows.length === 0) continue;
        const existing = patches[key] as unknown[] | undefined;
        if (existing) {
          existing.push(...rows);
        } else {
          (patches as Record<string, unknown[]>)[key] = [...rows];
        }
      }
      for (const evt of live.events) {
        await this.recordEvent(evt);
      }

      // 7. Keep generated data bounded during long accelerated sessions.
      if (this.state.tickCount % PRUNE_EVERY_TICKS === 0) {
        await pruneSimulatedData();
      }

      // 8. Push the incremental rows to every connected client.
      emitSimulationTick({
        simulation: this.getState(),
        patches,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (this.state.tickCount % 50 === 1 || /ECONNREFUSED|timeout exceeded|terminating connection|Connection terminated/i.test(message)) {
        console.warn('[Simulation Tick Error]', message);
      }
    } finally {
      this.isTicking = false;
    }
  }
}

export const simulationEngine = new SimulationEngine();
