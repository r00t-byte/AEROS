import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/utils/cn';

type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'purple';

type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: BadgeTone;
  dot?: boolean;
  pulse?: boolean;
  children: ReactNode;
};

const toneStyles: Record<BadgeTone, { badge: string; dot: string }> = {
  neutral: {
    badge: 'border-white/10 bg-white/[0.04] text-slate-300',
    dot: 'bg-slate-400',
  },
  success: {
    badge: 'border-brand-green/30 bg-brand-green/10 text-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.15)]',
    dot: 'bg-emerald-400',
  },
  warning: {
    badge: 'border-brand-orange/30 bg-brand-orange/10 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.15)]',
    dot: 'bg-amber-400',
  },
  danger: {
    badge: 'border-brand-red/30 bg-brand-red/10 text-rose-400 shadow-[0_0_12px_rgba(244,63,94,0.15)]',
    dot: 'bg-rose-400',
  },
  info: {
    badge: 'border-brand-blue/30 bg-brand-blue/10 text-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.15)]',
    dot: 'bg-sky-400',
  },
  purple: {
    badge: 'border-brand-purple/30 bg-brand-purple/10 text-purple-300 shadow-[0_0_12px_rgba(168,85,247,0.15)]',
    dot: 'bg-purple-400',
  },
};

export function Badge({ className, tone = 'neutral', dot = false, pulse = false, children, ...props }: BadgeProps) {
  const currentTone = toneStyles[tone];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wider transition-colors',
        currentTone.badge,
        className,
      )}
      {...props}
    >
      {dot && (
        <span
          className={cn(
            'h-1.5 w-1.5 rounded-full',
            currentTone.dot,
            pulse && 'animate-pulse shadow-[0_0_8px_currentColor]',
          )}
        />
      )}
      {children}
    </span>
  );
}
