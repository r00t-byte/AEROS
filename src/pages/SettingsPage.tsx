import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Bell,
  CheckCheck,
  CheckCircle2,
  Clock,
  Database,
  Gauge,
  Pause,
  Play,
  RefreshCcw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sliders,
  Volume2,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { useSimulationSettingsStore } from '@/store/useSimulationSettingsStore';
import { useToastStore } from '@/store/useToastStore';
import {
  acknowledgeAllBackendEvents,
  acknowledgeBackendEvent,
  fetchSimulationStatus,
  resetBackendSimulation,
  setBackendSimulationSpeed,
  toggleBackendSimulation,
} from '@/services/simulationApi';
import { cn } from '@/utils/cn';

function SettingToggle({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description?: string;
  value: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
      <div>
        <p className="text-sm font-medium text-white">{label}</p>
        {description ? <p className="text-xs text-slate-400 mt-0.5">{description}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        onClick={() => onChange(!value)}
        className={cn(
          'relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-sky-400/50',
          value
            ? 'border-sky-400/50 bg-sky-500/80 shadow-neon-blue'
            : 'border-white/15 bg-white/10',
        )}
      >
        <span
          className={cn(
            'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200',
            value ? 'translate-x-5' : 'translate-x-0',
          )}
        />
      </button>
    </div>
  );
}

const SPEED_OPTIONS = [
  { value: 1, label: '1x (Live)' },
  { value: 10, label: '10x (Fast)' },
  { value: 30, label: '30x (Rapid)' },
  { value: 60, label: '60x (Very Fast)' },
  { value: 120, label: '120x (Maximum)' },
];

const REFRESH_INTERVAL_OPTIONS = [
  { value: 2, label: 'Every 2 seconds' },
  { value: 5, label: 'Every 5 seconds' },
  { value: 10, label: 'Every 10 seconds' },
  { value: 30, label: 'Every 30 seconds' },
];

export function SettingsPage() {
  const queryClient = useQueryClient();
  const { pushToast } = useToastStore.getState();

  const autoRefresh = useSimulationSettingsStore((s) => s.autoRefresh);
  const autoRefreshIntervalSec = useSimulationSettingsStore((s) => s.autoRefreshIntervalSec);
  const notifSound = useSimulationSettingsStore((s) => s.notifSound);
  const backendConnected = useSimulationSettingsStore((s) => s.backendConnected);
  const dataSource = useSimulationSettingsStore((s) => s.dataSource);
  const simulation = useSimulationSettingsStore((s) => s.simulation);
  const events = useSimulationSettingsStore((s) => s.events);

  const setAutoRefresh = useSimulationSettingsStore((s) => s.setAutoRefresh);
  const setAutoRefreshIntervalSec = useSimulationSettingsStore((s) => s.setAutoRefreshIntervalSec);
  const setNotifSound = useSimulationSettingsStore((s) => s.setNotifSound);
  const setPreferredSpeed = useSimulationSettingsStore((s) => s.setPreferredSpeed);
  const setSimulationState = useSimulationSettingsStore((s) => s.setSimulationState);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    if (!backendConnected) return;
    fetchSimulationStatus()
      .then((res) => setSimulationState(res.simulation, res.events))
      .catch(() => {});
  }, [backendConnected, setSimulationState]);

  const handleToggleSimulation = async () => {
    if (!backendConnected) {
      pushToast({
        title: 'Backend offline',
        description: 'Start the Node.js backend to toggle PostgreSQL simulation.',
        tone: 'warning',
      });
      return;
    }
    setBusyAction('toggle');
    try {
      const res = await toggleBackendSimulation();
      setSimulationState(res.simulation);
      pushToast({
        title: res.simulation.running ? 'Simulation resumed' : 'Simulation paused',
        description: `Running at ${res.simulation.speed}x speed.`,
        tone: res.simulation.running ? 'success' : 'info',
      });
    } catch (err) {
      pushToast({
        title: 'Failed to update simulation',
        description: err instanceof Error ? err.message : 'Request failed',
        tone: 'error',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSpeedChange = async (nextSpeed: number) => {
    setPreferredSpeed(nextSpeed);
    if (!backendConnected) return;
    setBusyAction('speed');
    try {
      const res = await setBackendSimulationSpeed(nextSpeed);
      setSimulationState(res.simulation);
      pushToast({
        title: 'Simulation speed updated',
        description: `Simulation speed set to ${res.simulation.speed}x.`,
        tone: 'info',
      });
    } catch (err) {
      pushToast({
        title: 'Speed update failed',
        description: err instanceof Error ? err.message : 'Request failed',
        tone: 'error',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleResetSimulation = async () => {
    if (!backendConnected) {
      await queryClient.invalidateQueries({ queryKey: ['airport-data'] });
      return;
    }
    setBusyAction('reset');
    try {
      const res = await resetBackendSimulation();
      setPreferredSpeed(res.simulation.speed);
      setSimulationState(res.simulation, []);
      await queryClient.invalidateQueries({ queryKey: ['airport-data'] });
      pushToast({
        title: 'Simulation reset',
        description: 'Regenerated the airport day from the dummy baseline at 1x speed.',
        tone: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Reset failed',
        description: err instanceof Error ? err.message : 'Request failed',
        tone: 'error',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleManualRefresh = async () => {
    setBusyAction('refresh');
    try {
      await queryClient.invalidateQueries({ queryKey: ['airport-data'] });
      if (backendConnected) {
        const res = await fetchSimulationStatus();
        setSimulationState(res.simulation, res.events);
      }
      pushToast({
        title: 'Data synchronized',
        description: backendConnected ? 'Reloaded latest state from PostgreSQL.' : 'Reloaded local CSV data.',
        tone: 'success',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleAckEvent = async (id: string) => {
    setSimulationState(
      simulation,
      events.map((e) => (e.id === id ? { ...e, acknowledged: true } : e)),
    );
    if (backendConnected) {
      await acknowledgeBackendEvent(id).catch(() => {});
    }
  };

  const handleAckAll = async () => {
    setSimulationState(
      simulation,
      events.map((e) => ({ ...e, acknowledged: true })),
    );
    if (backendConnected) {
      await acknowledgeAllBackendEvents().catch(() => {});
    }
  };

  const handleSave = () => {
    setSavedBanner(true);
    pushToast({
      title: 'Settings saved',
      description: 'Simulation and auto-refresh preferences saved.',
      tone: 'success',
    });
    setTimeout(() => setSavedBanner(false), 2000);
  };

  const unreadEvents = events.filter((e) => !e.acknowledged);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Simulation & System Settings"
        description="Configure the Node.js + PostgreSQL simulation engine speed, auto-refresh sync, and inspect CSV migration validation."
        badge="Engine Control"
        actions={
          <>
            <Badge tone={backendConnected ? 'success' : 'warning'} dot pulse={backendConnected}>
              {dataSource === 'postgresql' ? 'PostgreSQL Connected' : 'CSV Fallback'}
            </Badge>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleResetSimulation}
              disabled={busyAction !== null}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset DB & Sim
            </Button>
            <Button type="button" variant="primary" size="sm" onClick={handleSave}>
              <Save className="h-3.5 w-3.5" />
              {savedBanner ? 'Saved!' : 'Save'}
            </Button>
          </>
        }
      />

      {/* Live Telemetry Overview */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">Sim Clock</span>
            <Clock className="h-4 w-4 text-sky-400" />
          </div>
          <p className="font-mono text-lg font-bold text-white truncate">
            {new Date(simulation.simTime).toLocaleString('en-IN', {
              day: '2-digit',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
              hour12: false,
            })}
          </p>
          <p className="text-xs text-slate-400 font-mono">Tick #{simulation.tickCount}</p>
        </Card>

        <Card className="p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">Engine Speed</span>
            <Gauge className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="font-mono text-2xl font-bold text-emerald-400">{simulation.speed}x</p>
          <p className="text-xs text-slate-400">{simulation.speed === 1 ? 'Live operations pace (1x)' : 'Accelerated simulation'}</p>
        </Card>

        <Card className="p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">Engine State</span>
            <Activity className="h-4 w-4 text-amber-400" />
          </div>
          <div className="flex items-center gap-2">
            <Badge tone={simulation.running ? 'success' : 'warning'} dot pulse={simulation.running}>
              {simulation.running ? 'Running' : 'Paused'}
            </Badge>
          </div>
          <p className="text-xs text-slate-400">Mutating PostgreSQL live</p>
        </Card>

        <Card className="p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">Auto-Refresh</span>
            <Database className="h-4 w-4 text-sky-400" />
          </div>
          <p className="font-mono text-xl font-bold text-white">
            {autoRefresh ? `${autoRefreshIntervalSec}s` : 'Manual'}
          </p>
          <p className="text-xs text-slate-400">
            Source: {dataSource === 'postgresql' ? 'PostgreSQL API' : 'Local CSV'}
          </p>
        </Card>
      </section>

      {/* Main Controls Grid */}
      <section className="grid gap-5 xl:grid-cols-2">
        {/* Simulation Engine Controls */}
        <Card className="space-y-4 rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <div className="flex items-center gap-2.5">
              <Sliders className="h-4 w-4 text-sky-400" />
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">Backend Engine</p>
                <h2 className="text-base font-bold text-white">Simulation Controls</h2>
              </div>
            </div>
            <Button
              type="button"
              variant={simulation.running ? 'secondary' : 'primary'}
              size="sm"
              onClick={handleToggleSimulation}
              disabled={busyAction === 'toggle'}
            >
              {simulation.running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {simulation.running ? 'Pause' : 'Resume'}
            </Button>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
            <div>
              <p className="text-sm font-medium text-white">Simulation Speed</p>
              <p className="text-xs text-slate-400">Runs live by default; new rows stream in continuously</p>
            </div>
            <select
              value={simulation.speed}
              onChange={(e) => handleSpeedChange(Number(e.target.value))}
              className="rounded-xl border border-white/[0.1] bg-slate-900 px-3 py-2 text-xs font-mono text-white focus:border-sky-400 focus:outline-none cursor-pointer"
            >
              {SPEED_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-slate-900">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <SettingToggle
            label="Simulation Running"
            description="Continuously advance flight schedules, security queues, baggage, and maintenance in PostgreSQL"
            value={simulation.running}
            onChange={() => void handleToggleSimulation()}
          />

          <SettingToggle
            label="Notification Sound"
            description="Play alert tones on new critical simulation events"
            value={notifSound}
            onChange={setNotifSound}
          />
        </Card>

        {/* Auto-Refresh & Sync Controls */}
        <Card className="space-y-4 rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <div className="flex items-center gap-2.5">
              <RefreshCcw className="h-4 w-4 text-emerald-400" />
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">Frontend Sync</p>
                <h2 className="text-base font-bold text-white">Auto-Refresh Data</h2>
              </div>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleManualRefresh}
              disabled={busyAction === 'refresh'}
            >
              <RefreshCcw className="h-3.5 w-3.5" />
              Refresh Now
            </Button>
          </div>

          <SettingToggle
            label="Fallback Auto Refresh"
            description="Live updates stream over SSE; this controls periodic full resyncs when the backend is offline"
            value={autoRefresh}
            onChange={setAutoRefresh}
          />

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
            <div>
              <p className="text-sm font-medium text-white">Refresh Interval</p>
              <p className="text-xs text-slate-400">Fallback resync cadence — SSE patches are always live</p>
            </div>
            <select
              value={autoRefreshIntervalSec}
              disabled={!autoRefresh}
              onChange={(e) => setAutoRefreshIntervalSec(Number(e.target.value))}
              className="rounded-xl border border-white/[0.1] bg-slate-900 px-3 py-2 text-xs font-mono text-white focus:border-sky-400 focus:outline-none disabled:opacity-40 cursor-pointer"
            >
              {REFRESH_INTERVAL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-slate-900">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Volume2 className="h-4 w-4 text-slate-400" />
              <div>
                <p className="text-xs font-semibold text-white">Active Backend Endpoint</p>
                <p className="text-[11px] font-mono text-slate-400">/api/airport-data · Port 4000</p>
              </div>
            </div>
            <Badge tone={backendConnected ? 'success' : 'warning'}>
              {backendConnected ? 'Online' : 'Offline'}
            </Badge>
          </div>
        </Card>
      </section>

      {/* Live Backend Simulation Event Feed */}
      <Card className="space-y-4 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
          <div className="flex items-center gap-2.5">
            <Bell className="h-4 w-4 text-amber-400" />
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">PostgreSQL Event Log</p>
              <h2 className="text-base font-bold text-white">Live Simulation Events ({unreadEvents.length} unread)</h2>
            </div>
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={handleAckAll} disabled={unreadEvents.length === 0}>
            <CheckCheck className="h-3.5 w-3.5" />
            Mark All Read
          </Button>
        </div>

        <div className="space-y-2 max-h-72 overflow-y-auto scrollbar-thin">
          {events.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400 font-mono">
              {backendConnected
                ? 'Simulation running live — events will appear here as flights and queues update.'
                : 'Start the Node.js backend to view live PostgreSQL simulation events.'}
            </p>
          ) : (
            events.slice(0, 20).map((evt) => (
              <div
                key={evt.id}
                className={cn(
                  'flex items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs transition-opacity',
                  evt.acknowledged ? 'opacity-50 border-white/[0.04] bg-white/[0.01]' : 'border-white/[0.08] bg-white/[0.03]',
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Badge tone={evt.severity === 'critical' ? 'danger' : evt.severity === 'warning' ? 'warning' : 'info'}>
                      {evt.type}
                    </Badge>
                    <span className="font-semibold text-white truncate">{evt.title}</span>
                  </div>
                  <p className="mt-1 text-slate-300 truncate">{evt.description}</p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="font-mono text-[10px] text-slate-400">
                    {new Date(evt.timestamp).toLocaleTimeString('en-IN', { hour12: false })}
                  </span>
                  {!evt.acknowledged ? (
                    <button
                      type="button"
                      onClick={() => void handleAckEvent(evt.id)}
                      className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-emerald-400 cursor-pointer"
                      title="Acknowledge"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      <Card className="space-y-3 rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">Data Source</p>
              <h2 className="text-base font-bold text-white">Simulation Dataset</h2>
            </div>
          </div>
          <Badge tone={dataSource === 'postgresql' ? 'success' : 'warning'}>
            {dataSource === 'postgresql' ? 'Generated Live Dataset' : 'CSV Fallback'}
          </Badge>
        </div>
        <p className="text-xs text-slate-400">
          {dataSource === 'postgresql'
            ? 'Running on a generated, realistic airport day. New flights, passengers, screenings and sales are produced live at the selected speed.'
            : 'Backend unreachable. Showing static CSV data as a read-only fallback — the simulation starts automatically once the backend is back.'}
        </p>
      </Card>
    </div>
  );
}
