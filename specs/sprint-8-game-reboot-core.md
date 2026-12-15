# Sprint 8 – Game Reboot: Fühlbares Sci-Fi-Spiel im `full`-Modus

> Verbindlicher Akzeptanz- und Spezifikations-Entwurf fur den Branch `feat/full-game-studio`
> (Target B, `VITE_APP_MODE=full`). Grundlage: `AGENTS.md`, `DESIGN_SYSTEM.md`,
> `specs/nref-constitution.md`, `specs/design-parameters.json`, `specs/produktkonzept.md`,
> `specs/sprint-5-observatory-world.md`, `specs/sprint-6-expeditions.md`,
> `specs/sprint-7-routes-chronicle.md`.
> Keine Unicode-Emojis; nur eigene Multi-Layer-SVGs, Lucide-Icons, Framer-Motion.
> Alle Schwellenwerte ausschliesslich in `src/config/designParameters.ts`.

---

## 0. Einordnung & harte Schutzregeln

- **Leitbild:** Der `full`-Modus wird von einer Office-/SaaS-Ansicht zu einem echten,
  fühlbaren Sci-Fi-Spiel umgebaut: Game-Shell mit vier Decks, HUD-Ressourcenleiste,
  interaktivem Basis-Grid, passivem Energie-Ertrag, orbitalem Space Debris, Web-Audio-SFX
  und Game-Juice (Partikel-Bursts, Floating-Numbers).
- **Thesis-Isolation (unantastbar):** Der `thesis`-Modus (`VITE_APP_MODE === 'thesis'`)
  behält exakt die Oberfläche und Flows aus Sprint 1–7. Alle neuen Komponenten leben unter
  `src/components/game/` und werden AUSSCHLIESSLICH im `full`-Modus gemountet.
  thesis-Suiten müssen 15/15 weitergrünen; kein bestehender Core-Übergang ändert sein
  Verhalten für thesis.
- **NREF-Kernregeln bleiben bindend:** Kein Verfall, keine Bestrafung, keine Frist-Sanktionen,
  degressive Ertragsbegrenzung (nie Nullstellung), transparente Belohnungswahrscheinlichkeiten,
  Reiz-Steuerung über `SensoryContext` in JEDEM neuen Element.
- **Überlappungsfreiheit:** Kein HUD-/Deck-Element darf ein anderes überlappen. Alles liegt im
  normalen Layout-Fluss; einzig systemische Dialoge (Notfall, Transparenz) bleiben als
  eindeutige Overlays mit Backdrop bestehen.

### Neue Anforderungen dieses Sprints

- `[REQ-BEL-05]` Passiver Basis-Ertrag — **Status: `[KA]`** (konforme Ausgestaltung eines
  Idle-Ertrags): rein additiv, transparent, ohne Verlust/Decay bei Abwesenheit, mit fairem
  Speicher-Cap gegen Endlos-Inflation (Cap ist sichtbar, nie rückwirkend raubend).
- `[REQ-ERF-04]` Space Debris — Brain-Dump-Inbox-Einträge erscheinen im `full`-Modus als
  schwebende Trümmer-/Signal-Objekte im Orbit-Bereich der Brücke; zwei Wege: in die aktive
  Mission übernehmen oder als Schrott verwerten. **Status: `[K]`** (Objektpermanenz ohne
  Löschpflicht, positives Verwerten).
- `[REQ-REI-02]` Spiel-Feedback (Audio & Juice) — Web-Audio-SFX und Partikel-Feedbacks unter
  strikter Reiz-Steuerung; `calm` ist zwangsweise stumm und bewegungsarm. **Status: `[K]`**.

---

## 1. Game-Shell & Decks (`full`)

Die `full`-Ansicht wird als `FullGameShell` (`src/components/game/FullGameShell.tsx`) neu
gefasset. Sie ersetzt das bisherige Office-Layout (TopBar + Fokus-Bühne + rechte Rail) durch
eine echte Spiel-Navigation:

### 1.1 HUD-Ressourcenleiste (oben, fix im Fluss)

