// @req REQ-BEL-04
// @req REQ-REI-01
//
// Atmosphaerische Vollbild-Spielszene (nur full-Modus): Sternenhimmel, Milchstrasse,
// gestaffelte Bergketten und die Sternwarte auf dem Zentralgipfel. Die Szene waechst
// sichtbar mit den Modulstufen und spiegelt verzeichnete Sektoren als Sternbilder.
// AK-OBS-08: calm ist komplett statisch (keine motion-Loops, gedempfte Opacities);
// balanced schwenkt langsam, vivid pulst und funkelt.
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useSensory } from '../context/SensoryContext.tsx';
import type { ObservatoryLevels } from '../core/observatoryEngine.ts';
import type { AtlasCard } from '../core/taskEngine.ts';

type SectorId = AtlasCard['id'];

// ---------------------------------------------------------------------------
// Deterministischer PRNG (mulberry32) — feste Seeds, kein Math.random im Render-Pfad.
// ---------------------------------------------------------------------------
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Feste Geometrie (viewBox 0 0 1440 900)
// ---------------------------------------------------------------------------
const DOME_PIVOT_X = 720;
const DOME_PIVOT_Y = 455; // Rotationszentrum des Teleskops (Kuppelschlit)
const DOME_BASE_ROTATION = -18; // Grundausrichtung des Tubus in den Himmel

// Vier feste, sich nicht ueberlappende Himmelsregionen fuer die Sektor-Sternbilder.
// Skalierung der Atlas-Koordinaten (0..100 x 0..60) auf ~2.0-3.0x.
const SKY_REGIONS: Record<SectorId, { x: number; y: number; w: number; h: number }> = {
  orion_nebula: { x: 70, y: 60, w: 300, h: 180 }, // oben-links
  lyra_veil: { x: 560, y: 40, w: 260, h: 160 }, // oben-mitte
  cygnus_band: { x: 950, y: 110, w: 260, h: 190 }, // oben-rechts
  draco_depth: { x: 1230, y: 40, w: 200, h: 150 }, // oben-rechts-aussen
};

interface StarPoint {
  x: number;
  y: number;
  r: number;
  o: number;
  color: string;
  tw: number;
}

// Gleichmaessiges Raster (16 x 6 Zellen) mit deterministischem Jitter —
// garantierte Abdeckung ohne Klumpen, >= 70 Sterne.
function generateStars(): StarPoint[] {
  const rand = mulberry32(0x1a55fc7);
  const stars: StarPoint[] = [];
  const cols = 16;
  const rows = 6;
  const cellW = 1440 / cols;
  const cellH = 620 / rows;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = col * cellW + (0.12 + rand() * 0.76) * cellW;
      const y = row * cellH + (0.15 + rand() * 0.7) * cellH;
      const r = 0.5 + rand() * 1.3;
      const o = 0.45 + rand() * 0.5;
      const pick = rand();
      const color =
        pick < 0.07
          ? '#7DD3FC' // cyanfarbener Akzentstern
          : pick < 0.14
            ? '#FCD34D' // goldener Akzentstern
            : pick < 0.5
              ? '#CBD5E1'
              : '#E2E8F0';
      stars.push({ x, y, r, o, color, tw: rand() * 2.4 });
    }
  }
  return stars;
}

// Tiefenstarke Fernstern-Punkte im Lichtkegel (lokal zur Teleskop-Gruppe).
const DEEP_FIELD_STARS: Array<[number, number, number]> = [
  [698, 215, 1.6],
  [742, 160, 1.9],
  [712, 108, 1.5],
  [736, 62, 1.8],
  [688, 82, 1.4],
];

interface ShootingStarDef {
  from: [number, number];
  to: [number, number];
  dur: number;
  delay: number;
}

// Sternschnuppen nur im vivid-Modus; lange Pausen (~12-20 s) zwischen den Zuegen.
const SHOOTING_STARS: ShootingStarDef[] = [
  { from: [180, 60], to: [620, 290], dur: 15, delay: 3 },
  { from: [920, 40], to: [1330, 240], dur: 18, delay: 10 },
  { from: [60, 170], to: [430, 360], dur: 13, delay: 15 },
];

interface FogBankDef {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  dur: number;
  dx: number;
}

// Nebelschwaeden entlang der Bergkette — nur balanced und vivid, nie calm.
const FOG_BANKS: FogBankDef[] = [
  { cx: 420, cy: 700, rx: 280, ry: 56, dur: 52, dx: 26 },
  { cx: 980, cy: 665, rx: 320, ry: 62, dur: 44, dx: -30 },
  { cx: 1250, cy: 790, rx: 250, ry: 48, dur: 58, dx: 22 },
];

// Energie-Welle vom unteren Bildrand zur Kuppel (nur vivid).
const WAVE_PATH = 'M720 900 C 692 792 670 654 706 486';

const WINDOW_XS = [664, 696, 728, 760];

function projectSector(card: AtlasCard): Array<[number, number]> {
  const region = SKY_REGIONS[card.id];
  return card.stars.map(
    ([sx, sy]) =>
      [
        region.x + (sx / 100) * region.w,
        region.y + (sy / 60) * region.h,
      ] as [number, number],
  );
}

interface PulseState {
  type: 'step' | 'upgrade' | 'relic';
  key: number;
}

// ---------------------------------------------------------------------------
// Diorama-Relikte (REQ-BEL-07): jedes geborgene Objekt steht PERMANENT und
// sichtbar an seinem Slot in der Szene. Sanft schwebend/leuchtend in
// balanced/vivid, komplett statisch in calm. Lichtstimmungen verandern die
// Szenen-Beleuchtung dauerhaft.
// ---------------------------------------------------------------------------

