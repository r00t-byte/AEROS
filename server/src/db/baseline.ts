// ===== Generated airport baseline =====
// The simulation no longer boots from the CSV "fallback" dataset. Instead it
// starts from a deterministic, purpose-built airport day that looks like real
// operations: a believable schedule, manifests, queues, retail activity and
// staffing. The CSV files remain available to the frontend only as an offline
// fallback when the backend is unreachable.

import type { PoolClient } from 'pg';
import { pool } from './pool.js';
import { deriveAgeBand } from './validators.js';

export const BASELINE_VERSION = 'generated-baseline-v1';

// Stored in seed_meta so shape changes automatically regenerate the dataset.
export const BASELINE_SCHEMA_VERSION = `${BASELINE_VERSION}:medium-v3`;

// ₹92,58,145 – keeps the dashboard opening at the same "busy airport" retail
// level the app had before, but backed by believable transactions.
const TARGET_RETAIL_REVENUE = 9_258_145;

export interface DatasetSummary {
  total: number;
  inserted: number;
  sanitized: number;
  rejected: number;
}

export type BaselineSummary = Record<string, DatasetSummary>;

// ---------------------------------------------------------------------------
// Deterministic randomness
// ---------------------------------------------------------------------------

type Random = {
  next: () => number;
  int: (min: number, max: number) => number;
  pick: <T>(items: readonly T[]) => T;
  chance: (probability: number) => boolean;
  weighted: <T>(entries: ReadonlyArray<readonly [T, number]>) => T;
};

function hashSeed(input: string): number {
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createRandom(seedText: string): Random {
  let state = hashSeed(seedText);
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const int = (min: number, max: number) => Math.floor(next() * (max - min + 1)) + min;
  const pick = <T>(items: readonly T[]): T => items[int(0, items.length - 1)];
  const chance = (probability: number) => next() < probability;
  const weighted = <T>(entries: ReadonlyArray<readonly [T, number]>): T => {
    const total = entries.reduce((sum, entry) => sum + entry[1], 0);
    let threshold = next() * total;
    for (const entry of entries) {
      threshold -= entry[1];
      if (threshold <= 0) return entry[0];
    }
    return entries[entries.length - 1][0];
  };

  return { next, int, pick, chance, weighted };
}

// ---------------------------------------------------------------------------
// Date / label helpers
// ---------------------------------------------------------------------------

function startOfUtcDay(base: Date, offsetDays = 0): Date {
  return new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + offsetDays));
}

function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

function pad(value: number, size = 2): string {
  return String(value).padStart(size, '0');
}

function isoDay(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

function timeOfDayLabel(date: Date): string {
  const hour = date.getUTCHours();
  return hour < 6 ? 'Night' : hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : hour < 21 ? 'Evening' : 'Night';
}

function dayOfWeekLabel(date: Date): string {
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getUTCDay()];
}

function seasonLabel(date: Date): string {
  const month = date.getUTCMonth();
  if (month >= 2 && month <= 4) return 'Spring';
  if (month >= 5 && month <= 7) return 'Summer';
  if (month >= 8 && month <= 10) return 'Autumn';
  return 'Winter';
}

function shiftLabel(date: Date): string {
  const hour = date.getUTCHours();
  return hour < 8 ? 'SHIFT-A' : hour < 16 ? 'SHIFT-B' : 'SHIFT-C';
}

// ---------------------------------------------------------------------------
// Realistic reference data
// ---------------------------------------------------------------------------

type Airline = {
  code: string;
  name: string;
  lowCost: boolean;
  international: boolean;
  registrationPrefix: string;
};

const INDIGO: Airline = { code: '6E', name: 'IndiGo', lowCost: true, international: true, registrationPrefix: 'VT-' };
const SPICEJET: Airline = { code: 'SG', name: 'SpiceJet', lowCost: true, international: false, registrationPrefix: 'VT-' };
const AKASA: Airline = { code: 'QP', name: 'Akasa Air', lowCost: true, international: false, registrationPrefix: 'VT-' };
const AIR_INDIA: Airline = { code: 'AI', name: 'Air India', lowCost: false, international: true, registrationPrefix: 'VT-' };
const VISTARA: Airline = { code: 'UK', name: 'Vistara', lowCost: false, international: true, registrationPrefix: 'VT-' };
const EMIRATES: Airline = { code: 'EK', name: 'Emirates', lowCost: false, international: true, registrationPrefix: 'A6-' };
const QATAR: Airline = { code: 'QR', name: 'Qatar Airways', lowCost: false, international: true, registrationPrefix: 'A7-' };
const SINGAPORE: Airline = { code: 'SQ', name: 'Singapore Airlines', lowCost: false, international: true, registrationPrefix: '9V-' };
const BRITISH: Airline = { code: 'BA', name: 'British Airways', lowCost: false, international: true, registrationPrefix: 'G-' };
const LUFTHANSA: Airline = { code: 'LH', name: 'Lufthansa', lowCost: false, international: true, registrationPrefix: 'D-A' };
const AIR_FRANCE: Airline = { code: 'AF', name: 'Air France', lowCost: false, international: true, registrationPrefix: 'F-G' };
const TURKISH: Airline = { code: 'TK', name: 'Turkish Airlines', lowCost: false, international: true, registrationPrefix: 'TC-' };
const CATHAY: Airline = { code: 'CX', name: 'Cathay Pacific', lowCost: false, international: true, registrationPrefix: 'B-H' };
const JAPAN: Airline = { code: 'JL', name: 'Japan Airlines', lowCost: false, international: true, registrationPrefix: 'JA' };
const ETHIOPIAN: Airline = { code: 'ET', name: 'Ethiopian Airlines', lowCost: false, international: true, registrationPrefix: 'ET-A' };

const DOMESTIC_CARRIERS: ReadonlyArray<readonly [Airline, number]> = [
  [INDIGO, 38],
  [AIR_INDIA, 20],
  [VISTARA, 15],
  [SPICEJET, 14],
  [AKASA, 13],
];

const INTERNATIONAL_CARRIERS: ReadonlyArray<readonly [Airline, number]> = [
  [AIR_INDIA, 20],
  [VISTARA, 10],
  [EMIRATES, 14],
  [QATAR, 12],
  [SINGAPORE, 8],
  [BRITISH, 7],
  [LUFTHANSA, 6],
  [AIR_FRANCE, 5],
  [TURKISH, 5],
  [CATHAY, 4],
  [JAPAN, 3],
  [ETHIOPIAN, 2],
  [INDIGO, 8],
  [SPICEJET, 2],
];

type Route = { city: string; distanceKm: number; durationMinutes: number };

const DOMESTIC_ROUTES: readonly Route[] = [
  { city: 'BOM', distanceKm: 1148, durationMinutes: 135 },
  { city: 'BLR', distanceKm: 1740, durationMinutes: 170 },
  { city: 'MAA', distanceKm: 1760, durationMinutes: 165 },
  { city: 'CCU', distanceKm: 1305, durationMinutes: 135 },
  { city: 'HYD', distanceKm: 1250, durationMinutes: 140 },
  { city: 'GOI', distanceKm: 1500, durationMinutes: 155 },
  { city: 'JAI', distanceKm: 240, durationMinutes: 55 },
  { city: 'AMD', distanceKm: 750, durationMinutes: 85 },
  { city: 'PNQ', distanceKm: 1180, durationMinutes: 125 },
  { city: 'COK', distanceKm: 2070, durationMinutes: 190 },
  { city: 'LKO', distanceKm: 420, durationMinutes: 70 },
  { city: 'IXC', distanceKm: 240, durationMinutes: 55 },
  { city: 'ATQ', distanceKm: 450, durationMinutes: 75 },
  { city: 'PAT', distanceKm: 850, durationMinutes: 95 },
  { city: 'BBI', distanceKm: 1280, durationMinutes: 130 },
  { city: 'TRV', distanceKm: 2220, durationMinutes: 200 },
  { city: 'SXR', distanceKm: 640, durationMinutes: 85 },
  { city: 'GAU', distanceKm: 1460, durationMinutes: 150 },
  { city: 'IDR', distanceKm: 670, durationMinutes: 80 },
  { city: 'NAG', distanceKm: 850, durationMinutes: 90 },
];