- Energie-Guthaben (Fokus-Energie, `points`) mit Zap-Icon.
- Passive Rate `/min` (sichtbar, tabellarisch, z. B. `0.50 / min`) — Transparenzpflicht.
- Audio-Toggle (Standard: AUS; aktivierbar). In `calm` zwangsweise stumm und deaktivierbar
  dargestellt.
- Reiz-Regler (`calm` / `balanced` / `vivid`) — bestehender `SensoryRegler`.
- Energie-Matrix-Zugang (Transparenz, REQ-BEL-02 bleibt).
- Notfall-Schalter (REQ-NOT-01, ruhiges Violett, kein Alarm-Rot).
- Modus-Badge (`full`).

### 1.2 Deck-Umschalter (vier Decks, immer genau eins aktiv)

| Deck | Inhalt | Regel-Referenz |
|------|--------|----------------|
| **Brücke** | Aktive Mission (Fokus-Konsole: Route, sichtbarer Schritt, Fokus-Schild, Sitzung), Routenverwaltung, Space-Debris-Feld im Orbit-Bereich OBERHALB/neben der Konsole | REQ-ZIEL-01, REQ-FOK-01, REQ-FOK-02, REQ-ERF-04 |
| **Basis-Grid** | Interaktives 2x2-Bau-Raster der vier Observatoriums-Module mit mehrschichtigen SVG-Gebäuden (verändern sich sichtbar pro Stufe), zentraler „Ertrag einsammeln“-Kern mit Fortschrittsanzeige, direktem Ausbau-Feedback | REQ-BEL-04, REQ-BEL-05 |
| **Sternenkarte** | Sternenatlas (4 Sektoren, Kartierung) + Gemeinschafts-Expedition | REQ-SOZ-02 |
| **Chronik** | Positive-Only-Meilensteine + Spielstand-Sicherung (Export/Import) | REQ-ERF-03 |

### 1.3 Spielsprache statt Akademiker-Texte

Im `full`-Modus verschwinden sämtliche Spezifikations-Formulierungen aus dem UI (kein
„GENAU EIN SCHRITT SICHTBAR“, kein „REIBUNGSFREI, KEINE PFLICHTFELDER“, kein
„ZEITFENSTER-PROTOKOLL“). Stattdessen knappe Sci-Fi-Spiel-Sprache (z. B. „Nächstes Etappenziel“,
„Funkspruch notieren“, „Fokus-Mission“). Die factualen Transparenz-Inhalte
(Belohnungswahrscheinlichkeiten, Kostenformeln, Simuliertheit der Expeditions-Beiträge)
bleiben in Spieler-Sprache erhalten — NREF fordert Transparenz, nicht Fachprosa.
Im `thesis`-Modus bleiben sämtliche bisherigen Texte bit-identisch.

### Akzeptanzkriterien (GWT)

- **AK-SHELL-01** Given `full`-Build, Then zeigt die Shell genau einen Deck-Umschalter mit
  vier Decks (Brücke, Basis, Sternenkarte, Chronik) und rendert immer exakt EIN Deck-Inhalts-
  Set. `// @req REQ-REI-01`
- **AK-SHELL-02** Given Deck-Wechsel Brücke → Basis → Sternenkarte, Then ist jeweils der
  Ziel-Deck sichtbar und der vorige komplett verschwunden (kein Doppel-Render). `// @req REQ-REI-01`
- **AK-SHELL-03** (Überlappungsfreiheit) Given beliebiger Deck-Zustand, Then überschneidet
  die Bounding-Box keines Bedienelements ein anderes (HUD-Leiste, Deck-Tabs, Konsole,
  Grid-Kacheln, Kern, Debris-Objekte); Ausnahme: systemische Dialog-Overlays. `// @req REQ-REI-01`
- **AK-SHELL-04** Given `thesis`-Build, Then existiert kein Deck-Umschalter, kein
  `FullGameShell`, keine Rate-Anzeige; das Layout ist exakt das aus Sprint 1–7. `// @req REQ-REI-01`
- **AK-SHELL-05** Given `full`-Build, Then enthält der gerenderte UI-Text keine der
  Akademiker-Marker („GENAU EIN SCHRITT SICHTBAR“, „REIBUNGSFREI“, „KEINE PFLICHTFELDER“,
  „ZEITFENSTER-PROTOKOLL“). `// @req REQ-REI-01`

