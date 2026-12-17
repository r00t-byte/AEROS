import type { QueryObserverResult } from '@tanstack/react-query';
import type { AirportDataBundle, AirportDataSliceName } from '@/types/airportData';
import { useAirportDataStore } from '@/store/useAirportDataStore';
import { useAirportDataQuery } from '@/hooks/useAirportDataQuery';

type DatasetHookResult<T> = {
  data: T;
  isLoading: boolean;
  isError: boolean;
  error: string | null;
  isEmpty: boolean;
  status: QueryObserverResult['status'];
  refetch: () => void;
};

function useAirportDataset<T extends AirportDataSliceName>(key: T): DatasetHookResult<AirportDataBundle[T]> {
  const query = useAirportDataQuery();
  const data = useAirportDataStore((state) => state[key]) as AirportDataBundle[T];
  const error = useAirportDataStore((state) => state.error);

  return {
    data,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error instanceof Error ? query.error.message : error,
    isEmpty: !query.isLoading && !query.isError && data.length === 0,
    status: query.status,
    refetch: () => {
      void query.refetch();
    },
  };
}

export function useFlights() {
  return useAirportDataset('flights');
}

export function usePassengers() {
  return useAirportDataset('passengers');
}

export function useSecurity() {
  return useAirportDataset('security');
}

export function useGate() {
  return useAirportDataset('gate');
}

export function useBaggage() {
  return useAirportDataset('baggage');
}

export function useMaintenance() {
  return useAirportDataset('maintenance');
}

export function useRetail() {
  return useAirportDataset('retail');
}

export function useStaff() {
  return useAirportDataset('staff');
}
