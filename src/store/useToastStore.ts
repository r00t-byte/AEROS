import { create } from 'zustand';

export type ToastTone = 'success' | 'error' | 'warning' | 'info';

export type ToastItem = {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
  duration?: number;
};

type ToastStore = {
  toasts: ToastItem[];
  pushToast: (toast: Omit<ToastItem, 'id'>) => string;
  dismissToast: (id: string) => void;
  clearToasts: () => void;
};

let toastCounter = 0;

function generateToastId() {
  toastCounter += 1;
  return `toast-${Date.now()}-${toastCounter}`;
}

export const useToastStore = create<ToastStore>((set, get) => ({
  toasts: [],
  pushToast: (toast) => {
    const id = generateToastId();
    const duration = toast.duration ?? 4200;

    set((state) => ({ toasts: [...state.toasts, { ...toast, id }] }));

    if (duration > 0) {
      window.setTimeout(() => {
        get().dismissToast(id);
      }, duration);
    }

    return id;
  },
  dismissToast: (id) => {
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }));
  },
  clearToasts: () => {
    set({ toasts: [] });
  },
}));

export function notifySuccess(title: string, description?: string, duration?: number) {
  return useToastStore.getState().pushToast({ title, description, tone: 'success', duration });
}

export function notifyError(title: string, description?: string, duration?: number) {
  return useToastStore.getState().pushToast({ title, description, tone: 'error', duration });
}

export function notifyWarning(title: string, description?: string, duration?: number) {
  return useToastStore.getState().pushToast({ title, description, tone: 'warning', duration });
}

export function notifyInfo(title: string, description?: string, duration?: number) {
  return useToastStore.getState().pushToast({ title, description, tone: 'info', duration });
}