---

## 2. Passiver Basis-Ertrag (REQ-BEL-05, `[KA]`)

Ausgebaute Module auf dem Basis-Grid produzieren eine deterministische, transparente passive
Energie-Rate pro Minute. Der Ertrag wird per Klick auf dem Basis-Deck eingesammelt.

### 2.1 Formeln (rein, deterministisch, keine Wanduhr im Kern)

- `ratePerMinute = baseYieldPerMinutePerLevel * Σ(moduleLevels)` — Summe über alle vier
  Module; Stufe 0 trägt 0 bei.
- Faire Speicher-Kappe: `maxStore = ratePerMinute * baseYieldMaxStoreMinutes`. Der
  angelaufene, uncollectede Ertrag wächst linear mit der Echtzeit-Differenz und stoppt an
  `maxStore` — er verfällt NIE und wird NIE abgezogen; die Kappe verhindert nur endlose
  Inflation bei monatelanger Abwesenheit (Transparent: Kappe ist im UI sichtbar).
- Accrual-Settlement: Bei jedem Berechnungsschritt (Lesen, Sammeln, Modul-Upgrade) wird
  `accrued = min(accrued + rate * elapsedMin, maxStore)` mit `lastTickAt = now`
  fortgeschrieben. Ein Modul-Upgrade settle-t ZUERST mit der alten Rate (nichts geht
  verloren) und setzt dann die höhere Rate fort.
- `collectPassiveYield(now)`: schreibt den gesamten angelaufenen Betrag dem Guthaben additiv
  gut, resettet `accrued` auf 0 und `lastTickAt` auf `now`. Sammeln ist jederzeit möglich;
  0 ergibt 0 (harmlos, kein Straf-Toast).

### 2.2 Akzeptanzkriterien (GWT)

- **AK-YIELD-01** Given Modulstufen L, Then ist `getPassiveYieldPerMinute(L)` exakt
  `baseYieldPerMinutePerLevel * Σ L` und im Basis-UI sichtbar (HUD `/min` + Kachel-Beitrag).
  `// @req REQ-BEL-05`
- **AK-YIELD-02** Given Stufe 0 überall, Then ist die Rate 0, accrual bleibt 0, Sammeln
  wirkt als No-Op (keine Strafe, kein Toast-Alarm). `// @req REQ-BEL-05`
- **AK-YIELD-03** (No-Decay-Nachweis) Given beliebige Abwesenheitsdauer, Then ist der
  angelaufene Betrag monoton nicht-fallend und maximal `maxStore`; NIE negativ, NIE
  zurückgesetzt ohne Sammeln. `// @req REQ-BEL-05`
- **AK-YIELD-04** Given Kappe erreicht, When weiter gewartet, Then bleibt der Betrag exakt
  bei `maxStore` stehen (kein Overflow, kein Verfall). `// @req REQ-BEL-05`
- **AK-YIELD-05** Given Sammeln, Then steigt `points` um exakt den angezeigten Betrag,
  `accrued` ist 0, und der Fortschrittsring startet neu. `// @req REQ-BEL-05`
- **AK-YIELD-06** Given Modul-Upgrade mit angelaufenem Rest, Then wird der Rest zur ALTEN
  Rate korrekt angerechnet (Settlement) und danach mit der NEUEN Rate weitergelaufen —
  nichts geht verloren. `// @req REQ-BEL-05`
- **AK-YIELD-07** (Thesis-Isolation) Given `thesis`-Build, Then existieren keine
  Ertrags-Actions im UI; Engine-Felder sind unbedenklich vorhanden, aber unsichtbar.
  `// @req REQ-BEL-05`

### 2.3 Parameter (neu in `design-parameters.json`)

- `baseYieldPerMinutePerLevel`: default 0.5, min 0.1, max 5 (operator)
- `baseYieldMaxStoreMinutes`: default 240, min 30, max 1440 (operator)
- `debrisSalvageBonus`: default 2, min 0, max 10 (operator) — Schrott-Token je verwertetem
  Debris-Fragment (fix, transparent, kein Zufall).

