import { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowUpRight,
  CircleAlert,
  Gauge,
  PlaneTakeoff,
  RefreshCcw,
  ShieldCheck,
  ShoppingBag,
  Users,
  XCircle,
  Wrench,
  Package,
  Activity,
  Radio,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { useCurrentTime } from '@/hooks/useCurrentTime';
import { useBaggage, useFlights, useMaintenance, usePassengers, useRetail, useSecurity, useStaff } from '@/hooks/useAirportData';
import { useSimulationSettingsStore } from '@/store/useSimulationSettingsStore';

type KpiCardTone = 'blue' | 'green' | 'amber' | 'red' | 'slate';

type KpiCardProps = {
  title: string;
  value: number;
  subtitle: string;
  tone: KpiCardTone;
  icon: typeof PlaneTakeoff;
  loading: boolean;
  trend?: string;
  formatter?: (input: number) => string;
};

const toneClasses: Record<
  KpiCardTone,
  { border: string; glow: string; iconBg: string; text: string; status: string }
> = {
  blue: {
    border: 'border-sky-500/20 hover:border-sky-500/40',
    glow: 'from-sky-500/15 via-sky-500/5',
    iconBg: 'text-sky-400 bg-sky-500/10 ring-1 ring-sky-500/30 shadow-neon-blue',
    text: 'text-sky-400',
    status: 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.9)]',
  },
  green: {
    border: 'border-emerald-500/20 hover:border-emerald-500/40',
    glow: 'from-emerald-500/15 via-emerald-500/5',
    iconBg: 'text-emerald-400 bg-emerald-500/10 ring-1 ring-emerald-500/30 shadow-neon-green',
    text: 'text-emerald-400',
    status: 'bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.9)]',
  },
  amber: {
    border: 'border-amber-500/20 hover:border-amber-500/40',
    glow: 'from-amber-500/15 via-amber-500/5',
    iconBg: 'text-amber-400 bg-amber-500/10 ring-1 ring-amber-500/30 shadow-neon-orange',
    text: 'text-amber-400',
    status: 'bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.9)]',
  },
  red: {
    border: 'border-rose-500/20 hover:border-rose-500/40',
    glow: 'from-rose-500/15 via-rose-500/5',
    iconBg: 'text-rose-400 bg-rose-500/10 ring-1 ring-rose-500/30 shadow-neon-red',
    text: 'text-rose-400',
    status: 'bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.9)]',
  },
  slate: {
    border: 'border-white/10 hover:border-white/20',
    glow: 'from-slate-400/10 via-slate-400/5',
    iconBg: 'text-slate-300 bg-white/[0.06] ring-1 ring-white/15',
    text: 'text-slate-300',
    status: 'bg-slate-400 shadow-[0_0_8px_rgba(148,163,184,0.8)]',
  },
};

function formatCompact(value: number) {
  return new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);
}

function AnimatedValue({ value, formatter = formatCompact }: { value: number; formatter?: (input: number) => string }) {
  const reduceMotion = useReducedMotion();
  const [animatedValue, setAnimatedValue] = useState(reduceMotion ? value : 0);

  useEffect(() => {
    if (reduceMotion) {
      setAnimatedValue(value);
      return;
    }

    const duration = 850;
    const start = performance.now();
    let frame = 0;

    const tick = (time: number) => {
      const progress = Math.min((time - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedValue(value * eased);

      if (progress < 1) {
        frame = window.requestAnimationFrame(tick);
      }
    };

    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [reduceMotion, value]);

  return <span>{formatter(Math.round(animatedValue))}</span>;
}

function LoadingGrid() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 8 }).map((_, index) => (
        <div key={index} className="glass-panel animate-shimmer rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="h-4 w-24 rounded-full bg-white/10" />
            <div className="h-7 w-7 rounded-lg bg-white/10" />
          </div>
          <div className="h-9 w-32 rounded-xl bg-white/10" />
          <div className="h-3 w-40 rounded-full bg-white/10" />
        </div>
      ))}
    </div>
  );
}

function KpiCard({ title, value, subtitle, tone, icon: Icon, loading, trend, formatter }: KpiCardProps) {
  const classes = toneClasses[tone];

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: 'easeOut' }}
      className={`glass-panel relative overflow-hidden rounded-2xl border ${classes.border} bg-white/[0.03] p-5 shadow-glass hover:shadow-glass-hover hover:-translate-y-0.5 transition-all duration-300 group`}
    >
      {/* Dynamic aero background glow on hover */}
      <div className={`pointer-events-none absolute inset-x-0 -top-12 h-28 bg-gradient-to-b ${classes.glow} to-transparent opacity-60 group-hover:opacity-100 transition-opacity duration-300`} />

      <div className="relative flex items-start justify-between gap-3">
        <div className="space-y-3.5 flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className={`inline-flex h-8 w-8 items-center justify-center rounded-xl ${classes.iconBg}`}>
              <Icon className="h-4 w-4" />
            </span>
            <span className="truncate text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
              {title}
            </span>
          </div>

          <div className="space-y-1">
            <div className="text-2xl font-bold tracking-tight text-white sm:text-3xl font-mono">
              {loading ? (
                <span className="inline-block h-8 w-24 animate-shimmer rounded-lg bg-white/10 align-middle" />
              ) : (
                <AnimatedValue value={value} formatter={formatter} />
              )}
            </div>
            <p className="truncate text-xs text-slate-400">{subtitle}</p>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
            <span className={`h-1.5 w-1.5 rounded-full ${classes.status} animate-pulse`} />
            Live
          </span>
          {trend ? (
            <span className={`text-[11px] font-medium ${classes.text}`}>
              {trend}
            </span>
          ) : null}
        </div>
      </div>
    </motion.article>
  );
}

