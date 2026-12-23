---
description: Startet Stufe 2 von Aether-Chronik (15-Karten-Deckbuilder, 3-Slot-Kampf-Engine & Boss 1-4)
agent: studio-lead
---
Starte **Stufe 2** von Aether-Chronik gemaess `studio/GAME_VISION.md` (Abschnitte 5 und 6). Voraussetzung: Stufe 1 ist in `studio/HANDOFF.md` als abgeschlossen vermerkt.

Fuehre die Etappen strikt sequenziell aus und pruefe nach jedem Subagenten selbst die Disk-Wahrheit:
1. **Spec (`studio-lead`):** Dokumentiere `REQ-TCG-09..16` kompakt in `studio/ITERATIONS.md`.
2. **Engine (`tcg-engine`):**
   - Baue die reine, deterministische Kampf- und Deckbau-Engine in `src/gamejam/engine/tcg/` (`deck.ts`, `combat.ts`, `bossAi.ts`): 15-Karten-Validierung (max. 2x C/R/E, 1x L, max. 2 Legendaries, max. 2 Fraktionen + Neutral), 4 Startkarten + selektiver 1x-Mulligan, Energie 2->7 + bis zu 2 Reserve-Energie, 3 Slots pro Seite (Links/Mitte/Rechts), 25 Spieler-HP + Ruestung, alle 5 Schluesselwoerter (`Waechter`, `Durchschlag`, `Kaskade`, `Aura`, `Echo`), 100 % Boss-Intent-Telegraphing und Boss 1-4 (`Schrott-Waechter` 24 HP, `Schwarm-Mutter` 30 HP, `Aegis-Koloss` 36 HP, `Chrono-Stoerer` 42 HP) samt Erst-Sieg-Belohnungen und 2-Zeilen-Niederlagen-Analyse.
   - Vitest-Tests inkl. 10.000-Haende-Check (Turn-1-Brick-Rate < 2 %), Starter-Deck-Sieg gegen Boss 1, aller 5 Schluesselwoerter und deterministischer Boss-Zuege.
3. **UI (`tcg-ui`):**
   - Erweitere `Deck & Album` um den vollwertigen 15-Karten-Deckbuilder (Deck-Liste, Kurven-Balken, Fraktions-/Legendaries-Check, 1-Klick-Wechsel zwischen Decks).
   - Ersetze den Arena-Platzhalter durch die vollstaendige `ArenaView.tsx`: Boss-Leiter (Boss 1-4), 3-Slot-Spielfeld mit klarer Positionierungs- und Aura-Anzeige, sichtbare Boss-Intents, Energie- + Reserve-Energie-Kristalle, spielbare Handkarten mit Ziel-/Slot-Wahl, knackige Kampf-Cues (in `calm` still), Sieg-Belohnung und straffreier Niederlagen-Screen mit 2-Zeilen-Kontertipp + Direkt-Knopf in den Deckbuilder.
4. **Abnahme (`qa-gate`):**
   - Volle Pruefbatterie inkl. `cockpit-core.spec.ts`, `tcg-stage1.spec.ts` und neuer `tests/e2e/tcg-stage2.spec.ts` (Deck umbauen & speichern -> Boss 1 mit Starter-Deck spielen -> Boss-Intent sichtbar -> Sieg & Erst-Sieg-Belohnung verbucht -> Reload-Persistenz -> Screenshots).
   - Thesis-15/15-Gate via `dist-thesis` + Preview auf `:4173` SHA-256-verifiziert.
5. **Abschluss (`studio-lead`):** `studio/HANDOFF.md` aktualisieren und Stufe-2-Playtest uebergeben.
