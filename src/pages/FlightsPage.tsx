import { useEffect, useMemo, useState } from 'react';
import type { ColumnDef, ColumnFiltersState, SortingState, VisibilityState } from '@tanstack/react-table';
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table';
import Papa from 'papaparse';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowDownAZ,
  ArrowUpAZ,
  ArrowUpDown,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Filter,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  SplitSquareVertical,
  Star,
  Ticket,
  X,
  Plane,
  Clock,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { useBaggage, useFlights, useMaintenance, usePassengers, useSecurity, useStaff } from '@/hooks/useAirportData';
import { useAppPreferencesStore } from '@/store/useAppPreferencesStore';
import { useSimulationSettingsStore } from '@/store/useSimulationSettingsStore';
import { useToastStore } from '@/store/useToastStore';
import type { BaggageModel, FlightModel, MaintenanceModel, PassengerModel, SecurityModel, StaffModel } from '@/types/airportModels';
import { cn } from '@/utils/cn';

type FlightFilterTone = 'blue' | 'green' | 'amber' | 'red' | 'slate';

const statusToneMap: Record<string, FlightFilterTone> = {
  departed: 'green',
  arriving: 'blue',
  arrived: 'green',
  scheduled: 'blue',
  boarding: 'amber',
  delayed: 'amber',
  cancelled: 'red',
  canceled: 'red',
  ontime: 'green',
  'on-time': 'green',
};

