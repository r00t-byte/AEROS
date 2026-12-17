import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowDownAZ,
  ArrowUpAZ,
  ArrowUpDown,
  BadgeCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  Eye,
  Filter,
  MapPinned,
  Search,
  ShieldAlert,
  ShieldCheck,
  SplitSquareVertical,
  Ticket,
  UserX,
  X,
  Radio,
} from 'lucide-react';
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
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { useFlights, useGate, useSecurity } from '@/hooks/useAirportData';
import { useSimulationSettingsStore } from '@/store/useSimulationSettingsStore';
import type { FlightModel, GateModel, SecurityModel } from '@/types/airportModels';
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

function parseTime(value: string) {
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

function getSecurityTone(record: SecurityModel) {
  if (record.isEscalated) return 'red';
  if ((record.queuePosition ?? 0) >= 5) return 'amber';
  return 'green';
}

function getSecurityLabel(record: SecurityModel) {
  if (record.isEscalated) return 'Rejected Passenger';
  if ((record.queuePosition ?? 0) >= 5) return 'Manual Review';
  return 'Security Cleared';
}

function getGateTone(gate: GateModel, flightCount: number, conflict: boolean) {
  if (conflict) return 'red';
  if (gate.isCritical) return 'amber';
  if (flightCount > 0) return 'green';
  return 'slate';
}

function statusBadgeTone(tone: Tone) {
  switch (tone) {
    case 'blue': return 'info' as const;
    case 'green': return 'success' as const;
    case 'amber': return 'warning' as const;
    case 'red': return 'danger' as const;
    default: return 'neutral' as const;
  }
}

function exportCsv(rows: SecurityModel[], visibleColumns: string[]) {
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
  anchor.download = `security-${new Date().toISOString().slice(0, 10)}.csv`;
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

    const duration = 800;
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

function GateCard({ gate, tone, title, subtitle }: { gate: string; tone: Tone; title: string; subtitle: string }) {
  const classes = toneStyles[tone];
  return (
    <div className={cn('rounded-xl border p-3.5 bg-white/[0.02] hover:bg-white/[0.05] transition-all duration-200 cursor-pointer shadow-glass', classes.border)}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-base font-bold text-white">{gate}</span>
        </div>
        <Badge tone={statusBadgeTone(tone)} dot>{title}</Badge>
      </div>
      <p className="mt-2 text-xs text-slate-300 font-mono truncate">{subtitle}</p>
    </div>
  );
}

function QueueRow({ record }: { record: SecurityModel }) {
  const tone = getSecurityTone(record);
  const classes = toneStyles[tone];

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.02] px-3.5 py-2.5 hover:bg-white/[0.04] transition-colors">
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold text-white">{record.name}</p>
        <p className="truncate text-[10px] uppercase tracking-wider text-slate-400 font-mono">
          {record.staffId} · Gate {record.gate} · T{record.terminal}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Badge tone={statusBadgeTone(tone)}>{getSecurityLabel(record)}</Badge>
        <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-mono font-semibold', classes.chip)}>
          Queue #{record.queuePosition ?? 'N/A'}
        </span>
      </div>
    </div>
  );
}

function GateHistoryItem({ event }: { event: GateModel }) {
  const tone: Tone = event.isCritical ? 'red' : event.category.toLowerCase().includes('routine') ? 'green' : 'amber';
  const classes = toneStyles[tone];

  return (
    <div className="flex gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-xs">
      <span className={cn('mt-1 h-2 w-2 rounded-full shadow-[0_0_8px_currentColor] flex-shrink-0', classes.dot)} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="font-semibold text-white truncate">{event.eventType}</p>
          <span className="text-[10px] font-mono text-slate-400">{formatDateTime(event.eventAt)}</span>
        </div>
        <p className="mt-0.5 text-slate-300 text-[11px] truncate">
          Gate {event.gate} · Terminal {event.terminal} · {event.message || event.category}
        </p>
      </div>
    </div>
  );
}

