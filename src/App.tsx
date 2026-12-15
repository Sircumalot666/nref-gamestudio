// @req REQ-REI-01
// @req REQ-ZIEL-01
// @req REQ-FOK-01
// @req REQ-ERF-01
// @req REQ-NOT-01
// @req REQ-BEL-04
import { lazy, Suspense } from 'react';
import { motion } from 'framer-motion';
import { TopBar } from './components/TopBar.tsx';
import { FocusStage } from './components/FocusStage.tsx';
import { BrainDumpInbox } from './components/BrainDumpInbox.tsx';
import { EmergencyOverlay } from './components/EmergencyOverlay.tsx';
import { TransparencyDrawer } from './components/TransparencyDrawer.tsx';
import { OverdueStrip } from './components/OverdueStrip.tsx';
import { ActivityStream } from './components/ActivityStream.tsx';
import { RouteSwitcher } from './components/RouteSwitcher.tsx';
import { useSensory, useBuildMode } from './context/SensoryContext.tsx';

// @req NJ-ISOLATION — full-Modus gehoert ab Iteration 1 „NACHTWACHE" dem
// isolierten gamejam-Paket; Laden ausschliesslich als Lazy-Chunk hinter dem
// Mode-Gate. Der thesis-Pfad unten bleibt byteidentisch unberuehrt.
const NightWatch = lazy(() => import('./gamejam/index.tsx'));

function BackgroundLayer() {
  const { profile } = useSensory();

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_-10%,rgba(56,189,248,0.10),transparent_60%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_120%,rgba(167,139,250,0.08),transparent_55%)]" />

      {profile.backgroundAnimation && (
        <motion.div
          className="absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6 }}
        >
          {Array.from({ length: 18 }).map((_, i) => (
            <motion.span
              key={i}
              className="absolute rounded-full bg-[#38BDF8]"
              style={{
                width: 2,
                height: 2,
                left: `${(i * 37) % 100}%`,
                top: `${(i * 53) % 100}%`,
                opacity: 0.18,
              }}
              animate={{
                y: [0, -16, 0],
                opacity: [0.06, 0.22, 0.06],
              }}
              transition={{
                duration: 6 + (i % 5),
                repeat: Infinity,
                ease: 'easeInOut',
                delay: (i % 7) * 0.4,
              }}
            />
          ))}
        </motion.div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// thesis-Modus: exakt das bisherige Layout (v1.0), bit-identisch.
// ---------------------------------------------------------------------------
function ThesisStudioLayout() {
  return (
    <div className="relative min-h-screen bg-[#0B0F17] text-[#F1F5F9]">
      <BackgroundLayer />

      <div className="flex min-h-screen flex-col">
        <TopBar />
        <main className="flex flex-1 items-start justify-center px-4 py-8">
          <div className="w-full max-w-6xl">
            <RouteSwitcher />
            <div className="flex items-start gap-6">
              <FocusStage className="min-w-0 flex-1" />
              <ActivityStream />
            </div>
          </div>
        </main>
      </div>

      <BrainDumpInbox />
      <OverdueStrip />
      <EmergencyOverlay />
      <TransparencyDrawer />
    </div>
  );
}

// ---------------------------------------------------------------------------
// full-Modus: NACHTWACHE (gamejam) als Lazy-Chunk — die Spielwelt IST die App.
// ---------------------------------------------------------------------------
function FullStudioLayout() {
  const { profile, setSensoryMode } = useSensory();
  return (
    <Suspense fallback={<div className="fixed inset-0 bg-[#0B0F17]" />}>
      <NightWatch sense={profile.mode} onSenseChange={setSensoryMode} />
    </Suspense>
  );
}

export default function App() {
  const buildMode = useBuildMode();
  if (buildMode === 'full') {
    return <FullStudioLayout />;
  }
  return <ThesisStudioLayout />;
}
