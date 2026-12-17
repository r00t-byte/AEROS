import Papa from 'papaparse';
import { airportDataFiles } from '@/constants/dataFiles';
import type {
  AirportDataBundle,
  AirportDataSliceName,
} from '@/types/airportData';
import type {
  BaggageModel,
  CsvRow,
  FlightModel,
  GateModel,
  MaintenanceModel,
  PassengerModel,
  RetailModel,
  SecurityModel,
  StaffModel,
} from '@/types/airportModels';

let airportDataPromise: Promise<AirportDataBundle> | null = null;

function rowValue(row: CsvRow, index: number) {
  const value = row[index];
  return value === undefined ? '' : value.trim();
}

function toOptionalNumber(value: string) {
  if (!value) {
    return null;
  }

  const parsed = Number(value);
  return Number.isNaN(parsed) ? null : parsed;
}

function toBoolean(value: string) {
  return value.toLowerCase() === 'true';
}

function normalizeRow(row: string[]) {
  return row.map((value) => value.trim()) as CsvRow;
}

async function loadCsvRows(path: string) {
  const response = await fetch(path);

  if (!response.ok) {
    throw new Error(`Failed to load ${path}: ${response.status} ${response.statusText}`);
  }

  const text = await response.text();
  const parsed = Papa.parse<string[]>(text, {
    header: false,
    skipEmptyLines: true,
  });

  if (parsed.errors.length > 0) {
    throw new Error(`Failed to parse ${path}: ${parsed.errors[0]?.message ?? 'Unknown CSV parse error'}`);
  }

  const rows = parsed.data as string[][];
  return rows.map(normalizeRow);
}

function mapFlights(rows: CsvRow[]): FlightModel[] {
  return rows.map((row) => ({
    flightId: rowValue(row, 0),
    airlineName: rowValue(row, 1),
    airlineCode: rowValue(row, 2),
    origin: rowValue(row, 3),
    destination: rowValue(row, 4),
    scheduledDepartureAt: rowValue(row, 5),
    estimatedDepartureAt: rowValue(row, 6),
    scheduledArrivalAt: rowValue(row, 7),
    estimatedArrivalAt: rowValue(row, 8),
    aircraftType: rowValue(row, 9),
    registration: rowValue(row, 10),
    capacity: toOptionalNumber(rowValue(row, 11)),
    bookedSeats: toOptionalNumber(rowValue(row, 12)),
    status: rowValue(row, 13),
    delayMinutes: toOptionalNumber(rowValue(row, 14)),
    delayReason: rowValue(row, 15),
    terminal: rowValue(row, 16),
    gate: rowValue(row, 17),
    isInternational: toBoolean(rowValue(row, 18)),
    distanceKm: toOptionalNumber(rowValue(row, 19)),
    durationMinutes: toOptionalNumber(rowValue(row, 20)),
    updatedAt: rowValue(row, 21),
    isCargo: toBoolean(rowValue(row, 22)),
    delayCategory: rowValue(row, 23),
    loadFactor: toOptionalNumber(rowValue(row, 24)),
    passengerCount: toOptionalNumber(rowValue(row, 25)),
    reliabilityScore: toOptionalNumber(rowValue(row, 26)),
    timeOfDay: rowValue(row, 27),
    dayOfWeek: rowValue(row, 28),
    overnight: toBoolean(rowValue(row, 29)),
    season: rowValue(row, 30),
    routeType: rowValue(row, 31),
    raw: row,
  }));
}

function mapPassengers(rows: CsvRow[]): PassengerModel[] {
  return rows.map((row) => ({
    passengerId: rowValue(row, 0),
    profileId: rowValue(row, 1),
    pnrCode: rowValue(row, 2),
    firstName: rowValue(row, 3),
    lastName: rowValue(row, 4),
    nationality: rowValue(row, 5),
    dateOfBirth: rowValue(row, 6),
    gender: rowValue(row, 7),
    seat: rowValue(row, 8),
    travelClass: rowValue(row, 9),
    flightNumber: rowValue(row, 10),
    checkInAt: rowValue(row, 11),
    boardingAt: rowValue(row, 12),
    gate: rowValue(row, 13),
    minutesBeforeDeparture: toOptionalNumber(rowValue(row, 14)),
    email: rowValue(row, 18),
    phone: rowValue(row, 19),
    isSpecialAssistance: toBoolean(rowValue(row, 22)),
    statusScore: toOptionalNumber(rowValue(row, 23)),
    isFrequentFlyer: toBoolean(rowValue(row, 24)),
    cabinClass: rowValue(row, 25),
    age: toOptionalNumber(rowValue(row, 26)),
    ageBand: rowValue(row, 27),
    raw: row,
  }));
}

function mapGate(rows: CsvRow[]): GateModel[] {
  return rows.map((row) => ({
    eventId: rowValue(row, 0),
    flightNumber: rowValue(row, 1),
    gate: rowValue(row, 2),
    terminal: rowValue(row, 3),
    eventType: rowValue(row, 4),
    eventAt: rowValue(row, 5),
    staffId: rowValue(row, 6),
    durationMinutes: toOptionalNumber(rowValue(row, 7)),
    category: rowValue(row, 8),
    isCritical: toBoolean(rowValue(row, 9)),
    message: rowValue(row, 10),
    createdAt: rowValue(row, 11),
    updatedAt: rowValue(row, 12),
    scheduledAt: rowValue(row, 13),
    raw: row,
  }));
}