---

## 3. Space Debris im Orbit (REQ-ERF-04)

Brain-Dump-Einträge (Status `inbox`) erscheinen im `full`-Modus als schwebende
Trümmer-/Signal-Objekte im Orbit-Bereich der Brücke — oberhalb/neben der Missions-Konsole,
NICHT als fixe Leiste, die Elemente verdeckt.

- Darstellung: detailreiche SVG-Fragmente (Trümmerplatten mit Antennen, leuchtenden
  Rissen/Signal-Punkten), sanft schwebend (balanced/vivid), statisch in calm; überfällige
  Einträge tragen das ruhige Violett `#A78BFA` als Signal-Färbung (kein Rot).
- Interaktion je Fragment (immer sichtbare, überlappungsfreie Aktionen):
  1. **In Mission übernehmen** — existierende Übernahme-Logik (wird offener Schritt der
     aktiven Route; ohne aktive Route begründet es eine neue). `// @req REQ-ERF-02`
  2. **Als Schrott verwerten** — Eintrag verlässt das Feld als `done`, ein kleiner fixer
     Token-Betrag (`debrisSalvageBonus`) wird additiv gutgeschrieben. Kein Zufall, keine
     Kopplung an Fristen, reine positive Aktion. `// @req REQ-ERF-04`
- Erfassung neuer Funksprüche bleibt reibungsfrei (docked Capture-Bar im unteren HUD-Bereich
  der Brücke). `// @req REQ-ERF-01`
- Ignorieren ist folgenlos: verstreichte Fristen erzeugen KEINE Bestrafung, keinen Streak-
  Verlust, kein Alarm-Rot. `// @req REQ-ERF-02`

### Akzeptanzkriterien (GWT)

- **AK-DEB-01** Given N Inbox-Einträge, Then schweben N Debris-Objekte im Orbit-Bereich der
  Brücke (keine verdeckende Leiste über der Konsole). `// @req REQ-ERF-04`
- **AK-DEB-02** Given Klick „In Mission übernehmen“, Then wird der Eintrag offener Schritt
  der aktiven Route und verschwindet aus dem Feld; nichts wird gelöscht. `// @req REQ-ERF-04`
- **AK-DEB-03** Given Klick „Als Schrott verwerten“, Then verschwindet das Fragment, der
  Eintrag-Status wird `done`, und exakt `debrisSalvageBonus` Energie wird additiv gutgeschrieben.
  `// @req REQ-ERF-04`
- **AK-DEB-04** Given `calm`, Then stehen die Fragmente still, ohne Loop-Animation und ohne
  Audio. `// @req REQ-REI-02`
- **AK-DEB-05** Given leerer Orbit, Then zeigt das Feld eine ruhige Leer-Zustandszeile
  („Orbit rein“) statt Platzhalter-Lärm. `// @req REQ-REI-01`

---

## 4. Audio & Game Juice (REQ-REI-02)

### 4.1 Web-Audio-SFX (`src/core/gameSfx.ts`)

- Rein Web Audio API, KEINE externen Dateien, synthetisiert zur Laufzeit (Oszillatoren +
  Hüllkurven), inspiriert von `adhdSfx.ts`.
- Headless-sicher: Ohne `AudioContext` (Node/Tests, alte Browser) sind alle Aufrufe
  no-ops; `gameSfx` wirft nie.
- Sound-Palette: UI-Klick, Schritt-Abschluss (Loot-Sparkle), Modul-Upgrade (aufsteigendes
  Triad), Ertrags-Sammeln (Sanfter Zap), Debris-Verwerten (Recycler-Zisch).
- Toggle: Standard AUS; über HUD-Toggle aktivierbar; Persistenz via localStorage.
  Im `calm`-Modus ist Audio STRUKTURELL stumm (Toggle bleibt sichtbar, spielt aber nie).

### 4.2 Visueller Juice

- **FloatingFeedback**: aufsteigende `+N Energie`-Zahlen am Ort des Abschlusses
  (Schritt-Abschluss, Upgrade, Ertrags-Sammlung, Debris-Verwertung); in `calm` rein textlich
  statisch ohne Aufwärts-Animation.
