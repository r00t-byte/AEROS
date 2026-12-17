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
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  Eye,
  Filter,
  Search,
  ShieldAlert,
  CheckCircle2,
  SplitSquareVertical,
  Wrench,
  X,
  Zap,
  Activity,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { useMaintenance, useStaff } from '@/hooks/useAirportData';
import type { MaintenanceModel, StaffModel } from '@/types/airportModels';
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

function formatDuration(openedAt: string, closedAt: string) {
  const start = new Date(openedAt).getTime();
  const end = new Date(closedAt).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 'N/A';
  const minutes = Math.round((end - start) / 60000);
  return `${minutes} min`;
}

function formatPriority(priority: number | null) {
  return priority === null ? 'N/A' : `P${priority}`;
}

function getJobTone(job: MaintenanceModel) {
  if (job.isCritical) return 'red';
  if (job.priority !== null && job.priority <= 3) return 'amber';
  if (job.closedAt) return 'green';
  return 'slate';
}

function getJobStatus(job: MaintenanceModel) {
  if (job.isCritical) return 'Critical Alert';
  if (job.closedAt) return 'Resolved';
  if (job.priority !== null && job.priority <= 3) return 'High Priority';
  return 'Open Ticket';
}

function staffAssignmentTone(staff: StaffModel) {
  const assignment = staff.assignmentId.toLowerCase();
  if (assignment.startsWith('mtc-')) return 'amber';
  if (assignment.startsWith('ret-')) return 'red';
  return 'green';
}

