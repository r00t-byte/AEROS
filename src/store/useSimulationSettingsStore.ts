import { create } from 'zustand';
import { playNotificationSound } from '@/utils/notificationSound';

const STORAGE_KEYS = {
  autoRefresh: 'aeros_setting_autoRefresh',
  autoRefreshInterval: 'aeros_setting_autoRefreshIntervalSec',
  notifSound: 'aeros_setting_notifSound',
  preferredSpeed: 'aeros_setting_simSpeed',
  events: 'aeros_ops_events',
} as const;

export const SIMULATION_SPEEDS = [1, 10, 30, 60, 120] as const;

function readBool(key: string, fallback: boolean): boolean {
  if (typeof window === 'undefined') return fallback;
  const val = window.localStorage.getItem(key);
  if (val === null) return fallback;
  return val === 'true';
}

function readNum(key: string, fallback: number): number {
  if (typeof window === 'undefined') return fallback;
  const val = Number(window.localStorage.getItem(key));
  return Number.isFinite(val) && val > 0 ? val : fallback;
}

function readEvents(): BackendDomainEvent[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.events);
    return raw ? (JSON.parse(raw) as BackendDomainEvent[]) : [];
  } catch {
    return [];
  }
}

function persistEvents(events: BackendDomainEvent[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.events, JSON.stringify(events.slice(0, 50)));
  } catch {
    // ignore storage quota errors
  }
}

export interface BackendSimulationStatus {
  simTime: string;
  startTime: string;
  endTime: string;
  speed: number;
  running: boolean;
  tickCount: number;
}

export interface BackendDomainEvent {
  id: string;
  type: string;
  timestamp: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  description: string;
  entityId: string;
  acknowledged: boolean;
}

let lastSoundAt = 0;

type SimulationSettingsStore = {
  autoRefresh: boolean;
  autoRefreshIntervalSec: number;
  notifSound: boolean;
  preferredSpeed: number;
  backendConnected: boolean;
  dataSource: 'postgresql' | 'csv-fallback';
  simulation: BackendSimulationStatus;
  events: BackendDomainEvent[];

  setAutoRefresh: (enabled: boolean) => void;
  setAutoRefreshIntervalSec: (seconds: number) => void;
  setNotifSound: (enabled: boolean) => void;
  setPreferredSpeed: (speed: number) => void;
  setSimRunning: (running: boolean) => void;
  setBackendStatus: (connected: boolean, source: 'postgresql' | 'csv-fallback') => void;
  setSimulationState: (simulation: BackendSimulationStatus, events?: BackendDomainEvent[]) => void;
  pushEvents: (newEvents: BackendDomainEvent[]) => void;
  acknowledgeEvent: (id: string) => void;
  acknowledgeAllEvents: () => void;
  clearEvents: () => void;
};

const defaultStart = '2024-12-30T00:00:00.000Z';
const defaultSim = '2024-12-30T06:00:00.000Z';
const defaultEnd = '2024-12-30T23:59:00.000Z';

export const useSimulationSettingsStore = create<SimulationSettingsStore>((set, get) => ({
  autoRefresh: readBool(STORAGE_KEYS.autoRefresh, true),
  autoRefreshIntervalSec: readNum(STORAGE_KEYS.autoRefreshInterval, 5),
  notifSound: readBool(STORAGE_KEYS.notifSound, true),
  preferredSpeed: readNum(STORAGE_KEYS.preferredSpeed, 1),
  backendConnected: false,
  dataSource: 'csv-fallback',
  simulation: {
    simTime: defaultSim,
    startTime: defaultStart,
    endTime: defaultEnd,
    speed: readNum(STORAGE_KEYS.preferredSpeed, 1),
    running: true,
    tickCount: 0,
  },
  events: readEvents(),

  setAutoRefresh: (autoRefresh) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEYS.autoRefresh, String(autoRefresh));
    }
    set({ autoRefresh });
  },

  setAutoRefreshIntervalSec: (autoRefreshIntervalSec) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEYS.autoRefreshInterval, String(autoRefreshIntervalSec));
    }
    set({ autoRefreshIntervalSec });
  },

  setNotifSound: (notifSound) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEYS.notifSound, String(notifSound));
    }
    set({ notifSound });
  },

  setPreferredSpeed: (preferredSpeed) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEYS.preferredSpeed, String(preferredSpeed));
    }
    set((state) => ({
      preferredSpeed,
      simulation: { ...state.simulation, speed: preferredSpeed },
    }));
  },

  setSimRunning: (running) =>
    set((state) => ({
      simulation: { ...state.simulation, running },
    })),

  setBackendStatus: (backendConnected, dataSource) => set({ backendConnected, dataSource }),

  setSimulationState: (simulation, events) =>
    set((state) => {
      if (events !== undefined) {
        persistEvents(events);
      }
      return {
        simulation,
        events: events ?? state.events,
      };
    }),

  pushEvents: (newEvents) => {
    if (!newEvents || newEvents.length === 0) return;
    const state = get();
    const existingIds = new Set(state.events.map((e) => e.id));
    const uniqueNew = newEvents.filter((e) => !existingIds.has(e.id));
    if (uniqueNew.length === 0) return;

    const merged = [...uniqueNew, ...state.events].slice(0, 100);
    persistEvents(merged);
    set({ events: merged });

    if (state.notifSound && state.simulation.running) {
      const now = Date.now();
      if (now - lastSoundAt >= 1200) {
        lastSoundAt = now;
        const severity = uniqueNew.some((e) => e.severity === 'critical')
          ? 'critical'
          : uniqueNew.some((e) => e.severity === 'warning')
            ? 'warning'
            : 'info';
        playNotificationSound(severity);
      }
    }
  },

  acknowledgeEvent: (id) =>
    set((state) => {
      const next = state.events.map((e) => (e.id === id ? { ...e, acknowledged: true } : e));
      persistEvents(next);
      return { events: next };
    }),

  acknowledgeAllEvents: () =>
    set((state) => {
      const next = state.events.map((e) => ({ ...e, acknowledged: true }));
      persistEvents(next);
      return { events: next };
    }),

  clearEvents: () => {
    persistEvents([]);
    set({ events: [] });
  },
}));
