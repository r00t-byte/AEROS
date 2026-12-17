import { useMemo, useState } from 'react';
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
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Filter,
  Search,
  Ticket,
  UserX,
  X,
  BadgeCheck,
  HeartHandshake,
  Luggage,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { useBaggage, usePassengers } from '@/hooks/useAirportData';
import type { BaggageModel, PassengerModel } from '@/types/airportModels';
import { cn } from '@/utils/cn';

type Tone = 'blue' | 'green' | 'amber' | 'red' | 'slate';

const toneStyles: Record<Tone, { chip: string; dot: string; border: string }> = {
  blue: { chip: 'border-sky-500/30 bg-sky-500/10 text-sky-300', dot: 'bg-sky-400', border: 'border-sky-500/20' },
  green: { chip: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300', dot: 'bg-emerald-400', border: 'border-emerald-500/20' },
  amber: { chip: 'border-amber-500/30 bg-amber-500/10 text-amber-300', dot: 'bg-amber-400', border: 'border-amber-500/20' },
  red: { chip: 'border-rose-500/30 bg-rose-500/10 text-rose-300', dot: 'bg-rose-400', border: 'border-rose-500/20' },
  slate: { chip: 'border-white/10 bg-white/[0.04] text-slate-300', dot: 'bg-slate-400', border: 'border-white/10' },
};

function formatCompact(value: number) {
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

function formatDateTime(value: string) {
  if (!value) return 'N/A';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function getPassengerTone(passenger: PassengerModel) {
  if (passenger.isSpecialAssistance) return 'amber';
  if (passenger.isFrequentFlyer) return 'blue';
  if ((passenger.statusScore ?? 0) < 0) return 'red';
  return 'green';
}

function getPassengerStatusLabel(passenger: PassengerModel) {
  if (passenger.isSpecialAssistance) return 'Medical Assist';
  if (passenger.isFrequentFlyer) return 'VIP Club';
  if (passenger.ageBand.toLowerCase().includes('youth')) return 'Boarded';
  if ((passenger.statusScore ?? 0) < 0) return 'Missed Flight';
  return 'Security Cleared';
}

function statusToneToBadgeTone(tone: Tone) {
  switch (tone) {
    case 'blue': return 'info' as const;
    case 'green': return 'success' as const;
    case 'amber': return 'warning' as const;
    case 'red': return 'danger' as const;
    default: return 'neutral' as const;
  }
}

function exportCsv(rows: PassengerModel[], visibleColumns: string[]) {
  const payload = rows.map((row) => {
    const record: Record<string, string | number | boolean | null | undefined> = {};
    visibleColumns.forEach((columnId) => {
      const value = (row as unknown as Record<string, unknown>)[columnId];
      record[columnId] = typeof value === 'number' || typeof value === 'boolean' || typeof value === 'string' ? value : '';
    });
    return record;
  });

  const csv = Papa.unparse(payload);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `passengers-${new Date().toISOString().slice(0, 10)}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function useAnimatedNumber(target: number) {
  const reduceMotion = useReducedMotion();
  const [value, setValue] = useState(reduceMotion ? target : 0);

  useMemo(() => {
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

function MetricCard({ title, value, subtitle, tone, icon: Icon }: { title: string; value: number; subtitle: string; tone: Tone; icon: typeof CheckCircle2 }) {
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
          <p className="text-2xl sm:text-3xl font-bold tracking-tight text-white font-mono">{formatCompact(animatedValue)}</p>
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

function TimelineItem({ title, time, note, tone }: { title: string; time: string; note: string; tone: Tone }) {
  const classes = toneStyles[tone];

  return (
    <div className="flex gap-3">
      <div className="flex flex-col items-center">
        <span className={cn('mt-1 h-2.5 w-2.5 rounded-full shadow-[0_0_10px_currentColor]', classes.dot)} />
        <span className="mt-1.5 h-full w-px bg-white/10" />
      </div>
      <div className="pb-4">
        <p className="text-xs font-semibold text-white">{title}</p>
        <p className="mt-0.5 text-[10px] uppercase tracking-wider text-slate-400 font-mono">{time}</p>
        <p className="mt-1 text-xs text-slate-300">{note}</p>
      </div>
    </div>
  );
}

export function PassengersPage() {
  const passengersQuery = usePassengers();
  const baggageQuery = useBaggage();

  const [searchValue, setSearchValue] = useState('');
  const [flightFilter, setFlightFilter] = useState('all');
  const [passengerFilter, setPassengerFilter] = useState('all');
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({
    profileId: false,
    pnrCode: true,
    nationality: true,
    dateOfBirth: false,
    gate: true,
    minutesBeforeDeparture: true,
    email: false,
    phone: false,
    statusScore: false,
    cabinClass: true,
    age: false,
    ageBand: true,
  });
  const [selectedPassenger, setSelectedPassenger] = useState<PassengerModel | null>(null);
  const [showColumns, setShowColumns] = useState(false);

  const isLoading = passengersQuery.isLoading || baggageQuery.isLoading;
  const errorMessage = passengersQuery.error ?? baggageQuery.error;
  const passengers = passengersQuery.data;
  const baggage = baggageQuery.data;

  const baggageByPnr = useMemo(() => new Map(baggage.map((item) => [item.passengerPnrCode, item])), [baggage]);

  const filteredPassengers = useMemo(() => {
    const query = searchValue.trim().toLowerCase();

    return passengers.filter((passenger) => {
      const baggageItem = baggageByPnr.get(passenger.pnrCode);
      const matchesSearch =
        !query ||
        [
          passenger.passengerId,
          passenger.profileId,
          passenger.pnrCode,
          passenger.firstName,
          passenger.lastName,
          passenger.gate,
          passenger.flightNumber,
          passenger.cabinClass,
          baggageItem?.bagTag ?? '',
        ]
          .join(' ')
          .toLowerCase()
          .includes(query);

      const matchesFlight = flightFilter === 'all' || passenger.flightNumber === flightFilter;
      const matchesPassenger = passengerFilter === 'all' || getPassengerStatusLabel(passenger).toLowerCase().includes(passengerFilter);

      return matchesSearch && matchesFlight && matchesPassenger;
    });
  }, [baggageByPnr, flightFilter, passengerFilter, passengers, searchValue]);

  const columns = useMemo<ColumnDef<PassengerModel>[]>(
    () => [
      {
        accessorKey: 'passengerId',
        header: 'Passenger',
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() => setSelectedPassenger(row.original)}
            className="text-left font-semibold text-sky-400 transition-colors hover:text-sky-300 cursor-pointer"
          >
            {row.original.firstName} {row.original.lastName}
          </button>
        ),
      },
      {
        accessorKey: 'pnrCode',
        header: 'PNR',
        cell: ({ getValue }) => <span className="font-mono font-bold text-slate-200">{getValue<string>()}</span>,
      },
      {
        accessorKey: 'flightNumber',
        header: 'Flight',
        cell: ({ getValue }) => <span className="font-mono text-sky-400 font-semibold">{getValue<string>()}</span>,
      },
      {
        accessorKey: 'cabinClass',
        header: 'Cabin',
        cell: ({ getValue }) => <span className="font-medium text-slate-300">{getValue<string>()}</span>,
      },
      {
        accessorKey: 'seat',
        header: 'Seat',
        cell: ({ getValue }) => <span className="font-mono text-xs font-bold text-amber-300">{getValue<string>()}</span>,
      },
      {
        accessorKey: 'boardingAt',
        header: 'Boarding',
        cell: ({ getValue }) => <span className="whitespace-nowrap font-mono text-xs">{formatDateTime(getValue<string>())}</span>,
      },
      {
        accessorKey: 'gate',
        header: 'Gate',
        cell: ({ getValue }) => <span className="font-mono text-xs font-bold text-emerald-400">{getValue<string>()}</span>,
      },
      {
        accessorKey: 'statusScore',
        header: 'Score',
        cell: ({ getValue }) => <span className="font-mono text-xs">{getValue<number | null>() ?? 'N/A'}</span>,
      },
      {
        accessorKey: 'ageBand',
        header: 'Group',
      },
      {
        id: 'status',
        header: 'Passenger Status',
        enableSorting: false,
        cell: ({ row }) => {
          const tone = getPassengerTone(row.original);
          const classes = toneStyles[tone];

          return (
            <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider', classes.chip)}>
              <span className={cn('h-1.5 w-1.5 rounded-full shadow-[0_0_8px_currentColor]', classes.dot)} />
              {getPassengerStatusLabel(row.original)}
            </span>
          );
        },
      },
      {
        id: 'actions',
        header: 'Inspect',
        enableSorting: false,
        cell: ({ row }) => (
          <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedPassenger(row.original)} className="h-7 w-7 p-0">
            <Eye className="h-3.5 w-3.5 text-slate-400 hover:text-white" />
          </Button>
        ),
      },
    ],
    [],
  );

  const table = useReactTable({
    data: filteredPassengers,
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
  const flightNumbers = useMemo(() => Array.from(new Set(passengers.map((passenger) => passenger.flightNumber).filter(Boolean))).sort(), [passengers]);
  const passengerStatusFilters = ['vip', 'medical', 'boarded', 'security cleared', 'missed flight'];

  const selectedBaggageRows = useMemo(
    () => baggage.filter((item) => item.passengerPnrCode === selectedPassenger?.pnrCode),
    [baggage, selectedPassenger],
  );

  const baggageTimeline = selectedPassenger
    ? selectedBaggageRows.map((item) => ({
        title: item.status,
        time: formatDateTime(item.handledAt || item.recordedAt),
        note: `${item.bagTag} · ${item.handlingStage} · ${item.flightNumber}`,
        tone: item.isDelayed ? ('amber' as const) : item.status.toLowerCase().includes('lost') ? ('red' as const) : ('green' as const),
      }))
    : [];

  if (errorMessage) {
    return (
      <div className="space-y-6">
        <PageHeader title="Passenger Operations" description="Passenger manifests, boarding tracking, and luggage telemetry." badge="Passengers" />
        <Card className="flex items-center gap-4 border-rose-500/25 bg-rose-500/10 p-6">
          <Ticket className="h-6 w-6 text-rose-400 flex-shrink-0" />
          <div>
            <p className="font-semibold text-white">Passenger Manifest Offline</p>
            <p className="text-sm text-slate-300">{errorMessage}</p>
          </div>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Passenger Operations" description="Passenger manifests, boarding tracking, and luggage telemetry." badge="Syncing Passengers" />
        <LoadingRows />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Passenger Operations"
        description="Monitor passenger flow, PNR validations, cabin classes, and linked baggage handling."
        badge="Passenger Flow"
        actions={
          <>
            <Badge tone="success" dot pulse>Manifest Active</Badge>
            <Badge tone="info">TanStack Grid</Badge>
          </>
        }
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Manifest Total" value={passengers.length} subtitle="Loaded traveler records" tone="blue" icon={CheckCircle2} />
        <MetricCard title="VIP Club" value={passengers.filter((passenger) => passenger.isFrequentFlyer).length} subtitle="Priority frequent flyers" tone="green" icon={BadgeCheck} />
        <MetricCard title="Medical Assist" value={passengers.filter((passenger) => passenger.isSpecialAssistance).length} subtitle="Special care required" tone="amber" icon={HeartHandshake} />
        <MetricCard title="Missed Flight" value={passengers.filter((passenger) => (passenger.statusScore ?? 0) < 0).length} subtitle="Risk exception records" tone="red" icon={UserX} />
      </section>

      <Card className="space-y-4 rounded-2xl p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">Traveler Manifest</p>
            <h2 className="text-lg font-bold text-white">Passenger Registry</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => exportCsv(exportRows, visibleColumnIds)}>
              <Download className="h-3.5 w-3.5" />
              CSV Export
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={() => setShowColumns((current) => !current)}>
              <Filter className="h-3.5 w-3.5" />
              Columns
            </Button>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          <label className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-xs">
            <Search className="h-3.5 w-3.5 text-slate-400" />
            <input
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
              className="w-full bg-transparent text-white placeholder:text-slate-500 focus:outline-none"
              placeholder="Search passenger, PNR, flight, gate, baggage..."
            />
          </label>

          <label className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-xs">
            <Filter className="h-3.5 w-3.5 text-slate-400" />
            <select value={flightFilter} onChange={(event) => setFlightFilter(event.target.value)} className="w-full bg-transparent text-white focus:outline-none cursor-pointer">
              <option value="all" className="bg-slate-900">All Flights</option>
              {flightNumbers.map((flightNumber) => (
                <option key={flightNumber} value={flightNumber} className="bg-slate-900">
                  {flightNumber}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-xs">
            <Filter className="h-3.5 w-3.5 text-slate-400" />
            <select value={passengerFilter} onChange={(event) => setPassengerFilter(event.target.value)} className="w-full bg-transparent text-white focus:outline-none cursor-pointer">
              <option value="all" className="bg-slate-900">All Categories</option>
              {passengerStatusFilters.map((value) => (
                <option key={value} value={value} className="bg-slate-900 uppercase">
                  {value}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Column toggle */}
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

        {filteredPassengers.length === 0 ? (
          <Card className="flex items-center gap-4 border-amber-500/20 bg-amber-500/5">
            <Ticket className="h-5 w-5 text-amber-400" />
            <div>
              <p className="font-semibold text-white">No passengers match criteria</p>
              <p className="text-sm text-slate-300">Adjust the filters or search query to view traveler records.</p>
            </div>
          </Card>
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
                      onClick={() => setSelectedPassenger(row.original)}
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

            <div className="flex flex-col gap-3 border-t border-white/[0.08] px-4 py-3 sm:flex-row sm:items-center sm:justify-between text-xs">
              <p className="text-slate-400">
                Showing {table.getRowModel().rows.length} of {filteredPassengers.length} passengers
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

      {/* Passenger Drawer */}
      <AnimatePresence>
        {selectedPassenger ? (
          <>
            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm cursor-pointer"
              onClick={() => setSelectedPassenger(null)}
              aria-label="Close passenger drawer overlay"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 30 }}
              className="fixed inset-y-0 right-0 z-50 w-full max-w-[500px] border-l border-white/[0.1] bg-app-surface/95 shadow-glass backdrop-blur-2xl"
            >
              <div className="flex h-full flex-col">
                <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] px-5 py-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                      <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">Traveler Dossier</p>
                    </div>
                    <h3 className="mt-1 text-xl font-bold text-white">
                      {selectedPassenger.firstName} {selectedPassenger.lastName}
                    </h3>
                    <p className="text-xs text-slate-300 font-mono">
                      PNR: {selectedPassenger.pnrCode} · Flight {selectedPassenger.flightNumber}
                    </p>
                  </div>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedPassenger(null)} className="h-8 w-8 p-0">
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-4 scrollbar-thin">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={statusToneToBadgeTone(getPassengerTone(selectedPassenger))} dot pulse>
                      {getPassengerStatusLabel(selectedPassenger)}
                    </Badge>
                    <Badge tone="info">{selectedPassenger.cabinClass || 'Economy'}</Badge>
                    <Badge tone="neutral">Seat {selectedPassenger.seat}</Badge>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">Linked Baggage</p>
                      <p className="mt-1 font-mono text-sm font-semibold text-white flex items-center gap-1.5">
                        <Luggage className="h-4 w-4 text-sky-400" />
                        {selectedBaggageRows.length} Bags Handled
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">Boarding Call</p>
                      <p className="mt-1 font-mono text-xs font-semibold text-white">{formatDateTime(selectedPassenger.boardingAt)}</p>
                    </div>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">Gate Assignment</p>
                      <p className="mt-1 font-mono text-sm font-bold text-emerald-400">{selectedPassenger.gate}</p>
                    </div>
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">Status Score</p>
                      <p className="mt-1 font-mono text-sm font-bold text-white">{selectedPassenger.statusScore ?? 0}</p>
                    </div>
                  </div>

                  {/* Baggage Movement Tracking */}
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                    <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">Baggage Movement Chain</p>
                      <Badge tone="info" dot>Live Scans</Badge>
                    </div>
                    <div className="mt-3 space-y-1">
                      {baggageTimeline.map((item) => (
                        <TimelineItem key={item.title + item.time} title={item.title} time={item.time} note={item.note} tone={item.tone} />
                      ))}
                      {baggageTimeline.length === 0 ? <p className="text-xs text-slate-500 py-2">No baggage scans recorded.</p> : null}
                    </div>
                  </div>

                  {/* Baggage Cards */}
                  <div className="space-y-2.5">
                    {selectedBaggageRows.map((item: BaggageModel) => (
                      <div key={item.baggageId} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-slate-400">Tag Identifier</p>
                            <h4 className="font-mono text-sm font-bold text-white">{item.bagTag}</h4>
                          </div>
                          <Badge tone={item.isDelayed ? 'warning' : item.status.toLowerCase().includes('lost') ? 'danger' : 'success'}>
                            {item.status}
                          </Badge>
                        </div>
                        <div className="grid gap-2 grid-cols-2 text-xs">
                          <div className="rounded-lg border border-white/[0.04] bg-white/[0.02] p-2">
                            <span className="text-[10px] text-slate-400 block">Stage</span>
                            <span className="font-medium text-slate-200">{item.handlingStage}</span>
                          </div>
                          <div className="rounded-lg border border-white/[0.04] bg-white/[0.02] p-2">
                            <span className="text-[10px] text-slate-400 block">Scanned</span>
                            <span className="font-mono text-[11px] text-slate-200">{formatDateTime(item.scannedAt)}</span>
                          </div>
                        </div>
                      </div>
                    ))}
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
