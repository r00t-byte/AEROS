import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool.js';
import { simulationEngine } from '../simulation/engine.js';
import { eventBus, onSimulationTick, type DomainEvent } from '../simulation/eventBus.js';
import {
  mapBaggageRow,
  mapFlightRow,
  mapGateRow,
  mapMaintenanceRow,
  mapPassengerRow,
  mapRetailRow,
  mapSecurityRow,
  mapStaffRow,
} from './mappers.js';

export const apiRouter = Router();

async function fetchFlights() {
  const { rows } = await pool.query(`
    SELECT * FROM flights ORDER BY scheduled_departure_at ASC
  `);
  return rows.map(mapFlightRow);
}

async function fetchPassengers() {
  const { rows } = await pool.query(`SELECT * FROM passengers`);
  return rows.map(mapPassengerRow);
}

async function fetchBaggage() {
  const { rows } = await pool.query(`SELECT * FROM baggage`);
  return rows.map(mapBaggageRow);
}

async function fetchGate() {
  const { rows } = await pool.query(`SELECT * FROM gate_events ORDER BY event_at DESC`);
  return rows.map(mapGateRow);
}

async function fetchSecurity() {
  const { rows } = await pool.query(`SELECT * FROM security_screening ORDER BY screening_date DESC`);
  return rows.map(mapSecurityRow);
}

async function fetchMaintenance() {
  const { rows } = await pool.query(`SELECT * FROM maintenance_logs ORDER BY opened_at DESC`);
  return rows.map(mapMaintenanceRow);
}

async function fetchRetail() {
  const { rows } = await pool.query(`SELECT * FROM retail_transactions ORDER BY purchased_at DESC`);
  return rows.map(mapRetailRow);
}

async function fetchStaff() {
  const { rows } = await pool.query(`SELECT * FROM staff_shifts`);
  return rows.map(mapStaffRow);
}

async function fetchDomainEvents(limit = 50): Promise<DomainEvent[]> {
  const { rows } = await pool.query(
    `SELECT id, type, timestamp, severity, title, description, entity_id, acknowledged
     FROM domain_events
     ORDER BY created_at DESC
     LIMIT $1`,
    [limit],
  );
  return rows.map((r: any) => ({
    id: r.id,
    type: r.type,
    timestamp: r.timestamp instanceof Date ? r.timestamp.toISOString() : String(r.timestamp),
    severity: r.severity,
    title: r.title,
    description: r.description,
    entityId: r.entity_id,
    acknowledged: r.acknowledged,
  }));
}

apiRouter.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'postgresql', simulation: simulationEngine.getState() });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err instanceof Error ? err.message : 'DB error' });
  }
});

apiRouter.get('/airport-data', async (_req, res, next) => {
  try {
    const [flights, passengers, baggage, gate, security, maintenance, retail, staff] = await Promise.all([
      fetchFlights(),
      fetchPassengers(),
      fetchBaggage(),
      fetchGate(),
      fetchSecurity(),
      fetchMaintenance(),
      fetchRetail(),
      fetchStaff(),
    ]);
    res.json({ flights, passengers, baggage, gate, security, maintenance, retail, staff });
  } catch (err) {
    next(err);
  }
});

apiRouter.get('/flights', async (_req, res, next) => {
  try { res.json(await fetchFlights()); } catch (err) { next(err); }
});
apiRouter.get('/passengers', async (_req, res, next) => {
  try { res.json(await fetchPassengers()); } catch (err) { next(err); }
});
apiRouter.get('/baggage', async (_req, res, next) => {
  try { res.json(await fetchBaggage()); } catch (err) { next(err); }
});
apiRouter.get('/gate', async (_req, res, next) => {
  try { res.json(await fetchGate()); } catch (err) { next(err); }
});
apiRouter.get('/security', async (_req, res, next) => {
  try { res.json(await fetchSecurity()); } catch (err) { next(err); }
});
apiRouter.get('/maintenance', async (_req, res, next) => {
  try { res.json(await fetchMaintenance()); } catch (err) { next(err); }
});
apiRouter.get('/retail', async (_req, res, next) => {
  try { res.json(await fetchRetail()); } catch (err) { next(err); }
});
apiRouter.get('/staff', async (_req, res, next) => {
  try { res.json(await fetchStaff()); } catch (err) { next(err); }
});

apiRouter.get('/audit', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT dataset_name, total_rows, inserted_rows, sanitized_rows, rejected_rows, issues, migrated_at FROM data_validation_audit ORDER BY id ASC',
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

apiRouter.get('/simulation/status', async (_req, res, next) => {
  try {
    const events = await fetchDomainEvents(50);
    res.json({ simulation: simulationEngine.getState(), events });
  } catch (err) {
    next(err);
  }
});

apiRouter.post('/simulation/toggle', async (_req, res, next) => {
  try {
    const simulation = await simulationEngine.toggle();
    res.json({ simulation });
  } catch (err) {
    next(err);
  }
});

apiRouter.post('/simulation/speed', async (req, res, next) => {
  try {
    const parsed = z.object({ speed: z.number().min(1).max(240) }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid speed multiplier (must be 1..240)' });
      return;
    }
    const simulation = await simulationEngine.setSpeed(parsed.data.speed);
    res.json({ simulation });
  } catch (err) {
    next(err);
  }
});

apiRouter.post('/simulation/reset', async (_req, res, next) => {
  try {
    const simulation = await simulationEngine.reset();
    res.json({ simulation });
  } catch (err) {
    next(err);
  }
});

apiRouter.post('/events/:id/acknowledge', async (req, res, next) => {
  try {
    await pool.query('UPDATE domain_events SET acknowledged = TRUE WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

apiRouter.post('/events/acknowledge-all', async (_req, res, next) => {
  try {
    await pool.query('UPDATE domain_events SET acknowledged = TRUE WHERE acknowledged = FALSE');
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

apiRouter.get('/simulation/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const sendPayload = (type: string, payload: unknown) => {
    if (res.writableEnded) return;
    res.write(`event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`);
  };

  // Initial snapshot for reconnecting clients.
  sendPayload('status', { simulation: simulationEngine.getState() });

  // Every simulation tick carries the incremental rows that changed, so all
  // modules can update in real time without re-downloading the full dataset.
  const unsubscribeTicks = onSimulationTick((payload) => {
    sendPayload('tick', payload);
  });

  const unsubscribeEvents = eventBus.on('*', (evt) => {
    sendPayload('domain_event', evt);
  });

  // Lightweight keepalive; real state updates arrive with each tick.
  const heartbeat = setInterval(() => {
    sendPayload('heartbeat', { simulation: simulationEngine.getState() });
  }, 5000);

  req.on('close', () => {
    unsubscribeTicks();
    unsubscribeEvents();
    clearInterval(heartbeat);
  });
});
