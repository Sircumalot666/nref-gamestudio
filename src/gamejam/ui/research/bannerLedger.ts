// bannerLedger — UI-seitiges, PERSISTENTES Ledgersystem verworfener Banner-
// Keys (Phase 3, W7): Ein dismissed Key (`rang:<r>` / `kapitel:<id>`) poppt
// NIE erneut, auch nicht nach Reload. Bewusst als UI-Ebene neben dem v4-
// Save gehalten (LocalStorage), weil die Engine-/State-Schicht dieses Ticket
// unangetastet laesst; die Engine-Dedupe-Liste bannerDismissedKeys bleibt
// unberuehrt und unbeschrieben. Robust gegen Privacy-Modi: jeder Zugriff
// faengt Fehler still ab (kein Banner ist wichtiger als jedes Storagen-
// Problem). // @req REQ-GJ-77

const LEDGER_STORAGE_KEY = 'gamejam.ui.banner.dismissed.v1'; // @req REQ-GJ-77

/** Gelesene, valide Keys (Duplikate bereits entfernt). // @req REQ-GJ-77 */
export function loadDismissedBannerKeys(): string[] {
  try {
    const raw = globalThis.localStorage?.getItem(LEDGER_STORAGE_KEY);
    if (raw === undefined || raw === null) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter((item): item is string => typeof item === 'string'))];
  } catch {
    return [];
  }
}

/** Nimmt einen Key dauerhaft ins Ledger auf (idempotent). // @req REQ-GJ-77 */
export function rememberDismissedBannerKey(key: string): void {
  try {
    const current = loadDismissedBannerKeys();
    if (current.includes(key)) return;
    globalThis.localStorage?.setItem(
      LEDGER_STORAGE_KEY,
      JSON.stringify([...current, key]),
    );
  } catch {
    /* Kein Banner ist wichtig genug, um daran zu scheitern. */
  }
}
