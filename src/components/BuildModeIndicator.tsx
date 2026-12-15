// @req REQ-REI-01
import { Gauge } from 'lucide-react';
import { useBuildMode } from '../context/SensoryContext.tsx';
import { cn } from '../lib/utils.ts';

export function BuildModeIndicator({ className }: { className?: string }) {
  const buildMode = useBuildMode();
  const isFull = buildMode === 'full';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium tracking-[0.14em] uppercase',
        isFull
          ? 'border-[rgba(245,158,11,0.28)] bg-[rgba(245,158,11,0.08)] text-[#F5B94B]'
          : 'border-[rgba(56,189,248,0.28)] bg-[rgba(56,189,248,0.08)] text-[#7DD3FC]',
        className,
      )}
      title={isFull ? 'FULL STUDIO' : 'THESIS BUILD'}
    >
      <Gauge className="h-3.5 w-3.5" strokeWidth={1.75} />
      {isFull ? 'Full Studio' : 'Thesis Build'}
    </span>
  );
}
