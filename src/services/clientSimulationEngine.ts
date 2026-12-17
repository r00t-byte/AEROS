import type { AirportDataBundle } from '@/types/airportData';
import type {
  BaggageModel,
  FlightModel,
  GateModel,
  MaintenanceModel,
  PassengerModel,
  RetailModel,
  SecurityModel,
  StaffModel,
} from '@/types/airportModels';
import type { BackendDomainEvent, BackendSimulationStatus } from '@/store/useSimulationSettingsStore';

const AIRLINES = [
  { name: 'Air India', code: 'AI' },
  { name: 'IndiGo', code: '6E' },
  { name: 'Vistara', code: 'UK' },
  { name: 'SpiceJet', code: 'SG' },
  { name: 'Emirates', code: 'EK' },
  { name: 'Lufthansa', code: 'LH' },
  { name: 'Singapore Airlines', code: 'SQ' },
  { name: 'British Airways', code: 'BA' },
  { name: 'Qatar Airways', code: 'QR' },
] as const;

const DESTINATIONS = ['BOM', 'BLR', 'MAA', 'HYD', 'CCU', 'DXB', 'SIN', 'LHR', 'FRA', 'DOH', 'AMS', 'CDG'] as const;
const TERMINALS = ['T1', 'T2', 'T3'] as const;
const GATES = ['A1', 'A2', 'A4', 'A6', 'B3', 'B6', 'B12', 'B17', 'B29', 'C2', 'C5', 'D1'] as const;
const AIRCRAFT = ['A320', 'A321', 'B737', 'B777', 'A350', 'B787'] as const;
const FIRST_NAMES = ['Aarav', 'Vivaan', 'Aditya', 'Arjun', 'Ananya', 'Diya', 'Saanvi', 'Isha', 'Riya', 'Priya', 'Kabir', 'Meera'] as const;
const LAST_NAMES = ['Sharma', 'Patel', 'Kumar', 'Singh', 'Reddy', 'Gupta', 'Verma', 'Mehta', 'Nair', 'Iyer', 'Shah', 'Rao'] as const;
const STORES = ['Duty Free Plaza', 'WHSmith', 'Starbucks', 'Delhi Deli', 'Electronics Hub', 'Fashion Avenue', 'Relay Books'] as const;
const ITEMS = ['Coffee & Croissant', 'Travel Pillow', 'Duty Free Perfume', 'Noise Canceling Buds', 'Bestseller Novel', 'Masala Chai Box', 'Sunglasses'] as const;
const PAYMENT_METHODS = ['Card', 'UPI', 'Cash', 'Wallet'] as const;
const DEFECT_COMPONENTS = ['Hydraulic Pump', 'Avionics Bus', 'APU Starter', 'Landing Gear Sensor', 'Cabin Bleed Air', 'Weather Radar', 'Brake Assembly'] as const;
const DEFECT_ISSUES = ['Pressure fluctuation', 'Intermittent fault alert', 'Sensor calibration drift', 'Minor fluid seepage', 'Scheduled inspection check'] as const;
const BAG_AREAS = ['Belt 1', 'Belt 2', 'Belt 3', 'Sorting Area', 'Aircraft Hold', 'Transfer Area'] as const;

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: readonly T[]): T {
  return arr[randInt(0, arr.length - 1)];
}

function makeEventId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function getTickIntervalMs(speed: number): number {
  // Matches AirportOpsDashboard App.tsx: faster speed = shorter interval, bounded >= 100ms
  return Math.max(100, Math.round(1000 / Math.sqrt(Math.max(1, speed))));
}

export function getSimulationWindowFromFlights(flights: FlightModel[]): {
  startTime: string;
  simTime: string;
  endTime: string;
} {
  const latestDay = flights.reduce<string>((latest, f) => {
    const day = f.scheduledDepartureAt?.slice(0, 10);
    if (day && /^\d{4}-\d{2}-\d{2}$/.test(day) && day > latest) return day;
    return latest;
  }, '2024-12-30');

  return {
    startTime: `${latestDay}T00:00:00.000Z`,
    simTime: `${latestDay}T06:00:00.000Z`,
    endTime: `${latestDay}T23:59:00.000Z`,
  };
}

