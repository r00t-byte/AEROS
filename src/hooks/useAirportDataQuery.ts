import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { AirportDataBundle } from '@/types/airportData';
import { loadAirportData } from '@/services/airportCsvLoader';
import { fetchBackendAirportData, fetchSimulationStatus } from '@/services/simulationApi';
import { useAirportDataStore } from '@/store/useAirportDataStore';
import { useSimulationSettingsStore } from '@/store/useSimulationSettingsStore';

async function loadAirportDataWithBackend() {
  const setBackendStatus = useSimulationSettingsStore.getState().setBackendStatus;
  const setSimulationState = useSimulationSettingsStore.getState().setSimulationState;

  let bundle: AirportDataBundle | null = null;
  try {
    bundle = await fetchBackendAirportData();
  } catch {
    bundle = null;
  }

  if (!bundle) {
    // Backend unreachable or crashed: read-only CSV fallback, no simulation.
    setBackendStatus(false, 'csv-fallback');
    return loadAirportData();
  }

  // The live simulation only starts once the backend bundle is in the store;
  // until then the app stays on the fallback dataset.
  try {
    const simStatus = await fetchSimulationStatus();
    setBackendStatus(true, 'postgresql');
    setSimulationState(simStatus.simulation, simStatus.events);
  } catch {
    setBackendStatus(true, 'postgresql');
  }
  return bundle;
}

export function useAirportDataQuery() {
  const setLoading = useAirportDataStore((state) => state.setLoading);
  const setData = useAirportDataStore((state) => state.setData);
  const setError = useAirportDataStore((state) => state.setError);
  const hasLoaded = useAirportDataStore((state) => state.hasLoaded);

  const autoRefresh = useSimulationSettingsStore((state) => state.autoRefresh);
  const autoRefreshIntervalSec = useSimulationSettingsStore((state) => state.autoRefreshIntervalSec);
  const backendConnected = useSimulationSettingsStore((state) => state.backendConnected);

  const query = useQuery({
    queryKey: ['airport-data'],
    queryFn: loadAirportDataWithBackend,
    staleTime: autoRefresh ? Math.max(1000, autoRefreshIntervalSec * 1000) : Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
    // Live updates arrive as incremental SSE patches. Only fall back to
    // periodic full refreshes when the PostgreSQL backend is unavailable.
    refetchInterval: autoRefresh && !backendConnected ? Math.max(2000, autoRefreshIntervalSec * 1000) : false,
    retry: 0,
  });

  useEffect(() => {
    if (query.isPending && !hasLoaded) {
      setLoading();
      return;
    }

    if (query.data) {
      setData(query.data);
      return;
    }

    if (query.isError) {
      setError(query.error instanceof Error ? query.error.message : 'Failed to load airport data');
    }
  }, [hasLoaded, query.data, query.error, query.isError, query.isPending, setData, setError, setLoading]);

  return query;
}
