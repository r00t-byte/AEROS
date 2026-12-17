import { z } from 'zod';

export interface ValidationIssue {
  rowNumber: number;
  recordId: string;
  action: 'sanitized' | 'rejected';
  reason: string;
}

export function fixExcelFlightId(raw: string): { value: string; fixed: boolean } {
  const trimmed = raw.trim();
  // Excel converts "6E-295" into "6.00E-295"
  const match = /^6\.00E-(\d+)$/i.exec(trimmed);
  if (match) {
    return { value: `6E-${match[1]}`, fixed: true };
  }
  return { value: trimmed, fixed: false };
}

export function parseFlexibleTimestamp(raw: string): Date | null {
  const s = raw.trim();
  if (!s) return null;

  // Format: DD-MM-YY H:MM or DD-MM-YYYY HH:MM
  const dmyMatch = /^(\d{2})-(\d{2})-(\d{2,4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(s);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    let year = Number(dmyMatch[3]);
    if (year < 100) year += 2000;
    const hour = Number(dmyMatch[4]);
    const minute = Number(dmyMatch[5]);
    const second = Number(dmyMatch[6] ?? '0');
    const d = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // Format: YYYY-MM-DD[ HH:MM:SS[.ffffff]]
  const isoCandidate = s.includes('T') ? s : s.replace(' ', 'T');
  const withTz = /(?:Z|[+-]\d{2}:?\d{2})$/.test(isoCandidate) ? isoCandidate : `${isoCandidate}Z`;
  const parsed = new Date(withTz);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed;
  }

  return null;
}

export function parseBool(raw: string): boolean {
  return raw.trim().toLowerCase() === 'true';
}

export function parseNum(raw: string): number | null {
  const s = raw.trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function deriveAgeBand(age: number): string {
  if (age < 25) return 'Youth';
  if (age < 60) return 'Adult';
  return 'Senior';
}

export const flightRowSchema = z.object({
  flightId: z.string().min(2),
  airlineName: z.string().min(1),
  airlineCode: z.string().min(1),
  origin: z.string().length(3),
  destination: z.string().length(3),
  scheduledDepartureAt: z.date(),
  estimatedDepartureAt: z.date(),
  scheduledArrivalAt: z.date(),
  estimatedArrivalAt: z.date(),
  aircraftType: z.string().min(1),
  registration: z.string().min(2),
  capacity: z.number().int().positive(),
  bookedSeats: z.number().int().nonnegative(),
  status: z.string().min(1),
  delayMinutes: z.number().int().nonnegative(),
  delayReason: z.string(),
  terminal: z.string().min(1),
  gate: z.string().min(1),
  isInternational: z.boolean(),
  distanceKm: z.number().int().nonnegative(),
  durationMinutes: z.number().int().nonnegative(),
  updatedAt: z.date(),
  isCargo: z.boolean(),
  delayCategory: z.string(),
  loadFactor: z.number().min(0).max(100),
  passengerCount: z.number().int().nonnegative(),
  reliabilityScore: z.number().min(0).max(1),
  timeOfDay: z.string(),
  dayOfWeek: z.string(),
  overnight: z.boolean(),
  season: z.string(),
  routeType: z.string(),
});

export const passengerRowSchema = z.object({
  passengerId: z.string().min(2),
  profileId: z.string().min(1),
  pnrCode: z.string().min(2),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  nationality: z.string().min(1),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  gender: z.string().min(1),
  seat: z.string().min(1),
  travelClass: z.string().min(1),
  flightNumber: z.string().min(2),
  checkInAt: z.date(),
  boardingAt: z.date(),
  gate: z.string().min(1),
  minutesBeforeDeparture: z.number().int().nonnegative(),
  email: z.string().email(),
  phone: z.string().min(4),
  isSpecialAssistance: z.boolean(),
  statusScore: z.number(),
  isFrequentFlyer: z.boolean(),
  cabinClass: z.string().min(1),
  age: z.number().int().min(0).max(120),
  ageBand: z.string().min(1),
});