function RelicDioramaLayer({
  ownedIds,
  calm,
  vivid,
}: {
  ownedIds: string[];
  calm: boolean;
  vivid: boolean;
}) {
  const owned = new Set(ownedIds);
  // Sanftes Schweben (balanced/vivid) — in calm bleibt jedes Objekt starr.
  const float = () =>
    calm
      ? { y: 0 }
      : { y: [0, vivid ? -7 : -4, 0] };
  const floatTransition = (delay: number) =>
    calm
      ? { duration: 0 }
      : { duration: vivid ? 3.2 : 4.8, repeat: Infinity, ease: 'easeInOut' as const, delay };

  return (
    <g data-testid="relic-diorama-layer">
      {/* Schwebende Drohne — Himmel ueber dem Westhang */}
      {owned.has('drone') && (
        <motion.g
          initial={false}
          animate={float()}
          transition={floatTransition(0.2)}
        >
          <ellipse cx={238} cy={328} rx={26} ry={7} fill="none" stroke="rgba(125,211,252,0.5)" strokeWidth={1.2} />
          <ellipse cx={278} cy={328} rx={26} ry={7} fill="none" stroke="rgba(125,211,252,0.5)" strokeWidth={1.2} />
          <rect x={242} y={332} width={32} height={9} rx={4} fill="#1A2234" stroke="rgba(125,211,252,0.7)" strokeWidth={1} />
          <circle cx={258} cy={336} r={2} fill="#7DD3FC" opacity={calm ? 0.7 : 1} />
          <polygon points="254,341 262,341 266,368 250,368" fill="rgba(56,189,248,0.10)" />
          <circle cx={258} cy={368} r={1.6} fill="#38BDF8" opacity={0.7} />
        </motion.g>
      )}

      {/* Kristall-Prismen — Vorplatz des Astrolabiums */}
      {owned.has('prisms') && (
        <g>
          <path d="M494 660 L501 630 L509 660 Z" fill="#141C2C" stroke="rgba(56,189,248,0.55)" strokeWidth={1.1} />
          <path d="M505 660 L516 616 L528 660 Z" fill="#1A2234" stroke="rgba(125,211,252,0.7)" strokeWidth={1.2} />
          <path d="M524 660 L531 638 L538 660 Z" fill="#141C2C" stroke="rgba(56,189,248,0.45)" strokeWidth={1} />
          <path d="M516 616 L514 604" stroke="rgba(125,211,252,0.5)" strokeWidth={0.9} />
          {vivid && (
            <motion.circle
              cx={516}
              cy={612}
              r={2.4}
              fill="#7DD3FC"
              initial={false}
              animate={{ opacity: [0.2, 0.9, 0.2] }}
              transition={{ duration: 2.4, repeat: Infinity }}
            />
          )}
        </g>
      )}

      {/* Gewaechshaus-Laterne — am Biosphaeren-Fuss (Lichtstimmung) */}
      {owned.has('lantern') && (
        <motion.g initial={false} animate={float()} transition={floatTransition(0.6)}>
          <line x1={352} y1={790} x2={352} y2={806} stroke="rgba(148,163,184,0.5)" strokeWidth={1.1} />
          <path d="M344 806 L360 806 L357 826 L347 826 Z" fill="#1A2234" stroke="rgba(245,158,11,0.6)" strokeWidth={1.1} />
          <rect x={348} y={810} width={8} height={10} rx={1} fill="#F59E0B" opacity={calm ? 0.55 : 0.85} />
          <ellipse cx={352} cy={816} rx={22} ry={16} fill="rgba(245,158,11,0.10)" />
        </motion.g>
      )}

      {/* Kometen-Spiegel — Felshang im Osten */}
      {owned.has('comet-mirror') && (
        <g>
          <path d="M1235 758 Q1244 738 1262 736 Q1280 738 1288 758 Z" fill="#141C2C" stroke="rgba(148,163,184,0.4)" strokeWidth={1} />
          <path d="M1230 742 Q1262 720 1294 742 Q1262 752 1230 742 Z" fill="#1A2234" stroke="rgba(167,139,250,0.6)" strokeWidth={1.2} />
          <path d="M1238 738 Q1262 726 1286 738" fill="none" stroke="rgba(167,139,250,0.4)" strokeWidth={0.9} />
          <path d="M1308 700 L1286 736" stroke="rgba(167,139,250,0.7)" strokeWidth={1.4} strokeLinecap="round" />
          <circle cx={1308} cy={700} r={2.6} fill="#C4B5FD" opacity={calm ? 0.6 : 0.95} />
        </g>
      )}

      {/* Solar-Segel — Himmel ueber dem Osthang */}
      {owned.has('solar-sail') && (
        <motion.g initial={false} animate={float()} transition={floatTransition(0.9)}>
          <line x1={1160} y1={268} x2={1160} y2={336} stroke="rgba(148,163,184,0.5)" strokeWidth={1.6} />
          <path d="M1160 268 Q1198 282 1194 314 Q1172 302 1160 308 Z" fill="#1A2234" stroke="rgba(56,189,248,0.6)" strokeWidth={1.2} />
          <path d="M1160 278 Q1184 286 1182 306 M1160 290 Q1172 294 1171 306" fill="none" stroke="rgba(125,211,252,0.35)" strokeWidth={0.9} />
          {vivid && (
            <motion.path
              d="M1160 268 Q1198 282 1194 314 Q1172 302 1160 308 Z"
              fill="#38BDF8"
              initial={false}
              animate={{ opacity: [0.03, 0.12, 0.03] }}
              transition={{ duration: 3, repeat: Infinity }}
            />
          )}
        </motion.g>
      )}

      {/* Resonanz-Glocke — Spitze der Kuppel */}
      {owned.has('resonance-bell') && (
        <g>
          <path d="M710 402 Q710 382 720 380 Q730 382 730 402 L726 406 L714 406 Z" fill="#1A2234" stroke="rgba(245,158,11,0.6)" strokeWidth={1.2} />
          <circle cx={720} cy={408} r={2} fill="#FCD34D" opacity={calm ? 0.65 : 0.95} />
          {calm ? null : (
            <>
              <motion.path
                d="M704 400 A 16 16 0 0 1 736 400"
                fill="none"
                stroke="rgba(245,158,11,0.4)"
                strokeWidth={1}
                initial={false}
                animate={{ opacity: [0.2, 0.7, 0.2] }}
                transition={{ duration: 2.2, repeat: Infinity }}
              />
              <motion.path
                d="M698 400 A 22 22 0 0 1 742 400"
                fill="none"
                stroke="rgba(245,158,11,0.25)"
                strokeWidth={0.9}
                initial={false}
                animate={{ opacity: [0.15, 0.5, 0.15] }}
                transition={{ duration: 2.2, repeat: Infinity, delay: 0.4 }}
              />
            </>
          )}
        </g>
      )}

      {/* Sternen-Globus — Observatoriums-Vorplatz */}
      {owned.has('star-globe') && (
        <g>
          <circle cx={852} cy={618} r={13} fill="#141C2C" stroke="rgba(245,158,11,0.7)" strokeWidth={1.3} />
          <ellipse cx={852} cy={618} rx={13} ry={4.5} fill="none" stroke="rgba(245,158,11,0.4)" strokeWidth={0.8} />
          <circle cx={848} cy={613} r={1} fill="#FCD34D" opacity={0.9} />
          <circle cx={857} cy={621} r={1} fill="#FCD34D" opacity={0.8} />
          <circle cx={855} cy={612} r={0.8} fill="#FCD34D" opacity={0.7} />
          <path d="M844 630 L848 638 L856 638 L860 630" fill="none" stroke="rgba(148,163,184,0.5)" strokeWidth={1.1} />
          {vivid && (
            <motion.circle
              cx={852}
              cy={618}
              r={17}
              fill="none"
              stroke="rgba(245,158,11,0.4)"
              strokeWidth={0.9}
              initial={false}
              animate={{ opacity: [0.25, 0.8, 0.25] }}
              transition={{ duration: 2.4, repeat: Infinity }}
            />
          )}
        </g>
      )}

      {/* Nordlicht-Projektor — hohes Himmelsband (Lichtstimmung) */}
      {owned.has('aurora-projector') &&
        (calm ? (
          <path
            d="M180 150 Q420 90 640 130 Q900 70 1180 120 Q980 160 760 150 Q460 190 180 150 Z"
            fill="rgba(167,139,250,0.10)"
          />
        ) : (
          <motion.path
            d="M180 150 Q420 90 640 130 Q900 70 1180 120 Q980 160 760 150 Q460 190 180 150 Z"
            fill="rgba(167,139,250,0.12)"
            initial={false}
            animate={{ opacity: [0.08, vivid ? 0.22 : 0.15, 0.08] }}
            transition={{ duration: vivid ? 4 : 7, repeat: Infinity, ease: 'easeInOut' }}
          />
        ))}
    </g>
  );
}

