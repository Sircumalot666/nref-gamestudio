// C6 · „Leichter Tag“: EIN Schalter, Wirkung sofort (nur offene Kosten und
// Wege halbieren — Whitelist), empathische Alltagssprache, kein Alarmton.
// // @req REQ-GJ-27

import { Sunrise } from 'lucide-react';
import { cn } from '../cn.ts';

export function EaseSwitch({
  active,
  onToggle,
}: {
  active: boolean;
  onToggle: (next: boolean) => void;
}) {
  return (
    <div
      className={cn(
        'pointer-events-auto flex items-center gap-2.5 self-end rounded-2xl border px-3 py-2 backdrop-blur-md gw-ease',
        'shadow-lg shadow-black/25',
        active
          ? 'border-[#F59E0B]/40 bg-[#241B10]/85'
          : 'border-[rgba(148,163,184,0.12)] bg-[#121826]/85',
      )}
    >
      <Sunrise size={16} aria-hidden className={cn('shrink-0', active ? 'text-[#F59E0B]' : 'text-[#94A3B8]')} />
      <button
        type="button"
        role="switch"
        aria-checked={active}
        onClick={() => onToggle(!active)}
        className="group flex min-h-[44px] flex-1 items-center justify-between gap-2 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
      >
        <span className="min-w-0 flex-1 leading-normal">
          <span className="block text-sm font-medium text-[#F1F5F9]">Leichter Tag</span>
          <span className="block text-[11px] text-[#94A3B8]">
            {active ? 'Wirkt gerade — alles halb so schwer.' : 'Heute schwer? Ein Tipp genügt.'}
          </span>
        </span>
        <span
          className={cn(
            'relative h-7 w-12 shrink-0 rounded-full border gw-ease',
            active ? 'border-[#F59E0B]/60 bg-[#F59E0B]/25' : 'border-[rgba(148,163,184,0.25)] bg-white/10',
          )}
          aria-hidden
        >
          <span
            className={cn(
              'absolute top-1/2 h-5 w-5 -translate-y-1/2 rounded-full gw-ease',
              active ? 'left-[calc(100%-1.375rem)] bg-[#F59E0B]' : 'left-0.5 bg-[#94A3B8]',
            )}
          />
        </span>
      </button>
    </div>
  );
}