export function SecurityGatePage() {
  const securityQuery = useSecurity();
  const gateQuery = useGate();
  const flightsQuery = useFlights();

  const [searchValue, setSearchValue] = useState('');
  const [gateFilter, setGateFilter] = useState('all');
  const [securityFilter, setSecurityFilter] = useState('all');
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 8 });
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({
    name: true,
    department: false,
    role: false,
    terminal: true,
    gate: true,
    staffId: true,
    queuePosition: true,
    note: false,
    reviewedAt: false,
    language: false,
  });
  const [selectedGate, setSelectedGate] = useState<string | null>(null);
  const [showColumns, setShowColumns] = useState(false);

  const isLoading = securityQuery.isLoading || gateQuery.isLoading || flightsQuery.isLoading;
  const errorMessage = securityQuery.error ?? gateQuery.error ?? flightsQuery.error;

  const security = securityQuery.data;
  const gates = gateQuery.data;
  const flights = flightsQuery.data;
  const simTime = useSimulationSettingsStore((state) => state.simulation.simTime);

  // Gates reflect today's operations only; historical/forecast flights are not
  // assigned against live gate occupancy.
  const todaysFlights = useMemo(() => {
    const simDay = simTime.slice(0, 10);
    return flights.filter((flight) => flight.scheduledDepartureAt.slice(0, 10) === simDay);
  }, [flights, simTime]);

  const gateGroups = useMemo(() => {
    const map = new Map<string, { gate: string; terminal: string; gateEvents: GateModel[]; flights: FlightModel[]; status: Tone; conflict: boolean }>();

    gates.forEach((gate) => {
      if (!map.has(gate.gate)) {
        map.set(gate.gate, { gate: gate.gate, terminal: gate.terminal, gateEvents: [], flights: [], status: 'slate', conflict: false });
      }
      map.get(gate.gate)?.gateEvents.push(gate);
    });

    todaysFlights.forEach((flight) => {
      if (!map.has(flight.gate)) {
        map.set(flight.gate, { gate: flight.gate, terminal: flight.terminal, gateEvents: [], flights: [], status: 'slate', conflict: false });
      }
      map.get(flight.gate)?.flights.push(flight);
    });

    return Array.from(map.values())
      .map((entry) => {
        const activeFlightCount = entry.flights.length;
        const delayed = entry.flights.some((flight) => (flight.delayMinutes ?? 0) > 0 || flight.delayCategory.toLowerCase() !== 'on-time');
        const conflict = activeFlightCount > 1 || entry.gateEvents.some((event) => event.isCritical);
        const anchorGate = entry.gateEvents[0];
        const tone = anchorGate ? getGateTone(anchorGate, activeFlightCount, conflict) : activeFlightCount > 0 ? (delayed ? 'amber' : 'green') : 'slate';

        return {
          ...entry,
          status: tone,
          conflict,
          delayed,
        };
      })
      .sort((left, right) => left.gate.localeCompare(right.gate));
  }, [gates, todaysFlights]);

  const selectedGateData = useMemo(() => gateGroups.find((gate) => gate.gate === selectedGate) ?? null, [gateGroups, selectedGate]);

  const filteredSecurity = useMemo(() => {
    const query = searchValue.trim().toLowerCase();

    return security.filter((record) => {
      const matchesSearch =
        !query ||
        [record.name, record.department, record.role, record.staffId, record.terminal, record.gate, record.language, record.note]
          .join(' ')
          .toLowerCase()
          .includes(query);
      const matchesGate = gateFilter === 'all' || record.gate === gateFilter;
      const statusLabel = getSecurityLabel(record).toLowerCase();
      const matchesStatus = securityFilter === 'all' || statusLabel.includes(securityFilter);
      return matchesSearch && matchesGate && matchesStatus;
    });
  }, [gateFilter, searchValue, security, securityFilter]);

  const columns = useMemo<ColumnDef<SecurityModel>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Screening Subject',
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() => setSelectedGate(row.original.gate)}
            className="text-left font-semibold text-sky-400 transition-colors hover:text-sky-300 cursor-pointer"
          >
            {row.original.name}
          </button>
        ),
      },
      { accessorKey: 'staffId', header: 'Staff ID', cell: ({ getValue }) => <span className="font-mono text-xs">{getValue<string>()}</span> },
      { accessorKey: 'terminal', header: 'Terminal', cell: ({ getValue }) => <span className="font-mono text-xs font-semibold">T{getValue<string>()}</span> },
      { accessorKey: 'gate', header: 'Gate', cell: ({ getValue }) => <span className="font-mono text-xs font-bold text-sky-400">{getValue<string>()}</span> },
      {
        accessorKey: 'queuePosition',
        header: 'Queue Pos',
        cell: ({ getValue }) => <span className="font-mono text-xs font-semibold">#{getValue<number | null>() ?? 'N/A'}</span>,
      },
      {
        accessorKey: 'checkedInAt',
        header: 'Check-In',
        cell: ({ getValue }) => <span className="whitespace-nowrap font-mono text-xs">{formatDateTime(getValue<string>())}</span>,
      },
      {
        accessorKey: 'completedAt',
        header: 'Completed',
        cell: ({ getValue }) => <span className="whitespace-nowrap font-mono text-xs">{formatDateTime(getValue<string>())}</span>,
      },
      {
        id: 'status',
        header: 'Screening Status',
        enableSorting: false,
        cell: ({ row }) => {
          const tone = getSecurityTone(row.original);
          const classes = toneStyles[tone];
          return (
            <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider', classes.chip)}>
              <span className={cn('h-1.5 w-1.5 rounded-full shadow-[0_0_8px_currentColor]', classes.dot)} />
              {getSecurityLabel(row.original)}
            </span>
          );
        },
      },
      {
        id: 'drawer',
        header: 'Inspect',
        enableSorting: false,
        cell: ({ row }) => (
          <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedGate(row.original.gate)} className="h-7 w-7 p-0">
            <Eye className="h-3.5 w-3.5 text-slate-400 hover:text-white" />
          </Button>
        ),
      },
    ],
    [],
  );

  const table = useReactTable({
    data: filteredSecurity,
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

  const visibleColumnIds = table.getVisibleLeafColumns().map((column) => column.id).filter((columnId) => columnId !== 'drawer');
  const exportRows = table.getPrePaginationRowModel().rows.map((row) => row.original);
  const gateOptions = useMemo(() => Array.from(new Set(security.map((record) => record.gate).filter(Boolean))).sort(), [security]);
  const statusOptions = ['manual review', 'rejected passenger', 'security cleared'];

  const averageWaitMinutes = useMemo(() => {
    const totalWait = security.reduce((sum, record) => {
      const wait = Math.max(0, Math.round((parseTime(record.completedAt) - parseTime(record.checkedInAt)) / 60000));
      return sum + wait;
    }, 0);
    return security.length ? totalWait / security.length : 0;
  }, [security]);

  const manualCheckCount = security.filter((record) => (record.queuePosition ?? 0) >= 5).length;
  const rejectedPassengerCount = security.filter((record) => record.isEscalated).length;
  const alertCount = rejectedPassengerCount + gateGroups.filter((gate) => gate.conflict || gate.status === 'amber').length;

  const gateHistory = useMemo(
    () =>
      [...gates]
        .sort((left, right) => parseTime(right.eventAt) - parseTime(left.eventAt))
        .slice(0, 8),
    [gates],
  );

  if (errorMessage) {
    return (
      <div className="space-y-6">
        <PageHeader title="Security & Gate Control" description="Screening queue management and terminal gate assignments." badge="Security" />
        <Card className="flex items-center gap-4 border-rose-500/25 bg-rose-500/10 p-6">
          <ShieldAlert className="h-6 w-6 text-rose-400 flex-shrink-0" />
          <div>
            <p className="font-semibold text-white">Security Telemetry Link Offline</p>
            <p className="text-sm text-slate-300">{errorMessage}</p>
          </div>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Security & Gate Control" description="Screening queue management and terminal gate assignments." badge="Syncing Checkpoints" />
        <LoadingRows />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security & Gate Control"
        description="Monitor passenger screening throughput, detect gate resource conflicts, and coordinate concourse dispatch."
        badge="Checkpoint Command"
        actions={
          <>
            <Badge tone="success" dot pulse>Checkpoints Active</Badge>
            <Badge tone="info">Radar Connected</Badge>
          </>
        }
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Screening Queue" value={security.length} subtitle="Active queue records" tone="blue" icon={ShieldCheck} />
        <MetricCard title="Avg Wait Time" value={Math.round(averageWaitMinutes)} subtitle="Minutes per checkpoint" tone="green" icon={Clock3} />
        <MetricCard title="Manual Review" value={manualCheckCount} subtitle="Secondary review flagged" tone="amber" icon={Filter} />
        <MetricCard title="Rejected Entry" value={rejectedPassengerCount} subtitle="Escalated security holds" tone="red" icon={UserX} />
      </section>

      {/* Main Screening List & Live Conditions */}
      <Card className="space-y-4 rounded-2xl p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">Security Matrix</p>
            <h2 className="text-lg font-bold text-white">Checkpoint Inspection Log</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => exportCsv(exportRows, visibleColumnIds)}>
              <Download className="h-3.5 w-3.5" />
              CSV Export
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={() => setShowColumns((current) => !current)}>
              <SplitSquareVertical className="h-3.5 w-3.5" />
              Columns
            </Button>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          <label className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-xs">
            <Search className="h-3.5 w-3.5 text-slate-400" />
            <input value={searchValue} onChange={(event) => setSearchValue(event.target.value)} className="w-full bg-transparent text-white placeholder:text-slate-500 focus:outline-none" placeholder="Search staff, passenger, gate, terminal..." />
          </label>

          <label className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-xs">
            <Filter className="h-3.5 w-3.5 text-slate-400" />
            <select value={gateFilter} onChange={(event) => setGateFilter(event.target.value)} className="w-full bg-transparent text-white focus:outline-none cursor-pointer">
              <option value="all" className="bg-slate-900">All Gates</option>
              {gateOptions.map((gate) => (
                <option key={gate} value={gate} className="bg-slate-900">
                  Gate {gate}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-xs">
            <Filter className="h-3.5 w-3.5 text-slate-400" />
            <select value={securityFilter} onChange={(event) => setSecurityFilter(event.target.value)} className="w-full bg-transparent text-white focus:outline-none cursor-pointer">
              <option value="all" className="bg-slate-900">All Alert Levels</option>
              {statusOptions.map((status) => (
                <option key={status} value={status} className="bg-slate-900 uppercase">
                  {status}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Column Drawer */}
        <AnimatePresence>
          {showColumns ? (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 overflow-hidden">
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

        <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-2">
            {filteredSecurity.length === 0 ? (
              <Card className="flex items-center gap-4 border-amber-500/20 bg-amber-500/5">
                <Ticket className="h-5 w-5 text-amber-400" />
                <div>
                  <p className="font-semibold text-white">No active queue records</p>
                  <p className="text-sm text-slate-300">All checkpoint lanes are currently clear.</p>
                </div>
              </Card>
            ) : (
              filteredSecurity.slice(0, 8).map((record) => <QueueRow key={record.screeningId} record={record} />)
            )}
          </div>

          {/* Condition Alerts Overview */}
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.06]">
              <div className="flex items-center gap-2">
                <Radio className="h-4 w-4 text-amber-400 animate-pulse" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-white">Concourse Conditions</h3>
              </div>
              <Badge tone="info">{formatCompact(alertCount)} Alerts</Badge>
            </div>
            <div className="space-y-2 text-xs">
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
                <span className="font-bold text-rose-400 block mb-0.5">Gate Conflict Watch</span>
                {gateGroups.filter((gate) => gate.conflict).length} gate conflict flags detected across concourses.
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
                <span className="font-bold text-sky-400 block mb-0.5">Gate Occupancy Ratios</span>
                Occupied: {gateGroups.filter((gate) => gate.status === 'green').length} · Free: {gateGroups.filter((gate) => gate.status === 'slate').length} · Delayed: {gateGroups.filter((gate) => gate.status === 'amber').length}
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
                <span className="font-bold text-amber-400 block mb-0.5">Escalated Reviews</span>
                {rejectedPassengerCount} subjects on supervisory hold.
              </div>
            </div>
          </div>
        </div>

        {/* Pagination */}
        <div className="flex flex-col gap-3 border-t border-white/[0.08] px-2 pt-3 sm:flex-row sm:items-center sm:justify-between text-xs">
          <p className="text-slate-400">
            Showing {table.getRowModel().rows.length} of {filteredSecurity.length} records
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
      </Card>

      {/* Terminal Gate Control Map & Gate Events */}
      <section className="grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
        <Card className="space-y-4 rounded-2xl p-4 sm:p-6">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">Concourse Overview</p>
              <h3 className="text-base font-bold text-white">Terminal Gate Matrix</h3>
            </div>
            <Badge tone="info" dot>Mini Terminal Radar</Badge>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {gateGroups.map((gate) => (
              <button key={gate.gate} type="button" onClick={() => setSelectedGate(gate.gate)} className="text-left w-full">
                <GateCard
                  gate={gate.gate}
                  tone={gate.status as Tone}
                  title={
                    gate.conflict
                      ? 'Conflict'
                      : gate.status === 'green'
                      ? 'Occupied'
                      : gate.status === 'amber'
                      ? 'Delayed'
                      : 'Available'
                  }
                  subtitle={
                    gate.flights.length > 0
                      ? `${gate.flights[0].flightId} → ${gate.flights[0].destination}`
                      : 'No scheduled flight'
                  }
                />
              </button>
            ))}
          </div>

          {/* Mini Airport Map Component */}
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.01] p-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
              <div className="flex items-center gap-2">
                <MapPinned className="h-4 w-4 text-sky-400" />
                <h4 className="text-xs font-semibold uppercase tracking-wider text-white">Gate Status Map</h4>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">Concourses A & B</span>
            </div>
            <div className="mt-3 grid gap-2 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
              {gateGroups.slice(0, 6).map((gate) => (
                <div key={gate.gate} className="rounded-lg border border-white/[0.06] bg-slate-950/40 p-2.5 text-center">
                  <div className="flex items-center justify-center gap-1.5 mb-1">
                    <span className={cn('h-1.5 w-1.5 rounded-full shadow-[0_0_8px_currentColor]', toneStyles[gate.status as Tone].dot)} />
                    <span className="font-mono text-xs font-bold text-white">{gate.gate}</span>
                  </div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 block truncate">
                    {gate.conflict ? 'Conflict' : gate.status === 'green' ? 'Occupied' : gate.status === 'amber' ? 'Delayed' : 'Free'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* Gate Event Telemetry Log */}
        <Card className="space-y-4 rounded-2xl p-4 sm:p-6">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">Telemetrics</p>
              <h3 className="text-base font-bold text-white">Gate Event Log</h3>
            </div>
            <Badge tone="info">Live Events</Badge>
          </div>

          <div className="space-y-2">
            {gateHistory.map((event) => (
              <GateHistoryItem key={event.eventId} event={event} />
            ))}
            {gateHistory.length === 0 ? <p className="text-xs text-slate-500 py-3">No recent gate events.</p> : null}
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 text-xs">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">Inspector</span>
            <p className="text-slate-200">
              {selectedGateData
                ? `Gate ${selectedGateData.gate} · Terminal ${selectedGateData.terminal} · Status: ${selectedGateData.status.toUpperCase()} · ${selectedGateData.flights.length} active assignments`
                : 'Click any gate card to view detailed concourse telemetry.'}
            </p>
          </div>
        </Card>
      </section>
    </div>
  );
}
