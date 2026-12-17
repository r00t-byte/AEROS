import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Banknote,
  Bookmark,
  Command,
  Gauge,
  Keyboard,
  PlaneTakeoff,
  Package,
  Star,
  StarOff,
  Bell,
  ShoppingBag,
  ShieldAlert,
  Store,
  TrendingUp,
  Users,
  Wrench,
  X,
  Radio,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { useBaggage, useFlights, useGate, useMaintenance, usePassengers, useRetail, useSecurity } from '@/hooks/useAirportData';
import type { FlightModel, GateModel, MaintenanceModel, PassengerModel, RetailModel, SecurityModel } from '@/types/airportModels';
import { cn } from '@/utils/cn';

type Tone = 'blue' | 'green' | 'amber' | 'red' | 'slate';
type SectionKey = 'overview' | 'bookmarks' | 'favorites' | 'revenue' | 'operations';

type BookmarkItem = {
  id: string;
  label: string;
  detail: string;
  section: SectionKey;
};

type ToastItem = {
  id: string;
  title: string;
  detail: string;
  tone: Tone;
  timestamp: number;
};

const toneStyles: Record<Tone, { chip: string; dot: string; border: string }> = {
  blue: { chip: 'border-sky-500/30 bg-sky-500/10 text-sky-300', dot: 'bg-sky-400', border: 'border-sky-500/20' },
  green: { chip: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300', dot: 'bg-emerald-400', border: 'border-emerald-500/20' },
  amber: { chip: 'border-amber-500/30 bg-amber-500/10 text-amber-300', dot: 'bg-amber-400', border: 'border-amber-500/20' },
  red: { chip: 'border-rose-500/30 bg-rose-500/10 text-rose-300', dot: 'bg-rose-400', border: 'border-rose-500/20' },
  slate: { chip: 'border-white/10 bg-white/[0.04] text-slate-300', dot: 'bg-slate-400', border: 'border-white/10' },
};

const dayOrder = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const chartColors = ['#38BDF8', '#10B981', '#F59E0B', '#F43F5E', '#A855F7', '#6366F1', '#94A3B8'];
const FLIGHT_FAVORITES_KEY = 'aeros-retail-favorite-flights-v1';
const BOOKMARKS_KEY = 'aeros-retail-bookmarks-v1';

const simulationKinds = [
  { kind: 'Flight Delay', tone: 'red' as const, icon: PlaneTakeoff },
  { kind: 'Gate Change', tone: 'amber' as const, icon: Gauge },
  { kind: 'Passenger Boarding', tone: 'blue' as const, icon: Users },
  { kind: 'Security Queue', tone: 'amber' as const, icon: ShieldAlert },
  { kind: 'Maintenance Complete', tone: 'green' as const, icon: Wrench },
  { kind: 'Retail Sale', tone: 'green' as const, icon: ShoppingBag },
  { kind: 'Baggage Loaded', tone: 'blue' as const, icon: Package },
] as const;

type SimulationKind = (typeof simulationKinds)[number]['kind'];

type SimulationEvent = {
  id: string;
  kind: SimulationKind;
  tone: Tone;
  timestamp: number;
  headline: string;
  detail: string;
  note: string;
};

const defaultBookmarks: BookmarkItem[] = [
  { id: 'bookmark-revenue', label: 'Revenue', detail: 'Jump to retail revenue charts', section: 'revenue' },
  { id: 'bookmark-bookmarks', label: 'Bookmarks', detail: 'Open saved views and anchors', section: 'bookmarks' },
  { id: 'bookmark-favorites', label: 'Favorite Flights', detail: 'Review saved flights', section: 'favorites' },
];

function readStoredList<T>(key: string, fallback: T[]) {
  if (typeof window === 'undefined') return fallback;
  try {
    const rawValue = window.localStorage.getItem(key);
    return rawValue ? (JSON.parse(rawValue) as T[]) : fallback;
  } catch {
    return fallback;
  }
}

function writeStoredList<T>(key: string, value: T[]) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

function createBookmarkId(label: string) {
  return label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);
}