export function DashboardPage() {
  const currentTime = useCurrentTime();
  const simulation = useSimulationSettingsStore((state) => state.simulation);
  const flights = useFlights();
  const passengers = usePassengers();
  const security = useSecurity();
  const baggage = useBaggage();
  const maintenance = useMaintenance();
  const retail = useRetail();
  const staff = useStaff();

  const isLoading =
    flights.isLoading ||
    passengers.isLoading ||
    security.isLoading ||
    baggage.isLoading ||
    maintenance.isLoading ||
    retail.isLoading ||
    staff.isLoading;

  const errorMessage =
    flights.error ?? passengers.error ?? security.error ?? baggage.error ?? maintenance.error ?? retail.error ?? staff.error;

  const metrics = useMemo(() => {
    // Track the day the simulation is actually on so freshly generated
    // flights show up in the "today" counters right away.
    const simDay = simulation.simTime.slice(0, 10);
    const flightsToday = flights.data.filter((flight) => flight.scheduledDepartureAt.startsWith(simDay)).length;

    const delayedFlights = flights.data.filter((flight) => {
      const delayMinutes = flight.delayMinutes ?? 0;
      return delayMinutes > 0 || flight.delayCategory.toLowerCase() !== 'on-time' || flight.status.toLowerCase().includes('delay');
    }).length;

    const cancelledFlights = flights.data.filter((flight) => flight.status.toLowerCase().includes('cancel')).length;
    const passengersTotal = passengers.data.length;
    const securityQueue = security.data.filter((item) => item.isEscalated).length;

    const occupiedGates = new Set(flights.data.map((flight) => flight.gate).filter(Boolean)).size;
    const gateOccupancy = occupiedGates;

    const maintenanceTasks = maintenance.data.filter((task) => task.isCritical || !task.closedAt || task.priority !== null).length;
    const retailRevenue = retail.data.reduce((sum, item) => sum + (item.netAmount ?? 0), 0);
    const baggageIssues = baggage.data.filter((item) => item.isDelayed || item.isOversize || item.status.toLowerCase() !== 'loaded').length;

    return {
      flightsToday,
      delayedFlights,
      cancelledFlights,
      passengersTotal,
      securityQueue,
      gateOccupancy,
      maintenanceTasks,
      retailRevenue,
      baggageIssues,
    };
  }, [baggage.data, flights.data, maintenance.data, passengers.data, retail.data, security.data, simulation.simTime]);

  const chartData = useMemo(
    () => [
      { name: 'Flights', value: metrics.flightsToday, tone: '#38BDF8' },
      { name: 'Passengers', value: metrics.passengersTotal, tone: '#10B981' },
      { name: 'Security', value: metrics.securityQueue, tone: '#F59E0B' },
      { name: 'Baggage', value: metrics.baggageIssues, tone: '#F43F5E' },
      { name: 'Maintenance', value: metrics.maintenanceTasks, tone: '#A855F7' },
      { name: 'Retail (k)', value: Math.round(metrics.retailRevenue / 1000), tone: '#60A5FA' },
    ],
    [metrics],
  );

  if (errorMessage) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Operations Command"
          description="Real-time telemetry and control dashboard for live airport operations."
          badge="Live Status"
          actions={<Badge tone="danger" dot>Data Link Offline</Badge>}
        />
        <Card className="flex items-center gap-4 border-rose-500/25 bg-rose-500/10 p-6">
          <CircleAlert className="h-6 w-6 text-rose-400 flex-shrink-0" />
          <div>
            <p className="font-semibold text-white">Telemetry Synchronization Failure</p>
            <p className="text-sm text-slate-300">{errorMessage}</p>
          </div>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Operations Command"
          description="Real-time telemetry and control dashboard for live airport operations."
          badge="Synchronizing"
          actions={<Badge tone="info" dot pulse>Fetching Streams</Badge>}
        />
        <LoadingGrid />
      </div>
    );
  }

  const isEmpty =
    flights.isEmpty &&
    passengers.isEmpty &&
    security.isEmpty &&
    baggage.isEmpty &&
    maintenance.isEmpty &&
    retail.isEmpty &&
    staff.isEmpty;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operations Command"
        description="Unified dispatch overview monitoring live flight schedules, passenger movement, and ground infrastructure."
        badge="Live Telemetry"
        actions={
          <>
            <Badge tone="success" dot pulse>Systems Online</Badge>
            <Badge tone="neutral">Synced {currentTime}</Badge>
            <Button type="button" variant="secondary" size="sm">
              <RefreshCcw className="h-3.5 w-3.5" />
              Sync
            </Button>
          </>
        }
      />

      {isEmpty ? (
        <Card className="border-amber-500/20 bg-amber-500/5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-400" />
            <div>
              <p className="font-semibold text-white">No local operations records found</p>
              <p className="mt-1 text-sm text-slate-300">The operations control shell is initialized, but no CSV data rows were returned.</p>
            </div>
          </div>
        </Card>
      ) : null}

      {/* KPI Cards Grid */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <KpiCard title="Flights Today" value={metrics.flightsToday} subtitle="Latest schedule flights" tone="blue" icon={PlaneTakeoff} loading={isLoading} trend="Nominal" />
        <KpiCard title="Delayed Flights" value={metrics.delayedFlights} subtitle="Flagged beyond schedule" tone="amber" icon={ArrowUpRight} loading={isLoading} trend="Monitor" />
        <KpiCard title="Cancelled Flights" value={metrics.cancelledFlights} subtitle="Grounded flights" tone="red" icon={XCircle} loading={isLoading} trend="Critical" />
        <KpiCard title="Passengers" value={metrics.passengersTotal} subtitle="Active passenger manifests" tone="green" icon={Users} loading={isLoading} trend="Stable" />
        <KpiCard title="Security Queue" value={metrics.securityQueue} subtitle="Escalated checkpoints" tone="amber" icon={ShieldCheck} loading={isLoading} trend="Watch" />
        <KpiCard title="Active Gates" value={metrics.gateOccupancy} subtitle="Assigned terminal gates" tone="blue" icon={Gauge} loading={isLoading} trend="Live" />
        <KpiCard title="Maintenance Tasks" value={metrics.maintenanceTasks} subtitle="Open & critical work orders" tone="slate" icon={Wrench} loading={isLoading} trend="Active" />
        <KpiCard title="Retail Revenue" value={metrics.retailRevenue} subtitle="Airport concourse sales" tone="green" icon={ShoppingBag} loading={isLoading} trend="Revenue" formatter={formatCurrency} />
        <KpiCard title="Baggage Alerts" value={metrics.baggageIssues} subtitle="Misrouted or delayed bags" tone="red" icon={Package} loading={isLoading} trend="Needs Review" />
      </section>

      {/* Charts & Real-time Signal Feeds */}
      <section className="grid gap-5 xl:grid-cols-[1.4fr_0.6fr]">
        {/* Module Load Overview Bar Chart */}
        <Card className="overflow-hidden p-0 rounded-2xl">
          <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4 sm:px-6">
            <div className="flex items-center gap-2.5">
              <Activity className="h-4 w-4 text-sky-400" />
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">Operational Pulse</p>
                <h3 className="text-base font-semibold text-white">System Activity Load</h3>
              </div>
            </div>
            <Badge tone="info" dot>Telemetry</Badge>
          </div>

          <div className="h-[310px] p-4 sm:p-6">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: '#94A3B8', fontSize: 11, fontWeight: 500 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <Tooltip
                  cursor={{ fill: 'rgba(56,189,248,0.06)' }}
                  contentStyle={{
                    background: 'rgba(11, 19, 36, 0.95)',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    borderRadius: '14px',
                    boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="value" radius={[8, 8, 2, 2]}>
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.tone} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Live Signal Telemetry Indicators */}
        <Card className="space-y-4 rounded-2xl">
          <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] pb-3">
            <div className="flex items-center gap-2.5">
              <Radio className="h-4 w-4 text-emerald-400 animate-pulse" />
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">Live Status</p>
                <h3 className="text-base font-semibold text-white">Signal Matrix</h3>
              </div>
            </div>
            <Badge tone="success" dot pulse>Operational</Badge>
          </div>

          <div className="space-y-2.5">
            {[
              { label: 'Flight Radar Stream', value: metrics.flightsToday, tone: 'blue' as const, note: 'Schedule & radar sync' },
              { label: 'Passenger Flow Index', value: metrics.passengersTotal, tone: 'green' as const, note: 'Check-in terminal flow' },
              { label: 'Security Watch Level', value: metrics.securityQueue, tone: 'amber' as const, note: 'Screening queue alert' },
              { label: 'Baggage Routing Alerts', value: metrics.baggageIssues, tone: 'red' as const, note: 'Belt & transit signals' },
            ].map((item) => {
              const classes = toneClasses[item.tone];

              return (
                <div
                  key={item.label}
                  className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 hover:bg-white/[0.04] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`h-2 w-2 rounded-full ${classes.status} animate-pulse flex-shrink-0`} />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-white">{item.label}</p>
                      <p className="truncate text-[11px] text-slate-400">{item.note}</p>
                    </div>
                  </div>
                  <span className="font-mono text-sm font-bold text-white ml-2">{item.value}</span>
                </div>
              );
            })}
          </div>
        </Card>
      </section>
    </div>
  );
}
