import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';

type PageHeaderProps = {
  title: string;
  description: string;
  badge?: string;
  actions?: ReactNode;
};

export function PageHeader({ title, description, badge, actions }: PageHeaderProps) {
  return (
    <header className="relative flex flex-col gap-4 overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5 shadow-glass backdrop-blur-2xl sm:p-7 lg:flex-row lg:items-end lg:justify-between">
      {/* Subtle aero glowing backdrop element */}
      <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-brand-blue/10 blur-3xl" />
      <div className="pointer-events-none absolute -left-16 -bottom-16 h-48 w-48 rounded-full bg-brand-green/10 blur-3xl" />

      <div className="relative space-y-2.5">
        {badge ? (
          <Badge tone="info" dot pulse>
            {badge}
          </Badge>
        ) : null}
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl lg:text-4xl">
            <span className="bg-gradient-to-r from-white via-slate-100 to-slate-400 bg-clip-text text-transparent">
              {title}
            </span>
          </h1>
          <p className="max-w-2xl text-xs sm:text-sm leading-relaxed text-slate-400">
            {description}
          </p>
        </div>
      </div>
      {actions ? (
        <div className="relative flex flex-wrap items-center gap-2.5 pt-1 lg:pt-0">
          {actions}
        </div>
      ) : null}
    </header>
  );
}
