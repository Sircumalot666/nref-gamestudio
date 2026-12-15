// @req REQ-BEL-02
import { AnimatePresence, motion } from 'framer-motion';
import { Brain, X } from 'lucide-react';
import { useSensory } from '../context/SensoryContext.tsx';

function pct(n: number): string {
  return `${Math.round(n * 100)} %`;
}

function num(n: number, digits = 2): string {
  return n.toLocaleString('de-DE', { maximumFractionDigits: digits });
}

function Row({
  label,
  value,
  testId,
}: {
  label: string;
  value: string;
  testId: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-[rgba(148,163,184,0.10)] py-2.5 last:border-b-0">
      <span className="text-[12px] text-[#94A3B8]">{label}</span>
      <span
        className="text-[13px] font-medium tabular-nums text-[#F1F5F9]"
        data-testid={testId}
      >
        {value}
      </span>
    </div>
  );
}

export function TransparencyDrawer() {
  const { transparencyOpen, closeTransparency, rewardTransparency, points, buildMode, reactorView } =
    useSensory();
  const t = rewardTransparency;

  // Degressionsposition zwischen vollem Ertrag (1) und Floor.
  const span = 1 - t.degressionFloor;
  const pos = span > 0 ? Math.min(1, Math.max(0, (t.currentMultiplier - t.degressionFloor) / span)) : 1;

  return (
    <AnimatePresence>
      {transparencyOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-50 bg-[#0B0F17]/70 backdrop-blur-sm"
          onClick={closeTransparency}
          data-testid="transparency-backdrop"
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="absolute right-0 top-0 h-full w-full max-w-md overflow-y-auto border-l border-[rgba(148,163,184,0.14)] bg-[#121826] p-6"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            data-testid="transparency-drawer"
          >
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <p className="flex items-center gap-2 text-[11px] tracking-[0.2em] text-[#94A3B8] uppercase">
                  <Brain className="h-3.5 w-3.5 text-[#38BDF8]" strokeWidth={2} />
                  Offengelegt · Anti-Dark-Pattern
                </p>
                <h2 className="mt-1 text-lg font-semibold tracking-tight text-[#F1F5F9]">
                  Energie-Matrix &amp; Resonanz-Chancen
                </h2>
              </div>
              <button
                type="button"
                onClick={closeTransparency}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[rgba(148,163,184,0.2)] text-[#94A3B8] transition-colors hover:text-[#F1F5F9]"
                aria-label="Schliessen"
                data-testid="transparency-close"
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>

            <div className="rounded-2xl border border-[rgba(148,163,184,0.12)] bg-[#1A2234]/60 p-4">
              <Row label="Basis-Energie je Schritt" value={num(t.baseReward)} testId="tp-base" />
              <Row
                label="Resonanz-Multiplikator"
                value={`× ${num(t.currentMultiplier)}`}
                testId="tp-mult"
              />
              <Row
                label="Erschöpfungsstufe"
                value={`${t.degressionStage} / ab ${t.degressionStartCount}`}
                testId="tp-stage"
              />
              <Row label="Mindest-Ertrag (nie 0)" value={num(t.degressionFloor)} testId="tp-floor" />
              <Row
                label="Resonanz-Chance (variabler Bonus)"
                value={pct(t.variableBonusProbability)}
                testId="tp-prob"
              />
              <Row
                label="Resonanz-Bonus"
                value={`× ${num(t.variableBonusMultiplier)}`}
                testId="tp-bonusmult"
              />
            </div>

            <div className="mt-4 rounded-2xl border border-[rgba(148,163,184,0.12)] bg-[#1A2234]/60 p-4">
              <p className="text-[11px] tracking-[0.2em] text-[#94A3B8] uppercase">
                Zusammensetzung deiner Energie
              </p>
              <p className="mt-2 text-[13px] leading-relaxed text-[#F1F5F9]" data-testid="tp-formula">
                {num(t.expectedCore)} Energie = {num(t.baseReward)} Basis × {num(t.currentMultiplier)}{' '}
                Resonanz, zzgl. Bonus-Signal mit {pct(t.variableBonusProbability)} Chance
                (× {num(t.variableBonusMultiplier)}).
              </p>
              <div className="mt-4">
                <div className="mb-1 flex justify-between text-[10px] text-[#94A3B8]">
                  <span>Boden {num(t.degressionFloor)}</span>
                  <span>Voll 1,0</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[rgba(148,163,184,0.14)]">
                  <div
                    className="h-full rounded-full bg-[#38BDF8]"
                    style={{ width: `${pos * 100}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-[rgba(148,163,184,0.12)] bg-[#1A2234]/60 p-4">
              <Row label="Fokus-Energie gesamt" value={num(points)} testId="tp-points" />
            </div>

            {/* @req REQ-BEL-06 — Reaktor-Chancen offen einsehbar (nur full). */}
            {buildMode === 'full' && (
              <div
                className="mt-4 rounded-2xl border border-[rgba(245,158,11,0.18)] bg-[rgba(245,158,11,0.04)] p-4"
                data-testid="tp-reactor"
              >
                <p className="text-[11px] tracking-[0.2em] text-[#94A3B8] uppercase">
                  Signal-Dekoder · offene Chancen
                </p>
                <div className="mt-2">
                  {reactorView.chances.map((chance) => (
                    <Row
                      key={chance.rarity}
                      label={`Raritaet ${chance.rarity}`}
                      value={`${pct(chance.probability)} · Duplikat +${num(
                        reactorView.duplicateEnergy[chance.rarity],
                        0,
                      )}`}
                      testId={`tp-reactor-${chance.rarity}`}
                    />
                  ))}
                  <Row
                    label="Energie-Kerne"
                    value={num(reactorView.cores, 0)}
                    testId="tp-reactor-cores"
                  />
                </div>
                <p className="mt-2 text-[10px] leading-snug text-[#94A3B8]">
                  Keine Nieten: Jeder Kern bringt garantiert ein neues Relikt oder Duplikat-Energie.
                </p>
              </div>
            )}

            <p className="mt-4 text-[11px] leading-relaxed text-[#94A3B8]">
              Offengelegt und verbindlich: keine versteckten Regeln, keine Bestrafung und keine
              Nullstellung — die Energie flaecht ab, bleibt aber immer ueber dem Minimum.
            </p>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
