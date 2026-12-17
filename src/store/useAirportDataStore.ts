import { create } from 'zustand';
import type { AirportDataBundle, AirportDataSliceName, AirportDataStatus } from '@/types/airportData';
import type { SimulationPatchBundle } from '@/services/simulationApi';

function mergeSlice<T>(existing: T[], incoming: T[] | undefined, getId: (item: T) => string, maxLength: number): T[] {
  if (!incoming || incoming.length === 0) return existing;
  const incomingMap = new Map<string, T>();
  for (const item of incoming) {
    incomingMap.set(getId(item), item);
  }

  const seen = new Set<string>();
  const updatedExisting = existing.map((item) => {
    const id = getId(item);
    const replacement = incomingMap.get(id);
    if (replacement) {
      seen.add(id);
      return replacement;
    }
    return item;
  });

  const brandNew = incoming.filter((item) => !seen.has(getId(item)));
  const combined = brandNew.length > 0 ? [...brandNew, ...updatedExisting] : updatedExisting;
  return combined.length > maxLength ? combined.slice(0, maxLength) : combined;
}

export function applyPatchBundle(current: AirportDataBundle, patches: SimulationPatchBundle): AirportDataBundle {
  return {
    flights: mergeSlice(current.flights, patches.flights, (x) => x.flightId, 2000),
    passengers: mergeSlice(current.passengers, patches.passengers, (x) => x.passengerId, 4500),
    baggage: mergeSlice(current.baggage, patches.baggage, (x) => x.baggageId, 4500),
    gate: mergeSlice(current.gate, patches.gate, (x) => x.eventId, 2500),
    security: mergeSlice(current.security, patches.security, (x) => x.screeningId, 4000),
    maintenance: mergeSlice(current.maintenance, patches.maintenance, (x) => x.workOrderId, 1500),
    retail: mergeSlice(current.retail, patches.retail, (x) => x.transactionId, 5000),
    staff: mergeSlice(current.staff, patches.staff, (x) => x.staffId, 1500),
  };
}

type AirportDataStore = AirportDataBundle & {
  status: AirportDataStatus;
  error: string | null;
  hasLoaded: boolean;
  setLoading: () => void;
  setData: (data: AirportDataBundle) => void;
  applyPatches: (patches: SimulationPatchBundle) => AirportDataBundle;
  setError: (error: string | null) => void;
  getSlice: <T extends AirportDataSliceName>(key: T) => AirportDataBundle[T];
};

const emptyBundle: AirportDataBundle = {
  flights: [],
  passengers: [],
  baggage: [],
  gate: [],
  security: [],
  maintenance: [],
  retail: [],
  staff: [],
};

export const useAirportDataStore = create<AirportDataStore>((set, get) => ({
  ...emptyBundle,
  status: 'idle',
  error: null,
  hasLoaded: false,
  setLoading: () => set({ status: 'loading', error: null }),
  setData: (data) => set({ ...data, status: 'success', error: null, hasLoaded: true }),
  applyPatches: (patches) => {
    const state = get();
    const currentBundle: AirportDataBundle = {
      flights: state.flights,
      passengers: state.passengers,
      baggage: state.baggage,
      gate: state.gate,
      security: state.security,
      maintenance: state.maintenance,
      retail: state.retail,
      staff: state.staff,
    };
    const nextBundle = applyPatchBundle(currentBundle, patches);
    set({ ...nextBundle });
    return nextBundle;
  },
  setError: (error) => set({ status: 'error', error, hasLoaded: false }),
  getSlice: (key) => get()[key],
}));
