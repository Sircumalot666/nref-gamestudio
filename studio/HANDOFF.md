# Studio Handoff (Max. 40 Zeilen — lebender Kurzstatus)

- **Branch:** `exp/agent-gamejam`
- **Aktuelle Iteration:** 2 („AUSSENPOSTEN")
- **STATUS ITERATION 2: ABGESCHLOSSEN** — Polish-Pass (P1–P4) + Regressions-Fix verifiziert, gesamte Verify-Batterie gegen finalen Bundle-Stand (gamejam-Chunks `1kJKFpRq` thesis / `t3btPA56` full) grün.

## Polish-Pass (diese Sitzung)

- **P1 Float-Leak:** `RewardPing` (shell.tsx) rendert Beträge jetzt als `fmtNum(Math.floor(amount))` — Roh-Floats wie „8.113…" im HUD ausgeschlossen.
- **P2 EaseSwitch:** Untertext läuft mit `min-w-0 flex-1 leading-normal` sauber um; Satz „Heute schwer? Ein Tipp genügt." vollständig sichtbar (DOM-Check: kein horizontales Clipping, scrollH==clientH).
- **P3 Sprachkanonisierung:** Unit-Term „Steine" in `ui/**` = 0 Treffer (Boundary-Regex); QuestPanel zeigt „N Bauteile" bzw. „x/y Bauteile". Verb-Kompositum „Bausteine(n)" bleibt als bewusste Baustellen-Metapher (REQ-GJ-22) erhalten.
- **P4 Schmiede standardmäßig zugeklappt:** kompaktes Kopfband (~62px) mit Summenbadge „· N Bauteile" (gebundene Bauteile offener Gutscheine) + Ticket/Zähler;_expandiert_ mit sichtbarem Schließen-X; Listenkörper intern scrollbar (max-h 300px). Klappzustand lokal im Panel (Startwert immer zu).
- **Regression-Fix (P4-Folge):** Ausbau-Flyout (`expandOverlay`) wurde von Glass-Sibling-Panels begraben (Stacking-Contexts via backdrop-blur, DOM-Reihenfolge gewinnt) → Klick-Interception auf Bauen-Buttons (elementFromPoint wies Expedition-`<p>` als Fanglayer nach). Fix: Ausbau als Inline-Akkordeon (Overlay-Muster entfernt); rechte Spalte Endkante **810px ≤ 850** @900-Viewport.

## Verify-Batterie (finaler Stand)

`tsc --noEmit` 0 Fehler · Vitest gamejam **19 Dateien / 72 Tests** · Vitest gesamt **28 Dateien / 204 Tests** · `npm run build` grün (gamejam-Chunk 147,07 kB / gzip 44,36 kB) · Emoji-Scan **0 Treffer** · Playwright Thesis-Gate **15/15** (Build-Override `VITE_APP_MODE=thesis`; `.env.local` unangetastet).

## Full-E2E (scripts/qa-iter2-shots.mjs, Port 4174)

Blitz-Feedback **207 ms** (Ertrag +5) · 2 Aufgaben angelegt/abgehakt, Notices 2/2 · Modulkauf: Antenne 50 → angedockt ✔ · Leichter Tag exakt symmetrisch: Einsatz 6→3→6, Wiederkauf 45→23→45, Untertext enthält „halb" · Chancen-Klartext bei Start UND Ende sichtbar · Schmiede-Zeremonie **1466 ms**, Coupon in der Tasche (Expand-Guard öffnet zugeklapptes Panel automatisch) · **0 Konsolen-/Seitenfehler** · 75 Kern-Taps → 62 Bauteile.

## Artefakte

- `tests/e2e/screenshots/iter2-start.png` · `iter2-active.png` · `iter2-forge.png` (alle drei frisch gegen finalen Full-Dist, 16:13 Ortszeit).
- Mini-DOM-Checks: Spaltenende 810 ≤ 850 ✔ · Ausbau-Badge ganzzahlig („0 Bauteile") ✔ · EaseSwitch-Untertext ungekürzt ✔ · Unit-„Steine" 0 ✔.

## Übergabe / Nächste Iteration

- **Debatten-Konsens (DEBATE.md Runde 3) = Input Iteration 3** — Spez-Intake dort fortsetzen.
- Infra-Vermerk: Agent-Mesh heute zeitweise instabil; Deputy-Muster (General-Agent führt stellvertretend aus, Rollen-Inhaber lesen quer) hat sich bewährt und ist dokumentiert.

## Hartregeln (ungebrochen)

Thesis unberührt · alles isoliert in `src/gamejam/` · Schwellen nur in `jamParameters.ts` · `// @req REQ-GJ-nn` Pflicht · NREF-Verbote (Strafe/Verfall/Streaks/Ranking/Prestige/opake Quoten) · keine Emojis.