const INTERNATIONAL_ROUTES: readonly Route[] = [
  { city: 'DXB', distanceKm: 2190, durationMinutes: 215 },
  { city: 'SIN', distanceKm: 4150, durationMinutes: 335 },
  { city: 'LHR', distanceKm: 6710, durationMinutes: 555 },
  { city: 'FRA', distanceKm: 6120, durationMinutes: 525 },
  { city: 'DOH', distanceKm: 2560, durationMinutes: 250 },
  { city: 'BKK', distanceKm: 2950, durationMinutes: 270 },
  { city: 'HKG', distanceKm: 3730, durationMinutes: 320 },
  { city: 'JFK', distanceKm: 11770, durationMinutes: 900 },
  { city: 'CDG', distanceKm: 6580, durationMinutes: 545 },
  { city: 'IST', distanceKm: 4560, durationMinutes: 390 },
  { city: 'MEL', distanceKm: 10120, durationMinutes: 780 },
  { city: 'SYD', distanceKm: 10400, durationMinutes: 790 },
  { city: 'KUL', distanceKm: 3870, durationMinutes: 330 },
  { city: 'NRT', distanceKm: 5850, durationMinutes: 450 },
  { city: 'ICN', distanceKm: 4660, durationMinutes: 390 },
  { city: 'ADD', distanceKm: 4520, durationMinutes: 385 },
  { city: 'KWI', distanceKm: 2840, durationMinutes: 270 },
  { city: 'RUH', distanceKm: 3050, durationMinutes: 290 },
  { city: 'JED', distanceKm: 3600, durationMinutes: 320 },
  { city: 'MCT', distanceKm: 2170, durationMinutes: 210 },
];

type Aircraft = { type: string; capacity: number };

const NARROW_BODY: readonly Aircraft[] = [
  { type: 'A320neo', capacity: 186 },
  { type: 'A321neo', capacity: 232 },
  { type: 'B737-800', capacity: 189 },
  { type: 'A320', capacity: 180 },
];

const WIDE_BODY: readonly Aircraft[] = [
  { type: 'B787-9', capacity: 296 },
  { type: 'A350-900', capacity: 316 },
  { type: 'B777-300ER', capacity: 368 },
  { type: 'A330-300', capacity: 295 },
];

const REGIONAL: readonly Aircraft[] = [
  { type: 'ATR 72-600', capacity: 72 },
];

const TERMINAL_GATES: Record<string, readonly string[]> = {
  T1: ['A1', 'A2', 'A3', 'A4', 'B1', 'B2'],
  T2: ['B3', 'B4', 'B5', 'C1', 'C2', 'C3'],
  T3: ['C4', 'C5', 'D1', 'D2', 'D3', 'D4', 'D5'],
};

const HOUR_WEIGHTS: readonly number[] = [
  3, 2, 2, 2, 4, 7, 9, 8, 7, 6,
  5, 5, 5, 5, 6, 7, 8, 9, 10, 9,
  7, 5, 4, 3,
];

const HOUR_ENTRIES: ReadonlyArray<readonly [number, number]> = HOUR_WEIGHTS.map((weight, hour) => [hour, weight] as const);

const INDIAN_FIRST_NAMES = [
  'Aarav', 'Vivaan', 'Aditya', 'Vihaan', 'Arjun', 'Ananya', 'Diya', 'Aadhya',
  'Saanvi', 'Myra', 'Ishaan', 'Priya', 'Riya', 'Neha', 'Kabir', 'Rohan',
  'Meera', 'Kavya', 'Siddharth', 'Tara',
] as const;

const INDIAN_LAST_NAMES = [
  'Sharma', 'Patel', 'Kumar', 'Singh', 'Reddy', 'Gupta', 'Joshi', 'Verma',
  'Mehta', 'Das', 'Iyer', 'Nair', 'Shah', 'Rao', 'Mishra', 'Chopra',
  'Agarwal', 'Jain', 'Bhat', 'Pandey',
] as const;

const INTERNATIONAL_FIRST_NAMES = [
  'James', 'Olivia', 'Noah', 'Emma', 'Liam', 'Sophia', 'Ethan', 'Mia',
  'Lucas', 'Amelia', 'Hiro', 'Yuki', 'Wei', 'Fatima', 'Omar', 'Sara',
] as const;

const INTERNATIONAL_LAST_NAMES = [
  'Smith', 'Johnson', 'Brown', 'Taylor', 'Wilson', 'Davies', 'Tanaka',
  'Sato', 'Chen', 'Khan', 'Hussain', 'Alvarez', 'Muller', 'Dubois',
] as const;

const NATIONALITIES = ['British', 'German', 'American', 'Emirati', 'Singaporean', 'French', 'Japanese', 'Thai', 'Korean', 'Australian'] as const;

const DEFECTS = [
  'Engine vibration', 'Hydraulic leak', 'Avionics fault', 'Landing gear inspection',
  'Cabin pressure check', 'Fuel system check', 'APU malfunction', 'Navigation calibration',
  'Brake wear inspection', 'Cargo door sensor fault',
] as const;

const COMPONENTS = ['Engine 1', 'Engine 2', 'Landing Gear', 'Avionics Bay', 'APU', 'Fuel Pump', 'Wing Actuator', 'Cabin Systems'] as const;

const STAFF_ROLES: ReadonlyArray<readonly [string, string]> = [
  ['Security', 'Security Officer'],
  ['Security', 'Security Supervisor'],
  ['Ground Operations', 'Ground Crew'],
  ['Ground Operations', 'Baggage Handler'],
  ['Ground Operations', 'Ramp Supervisor'],
  ['Passenger Services', 'Check-in Agent'],
  ['Passenger Services', 'Gate Agent'],
  ['Maintenance', 'Maintenance Tech'],
  ['Maintenance', 'Avionics Engineer'],
  ['Retail', 'Retail Staff'],
  ['Retail', 'Cashier'],
  ['Administration', 'ATC Coordinator'],
  ['Administration', 'Operations Manager'],
];

const ASSIGNMENTS = ['Gate Duty', 'Check-in Counter', 'Security Post', 'Ramp Operations', 'Maintenance Bay', 'Retail Floor', 'Coordination'] as const;

type StoreSpec = {
  name: string;
  channel: string;
  items: ReadonlyArray<{ name: string; min: number; max: number }>;
  taxFreeChance: number;
};

const STORES: readonly StoreSpec[] = [
  {
    name: 'Duty Free Plaza',
    channel: 'Duty Free',
    taxFreeChance: 0.85,
    items: [
      { name: 'Perfume', min: 1800, max: 22000 },
      { name: 'Chocolates', min: 700, max: 4500 },
      { name: 'Liquor', min: 2200, max: 18000 },
      { name: 'Premium Headphones', min: 6000, max: 28000 },
    ],
  },
  {
    name: 'WHSmith',
    channel: 'Retail',
    taxFreeChance: 0.05,
    items: [
      { name: 'Book', min: 250, max: 1200 },
      { name: 'Magazine', min: 150, max: 600 },
      { name: 'Snack Pack', min: 120, max: 450 },
      { name: 'Bottled Water', min: 60, max: 180 },
    ],
  },
  {
    name: 'Costa Coffee',
    channel: 'F&B',
    taxFreeChance: 0,
    items: [
      { name: 'Coffee', min: 180, max: 420 },
      { name: 'Sandwich', min: 220, max: 520 },
      { name: 'Cookie', min: 90, max: 250 },
    ],
  },
  {
    name: 'Burger King',
    channel: 'F&B',
    taxFreeChance: 0,
    items: [
      { name: 'Burger Meal', min: 350, max: 850 },
      { name: 'Combo Meal', min: 450, max: 1100 },
    ],
  },
  {
    name: 'Delhi Deli',
    channel: 'F&B',
    taxFreeChance: 0,
    items: [
      { name: 'Thali', min: 280, max: 750 },
      { name: 'Biryani', min: 260, max: 680 },
      { name: 'Snack Box', min: 120, max: 380 },
    ],
  },
  {
    name: 'Electronics Hub',
    channel: 'Retail',
    taxFreeChance: 0.2,
    items: [
      { name: 'Power Bank', min: 1200, max: 4800 },
      { name: 'Travel Adapter', min: 500, max: 2200 },
      { name: 'Wireless Earbuds', min: 2500, max: 16000 },
    ],
  },
  {
    name: 'Fashion Avenue',
    channel: 'Retail',
    taxFreeChance: 0.1,
    items: [
      { name: 'Scarf', min: 800, max: 6500 },
      { name: 'Apparel', min: 1500, max: 12000 },
      { name: 'Travel Bag', min: 2200, max: 14000 },
    ],
  },
  {
    name: 'Currency Exchange',
    channel: 'Services',
    taxFreeChance: 0,
    items: [
      { name: 'Forex Card', min: 500, max: 3500 },
      { name: 'Currency Exchange', min: 1000, max: 9000 },
    ],
  },
];

