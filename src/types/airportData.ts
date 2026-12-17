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

export type AirportDatasetName =
  | 'flights'
  | 'passengers'
  | 'baggage'
  | 'gate'
  | 'security'
  | 'maintenance'
  | 'retail'
  | 'staff';

export type AirportDataBundle = {
  flights: FlightModel[];
  passengers: PassengerModel[];
  baggage: BaggageModel[];
  gate: GateModel[];
  security: SecurityModel[];
  maintenance: MaintenanceModel[];
  retail: RetailModel[];
  staff: StaffModel[];
};

export type AirportDataStatus = 'idle' | 'loading' | 'success' | 'error';

export type AirportDataSliceName = keyof AirportDataBundle;