const toneStyles: Record<FlightFilterTone, { chip: string; dot: string; border: string }> = {
  blue: { chip: 'border-sky-500/30 bg-sky-500/10 text-sky-300', dot: 'bg-sky-400', border: 'border-sky-500/20' },
  green: { chip: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300', dot: 'bg-emerald-400', border: 'border-emerald-500/20' },
  amber: { chip: 'border-amber-500/30 bg-amber-500/10 text-amber-300', dot: 'bg-amber-400', border: 'border-amber-500/20' },
  red: { chip: 'border-rose-500/30 bg-rose-500/10 text-rose-300', dot: 'bg-rose-400', border: 'border-rose-500/20' },
  slate: { chip: 'border-white/10 bg-white/[0.04] text-slate-300', dot: 'bg-slate-400', border: 'border-white/10' },
};

type DetailSectionProps = {
  label: string;
  value: string;
  tone?: FlightFilterTone;
};

function formatDateTime(value: string) {
  if (!value) return 'N/A';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function formatShortDate(value: string) {
  if (!value) return 'N/A';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date);
}

function formatCompact(value: number) {
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

function formatPercentage(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(value)) return 'N/A';
  return `${Math.round(value)}%`;
}

function getFlightStatusTone(status: string, delayMinutes?: number | null) {
  const normalized = status.toLowerCase().replace(/\s+/g, '');
  if (delayMinutes && delayMinutes > 0) return 'amber';
  return statusToneMap[normalized] ?? 'slate';
}

function getFlightStatusLabel(status: string) {
  return status || 'Unknown';
}

function LoadingRows() {
  return (
    <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.02] shadow-glass backdrop-blur-xl">
      <div className="border-b border-white/[0.08] px-5 py-4">
        <div className="h-4 w-36 animate-shimmer rounded-full bg-white/10" />
      </div>
      <div className="space-y-3 p-4">
        {Array.from({ length: 7 }).map((_, index) => (
          <div key={index} className="grid grid-cols-2 gap-3 rounded-xl border border-white/[0.04] bg-white/[0.02] p-4 sm:grid-cols-4 lg:grid-cols-8 animate-shimmer">
            {Array.from({ length: 8 }).map((__, cellIndex) => (
              <div key={cellIndex} className="h-4 rounded-full bg-white/10" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <Card className="flex items-center gap-4 border-amber-500/20 bg-amber-500/5">
      <Ticket className="h-5 w-5 text-amber-400" />
      <div>
        <p className="font-semibold text-white">No flight records found</p>
        <p className="text-sm text-slate-300">The flight filter returned no matching results.</p>
      </div>
    </Card>
  );
}

function SectionGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{children}</div>;
}

function DetailSection({ label, value, tone = 'slate' }: DetailSectionProps) {
  const classes = toneStyles[tone];
  return (
    <div className={cn('rounded-xl border px-3.5 py-2.5 bg-white/[0.02]', classes.border)}>
      <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">{label}</p>
      <p className={cn('mt-1 text-sm font-semibold', tone === 'slate' ? 'text-white' : classes.chip)}>{value}</p>
    </div>
  );
}

function TimelineItem({ title, time, note, tone }: { title: string; time: string; note: string; tone: FlightFilterTone }) {
  const classes = toneStyles[tone];

  return (
    <div className="flex gap-3">
      <div className="flex flex-col items-center">
        <span className={cn('mt-1 h-2.5 w-2.5 rounded-full shadow-[0_0_10px_currentColor]', classes.dot)} />
        <span className="mt-1.5 h-full w-px bg-white/10" />
      </div>
      <div className="pb-4">
        <p className="text-xs font-semibold text-white">{title}</p>
        <p className="mt-0.5 text-[10px] uppercase tracking-wider text-slate-400">{time}</p>
        <p className="mt-1 text-xs text-slate-300">{note}</p>
      </div>
    </div>
  );
}

function CountBadge({ value }: { value: number }) {
  return <Badge tone={value > 0 ? 'info' : 'neutral'}>{formatCompact(value)}</Badge>;
}

function statusBadgeTone(status: string, delayMinutes?: number | null) {
  return getFlightStatusTone(status, delayMinutes);
}

function statusToneToBadgeTone(tone: FlightFilterTone) {
  switch (tone) {
    case 'blue': return 'info' as const;
    case 'green': return 'success' as const;
    case 'amber': return 'warning' as const;
    case 'red': return 'danger' as const;
    default: return 'neutral' as const;
  }
}

function exportCsv(rows: FlightModel[], visibleColumns: string[]) {
  const payload = rows.map((row) => {
    const record: Record<string, string | number | boolean | null | undefined> = {};
    visibleColumns.forEach((columnId) => {
      const value = ((row as unknown as Record<string, unknown>))[columnId];
      record[columnId] = typeof value === 'number' || typeof value === 'boolean' || typeof value === 'string' ? value : '';
    });
    return record;
  });

  const csv = Papa.unparse(payload);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `flights-${new Date().toISOString().slice(0, 10)}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function useAnimatedNumber(target: number) {
  const reduceMotion = useReducedMotion();
  const [value, setValue] = useState(reduceMotion ? target : 0);

  useEffect(() => {
    if (reduceMotion) {
      setValue(target);
      return;
    }

    const duration = 850;
    const start = performance.now();
    let frame = 0;

    const tick = (time: number) => {
      const progress = Math.min((time - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));

      if (progress < 1) {
        frame = window.requestAnimationFrame(tick);
      }
    };

    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [reduceMotion, target]);

  return value;
}

function MetricCard({ title, value, subtitle, tone, icon: Icon, suffix }: { title: string; value: number; subtitle: string; tone: FlightFilterTone; icon: typeof CheckCircle2; suffix?: string }) {
  const animatedValue = useAnimatedNumber(value);
  const classes = toneStyles[tone];

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={cn('glass-panel relative overflow-hidden rounded-2xl border p-5 shadow-glass hover:shadow-glass-hover hover:-translate-y-0.5 transition-all duration-300', classes.border)}
    >
      <div className={cn('pointer-events-none absolute inset-x-0 -top-8 h-20 bg-gradient-to-b opacity-60', tone === 'blue' ? 'from-sky-500/20' : tone === 'green' ? 'from-emerald-500/20' : tone === 'amber' ? 'from-amber-500/20' : tone === 'red' ? 'from-rose-500/20' : 'from-white/10', 'to-transparent')} />
      <div className="relative flex items-start justify-between gap-3">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className={cn('inline-flex h-8 w-8 items-center justify-center rounded-xl ring-1', classes.chip)}>
              <Icon className="h-4 w-4" />
            </span>
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400">{title}</p>
          </div>
          <p className="text-2xl sm:text-3xl font-bold tracking-tight text-white font-mono">
            {suffix ? `${animatedValue}${suffix}` : formatCompact(animatedValue)}
          </p>
          <p className="text-xs text-slate-400">{subtitle}</p>
        </div>
        <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider', classes.chip)}>
          <span className={cn('h-1.5 w-1.5 rounded-full shadow-[0_0_8px_currentColor]', classes.dot)} />
          Live
        </span>
      </div>
    </motion.article>
  );
}

export function FlightsPage() {
  const flightsQuery = useFlights();
  const passengersQuery = usePassengers();
  const securityQuery = useSecurity();
  const baggageQuery = useBaggage();
  const maintenanceQuery = useMaintenance();
  const staffQuery = useStaff();
  const simTime = useSimulationSettingsStore((state) => state.simulation.simTime);

  const favoriteFlights = useAppPreferencesStore((state) => state.favoriteFlights);
  const toggleFavoriteFlight = useAppPreferencesStore((state) => state.toggleFavoriteFlight);
  const removeFavoriteFlight = useAppPreferencesStore((state) => state.removeFavoriteFlight);
  const isFavoriteFlight = useAppPreferencesStore((state) => state.isFavoriteFlight);
  const { pushToast } = useToastStore.getState();

  const handleToggleFavorite = (flight: FlightModel) => {
    const isFav = isFavoriteFlight(flight.flightId);
    toggleFavoriteFlight({
      flightId: flight.flightId,
      airlineName: flight.airlineName,
      origin: flight.origin,
      destination: flight.destination,
      status: flight.status,
    });
    pushToast({
      title: isFav ? 'Removed from favorites' : 'Added to favorites',
      description: `${flight.flightId} ${isFav ? 'was removed from' : 'was added to'} favorite flights.`,
      tone: isFav ? 'info' : 'success',
    });
  };

  const [searchValue, setSearchValue] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [routeFilter, setRouteFilter] = useState('all');
  const [terminalFilter, setTerminalFilter] = useState('all');
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({
    airlineCode: false,
    registration: false,
    aircraftType: true,
    loadFactor: true,
    routeType: false,
    season: false,
    updatedAt: false,
    distanceKm: false,
    durationMinutes: false,
  });
  const [selectedFlight, setSelectedFlight] = useState<FlightModel | null>(null);
  const [showColumns, setShowColumns] = useState(false);

  const isLoading =
    flightsQuery.isLoading ||
    passengersQuery.isLoading ||
    securityQuery.isLoading ||
    baggageQuery.isLoading ||
    maintenanceQuery.isLoading ||
    staffQuery.isLoading;

  const errorMessage =
    flightsQuery.error ?? passengersQuery.error ?? securityQuery.error ?? baggageQuery.error ?? maintenanceQuery.error ?? staffQuery.error;

  const flights = flightsQuery.data;

  // The flight board represents today's operations only. Historical and
  // forecast flights stay in the store (analytics uses them) but are not
  // listed here, so the schedule stays a believable single airport day.
  const todaysFlights = useMemo(() => {
    const simDay = simTime.slice(0, 10);
    return flights.filter((flight) => flight.scheduledDepartureAt.slice(0, 10) === simDay);
  }, [flights, simTime]);

  const filteredFlights = useMemo(() => {
    const query = searchValue.trim().toLowerCase();

    return todaysFlights.filter((flight) => {
      const matchesSearch =
        !query ||
        [
          flight.flightId,
          flight.airlineName,
          flight.airlineCode,
          flight.origin,
          flight.destination,
          flight.aircraftType,
          flight.registration,
          flight.status,
          flight.gate,
          flight.terminal,
        ]
          .join(' ')
          .toLowerCase()
          .includes(query);

      const matchesStatus = statusFilter === 'all' || flight.status.toLowerCase().includes(statusFilter);
      const matchesRoute = routeFilter === 'all' || flight.routeType.toLowerCase().includes(routeFilter);
      const matchesTerminal = terminalFilter === 'all' || flight.terminal === terminalFilter;

      return matchesSearch && matchesStatus && matchesRoute && matchesTerminal;
    });
  }, [routeFilter, searchValue, statusFilter, terminalFilter, todaysFlights]);

  useEffect(() => {
    setColumnFilters([]);
  }, []);

  const columns = useMemo<ColumnDef<FlightModel>[]>(
    () => [
      {
        id: 'favorite',
        header: 'Fav',
        enableSorting: false,
        size: 44,
        cell: ({ row }) => (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              handleToggleFavorite(row.original);
            }}
            className={cn(
              'inline-flex h-7 w-7 items-center justify-center rounded-lg transition-colors cursor-pointer',
              isFavoriteFlight(row.original.flightId)
                ? 'text-amber-400 hover:bg-amber-400/10'
                : 'text-slate-500 hover:bg-white/10 hover:text-amber-400',
            )}
            aria-label={isFavoriteFlight(row.original.flightId) ? `Remove ${row.original.flightId} from favorites` : `Add ${row.original.flightId} to favorites`}
          >
            <Star className={`h-3.5 w-3.5 ${isFavoriteFlight(row.original.flightId) ? 'fill-current' : ''}`} />
          </button>
        ),
      },
      {
        accessorKey: 'flightId',
        header: 'Flight',
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() => setSelectedFlight(row.original)}
            className="text-left font-mono font-bold text-sky-400 transition-colors hover:text-sky-300 cursor-pointer"
          >
            {row.original.flightId}
          </button>
        ),
      },
      {
        accessorKey: 'airlineName',
        header: 'Airline',
        cell: ({ getValue }) => <span className="font-medium text-slate-200">{getValue<string>()}</span>,
      },
      {
        accessorKey: 'origin',
        header: 'Origin',
      },
      {
        accessorKey: 'destination',
        header: 'Destination',
      },
      {
        accessorKey: 'scheduledDepartureAt',
        header: 'Scheduled',
        cell: ({ getValue }) => <span className="whitespace-nowrap font-mono text-xs">{formatShortDate(getValue<string>())}</span>,
      },
      {
        accessorKey: 'estimatedDepartureAt',
        header: 'Estimated',
        cell: ({ getValue }) => <span className="whitespace-nowrap font-mono text-xs">{formatShortDate(getValue<string>())}</span>,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row, getValue }) => {
          const status = getValue<string>();
          const tone = statusBadgeTone(status, row.original.delayMinutes);
          const classes = toneStyles[tone];

          return (
            <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider', classes.chip)}>
              <span className={cn('h-1.5 w-1.5 rounded-full shadow-[0_0_8px_currentColor]', classes.dot)} />
              {getFlightStatusLabel(status)}
            </span>
          );
        },
      },
      {
        accessorKey: 'delayMinutes',
        header: 'Delay',
        cell: ({ getValue }) => {
          const delay = getValue<number | null>();
          return (
            <span className={cn('whitespace-nowrap font-mono text-xs', delay && delay > 0 ? 'text-amber-400 font-semibold' : 'text-slate-400')}>
              {delay && delay > 0 ? `+${delay}m` : '0m'}
            </span>
          );
        },
      },
      {
        accessorKey: 'terminal',
        header: 'Terminal',
        cell: ({ getValue }) => <span className="font-mono text-xs font-semibold">{getValue<string>()}</span>,
      },
      {
        accessorKey: 'gate',
        header: 'Gate',
        cell: ({ getValue }) => <span className="font-mono text-xs font-bold text-sky-400">{getValue<string>()}</span>,
      },
      {
        accessorKey: 'aircraftType',
        header: 'Aircraft',
      },
      {
        accessorKey: 'registration',
        header: 'Tail',
      },
      {
        accessorKey: 'loadFactor',
        header: 'Load',
        cell: ({ getValue }) => <span className="font-mono text-xs">{formatPercentage(getValue<number | null>())}</span>,
      },
      {
        accessorKey: 'routeType',
        header: 'Route',
      },
      {
        accessorKey: 'season',
        header: 'Season',
      },
      {
        accessorKey: 'updatedAt',
        header: 'Updated',
        cell: ({ getValue }) => <span className="whitespace-nowrap font-mono text-xs">{formatShortDate(getValue<string>())}</span>,
      },
      {
        id: 'actions',
        header: 'Inspect',
        enableSorting: false,
        cell: ({ row }) => (
          <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedFlight(row.original)} className="h-7 w-7 p-0">
            <Eye className="h-3.5 w-3.5 text-slate-400 hover:text-white" />
          </Button>
        ),
      },
    ],
    [handleToggleFavorite, isFavoriteFlight],
  );

  const table = useReactTable({
    data: filteredFlights,
    columns,
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      pagination,
    },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const visibleColumnIds = table.getVisibleLeafColumns().map((column) => column.id).filter((columnId) => columnId !== 'actions');
  const exportRows = table.getPrePaginationRowModel().rows.map((row) => row.original);

  const terminals = useMemo(() => Array.from(new Set(todaysFlights.map((flight) => flight.terminal).filter(Boolean))).sort(), [todaysFlights]);
  const routeTypes = useMemo(() => Array.from(new Set(todaysFlights.map((flight) => flight.routeType).filter(Boolean))).sort(), [todaysFlights]);
  const statusValues = useMemo(
    () => Array.from(new Set(todaysFlights.map((flight) => flight.status).filter(Boolean))).sort(),
    [todaysFlights],
  );

  const selectedPassengerRows = useMemo(
    () => passengersQuery.data.filter((passenger) => passenger.flightNumber === selectedFlight?.flightId),
    [passengersQuery.data, selectedFlight],
  );
  const selectedCrewRows = useMemo(
    () => staffQuery.data.filter((staff) => staff.terminal === selectedFlight?.terminal || staff.gate === selectedFlight?.gate),
    [selectedFlight, staffQuery.data],
  );
  const selectedSecurityRows = useMemo(
    () => securityQuery.data.filter((record) => record.terminal === selectedFlight?.terminal || record.gate === selectedFlight?.gate),
    [securityQuery.data, selectedFlight],
  );
  const selectedBaggageRows = useMemo(
    () => baggageQuery.data.filter((record) => record.flightNumber === selectedFlight?.flightId),
    [baggageQuery.data, selectedFlight],
  );
  const selectedMaintenanceRows = useMemo(
    () => maintenanceQuery.data.filter((record) => record.flightNumber === selectedFlight?.flightId || record.aircraftRegistration === selectedFlight?.registration),
    [maintenanceQuery.data, selectedFlight],
  );

  const drawerTimeline = selectedFlight
    ? [
        {
          title: 'Scheduled departure',
          time: formatDateTime(selectedFlight.scheduledDepartureAt),
          note: `Flight planned from ${selectedFlight.origin} to ${selectedFlight.destination}.`,
          tone: 'blue' as const,
        },
        {
          title: 'Estimated departure',
          time: formatDateTime(selectedFlight.estimatedDepartureAt),
          note: selectedFlight.delayMinutes && selectedFlight.delayMinutes > 0 ? `Departure delayed by ${selectedFlight.delayMinutes} minutes.` : 'Departure remains on schedule.',
          tone: selectedFlight.delayMinutes && selectedFlight.delayMinutes > 0 ? ('amber' as const) : ('green' as const),
        },
        {
          title: 'Arrival window',
          time: formatDateTime(selectedFlight.estimatedArrivalAt),
          note: `Estimated arrival for ${selectedFlight.routeType.toLowerCase()} service.`,
          tone: 'blue' as const,
        },
        {
          title: 'Operational telemetry',
          time: formatDateTime(selectedFlight.updatedAt),
          note: `Current operational state: ${selectedFlight.status}.`,
          tone: 'slate' as const,
        },
      ]
    : [];

  const globalError = errorMessage;

  if (globalError) {
    return (
      <div className="space-y-6">
        <PageHeader title="Flight Operations" description="Real-time flight schedule and gate assignment control." badge="Flights" />
        <Card className="flex items-center gap-4 border-rose-500/25 bg-rose-500/10 p-6">
          <ShieldAlert className="h-6 w-6 text-rose-400 flex-shrink-0" />
          <div>
            <p className="font-semibold text-white">Flight Radar Offline</p>
            <p className="text-sm text-slate-300">{globalError}</p>
          </div>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Flight Operations" description="Real-time flight schedule and gate assignment control." badge="Syncing Flights" />
        <LoadingRows />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Flight Operations"
        description="Search, filter, track live departure/arrival telemetry, and export real-time flight manifests."
        badge="Flight Control"
        actions={
          <>
            <Badge tone="success" dot pulse>Live Radar</Badge>
            <Badge tone="info">TanStack Grid</Badge>
          </>
        }
      />

      <SectionGrid>
        <MetricCard title="Scheduled Today" value={todaysFlights.length} subtitle="Live schedule snapshot" tone="blue" icon={Plane} />
        <MetricCard title="Delayed Flights" value={todaysFlights.filter((flight) => (flight.delayMinutes ?? 0) > 0).length} subtitle="Delay minutes > 0" tone="amber" icon={Clock} />
        <MetricCard title="Cancelled Flights" value={todaysFlights.filter((flight) => flight.status.toLowerCase().includes('cancel')).length} subtitle="Grounded today" tone="red" icon={X} />
        <MetricCard title="Gate Utilization" value={new Set(todaysFlights.map((flight) => flight.gate).filter(Boolean)).size} subtitle="Active gate assignments" tone="green" icon={SplitSquareVertical} />
      </SectionGrid>

      {/* Pinned Favorite Flights Ribbon */}
      {favoriteFlights.length > 0 ? (
        <Card className="border-amber-500/25 bg-amber-500/[0.04] p-4">
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-2.5">
            <div className="flex items-center gap-2">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-amber-300">Pinned Flight Watchlist</p>
            </div>
            <span className="text-xs text-slate-400 font-mono">{favoriteFlights.length} tracked</span>
          </div>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {favoriteFlights.map((favorite) => (
              <div key={favorite.flightId} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5 hover:bg-white/[0.06] transition-colors">
                <div className="min-w-0">
                  <p className="font-mono text-sm font-bold text-white">{favorite.flightId}</p>
                  <p className="truncate text-xs text-slate-400">
                    {favorite.origin} → {favorite.destination}
                  </p>
                </div>
                <div className="flex flex-shrink-0 items-center gap-2">
                  <Badge tone={favorite.status.toLowerCase().includes('cancel') ? 'danger' : favorite.status.toLowerCase().includes('delay') ? 'warning' : 'success'}>
                    {favorite.status}
                  </Badge>
                  <button
                    type="button"
                    onClick={() => {
                      removeFavoriteFlight(favorite.flightId);
                      pushToast({
                        title: 'Removed from favorites',
                        description: `${favorite.flightId} removed from watchlist.`,
                        tone: 'info',
                      });
                    }}
                    className="rounded p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-amber-400 cursor-pointer"
                    aria-label={`Remove ${favorite.flightId} from favorites`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      {/* Main Table Card */}
      <Card className="space-y-4 rounded-2xl p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">Flight Manifest · {simTime.slice(0, 10)}</p>
            <h2 className="text-lg font-bold text-white">Active Flight Grid</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => exportCsv(exportRows, visibleColumnIds)}>
              <Download className="h-3.5 w-3.5" />
              CSV Export
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={() => setShowColumns((current) => !current)}>
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Columns
            </Button>
          </div>
        </div>

        {/* Filters */}
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-[1.4fr_repeat(3,minmax(0,0.85fr))]">
          <label className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-xs">
            <Search className="h-3.5 w-3.5 text-slate-400" />
            <input
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
              className="w-full bg-transparent text-white placeholder:text-slate-500 focus:outline-none"
              placeholder="Filter by flight, airline, gate, tail, route..."
            />
          </label>

          <label className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-xs">
            <Filter className="h-3.5 w-3.5 text-slate-400" />
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="w-full bg-transparent text-white focus:outline-none cursor-pointer">
              <option value="all" className="bg-slate-900">All Statuses</option>
              {statusValues.map((value) => (
                <option key={value} value={value.toLowerCase()} className="bg-slate-900">
                  {value}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-xs">
            <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
            <select value={routeFilter} onChange={(event) => setRouteFilter(event.target.value)} className="w-full bg-transparent text-white focus:outline-none cursor-pointer">
              <option value="all" className="bg-slate-900">All Routes</option>
              {routeTypes.map((value) => (
                <option key={value} value={value.toLowerCase()} className="bg-slate-900">
                  {value}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-xs">
            <Eye className="h-3.5 w-3.5 text-slate-400" />
            <select value={terminalFilter} onChange={(event) => setTerminalFilter(event.target.value)} className="w-full bg-transparent text-white focus:outline-none cursor-pointer">
              <option value="all" className="bg-slate-900">All Terminals</option>
              {terminals.map((value) => (
                <option key={value} value={value} className="bg-slate-900">
                  {value}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Column visibility drawer */}
        <AnimatePresence>
          {showColumns ? (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 overflow-hidden"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">Toggle Column Visibility</p>
                <Button type="button" variant="ghost" size="sm" onClick={() => setShowColumns(false)} className="h-6 w-6 p-0">
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
              <div className="mt-3 grid gap-2.5 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
                {table.getAllLeafColumns().map((column) => (
                  <label key={column.id} className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-1.5 text-xs text-slate-300 hover:bg-white/[0.05] cursor-pointer">
                    <input type="checkbox" checked={column.getIsVisible()} onChange={column.getToggleVisibilityHandler()} className="h-3.5 w-3.5 rounded border-white/20 bg-transparent text-sky-400 accent-sky-500" />
                    {column.id}
                  </label>
                ))}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {filteredFlights.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.01]">
            <div className="overflow-x-auto scrollbar-thin">
              <table className="min-w-full border-separate border-spacing-0 text-left">
                <thead>
                  {table.getHeaderGroups().map((headerGroup) => (
                    <tr key={headerGroup.id} className="bg-white/[0.04]">
                      {headerGroup.headers.map((header) => {
                        const canSort = header.column.getCanSort();
                        const sortDirection = header.column.getIsSorted();

                        return (
                          <th key={header.id} className="whitespace-nowrap border-b border-white/[0.08] px-3.5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-300">
                            {header.isPlaceholder ? null : (
                              <button
                                type="button"
                                onClick={canSort ? header.column.getToggleSortingHandler() : undefined}
                                className={cn('inline-flex items-center gap-1.5', canSort ? 'cursor-pointer select-none' : 'cursor-default')}
                              >
                                {flexRender(header.column.columnDef.header, header.getContext())}
                                {canSort ? (
                                  sortDirection === 'asc' ? (
                                    <ArrowUpAZ className="h-3.5 w-3.5 text-sky-400" />
                                  ) : sortDirection === 'desc' ? (
                                    <ArrowDownAZ className="h-3.5 w-3.5 text-sky-400" />
                                  ) : (
                                    <ArrowUpDown className="h-3.5 w-3.5 text-slate-600" />
                                  )
                                ) : null}
                              </button>
                            )}
                          </th>
                        );
                      })}
                    </tr>
                  ))}
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {table.getRowModel().rows.map((row) => (
                    <tr
                      key={row.id}
                      className="group transition-colors hover:bg-white/[0.04] cursor-pointer"
                      onClick={() => setSelectedFlight(row.original)}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id} className="whitespace-nowrap px-3.5 py-2.5 text-xs text-slate-300">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            <div className="flex flex-col gap-3 border-t border-white/[0.08] px-4 py-3 sm:flex-row sm:items-center sm:justify-between text-xs">
              <p className="text-slate-400">
                Showing {table.getRowModel().rows.length} of {filteredFlights.length} flights
              </p>

              <div className="flex items-center gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </Button>
                <span className="font-mono text-slate-300 px-2">
                  Page {table.getState().pagination.pageIndex + 1} / {Math.max(1, table.getPageCount())}
                </span>
                <Button type="button" variant="secondary" size="sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Flight Detail Drawer */}
      <AnimatePresence>
        {selectedFlight ? (
          <>
            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm cursor-pointer"
              onClick={() => setSelectedFlight(null)}
              aria-label="Close flight drawer overlay"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 30 }}
              className="fixed inset-y-0 right-0 z-50 w-full max-w-[500px] border-l border-white/[0.1] bg-app-surface/95 shadow-glass backdrop-blur-2xl"
            >
              <div className="flex h-full flex-col">
                {/* Header */}
                <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] px-5 py-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-sky-400 animate-pulse" />
                      <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">Flight Radar Node</p>
                    </div>
                    <h3 className="mt-1 font-mono text-2xl font-bold text-white">{selectedFlight.flightId}</h3>
                    <p className="text-xs text-slate-300">
                      {selectedFlight.airlineName} · {selectedFlight.origin} → {selectedFlight.destination}
                    </p>
                  </div>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedFlight(null)} className="h-8 w-8 p-0">
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-4 scrollbar-thin">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={statusToneToBadgeTone(statusBadgeTone(selectedFlight.status, selectedFlight.delayMinutes))} dot pulse>
                      {getFlightStatusLabel(selectedFlight.status)}
                    </Badge>
                    <Badge tone="info">Terminal {selectedFlight.terminal}</Badge>
                    <Badge tone="neutral">Gate {selectedFlight.gate}</Badge>
                  </div>

                  {/* Key Stats Grid */}
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <DetailSection label="Aircraft Type" value={selectedFlight.aircraftType} tone="blue" />
                    <DetailSection label="Tail Registration" value={selectedFlight.registration} tone="blue" />
                    <DetailSection label="Departure" value={formatDateTime(selectedFlight.scheduledDepartureAt)} />
                    <DetailSection label="Arrival Window" value={formatDateTime(selectedFlight.estimatedArrivalAt)} />
                    <DetailSection label="Load Factor" value={formatPercentage(selectedFlight.loadFactor)} tone="green" />
                    <DetailSection label="Route Type" value={selectedFlight.routeType} tone="amber" />
                  </div>

                  {/* Timeline card */}
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                    <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">Flight Event Sequence</p>
                      <Badge tone="info" dot>Telemetry</Badge>
                    </div>
                    <div className="mt-3 space-y-1">
                      {drawerTimeline.map((item) => (
                        <TimelineItem key={item.title} title={item.title} time={item.time} note={item.note} tone={item.tone} />
                      ))}
                    </div>
                  </div>

                  {/* Related Module Records */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Passengers</p>
                        <CountBadge value={selectedPassengerRows.length} />
                      </div>
                      <div className="space-y-1">
                        {selectedPassengerRows.slice(0, 3).map((passenger: PassengerModel) => (
                          <div key={passenger.passengerId} className="rounded-lg border border-white/[0.04] bg-white/[0.02] px-2.5 py-1.5 text-xs text-slate-300">
                            {passenger.firstName} {passenger.lastName} · <span className="font-mono text-sky-400">{passenger.seat}</span>
                          </div>
                        ))}
                        {selectedPassengerRows.length === 0 ? <p className="text-xs text-slate-500">No linked passenger records.</p> : null}
                      </div>
                    </div>

                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Assigned Crew</p>
                        <CountBadge value={selectedCrewRows.length} />
                      </div>
                      <div className="space-y-1">
                        {selectedCrewRows.slice(0, 3).map((crew: StaffModel) => (
                          <div key={crew.staffId} className="rounded-lg border border-white/[0.04] bg-white/[0.02] px-2.5 py-1.5 text-xs text-slate-300">
                            {crew.name} · {crew.role}
                          </div>
                        ))}
                        {selectedCrewRows.length === 0 ? <p className="text-xs text-slate-500">No crew assignments.</p> : null}
                      </div>
                    </div>

                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Baggage Units</p>
                        <CountBadge value={selectedBaggageRows.length} />
                      </div>
                      <div className="space-y-1">
                        {selectedBaggageRows.slice(0, 3).map((item: BaggageModel) => (
                          <div key={item.baggageId} className="rounded-lg border border-white/[0.04] bg-white/[0.02] px-2.5 py-1.5 text-xs text-slate-300">
                            <span className="font-mono text-sky-400">{item.bagTag}</span> · {item.status}
                          </div>
                        ))}
                        {selectedBaggageRows.length === 0 ? <p className="text-xs text-slate-500">No baggage records.</p> : null}
                      </div>
                    </div>

                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Maintenance</p>
                        <CountBadge value={selectedMaintenanceRows.length} />
                      </div>
                      <div className="space-y-1">
                        {selectedMaintenanceRows.slice(0, 3).map((item: MaintenanceModel) => (
                          <div key={item.workOrderId} className="rounded-lg border border-white/[0.04] bg-white/[0.02] px-2.5 py-1.5 text-xs text-slate-300">
                            {item.workType} · {item.component}
                          </div>
                        ))}
                        {selectedMaintenanceRows.length === 0 ? <p className="text-xs text-slate-500">No maintenance tickets.</p> : null}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.aside>
          </>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
