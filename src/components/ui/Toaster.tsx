import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { useToastStore, type ToastTone } from '@/store/useToastStore';
import { cn } from '@/utils/cn';

const toneStyles: Record<ToastTone, { border: string; icon: string; iconBg: string }> = {
  success: {
    border: 'border-emerald-500/30',
    icon: 'text-emerald-400',
    iconBg: 'bg-emerald-500/10 ring-1 ring-emerald-500/30 shadow-neon-green',
  },
  error: {
    border: 'border-rose-500/30',
    icon: 'text-rose-400',
    iconBg: 'bg-rose-500/10 ring-1 ring-rose-500/30 shadow-neon-red',
  },
  warning: {
    border: 'border-amber-500/30',
    icon: 'text-amber-400',
    iconBg: 'bg-amber-500/10 ring-1 ring-amber-500/30 shadow-neon-orange',
  },
  info: {
    border: 'border-sky-500/30',
    icon: 'text-sky-400',
    iconBg: 'bg-sky-500/10 ring-1 ring-sky-500/30 shadow-neon-blue',
  },
};

const toneIcons: Record<ToastTone, typeof Info> = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

export function Toaster() {
  const toasts = useToastStore((state) => state.toasts);
  const dismissToast = useToastStore((state) => state.dismissToast);

  return (
    <div className="pointer-events-none fixed inset-x-4 top-4 z-[100] flex flex-col items-end gap-2.5 sm:inset-x-auto sm:right-6 sm:top-6 sm:w-[360px]">
      <AnimatePresence>
        {toasts.map((toast) => {
          const styles = toneStyles[toast.tone];
          const Icon = toneIcons[toast.tone];

          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: -14, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 350, damping: 28 }}
              className={cn(
                'pointer-events-auto flex w-full items-start gap-3 rounded-xl border bg-app-surface/95 p-3.5 shadow-glass backdrop-blur-2xl',
                styles.border,
              )}
              role="status"
            >
              <span className={cn('mt-0.5 inline-flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg', styles.iconBg, styles.icon)}>
                <Icon className="h-4 w-4" />
              </span>

              <div className="min-w-0 flex-1">
                <p className="text-xs sm:text-sm font-semibold text-white">{toast.title}</p>
                {toast.description ? (
                  <p className="mt-0.5 text-xs leading-4 text-slate-300">{toast.description}</p>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="rounded p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
