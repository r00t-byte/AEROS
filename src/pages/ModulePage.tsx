import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Sparkles, Layers } from 'lucide-react';

type ModulePageProps = {
  title: string;
  description: string;
};

export function ModulePage({ title, description }: ModulePageProps) {
  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        badge="System Module"
      />

      <Card className="space-y-4 rounded-2xl">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/10 text-sky-400 ring-1 ring-sky-500/30">
              <Layers className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400">
                Core Architecture Shell
              </p>
              <h3 className="text-lg font-semibold text-white">Operational Node Ready</h3>
            </div>
          </div>
          <Badge tone="info" dot>Standard Node</Badge>
        </div>

        <p className="max-w-2xl text-xs sm:text-sm leading-relaxed text-slate-300">
          This operations module is wired for routing, theme control, shared design tokens, and reactive layout composition. High-throughput telemetry feeds can be plugged directly into this view.
        </p>

        <div className="grid gap-3 pt-2 sm:grid-cols-3">
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-xs text-slate-300">
            <span className="font-semibold text-white block mb-0.5">Route Integrity</span>
            Deep-linkable via TanStack routing
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-xs text-slate-300">
            <span className="font-semibold text-white block mb-0.5">Telemetry Ready</span>
            Reactive state sync support
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-xs text-slate-300">
            <span className="font-semibold text-white block mb-0.5">Responsive Frame</span>
            Adaptive mobile & desktop grid
          </div>
        </div>
      </Card>
    </div>
  );
}
