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

const API_BASE = import.meta.env.VITE_API_URL || '/api';

export interface AuditEntry {
  dataset_name: string;
  total_rows: number;
  inserted_rows: number;
  sanitized_rows: number;
  rejected_rows: number;
  issues: Array<{ rowNumber: number; recordId: string; action: 'sanitized' | 'rejected'; reason: string }>;
  migrated_at: string;
}

export interface SimulationPatchBundle {
  flights?: FlightModel[];
  passengers?: PassengerModel[];
  baggage?: BaggageModel[];
  gate?: GateModel[];
  security?: SecurityModel[];
  maintenance?: MaintenanceModel[];
  retail?: RetailModel[];
  staff?: StaffModel[];
}

export interface SimulationStreamUpdate {
  simulation: BackendSimulationStatus;
  events?: BackendDomainEvent[];
  patches?: SimulationPatchBundle;
  reset?: boolean;
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!response.ok) {
    throw new Error(`API ${path} failed: ${response.status} ${response.statusText}`);
  }
  return (await response.json()) as T;
}

export async function fetchBackendAirportData(): Promise<AirportDataBundle> {
  return fetchJson<AirportDataBundle>('/airport-data');
}

export async function fetchSimulationStatus(): Promise<{
  simulation: BackendSimulationStatus;
  events: BackendDomainEvent[];
}> {
  return fetchJson('/simulation/status');
}

export async function toggleBackendSimulation(): Promise<{ simulation: BackendSimulationStatus }> {
  return fetchJson('/simulation/toggle', { method: 'POST' });
}

export async function setBackendSimulationSpeed(speed: number): Promise<{ simulation: BackendSimulationStatus }> {
  return fetchJson('/simulation/speed', {
    method: 'POST',
    body: JSON.stringify({ speed }),
  });
}

export async function resetBackendSimulation(): Promise<{ simulation: BackendSimulationStatus }> {
  return fetchJson('/simulation/reset', { method: 'POST' });
}

export async function acknowledgeBackendEvent(id: string): Promise<void> {
  await fetchJson(`/events/${encodeURIComponent(id)}/acknowledge`, { method: 'POST' });
}

export async function acknowledgeAllBackendEvents(): Promise<void> {
  await fetchJson('/events/acknowledge-all', { method: 'POST' });
}

export async function fetchValidationAudit(): Promise<AuditEntry[]> {
  return fetchJson('/audit');
}
