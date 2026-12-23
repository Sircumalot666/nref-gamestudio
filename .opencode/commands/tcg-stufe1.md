---
description: Startet Stufe 1 von Aether-Chronik (Oekonomie-Bruecke, 60-Karten-Set, Booster-Ritual, Haendler & Album)
agent: studio-lead
---
Starte **Stufe 1** von Aether-Chronik gemaess `studio/GAME_VISION.md` (Abschnitte 2, 3, 4 und 6).

Fuehre die Etappen strikt sequenziell aus und pruefe nach JEDEM Subagenten selbst die Disk-Wahrheit:
1. **Spec (`studio-lead`):** Dokumentiere `REQ-TCG-01..08` kompakt in `studio/ITERATIONS.md`.
2. **Engine (`tcg-engine`):**
   - Lege das komplette 60-Karten-Kernset (24 C, 18 R, 12 E, 6 L; 3 Fraktionen Bastion/Kaskade/Schwarm a 18 + 6 Neutral; strikt nach Vanilla-Budget `2*Kosten+2` und NWO-Textlimit), Starter-Deck (15 Karten), Oekonomie-, Pack-, Pity-, Craft- und Haendler-Parameter in `src/gamejam/config/jamParameters.ts` an.
   - Baue die reine, deterministische Engine unter `src/gamejam/engine/tcg/` (`economy.ts`, `packs.ts`, `collection.ts`, `merchant.ts`) inklusive additivem `tcg`-Zweig in `gamejam.venture.v4`, Kalender-zu-Marken-Kopplung (20 M / 15 Min., +20 Auftakt, +20 Takt + 15 Staub, +30 Split + 10 Staub, Leitstern-Etappe -> Prismatic, 240-Min.-Deckel -> Staub + Puffer-Zellen, Leichter Tag -> exakt 1x 55-M-Einstiegs-Pack) und umfassender Vitest-Tests (inkl. Anti-Arbitrage-, Pity-, Duplikatschutz- und Zero-Reset-Pruefung).
3. **UI (`tcg-ui`):**
   - Dock auf die 5 neuen Tabs umstellen (`Cockpit`, `Booster`, `Deck & Album`, `Arena`, `Haendler`; `Arena` ehrlich als "Folgt in Stufe 2" markiert, keine Attrappe) und TopBar (<= 52 px) auf Marken, Staub, Siegelring X/5, Sammlung X/60, Switch `Cockpit | Spiel`, Leichter Tag, Reiz-Modus und 1 Audio-Button bringen.
   - Das bestehende Ein-Seiten-Cockpit schuetzen und dort die neue Marken-/Booster-Fortschrittsvorschau sauber einblenden.
   - Baue `src/gamejam/ui/tcg/`: `CardFrame.tsx` (scharfe SVG/CSS-Sammelkarte mit Foil-Sheen), `BoosterView.tsx` (3 Pack-Stufen, transparente Pity- und Siegelring-Anzeige, 3-Sekunden-Ritual mit Ziehschnitt/Hover-Glow/3D-Flip + immer klickbarem `Alle aufdecken`, skaliert fuer `calm`/`balanced`/`vivid`), `MerchantView.tsx` (3 rotierende 0-RNG-Einzelkarten + Staub-Crafting) und `AlbumView.tsx` (Sammelalbum im `Deck & Album`-Tab mit Fraktions- & Seltenheitsfiltern). Audio-Cues ueber zentrales `JamAudio`.
4. **Abnahme (`qa-gate`):**
   - Volle Pruefbatterie inkl. `cockpit-core.spec.ts` (beweist intaktes Cockpit) + neuer `tests/e2e/tcg-stage1.spec.ts` (60-Min.-Quest im Cockpit -> Marken-Buchung -> Pack #1 aufreissen mit garantierter Epic -> `Alle aufdecken` -> 55-M-Leichter-Tag-Limit -> Haendler-Kauf -> Reload-Persistenz -> `calm` vs. `vivid` Screenshots).
   - Thesis-15/15-Gate via `dist-thesis` + Preview auf `:4173` SHA-256-verifiziert.
5. **Abschluss (`studio-lead`):** Aktualisiere `studio/HANDOFF.md` (<= 40 Zeilen) und gib dem Nutzer den kompakten Bericht fuer seinen Stufe-1-Playtest.
