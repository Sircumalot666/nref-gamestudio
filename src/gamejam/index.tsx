// Public Surface des gamejam-Paketes. Das Mode-Gate (VITE_APP_MODE) sitzt
// bewusst IM HOST (App.tsx) — dieses Modul kennt seinen Modus nicht.
// @req NJ-ISOLATION

import { JamRoot, type JamRootProps } from './JamRoot.tsx';

export default function JamEntry(props: JamRootProps) {
  return <JamRoot {...props} />;
}

export { JamRoot };
export type { JamRootProps };
