---
description: Startet Stufe 3 von Aether-Chronik (Boss 5-6, Welle II, Siegel-Modus, Meilensteine, Rueckblick & Politur)
agent: studio-lead
---
Starte **Stufe 3** von Aether-Chronik gemaess `studio/GAME_VISION.md` (Abschnitte 4, 5 und 6). Voraussetzung: Stufe 2 ist in `studio/HANDOFF.md` als abgeschlossen vermerkt.

Fuehre die Etappen strikt sequenziell aus und pruefe nach jedem Subagenten selbst die Disk-Wahrheit:
1. **Spec (`studio-lead`):** Dokumentiere `REQ-TCG-17..23` kompakt in `studio/ITERATIONS.md`.
2. **Engine (`tcg-engine`):**
   - Boss 5 (`Spiegel-Konstrukt` 48 HP -> schaltet Welle II mit 24 Zusatzkarten / 42 Kopien frei) und Boss 6 (`Aether-Architekt` 56 HP, 2 Phasen: Bastion -> Kaskaden-Sturm ab 28 HP -> Legendäre Wildcard + Siegel-Modus frei).
   - 3 optionale Herausforderungs-Siegel (`Stahlhaut`, `Fruehsturm`, `Schmaler Start`) mit kosmetischer Prismatik-Foil-Rahmen-Freischaltung fuer Karten des siegreichen Decks.
   - Sammelalbum-Meilensteine (20/40/60 + komplette Fraktionen -> Kartenruecken, Brett-Stile, einmalige Staub-Schuebe), taegliches Boss-Kopfgeld (+25 Staub, 1x/Tag) sowie Anbindung der TCG-Erfolge (Packs, Sammlung, besiegte Bosse, Siegel) an `computeRecapStats` fuer das Cockpit-`Rueckblick`-Modal.
   - Umfassende Vitest-Tests fuer alle Endspiel-Regeln, Idempotenz und Save-Additivitaet.
3. **UI (`tcg-ui`):**
   - Boss 5-6 inkl. 2-Phasen-Anzeige in `ArenaView.tsx`, Siegel-Auswahl (1-3 Siegel), taegliches Kopfgeld-Banner.
   - Meilenstein-Leiste und Kartenruecken-/Brett-Stil-Wahl in `AlbumView.tsx`, kosmetische Prismatik-Foil-Rahmen in `CardFrame.tsx`.
   - TCG-Erfolgskarten im bestehenden Cockpit-`Rueckblick`-Modal.
   - Audio- und Foil-Feinschliff ueber alle 3 Reiz-Modi (`calm` / `balanced` / `vivid`).
4. **Abnahme (`qa-gate`):**
   - Volle Pruefbatterie inkl. `cockpit-core.spec.ts` + `tcg-stage1/2/3.spec.ts`, Thesis-15/15-Gate via `dist-thesis`, Glyphen-Audit 0, Preview auf `:4173` SHA-256-verifiziert, ehrliche Spielgefuehl-Abschlussbewertung.
5. **Abschluss (`studio-lead`):** `studio/HANDOFF.md` aktualisieren und dem Nutzer das komplette Spiel zum Playtest uebergeben.
