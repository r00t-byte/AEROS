-- AEROS - Airport Enterprise Resource & Operations System (DEL) PostgreSQL Schema
-- Based on Dataset/data_dictionary.md & application domain models

CREATE TABLE IF NOT EXISTS flights (
  flight_id TEXT PRIMARY KEY,
  airline_name TEXT NOT NULL,
  airline_code TEXT NOT NULL,
  origin TEXT NOT NULL,
  destination TEXT NOT NULL,
  scheduled_departure_at TIMESTAMPTZ NOT NULL,
  estimated_departure_at TIMESTAMPTZ NOT NULL,
  scheduled_arrival_at TIMESTAMPTZ NOT NULL,
  estimated_arrival_at TIMESTAMPTZ NOT NULL,
  aircraft_type TEXT NOT NULL,
  registration TEXT NOT NULL,
  capacity INTEGER CHECK (capacity IS NULL OR capacity > 0),
  booked_seats INTEGER CHECK (booked_seats IS NULL OR booked_seats >= 0),
  status TEXT NOT NULL,
  delay_minutes INTEGER NOT NULL DEFAULT 0 CHECK (delay_minutes >= 0),
  delay_reason TEXT NOT NULL DEFAULT '',
  terminal TEXT NOT NULL,
  gate TEXT NOT NULL,
  is_international BOOLEAN NOT NULL DEFAULT FALSE,
  distance_km INTEGER CHECK (distance_km IS NULL OR distance_km >= 0),
  duration_minutes INTEGER CHECK (duration_minutes IS NULL OR duration_minutes >= 0),
  updated_at TIMESTAMPTZ NOT NULL,
  is_cargo BOOLEAN NOT NULL DEFAULT FALSE,
  delay_category TEXT NOT NULL DEFAULT 'On-Time',
  load_factor DOUBLE PRECISION CHECK (load_factor IS NULL OR (load_factor >= 0 AND load_factor <= 100)),
  passenger_count INTEGER CHECK (passenger_count IS NULL OR passenger_count >= 0),
  reliability_score DOUBLE PRECISION CHECK (reliability_score IS NULL OR (reliability_score >= 0 AND reliability_score <= 1)),
  time_of_day TEXT NOT NULL DEFAULT '',
  day_of_week TEXT NOT NULL DEFAULT '',
  overnight BOOLEAN NOT NULL DEFAULT FALSE,
  season TEXT NOT NULL DEFAULT '',
  route_type TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS passengers (
  passenger_id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  pnr_code TEXT NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  nationality TEXT NOT NULL,
  date_of_birth DATE,
  gender TEXT NOT NULL DEFAULT '',
  seat TEXT NOT NULL DEFAULT '',
  travel_class TEXT NOT NULL DEFAULT '',
  flight_number TEXT NOT NULL REFERENCES flights(flight_id) ON UPDATE CASCADE ON DELETE CASCADE,
  check_in_at TIMESTAMPTZ,
  boarding_at TIMESTAMPTZ,
  gate TEXT NOT NULL DEFAULT '',
  minutes_before_departure INTEGER CHECK (minutes_before_departure IS NULL OR minutes_before_departure >= 0),
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  is_special_assistance BOOLEAN NOT NULL DEFAULT FALSE,
  status_score DOUBLE PRECISION,
  is_frequent_flyer BOOLEAN NOT NULL DEFAULT FALSE,
  cabin_class TEXT NOT NULL DEFAULT '',
  age INTEGER CHECK (age IS NULL OR (age >= 0 AND age <= 120)),
  age_band TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS baggage (
  baggage_id TEXT PRIMARY KEY,
  bag_tag TEXT NOT NULL,
  flight_number TEXT NOT NULL REFERENCES flights(flight_id) ON UPDATE CASCADE ON DELETE CASCADE,
  passenger_pnr_code TEXT NOT NULL,
  weight_kg DOUBLE PRECISION CHECK (weight_kg IS NULL OR (weight_kg > 0 AND weight_kg <= 100)),
  dimensions TEXT NOT NULL DEFAULT '',
  handling_stage TEXT NOT NULL DEFAULT '',
  belt TEXT NOT NULL DEFAULT '',
  scanned_at TIMESTAMPTZ,
  recorded_at TIMESTAMPTZ,
  piece_count INTEGER CHECK (piece_count IS NULL OR piece_count >= 1),
  status TEXT NOT NULL DEFAULT '',
  is_oversize BOOLEAN NOT NULL DEFAULT FALSE,
  priority_score DOUBLE PRECISION DEFAULT 0,
  area TEXT NOT NULL DEFAULT '',
  handled_at TIMESTAMPTZ,
  is_delayed BOOLEAN NOT NULL DEFAULT FALSE,
  note TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS gate_events (
  event_id TEXT PRIMARY KEY,
  flight_number TEXT NOT NULL REFERENCES flights(flight_id) ON UPDATE CASCADE ON DELETE CASCADE,
  gate TEXT NOT NULL,
  terminal TEXT NOT NULL,
  event_type TEXT NOT NULL,
  event_at TIMESTAMPTZ NOT NULL,
  staff_id TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER CHECK (duration_minutes IS NULL OR duration_minutes >= 0),
  category TEXT NOT NULL DEFAULT '',
  is_critical BOOLEAN NOT NULL DEFAULT FALSE,
  message TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  scheduled_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS security_screening (
  screening_id TEXT PRIMARY KEY,
  pnr_code TEXT NOT NULL,
  passenger_id TEXT NOT NULL,
  queue_position INTEGER NOT NULL DEFAULT 1 CHECK (queue_position >= 0),
  screening_date TIMESTAMPTZ NOT NULL,
  checked_in_at TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL,
  clearance_status TEXT NOT NULL DEFAULT 'Clear',
  alert_note TEXT NOT NULL DEFAULT '',
  is_escalated BOOLEAN NOT NULL DEFAULT FALSE,
  staff_id TEXT NOT NULL DEFAULT '',
  checkpoint_scanner TEXT NOT NULL DEFAULT 'XRAY-1',
  wait_seconds INTEGER NOT NULL DEFAULT 60 CHECK (wait_seconds >= 0),
  secondary_screening BOOLEAN NOT NULL DEFAULT FALSE,
  prohibited_item BOOLEAN NOT NULL DEFAULT FALSE,
  shift_id TEXT NOT NULL DEFAULT '',
  throughput_per_hour INTEGER NOT NULL DEFAULT 400 CHECK (throughput_per_hour >= 0),
  lane_capacity INTEGER NOT NULL DEFAULT 200 CHECK (lane_capacity >= 0),
  processed_count INTEGER NOT NULL DEFAULT 200 CHECK (processed_count >= 0),
  is_priority_lane BOOLEAN NOT NULL DEFAULT FALSE,
  terminal TEXT NOT NULL DEFAULT 'T3',
  gate TEXT NOT NULL DEFAULT 'B12'
);

CREATE TABLE IF NOT EXISTS staff_shifts (
  staff_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  department TEXT NOT NULL,
  role TEXT NOT NULL,
  shift_date DATE,
  shift_start_at TIMESTAMPTZ,
  shift_end_at TIMESTAMPTZ,
  terminal TEXT NOT NULL DEFAULT '',
  gate TEXT NOT NULL DEFAULT '',
  assignment_id TEXT NOT NULL DEFAULT '',
  skill_level INTEGER CHECK (skill_level IS NULL OR (skill_level >= 1 AND skill_level <= 10)),
  is_supervisor BOOLEAN NOT NULL DEFAULT FALSE,
  note TEXT NOT NULL DEFAULT '',
  last_reviewed_at DATE,
  language TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS retail_transactions (
  transaction_id TEXT PRIMARY KEY,
  staff_id TEXT NOT NULL DEFAULT '',
  store_name TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT '',
  passenger_pnr_code TEXT NOT NULL DEFAULT '',
  flight_number TEXT NOT NULL REFERENCES flights(flight_id) ON UPDATE CASCADE ON DELETE CASCADE,
  purchased_at TIMESTAMPTZ NOT NULL,
  item_name TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  gross_amount DOUBLE PRECISION NOT NULL CHECK (gross_amount >= 0),
  net_amount DOUBLE PRECISION NOT NULL CHECK (net_amount >= 0),
  payment_method TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT 'INR',
  discount_amount DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  terminal TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  is_tax_free BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS maintenance_logs (
  work_order_id TEXT PRIMARY KEY,
  aircraft_registration TEXT NOT NULL,
  flight_number TEXT NOT NULL REFERENCES flights(flight_id) ON UPDATE CASCADE ON DELETE CASCADE,
  work_type TEXT NOT NULL,
  asset_id TEXT NOT NULL DEFAULT '',
  opened_at TIMESTAMPTZ NOT NULL,
  closed_at TIMESTAMPTZ,
  priority INTEGER CHECK (priority IS NULL OR (priority >= 1 AND priority <= 5)),
  severity_score INTEGER CHECK (severity_score IS NULL OR severity_score >= 0),
  issue_description TEXT NOT NULL DEFAULT '',
  component TEXT NOT NULL DEFAULT '',
  occurrence_count INTEGER NOT NULL DEFAULT 1 CHECK (occurrence_count >= 0),
  staff_id TEXT NOT NULL DEFAULT '',
  is_deferred BOOLEAN NOT NULL DEFAULT FALSE,
  is_critical BOOLEAN NOT NULL DEFAULT FALSE,
  note TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS simulation_state (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  sim_time TIMESTAMPTZ NOT NULL,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  speed INTEGER NOT NULL DEFAULT 1 CHECK (speed >= 1),
  running BOOLEAN NOT NULL DEFAULT TRUE,
  tick_count BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS seed_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS domain_events (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS data_validation_audit (
  id SERIAL PRIMARY KEY,
  dataset_name TEXT NOT NULL,
  total_rows INTEGER NOT NULL,
  inserted_rows INTEGER NOT NULL,
  sanitized_rows INTEGER NOT NULL,
  rejected_rows INTEGER NOT NULL,
  issues JSONB NOT NULL DEFAULT '[]'::jsonb,
  migrated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_flights_status ON flights(status);
CREATE INDEX IF NOT EXISTS idx_flights_sched_dep ON flights(scheduled_departure_at);
CREATE INDEX IF NOT EXISTS idx_flights_gate ON flights(gate);
CREATE INDEX IF NOT EXISTS idx_passengers_flight ON passengers(flight_number);
CREATE INDEX IF NOT EXISTS idx_passengers_pnr ON passengers(pnr_code);
CREATE INDEX IF NOT EXISTS idx_baggage_flight ON baggage(flight_number);
CREATE INDEX IF NOT EXISTS idx_baggage_pnr ON baggage(passenger_pnr_code);
CREATE INDEX IF NOT EXISTS idx_gate_events_flight ON gate_events(flight_number);
CREATE INDEX IF NOT EXISTS idx_gate_events_gate ON gate_events(gate);
CREATE INDEX IF NOT EXISTS idx_security_passenger ON security_screening(passenger_id);
CREATE INDEX IF NOT EXISTS idx_retail_flight ON retail_transactions(flight_number);
CREATE INDEX IF NOT EXISTS idx_maintenance_flight ON maintenance_logs(flight_number);
CREATE INDEX IF NOT EXISTS idx_domain_events_ts ON domain_events(created_at DESC);