- **RewardBurst**: Licht-/Partikel-Explosion (SVG-Ringe + Funken) beim Schrittabschluss und
  Modul-Upgrade — AKTIV in `balanced`/`vivid`, DEAKTIVIERT in `calm`.

### Akzeptanzkriterien (GWT)

- **AK-JUICE-01** Given `calm`, Then erzeugt KEINE Aktion Sound oder Partikel-Burst; Floating
  Numbers erscheinen ohne Bewegung. `// @req REQ-REI-02`
- **AK-JUICE-02** Given Audio-Toggle AUS (Default), Then erzeugt keine Aktion Sound, auch
  nicht in `vivid`. `// @req REQ-REI-02`
- **AK-JUICE-03** Given Audio-Toggle AN und `balanced`/`vivid`, When Schritt/Upgrade/Sammlung,
  Then ertönt der zugeordnete SFX (headless no-op statt Wurf ohne AudioContext). `// @req REQ-REI-02`
- **AK-JUICE-04** Given Abschluss/Upgrade in `balanced`/`vivid`, Then erscheinen Floating
  Numbers und (bei Salienz) ein Reward-Burst; beide überlappen keine Bedienelemente.
  `// @req REQ-REI-02`

---

## 5. Architektur

- `src/core/observatoryEngine.ts` (rein, erweitert): `getPassiveYieldPerMinute(levels)`,
  `getBaseYieldMaxStore(rate)`, `settleBaseYield(accrued, rate, lastTickAt, now, maxStore)`,
  `collectBaseYield`-Berechnung — KEIN Decay-Pfad, keine rückwirkende Wegnahme.
- `src/core/taskEngine.ts` (rein, erweitert): State-Felder `baseYieldAccrued`,
  `baseYieldLastTickAt`; Actions `addStepToActiveGoal(title)`, `salvageBrainDumpEntry(id, now)`,
  `collectBaseYield(now)`; Upgrade-Übergänge settle-n den Ertrag zuerst. Neue
  Chronicle-Kinds `base_yield_collected`, `debris_salvaged` (rein positiv).
- `src/core/gameSfx.ts` (neu): headless-sichere Web-Audio-Synthese mit Mute- und
  calm-Steuerung; KEIN React/DOM-Import in der Kernlogik.
- `src/components/game/` (neu, full-exklusiv): `FullGameShell.tsx`, `GameHudBar.tsx`,
  `BaseGridDeck.tsx`, `SpaceDebrisField.tsx`, `FloatingFeedback.tsx`, `RewardBurst.tsx`,
  `ChronicleDeck.tsx` (Inhalte aus dem Drawer als vollwertiges Deck).
- `src/components/game/ModuleStructureArt.tsx`: mehrschichtige SVG-Gebäude je Modul und
  Stufe (Level 0 = Bauruine/Bauplatz, 1–3 wachsend sichtbar), wiederverwendet im Basis-Grid.
- Bestehende geteilte Komponenten (`FocusStage`, `BrainDumpInbox`, `FocusSessionControl`)
  erhalten reine Text-Varianten via `buildMode === 'full'` — thesis-Strings unberührt.

---

## 6. Sprint 8 – Definition of Done

- `tsc --noEmit`, `npm run build`, `npm run test` fehlerfrei; neue Vitest-Suiten für
  passiven Ertrag (Formel, Cap, No-Decay, Settlement, Sammeln) und `gameSfx.ts`
  (Headless-No-Op, Mute, calm-Struktur).
- Playwright `full`-Suite: Deck-Wechsel (Brücke → Basis → Sternenkarte), Modul-Upgrade auf
  dem Basis-Grid, Space-Debris-Interaktion (Übernehmen + Verwerten), Ertrags-Sammlung,
  Überlappungsfreiheit; Screenshots `full-bridge.png`, `full-base-grid.png`,
  `full-star-map.png` unter `tests/e2e/screenshots/`.
- Thesis-Regression `npx playwright test` 15/15 grün; Emoji-Scan über alle Code-Dateien:
  0 Treffer.