// ---------------------------------------------------------------------------
// Generated row shapes
// ---------------------------------------------------------------------------

type FlightSeed = {
  flightId: string;
  airline: Airline;
  origin: string;
  destination: string;
  international: boolean;
  scheduledDepartureAt: Date;
  estimatedDepartureAt: Date;
  scheduledArrivalAt: Date;
  estimatedArrivalAt: Date;
  aircraftType: string;
  registration: string;
  capacity: number;
  bookedSeats: number;
  status: string;
  delayMinutes: number;
  delayReason: string;
  terminal: string;
  gate: string;
  distanceKm: number;
  durationMinutes: number;
  updatedAt: Date;
  isCargo: boolean;
  delayCategory: string;
  loadFactor: number;
  passengerCount: number;
  reliabilityScore: number;
  timeOfDay: string;
  dayOfWeek: string;
  overnight: boolean;
  season: string;
  routeType: string;
};

type PassengerSeed = {
  passengerId: string;
  profileId: string;
  pnrCode: string;
  firstName: string;
  lastName: string;
  nationality: string;
  dateOfBirth: string;
  gender: string;
  seat: string;
  travelClass: string;
  flightId: string;
  checkInAt: Date;
  boardingAt: Date;
  gate: string;
  minutesBeforeDeparture: number;
  email: string;
  phone: string;
  specialAssistance: boolean;
  statusScore: number;
  frequentFlyer: boolean;
  cabinClass: string;
  age: number;
  ageBand: string;
};

type StaffSeed = {
  staffId: string;
  name: string;
  department: string;
  role: string;
  shiftDate: string;
  shiftStartAt: Date;
  shiftEndAt: Date;
  terminal: string;
  gate: string;
  assignmentId: string;
  skillLevel: number;
  supervisor: boolean;
  language: string;
  lastReviewedAt: string;
};

type BaggageSeed = {
  baggageId: string;
  bagTag: string;
  flightNumber: string;
  passengerPnrCode: string;
  weightKg: number;
  dimensions: string;
  handlingStage: string;
  belt: string;
  scannedAt: Date;
  recordedAt: Date;
  pieceCount: number;
  status: string;
  isOversize: boolean;
  priorityScore: number;
  area: string;
  handledAt: Date | null;
  isDelayed: boolean;
  note: string;
};

type SecuritySeed = {
  screeningId: string;
  pnrCode: string;
  passengerId: string;
  queuePosition: number;
  screeningDate: Date;
  checkedInAt: Date;
  completedAt: Date;
  clearanceStatus: string;
  alertNote: string;
  escalated: boolean;
  staffId: string;
  scanner: string;
  waitSeconds: number;
  secondary: boolean;
  prohibited: boolean;
  shiftId: string;
  throughput: number;
  laneCapacity: number;
  processed: number;
  priorityLane: boolean;
  terminal: string;
  gate: string;
};

type GateEventSeed = {
  eventId: string;
  flightNumber: string;
  gate: string;
  terminal: string;
  eventType: string;
  eventAt: Date;
  staffId: string;
  durationMinutes: number;
  category: string;
  critical: boolean;
  message: string;
  createdAt: Date;
  updatedAt: Date;
  scheduledAt: Date;
};

type RetailSeed = {
  transactionId: string;
  staffId: string;
  storeName: string;
  channel: string;
  passengerPnrCode: string;
  flightNumber: string;
  purchasedAt: Date;
  itemName: string;
  quantity: number;
  grossAmount: number;
  netAmount: number;
  paymentMethod: string;
  currency: string;
  discountAmount: number;
  terminal: string;
  location: string;
  taxFree: boolean;
};

type MaintenanceSeed = {
  workOrderId: string;
  aircraftRegistration: string;
  flightNumber: string;
  workType: string;
  assetId: string;
  openedAt: Date;
  closedAt: Date | null;
  priority: number;
  severityScore: number;
  issueDescription: string;
  component: string;
  occurrenceCount: number;
  staffId: string;
  deferred: boolean;
  critical: boolean;
  note: string;
};

type EventSeed = {
  id: string;
  type: string;
  timestamp: Date;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  description: string;
  entityId: string;
  acknowledged: boolean;
};

// ---------------------------------------------------------------------------
// Column definitions
// ---------------------------------------------------------------------------

const FLIGHT_COLUMNS = [
  'flight_id', 'airline_name', 'airline_code', 'origin', 'destination',
  'scheduled_departure_at', 'estimated_departure_at', 'scheduled_arrival_at', 'estimated_arrival_at',
  'aircraft_type', 'registration', 'capacity', 'booked_seats', 'status', 'delay_minutes', 'delay_reason',
  'terminal', 'gate', 'is_international', 'distance_km', 'duration_minutes', 'updated_at', 'is_cargo',
  'delay_category', 'load_factor', 'passenger_count', 'reliability_score', 'time_of_day', 'day_of_week',
  'overnight', 'season', 'route_type',
] as const;

const PASSENGER_COLUMNS = [
  'passenger_id', 'profile_id', 'pnr_code', 'first_name', 'last_name', 'nationality', 'date_of_birth',
  'gender', 'seat', 'travel_class', 'flight_number', 'check_in_at', 'boarding_at', 'gate',
  'minutes_before_departure', 'email', 'phone', 'is_special_assistance', 'status_score',
  'is_frequent_flyer', 'cabin_class', 'age', 'age_band',
] as const;

const BAGGAGE_COLUMNS = [
  'baggage_id', 'bag_tag', 'flight_number', 'passenger_pnr_code', 'weight_kg', 'dimensions',
  'handling_stage', 'belt', 'scanned_at', 'recorded_at', 'piece_count', 'status', 'is_oversize',
  'priority_score', 'area', 'handled_at', 'is_delayed', 'note',
] as const;

const GATE_COLUMNS = [
  'event_id', 'flight_number', 'gate', 'terminal', 'event_type', 'event_at', 'staff_id',
  'duration_minutes', 'category', 'is_critical', 'message', 'created_at', 'updated_at', 'scheduled_at',
] as const;

const SECURITY_COLUMNS = [
  'screening_id', 'pnr_code', 'passenger_id', 'queue_position', 'screening_date',
  'checked_in_at', 'completed_at', 'clearance_status', 'alert_note', 'is_escalated',
  'staff_id', 'checkpoint_scanner', 'wait_seconds', 'secondary_screening', 'prohibited_item',
  'shift_id', 'throughput_per_hour', 'lane_capacity', 'processed_count', 'is_priority_lane',
  'terminal', 'gate',
] as const;

const STAFF_COLUMNS = [
  'staff_id', 'name', 'department', 'role', 'shift_date', 'shift_start_at', 'shift_end_at',
  'terminal', 'gate', 'assignment_id', 'skill_level', 'is_supervisor', 'note', 'last_reviewed_at', 'language',
] as const;

const RETAIL_COLUMNS = [
  'transaction_id', 'staff_id', 'store_name', 'channel', 'passenger_pnr_code', 'flight_number',
  'purchased_at', 'item_name', 'quantity', 'gross_amount', 'net_amount', 'payment_method',
  'currency', 'discount_amount', 'terminal', 'location', 'is_tax_free',
] as const;