// ---------------------------------------------------------------------------
// Vollbild-Szene. Wird in App.tsx ausschliesslich im full-Modus gemountet.
// ---------------------------------------------------------------------------
export function ObservatoryWorldCanvas() {
  const { profile, atlasCards, observatoryCards, lastReward, state } = useSensory();
  const mode = profile.mode;
  const calm = mode === 'calm';
  const vivid = mode === 'vivid';

  // @req REQ-BEL-07 — gesammelte Diorama-Relikte erscheinen permanent in der Szene.
  const relicIds = useMemo(() => state.relicCollection, [state.relicCollection]);

  // Sichtbare Modulstufen (0-3) fuer die Szene.
  const levels = useMemo<ObservatoryLevels>(() => {
    const map: ObservatoryLevels = { telescope: 0, astrolabe: 0, relay: 0, biosphere: 0 };
    for (const card of observatoryCards) map[card.id] = card.level;
    return map;
  }, [observatoryCards]);
  const tele = levels.telescope;
  const astro = levels.astrolabe;
  const relay = levels.relay;
  const bio = levels.biosphere;

  const stars = useMemo(() => generateStars(), []);
  const discoveredSectors = useMemo(
    () => atlasCards.filter((card) => card.discovered),
    [atlasCards],
  );
  const hiddenSectors = useMemo(
    () => atlasCards.filter((card) => !card.discovered),
    [atlasCards],
  );

  const levelSum = useMemo(
    () => observatoryCards.reduce((sum, card) => sum + card.level, 0),
    [observatoryCards],
  );

  // @req REQ-BEL-04 / REQ-BEL-07 — Energie-Puls: Schritt-Abschluss, Modul-Ausbau
  // oder Relikt-Fund fuehrt zu einem sichtbaren Energie-Impuls in der Welt
  // (nicht in calm). Kein Pulse beim initialen Mount; Referenzen werden mit
  // den Anfangswerten initialisiert.
  const prevRewardIdRef = useRef<string | null>(lastReward?.id ?? null);
  const prevLevelSumRef = useRef<number>(levelSum);
  const prevRelicCountRef = useRef<number>(relicIds.length);
  const pulseCounterRef = useRef(0);
  const [pulse, setPulse] = useState<PulseState | null>(null);

  useEffect(() => {
    const rewardId = lastReward?.id ?? null;
    const prevRewardId = prevRewardIdRef.current;
    const prevSum = prevLevelSumRef.current;
    const prevRelics = prevRelicCountRef.current;
    prevRewardIdRef.current = rewardId;
    prevLevelSumRef.current = levelSum;
    prevRelicCountRef.current = relicIds.length;
    if (rewardId !== prevRewardId && rewardId !== null) {
      pulseCounterRef.current += 1;
      setPulse({ type: 'step', key: pulseCounterRef.current });
      return;
    }
    if (levelSum > prevSum) {
      pulseCounterRef.current += 1;
      setPulse({ type: 'upgrade', key: pulseCounterRef.current });
      return;
    }
    if (relicIds.length > prevRelics) {
      pulseCounterRef.current += 1;
      setPulse({ type: 'relic', key: pulseCounterRef.current });
    }
  }, [lastReward?.id, levelSum, relicIds.length]);

  const pulseStroke =
    pulse?.type === 'upgrade' ? '#FCD34D' : pulse?.type === 'relic' ? '#C4B5FD' : '#38BDF8';
  const pulseGlowStroke =
    pulse?.type === 'upgrade'
      ? 'rgba(245,158,11,0.22)'
      : pulse?.type === 'relic'
        ? 'rgba(167,139,250,0.22)'
        : 'rgba(56,189,248,0.22)';
  const pulseFlashFill =
    pulse?.type === 'upgrade'
      ? 'url(#dome-flash-amber)'
      : pulse?.type === 'relic'
        ? 'url(#dome-flash-violet)'
        : 'url(#dome-flash)';

  // Stern-Opacity nach Reiz-Stufe (calm: 0.35-0.5, balanced: mittel, vivid: funkeln).
  const starOpacity = (s: StarPoint): number => {
    if (calm) return 0.35 + s.o * 0.15;
    return 0.55 + s.o * 0.3;
  };

  // Lichtkegel-Staerke nach Stufe und Reiz-Stufe.
  const coneOpacity = (tele >= 3
    ? { calm: 0.5, balanced: 0.75, vivid: 0.9 }
    : { calm: 0.35, balanced: 0.6, vivid: 0.75 })[mode];

  const windowOpacity = calm ? 0.5 : vivid ? 0.95 : 0.8;
  const windowGlowOpacity = calm ? 0.45 : vivid ? 0.95 : 0.75;

  const domeRotation = calm
    ? { rotate: DOME_BASE_ROTATION }
    : { rotate: [DOME_BASE_ROTATION - 4, DOME_BASE_ROTATION + 4, DOME_BASE_ROTATION - 4] };

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
        data-testid="obs-scene"
        role="img"
        aria-label="Nachtszene der Sternwarte: Sternenhimmel, Milchstrasse, Bergketten und Ausbaustufen"
      >
        <defs>
          <linearGradient id="sky-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#05080E" />
            <stop offset="45%" stopColor="#0B0F17" />
            <stop offset="100%" stopColor="#0D1526" />
          </linearGradient>
          <linearGradient id="milky-a" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(125,211,252,0)" />
            <stop offset="50%" stopColor="rgba(125,211,252,0.08)" />
            <stop offset="100%" stopColor="rgba(125,211,252,0)" />
          </linearGradient>
          <linearGradient id="milky-b" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(167,139,250,0)" />
            <stop offset="50%" stopColor="rgba(167,139,250,0.045)" />
            <stop offset="100%" stopColor="rgba(167,139,250,0)" />
          </linearGradient>
          <linearGradient id="horizon-fog" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(125,211,252,0)" />
            <stop offset="50%" stopColor="rgba(148,163,184,0.07)" />
            <stop offset="100%" stopColor="rgba(125,211,252,0)" />
          </linearGradient>
          <linearGradient id="cone-grad" x1="0.5" y1="1" x2="0.5" y2="0">
            <stop offset="0%" stopColor="rgba(125,211,252,0.16)" />
            <stop offset="100%" stopColor="rgba(125,211,252,0)" />
          </linearGradient>
          <linearGradient id="cone-grad-strong" x1="0.5" y1="1" x2="0.5" y2="0">
            <stop offset="0%" stopColor="rgba(125,211,252,0.26)" />
            <stop offset="100%" stopColor="rgba(125,211,252,0)" />
          </linearGradient>
          <linearGradient id="meteor-grad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(125,211,252,0)" />
            <stop offset="60%" stopColor="rgba(125,211,252,0.35)" />
            <stop offset="100%" stopColor="rgba(224,242,254,0.85)" />
          </linearGradient>
          <radialGradient id="dome-grad" cx="38%" cy="30%" r="80%">
            <stop offset="0%" stopColor="#25304A" />
            <stop offset="100%" stopColor="#151C2C" />
          </radialGradient>
          <radialGradient id="window-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(245,158,11,0.45)" />
            <stop offset="100%" stopColor="rgba(245,158,11,0)" />
          </radialGradient>
          <radialGradient id="bio-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(245,158,11,0.40)" />
            <stop offset="100%" stopColor="rgba(245,158,11,0)" />
          </radialGradient>
          <radialGradient id="relay-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(245,158,11,0.5)" />
            <stop offset="100%" stopColor="rgba(245,158,11,0)" />
          </radialGradient>
          <radialGradient id="astro-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(252,211,77,0.30)" />
            <stop offset="100%" stopColor="rgba(252,211,77,0)" />
          </radialGradient>
          <radialGradient id="sector-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(56,189,248,0.14)" />
            <stop offset="100%" stopColor="rgba(56,189,248,0)" />
          </radialGradient>
          <radialGradient id="fog-bank" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(148,163,184,0.07)" />
            <stop offset="70%" stopColor="rgba(125,211,252,0.03)" />
            <stop offset="100%" stopColor="rgba(125,211,252,0)" />
          </radialGradient>
          <radialGradient id="dome-flash" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(56,189,248,0.55)" />
            <stop offset="100%" stopColor="rgba(56,189,248,0)" />
          </radialGradient>
          <radialGradient id="dome-flash-amber" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(245,158,11,0.55)" />
            <stop offset="100%" stopColor="rgba(245,158,11,0)" />
          </radialGradient>
          <radialGradient id="dome-flash-violet" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(167,139,250,0.55)" />
            <stop offset="100%" stopColor="rgba(167,139,250,0)" />
          </radialGradient>
        </defs>

        {/* (a) Tiefer Sternenhimmel */}
        <rect x="0" y="0" width="1440" height="900" fill="url(#sky-grad)" />

        {/* (b) Diagonale Milchstrasse — im calm fast unsichtbar */}
        <g transform="rotate(-24 720 380)" opacity={calm ? 0.3 : 1}>
          <rect x={-180} y={220} width={1800} height={150} fill="url(#milky-a)" />
          <rect x={-180} y={330} width={1800} height={90} fill="url(#milky-b)" />
        </g>

        {/* Sterne — Raster, deterministisch; vivid funkelt */}
        {stars.map((s, i) =>
          vivid ? (
            <motion.circle
              key={`star-${i}`}
              cx={s.x}
              cy={s.y}
              r={s.r}
              fill={s.color}
              initial={false}
              animate={{ opacity: [s.o * 0.55, s.o, s.o * 0.55] }}
              transition={{
                duration: 2.2 + (i % 5) * 0.8,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: s.tw,
              }}
            />
          ) : (
            <circle
              key={`star-${i}`}
              cx={s.x}
              cy={s.y}
              r={s.r}
              fill={s.color}
              opacity={starOpacity(s)}
            />
          ),
        )}

        {/* (h) Konstellationen: kartierte Sektoren als Sternbilder am Himmel */}
        {discoveredSectors.map((card) => {
          const region = SKY_REGIONS[card.id];
          const pts = projectSector(card);
          const points = pts.map(([x, y]) => `${x},${y}`).join(' ');
          return (
            <g key={`sector-${card.id}`}>
              <ellipse
                cx={region.x + region.w / 2}
                cy={region.y + region.h / 2}
                rx={region.w * 0.72}
                ry={region.h * 0.85}
                fill="url(#sector-glow)"
              />
              {calm ? (
                <>
                  <polyline
                    points={points}
                    fill="none"
                    stroke="rgba(56,189,248,0.6)"
                    strokeWidth={1.1}
                  />
                  {pts.map(([x, y], i) => (
                    <circle key={`s-${i}`} cx={x} cy={y} r={1.7} fill="#7DD3FC" opacity={0.65} />
                  ))}
                </>
              ) : (
                <>
                  <motion.polyline
                    points={points}
                    fill="none"
                    stroke="rgba(56,189,248,0.7)"
                    strokeWidth={1.2}
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ duration: vivid ? 1.1 : 0.8, ease: 'easeOut' }}
                  />
                  {pts.map(([x, y], i) =>
                    vivid ? (
                      <motion.circle
                        key={`s-${i}`}
                        cx={x}
                        cy={y}
                        r={1.9}
                        fill="#7DD3FC"
                        initial={false}
                        animate={{ opacity: [0.55, 0.95, 0.55] }}
                        transition={{
                          duration: 2.4,
                          repeat: Infinity,
                          ease: 'easeInOut',
                          delay: i * 0.3,
                        }}
                      />
                    ) : (
                      <motion.circle
                        key={`s-${i}`}
                        cx={x}
                        cy={y}
                        r={1.8}
                        fill="#7DD3FC"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 0.9 }}
                        transition={{ delay: 0.15 + i * 0.07, duration: 0.4 }}
                      />
                    ),
                  )}
                </>
              )}
            </g>
          );
        })}

        {/* Nicht kartierte Sektoren: nur im vivid ganz schwache Andeutungspunkte */}
        {vivid &&
          hiddenSectors.flatMap((card) =>
            projectSector(card).map(([x, y], i) => (
              <circle
                key={`hint-${card.id}-${i}`}
                cx={x}
                cy={y}
                r={0.9}
                fill="#94A3B8"
                opacity={0.12}
              />
            )),
          )}

        {/* (i) Sternschnuppen nur im vivid-Modus */}
        {vivid &&
          SHOOTING_STARS.map((m, i) => {
            const dx = m.to[0] - m.from[0];
            const dy = m.to[1] - m.from[1];
            const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
            return (
              <motion.g
                key={`meteor-${i}`}
                initial={{ x: m.from[0], y: m.from[1], opacity: 0 }}
                animate={{
                  x: [m.from[0], m.to[0], m.to[0], m.to[0]],
                  y: [m.from[1], m.to[1], m.to[1], m.to[1]],
                  opacity: [0, 1, 0, 0],
                }}
                transition={{
                  duration: m.dur,
                  times: [0, 0.08, 0.16, 1],
                  repeat: Infinity,
                  ease: 'linear',
                  delay: m.delay,
                }}
              >
                <g transform={`rotate(${angle})`}>
                  <rect x={0} y={-1} width={150} height={2} rx={1} fill="url(#meteor-grad)" />
                  <circle cx={150} cy={0} r={2.2} fill="#E0F2FE" />
                </g>
              </motion.g>
            );
          })}

        {/* (c) Drei gestaffelte Bergketten mit Nebel-Gradienten */}
        <path
          d="M0 640 Q80 600 160 548 Q240 570 320 536 Q400 505 480 550 Q560 590 640 560 Q720 535 800 556 Q880 578 960 542 Q1040 508 1120 552 Q1200 588 1280 556 Q1360 530 1440 560 L1440 900 L0 900 Z"
          fill="#101A2C"
        />
        <rect x="0" y="520" width="1440" height="100" fill="url(#horizon-fog)" />
        <path
          d="M0 700 Q120 660 240 688 Q360 712 480 676 Q560 652 640 690 Q720 716 800 678 Q880 646 960 688 Q1040 715 1120 680 Q1240 640 1320 684 Q1380 706 1440 678 L1440 900 L0 900 Z"
          fill="#0C1322"
        />
        <rect x="0" y="636" width="1440" height="90" fill="url(#horizon-fog)" opacity="0.7" />

        {/* (j) Driftende Nebelschwaeden entlang der Kette — nie in calm */}
        {!calm &&
          FOG_BANKS.map((b, i) => (
            <motion.ellipse
              key={`bank-${i}`}
              cx={b.cx}
              cy={b.cy}
              rx={b.rx}
              ry={b.ry}
              fill="url(#fog-bank)"
              initial={false}
              animate={{ x: [0, b.dx, 0], y: [0, -b.ry * 0.25, 0] }}
              transition={{
                duration: b.dur,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: i * 6,
              }}
            />
          ))}

        <path
          d="M0 780 Q90 742 180 764 Q280 788 360 752 Q450 714 540 752 Q598 776 668 690 Q700 600 720 562 Q740 600 772 690 Q826 762 900 752 Q990 712 1080 750 Q1170 786 1260 748 Q1350 712 1440 756 L1440 900 L0 900 Z"
          fill="#080D16"
        />

        {/* (g) Biosphaeren-Kuppel am Fuss des Bergs — waechst mit der Stufe */}
        <ellipse cx={300} cy={812} rx={62} ry={12} fill="rgba(148,163,184,0.09)" />
        {bio >= 1 && (
          <path
            d="M240 812 A60 54 0 0 1 360 812"
            fill="none"
            stroke="rgba(148,163,184,0.4)"
            strokeWidth={1.6}
          />
        )}
        {bio >= 2 && (
          <>
            <path d="M240 812 A60 54 0 0 1 360 812 Z" fill="rgba(56,189,248,0.10)" />
            <path d="M240 812 A60 54 0 0 1 360 812 Z" fill="none" stroke="rgba(56,189,248,0.35)" strokeWidth={1} />
            <line x1={270} y1={812} x2={282} y2={780} stroke="rgba(125,211,252,0.22)" strokeWidth={1} />
            <line x1={300} y1={812} x2={300} y2={758} stroke="rgba(125,211,252,0.22)" strokeWidth={1} />
            <line x1={330} y1={812} x2={318} y2={780} stroke="rgba(125,211,252,0.22)" strokeWidth={1} />
          </>
        )}
        {bio >= 3 &&
          (vivid ? (
            <motion.ellipse
              cx={300}
              cy={800}
              rx={72}
              ry={46}
              fill="url(#bio-glow)"
              initial={false}
              animate={{ opacity: [0.55, 1, 0.55] }}
              transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
            />
          ) : (
            <ellipse cx={300} cy={800} rx={72} ry={46} fill="url(#bio-glow)" opacity={0.8} />
          ))}
        {bio >= 3 && (
          <circle cx={300} cy={806} r={4.5} fill="#FBBF24" opacity={calm ? 0.55 : 0.9} />
        )}

        {/* (e) Astrolabium auf einem Felspodest neben dem Observatorium */}
        <path d="M513 770 L525 660 L565 660 L577 770 Z" fill="#0D1526" />
        <line x1={518} y1={672} x2={572} y2={672} stroke="rgba(148,163,184,0.16)" strokeWidth={1} />
        {astro >= 1 && (
          <>
            {astro >= 3 && (
              (vivid ? (
                <motion.ellipse
                  cx={545}
                  cy={636}
                  rx={48}
                  ry={48}
                  fill="url(#astro-glow)"
                  initial={false}
                  animate={{ opacity: [0.5, 0.95, 0.5] }}
                  transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                />
              ) : (
                <ellipse cx={545} cy={636} rx={48} ry={48} fill="url(#astro-glow)" opacity={0.8} />
              ))
            )}
            {calm ? (
              <g>
                <circle
                  cx={545}
                  cy={636}
                  r={24}
                  fill="none"
                  stroke="rgba(56,189,248,0.6)"
                  strokeWidth={1.6}
                />
                <circle cx={545} cy={612} r={2} fill="#7DD3FC" opacity={0.9} />
                {astro >= 2 && (
                  <>
                    <ellipse
                      cx={545}
                      cy={636}
                      rx={32}
                      ry={11}
                      fill="none"
                      stroke="rgba(125,211,252,0.4)"
                      strokeWidth={1}
                      transform="rotate(-24 545 636)"
                    />
                    <path
                      d="M525 646 A24 24 0 0 1 545 612"
                      fill="none"
                      stroke="#FCD34D"
                      strokeWidth={2}
                      opacity={0.85}
                    />
                    <circle cx={563} cy={630} r={2.2} fill="#FCD34D" opacity={0.9} />
                  </>
                )}
                {astro >= 3 && (
                  <circle
                    cx={545}
                    cy={636}
                    r={30}
                    fill="none"
                    stroke="rgba(252,211,77,0.5)"
                    strokeWidth={1}
                  />
                )}
              </g>
            ) : (
              <motion.g
                style={{ originX: '545px', originY: '636px' }}
                animate={{ rotate: 360 }}
                transition={{
                  duration: vivid ? 20 : 32,
                  repeat: Infinity,
                  ease: 'linear',
                }}
              >
                <circle
                  cx={545}
                  cy={636}
                  r={24}
                  fill="none"
                  stroke="rgba(56,189,248,0.6)"
                  strokeWidth={1.6}
                />
                <circle cx={545} cy={612} r={2} fill="#7DD3FC" opacity={0.9} />
                {astro >= 2 && (
                  <>
                    <ellipse
                      cx={545}
                      cy={636}
                      rx={32}
                      ry={11}
                      fill="none"
                      stroke="rgba(125,211,252,0.4)"
                      strokeWidth={1}
                      transform="rotate(-24 545 636)"
                    />
                    <path
                      d="M525 646 A24 24 0 0 1 545 612"
                      fill="none"
                      stroke="#FCD34D"
                      strokeWidth={2}
                      opacity={0.85}
                    />
                    <circle cx={563} cy={630} r={2.2} fill="#FCD34D" opacity={0.9} />
                  </>
                )}
                {astro >= 3 && (
                  <circle
                    cx={545}
                    cy={636}
                    r={30}
                    fill="none"
                    stroke="rgba(252,211,77,0.5)"
                    strokeWidth={1}
                  />
                )}
              </motion.g>
            )}
          </>
        )}

        {/* (f) Relais-Turm am Hang — Mast, Parabolspiegel, Empfangs-Pulslicht */}
        {relay >= 1 && (
          <g>
            <line
              x1={1058}
              y1={756}
              x2={1058}
              y2={644}
              stroke="#243044"
              strokeWidth={5}
              strokeLinecap="round"
            />
            <line x1={1046} y1={690} x2={1070} y2={690} stroke="#243044" strokeWidth={2} />
            {relay >= 2 && (
              <path
                d="M1036 652 Q1058 634 1080 652 Q1058 664 1036 652 Z"
                fill="#243044"
                stroke="rgba(56,189,248,0.4)"
                strokeWidth={1}
              />
            )}
            {relay >= 3 && (
              <>
                <ellipse cx={1058} cy={632} rx={15} ry={15} fill="url(#relay-glow)" opacity={0.7} />
                {calm ? (
                  <circle cx={1058} cy={632} r={3} fill="#F59E0B" opacity={0.7} />
                ) : (
                  <motion.circle
                    cx={1058}
                    cy={632}
                    r={3}
                    fill="#F59E0B"
                    initial={false}
                    animate={{ opacity: [1, vivid ? 0.15 : 0.35, 1] }}
                    transition={{
                      duration: vivid ? 1.4 : 2.8,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                  />
                )}
              </>
            )}
          </g>
        )}

        {/* (d) Detail-Observatorium auf dem Zentralgipfel */}
        <g>
          {/* Fundament im Fels */}
          <path d="M636 585 L804 585 L818 614 L622 614 Z" fill="#131B29" />
          {/* Massives Sockelgebaeude mit warm beleuchteten Fenstern */}
          <path
            d="M648 585 L660 470 L780 470 L792 585 Z"
            fill="#1A2234"
            stroke="rgba(148,163,184,0.22)"
            strokeWidth={1}
          />
          <line x1={656} y1={490} x2={784} y2={490} stroke="rgba(148,163,184,0.14)" strokeWidth={1} />
          {WINDOW_XS.map((wx) => (
            <g key={`win-${wx}`}>
              <ellipse
                cx={wx + 7}
                cy={516}
                rx={24}
                ry={30}
                fill="url(#window-glow)"
                opacity={windowGlowOpacity}
              />
              <rect
                x={wx}
                y={505}
                width={14}
                height={22}
                rx={2}
                fill="#F59E0B"
                opacity={windowOpacity}
              />
            </g>
          ))}
          {/* Kuppel mit Meridianlinien */}
          <path d="M656 470 A64 62 0 0 1 784 470 Z" fill="url(#dome-grad)" stroke="rgba(148,163,184,0.28)" strokeWidth={1} />
          <path d="M664 468 A56 54 0 0 1 776 468" fill="none" stroke="rgba(148,163,184,0.16)" strokeWidth={1} />
          <path d="M720 470 L720 408" stroke="rgba(148,163,184,0.2)" strokeWidth={1} />
          <path d="M686 467 Q696 430 718 409" fill="none" stroke="rgba(148,163,184,0.2)" strokeWidth={1} />
          <path d="M754 467 Q744 430 722 409" fill="none" stroke="rgba(148,163,184,0.2)" strokeWidth={1} />
          {/* Kuppelschlit (geneigte Oeffnung) */}
          <rect
            x={713}
            y={404}
            width={14}
            height={64}
            fill="#0B0F17"
            transform="rotate(-18 720 455)"
          />
        </g>

        {/* Teleskop-Tubus + Lichtkegel — schwenkt sanft, calm bleibt starr */}
        {tele >= 1 &&
          (calm ? (
            <g transform={`rotate(${DOME_BASE_ROTATION} ${DOME_PIVOT_X} ${DOME_PIVOT_Y})`}>
              <polygon
                points="720,338 570,66 860,104"
                fill={tele >= 3 ? 'url(#cone-grad-strong)' : 'url(#cone-grad)'}
                opacity={coneOpacity}
              />
              <rect
                x={712}
                y={338}
                width={16}
                height={120}
                rx={5}
                fill="#243044"
                stroke="rgba(56,189,248,0.45)"
                strokeWidth={1}
              />
              <rect x={709} y={334} width={22} height={7} rx={3} fill="#38BDF8" opacity={0.55} />
              {tele >= 2 && (
                <>
                  <path
                    d="M708 250 L732 250 M720 238 L720 262"
                    stroke="rgba(125,211,252,0.65)"
                    strokeWidth={1}
                  />
                  <circle cx={720} cy={170} r={9} fill="none" stroke="rgba(125,211,252,0.4)" strokeWidth={1} />
                  <circle cx={720} cy={95} r={5} fill="none" stroke="rgba(125,211,252,0.5)" strokeWidth={1} />
                </>
              )}
              {tele >= 3 &&
                DEEP_FIELD_STARS.map(([sx, sy, sr], i) => (
                  <g key={`deep-${i}`}>
                    <circle cx={sx} cy={sy} r={sr * 3} fill="rgba(224,242,254,0.10)" />
                    <circle cx={sx} cy={sy} r={sr} fill="#E0F2FE" opacity={0.95} />
                  </g>
                ))}
            </g>
          ) : (
            <motion.g
              style={{ originX: `${DOME_PIVOT_X}px`, originY: `${DOME_PIVOT_Y}px` }}
              initial={false}
              animate={domeRotation}
              transition={{ duration: vivid ? 11 : 18, repeat: Infinity, ease: 'easeInOut' }}
            >
              {vivid ? (
                <motion.polygon
                  points="720,338 570,66 860,104"
                  fill={tele >= 3 ? 'url(#cone-grad-strong)' : 'url(#cone-grad)'}
                  initial={false}
                  animate={{ opacity: [coneOpacity * 0.7, coneOpacity, coneOpacity * 0.7] }}
                  transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
                />
              ) : (
                <polygon
                  points="720,338 570,66 860,104"
                  fill={tele >= 3 ? 'url(#cone-grad-strong)' : 'url(#cone-grad)'}
                  opacity={coneOpacity}
                />
              )}
              <rect
                x={712}
                y={338}
                width={16}
                height={120}
                rx={5}
                fill="#243044"
                stroke="rgba(56,189,248,0.45)"
                strokeWidth={1}
              />
              <rect x={709} y={334} width={22} height={7} rx={3} fill="#38BDF8" opacity={0.55} />
              {tele >= 2 && (
                <>
                  <path
                    d="M708 250 L732 250 M720 238 L720 262"
                    stroke="rgba(125,211,252,0.65)"
                    strokeWidth={1}
                  />
                  <circle cx={720} cy={170} r={9} fill="none" stroke="rgba(125,211,252,0.4)" strokeWidth={1} />
                  <circle cx={720} cy={95} r={5} fill="none" stroke="rgba(125,211,252,0.5)" strokeWidth={1} />
                </>
              )}
              {tele >= 3 &&
                DEEP_FIELD_STARS.map(([sx, sy, sr], i) => (
                  <g key={`deep-${i}`}>
                    <circle cx={sx} cy={sy} r={sr * 3} fill="rgba(224,242,254,0.10)" />
                    <circle cx={sx} cy={sy} r={sr} fill="#E0F2FE" opacity={0.95} />
                  </g>
                ))}
            </motion.g>
          ))}

        {/* (k) Energie-Puls — balanced: weicher Fenster-Impuls */}
        {pulse && mode === 'balanced' && (
          <motion.ellipse
            key={`pulse-${pulse.key}`}
            cx={720}
            cy={516}
            rx={150}
            ry={80}
            fill={pulseFlashFill}
            initial={{ opacity: 0.65 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
          />
        )}

        {/* (k) Energie-Puls — vivid: Energie-Welle + Kuppel-Blitz */}
        {pulse && vivid && (
          <g key={`pulse-${pulse.key}`}>
            <motion.path
              d={WAVE_PATH}
              fill="none"
              stroke={pulseGlowStroke}
              strokeWidth={10}
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0.5 }}
              animate={{ pathLength: 1, opacity: 0 }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
            />
            <motion.path
              d={WAVE_PATH}
              fill="none"
              stroke={pulseStroke}
              strokeWidth={2.5}
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0.95 }}
              animate={{ pathLength: 1, opacity: 0 }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
            />
            <motion.ellipse
              cx={720}
              cy={445}
              rx={170}
              ry={115}
              fill={pulseFlashFill}
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 0.9, 0] }}
              transition={{ duration: 0.5, delay: 0.6, times: [0, 0.35, 1], ease: 'easeOut' }}
            />
          </g>
        )}

        {/* (l) Diorama-Relikte — permanent sichtbar, nach allem anderen platziert */}
        <RelicDioramaLayer ownedIds={relicIds} calm={calm} vivid={vivid} />
      </svg>
    </div>
  );
}