/**
 * Ensures the simulation day has active Scheduled/Boarding/Delayed flights so
 * status transitions fire immediately from the first ticks.
 */
export function prepareInitialBundleForSimulation(bundle: AirportDataBundle, simTimeIso: string): AirportDataBundle {
  const simDay = simTimeIso.slice(0, 10);
  const baseMs = new Date(`${simDay}T00:00:00.000Z`).getTime();
  let seededToday = false;

  const updatedFlights = bundle.flights.map((f, idx) => {
    if (!f.scheduledDepartureAt.startsWith(simDay)) return f;
    seededToday = true;
    const slotMinutes = 365 + (idx % 12) * 28; // Spread from 06:05 onward
    const schedDep = new Date(baseMs + slotMinutes * 60_000);
    const delayMin = idx % 4 === 0 ? randInt(10, 45) : 0;
    const estDep = new Date(schedDep.getTime() + delayMin * 60_000);
    const duration = f.durationMinutes && f.durationMinutes > 30 && f.durationMinutes < 720 ? f.durationMinutes : randInt(90, 260);
    const schedArr = new Date(schedDep.getTime() + duration * 60_000);
    const estArr = new Date(estDep.getTime() + duration * 60_000);

    return {
      ...f,
      scheduledDepartureAt: schedDep.toISOString(),
      estimatedDepartureAt: estDep.toISOString(),
      scheduledArrivalAt: schedArr.toISOString(),
      estimatedArrivalAt: estArr.toISOString(),
      delayMinutes: delayMin,
      delayCategory: delayMin > 0 ? 'Moderate' : 'On-Time',
      status: delayMin > 0 ? 'Delayed' : slotMinutes <= 385 ? 'Boarding' : 'Scheduled',
      updatedAt: simTimeIso,
    };
  });

  if (!seededToday && updatedFlights.length > 0) {
    // Re-anchor first 12 flights onto the simulation day if none matched
    for (let i = 0; i < Math.min(12, updatedFlights.length); i++) {
      const f = updatedFlights[i];
      const slotMinutes = 365 + i * 25;
      const schedDep = new Date(baseMs + slotMinutes * 60_000);
      const delayMin = i % 4 === 0 ? 15 : 0;
      const estDep = new Date(schedDep.getTime() + delayMin * 60_000);
      const schedArr = new Date(schedDep.getTime() + 150 * 60_000);
      const estArr = new Date(estDep.getTime() + 150 * 60_000);
      updatedFlights[i] = {
        ...f,
        scheduledDepartureAt: schedDep.toISOString(),
        estimatedDepartureAt: estDep.toISOString(),
        scheduledArrivalAt: schedArr.toISOString(),
        estimatedArrivalAt: estArr.toISOString(),
        delayMinutes: delayMin,
        delayCategory: delayMin > 0 ? 'Moderate' : 'On-Time',
        status: delayMin > 0 ? 'Delayed' : i < 3 ? 'Boarding' : 'Scheduled',
        updatedAt: simTimeIso,
      };
    }
  }

  return {
    ...bundle,
    flights: updatedFlights,
  };
}