function formatNumber(value: number) {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(value);
}

function formatCompact(value: number) {
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

function toDateKey(value: string) {
  return value ? value.slice(0, 10) : 'Unknown';
}

function formatDateKey(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(date);
}

function formatTimeStamp(value: number) {
  return new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(value);
}

function pickRandom<T>(items: readonly T[]) {
  return items[Math.floor(Math.random() * items.length)];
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

function MetricCard({ title, value, subtitle, tone, icon: Icon }: { title: string; value: number; subtitle: string; tone: Tone; icon: typeof ShoppingBag }) {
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
            {typeof value === 'number' ? formatCompact(animatedValue) : animatedValue}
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

function ChartCard({ title, subtitle, badge, children }: { title: string; subtitle: string; badge: string; children: React.ReactNode }) {
  return (
    <Card className="space-y-3 rounded-2xl p-4 sm:p-6">
      <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">{badge}</p>
          <h3 className="text-base font-bold text-white mt-0.5">{title}</h3>
          <p className="text-xs text-slate-300 mt-0.5">{subtitle}</p>
        </div>
        <Badge tone="info" dot>Analytics</Badge>
      </div>
      {children}
    </Card>
  );
}

function ChartShell({ data, xKey, yKey, color = '#38BDF8', formatY = formatNumber, height = 260 }: { data: Array<Record<string, string | number>>; xKey: string; yKey: string; color?: string; formatY?: (value: number) => string; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
        <defs>
          <linearGradient id={`chart-gradient-${xKey}-${yKey}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.4} />
            <stop offset="100%" stopColor={color} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
        <XAxis dataKey={xKey} tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={formatY} />
        <Tooltip
          contentStyle={{
            background: 'rgba(11, 19, 36, 0.95)',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: 14,
            boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
            color: '#F8FAFC',
            fontSize: '12px',
          }}
          labelStyle={{ color: '#F8FAFC', fontWeight: 600 }}
          formatter={(value: number) => [formatY(value), yKey]}
        />
        <Area type="monotone" dataKey={yKey} stroke={color} strokeWidth={2.5} fill={`url(#chart-gradient-${xKey}-${yKey})`} dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

type DateBucket = {
  date: string;
  [key: string]: string | number;
};

function groupByDate<T>(rows: T[], getDate: (row: T) => string, update: (bucket: DateBucket, row: T) => void) {
  const buckets = new Map<string, DateBucket>();

  rows.forEach((row) => {
    const date = toDateKey(getDate(row));
    const bucket = buckets.get(date) ?? { date };
    update(bucket, row);
    buckets.set(date, bucket);
  });

  return Array.from(buckets.values()).sort((left, right) => left.date.localeCompare(right.date));
}

function safeNumber(value: number | null | undefined) {
  return value ?? 0;
}

function dayIndex(day: string) {
  const index = dayOrder.findIndex((value) => value.toLowerCase() === day.toLowerCase().slice(0, 3));
  return index === -1 ? 99 : index;
}

export function RetailAnalyticsPage() {
  const retail = useRetail();
  const flights = useFlights();
  const passengers = usePassengers();
  const gate = useGate();
  const security = useSecurity();
  const maintenance = useMaintenance();
  const baggage = useBaggage();

  const [notificationFeed, setNotificationFeed] = useState<SimulationEvent[]>([]);
  const [timelineUpdates, setTimelineUpdates] = useState<SimulationEvent[]>([]);
  const [activeSimulation, setActiveSimulation] = useState<SimulationEvent | null>(null);

  const isLoading = retail.isLoading || flights.isLoading || passengers.isLoading || gate.isLoading || security.isLoading || maintenance.isLoading || baggage.isLoading;
  const errorMessage = retail.error ?? flights.error ?? passengers.error ?? gate.error ?? security.error ?? maintenance.error ?? baggage.error;

  const createSimulationEvent = useCallback(() => {
    const selectedKind: (typeof simulationKinds)[number] = pickRandom(simulationKinds);
    const fallbackKind = simulationKinds[0];
    const timestamp = Date.now();

    switch (selectedKind.kind) {
      case 'Flight Delay': {
        const flight = flights.data.length > 0 ? pickRandom(flights.data) : null;
        const delayMinutes = 5 + Math.floor(Math.random() * 31);
        return {
          id: `flight-delay-${timestamp}-${Math.random().toString(36).slice(2, 8)}`,
          kind: selectedKind.kind,
          tone: selectedKind.tone,
          timestamp,
          headline: 'Flight Schedule Delay',
          detail: flight ? `${flight.flightId} delayed +${delayMinutes}m at Gate ${flight.gate}.` : `Departure delay of ${delayMinutes}m flagged.`,
          note: flight ? `${flight.airlineName} · ${flight.origin} → ${flight.destination}` : 'Local feed',
        } satisfies SimulationEvent;
      }
      case 'Gate Change': {
        const flight = flights.data.length > 0 ? pickRandom(flights.data) : null;
        const gateEvent = gate.data.length > 0 ? pickRandom(gate.data) : null;
        return {
          id: `gate-change-${timestamp}-${Math.random().toString(36).slice(2, 8)}`,
          kind: selectedKind.kind,
          tone: selectedKind.tone,
          timestamp,
          headline: 'Gate Reassignment',
          detail: flight && gateEvent ? `${flight.flightId} moved to T${gateEvent.terminal}/Gate ${gateEvent.gate}.` : 'Gate reallocated dynamically.',
          note: gateEvent ? `${gateEvent.eventType}` : 'Concourse dispatch',
        } satisfies SimulationEvent;
      }
      case 'Passenger Boarding': {
        const passenger = passengers.data.length > 0 ? pickRandom(passengers.data) : null;
        const flight = flights.data.length > 0 ? pickRandom(flights.data) : null;
        return {
          id: `passenger-boarding-${timestamp}-${Math.random().toString(36).slice(2, 8)}`,
          kind: selectedKind.kind,
          tone: selectedKind.tone,
          timestamp,
          headline: 'Boarding Gate Call',
          detail: passenger && flight ? `${passenger.pnrCode} boarded ${flight.flightId} at Gate ${flight.gate}.` : 'Passenger boarding event logged.',
          note: passenger ? `${passenger.cabinClass} · Seat ${passenger.seat}` : 'Live boarding',
        } satisfies SimulationEvent;
      }
      case 'Security Queue': {
        const screening = security.data.length > 0 ? pickRandom(security.data) : null;
        return {
          id: `security-queue-${timestamp}-${Math.random().toString(36).slice(2, 8)}`,
          kind: selectedKind.kind,
          tone: selectedKind.tone,
          timestamp,
          headline: 'Checkpoint Screening Alert',
          detail: screening ? `${screening.name} flagged at Gate ${screening.gate} (Queue #${screening.queuePosition}).` : 'Screening escalation simulated.',
          note: screening ? `${screening.role}` : 'Security matrix',
        } satisfies SimulationEvent;
      }
      case 'Maintenance Complete': {
        const job = maintenance.data.length > 0 ? pickRandom(maintenance.data) : null;
        return {
          id: `maintenance-complete-${timestamp}-${Math.random().toString(36).slice(2, 8)}`,
          kind: selectedKind.kind,
          tone: selectedKind.tone,
          timestamp,
          headline: 'Work Order Resolved',
          detail: job ? `${job.workOrderId} cleared on ${job.aircraftRegistration} (${job.component}).` : 'Maintenance task closed.',
          note: job ? `Priority ${job.priority ?? 'N/A'}` : 'Hangar telemetry',
        } satisfies SimulationEvent;
      }
      case 'Retail Sale': {
        const sale = retail.data.length > 0 ? pickRandom(retail.data) : null;
        return {
          id: `retail-sale-${timestamp}-${Math.random().toString(36).slice(2, 8)}`,
          kind: selectedKind.kind,
          tone: selectedKind.tone,
          timestamp,
          headline: 'Concourse Retail Sale',
          detail: sale ? `${sale.storeName}: ${sale.quantity ?? 1}x ${sale.itemName} (${formatCurrency(sale.netAmount ?? 0)}).` : 'Retail transaction processed.',
          note: sale ? `${sale.paymentMethod}` : 'Terminal retail',
        } satisfies SimulationEvent;
      }
      case 'Baggage Loaded': {
        const bag = baggage.data.length > 0 ? pickRandom(baggage.data) : null;
        return {
          id: `baggage-loaded-${timestamp}-${Math.random().toString(36).slice(2, 8)}`,
          kind: selectedKind.kind,
          tone: selectedKind.tone,
          timestamp,
          headline: 'Luggage Belt Transit',
          detail: bag ? `${bag.bagTag} loaded onto ${bag.flightNumber} via ${bag.belt}.` : 'Luggage loaded onto flight.',
          note: bag ? `${bag.status}` : 'Baggage logistics',
        } satisfies SimulationEvent;
      }
      default:
        return {
          id: `simulation-${timestamp}`,
          kind: fallbackKind.kind,
          tone: fallbackKind.tone,
          timestamp,
          headline: fallbackKind.kind,
          detail: 'Airport simulation operational telemetry event.',
          note: 'Telemetry',
        } satisfies SimulationEvent;
    }
  }, [baggage.data, flights.data, gate.data, maintenance.data, passengers.data, retail.data, security.data]);

  useEffect(() => {
    const emitEvent = () => {
      const nextEvent = createSimulationEvent();
      setActiveSimulation(nextEvent);
      setNotificationFeed((current) => [nextEvent, ...current].slice(0, 5));
      setTimelineUpdates((current) => [nextEvent, ...current].slice(0, 6));
    };

    emitEvent();
    const timer = window.setInterval(emitEvent, 5000);
    return () => window.clearInterval(timer);
  }, [createSimulationEvent]);

  const metrics = useMemo(() => {
    const revenue = retail.data.reduce((sum, item) => sum + safeNumber(item.netAmount), 0);
    const transactions = retail.data.length;
    const averageOrder = transactions > 0 ? revenue / transactions : 0;

    const storeTotals = new Map<string, { revenue: number; transactions: number }>();
    retail.data.forEach((item) => {
      const current = storeTotals.get(item.storeName) ?? { revenue: 0, transactions: 0 };
      current.revenue += safeNumber(item.netAmount);
      current.transactions += 1;
      storeTotals.set(item.storeName, current);
    });

    const topStore = Array.from(storeTotals.entries())
      .map(([storeName, totals]) => ({ storeName, ...totals }))
      .sort((left, right) => right.revenue - left.revenue)[0];

    const taxFreeCount = retail.data.filter((item) => item.isTaxFree).length;
    const paymentMethods = new Map<string, number>();
    retail.data.forEach((item) => {
      paymentMethods.set(item.paymentMethod, (paymentMethods.get(item.paymentMethod) ?? 0) + 1);
    });

    const onTimeFlights = flights.data.filter((flight) => safeNumber(flight.delayMinutes) <= 0 && flight.status.toLowerCase().includes('on')).length;
    const delayedFlights = flights.data.filter((flight) => safeNumber(flight.delayMinutes) > 0).length;
    const passengerCount = passengers.data.length;
    const specialAssistance = passengers.data.filter((item) => item.isSpecialAssistance).length;
    const gateEvents = gate.data.length;
    const criticalGateEvents = gate.data.filter((item) => item.isCritical).length;
    const securityEscalations = security.data.filter((item) => item.isEscalated).length;
    const criticalMaintenance = maintenance.data.filter((item) => item.isCritical || (!item.closedAt && item.priority !== null)).length;

    return {
      revenue,
      transactions,
      averageOrder,
      topStore,
      taxFreeCount,
      paymentMethods,
      onTimeFlights,
      delayedFlights,
      passengerCount,
      specialAssistance,
      gateEvents,
      criticalGateEvents,
      securityEscalations,
      criticalMaintenance,
    };
  }, [flights.data, gate.data, maintenance.data, passengers.data, retail.data, security.data]);

  const retailRevenueSeries = useMemo(
    () =>
      groupByDate(retail.data, (item) => item.purchasedAt, (bucket, item) => {
        bucket.revenue = Number(bucket.revenue ?? 0) + safeNumber(item.netAmount);
        bucket.transactions = Number(bucket.transactions ?? 0) + 1;
      }),
    [retail.data],
  );

  const paymentMix = useMemo(
    () =>
      Array.from(metrics.paymentMethods.entries())
        .map(([name, value]) => ({ name, value }))
        .sort((left, right) => right.value - left.value),
    [metrics.paymentMethods],
  );

  const topStores = useMemo(() => {
    const storeTotals = new Map<string, { revenue: number; transactions: number }>();
    retail.data.forEach((item) => {
      const current = storeTotals.get(item.storeName) ?? { revenue: 0, transactions: 0 };
      current.revenue += safeNumber(item.netAmount);
      current.transactions += 1;
      storeTotals.set(item.storeName, current);
    });

    return Array.from(storeTotals.entries())
      .map(([storeName, totals]) => ({ storeName, ...totals }))
      .sort((left, right) => right.revenue - left.revenue)
      .slice(0, 5);
  }, [retail.data]);

  const flightTrend = useMemo(
    () =>
      groupByDate(flights.data, (item) => item.scheduledDepartureAt, (bucket, item) => {
        bucket.delays = Number(bucket.delays ?? 0) + safeNumber(item.delayMinutes);
        bucket.flights = Number(bucket.flights ?? 0) + 1;
        bucket.delayed = Number(bucket.delayed ?? 0) + (safeNumber(item.delayMinutes) > 0 ? 1 : 0);
      }),
    [flights.data],
  );

  const passengerTraffic = useMemo(
    () =>
      groupByDate(passengers.data, (item) => item.checkInAt, (bucket) => {
        bucket.passengers = Number(bucket.passengers ?? 0) + 1;
      }),
    [passengers.data],
  );

  const gateUtilization = useMemo(() => {
    const terminalTotals = new Map<string, { events: number; critical: number }>();
    gate.data.forEach((item) => {
      const current = terminalTotals.get(item.terminal) ?? { events: 0, critical: 0 };
      current.events += 1;
      current.critical += item.isCritical ? 1 : 0;
      terminalTotals.set(item.terminal, current);
    });

    return Array.from(terminalTotals.entries())
      .map(([name, totals]) => ({ name: `Terminal ${name}`, ...totals }))
      .sort((left, right) => right.events - left.events);
  }, [gate.data]);

  const securityTrend = useMemo(
    () =>
      groupByDate(security.data, (item) => item.screeningDate, (bucket, item) => {
        bucket.screenings = Number(bucket.screenings ?? 0) + 1;
        bucket.escalations = Number(bucket.escalations ?? 0) + (item.isEscalated ? 1 : 0);
      }),
    [security.data],
  );

  const maintenanceTrend = useMemo(
    () =>
      groupByDate(maintenance.data, (item) => item.openedAt, (bucket, item) => {
        bucket.jobs = Number(bucket.jobs ?? 0) + 1;
        bucket.critical = Number(bucket.critical ?? 0) + (item.isCritical ? 1 : 0);
        bucket.completed = Number(bucket.completed ?? 0) + (item.closedAt ? 1 : 0);
      }),
    [maintenance.data],
  );

  if (errorMessage) {
    return (
      <div className="space-y-6">
        <PageHeader title="Retail & Telemetry Analytics" description="Concourse commercial intelligence and cross-system operational charts." badge="Analytics" />
        <Card className="flex items-center gap-4 border-rose-500/25 bg-rose-500/10 p-6">
          <ShieldAlert className="h-6 w-6 text-rose-400 flex-shrink-0" />
          <div>
            <p className="font-semibold text-white">Analytics Engine Offline</p>
            <p className="text-sm text-slate-300">{errorMessage}</p>
          </div>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Retail & Telemetry Analytics" description="Concourse commercial intelligence and cross-system operational charts." badge="Calculating Metrics" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="glass-panel h-40 animate-shimmer rounded-2xl bg-white/5" />
          ))}
        </div>
      </div>
    );
  }

  const activeSimulationTone = activeSimulation?.tone ?? 'slate';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Retail & Telemetry Analytics"
        description="Concourse commercial performance, revenue trends, store leaderboards, and simulated airport event streams."
        badge="Analytics Command"
        actions={
          <>
            <Badge tone="success" dot pulse>Live Engine</Badge>
            <Badge tone="info">Recharts Graphs</Badge>
          </>
        }
      />

      {/* Real-time Event Simulation Banner */}
      <section className="grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
        <Card className="space-y-4 rounded-2xl p-4 sm:p-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-white/[0.08] pb-3">
            <div>
              <div className="flex items-center gap-2">
                <Radio className="h-4 w-4 text-emerald-400 animate-pulse" />
                <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">Live Simulation Feed</p>
              </div>
              <h3 className="text-base font-bold text-white mt-0.5">Automated Concourse Events</h3>
            </div>
            <Badge tone={statusBadgeTone(activeSimulationTone)} dot pulse>{activeSimulation ? activeSimulation.kind : 'Syncing'}</Badge>
          </div>

          <div className="flex flex-wrap gap-2">
            {simulationKinds.map((item) => {
              const isActive = activeSimulation?.kind === item.kind;
              const Icon = item.icon;

              return (
                <span
                  key={item.kind}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all duration-300',
                    isActive ? toneStyles[item.tone].chip : 'border-white/[0.08] bg-white/[0.02] text-slate-400',
                  )}
                >
                  <Icon className="h-3 w-3" />
                  {item.kind}
                </span>
              );
            })}
          </div>

          {activeSimulation ? (
            <div className={cn('rounded-xl border p-4 bg-white/[0.02] shadow-glass', toneStyles[activeSimulationTone].border)}>
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.06]">
                <p className="text-sm font-bold text-white flex items-center gap-2">
                  <span className={cn('h-2 w-2 rounded-full animate-pulse', toneStyles[activeSimulationTone].dot)} />
                  {activeSimulation.headline}
                </p>
                <span className="font-mono text-[10px] text-slate-400">{formatTimeStamp(activeSimulation.timestamp)}</span>
              </div>
              <p className="text-xs text-slate-200 mt-2 font-medium">{activeSimulation.detail}</p>
              <p className="text-[10px] uppercase tracking-wider text-slate-400 mt-1 font-mono">{activeSimulation.note}</p>
            </div>
          ) : null}
        </Card>

        {/* Live Notification Stack */}
        <Card className="space-y-4 rounded-2xl p-4 sm:p-6">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">Live Stack</p>
              <h3 className="text-base font-bold text-white">Recent Event Broadcasts</h3>
            </div>
            <Badge tone="info">Live Feed</Badge>
          </div>

          <div className="space-y-2 max-h-[300px] overflow-y-auto scrollbar-thin">
            {notificationFeed.map((item) => (
              <div key={item.id} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-white truncate">{item.headline}</p>
                  <Badge tone={statusBadgeTone(item.tone)}>{item.kind}</Badge>
                </div>
                <p className="text-[11px] text-slate-300 mt-0.5 truncate">{item.detail}</p>
              </div>
            ))}
          </div>
        </Card>
      </section>

      {/* KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Retail Revenue" value={metrics.revenue} subtitle="Gross concourse receipts" tone="green" icon={Banknote} />
        <MetricCard title="Transactions" value={metrics.transactions} subtitle="Register transactions logged" tone="blue" icon={ShoppingBag} />
        <MetricCard title="Top Stores" value={topStores.length} subtitle={metrics.topStore ? `${metrics.topStore.storeName} leading` : 'Calculating'} tone="amber" icon={Store} />
        <MetricCard title="Average Basket" value={Math.round(metrics.averageOrder)} subtitle="Mean basket value per ticket" tone="slate" icon={TrendingUp} />
      </section>

      {/* Charts Section: Revenue & Payment Split */}
      <section className="grid gap-5 xl:grid-cols-[1.3fr_0.7fr]">
        <ChartCard title="Daily Retail Revenue Trend" subtitle="Net daily retail sales across all airport terminals." badge="Revenue Streams">
          <ChartShell data={retailRevenueSeries} xKey="date" yKey="revenue" color="#10B981" formatY={formatCurrency} />
        </ChartCard>

        <ChartCard title="Payment Method Distribution" subtitle="Concourse checkout payment types." badge="Transactions">
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Tooltip
                  contentStyle={{
                    background: 'rgba(11, 19, 36, 0.95)',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: 14,
                    boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                  formatter={(value: number) => [formatNumber(value), 'Transactions']}
                />
                <Pie data={paymentMix} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3}>
                  {paymentMix.map((entry, index) => (
                    <Cell key={entry.name} fill={chartColors[index % chartColors.length]} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-2 pt-2 border-t border-white/[0.06]">
            {paymentMix.map((item, index) => (
              <span key={item.name} className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.02] px-2.5 py-0.5 text-[11px] text-slate-300">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: chartColors[index % chartColors.length] }} />
                {item.name}: {formatNumber(item.value)}
              </span>
            ))}
          </div>
        </ChartCard>
      </section>

      {/* Top Stores Leaderboard & Flight Performance */}
      <section className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <ChartCard title="Top Store Revenue Leaderboard" subtitle="Highest generating retailers by net volume." badge="Leaderboard">
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topStores} layout="vertical" margin={{ top: 10, right: 20, left: 20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" horizontal={false} />
                <XAxis type="number" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={formatCurrency} />
                <YAxis type="category" dataKey="storeName" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} width={100} />
                <Tooltip
                  contentStyle={{
                    background: 'rgba(11, 19, 36, 0.95)',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: 14,
                    boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                  formatter={(value: number, name) => [name === 'transactions' ? formatNumber(value) : formatCurrency(value), name === 'transactions' ? 'Transactions' : 'Revenue']}
                />
                <Bar dataKey="revenue" radius={[0, 8, 8, 0]}>
                  {topStores.map((entry, index) => (
                    <Cell key={entry.storeName} fill={chartColors[index % chartColors.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        {/* Flight Performance & Delay Metrics */}
        <ChartCard title="Flight Delay Progression" subtitle="Delay minutes and affected aircraft count." badge="Flight Operations">
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={flightTrend} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={formatDateKey} />
                <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: 'rgba(11, 19, 36, 0.95)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 14, color: '#F8FAFC' }} />
                <Line type="monotone" dataKey="delays" stroke="#F59E0B" strokeWidth={2.5} dot={false} name="Delay Minutes" />
                <Line type="monotone" dataKey="delayed" stroke="#F43F5E" strokeWidth={2.5} dot={false} name="Delayed Flights" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </section>

      {/* Terminal Gate & Security Screenings */}
      <section className="grid gap-5 xl:grid-cols-2">
        <ChartCard title="Gate Activity By Concourse" subtitle="Total aircraft dispatches and critical alerts." badge="Concourses">
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={gateUtilization} margin={{ top: 10, right: 8, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: 'rgba(11, 19, 36, 0.95)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 14, color: '#F8FAFC' }} />
                <Bar dataKey="events" fill="#38BDF8" radius={[8, 8, 0, 0]} name="Operations" />
                <Bar dataKey="critical" fill="#F43F5E" radius={[8, 8, 0, 0]} name="Critical Flags" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Maintenance Ticket Velocity" subtitle="Opened vs completed repair orders over time." badge="Hangar">
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={maintenanceTrend} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={formatDateKey} />
                <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: 'rgba(11, 19, 36, 0.95)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 14, color: '#F8FAFC' }} />
                <Line type="monotone" dataKey="jobs" stroke="#94A3B8" strokeWidth={2.5} dot={false} name="Total Jobs" />
                <Line type="monotone" dataKey="completed" stroke="#10B981" strokeWidth={2.5} dot={false} name="Resolved" />
                <Line type="monotone" dataKey="critical" stroke="#F43F5E" strokeWidth={2.5} dot={false} name="Critical" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </section>
    </div>
  );
}
