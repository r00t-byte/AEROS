import { pool } from '../db/pool.js';
import { deriveAgeBand } from '../db/validators.js';
import {
  mapBaggageRow,
  mapFlightRow,
  mapGateRow,
  mapMaintenanceRow,
  mapPassengerRow,
  mapRetailRow,
  mapSecurityRow,
  mapStaffRow,
} from '../routes/mappers.js';
import type { DomainEvent, SimulationPatchBundle } from './eventBus.js';

const AIRLINES = [
  { name: 'IndiGo', code: '6E' },
  { name: 'Air India', code: 'AI' },
  { name: 'Vistara', code: 'UK' },
  { name: 'SpiceJet', code: 'SG' },
  { name: 'Akasa Air', code: 'QP' },
  { name: 'Emirates', code: 'EK' },
  { name: 'Qatar Airways', code: 'QR' },
  { name: 'Singapore Airlines', code: 'SQ' },
  { name: 'British Airways', code: 'BA' },
  { name: 'Lufthansa', code: 'LH' },
];

const DOMESTIC_CITIES = ['BOM', 'BLR', 'MAA', 'CCU', 'HYD', 'GOI', 'JAI', 'AMD', 'PNQ', 'COK'];
const INTERNATIONAL_CITIES = ['DXB', 'SIN', 'LHR', 'FRA', 'DOH', 'BKK', 'HKG', 'JFK', 'CDG', 'IST'];
const TERMINALS = ['T1', 'T2', 'T3'];
const GATES = [
  'A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4', 'B5',
  'C1', 'C2', 'C3', 'C4', 'D1', 'D2', 'D3', 'D4', 'D5',
];
const AIRCRAFT_TYPES = ['A320neo', 'A321neo', 'B737-800', 'B787-9', 'A350-900', 'B777-300ER'];
const FIRST_NAMES = ['Aarav', 'Vivaan', 'Aditya', 'Vihaan', 'Arjun', 'Ananya', 'Diya', 'Aadhya', 'Saanvi', 'Myra', 'Ishaan', 'Priya', 'Riya', 'Neha', 'Kabir', 'Rohan'];
const LAST_NAMES = ['Sharma', 'Patel', 'Kumar', 'Singh', 'Reddy', 'Gupta', 'Joshi', 'Verma', 'Mehta', 'Das', 'Iyer', 'Nair', 'Shah', 'Rao', 'Mishra', 'Chopra'];
const NATIONALITIES = ['Indian', 'Indian', 'Indian', 'British', 'German', 'American', 'Emirati', 'Singaporean', 'French'];
const STORES = ['Duty Free Plaza', 'Costa Coffee', 'WHSmith', 'Delhi Deli', 'Electronics Hub', 'Fashion Avenue', 'Burger King', 'Currency Exchange'];
const ITEMS = ['Travel Adapter', 'Perfume', 'Coffee', 'Sandwich', 'Headphones', 'Scarf', 'Chocolate Box', 'Neck Pillow', 'Power Bank'];
const DEFECTS = ['Engine vibration', 'Hydraulic leak', 'Avionics fault', 'Landing gear inspection', 'Cabin pressure check', 'Fuel system check', 'APU malfunction', 'Navigation calibration'];
const COMPONENTS = ['Engine 1', 'Landing Gear', 'Avionics Bay', 'APU', 'Fuel Pump', 'Wing Actuator', 'Cabin Systems'];
const STAFF_ROLES = ['Security Officer', 'Ground Crew', 'Check-in Agent', 'Gate Agent', 'Baggage Handler', 'Maintenance Tech', 'Retail Staff', 'Cleaning Crew', 'ATC Coordinator'];
const DEPARTMENTS = ['Security', 'Ground Operations', 'Passenger Services', 'Maintenance', 'Retail', 'Administration'];
const ASSIGNMENTS = ['Gate Duty', 'Check-in Counter', 'Security Post', 'Ramp Operations', 'Maintenance Bay', 'Retail Floor', 'Coordination'];

let sequence = 0;