function createSyntheticFlight(simTime: Date): FlightModel {
  const airline = pick(AIRLINES);
  const flightId = `${airline.code}-${randInt(1000, 9999)}`;
  const isOutbound = Math.random() < 0.5;
  const city = pick(DESTINATIONS);
  const origin = isOutbound ? 'DEL' : city;
  const destination = isOutbound ? city : 'DEL';
  const offsetMin = randInt(12, 95);
  const durationMin = randInt(75, 360);
  const delayMin = Math.random() < 0.25 ? randInt(10, 40) : 0;
  const schedDep = new Date(simTime.getTime() + offsetMin * 60_000);
  const estDep = new Date(schedDep.getTime() + delayMin * 60_000);
  const schedArr = new Date(schedDep.getTime() + durationMin * 60_000);
  const estArr = new Date(estDep.getTime() + durationMin * 60_000);
  const capacity = pick([180, 210, 250, 300, 340]);
  const bookedSeats = Math.round(capacity * (0.72 + Math.random() * 0.26));
  const terminal = pick(TERMINALS);
  const gate = pick(GATES);
  const isIntl = ['DXB', 'SIN', 'LHR', 'FRA', 'DOH', 'AMS', 'CDG'].includes(city);

  return {
    flightId,
    airlineName: airline.name,
    airlineCode: airline.code,
    origin,
    destination,
    scheduledDepartureAt: schedDep.toISOString(),
    estimatedDepartureAt: estDep.toISOString(),
    scheduledArrivalAt: schedArr.toISOString(),
    estimatedArrivalAt: estArr.toISOString(),
    aircraftType: pick(AIRCRAFT),
    registration: `VT-${String.fromCharCode(65 + randInt(0, 25))}${String.fromCharCode(65 + randInt(0, 25))}${String.fromCharCode(65 + randInt(0, 25))}`,
    capacity,
    bookedSeats,
    status: delayMin > 0 ? 'Delayed' : offsetMin <= 30 ? 'Boarding' : 'Scheduled',
    delayMinutes: delayMin,
    delayReason: delayMin > 0 ? pick(['ATC', 'WX', 'TECH', 'CREW']) : '',
    terminal,
    gate,
    isInternational: isIntl,
    distanceKm: isIntl ? randInt(2200, 7200) : randInt(550, 2100),
    durationMinutes: durationMin,
    updatedAt: simTime.toISOString(),
    isCargo: false,
    delayCategory: delayMin > 0 ? 'Moderate' : 'On-Time',
    loadFactor: Number(((bookedSeats / capacity) * 100).toFixed(2)),
    passengerCount: bookedSeats,
    reliabilityScore: Number((0.75 + Math.random() * 0.24).toFixed(2)),
    timeOfDay: simTime.getUTCHours() < 12 ? 'Morning' : simTime.getUTCHours() < 18 ? 'Afternoon' : 'Evening',
    dayOfWeek: 'Mon',
    overnight: false,
    season: 'Winter',
    routeType: isIntl ? 'Long-Haul Intl' : 'Domestic',
    raw: [],
  };
}