function mapSecurity(rows: CsvRow[]): SecurityModel[] {
  return rows.map((row) => ({
    screeningId: rowValue(row, 0),
    name: rowValue(row, 1),
    department: rowValue(row, 2),
    role: rowValue(row, 3),
    screeningDate: rowValue(row, 4),
    checkedInAt: rowValue(row, 5),
    completedAt: rowValue(row, 6),
    terminal: rowValue(row, 7),
    gate: rowValue(row, 8),
    staffId: rowValue(row, 9),
    queuePosition: toOptionalNumber(rowValue(row, 10)),
    isEscalated: toBoolean(rowValue(row, 11)),
    note: rowValue(row, 12),
    reviewedAt: rowValue(row, 13),
    language: rowValue(row, 14),
    raw: row,
  }));
}

function mapBaggage(rows: CsvRow[]): BaggageModel[] {
  return rows.map((row) => ({
    baggageId: rowValue(row, 0),
    bagTag: rowValue(row, 1),
    flightNumber: rowValue(row, 2),
    passengerPnrCode: rowValue(row, 3),
    weightKg: toOptionalNumber(rowValue(row, 4)),
    dimensions: rowValue(row, 5),
    handlingStage: rowValue(row, 6),
    belt: rowValue(row, 7),
    scannedAt: rowValue(row, 8),
    recordedAt: rowValue(row, 9),
    pieceCount: toOptionalNumber(rowValue(row, 10)),
    status: rowValue(row, 11),
    isOversize: toBoolean(rowValue(row, 12)),
    priorityScore: toOptionalNumber(rowValue(row, 13)),
    area: rowValue(row, 14),
    handledAt: rowValue(row, 15),
    isDelayed: toBoolean(rowValue(row, 16)),
    note: rowValue(row, 17),
    raw: row,
  }));
}

function mapMaintenance(rows: CsvRow[]): MaintenanceModel[] {
  return rows.map((row) => ({
    workOrderId: rowValue(row, 0),
    aircraftRegistration: rowValue(row, 1),
    flightNumber: rowValue(row, 2),
    workType: rowValue(row, 3),
    assetId: rowValue(row, 4),
    openedAt: rowValue(row, 5),
    closedAt: rowValue(row, 6),
    priority: toOptionalNumber(rowValue(row, 7)),
    severityScore: toOptionalNumber(rowValue(row, 8)),
    issueDescription: rowValue(row, 9),
    component: rowValue(row, 10),
    occurrenceCount: toOptionalNumber(rowValue(row, 11)),
    staffId: rowValue(row, 12),
    isDeferred: toBoolean(rowValue(row, 13)),
    isCritical: toBoolean(rowValue(row, 14)),
    note: rowValue(row, 15),
    raw: row,
  }));
}

function mapRetail(rows: CsvRow[]): RetailModel[] {
  return rows.map((row) => ({
    transactionId: rowValue(row, 0),
    staffId: rowValue(row, 1),
    storeName: rowValue(row, 2),
    channel: rowValue(row, 3),
    passengerPnrCode: rowValue(row, 4),
    flightNumber: rowValue(row, 5),
    purchasedAt: rowValue(row, 6),
    itemName: rowValue(row, 7),
    quantity: toOptionalNumber(rowValue(row, 8)),
    grossAmount: toOptionalNumber(rowValue(row, 9)),
    netAmount: toOptionalNumber(rowValue(row, 10)),
    paymentMethod: rowValue(row, 11),
    currency: rowValue(row, 12),
    discountAmount: toOptionalNumber(rowValue(row, 13)),
    terminal: rowValue(row, 14),
    location: rowValue(row, 15),
    isTaxFree: toBoolean(rowValue(row, 16)),
    raw: row,
  }));
}

function mapStaff(rows: CsvRow[]): StaffModel[] {
  return rows.map((row) => ({
    staffId: rowValue(row, 0),
    name: rowValue(row, 1),
    department: rowValue(row, 2),
    role: rowValue(row, 3),
    shiftDate: rowValue(row, 4),
    shiftStartAt: rowValue(row, 5),
    shiftEndAt: rowValue(row, 6),
    terminal: rowValue(row, 7),
    gate: rowValue(row, 8),
    assignmentId: rowValue(row, 9),
    skillLevel: toOptionalNumber(rowValue(row, 10)),
    isSupervisor: toBoolean(rowValue(row, 11)),
    note: rowValue(row, 12),
    lastReviewedAt: rowValue(row, 13),
    language: rowValue(row, 14),
    raw: row,
  }));
}

export async function loadAirportData(): Promise<AirportDataBundle> {
  if (!airportDataPromise) {
    airportDataPromise = Promise.all([
      loadCsvRows(airportDataFiles.flights),
      loadCsvRows(airportDataFiles.passengers),
      loadCsvRows(airportDataFiles.baggage),
      loadCsvRows(airportDataFiles.gate),
      loadCsvRows(airportDataFiles.security),
      loadCsvRows(airportDataFiles.maintenance),
      loadCsvRows(airportDataFiles.retail),
      loadCsvRows(airportDataFiles.staff),
    ]).then(([flights, passengers, baggage, gate, security, maintenance, retail, staff]) => ({
      flights: mapFlights(flights),
      passengers: mapPassengers(passengers),
      baggage: mapBaggage(baggage),
      gate: mapGate(gate),
      security: mapSecurity(security),
      maintenance: mapMaintenance(maintenance),
      retail: mapRetail(retail),
      staff: mapStaff(staff),
    }));
  }

  return airportDataPromise;
}

export function resetAirportDataLoader() {
  airportDataPromise = null;
}
