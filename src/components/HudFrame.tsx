// @req REQ-REI-01
// Tactical-HUD-Rahmen: halbtransparentes Glas-Panel mit Cyan-Eck-Markierungen.
// Nur im full-Modus eingesetzt; thesis bleibt unberuehrt.
import type { ReactNode } from 'react';
import { cn } from '../lib/utils.ts';

export function HudFrame({
  children,
  className,
  testId,
  brackets = true,
}: {
  children: ReactNode;
  className?: string;
  testId?: string;
  brackets?: boolean;
}) {
  return (
    <div
      className={cn(
        'relative rounded-3xl border border-[rgba(148,163,184,0.14)] bg-[#121826]/55 backdrop-blur-md',
        className,
      )}
      data-testid={testId}
    >
      {brackets && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1.5 top-1.5 h-3 w-3 border-l-2 border-t-2 border-[rgba(56,189,248,0.45)]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-1.5 top-1.5 h-3 w-3 border-r-2 border-t-2 border-[rgba(56,189,248,0.45)]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1.5 left-1.5 h-3 w-3 border-b-2 border-l-2 border-[rgba(56,189,248,0.45)]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1.5 right-1.5 h-3 w-3 border-b-2 border-r-2 border-[rgba(56,189,248,0.45)]"
          />
        </>
      )}
      {children}
    </div>
  );
}
