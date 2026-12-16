# Studio Handoff (Max. 40 Zeilen — lebender Kurzstatus)

- **STATUS ITERATION 3 „SEELE AN BOORD": ABGESCHLOSSEN** — W1 Ökonomie 94/94 · W2 Canvas-Welt · W3 Panels (Crew-Anker, Relikt-Identität, Ankunftsfeier) · QA-Proxy grün, Shots `iter3-start/active.png` frisch · Verify: tsc 0 · gamejam 95/95 (20 Dateien) · Root 227/227 (29 Dateien) · Build grün (Chunk 162,12 kB / gzip 49,0 kB; `kDL-vfVt` thesis / `D6n1Snwv` full) · Playwright 15/15 (thesis-Override, `.env.local` unangetastet) · `qa-iter3-shots.mjs` grün durch (Ping 179 ms, Bernstein 118 ms, Cluster 4/5, 0 Konsolen-/Seitenfehler).
- **Desync-Fix („Unterwegs" vs. Save `active=null`, 3× repliziert):** Platte-Lesung im Debounce-Fenster (`JamEngine.ts:778`) erntete den Vor-Start-Stand; Fix = synchrone `flushSave()` direkt im Start-Commit (`JamEngine.ts:1714`); Regression `expedition.test.ts:183` (Sofort-Platte → Reload aktiv → Galerie-Heimkehr). Shot-Skript-Injektion bleibt bewusst: skript-only Rückkehrbeschleunigung über den gültigen Save-Pfad, Produktcode unberührt.
- **Branch:** `exp/agent-gamejam`
- **Aktuelle Iteration:** 4 („DIE WELT ERZÄHLT") — Bauauftrag geschnitten, Umsetzung startet
- **STATUS ITERATION 2: ABGESCHLOSSEN** — Polish-Pass (P1–P4) + Regressions-Fix verifiziert, gesamte Verify-Batterie gegen finalen Bundle-Stand (gamejam-Chunks `1kJKFpRq` thesis / `t3btPA56` full) grün.

## Polish-Pass (diese Sitzung)

- **P1 Float-Leak:** `RewardPing` (shell.tsx) rendert Beträge jetzt als `fmtNum(Math.floor(amount))` — Roh-Floats wie „8.113…" im HUD ausgeschlossen.
- **P2 EaseSwitch:** Untertext läuft mit `min-w-0 flex-1 leading-normal` sauber um; Satz „Heute schwer? Ein Tipp genügt." vollständig sichtbar (DOM-Check: kein horizontales Clipping, scrollH==clientH).
- **P3 Sprachkanonisierung:** Unit-Term „Steine" in `ui/**` = 0 Treffer (Boundary-Regex); QuestPanel zeigt „N Bauteile" bzw. „x/y Bauteile". Verb-Kompositum „Bausteine(n)" bleibt als bewusste Baustellen-Metapher (REQ-GJ-22) erhalten.
- **P4 Schmiede standardmäßig zugeklappt:** kompaktes Kopfband (~62px) mit Summenbadge „· N Bauteile" (gebundene Bauteile offener Gutscheine) + Ticket/Zähler;_expandiert_ mit sichtbarem Schließen-X; Listenkörper intern scrollbar (max-h 300px). Klappzustand lokal im Panel (Startwert immer zu).
- **Regression-Fix (P4-Folge):** Ausbau-Flyout (`expandOverlay`) wurde von Glass-Sibling-Panels begraben (Stacking-Contexts via backdrop-blur, DOM-Reihenfolge gewinnt) → Klick-Interception auf Bauen-Buttons (elementFromPoint wies Expedition-`<p>` als Fanglayer nach). Fix: Ausbau als Inline-Akkordeon (Overlay-Muster entfernt); rechte Spalte Endkante **810px ≤ 850** @900-Viewport.

## Verify-Batterie (finaler Stand)

`tsc --noEmit` 0 Fehler · Vitest gamejam **19 Dateien / 72 Tests** · Vitest gesamt **28 Dateien / 204 Tests** · `npm run build` grün (gamejam-Chunk 147,07 kB / gzip 44,36 kB) · Emoji-Scan **0 Treffer** · Playwright Thesis-Gate **15/15** (Build-Override `VITE_APP_MODE=thesis`; `.env.local` unangetastet).

## Iteration 4 — Bauauftrag liegt bereit

- **SPEC ITER 4 (@spec-architect, 2026-12-16):** Bauauftrag in `studio/ITERATIONS.md` — K1 Weltgedächtnis-Engine (Patina-Ledger, Wear-Stufen, Fund-Pickups, Licht-Stufen, Sättigungs-Kaskade, Erst-Zündungs-Fenster, Himmelstempo; REQ-GJ-34..40) · K2 Canvas-Verkörperung (Crew-Körper 2 Posen, Bio-Architektur, Chiaroscuro, Himmelstheater) · K3 Berührungspunkte (Pairing ohne Malus, Fund-Pickup, Meteor-Ansage, Ketten-/Ruhe-Anzeige). Null Ökonomie-Änderung; Schwellen nur in `jamParameters.ts`; Umsetzung K1 → K2/K3 parallel; DoD + neues PRINZIPALEN-AUGE-Gate (Menschlichkeits-Check der iter4-Shots). Quellen: DEBATE-Runde-3-Konsens + RESCUE Optik-Gutachten + RESEARCH EndeavorRx-Verschärfungen.

## Artefakte

- `tests/e2e/screenshots/iter2-start.png` · `iter2-active.png` · `iter2-forge.png` (alle drei frisch gegen finalen Full-Dist, 16:13 Ortszeit).
- Mini-DOM-Checks: Spaltenende 810 ≤ 850 ✔ · Ausbau-Badge ganzzahlig („0 Bauteile") ✔ · EaseSwitch-Untertext ungekürzt ✔ · Unit-„Steine" 0 ✔.

## Übergabe / Nächste Iteration

- **Debatten-Konsens „Die Welt erzählt" (DEBATE.md, Runden 1–3) = Input Iteration 4** — 7 Ziffern Tabu; Spez in ITERATIONS.md abgeschnitten.
- **RESCUE_REPORT.md (@projekt-retter, 2026-12-15):** Live-Playtest full-Dist (:4174) grün (0 Fehler, Juice 4,4× Ambient <0,5 s) — Warmth-Durchschnitt 4,8/10. Top-3-Hebel: (1) sichtbarer +N-Ping beim echten Aufgaben-Abschluss (S, TaskChips/shell.tsx), (2) Crew-Namen sichtbar machen (M, crewLife/StationLayer), (3) Relikt-Identität statt Rang-Labels (S-M, expedition.ts/ExpeditionPanel). NREF- und Konsens-konform — Details + Zitate in studio/RESCUE_REPORT.md.
- **Freigabe Iteration 3 (@adhs-advocate, 2026-12-15):** FREIGEBEN MIT AUFLAGEN (5) — Rettungsplan NREF- und Runde-3-konform, keine Druck-Schiene; wichtigste Auflage: +N-Ping zeigt echten Gesamtlohn inkl. Meilenstein-Bonus, Optik „Blitz 5 vs. Fokus 1" darf echte Arbeit optisch nie abwerten. Gutachten-Block: studio/RESCUE_REPORT.md.
- **RX-Analyse EndeavorRx (@adhs-advocate, 2026-12-16):** Blaupause-Analyse in studio/RESEARCH.md — Iter-4-Konsens GESTÄRKT (Session-Dämpfer = Treibstoff-Validation, Erst-Zündung = Anti-Hyperfokus); 2 Verschärfungen fürs Spez-Intake: Sättigungs-Kaskade am Wear-Budget, Erst-Zündungs-Fenster 1/Tag ab Dämmerung. Konsens lebt in DEBATE.md.
- Infra-Vermerk: Agent-Mesh heute zeitweise instabil; Deputy-Muster (General-Agent führt stellvertretend aus, Rollen-Inhaber lesen quer) hat sich bewährt und ist dokumentiert.

## Hartregeln (ungebrochen)

Thesis unberührt · alles isoliert in `src/gamejam/` · Schwellen nur in `jamParameters.ts` · `// @req REQ-GJ-nn` Pflicht · NREF-Verbote (Strafe/Verfall/Streaks/Ranking/Prestige/opake Quoten) · keine Emojis.