function staffAssignmentLabel(staff: StaffModel) {
  const tone = staffAssignmentTone(staff);
  if (tone === 'red') return 'Absent';
  if (tone === 'amber') return 'Late Shift';
  return 'On Duty';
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

function exportCsv(rows: MaintenanceModel[], visibleColumns: string[]) {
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
  anchor.download = `maintenance-${new Date().toISOString().slice(0, 10)}.csv`;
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

function MetricCard({ title, value, subtitle, tone, icon: Icon }: { title: string; value: number; subtitle: string; tone: Tone; icon: typeof Wrench }) {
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

function MaintenanceRow({ job, onSelect }: { job: MaintenanceModel; onSelect: (job: MaintenanceModel) => void }) {
  const tone = getJobTone(job);
  const classes = toneStyles[tone];

  return (
    <button
      type="button"
      onClick={() => onSelect(job)}
      className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] px-3.5 py-2.5 text-left transition-colors hover:bg-white/[0.05] cursor-pointer"
    >
      <div className="min-w-0">
        <p className="font-mono text-xs font-bold text-sky-400">{job.workOrderId}</p>
        <p className="truncate text-xs text-slate-300">
          Tail: {job.aircraftRegistration} · Flight {job.flightNumber} · <span className="text-white font-medium">{job.component}</span>
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Badge tone={statusBadgeTone(tone)}>{getJobStatus(job)}</Badge>
        <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-mono font-semibold', classes.chip)}>
          {formatPriority(job.priority)}
        </span>
      </div>
    </button>
  );
}

function StaffCard({ staff, onSelect }: { staff: StaffModel; onSelect: (staff: StaffModel) => void }) {
  const tone = staffAssignmentTone(staff);
  const classes = toneStyles[tone];

  return (
    <button
      type="button"
      onClick={() => onSelect(staff)}
      className="flex w-full flex-col gap-2 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 text-left transition-colors hover:bg-white/[0.05] cursor-pointer"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-xs font-bold text-white">{staff.name}</p>
          <p className="truncate text-[10px] uppercase tracking-wider text-slate-400">
            {staff.role} · T{staff.terminal}/Gate {staff.gate}
          </p>
        </div>
        <Badge tone={statusBadgeTone(tone)}>{staffAssignmentLabel(staff)}</Badge>
      </div>
      <div className="flex items-center justify-between gap-2 text-xs text-slate-300 pt-1 border-t border-white/[0.04]">
        <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.2 text-[10px] font-mono', classes.chip)}>
          {staff.assignmentId}
        </span>
        <span className="text-[10px] text-slate-500 uppercase tracking-wider">Active Shift</span>
      </div>
    </button>
  );
}

export function MaintenancePage() {
  const maintenanceQuery = useMaintenance();
  const staffQuery = useStaff();

  const [searchValue, setSearchValue] = useState('');
  const [componentFilter, setComponentFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 8 });
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({
    aircraftRegistration: true,
    flightNumber: true,
    workType: true,
    assetId: false,
    openedAt: true,
    closedAt: true,
    priority: true,
    severityScore: false,
    issueDescription: true,
    component: true,
    occurrenceCount: false,
    staffId: true,
    isDeferred: false,
    isCritical: true,
    note: false,
  });
  const [selectedJob, setSelectedJob] = useState<MaintenanceModel | null>(null);
  const [selectedStaff, setSelectedStaff] = useState<StaffModel | null>(null);
  const [showColumns, setShowColumns] = useState(false);

  const isLoading = maintenanceQuery.isLoading || staffQuery.isLoading;
  const errorMessage = maintenanceQuery.error ?? staffQuery.error;
  const maintenance = maintenanceQuery.data;
  const staff = staffQuery.data;

  const filteredJobs = useMemo(() => {
    const query = searchValue.trim().toLowerCase();

    return maintenance.filter((job) => {
      const matchesSearch =
        !query ||
        [job.workOrderId, job.aircraftRegistration, job.flightNumber, job.workType, job.assetId, job.issueDescription, job.component, job.staffId, job.note]
          .join(' ')
          .toLowerCase()
          .includes(query);
      const matchesComponent = componentFilter === 'all' || job.component.toLowerCase().includes(componentFilter);
      const matchesStatus = statusFilter === 'all' || getJobStatus(job).toLowerCase().includes(statusFilter);
      return matchesSearch && matchesComponent && matchesStatus;
    });
  }, [componentFilter, maintenance, searchValue, statusFilter]);

  const columns = useMemo<ColumnDef<MaintenanceModel>[]>(
    () => [
      {
        accessorKey: 'workOrderId',
        header: 'Order ID',
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() => setSelectedJob(row.original)}
            className="text-left font-mono font-bold text-sky-400 transition-colors hover:text-sky-300 cursor-pointer"
          >
            {row.original.workOrderId}
          </button>
        ),
      },
      { accessorKey: 'aircraftRegistration', header: 'Tail', cell: ({ getValue }) => <span className="font-mono text-xs">{getValue<string>()}</span> },
      { accessorKey: 'flightNumber', header: 'Flight', cell: ({ getValue }) => <span className="font-mono text-xs text-sky-400">{getValue<string>()}</span> },
      { accessorKey: 'workType', header: 'Type' },
      { accessorKey: 'component', header: 'Subsystem', cell: ({ getValue }) => <span className="font-medium text-white">{getValue<string>()}</span> },
      {
        accessorKey: 'priority',
        header: 'Priority',
        cell: ({ getValue }) => <span className="font-mono text-xs font-bold text-amber-300">{formatPriority(getValue<number | null>())}</span>,
      },
      {
        accessorKey: 'openedAt',
        header: 'Opened',
        cell: ({ getValue }) => <span className="whitespace-nowrap font-mono text-xs">{formatDateTime(getValue<string>())}</span>,
      },
      {
        accessorKey: 'closedAt',
        header: 'Status Date',
        cell: ({ getValue }) => <span className="whitespace-nowrap font-mono text-xs">{getValue<string>() ? formatDateTime(getValue<string>()) : 'Active'}</span>,
      },
      {
        id: 'status',
        header: 'Ticket Status',
        enableSorting: false,
        cell: ({ row }) => {
          const tone = getJobTone(row.original);
          const classes = toneStyles[tone];
          return (
            <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider', classes.chip)}>
              <span className={cn('h-1.5 w-1.5 rounded-full shadow-[0_0_8px_currentColor]', classes.dot)} />
              {getJobStatus(row.original)}
            </span>
          );
        },
      },
      {
        id: 'drawer',
        header: 'Inspect',
        enableSorting: false,
        cell: ({ row }) => (
          <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedJob(row.original)} className="h-7 w-7 p-0">
            <Eye className="h-3.5 w-3.5 text-slate-400 hover:text-white" />
          </Button>
        ),
      },
    ],
    [],
  );

  const table = useReactTable({
    data: filteredJobs,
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
  const staffStatuses = useMemo(() => staff.map((person) => staffAssignmentLabel(person)), [staff]);
  const engineCount = maintenance.filter((job) => job.component.toLowerCase().includes('engine') || job.issueDescription.toLowerCase().includes('engine')).length;
  const hydraulicsCount = maintenance.filter((job) => job.component.toLowerCase().includes('hydraulic') || job.issueDescription.toLowerCase().includes('hydraulic')).length;
  const electricalCount = maintenance.filter((job) => job.component.toLowerCase().includes('electrical') || job.issueDescription.toLowerCase().includes('electrical')).length;
  const criticalCount = maintenance.filter((job) => job.isCritical).length;
  const priorityCount = maintenance.filter((job) => job.priority !== null).length;
  const completedJobs = maintenance.filter((job) => !!job.closedAt).length;
  const lateStaff = staffStatuses.filter((status) => status === 'Late Shift').length;
  const absentStaff = staffStatuses.filter((status) => status === 'Absent').length;
  const availableStaff = staffStatuses.filter((status) => status === 'On Duty').length;

  const jobComponents = useMemo(() => Array.from(new Set(maintenance.map((job) => job.component).filter(Boolean))).sort(), [maintenance]);
  const selectedJobCrew = useMemo(() => staff.filter((person) => person.assignmentId === selectedJob?.staffId || person.assignmentId === selectedJob?.assetId), [selectedJob, staff]);

  const maintenanceTimeline = selectedJob
    ? [
        {
          title: 'Ticket Opened',
          time: formatDateTime(selectedJob.openedAt),
          note: `${selectedJob.workType} work on ${selectedJob.aircraftRegistration} / ${selectedJob.flightNumber}.`,
          tone: 'blue' as const,
        },
        {
          title: 'Resolution Stage',
          time: selectedJob.closedAt ? formatDateTime(selectedJob.closedAt) : 'In Progress',
          note: selectedJob.closedAt ? `Resolved in ${formatDuration(selectedJob.openedAt, selectedJob.closedAt)}.` : 'Maintenance crew currently dispatched.',
          tone: selectedJob.closedAt ? ('green' as const) : ('amber' as const),
        },
        {
          title: 'Severity & Subsystem',
          time: formatPriority(selectedJob.priority),
          note: `${selectedJob.component} · ${selectedJob.issueDescription}.`,
          tone: selectedJob.isCritical ? ('red' as const) : ('amber' as const),
        },
      ]
    : [];

  if (errorMessage) {
    return (
      <div className="space-y-6">
        <PageHeader title="Maintenance & Engineering" description="Aircraft maintenance work orders and technician shift scheduling." badge="Engineering" />
        <Card className="flex items-center gap-4 border-rose-500/25 bg-rose-500/10 p-6">
          <ShieldAlert className="h-6 w-6 text-rose-400 flex-shrink-0" />
          <div>
            <p className="font-semibold text-white">Engineering Telemetry Offline</p>
            <p className="text-sm text-slate-300">{errorMessage}</p>
          </div>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Maintenance & Engineering" description="Aircraft maintenance work orders and technician shift scheduling." badge="Syncing Work Orders" />
        <LoadingRows />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Maintenance & Engineering"
        description="Aircraft technical work orders, subsystem diagnostics, and technician shift management."
        badge="Engineering Dispatch"
        actions={
          <>
            <Badge tone="success" dot pulse>Work Orders Active</Badge>
            <Badge tone="info">TanStack Grid</Badge>
          </>
        }
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Critical Tickets" value={criticalCount} subtitle="Immediate flight grounded" tone="red" icon={Wrench} />
        <MetricCard title="Priority Orders" value={priorityCount} subtitle="Targeted priority items" tone="amber" icon={BadgeCheck} />
        <MetricCard title="Completed Jobs" value={completedJobs} subtitle="Resolved work orders" tone="green" icon={CheckCircle2} />
        <MetricCard title="Active Crew" value={staff.length} subtitle="Technicians on roster" tone="blue" icon={Clock3} />
      </section>

      {/* Main Work Order Grid */}
      <section className="grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
        <Card className="space-y-4 rounded-2xl p-4 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">Technical Log</p>
              <h2 className="text-lg font-bold text-white">Maintenance Work Orders</h2>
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
              <input
                value={searchValue}
                onChange={(event) => setSearchValue(event.target.value)}
                className="w-full bg-transparent text-white placeholder:text-slate-500 focus:outline-none"
                placeholder="Search ticket, tail, flight, subsystem..."
              />
            </label>

            <label className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-xs">
              <Filter className="h-3.5 w-3.5 text-slate-400" />
              <select value={componentFilter} onChange={(event) => setComponentFilter(event.target.value)} className="w-full bg-transparent text-white focus:outline-none cursor-pointer">
                <option value="all" className="bg-slate-900">All Subsystems</option>
                {jobComponents.map((component) => (
                  <option key={component} value={component.toLowerCase()} className="bg-slate-900">
                    {component}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-xs">
              <Filter className="h-3.5 w-3.5 text-slate-400" />
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="w-full bg-transparent text-white focus:outline-none cursor-pointer">
                <option value="all" className="bg-slate-900">All Statuses</option>
                {['critical alert', 'high priority', 'resolved', 'open ticket'].map((status) => (
                  <option key={status} value={status} className="bg-slate-900 uppercase">
                    {status}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Column Toggle */}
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

          <div className="space-y-2">
            {filteredJobs.length === 0 ? (
              <Card className="flex items-center gap-4 border-amber-500/20 bg-amber-500/5">
                <Wrench className="h-5 w-5 text-amber-400" />
                <div>
                  <p className="font-semibold text-white">No maintenance tickets found</p>
                  <p className="text-sm text-slate-300">No active work orders match your search parameters.</p>
                </div>
              </Card>
            ) : (
              filteredJobs.slice(0, 8).map((job) => <MaintenanceRow key={job.workOrderId} job={job} onSelect={setSelectedJob} />)
            )}
          </div>

          {/* Pagination */}
          <div className="flex flex-col gap-3 border-t border-white/[0.08] px-2 pt-3 sm:flex-row sm:items-center sm:justify-between text-xs">
            <p className="text-slate-400">
              Showing {table.getRowModel().rows.length} of {filteredJobs.length} orders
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

        {/* Staff Shift Management Side Pane */}
        <Card className="space-y-4 rounded-2xl p-4 sm:p-6">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">Roster Management</p>
              <h3 className="text-base font-bold text-white">Technician Shift Board</h3>
            </div>
            <Badge tone="info">Live Shifts</Badge>
          </div>

          <div className="grid gap-2 grid-cols-3">
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5 text-center">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Late</p>
              <p className="mt-0.5 text-base font-bold text-amber-400 font-mono">{lateStaff}</p>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5 text-center">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Absent</p>
              <p className="mt-0.5 text-base font-bold text-rose-400 font-mono">{absentStaff}</p>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5 text-center">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">On Duty</p>
              <p className="mt-0.5 text-base font-bold text-emerald-400 font-mono">{availableStaff}</p>
            </div>
          </div>

          <div className="space-y-2 max-h-[460px] overflow-y-auto scrollbar-thin">
            {staff.slice(0, 8).map((person) => (
              <StaffCard key={person.staffId} staff={person} onSelect={setSelectedStaff} />
            ))}
          </div>
        </Card>
      </section>

      {/* Subsystem Breakdown Cards */}
      <section className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <Card className="space-y-4 rounded-2xl p-4 sm:p-6">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">Diagnostics</p>
              <h3 className="text-base font-bold text-white">Subsystem Work Distribution</h3>
            </div>
            <Badge tone="neutral">Critical Systems</Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3.5 text-center">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 block">Engine Subsystem</span>
              <p className="mt-1 font-mono text-2xl font-bold text-sky-400">{engineCount}</p>
            </div>
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-center">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 block">Hydraulics</span>
              <p className="mt-1 font-mono text-2xl font-bold text-amber-400">{hydraulicsCount}</p>
            </div>
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-center">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 block">Electrical & Avionics</span>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-400">{electricalCount}</p>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            {selectedJob ? (
              maintenanceTimeline.map((step) => (
                <div key={step.title} className="flex gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] px-3.5 py-2.5 text-xs">
                  <span className={cn('mt-1 h-2 w-2 rounded-full shadow-[0_0_8px_currentColor] flex-shrink-0', toneStyles[step.tone].dot)} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-white">{step.title}</p>
                      <span className="font-mono text-[10px] text-slate-400">{step.time}</span>
                    </div>
                    <p className="mt-0.5 text-slate-300 text-[11px]">{step.note}</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400 py-3 text-center">Select any maintenance job above to inspect its execution timeline.</p>
            )}
          </div>
        </Card>

        {/* Crew Assignment Detail */}
        <Card className="space-y-4 rounded-2xl p-4 sm:p-6">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">Dispatch</p>
              <h3 className="text-base font-bold text-white">Assigned Technicians</h3>
            </div>
            <Badge tone="info">Live Crew</Badge>
          </div>

          <div className="space-y-2">
            {selectedJobCrew.length > 0 ? (
              selectedJobCrew.map((person) => (
                <div key={person.staffId} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-white">{person.name}</p>
                      <p className="text-[10px] text-slate-400">{person.role} · Terminal {person.terminal}</p>
                    </div>
                    <Badge tone={statusBadgeTone(staffAssignmentTone(person))}>{staffAssignmentLabel(person)}</Badge>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-xs text-slate-400 text-center">
                Select a maintenance order to inspect the assigned engineering crew.
              </div>
            )}
          </div>
        </Card>
      </section>

      {/* Maintenance Detail Drawer */}
      <AnimatePresence>
        {selectedJob ? (
          <>
            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm cursor-pointer"
              onClick={() => setSelectedJob(null)}
              aria-label="Close maintenance drawer overlay"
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
                      <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
                      <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">Technical Order</p>
                    </div>
                    <h3 className="mt-1 font-mono text-xl font-bold text-white">{selectedJob.workOrderId}</h3>
                    <p className="text-xs text-slate-300">
                      Aircraft {selectedJob.aircraftRegistration} · Flight {selectedJob.flightNumber}
                    </p>
                  </div>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedJob(null)} className="h-8 w-8 p-0">
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-4 scrollbar-thin">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={statusBadgeTone(getJobTone(selectedJob))} dot pulse>
                      {getJobStatus(selectedJob)}
                    </Badge>
                    <Badge tone="info">Priority {formatPriority(selectedJob.priority)}</Badge>
                    <Badge tone="neutral">{selectedJob.component}</Badge>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">Logged At</p>
                      <p className="mt-1 font-mono text-xs font-semibold text-white">{formatDateTime(selectedJob.openedAt)}</p>
                    </div>
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">Resolution Date</p>
                      <p className="mt-1 font-mono text-xs font-semibold text-white">{selectedJob.closedAt ? formatDateTime(selectedJob.closedAt) : 'In Progress'}</p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 space-y-2">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">Issue Diagnosis</p>
                    <p className="text-sm text-white font-medium">{selectedJob.issueDescription}</p>
                  </div>

                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                    <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">Work Lifecycle</p>
                      <Badge tone="info" dot>Telemetry</Badge>
                    </div>
                    <div className="mt-3 space-y-2">
                      {maintenanceTimeline.map((step) => (
                        <div key={step.title} className="flex gap-3 text-xs">
                          <span className={cn('mt-1 h-2 w-2 rounded-full shadow-[0_0_8px_currentColor] flex-shrink-0', toneStyles[step.tone].dot)} />
                          <div>
                            <p className="font-semibold text-white">{step.title} <span className="font-mono text-slate-400 text-[10px] ml-1">({step.time})</span></p>
                            <p className="text-slate-300 text-[11px] mt-0.5">{step.note}</p>
                          </div>
                        </div>
                      ))}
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
