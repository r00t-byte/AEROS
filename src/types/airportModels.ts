export type CsvPrimitive = string | number | boolean | null;

export type CsvRow = string[];

export interface FlightModel {
  flightId: string;
  airlineName: string;
  airlineCode: string;
  origin: string;
  destination: string;
  scheduledDepartureAt: string;
  estimatedDepartureAt: string;
  scheduledArrivalAt: string;
  estimatedArrivalAt: string;
  aircraftType: string;
  registration: string;
  capacity: number | null;
  bookedSeats: number | null;
  status: string;
  delayMinutes: number | null;
  delayReason: string;
  terminal: string;
  gate: string;
  isInternational: boolean;
  distanceKm: number | null;
  durationMinutes: number | null;
  updatedAt: string;
  isCargo: boolean;
  delayCategory: string;
  loadFactor: number | null;
  passengerCount: number | null;
  reliabilityScore: number | null;
  timeOfDay: string;
  dayOfWeek: string;
  overnight: boolean;
  season: string;
  routeType: string;
  raw: CsvRow;
}

export interface PassengerModel {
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
  flightNumber: string;
  checkInAt: string;
  boardingAt: string;
  gate: string;
  minutesBeforeDeparture: number | null;
  email: string;
  phone: string;
  isSpecialAssistance: boolean;
  statusScore: number | null;
  isFrequentFlyer: boolean;
  cabinClass: string;
  age: number | null;
  ageBand: string;
  raw: CsvRow;
}

export interface GateModel {
  eventId: string;
  flightNumber: string;
  gate: string;
  terminal: string;
  eventType: string;
  eventAt: string;
  staffId: string;
  durationMinutes: number | null;
  category: string;
  isCritical: boolean;
  message: string;
  createdAt: string;
  updatedAt: string;
  scheduledAt: string;
  raw: CsvRow;
}

export interface SecurityModel {
  screeningId: string;
  name: string;
  department: string;
  role: string;
  screeningDate: string;
  checkedInAt: string;
  completedAt: string;
  terminal: string;
  gate: string;
  staffId: string;
  queuePosition: number | null;
  isEscalated: boolean;
  note: string;
  reviewedAt: string;
  language: string;
  raw: CsvRow;
}

export interface BaggageModel {
  baggageId: string;
  bagTag: string;
  flightNumber: string;
  passengerPnrCode: string;
  weightKg: number | null;
  dimensions: string;
  handlingStage: string;
  belt: string;
  scannedAt: string;
  recordedAt: string;
  pieceCount: number | null;
  status: string;
  isOversize: boolean;
  priorityScore: number | null;
  area: string;
  handledAt: string;
  isDelayed: boolean;
  note: string;
  raw: CsvRow;
}

export interface MaintenanceModel {
  workOrderId: string;
  aircraftRegistration: string;
  flightNumber: string;
  workType: string;
  assetId: string;
  openedAt: string;
  closedAt: string;
  priority: number | null;
  severityScore: number | null;
  issueDescription: string;
  component: string;
  occurrenceCount: number | null;
  staffId: string;
  isDeferred: boolean;
  isCritical: boolean;
  note: string;
  raw: CsvRow;
}

export interface RetailModel {
  transactionId: string;
  staffId: string;
  storeName: string;
  channel: string;
  passengerPnrCode: string;
  flightNumber: string;
  purchasedAt: string;
  itemName: string;
  quantity: number | null;
  grossAmount: number | null;
  netAmount: number | null;
  paymentMethod: string;
  currency: string;
  discountAmount: number | null;
  terminal: string;
  location: string;
  isTaxFree: boolean;
  raw: CsvRow;
}

export interface StaffModel {
  staffId: string;
  name: string;
  department: string;
  role: string;
  shiftDate: string;
  shiftStartAt: string;
  shiftEndAt: string;
  terminal: string;
  gate: string;
  assignmentId: string;
  skillLevel: number | null;
  isSupervisor: boolean;
  note: string;
  lastReviewedAt: string;
  language: string;
  raw: CsvRow;
}