function createSyntheticPassenger(flight: FlightModel, simTime: Date): PassengerModel {
  const firstName = pick(FIRST_NAMES);
  const lastName = pick(LAST_NAMES);
  const age = randInt(19, 72);
  const travelClass = Math.random() < 0.72 ? 'Economy' : Math.random() < 0.7 ? 'Business' : 'First';
  const checkInAt = new Date(simTime.getTime() - randInt(15, 65) * 60_000).toISOString();
  const idSuffix = `${Date.now().toString().slice(-5)}${randInt(10, 99)}`;

  return {
    passengerId: `PAX-${idSuffix}`,
    profileId: `PROF-${idSuffix}`,
    pnrCode: `PNR${randInt(100000, 999999)}`,
    firstName,
    lastName,
    nationality: Math.random() < 0.7 ? 'India' : pick(['UK', 'Germany', 'UAE', 'Singapore', 'USA']),
    dateOfBirth: `${2024 - age}-0${randInt(1, 9)}-${randInt(10, 28)}`,
    gender: Math.random() < 0.5 ? 'Male' : 'Female',
    seat: `${randInt(1, 36)}${String.fromCharCode(65 + randInt(0, 5))}`,
    travelClass,
    flightNumber: flight.flightId,
    checkInAt,
    boardingAt: simTime.toISOString(),
    gate: flight.gate,
    minutesBeforeDeparture: randInt(10, 45),
    email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@example.com`,
    phone: `+91-98${randInt(10000000, 99999999)}`,
    isSpecialAssistance: Math.random() < 0.08,
    statusScore: Number((0.4 + Math.random() * 0.6).toFixed(2)),
    isFrequentFlyer: Math.random() < 0.28,
    cabinClass: travelClass,
    age,
    ageBand: age < 26 ? 'Youth' : age < 55 ? 'Adult' : 'Senior',
    raw: [],
  };
}

function createSyntheticRetail(flight: FlightModel, simTime: Date): RetailModel {
  const gross = randInt(250, 12500);
  const discount = Math.random() < 0.25 ? Math.round(gross * 0.1) : 0;
  const net = gross - discount;

  return {
    transactionId: `TX-${Date.now().toString().slice(-6)}-${randInt(10, 99)}`,
    staffId: `STF-${randInt(100, 499)}`,
    storeName: pick(STORES),
    channel: 'POS',
    passengerPnrCode: `PNR${randInt(100000, 999999)}`,
    flightNumber: flight.flightId,
    purchasedAt: simTime.toISOString(),
    itemName: pick(ITEMS),
    quantity: randInt(1, 3),
    grossAmount: gross,
    netAmount: net,
    paymentMethod: pick(PAYMENT_METHODS),
    currency: 'INR',
    discountAmount: discount,
    terminal: flight.terminal,
    location: `Concourse ${flight.terminal}`,
    isTaxFree: flight.isInternational && Math.random() < 0.4,
    raw: [],
  };
}

function createSyntheticSecurity(simTime: Date): SecurityModel {
  const queuePos = randInt(1, 10);
  const isEscalated = queuePos >= 7 || Math.random() < 0.12;
  const terminal = pick(TERMINALS);
  const gate = pick(GATES);
  const checkedInAt = new Date(simTime.getTime() - randInt(2, 18) * 60_000).toISOString();

  return {
    screeningId: `SEC-${Date.now().toString().slice(-6)}-${randInt(10, 99)}`,
    name: `PNR${randInt(100000, 999999)} (PAX-${randInt(1000, 9999)})`,
    department: `XRAY-${randInt(1, 6)}`,
    role: isEscalated ? 'Flagged' : 'Clear',
    screeningDate: simTime.toISOString(),
    checkedInAt,
    completedAt: simTime.toISOString(),
    terminal,
    gate,
    staffId: `STF-${randInt(100, 499)}`,
    queuePosition: queuePos,
    isEscalated,
    note: isEscalated ? 'Secondary bag inspection triggered' : 'Standard clearance',
    reviewedAt: simTime.toISOString(),
    language: 'SHIFT-1',
    raw: [],
  };
}

function createSyntheticBaggage(flight: FlightModel, simTime: Date): BaggageModel {
  const isDelayed = Math.random() < 0.12;
  const stage = isDelayed ? 'Sorting' : pick(['Check-In', 'Screening', 'Loading', 'Loaded']);
  const status = isDelayed ? 'Delayed' : stage === 'Loaded' ? 'Loaded' : 'In-Transit';

  return {
    baggageId: `BAG-${Date.now().toString().slice(-6)}-${randInt(10, 99)}`,
    bagTag: `DEL${randInt(100000, 999999)}`,
    flightNumber: flight.flightId,
    passengerPnrCode: `PNR${randInt(100000, 999999)}`,
    weightKg: randInt(8, 31),
    dimensions: '55x40x23cm',
    handlingStage: stage,
    belt: `Belt ${randInt(1, 6)}`,
    scannedAt: new Date(simTime.getTime() - 10 * 60_000).toISOString(),
    recordedAt: new Date(simTime.getTime() - 5 * 60_000).toISOString(),
    pieceCount: 1,
    status,
    isOversize: Math.random() < 0.08,
    priorityScore: Number(Math.random().toFixed(2)),
    area: pick(BAG_AREAS),
    handledAt: simTime.toISOString(),
    isDelayed,
    note: isDelayed ? 'Hold for security rescan' : 'Routing nominal',
    raw: [],
  };
}

function createSyntheticGateEvent(flight: FlightModel, simTime: Date, eventType: string, isCritical = false): GateModel {
  return {
    eventId: `GE-${Date.now().toString().slice(-6)}-${randInt(10, 99)}`,
    flightNumber: flight.flightId,
    gate: flight.gate,
    terminal: flight.terminal,
    eventType,
    eventAt: simTime.toISOString(),
    staffId: `STF-${randInt(100, 499)}`,
    durationMinutes: randInt(5, 35),
    category: isCritical ? 'Alert' : 'Routine',
    isCritical,
    message: `${flight.flightId} ${eventType.toLowerCase()} at ${flight.terminal}/${flight.gate}`,
    createdAt: simTime.toISOString(),
    updatedAt: simTime.toISOString(),
    scheduledAt: flight.scheduledDepartureAt,
    raw: [],
  };
}

function createSyntheticMaintenance(flight: FlightModel, simTime: Date): MaintenanceModel {
  const isCritical = Math.random() < 0.25;
  const component = pick(DEFECT_COMPONENTS);
  const issue = pick(DEFECT_ISSUES);

  return {
    workOrderId: `WO-${Date.now().toString().slice(-6)}-${randInt(10, 99)}`,
    aircraftRegistration: flight.registration,
    flightNumber: flight.flightId,
    workType: isCritical ? 'Unscheduled' : pick(['Line Check', 'Preventive', 'Inspection']),
    assetId: `AST-${randInt(100, 999)}`,
    openedAt: simTime.toISOString(),
    closedAt: '',
    priority: isCritical ? 1 : randInt(2, 4),
    severityScore: isCritical ? randInt(80, 98) : randInt(25, 65),
    issueDescription: issue,
    component,
    occurrenceCount: 1,
    staffId: `TECH-${randInt(100, 220)}`,
    isDeferred: false,
    isCritical,
    note: `${component}: ${issue}`,
    raw: [],
  };
}

export function runClientSimulationTick(
  bundle: AirportDataBundle,
  sim: BackendSimulationStatus,
): {
  nextBundle: AirportDataBundle;
  nextSim: BackendSimulationStatus;
  newEvents: BackendDomainEvent[];
} {
  const currentMs = new Date(sim.simTime).getTime();
  const startMs = new Date(sim.startTime).getTime();
  const endMs = new Date(sim.endTime).getTime();
  const speed = Math.max(1, sim.speed);

  let nextMs = currentMs + speed * 1000;
  let wrapped = false;
  if (nextMs > endMs) {
    nextMs = startMs;
    wrapped = true;
  }
  const nextTime = new Date(nextMs);
  const nextIso = nextTime.toISOString();
  const simDay = nextIso.slice(0, 10);

  const newEvents: BackendDomainEvent[] = [];

  let flights = bundle.flights.slice();
  let passengers = bundle.passengers.slice();
  let baggage = bundle.baggage.slice();
  let gate = bundle.gate.slice();
  let security = bundle.security.slice();
  let maintenance = bundle.maintenance.slice();
  let retail = bundle.retail.slice();
  let staff = bundle.staff.slice();

  // 1. Time-driven flight status transitions (AirportOpsDashboard state machine)
  flights = flights.map((f) => {
    if (!f.scheduledDepartureAt.startsWith(simDay) && !f.updatedAt.startsWith(simDay)) {
      return f;
    }
    if (f.status === 'Cancelled') return f;

    const schedDep = new Date(f.scheduledDepartureAt);
    const estDep = new Date(f.estimatedDepartureAt || f.scheduledDepartureAt);
    const estArr = new Date(f.estimatedArrivalAt || f.scheduledArrivalAt);

    let newStatus = f.status;
    if (nextTime >= estArr) {
      newStatus = 'Arrived';
    } else if (nextTime >= estDep && nextTime < estArr) {
      newStatus = 'Departed';
    } else if (nextTime >= new Date(estDep.getTime() - 30 * 60_000) && nextTime < estDep) {
      newStatus = 'Boarding';
    } else if ((f.delayMinutes ?? 0) > 0 && nextTime >= schedDep && nextTime < estDep) {
      newStatus = 'Delayed';
    } else if (nextTime < schedDep) {
      newStatus = 'Scheduled';
    }

    if (newStatus !== f.status) {
      newEvents.push({
        id: makeEventId('evt-flt'),
        type:
          newStatus === 'Delayed'
            ? 'flight:delayed'
            : newStatus === 'Departed'
              ? 'flight:departed'
              : newStatus === 'Arrived'
                ? 'flight:arrived'
                : 'flight:status-change',
        timestamp: nextIso,
        severity: newStatus === 'Delayed' ? 'warning' : 'info',
        title: `${f.flightId} → ${newStatus}`,
        description: `${f.airlineName} ${f.origin} → ${f.destination} at ${f.terminal}/${f.gate}${
          (f.delayMinutes ?? 0) > 0 ? ` (${f.delayMinutes}m delay)` : ''
        }`,
        entityId: f.flightId,
        acknowledged: false,
      });

      gate.unshift(createSyntheticGateEvent(f, nextTime, newStatus === 'Boarding' ? 'Boarding Start' : newStatus));
      return { ...f, status: newStatus, updatedAt: nextIso };
    }
    return f;
  });

  if (wrapped) {
    // Re-seed flight windows on wrap so the next 24h cycle stays dynamic
    const reseeded = prepareInitialBundleForSimulation({ ...bundle, flights }, nextIso);
    flights = reseeded.flights;
  }

  // Scale operation bursts cleanly:
  // At 1x (1000ms interval): 1 active update per tick (easy to follow, fast and active)
  // At 120x (100ms interval): ~10 ops per tick = ~100 ops/sec (superfast!)
  const opBurst = speed <= 1 ? 1 : Math.min(12, Math.max(2, Math.round(Math.pow(speed, 0.5))));

  for (let b = 0; b < opBurst; b++) {
    const roll = Math.random();

    // Auto-reload a brand new flight periodically (or keep at least 12 active today)
    const activeTodayCount = flights.filter(
      (f) => f.scheduledDepartureAt.startsWith(simDay) && f.status !== 'Arrived' && f.status !== 'Cancelled',
    ).length;

    if (activeTodayCount < 10 || roll < 0.2) {
      const created = createSyntheticFlight(nextTime);
      flights.unshift(created);
      gate.unshift(createSyntheticGateEvent(created, nextTime, 'Assigned'));
      if (b === 0 || speed >= 30) {
        newEvents.push({
          id: makeEventId('evt-newflt'),
          type: 'flight:status-change',
          timestamp: nextIso,
          severity: 'info',
          title: `New Flight ${created.flightId}`,
          description: `${created.airlineName} ${created.origin} → ${created.destination} assigned ${created.terminal}/${created.gate}`,
          entityId: created.flightId,
          acknowledged: false,
        });
      }
    }

    // Mutate an existing flight (delay / recovery / gate shift / boarding progress)
    if (flights.length > 0 && roll < 0.65) {
      const idx = randInt(0, Math.min(flights.length - 1, 40));
      const f = flights[idx];
      if (f && f.status !== 'Cancelled') {
        if (Math.random() < 0.35 && (f.delayMinutes ?? 0) === 0) {
          const added = randInt(10, 35);
          const nextEstDep = new Date(new Date(f.estimatedDepartureAt || f.scheduledDepartureAt).getTime() + added * 60_000);
          const nextEstArr = new Date(new Date(f.estimatedArrivalAt || f.scheduledArrivalAt).getTime() + added * 60_000);
          flights[idx] = {
            ...f,
            status: 'Delayed',
            delayMinutes: added,
            delayCategory: 'Moderate',
            delayReason: pick(['ATC', 'WX', 'CREW', 'TECH']),
            estimatedDepartureAt: nextEstDep.toISOString(),
            estimatedArrivalAt: nextEstArr.toISOString(),
            updatedAt: nextIso,
          };
          if (b < 2) {
            newEvents.push({
              id: makeEventId('evt-dly'),
              type: 'flight:delayed',
              timestamp: nextIso,
              severity: 'warning',
              title: `${f.flightId} delayed +${added}m`,
              description: `${f.airlineName} ${f.origin} → ${f.destination} (${f.terminal}/${f.gate})`,
              entityId: f.flightId,
              acknowledged: false,
            });
          }
        } else if (f.status === 'Scheduled') {
          flights[idx] = { ...f, status: 'Boarding', updatedAt: nextIso };
          gate.unshift(createSyntheticGateEvent(flights[idx], nextTime, 'Boarding Start'));
        } else if (f.status === 'Boarding') {
          flights[idx] = { ...f, status: 'Departed', updatedAt: nextIso };
          gate.unshift(createSyntheticGateEvent(flights[idx], nextTime, 'Departure'));
        } else if (f.status === 'Delayed' && Math.random() < 0.45) {
          flights[idx] = { ...f, status: 'Boarding', delayMinutes: Math.max(0, (f.delayMinutes ?? 0) - 10), updatedAt: nextIso };
        }
      }
    }

    const anchorFlight = flights[randInt(0, Math.min(flights.length - 1, 25))];

    // Auto-reload new passenger + check-in/boarding update
    if (anchorFlight && (roll >= 0.15 && roll < 0.48)) {
      const newPax = createSyntheticPassenger(anchorFlight, nextTime);
      passengers.unshift(newPax);
      if (passengers.length > 10 && Math.random() < 0.5) {
        const pIdx = randInt(1, Math.min(passengers.length - 1, 30));
        passengers[pIdx] = {
          ...passengers[pIdx],
          boardingAt: nextIso,
          statusScore: Number(Math.min(1, (passengers[pIdx].statusScore ?? 0.5) + 0.15).toFixed(2)),
        };
      }
    }

    // Security queue spike / clearance / new entry
    if (roll >= 0.25 && roll < 0.65) {
      const newSec = createSyntheticSecurity(nextTime);
      security.unshift(newSec);
      if (newSec.isEscalated && b < 2) {
        newEvents.push({
          id: makeEventId('evt-sec'),
          type: 'security:queue-spike',
          timestamp: nextIso,
          severity: 'warning',
          title: `Queue spike: ${newSec.terminal}/${newSec.gate}`,
          description: `${newSec.name} queue #${newSec.queuePosition} · ${newSec.note}`,
          entityId: newSec.screeningId,
          acknowledged: false,
        });
      }
      if (security.length > 10) {
        const sIdx = randInt(1, Math.min(security.length - 1, 40));
        const curr = security[sIdx];
        const nextQueue = curr.isEscalated ? randInt(1, 3) : Math.min(12, (curr.queuePosition ?? 2) + 2);
        const escalated = nextQueue >= 7;
        security[sIdx] = {
          ...curr,
          queuePosition: nextQueue,
          isEscalated: escalated,
          role: escalated ? 'Flagged' : 'Clear',
          completedAt: nextIso,
        };
      }
    }

    // Baggage handling + auto-reload new bag
    if (anchorFlight && (roll >= 0.35 && roll < 0.72)) {
      const newBag = createSyntheticBaggage(anchorFlight, nextTime);
      baggage.unshift(newBag);
      if (newBag.isDelayed && b < 2) {
        newEvents.push({
          id: makeEventId('evt-bag'),
          type: 'bag:mishandled',
          timestamp: nextIso,
          severity: 'critical',
          title: `Bag ${newBag.bagTag} delayed`,
          description: `Flight ${newBag.flightNumber} — held at ${newBag.area}`,
          entityId: newBag.baggageId,
          acknowledged: false,
        });
      }
      if (baggage.length > 10) {
        const bIdx = randInt(1, Math.min(baggage.length - 1, 40));
        const curr = baggage[bIdx];
        const clearing = curr.isDelayed && Math.random() < 0.5;
        baggage[bIdx] = {
          ...curr,
          isDelayed: clearing ? false : curr.isDelayed,
          status: clearing ? 'Loaded' : curr.status,
          handlingStage: clearing ? 'Loaded' : 'Loading',
          handledAt: nextIso,
        };
      }
    }

    // Maintenance open / resolve + new work order
    if (anchorFlight && (roll >= 0.5 && roll < 0.85)) {
      if (Math.random() < 0.55) {
        const newMaint = createSyntheticMaintenance(anchorFlight, nextTime);
        maintenance.unshift(newMaint);
        if (newMaint.isCritical && b < 2) {
          newEvents.push({
            id: makeEventId('evt-mx'),
            type: 'maintenance:opened',
            timestamp: nextIso,
            severity: 'critical',
            title: `Maintenance Alert: ${newMaint.aircraftRegistration}`,
            description: `${newMaint.component} · ${newMaint.issueDescription}`,
            entityId: newMaint.workOrderId,
            acknowledged: false,
          });
        }
      } else if (maintenance.length > 0) {
        const mIdx = randInt(0, Math.min(maintenance.length - 1, 30));
        const ml = maintenance[mIdx];
        const resolved = !ml.closedAt;
        maintenance[mIdx] = {
          ...ml,
          isCritical: resolved ? false : true,
          priority: resolved ? 5 : 1,
          closedAt: resolved ? nextIso : '',
        };
        if (b < 1) {
          newEvents.push({
            id: makeEventId('evt-mxr'),
            type: resolved ? 'maintenance:resolved' : 'maintenance:opened',
            timestamp: nextIso,
            severity: resolved ? 'info' : 'critical',
            title: `Maintenance ${resolved ? 'Cleared' : 'Alert'}: ${ml.aircraftRegistration}`,
            description: `${ml.component} · ${ml.issueDescription}`,
            entityId: ml.workOrderId,
            acknowledged: false,
          });
        }
      }
    }

    // Retail transaction auto-reload
    if (anchorFlight && roll >= 0.45) {
      const tx = createSyntheticRetail(anchorFlight, nextTime);
      retail.unshift(tx);
    }

    // Staff shift rotation
    if (staff.length > 0 && Math.random() < 0.25) {
      const stIdx = randInt(0, Math.min(staff.length - 1, 40));
      const person = staff[stIdx];
      staff[stIdx] = {
        ...person,
        terminal: pick(TERMINALS),
        gate: pick(GATES),
        lastReviewedAt: simDay,
      };
    }
  }

  // Cap slices so memory stays constant even after hours at 120x
  if (flights.length > 1500) flights = flights.slice(0, 1500);
  if (passengers.length > 3500) passengers = passengers.slice(0, 3500);
  if (baggage.length > 3500) baggage = baggage.slice(0, 3500);
  if (gate.length > 2000) gate = gate.slice(0, 2000);
  if (security.length > 3200) security = security.slice(0, 3200);
  if (maintenance.length > 1000) maintenance = maintenance.slice(0, 1000);
  if (retail.length > 4000) retail = retail.slice(0, 4000);

  return {
    nextBundle: {
      flights,
      passengers,
      baggage,
      gate,
      security,
      maintenance,
      retail,
      staff,
    },
    nextSim: {
      ...sim,
      simTime: nextIso,
      tickCount: sim.tickCount + 1,
    },
    newEvents: newEvents.slice(0, 8),
  };
}
