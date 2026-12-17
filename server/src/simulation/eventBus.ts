// ===== Pub/Sub Event Bus (Ported from AirportOpsDashboard) =====

export type DomainEventType =
  | 'flight:status-change'
  | 'flight:delayed'
  | 'flight:departed'
  | 'flight:arrived'
  | 'flight:cancelled'
  | 'gate:conflict'
  | 'gate:assigned'
  | 'bag:mishandled'
  | 'bag:status-change'
  | 'security:queue-spike'
  | 'security:alert'
  | 'maintenance:opened'
  | 'maintenance:resolved'
  | 'staff:shift-start'
  | 'staff:gap-detected'
  | 'retail:sale';

export interface DomainEvent {
  id: string;
  type: DomainEventType;
  timestamp: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  description: string;
  entityId: string;
  acknowledged: boolean;
}

// Incremental rows produced by a single simulation tick. Each array uses the
// same camelCase shape as the REST API so the client can merge them directly.
export interface SimulationPatchBundle {
  flights?: unknown[];
  passengers?: unknown[];
  baggage?: unknown[];
  gate?: unknown[];
  security?: unknown[];
  maintenance?: unknown[];
  retail?: unknown[];
  staff?: unknown[];
}

export interface SimulationTickPayload {
  simulation: {
    simTime: string;
    startTime: string;
    endTime: string;
    speed: number;
    running: boolean;
    tickCount: number;
  };
  patches: SimulationPatchBundle;
  /** Set when the dataset was re-seeded so clients can drop stale local rows. */
  reset?: boolean;
}

type Listener = (event: DomainEvent) => void;
type TickListener = (payload: SimulationTickPayload) => void;

const tickListeners = new Set<TickListener>();

export function onSimulationTick(listener: TickListener) {
  tickListeners.add(listener);
  return () => tickListeners.delete(listener);
}

export function emitSimulationTick(payload: SimulationTickPayload) {
  tickListeners.forEach((listener) => listener(payload));
}

class EventBus {
  private listeners: Map<DomainEventType | '*', Set<Listener>> = new Map();

  on(type: DomainEventType | '*', listener: Listener) {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    this.listeners.get(type)!.add(listener);
    return () => this.off(type, listener);
  }

  off(type: DomainEventType | '*', listener: Listener) {
    this.listeners.get(type)?.delete(listener);
  }

  emit(event: DomainEvent) {
    this.listeners.get(event.type)?.forEach((listener) => listener(event));
    this.listeners.get('*')?.forEach((listener) => listener(event));
  }
}

export const eventBus = new EventBus();