const MAINTENANCE_COLUMNS = [
  'work_order_id', 'aircraft_registration', 'flight_number', 'work_type', 'asset_id',
  'opened_at', 'closed_at', 'priority', 'severity_score', 'issue_description', 'component',
  'occurrence_count', 'staff_id', 'is_deferred', 'is_critical', 'note',
] as const;

// ---------------------------------------------------------------------------
// Flight generation
// ---------------------------------------------------------------------------

function pickMinuteOfDay(rng: Random): number {
  const hour = rng.weighted(HOUR_ENTRIES);
  return hour * 60 + rng.int(0, 59);
}

function pickAircraft(rng: Random, route: Route, international: boolean): Aircraft {
  if (!international && route.distanceKm < 600 && rng.chance(0.3)) {
    return rng.pick(REGIONAL);
  }
  if (international && (route.distanceKm > 4500 || rng.chance(0.25))) {
    return rng.pick(WIDE_BODY);
  }
  return rng.pick(NARROW_BODY);
}

function pickTerminal(rng: Random, airline: Airline, international: boolean): string {
  if (international) return 'T3';
  if (airline.lowCost) return rng.chance(0.55) ? 'T1' : 'T2';
  return 'T3';
}

function makeFlightId(rng: Random, code: string, used: Set<string>): string {
  for (let attempt = 0; attempt < 400; attempt++) {
    const candidate = `${code}-${rng.int(100, 9999)}`;
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
  let suffix = 1000;
  while (used.has(`${code}-${suffix}`)) suffix += 1;
  const fallback = `${code}-${suffix}`;
  used.add(fallback);
  return fallback;
}

function makeRegistration(rng: Random, airline: Airline): string {
  const letters = () => String.fromCharCode(65 + rng.int(0, 25));
  if (airline.registrationPrefix === 'VT-') {
    return `VT-${letters()}${letters()}${letters()}`;
  }
  return `${airline.registrationPrefix}${letters()}${letters()}${rng.int(1, 9)}`;
}

function makeFlight(
  rng: Random,
  dayStart: Date,
  direction: 'outbound' | 'inbound',
  simStart: Date,
  usedIds: Set<string>,
): FlightSeed {
  const international = rng.chance(0.28);
  const route = rng.pick(international ? INTERNATIONAL_ROUTES : DOMESTIC_ROUTES);
  const airline = rng.weighted(international ? INTERNATIONAL_CARRIERS : DOMESTIC_CARRIERS);
  const aircraft = pickAircraft(rng, route, international);
  const terminal = pickTerminal(rng, airline, international);
  const gate = rng.pick(TERMINAL_GATES[terminal]);

  const scheduledDepartureAt = addMinutes(dayStart, pickMinuteOfDay(rng));
  const durationMinutes = Math.max(45, Math.round(route.durationMinutes * (0.92 + rng.next() * 0.16)));
  const scheduledArrivalAt = addMinutes(scheduledDepartureAt, durationMinutes);

  const cancelled = rng.chance(0.017);
  const delayMinutes = !cancelled && rng.chance(0.12) ? rng.int(10, 95) : 0;
  const estimatedDepartureAt = addMinutes(scheduledDepartureAt, delayMinutes);
  const estimatedArrivalAt = addMinutes(estimatedDepartureAt, durationMinutes);

  let status = 'Scheduled';
  if (cancelled) {
    status = 'Cancelled';
  } else if (simStart >= estimatedArrivalAt) {
    status = 'Arrived';
  } else if (simStart >= estimatedDepartureAt) {
    status = 'Departed';
  } else if (simStart >= addMinutes(estimatedDepartureAt, -30)) {
    status = 'Boarding';
  } else if (delayMinutes > 0 && simStart >= scheduledDepartureAt) {
    status = 'Delayed';
  }

  const updatedAt = simStart >= estimatedArrivalAt
    ? estimatedArrivalAt
    : simStart >= estimatedDepartureAt
      ? estimatedDepartureAt
      : simStart;

  const capacity = aircraft.capacity;
  const bookedSeats = Math.round(capacity * (0.62 + rng.next() * 0.35));
  const delayCategory = delayMinutes === 0 ? 'On-Time' : delayMinutes <= 45 ? 'Minor' : delayMinutes <= 90 ? 'Moderate' : 'Severe';

  return {
    flightId: makeFlightId(rng, airline.code, usedIds),
    airline,
    origin: direction === 'outbound' ? 'DEL' : route.city,
    destination: direction === 'outbound' ? route.city : 'DEL',
    international,
    scheduledDepartureAt,
    estimatedDepartureAt,
    scheduledArrivalAt,
    estimatedArrivalAt,
    aircraftType: aircraft.type,
    registration: makeRegistration(rng, airline),
    capacity,
    bookedSeats,
    status,
    delayMinutes,
    delayReason: delayMinutes > 0 ? rng.pick(['Weather', 'ATC congestion', 'Technical', 'Crew rotation'] as const) : '',
    terminal,
    gate,
    distanceKm: Math.round(route.distanceKm * (0.97 + rng.next() * 0.06)),
    durationMinutes,
    updatedAt,
    isCargo: false,
    delayCategory,
    loadFactor: Number(((bookedSeats / capacity) * 100).toFixed(2)),
    passengerCount: bookedSeats,
    reliabilityScore: Number((0.99 - delayMinutes / 420 - rng.next() * 0.04).toFixed(3)),
    timeOfDay: timeOfDayLabel(scheduledDepartureAt),
    dayOfWeek: dayOfWeekLabel(scheduledDepartureAt),
    overnight: isoDay(scheduledArrivalAt) !== isoDay(scheduledDepartureAt),
    season: seasonLabel(scheduledDepartureAt),
    routeType: international ? (durationMinutes >= 360 ? 'Long-Haul Intl' : 'Short-Haul Intl') : 'Domestic',
  };
}

// ---------------------------------------------------------------------------
// Passenger generation
// ---------------------------------------------------------------------------

function makeDateOfBirth(rng: Random, age: number): string {
  const year = 2026 - age;
  return `${year}-${pad(rng.int(1, 12))}-${pad(rng.int(1, 28))}`;
}

function buildPassengers(rng: Random, todayFlights: readonly FlightSeed[]): PassengerSeed[] {
  const passengers: PassengerSeed[] = [];
  let sequence = 0;

  for (const flight of todayFlights) {
    if (flight.status === 'Cancelled') continue;
    const manifestCount = flight.international ? rng.int(12, 18) : rng.int(9, 15);

    for (let i = 0; i < manifestCount; i++) {
      sequence += 1;
      const indian = !flight.international || rng.chance(0.55);
      const firstName = indian ? rng.pick(INDIAN_FIRST_NAMES) : rng.pick(INTERNATIONAL_FIRST_NAMES);
      const lastName = indian ? rng.pick(INDIAN_LAST_NAMES) : rng.pick(INTERNATIONAL_LAST_NAMES);
      const age = rng.int(18, 78);
      const travelClass = rng.weighted([
        ['Economy', 70],
        ['Premium Economy', 8],
        ['Business', 18],
        ['First', 4],
      ] as const);
      const seatRow = travelClass === 'Business' || travelClass === 'First' ? rng.int(1, 7) : rng.int(8, 42);

      const checkInAt = addMinutes(flight.estimatedDepartureAt, -rng.int(60, 240));
      const boardingAt = addMinutes(flight.estimatedDepartureAt, -rng.int(15, 45));
      const emailDomain = indian ? rng.pick(['gmail.com', 'outlook.com', 'yahoo.in'] as const) : rng.pick(['gmail.com', 'icloud.com', 'outlook.com'] as const);
      const phone = indian
        ? `+91-${rng.int(7000000000, 9999999999)}`
        : `+${rng.int(1, 99)}-${rng.int(4000000000, 9999999999)}`;

      passengers.push({
        passengerId: `PAX-${String(sequence).padStart(5, '0')}`,
        profileId: `PROF-${String(rng.int(100000, 999999))}`,
        pnrCode: `PNR${String(rng.int(100000, 999999))}`,
        firstName,
        lastName,
        nationality: indian ? 'Indian' : rng.pick(NATIONALITIES),
        dateOfBirth: makeDateOfBirth(rng, age),
        gender: rng.chance(0.5) ? 'M' : 'F',
        seat: `${seatRow}${String.fromCharCode(65 + rng.int(0, 5))}`,
        travelClass,
        flightId: flight.flightId,
        checkInAt,
        boardingAt,
        gate: flight.gate,
        minutesBeforeDeparture: Math.max(0, Math.round((flight.scheduledDepartureAt.getTime() - checkInAt.getTime()) / 60_000)),
        email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}${rng.int(1, 99)}@${emailDomain}`,
        phone,
        specialAssistance: rng.chance(0.04),
        statusScore: Number((40 + rng.next() * 60).toFixed(2)),
        frequentFlyer: rng.chance(0.28),
        cabinClass: travelClass,
        age,
        ageBand: deriveAgeBand(age),
      });
    }
  }

  return passengers;
}

// ---------------------------------------------------------------------------
// Staff generation
// ---------------------------------------------------------------------------

function buildStaff(rng: Random, dayStart: Date): StaffSeed[] {
  const staff: StaffSeed[] = [];
  let sequence = 0;
  const shiftBlocks = [
    { startMinute: 0, endMinute: 8 * 60 },
    { startMinute: 8 * 60, endMinute: 16 * 60 },
    { startMinute: 16 * 60, endMinute: 24 * 60 },
  ];

  for (const block of shiftBlocks) {
    for (let i = 0; i < 80; i++) {
      sequence += 1;
      const indian = rng.chance(0.9);
      const firstName = indian ? rng.pick(INDIAN_FIRST_NAMES) : rng.pick(INTERNATIONAL_FIRST_NAMES);
      const lastName = indian ? rng.pick(INDIAN_LAST_NAMES) : rng.pick(INTERNATIONAL_LAST_NAMES);
      const [department, role] = rng.pick(STAFF_ROLES);
      const terminal = rng.pick(['T1', 'T2', 'T3'] as const);
      const shiftStartAt = addMinutes(dayStart, block.startMinute + rng.int(0, 20));
      const shiftEndAt = addMinutes(dayStart, block.endMinute + rng.int(0, 25));
      const reviewedAt = addMinutes(dayStart, -rng.int(2, 30) * 24 * 60);

      staff.push({
        staffId: `STF-${String(sequence).padStart(4, '0')}`,
        name: `${firstName} ${lastName}`,
        department,
        role,
        shiftDate: isoDay(dayStart),
        shiftStartAt,
        shiftEndAt,
        terminal,
        gate: rng.pick(TERMINAL_GATES[terminal]),
        assignmentId: `ASSIGN-${rng.int(1000, 9999)}`,
        skillLevel: rng.int(3, 10),
        supervisor: rng.chance(0.12),
        language: indian ? rng.pick(['English', 'Hindi', 'English, Hindi'] as const) : 'English',
        lastReviewedAt: isoDay(reviewedAt),
      });
    }
  }

  return staff;
}

// ---------------------------------------------------------------------------
// Baggage generation
// ---------------------------------------------------------------------------

function buildBaggage(
  rng: Random,
  passengers: readonly PassengerSeed[],
  flightsById: Map<string, FlightSeed>,
  simStart: Date,
): BaggageSeed[] {
  const baggage: BaggageSeed[] = [];
  let sequence = 0;

  for (const passenger of passengers) {
    const flight = flightsById.get(passenger.flightId);
    if (!flight) continue;

    const roll = rng.next();
    const bagCount = roll < 0.72 ? 1 : roll < 0.8 ? 2 : 0;
    const departed = flight.estimatedDepartureAt <= simStart;

    for (let i = 0; i < bagCount; i++) {
      sequence += 1;
      const delayed = rng.chance(0.012);
      const oversize = rng.chance(0.04);
      const stage = delayed
        ? 'Delayed'
        : departed
          ? rng.weighted([['Loaded', 88], ['In-Transit', 8], ['Arrived', 2], ['Claimed', 2]] as const)
          : rng.weighted([['Checked', 50], ['Screening', 30], ['Loading', 20]] as const);
      const scannedAt = addMinutes(passenger.checkInAt, rng.int(5, 45));
      const recordedAt = addMinutes(scannedAt, rng.int(5, 15));
      const handledAt = departed && !delayed ? addMinutes(scannedAt, rng.int(60, 180)) : null;

      baggage.push({
        baggageId: `BAG-${String(sequence).padStart(5, '0')}`,
        bagTag: `DEL${rng.int(100000, 999999)}`,
        flightNumber: passenger.flightId,
        passengerPnrCode: passenger.pnrCode,
        weightKg: Number((rng.int(70, 320) / 10).toFixed(1)),
        dimensions: `${rng.int(40, 80)}x${rng.int(30, 60)}x${rng.int(15, 30)}`,
        handlingStage: stage,
        belt: `B${rng.int(1, 6)}`,
        scannedAt,
        recordedAt,
        pieceCount: rng.int(1, 2),
        status: delayed ? 'Delayed' : stage,
        isOversize: oversize,
        priorityScore: Number((rng.next() * 10).toFixed(2)),
        area: departed ? 'Aircraft Hold' : rng.pick(['Check-in', 'Sorting Area', 'Belt 1', 'Belt 2', 'Security Hold'] as const),
        handledAt,
        isDelayed: delayed,
        note: delayed ? 'Rerouted to manual handling' : oversize ? 'Oversize bag fee applied' : '',
      });
    }
  }

  return baggage;
}

// ---------------------------------------------------------------------------
// Security generation
// ---------------------------------------------------------------------------

function buildSecurity(
  rng: Random,
  passengers: readonly PassengerSeed[],
  flightsById: Map<string, FlightSeed>,
  staffIds: readonly string[],
): SecuritySeed[] {
  const screenings: SecuritySeed[] = [];
  let sequence = 0;

  for (const passenger of passengers) {
    if (rng.chance(0.18)) continue;
    const flight = flightsById.get(passenger.flightId);
    if (!flight) continue;

    sequence += 1;
    const queuePosition = rng.chance(0.06) ? rng.int(9, 12) : rng.int(1, 8);
    const waitSeconds = queuePosition * rng.int(14, 32);
    const screeningDate = addMinutes(flight.estimatedDepartureAt, -rng.int(80, 150));
    const checkedInAt = addMinutes(screeningDate, -rng.int(0, 8));
    const completedAt = new Date(screeningDate.getTime() + waitSeconds * 1000);
    const escalated = queuePosition >= 10 || rng.chance(0.006);
    const prohibited = escalated && rng.chance(0.08);

    screenings.push({
      screeningId: `SCR-${String(sequence).padStart(5, '0')}`,
      pnrCode: passenger.pnrCode,
      passengerId: passenger.passengerId,
      queuePosition,
      screeningDate,
      checkedInAt,
      completedAt,
      clearanceStatus: prohibited ? 'Prohibited Item' : escalated ? 'Secondary Screening' : 'Clear',
      alertNote: prohibited
        ? 'Prohibited item detected during X-ray review'
        : escalated
          ? `Queue position ${queuePosition} escalated for secondary screening`
          : '',
      escalated,
      staffId: rng.pick(staffIds),
      scanner: `XRAY-${rng.int(1, 4)}`,
      waitSeconds,
      secondary: escalated,
      prohibited,
      shiftId: shiftLabel(screeningDate),
      throughput: rng.int(180, 520),
      laneCapacity: rng.int(120, 260),
      processed: rng.int(90, 220),
      priorityLane: rng.chance(0.12),
      terminal: flight.terminal,
      gate: flight.gate,
    });
  }

  return screenings;
}

// ---------------------------------------------------------------------------
// Gate events
// ---------------------------------------------------------------------------

function buildGateEvents(
  rng: Random,
  todayFlights: readonly FlightSeed[],
  staffIds: readonly string[],
  simStart: Date,
): GateEventSeed[] {
  const events: GateEventSeed[] = [];
  let sequence = 0;

  for (const flight of todayFlights) {
    if (flight.status === 'Cancelled') continue;
    const inbound = flight.destination === 'DEL';
    const eventPlan: Array<{ type: string; at: Date }> = inbound
      ? [
          { type: 'Assigned', at: addMinutes(flight.scheduledDepartureAt, -90) },
          { type: 'Arrival', at: flight.estimatedArrivalAt },
          { type: 'Baggage-Unload', at: addMinutes(flight.estimatedArrivalAt, 10) },
        ]
      : [
          { type: 'Assigned', at: addMinutes(flight.scheduledDepartureAt, -120) },
          { type: 'Boarding-Start', at: addMinutes(flight.estimatedDepartureAt, -45) },
          { type: 'Boarding-End', at: addMinutes(flight.estimatedDepartureAt, -20) },
          { type: 'Departure', at: flight.estimatedDepartureAt },
        ];

    for (const plan of eventPlan) {
      sequence += 1;
      const critical = rng.chance(0.012);
      events.push({
        eventId: `GATE-${String(sequence).padStart(5, '0')}`,
        flightNumber: flight.flightId,
        gate: flight.gate,
        terminal: flight.terminal,
        eventType: plan.type,
        eventAt: plan.at,
        staffId: rng.pick(staffIds),
        durationMinutes: rng.int(5, 55),
        category: 'Gate Operations',
        critical,
        message: critical
          ? `Gate conflict flagged for ${flight.flightId} at ${flight.terminal}/${flight.gate}`
          : `${plan.type} recorded for ${flight.flightId} at ${flight.terminal}/${flight.gate}`,
        createdAt: plan.at < simStart ? plan.at : simStart,
        updatedAt: plan.at < simStart ? plan.at : simStart,
        scheduledAt: plan.at,
      });
    }
  }

  return events;
}

// ---------------------------------------------------------------------------
// Retail generation
// ---------------------------------------------------------------------------

function buildRetail(
  rng: Random,
  flightsByDay: Map<string, FlightSeed[]>,
  passengersByFlight: Map<string, PassengerSeed[]>,
  staffIds: readonly string[],
  dayCounts: Array<{ dayStart: Date; count: number }>,
): RetailSeed[] {
  const transactions: RetailSeed[] = [];
  let sequence = 0;

  for (const day of dayCounts) {
    const dayKey = isoDay(day.dayStart);
    const flights = (flightsByDay.get(dayKey) ?? []).filter((flight) => flight.status !== 'Cancelled');
    if (flights.length === 0) continue;

    for (let i = 0; i < day.count; i++) {
      sequence += 1;
      const flight = rng.pick(flights);
      const store = rng.pick(STORES);
      const item = rng.pick(store.items);
      const quantity = rng.int(1, 3);
      const purchasedAt = addMinutes(flight.estimatedDepartureAt, -rng.int(20, 180));
      const flightPassengers = passengersByFlight.get(flight.flightId);
      const passengerPnr = flightPassengers && flightPassengers.length > 0
        ? rng.pick(flightPassengers).pnrCode
        : `PNR${rng.int(100000, 999999)}`;
      const discounRate = rng.chance(0.22) ? 0.05 + rng.next() * 0.2 : 0;
      const gross = (item.min + rng.next() * (item.max - item.min)) * quantity;
      const net = gross * (1 - discounRate);

      transactions.push({
        transactionId: `TX-${String(sequence).padStart(5, '0')}`,
        staffId: rng.pick(staffIds),
        storeName: store.name,
        channel: store.channel,
        passengerPnrCode: passengerPnr,
        flightNumber: flight.flightId,
        purchasedAt,
        itemName: item.name,
        quantity,
        grossAmount: gross,
        netAmount: net,
        paymentMethod: rng.weighted([['Card', 46], ['UPI', 34], ['Cash', 12], ['Wallet', 8]] as const),
        currency: 'INR',
        discountAmount: gross - net,
        terminal: flight.terminal,
        location: flight.terminal === 'T3' ? rng.pick(['Departures', 'Security Hold', 'Arrivals', 'Food Court'] as const) : rng.pick(['Departures', 'Food Court'] as const),
        taxFree: rng.chance(store.taxFreeChance),
      });
    }
  }

  // Normalize revenue to a believable busy-airport opening figure while
  // keeping individual transaction sizes (and discounts) proportional.
  const rawNet = transactions.reduce((sum, tx) => sum + tx.netAmount, 0);
  if (rawNet > 0) {
    const ratioOf = (tx: RetailSeed) => (tx.grossAmount > 0 ? tx.netAmount / tx.grossAmount : 1);
    const scale = TARGET_RETAIL_REVENUE / rawNet;
    for (const tx of transactions) {
      tx.netAmount = Math.max(1, Math.round(tx.netAmount * scale * 100) / 100);
    }

    // Absorb rounding drift in the largest transaction so the total is exact.
    let largest = transactions[0];
    let total = 0;
    for (const tx of transactions) {
      total += tx.netAmount;
      if (tx.netAmount > largest.netAmount) largest = tx;
    }
    largest.netAmount = Math.round((largest.netAmount + (TARGET_RETAIL_REVENUE - total)) * 100) / 100;

    for (const tx of transactions) {
      tx.grossAmount = Math.max(tx.netAmount, Math.round((tx.netAmount / Math.max(0.01, ratioOf(tx))) * 100) / 100);
      tx.discountAmount = Math.round((tx.grossAmount - tx.netAmount) * 100) / 100;
    }
  }

  return transactions;
}

// ---------------------------------------------------------------------------
// Maintenance generation
// ---------------------------------------------------------------------------

function buildMaintenance(
  rng: Random,
  flights: readonly FlightSeed[],
  simStart: Date,
  targetJobs: number,
): MaintenanceSeed[] {
  const jobs: MaintenanceSeed[] = [];
  const candidates = flights.filter((flight) => flight.status !== 'Cancelled');

  for (let i = 0; i < targetJobs; i++) {
    const flight = rng.pick(candidates);
    const openedAt = addMinutes(flight.scheduledDepartureAt, -rng.int(45, 360));
    if (openedAt > simStart) continue;

    const critical = rng.chance(0.13);
    const closedAt = critical
      ? null
      : rng.chance(0.8)
        ? addMinutes(openedAt, rng.int(30, 240))
        : null;
    const priority = critical ? 1 : rng.int(2, 5);

    jobs.push({
      workOrderId: `MX-${String(jobs.length + 1).padStart(5, '0')}`,
      aircraftRegistration: flight.registration,
      flightNumber: flight.flightId,
      workType: critical ? 'AOG Inspection' : rng.pick(['Pre-flight', 'Post-flight', 'Scheduled'] as const),
      assetId: `ASSET-${rng.int(1000, 9999)}`,
      openedAt,
      closedAt: closedAt && closedAt <= simStart ? closedAt : null,
      priority,
      severityScore: critical ? rng.int(70, 100) : rng.int(10, 70),
      issueDescription: rng.pick(DEFECTS),
      component: rng.pick(COMPONENTS),
      occurrenceCount: rng.int(1, 3),
      staffId: `TECH-${rng.int(100, 999)}`,
      deferred: !critical && rng.chance(0.08),
      critical,
      note: critical ? 'Aircraft grounded pending inspection' : closedAt ? 'Rectified during turnaround' : 'Monitoring during next turnaround',
    });
  }

  return jobs;
}

// ---------------------------------------------------------------------------
// Domain events
// ---------------------------------------------------------------------------

function buildDomainEvents(
  rng: Random,
  todayFlights: readonly FlightSeed[],
  simStart: Date,
): EventSeed[] {
  const events: EventSeed[] = [];
  const recent = todayFlights.filter((flight) => flight.status !== 'Cancelled');
  const add = (type: string, severity: EventSeed['severity'], title: string, description: string, entityId: string, at: Date) => {
    events.push({
      id: `EVT-BASE-${String(events.length + 1).padStart(4, '0')}`,
      type,
      timestamp: at,
      severity,
      title,
      description,
      entityId,
      acknowledged: false,
    });
  };

  const departed = recent.filter((flight) => flight.status === 'Departed' || flight.status === 'Arrived');
  const upcoming = recent.filter((flight) => flight.status === 'Scheduled' || flight.status === 'Boarding');
  const delayed = recent.filter((flight) => flight.delayMinutes > 0);

  for (let i = 0; i < Math.min(10, departed.length); i++) {
    const flight = rng.pick(departed);
    add(
      flight.status === 'Arrived' ? 'flight:arrived' : 'flight:departed',
      'info',
      `${flight.flightId} ${flight.status === 'Arrived' ? 'arrived' : 'departed'}`,
      `${flight.airline.name} ${flight.origin} → ${flight.destination} at ${flight.terminal}/${flight.gate}`,
      flight.flightId,
      addMinutes(simStart, -rng.int(10, 120)),
    );
  }

  for (let i = 0; i < Math.min(6, delayed.length); i++) {
    const flight = rng.pick(delayed);
    add(
      'flight:delayed',
      'warning',
      `${flight.flightId} delayed +${flight.delayMinutes}m`,
      `${flight.delayReason || 'Operational'} · ${flight.airline.name} ${flight.origin} → ${flight.destination}`,
      flight.flightId,
      addMinutes(simStart, -rng.int(5, 90)),
    );
  }

  for (let i = 0; i < 4; i++) {
    const flight = rng.pick(upcoming.length > 0 ? upcoming : recent);
    add(
      'gate:assigned',
      'info',
      `Gate ${flight.gate} assigned`,
      `${flight.flightId} assigned ${flight.terminal}/${flight.gate}`,
      flight.flightId,
      addMinutes(simStart, -rng.int(15, 180)),
    );
  }

  for (let i = 0; i < 4; i++) {
    const flight = rng.pick(recent);
    add(
      'security:queue-spike',
      i < 2 ? 'warning' : 'critical',
      `Queue spike: ${flight.terminal}/${flight.gate}`,
      `${rng.int(35, 90)} passengers waiting at checkpoint ${rng.int(1, 4)}`,
      `SEC-${flight.terminal}-${flight.gate}`,
      addMinutes(simStart, -rng.int(5, 90)),
    );
  }

  for (let i = 0; i < 3; i++) {
    const flight = rng.pick(recent);
    add(
      'bag:mishandled',
      'critical',
      `Bag DEL${rng.int(100000, 999999)} delayed`,
      `Flight ${flight.flightId} — bag held at sorting area`,
      `BAG-${flight.flightId}`,
      addMinutes(simStart, -rng.int(10, 100)),
    );
  }

  for (let i = 0; i < 3; i++) {
    const flight = rng.pick(recent);
    add(
      'maintenance:opened',
      i === 0 ? 'critical' : 'info',
      `Maintenance logged: ${flight.registration}`,
      `${rng.pick(COMPONENTS)} · ${rng.pick(DEFECTS)}`,
      `MX-${flight.flightId}`,
      addMinutes(simStart, -rng.int(15, 160)),
    );
  }

  return events;
}

// ---------------------------------------------------------------------------
// Bulk insert helper
// ---------------------------------------------------------------------------

async function insertRows(
  client: PoolClient,
  table: string,
  columns: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<unknown>>,
  chunkSize = 200,
): Promise<void> {
  for (let offset = 0; offset < rows.length; offset += chunkSize) {
    const chunk = rows.slice(offset, offset + chunkSize);
    const values: unknown[] = [];
    const tuples = chunk.map((row) => {
      const placeholders = row.map((value) => {
        values.push(value);
        return `$${values.length}`;
      });
      return `(${placeholders.join(',')})`;
    });
    await client.query(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${tuples.join(', ')}`,
      values,
    );
  }
}

// ---------------------------------------------------------------------------
// Main generator
// ---------------------------------------------------------------------------

export async function generateBaseline(now = new Date()): Promise<BaselineSummary> {
  const configuredAnchor = process.env.SIMULATION_ANCHOR_DATE;
  const anchor = configuredAnchor && /^\d{4}-\d{2}-\d{2}$/.test(configuredAnchor)
    ? new Date(`${configuredAnchor}T00:00:00Z`)
    : startOfUtcDay(new Date(Math.floor(now.getTime() / 60_000) * 60_000));

  if (Number.isNaN(anchor.getTime())) {
    throw new Error('Invalid SIMULATION_ANCHOR_DATE');
  }

  const simStart = addMinutes(anchor, 6 * 60);
  const rng = createRandom(`${BASELINE_VERSION}:${isoDay(anchor)}`);
  const usedFlightIds = new Set<string>();

  // Flight schedule: two past days for history, a believable ~270-flight
  // simulation day, and one forecast day. Large enough to fill the schedule,
  // analytics and gates, while still reading like a single airport day.
  const flightDays: Array<{ offset: number; outbound: number; inbound: number }> = [
    { offset: -2, outbound: 80, inbound: 80 },
    { offset: -1, outbound: 85, inbound: 85 },
    { offset: 0, outbound: 135, inbound: 135 },
    { offset: 1, outbound: 80, inbound: 80 },
  ];

  const flights: FlightSeed[] = [];
  const days = flightDays.map((day) => ({ ...day, start: startOfUtcDay(anchor, day.offset) }));
  for (const day of days) {
    for (let i = 0; i < day.outbound; i++) {
      flights.push(makeFlight(rng, day.start, 'outbound', simStart, usedFlightIds));
    }
    for (let i = 0; i < day.inbound; i++) {
      flights.push(makeFlight(rng, day.start, 'inbound', simStart, usedFlightIds));
    }
  }

  flights.sort((left, right) => left.scheduledDepartureAt.getTime() - right.scheduledDepartureAt.getTime());

  const flightsById = new Map(flights.map((flight) => [flight.flightId, flight]));
  const flightsByDay = new Map<string, FlightSeed[]>();
  for (const flight of flights) {
    const key = isoDay(flight.scheduledDepartureAt);
    const bucket = flightsByDay.get(key) ?? [];
    bucket.push(flight);
    flightsByDay.set(key, bucket);
  }

  const todayKey = isoDay(anchor);
  const todayFlights = flightsByDay.get(todayKey) ?? [];

  // Backfill "today" so openings look like an airport already in motion even
  // when the day starts at 06:00. These are normal flights whose departure
  // time is simply moved earlier, never duplicates.
  const activeNow = todayFlights.filter((flight) => flight.status === 'Departed' || flight.status === 'Arrived').length;
  if (activeNow < 15) {
    const movable = todayFlights.filter((flight) => flight.status !== 'Cancelled' && flight.status !== 'Departed' && flight.status !== 'Arrived');
    const need = Math.min(40 - activeNow, movable.length);
    for (let i = 0; i < need; i++) {
      const flight = movable[i];
      const shift = Math.round((simStart.getTime() - 30 * 60_000 - flight.scheduledDepartureAt.getTime()) / 60_000) + rng.int(0, 20);
      if (shift >= 0) continue;
      flight.scheduledDepartureAt = addMinutes(flight.scheduledDepartureAt, shift);
      flight.scheduledArrivalAt = addMinutes(flight.scheduledArrivalAt, shift);
      flight.estimatedDepartureAt = addMinutes(flight.estimatedDepartureAt, shift);
      flight.estimatedArrivalAt = addMinutes(flight.estimatedArrivalAt, shift);
      const arrivedByNow = simStart >= flight.estimatedArrivalAt;
      flight.status = arrivedByNow ? 'Arrived' : 'Departed';
      flight.updatedAt = arrivedByNow ? flight.estimatedArrivalAt : flight.estimatedDepartureAt;
      flight.timeOfDay = timeOfDayLabel(flight.scheduledDepartureAt);
      flight.dayOfWeek = dayOfWeekLabel(flight.scheduledDepartureAt);
      flight.overnight = isoDay(flight.scheduledArrivalAt) !== isoDay(flight.scheduledDepartureAt);
      flight.season = seasonLabel(flight.scheduledDepartureAt);
    }
    flights.sort((left, right) => left.scheduledDepartureAt.getTime() - right.scheduledDepartureAt.getTime());
  }

  const passengers = buildPassengers(rng, todayFlights);
  const passengersByFlight = new Map<string, PassengerSeed[]>();
  for (const passenger of passengers) {
    const bucket = passengersByFlight.get(passenger.flightId) ?? [];
    bucket.push(passenger);
    passengersByFlight.set(passenger.flightId, bucket);
  }

  const staff = buildStaff(rng, anchor);
  const staffIds = staff.map((member) => member.staffId);
  const baggage = buildBaggage(rng, passengers, flightsById, simStart);
  const security = buildSecurity(rng, passengers, flightsById, staffIds);
  const gateEvents = buildGateEvents(rng, todayFlights, staffIds, simStart);

  const retailDays = [
    { dayStart: startOfUtcDay(anchor, -2), count: 400 },
    { dayStart: startOfUtcDay(anchor, -1), count: 700 },
    { dayStart: startOfUtcDay(anchor), count: 1100 },
  ];
  const retail = buildRetail(rng, flightsByDay, passengersByFlight, staffIds, retailDays);
  const maintenance = buildMaintenance(rng, flights.filter((flight) => {
    const flightDay = isoDay(flight.scheduledDepartureAt);
    return flightDay === isoDay(startOfUtcDay(anchor, -1)) || flightDay === todayKey;
  }), simStart, 110);
  const domainEvents = buildDomainEvents(rng, todayFlights, simStart);

  const flightRows = flights.map((flight) => [
    flight.flightId, flight.airline.name, flight.airline.code, flight.origin, flight.destination,
    flight.scheduledDepartureAt, flight.estimatedDepartureAt, flight.scheduledArrivalAt, flight.estimatedArrivalAt,
    flight.aircraftType, flight.registration, flight.capacity, flight.bookedSeats, flight.status, flight.delayMinutes, flight.delayReason,
    flight.terminal, flight.gate, flight.international, flight.distanceKm, flight.durationMinutes, flight.updatedAt, flight.isCargo,
    flight.delayCategory, flight.loadFactor, flight.passengerCount, flight.reliabilityScore, flight.timeOfDay, flight.dayOfWeek,
    flight.overnight, flight.season, flight.routeType,
  ]);

  const passengerRows = passengers.map((passenger) => [
    passenger.passengerId, passenger.profileId, passenger.pnrCode, passenger.firstName, passenger.lastName,
    passenger.nationality, passenger.dateOfBirth, passenger.gender, passenger.seat, passenger.travelClass,
    passenger.flightId, passenger.checkInAt, passenger.boardingAt, passenger.gate,
    passenger.minutesBeforeDeparture, passenger.email, passenger.phone, passenger.specialAssistance,
    passenger.statusScore, passenger.frequentFlyer, passenger.cabinClass, passenger.age, passenger.ageBand,
  ]);

  const baggageRows = baggage.map((bag) => [
    bag.baggageId, bag.bagTag, bag.flightNumber, bag.passengerPnrCode, bag.weightKg, bag.dimensions,
    bag.handlingStage, bag.belt, bag.scannedAt, bag.recordedAt, bag.pieceCount, bag.status, bag.isOversize,
    bag.priorityScore, bag.area, bag.handledAt, bag.isDelayed, bag.note,
  ]);

  const gateRows = gateEvents.map((event) => [
    event.eventId, event.flightNumber, event.gate, event.terminal, event.eventType, event.eventAt, event.staffId,
    event.durationMinutes, event.category, event.critical, event.message, event.createdAt, event.updatedAt, event.scheduledAt,
  ]);

  const securityRows = security.map((screening) => [
    screening.screeningId, screening.pnrCode, screening.passengerId, screening.queuePosition, screening.screeningDate,
    screening.checkedInAt, screening.completedAt, screening.clearanceStatus, screening.alertNote, screening.escalated,
    screening.staffId, screening.scanner, screening.waitSeconds, screening.secondary, screening.prohibited,
    screening.shiftId, screening.throughput, screening.laneCapacity, screening.processed, screening.priorityLane,
    screening.terminal, screening.gate,
  ]);

  const staffRows = staff.map((member) => [
    member.staffId, member.name, member.department, member.role, member.shiftDate, member.shiftStartAt, member.shiftEndAt,
    member.terminal, member.gate, member.assignmentId, member.skillLevel, member.supervisor, 'Generated roster',
    member.lastReviewedAt, member.language,
  ]);

  const retailRows = retail.map((tx) => [
    tx.transactionId, tx.staffId, tx.storeName, tx.channel, tx.passengerPnrCode, tx.flightNumber,
    tx.purchasedAt, tx.itemName, tx.quantity, tx.grossAmount, tx.netAmount, tx.paymentMethod,
    tx.currency, tx.discountAmount, tx.terminal, tx.location, tx.taxFree,
  ]);

  const maintenanceRows = maintenance.map((job) => [
    job.workOrderId, job.aircraftRegistration, job.flightNumber, job.workType, job.assetId,
    job.openedAt, job.closedAt, job.priority, job.severityScore, job.issueDescription, job.component,
    job.occurrenceCount, job.staffId, job.deferred, job.critical, job.note,
  ]);

  const eventRows = domainEvents.map((event) => [
    event.id, event.type, event.timestamp, event.severity, event.title, event.description,
    event.entityId, event.acknowledged,
  ]);

  const summary: BaselineSummary = {
    flights: { total: flights.length, inserted: flights.length, sanitized: 0, rejected: 0 },
    passengers: { total: passengers.length, inserted: passengers.length, sanitized: 0, rejected: 0 },
    baggage: { total: baggage.length, inserted: baggage.length, sanitized: 0, rejected: 0 },
    gate_events: { total: gateEvents.length, inserted: gateEvents.length, sanitized: 0, rejected: 0 },
    security_screening: { total: security.length, inserted: security.length, sanitized: 0, rejected: 0 },
    staff_shifts: { total: staff.length, inserted: staff.length, sanitized: 0, rejected: 0 },
    retail_transactions: { total: retail.length, inserted: retail.length, sanitized: 0, rejected: 0 },
    maintenance_logs: { total: maintenance.length, inserted: maintenance.length, sanitized: 0, rejected: 0 },
  } as BaselineSummary;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`
      TRUNCATE TABLE
        domain_events,
        simulation_state,
        seed_meta,
        data_validation_audit,
        maintenance_logs,
        retail_transactions,
        gate_events,
        baggage,
        passengers,
        security_screening,
        staff_shifts,
        flights
      RESTART IDENTITY CASCADE
    `);

    await insertRows(client, 'flights', FLIGHT_COLUMNS, flightRows);
    await insertRows(client, 'passengers', PASSENGER_COLUMNS, passengerRows);
    await insertRows(client, 'baggage', BAGGAGE_COLUMNS, baggageRows);
    await insertRows(client, 'gate_events', GATE_COLUMNS, gateRows);
    await insertRows(client, 'security_screening', SECURITY_COLUMNS, securityRows);
    await insertRows(client, 'staff_shifts', STAFF_COLUMNS, staffRows);
    await insertRows(client, 'retail_transactions', RETAIL_COLUMNS, retailRows);
    await insertRows(client, 'maintenance_logs', MAINTENANCE_COLUMNS, maintenanceRows);
    await insertRows(
      client,
      'domain_events',
      ['id', 'type', 'timestamp', 'severity', 'title', 'description', 'entity_id', 'acknowledged'],
      eventRows,
    );

    await client.query(
      `INSERT INTO simulation_state (id, sim_time, start_time, end_time, speed, running, tick_count)
       VALUES (1, $1, $2, $3, 1, TRUE, 0)`,
      [simStart, anchor, addMinutes(anchor, 23 * 60 + 59)],
    );

    const auditRows = Object.entries(summary).map(([dataset, stats]) => [
      dataset,
      stats.total,
      stats.inserted,
      0,
      0,
      JSON.stringify([]),
    ]);
    await insertRows(
      client,
      'data_validation_audit',
      ['dataset_name', 'total_rows', 'inserted_rows', 'sanitized_rows', 'rejected_rows', 'issues'],
      auditRows,
      50,
    );

    await client.query(
      `INSERT INTO seed_meta (key, value, updated_at) VALUES ('baseline_version', $1, NOW())`,
      [BASELINE_SCHEMA_VERSION],
    );

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  return summary;
}
