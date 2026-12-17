import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAirportDataQuery } from '@/hooks/useAirportDataQuery';
import { useAirportDataStore } from '@/store/useAirportDataStore';
import {
  useSimulationSettingsStore,
  type BackendDomainEvent,
  type BackendSimulationStatus,
} from '@/store/useSimulationSettingsStore';
import type { SimulationStreamUpdate } from '@/services/simulationApi';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

export function AirportDataBootstrap() {
  useAirportDataQuery();
  const queryClient = useQueryClient();
  const backendConnected = useSimulationSettingsStore((state) => state.backendConnected);
  const setSimulationState = useSimulationSettingsStore((state) => state.setSimulationState);
  const pushEvents = useSimulationSettingsStore((state) => state.pushEvents);
  const applyPatches = useAirportDataStore((state) => state.applyPatches);

  useEffect(() => {
    if (!backendConnected) return;

    let openedBefore = false;
    const source = new EventSource(`${API_BASE}/simulation/stream`);

    source.addEventListener('open', () => {
      // A reconnect may have missed ticks; resync the full bundle once.
      if (openedBefore) {
        void queryClient.invalidateQueries({ queryKey: ['airport-data'] });
      }
      openedBefore = true;
    });

    source.addEventListener('status', (evt) => {
      try {
        const payload = JSON.parse((evt as MessageEvent).data) as { simulation: BackendSimulationStatus };
        setSimulationState(payload.simulation);
      } catch {
        // ignore parse errors
      }
    });

    // Every simulation tick arrives with only the rows that changed, so all
    // modules update in real time without re-downloading the full dataset.
    source.addEventListener('tick', (evt) => {
      try {
        const payload = JSON.parse((evt as MessageEvent).data) as SimulationStreamUpdate;
        setSimulationState(payload.simulation);
        if (payload.reset) {
          // Dataset was re-seeded; drop stale locally merged rows.
          void queryClient.invalidateQueries({ queryKey: ['airport-data'] });
          return;
        }
        if (payload.patches) {
          applyPatches(payload.patches);
        }
      } catch {
        // ignore parse errors
      }
    });

    source.addEventListener('domain_event', (evt) => {
      try {
        const domainEvent = JSON.parse((evt as MessageEvent).data) as BackendDomainEvent;
        pushEvents([domainEvent]);
      } catch {
        // ignore parse errors
      }
    });

    return () => {
      source.close();
    };
  }, [applyPatches, backendConnected, pushEvents, queryClient, setSimulationState]);

  return null;
}
