import { AlertTriangle, Inbox, ShieldAlert, RefreshCcw } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';
import { Button } from '@/components/ui/Button';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-shimmer rounded-xl bg-white/[0.06]', className)} />;
}

export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div className={cn('glass-panel rounded-2xl p-5 sm:p-6 space-y-4', className)}>
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-10 w-36 rounded-xl" />
      <Skeleton className="h-3 w-48" />
      <Skeleton className="h-14 w-full rounded-xl" />
    </div>
  );
}

export function SkeletonTable({ columns = 6, rows = 6 }: { columns?: number; rows?: number }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.03] shadow-glass backdrop-blur-xl">
      <div className="border-b border-white/[0.08] px-5 py-4">
        <Skeleton className="h-4 w-36" />
      </div>
      <div className="space-y-3 p-4">
        {Array.from({ length: rows }).map((_, rowIndex) => (
          <div
            key={rowIndex}
            className="grid gap-3 rounded-xl border border-white/[0.04] bg-white/[0.02] p-4"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: columns }).map((__, cellIndex) => (
              <Skeleton key={cellIndex} className="h-4" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function EmptyState({
  icon = Inbox,
  title,
  description,
  action,
  className,
}: {
  icon?: typeof Inbox;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  const Icon = icon;

  return (
    <div
      className={cn(
        'glass-panel flex flex-col items-center justify-center gap-4 rounded-2xl border border-white/[0.08] px-6 py-12 text-center',
        className,
      )}
    >
      <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-slate-400 shadow-glass">
        <Icon className="h-6 w-6" />
      </span>
      <div className="space-y-1.5">
        <p className="text-base font-semibold text-white">{title}</p>
        <p className="mx-auto max-w-sm text-xs sm:text-sm leading-relaxed text-slate-400">{description}</p>
      </div>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load data',
  description,
  onRetry,
  className,
}: {
  title?: string;
  description: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-4 rounded-2xl border border-rose-500/20 bg-rose-500/[0.04] p-8 text-center backdrop-blur-xl',
        className,
      )}
    >
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-400">
        <ShieldAlert className="h-6 w-6" />
      </span>
      <div className="space-y-1">
        <p className="text-base font-semibold text-white">{title}</p>
        <p className="mx-auto max-w-md text-xs sm:text-sm text-slate-300">{description}</p>
      </div>
      {onRetry ? (
        <Button type="button" variant="secondary" size="sm" onClick={onRetry} className="mt-1">
          <RefreshCcw className="h-3.5 w-3.5" />
          Try again
        </Button>
      ) : null}
    </div>
  );
}

export function WarningBanner({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] p-4 backdrop-blur-xl">
      <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-400" />
      <div>
        <p className="text-sm font-semibold text-white">{title}</p>
        <p className="mt-0.5 text-xs text-slate-300">{description}</p>
      </div>
    </div>
  );
}