function nextId(prefix: string) {
  sequence += 1;
  return `SIM-${prefix}-${Date.now().toString(36).toUpperCase()}-${sequence.toString(36).toUpperCase()}`;
}

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(items: T[]): T {
  return items[randomInt(0, items.length - 1)];
}

function addMinutes(date: Date, minutes: number) {
  return new Date(date.getTime() + minutes * 60_000);
}

function pad(value: number, size = 2) {
  return String(value).padStart(size, '0');
}

function isoDate(date: Date) {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

function flightMeta(date: Date) {
  const hour = date.getUTCHours();
  const timeOfDay = hour < 6 ? 'Night' : hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : hour < 21 ? 'Evening' : 'Night';
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const month = date.getUTCMonth();
  const season = month >= 2 && month <= 4 ? 'Spring' : month >= 5 && month <= 7 ? 'Summer' : month >= 8 && month <= 10 ? 'Autumn' : 'Winter';
  return { timeOfDay, dayOfWeek: days[date.getUTCDay()], season };
}

function event(type: DomainEvent['type'], simTime: Date, title: string, description: string, entityId: string, severity: DomainEvent['severity'] = 'info'): DomainEvent {
  return {
    id: `evt-live-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    type,
    timestamp: simTime.toISOString(),
    severity,
    title,
    description,
    entityId,
    acknowledged: false,
  };
}

function addPatch<K extends keyof SimulationPatchBundle>(patches: SimulationPatchBundle, key: K, item: unknown) {
  const existing = patches[key] as unknown[] | undefined;
  if (existing) {
    existing.push(item);
  } else {
    (patches as Record<string, unknown[]>)[key] = [item];
  }
}

type FlightRow = {
  flight_id: string;
  airline_name: string;
  registration: string;
  gate: string;
  terminal: string;
  scheduled_departure_at: Date;
};

async function pickUpcomingFlight(simTime: Date, windowEnd: Date): Promise<FlightRow | null> {
  const upcoming = await pool.query<FlightRow>(
    `SELECT flight_id, airline_name, registration, gate, terminal, scheduled_departure_at
     FROM flights
     WHERE scheduled_departure_at BETWEEN $1 AND $2
     ORDER BY RANDOM()
     LIMIT 1`,
    [simTime, windowEnd],
  );
  if (upcoming.rows[0]) return upcoming.rows[0];

  const fallback = await pool.query<FlightRow>(
    `SELECT flight_id, airline_name, registration, gate, terminal, scheduled_departure_at
     FROM flights
     ORDER BY RANDOM()
     LIMIT 1`,
  );
  return fallback.rows[0] ?? null;
}

type PassengerRow = {
  passenger_id: string;
  pnr_code: string;
  flight_number: string;
  gate: string;
  first_name: string;
  last_name: string;
};

async function pickRandomPassenger(): Promise<PassengerRow | null> {
  const result = await pool.query<PassengerRow>(
    `SELECT passenger_id, pnr_code, flight_number, gate, first_name, last_name
     FROM passengers
     ORDER BY RANDOM()
     LIMIT 1`,
  );
  return result.rows[0] ?? null;
}

async function createFlight(simTime: Date, windowEnd: Date) {
  const airline = pick(AIRLINES);
  const international = Math.random() < 0.35;
  const destination = pick(international ? INTERNATIONAL_CITIES : DOMESTIC_CITIES);
  const terminal = pick(TERMINALS);
  const gate = pick(GATES);
  const aircraftType = pick(AIRCRAFT_TYPES);
  const registration = `VT-${String.fromCharCode(65 + randomInt(0, 25))}${String.fromCharCode(65 + randomInt(0, 25))}${randomInt(1, 9)}`;
  const durationMinutes = randomInt(65, 300);
  const delayMinutes = Math.random() < 0.22 ? randomInt(5, 75) : 0;

  let scheduledDeparture = addMinutes(simTime, randomInt(20, 180));
  const latestDeparture = new Date(windowEnd.getTime() - 10 * 60_000);
  if (scheduledDeparture > latestDeparture) {
    scheduledDeparture = new Date(latestDeparture.getTime() - randomInt(0, 30) * 60_000);
  }

  const estimatedDeparture = addMinutes(scheduledDeparture, delayMinutes);
  const scheduledArrival = addMinutes(scheduledDeparture, durationMinutes);
  const estimatedArrival = addMinutes(estimatedDeparture, durationMinutes);
  const capacity = randomInt(150, 350);
  const bookedSeats = Math.round(capacity * (0.55 + Math.random() * 0.44));
  const loadFactor = Number(((bookedSeats / capacity) * 100).toFixed(2));
  const { timeOfDay, dayOfWeek, season } = flightMeta(scheduledDeparture);
  const status = scheduledDeparture.getTime() - simTime.getTime() <= 30 * 60_000
    ? 'Boarding'
    : delayMinutes > 0
      ? 'Delayed'
      : 'Scheduled';

  const result = await pool.query(
    `INSERT INTO flights (
      flight_id, airline_name, airline_code, origin, destination,
      scheduled_departure_at, estimated_departure_at, scheduled_arrival_at, estimated_arrival_at,
      aircraft_type, registration, capacity, booked_seats, status, delay_minutes, delay_reason,
      terminal, gate, is_international, distance_km, duration_minutes, updated_at, is_cargo,
      delay_category, load_factor, passenger_count, reliability_score, time_of_day, day_of_week,
      overnight, season, route_type
    ) VALUES (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32
    ) RETURNING *`,
    [
      nextId('FLT'), airline.name, airline.code, 'DEL', destination,
      scheduledDeparture, estimatedDeparture, scheduledArrival, estimatedArrival,
      aircraftType, registration, capacity, bookedSeats, status, delayMinutes, delayMinutes > 0 ? 'Operational' : '',
      terminal, gate, international, durationMinutes * 8, durationMinutes, simTime, false,
      delayMinutes > 0 ? 'Moderate' : 'On-Time', loadFactor, bookedSeats, Number((0.72 + Math.random() * 0.27).toFixed(3)),
      timeOfDay, dayOfWeek, scheduledArrival.getUTCDate() !== scheduledDeparture.getUTCDate(), season,
      international ? 'Long-Haul Intl' : 'Domestic',
    ],
  );

  const flight = mapFlightRow(result.rows[0]);
  return {
    flight,
    event: event(
      'gate:assigned',
      simTime,
      `New flight ${flight.flightId}`,
      `${airline.name} DEL → ${destination} assigned ${terminal}/${gate}`,
      flight.flightId,
    ),
  };
}

async function createPassenger(simTime: Date, windowEnd: Date) {
  const flight = await pickUpcomingFlight(simTime, windowEnd);
  if (!flight) return null;

  const firstName = pick(FIRST_NAMES);
  const lastName = pick(LAST_NAMES);
  const age = randomInt(18, 78);
  const travelClass = Math.random() < 0.72 ? 'Economy' : Math.random() < 0.7 ? 'Business' : 'First';
  const checkInAt = new Date(simTime);
  const boardingAt = addMinutes(checkInAt, randomInt(30, 60));
  const minutesBeforeDeparture = Math.max(0, Math.round((flight.scheduled_departure_at.getTime() - checkInAt.getTime()) / 60_000));

  const result = await pool.query(
    `INSERT INTO passengers (
      passenger_id, profile_id, pnr_code, first_name, last_name, nationality, date_of_birth,
      gender, seat, travel_class, flight_number, check_in_at, boarding_at, gate,
      minutes_before_departure, email, phone, is_special_assistance, status_score,
      is_frequent_flyer, cabin_class, age, age_band
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)
    RETURNING *`,
    [
      nextId('PAX'), `PROFILE-${randomInt(100000, 999999)}`, `PP-****${randomInt(1000, 9999)}`,
      firstName, lastName, pick(NATIONALITIES), `${randomInt(1950, 2006)}-${pad(randomInt(1, 12))}-${pad(randomInt(1, 28))}`,
      Math.random() < 0.5 ? 'M' : 'F', `${randomInt(1, 42)}${String.fromCharCode(65 + randomInt(0, 5))}`, travelClass,
      flight.flight_id, checkInAt, boardingAt, flight.gate, minutesBeforeDeparture,
      `${firstName.toLowerCase()}.${lastName.toLowerCase()}${randomInt(1, 99)}@example.com`,
      `+91-${randomInt(6000000000, 9999999999)}`, Math.random() < 0.05, Number((Math.random() * 100).toFixed(2)),
      Math.random() < 0.3, travelClass, age, deriveAgeBand(age),
    ],
  );

  return mapPassengerRow(result.rows[0]);
}

async function createBaggage(simTime: Date) {
  const passenger = await pickRandomPassenger();
  if (!passenger) return null;

  const stage = pick(['Checked', 'Screening', 'Loading', 'In-Transit']);
  const recordedAt = addMinutes(simTime, randomInt(1, 5));
  const result = await pool.query(
    `INSERT INTO baggage (
      baggage_id, bag_tag, flight_number, passenger_pnr_code, weight_kg, dimensions,
      handling_stage, belt, scanned_at, recorded_at, piece_count, status, is_oversize,
      priority_score, area, handled_at, is_delayed, note
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
    RETURNING *`,
    [
      nextId('BAG'), `DEL${randomInt(100000, 999999)}`, passenger.flight_number, passenger.pnr_code,
      Number((randomInt(50, 320) / 10).toFixed(1)), `${randomInt(40, 80)}x${randomInt(30, 60)}x${randomInt(15, 30)}`,
      stage, `B${randomInt(1, 6)}`, simTime, recordedAt, randomInt(1, 3),
      stage, Math.random() < 0.08, Number((Math.random() * 10).toFixed(2)),
      pick(['Belt 1', 'Belt 2', 'Sorting Area', 'Transfer Area', 'Aircraft Hold']),
      null, false, '',
    ],
  );

  return mapBaggageRow(result.rows[0]);
}

async function createGateEvent(simTime: Date, windowEnd: Date) {
  const flight = await pickUpcomingFlight(simTime, windowEnd);
  if (!flight) return null;

  const eventType = pick(['Assigned', 'Boarding-Start', 'Boarding-End', 'Departure', 'Arrival']);
  const result = await pool.query(
    `INSERT INTO gate_events (
      event_id, flight_number, gate, terminal, event_type, event_at, staff_id,
      duration_minutes, category, is_critical, message, created_at, updated_at, scheduled_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
    RETURNING *`,
    [
      nextId('GATE'), flight.flight_id, flight.gate, flight.terminal, eventType, simTime,
      `STAFF-${randomInt(100, 999)}`, randomInt(2, 45), 'Gate Operations', false,
      `${eventType} recorded for ${flight.flight_id}`, simTime, simTime, simTime,
    ],
  );

  return mapGateRow(result.rows[0]);
}

async function createSecurity(simTime: Date) {
  const passenger = await pickRandomPassenger();
  const flight = await pickUpcomingFlight(simTime, addMinutes(simTime, 240));
  const queuePosition = randomInt(1, 12);
  const waitSeconds = queuePosition * randomInt(12, 30);
  const completedAt = new Date(simTime.getTime() + waitSeconds * 1000);
  const escalated = queuePosition >= 8;

  const result = await pool.query(
    `INSERT INTO security_screening (
      screening_id, pnr_code, passenger_id, queue_position, screening_date,
      checked_in_at, completed_at, clearance_status, alert_note, is_escalated,
      staff_id, checkpoint_scanner, wait_seconds, secondary_screening, prohibited_item,
      shift_id, throughput_per_hour, lane_capacity, processed_count, is_priority_lane,
      terminal, gate
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)
    RETURNING *`,
    [
      nextId('SCR'), passenger?.pnr_code ?? `PP-****${randomInt(1000, 9999)}`,
      passenger?.passenger_id ?? nextId('WALKIN'), queuePosition, simTime,
      simTime, completedAt, escalated ? 'Secondary Screening' : 'Clear',
      escalated ? `Queue position ${queuePosition} escalated` : '', escalated,
      `STAFF-${randomInt(100, 999)}`, `XRAY-${randomInt(1, 4)}`, waitSeconds,
      escalated, false, `SHIFT-${randomInt(1, 30)}`, randomInt(180, 520),
      randomInt(120, 260), randomInt(100, 220), Math.random() < 0.15,
      flight?.terminal ?? pick(TERMINALS), flight?.gate ?? pick(GATES),
    ],
  );

  const security = mapSecurityRow(result.rows[0]);
  return {
    security,
    event: escalated
      ? event('security:queue-spike', simTime, `Queue spike: ${security.terminal}/${security.gate}`, `${security.name} queue #${queuePosition}, ~${Math.round(waitSeconds / 60)}m wait`, security.screeningId, 'warning')
      : null,
  };
}

async function createRetail(simTime: Date) {
  const passenger = await pickRandomPassenger();
  if (!passenger) return null;

  const quantity = randomInt(1, 3);
  const grossAmount = Number((randomInt(150, 9000) * quantity / 10).toFixed(2));
  const discountAmount = Math.random() < 0.25 ? Number((grossAmount * (0.05 + Math.random() * 0.2)).toFixed(2)) : 0;
  const netAmount = Number((grossAmount - discountAmount).toFixed(2));

  const result = await pool.query(
    `INSERT INTO retail_transactions (
      transaction_id, staff_id, store_name, channel, passenger_pnr_code, flight_number,
      purchased_at, item_name, quantity, gross_amount, net_amount, payment_method,
      currency, discount_amount, terminal, location, is_tax_free
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
    RETURNING *`,
    [
      nextId('TX'), `STAFF-${randomInt(100, 999)}`, pick(STORES), pick(['Retail', 'Duty Free', 'F&B']),
      passenger.pnr_code, passenger.flight_number, simTime, pick(ITEMS), quantity,
      grossAmount, netAmount, pick(['Card', 'UPI', 'Cash', 'Wallet']), 'INR', discountAmount,
      pick(TERMINALS), pick(['Departures', 'Security Hold', 'Arrivals', 'Food Court']), Math.random() < 0.2,
    ],
  );

  return mapRetailRow(result.rows[0]);
}

async function createMaintenance(simTime: Date) {
  const flight = await pickUpcomingFlight(simTime, addMinutes(simTime, 240));
  if (!flight) return null;

  const critical = Math.random() < 0.18;
  const result = await pool.query(
    `INSERT INTO maintenance_logs (
      work_order_id, aircraft_registration, flight_number, work_type, asset_id,
      opened_at, closed_at, priority, severity_score, issue_description, component,
      occurrence_count, staff_id, is_deferred, is_critical, note
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
    RETURNING *`,
    [
      nextId('MX'), flight.registration, flight.flight_id, critical ? 'AOG Inspection' : pick(['Pre-flight', 'Post-flight', 'Scheduled']),
      `ASSET-${randomInt(1000, 9999)}`, simTime, null, critical ? 1 : randomInt(2, 5),
      critical ? randomInt(75, 100) : randomInt(10, 70), pick(DEFECTS), pick(COMPONENTS),
      randomInt(1, 3), `TECH-${randomInt(100, 999)}`, false, critical,
      critical ? 'Aircraft grounded pending inspection' : '',
    ],
  );

  const maintenance = mapMaintenanceRow(result.rows[0]);
  return {
    maintenance,
    event: event(
      critical ? 'maintenance:opened' : 'maintenance:opened',
      simTime,
      `Maintenance ${critical ? 'alert' : 'logged'}: ${flight.registration}`,
      `${maintenance.component} · ${maintenance.issueDescription}`,
      maintenance.workOrderId,
      critical ? 'critical' : 'info',
    ),
  };
}

async function createStaffShift(simTime: Date) {
  const firstName = pick(FIRST_NAMES);
  const lastName = pick(LAST_NAMES);
  const shiftEnd = addMinutes(simTime, randomInt(240, 600));
  const result = await pool.query(
    `INSERT INTO staff_shifts (
      staff_id, name, department, role, shift_date, shift_start_at, shift_end_at,
      terminal, gate, assignment_id, skill_level, is_supervisor, note, last_reviewed_at, language
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
    RETURNING *`,
    [
      nextId('STF'), `${firstName} ${lastName}`, pick(DEPARTMENTS), pick(STAFF_ROLES),
      isoDate(simTime), simTime, shiftEnd, pick(TERMINALS), pick(GATES),
      `ASSIGN-${randomInt(1000, 9999)}`, randomInt(1, 10), Math.random() < 0.15,
      'Live simulation shift', isoDate(simTime), pick(['English', 'Hindi', 'English, Hindi']),
    ],
  );

  return mapStaffRow(result.rows[0]);
}

async function advanceBaggageStage(simTime: Date) {
  const stages = ['Checked', 'Screening', 'Loading', 'In-Transit', 'Arrived', 'Claimed'];
  const current = await pool.query<{
    baggage_id: string;
    handling_stage: string;
  }>(
    `SELECT baggage_id, handling_stage FROM baggage
     WHERE is_delayed = FALSE AND handling_stage <> 'Claimed'
     ORDER BY RANDOM() LIMIT 1`,
  );
  const bag = current.rows[0];
  if (!bag) return null;

  const currentIndex = stages.findIndex((stage) => stage.toLowerCase() === bag.handling_stage.toLowerCase());
  const nextStage = stages[Math.min(stages.length - 1, Math.max(0, currentIndex) + 1)];
  const result = await pool.query(
    `UPDATE baggage
     SET handling_stage = $1, status = $1, handled_at = $2, recorded_at = COALESCE(recorded_at, $2)
     WHERE baggage_id = $3
     RETURNING *`,
    [nextStage, simTime, bag.baggage_id],
  );

  return mapBaggageRow(result.rows[0]);
}

export interface LiveOpsResult {
  patches: SimulationPatchBundle;
  events: DomainEvent[];
}

/**
 * Generate the operational rows that "arrive" during one simulation tick.
 * A rotating cadence keeps every module moving: flights are created less
 * often than passenger/security rows, but every tick adds at least one record.
 */
export async function generateLiveOperations(
  simTime: Date,
  windowEnd: Date,
  tickCount: number,
): Promise<LiveOpsResult> {
  const patches: SimulationPatchBundle = {};
  const events: DomainEvent[] = [];

  if (tickCount % 4 === 0) {
    const flight = await createFlight(simTime, windowEnd);
    if (flight) {
      addPatch(patches, 'flights', flight.flight);
      events.push(flight.event);
    }
  }

  if (tickCount % 2 === 0) {
    const passenger = await createPassenger(simTime, windowEnd);
    if (passenger) addPatch(patches, 'passengers', passenger);
  }

  if (tickCount % 3 === 0) {
    const baggage = await createBaggage(simTime);
    if (baggage) addPatch(patches, 'baggage', baggage);
  }

  if (tickCount % 3 === 1) {
    const gateEvent = await createGateEvent(simTime, windowEnd);
    if (gateEvent) addPatch(patches, 'gate', gateEvent);
  }

  if (tickCount % 4 === 1) {
    const security = await createSecurity(simTime);
    if (security) {
      addPatch(patches, 'security', security.security);
      if (security.event) events.push(security.event);
    }
  }

  if (tickCount % 4 === 3) {
    const retail = await createRetail(simTime);
    if (retail) addPatch(patches, 'retail', retail);
  }

  if (tickCount % 5 === 3) {
    const maintenance = await createMaintenance(simTime);
    if (maintenance) {
      addPatch(patches, 'maintenance', maintenance.maintenance);
      events.push(maintenance.event);
    }
  }

  if (tickCount % 8 === 5) {
    const staff = await createStaffShift(simTime);
    if (staff) addPatch(patches, 'staff', staff);
  }

  const baggageProgress = await advanceBaggageStage(simTime);
  if (baggageProgress) addPatch(patches, 'baggage', baggageProgress);

  return { patches, events };
}

/**
 * Keep generated rows bounded during long superfast sessions. Seeded CSV rows
 * are untouched; only the newest N generated rows per module are retained.
 * The caps are count-based so they stay effective at 1x and 120x alike.
 */
export async function pruneSimulatedData() {
  await pool.query(`
    DELETE FROM passengers WHERE passenger_id IN (
      SELECT passenger_id FROM (
        SELECT passenger_id, ROW_NUMBER() OVER (ORDER BY check_in_at DESC NULLS LAST, passenger_id DESC) AS rn
        FROM passengers WHERE passenger_id LIKE 'SIM-PAX-%'
      ) ranked WHERE ranked.rn > 2000
    )`);
  await pool.query(`
    DELETE FROM baggage WHERE baggage_id IN (
      SELECT baggage_id FROM (
        SELECT baggage_id, ROW_NUMBER() OVER (ORDER BY scanned_at DESC NULLS LAST, baggage_id DESC) AS rn
        FROM baggage WHERE baggage_id LIKE 'SIM-BAG-%'
      ) ranked WHERE ranked.rn > 2500
    )`);
  await pool.query(`
    DELETE FROM gate_events WHERE event_id IN (
      SELECT event_id FROM (
        SELECT event_id, ROW_NUMBER() OVER (ORDER BY event_at DESC NULLS LAST, event_id DESC) AS rn
        FROM gate_events WHERE event_id LIKE 'SIM-GATE-%'
      ) ranked WHERE ranked.rn > 1200
    )`);
  await pool.query(`
    DELETE FROM security_screening WHERE screening_id IN (
      SELECT screening_id FROM (
        SELECT screening_id, ROW_NUMBER() OVER (ORDER BY screening_date DESC NULLS LAST, screening_id DESC) AS rn
        FROM security_screening WHERE screening_id LIKE 'SIM-SCR-%'
      ) ranked WHERE ranked.rn > 1500
    )`);
  await pool.query(`
    DELETE FROM retail_transactions WHERE transaction_id IN (
      SELECT transaction_id FROM (
        SELECT transaction_id, ROW_NUMBER() OVER (ORDER BY purchased_at DESC NULLS LAST, transaction_id DESC) AS rn
        FROM retail_transactions WHERE transaction_id LIKE 'SIM-TX-%'
      ) ranked WHERE ranked.rn > 1500
    )`);
  await pool.query(`
    DELETE FROM maintenance_logs WHERE work_order_id IN (
      SELECT work_order_id FROM (
        SELECT work_order_id, ROW_NUMBER() OVER (ORDER BY opened_at DESC NULLS LAST, work_order_id DESC) AS rn
        FROM maintenance_logs WHERE work_order_id LIKE 'SIM-MX-%'
      ) ranked WHERE ranked.rn > 600
    )`);
  await pool.query(`
    DELETE FROM staff_shifts WHERE staff_id IN (
      SELECT staff_id FROM (
        SELECT staff_id, ROW_NUMBER() OVER (ORDER BY shift_start_at DESC NULLS LAST, staff_id DESC) AS rn
        FROM staff_shifts WHERE staff_id LIKE 'SIM-STF-%'
      ) ranked WHERE ranked.rn > 400
    )`);
  await pool.query(`
    DELETE FROM flights WHERE flight_id IN (
      SELECT flight_id FROM (
        SELECT flight_id, ROW_NUMBER() OVER (ORDER BY scheduled_departure_at DESC NULLS LAST, flight_id DESC) AS rn
        FROM flights WHERE flight_id LIKE 'SIM-FLT-%'
      ) ranked WHERE ranked.rn > 600
    )`);
  await pool.query(`
    DELETE FROM domain_events WHERE id IN (
      SELECT id FROM (
        SELECT id, ROW_NUMBER() OVER (ORDER BY created_at DESC, id DESC) AS rn
        FROM domain_events
      ) ranked WHERE ranked.rn > 1000
    )`);
}
