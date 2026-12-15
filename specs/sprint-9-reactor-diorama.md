# Sprint 9 – Reaktor-Ritual, Diorama-Relikte & entschlackte Bruecke (`full`)

> Verbindlicher Akzeptanz- und Spezifikations-Entwurf fuer den Branch `feat/full-game-studio`
> (Target B, `VITE_APP_MODE=full`). Grundlage: `AGENTS.md` (inkl. Full-Mode Game-Feel &
> Anti-Dashboard-Regeln), `DESIGN_SYSTEM.md`, `specs/nref-constitution.md`,
> `specs/design-parameters.json`, `specs/sprint-8-game-reboot-core.md`.
> Keine Unicode-Emojis; eigene Multi-Layer-SVGs, Lucide-Icons, Framer-Motion.
> Alle Schwellenwerte ausschliesslich in `src/config/designParameters.ts`.

---

## 0. Einordnung & harte Schutzregeln

- **Leitbild:** Der `full`-Modus bekommt einen zweistufigen ADGS-Gamification-Loop, der die
  Reizreduktion respektiert: sofortiger Mikro-Feedback pro Schritt (Fokus bleibt ungeteilt),
  danach ein EINMALIGES, selbstbegrenztes Ritual (10 Sekunden Spannung/Reveal) als bewusster
  Ruhepunkt — kein Dauerton, kein Endlos-Grinden.
- **Thesis-Isolation (unantastbar):** Der `thesis`-Modus bleibt exakt die Oberflaeche aus
  Sprint 1–8; alle neuen Komponenten sind full-exklusiv. `completeActiveStep` vergibt
  Energie-Kerne nur im Zustand (unsichtbar in thesis) — keine thesis-Suite darf sich aendern.
- **NREF-Kernregeln bleiben bindend:** kein Verfall, keine Bestrafung, transparente
  Wahrscheinlichkeiten, degressive Ertragsbegrenzung (die Kern-Vergabe ist FIX 1 pro Schritt
  und unterliegt bewusst KEINER Degression — sie ist kein variabler Verstärker, sondern
  Treibstoff-Zaehler).

### Neue Anforderungen dieses Sprints

- `[REQ-BEL-06]` Energie-Kerne & Reaktor-Ritual — **Status: `[KA]`**: konforme Alternative
  zu Lootbox-Geldzeugen: keine kommerziellen Drittangebote, keine Echtgeld-Kopplung,
  100 % offene Wahrscheinlichkeiten, KEINE Nieten, harte Selbstbegrenzung (0 Kerne =
  gesperrt, kein Zeitverlust-Ausgleich, kein Grinden).
- `[REQ-BEL-07]` Diorama-Relikte — **Status: `[KA]`**: sammelbare Weltobjekte mit klaren,
  kleinen Dauer-Effekten (Rate-Bonus oder Lichtstimmung); Duplikate wandeln sich transparent
  in Ausbau-Energie; nichts verfaellt; nichts ist versteckt.
- `[REQ-ERF-05]` Willkommens-Bericht — **Status: `[K]`**: straffreie Abholung aufgelaufenen
  passiven Ertrags beim Besuch; ohne Mahn- oder Dringlichkeitscharakter.

---

## 1. Zweistufiger ADHS-Gamification-Loop (REQ-BEL-06)

### Stufe 1 — Mikro-Kick pro Schritt

Jeder abgeschlossene Arbeitsschritt gewaehrt sofort spuerbares Feedback (Floating-Number,
Burst, SFX — wie Sprint 8) und genau **1 physischen Energie-Kern**. Kerne werden im
Spielstand gezaehlt; KEIN Verfall, KEIN Streak, KEINE Degression. `// @req REQ-BEL-06`

### Stufe 2 — Aktives 10-Sekunden-Reaktor-Ritual (Signal-Dekoder)

Mit 1 Kern loest der Nutzer den Reaktor aus. Das Ritual ist bewusst EINMALIG pro Kern und
selbstbegrenzend:

1. **Spannungsaufbau (2 s, nur `balanced`/`vivid`):** rotierende Ringe, Licht-Aufladung,
   sanft ansteigender Ton (`playReactorCharge`). In `calm`: sofortiger, ruhiger Reveal ohne
   Blinken und ohne Sound.
2. **Reveal:** knackiger Pop-Akkord (`playReactorReveal`), Partikel-Burst, Angezeige des
   gezogenen Relikts samt Grafik/Effekt und Hinweis „In deiner Station platziert".

### Anti-Dark-Pattern-Regeln (hart)

- **100 % Transparenz:** Alle Ziehungswahrscheinlichkeiten stehen offen im Reaktor (Info-
  Toggle) und im Energie-Matrix-Drawer; Werte identisch aus `designParameters.ts`.
- **Keine Nieten:** Jeder Kern bringt GARANTIERT entweder ein neues Relikt/Diorama-Objekt,
  eine freischaltbare Lichtstimmung oder einen dauerhaften Mini-Bonus auf die Basis-Rate.
  Ist die gezogene Raritaetsstufe vollstaendig gesammelt, wandelt sich der Zug automatisch
  und transparent in direkte Ausbau-Energie um (Duplikat-Regel).
- **Selbstbegrenzung:** Bei 0 Kernen ist der Ausloeser klar gesperrt („Erledige einen
  Schritt fuer den naechsten Kern"). Kein Zeit-Ausgleich, keine Werbe-Loops, kein Grinden.
- **Keine Zeitstrafe:** Das Ritual verbraucht ausschliesslich den Kern; Fristen, Streaks und
  Abwesenheit spielen keine Rolle.

### Akzeptanzkriterien (GWT)

- **AK-REACT-01** Given abgeschlossener Schritt, Then steigt `energyCores` exakt um 1 und
  der Mikro-Feedback (Floating/Burst/SFX) feuert. `// @req REQ-BEL-06`
- **AK-REACT-02** Given 0 Kerne, Then verweigert `activateReactor` sauber (Identitaet des
  Zustands, reason `no_core`), und der UI-Trigger ist gesperrt mit Kern-Hinweis.
  `// @req REQ-BEL-06`
- **AK-REACT-03** Given 1+ Kern, When Reaktor ausgeloest, Then verbraucht er exakt 1 Kern
  und liefert NIEMALS eine Niete: Ergebnis ist immer `relic` (neu) oder `duplicate`
  (Energie-Gutschrift). `// @req REQ-BEL-06`
- **AK-REACT-04** Given die Chancen-Tabelle, Then entspricht jede Raritaets-Wahrscheinlichkeit
  exakt den Parametern (Summe normalisiert 100 %) und ist im Reaktor-Info sichtbar.
  `// @req REQ-BEL-06 / REQ-BEL-02`
- **AK-REACT-05** Given `calm`, Then erfolgen Ritual und Reveal sofort, ohne Spannungs-Loop,
  ohne Blinken und ohne Sound. `// @req REQ-REI-01`
- **AK-REACT-06** Given injizierter rng, Then ist `activateReactor` deterministisch
  testbar (Raritaets-Roll nach Wahrscheinlichkeit, Auswahl unbesetzter Relikte).
  `// @req REQ-BEL-06`

---

## 2. Diorama-Relikte (REQ-BEL-07)

### 2.1 Katalog (8 konkrete, unterschiedliche Objekte)

| ID | Name | Raritaet | Diorama-Slot | Dauer-Effekt |
|----|------|----------|--------------|--------------|
| `drone` | Schwebende Drohne | Standard | Himmel links | +0,1/min Basis-Rate |
| `prisms` | Kristall-Prismen | Standard | Podest-Vorplatz | +0,1/min Basis-Rate |
| `lantern` | Gewaechshaus-Laterne | Standard | Biosphaere | Lichtstimmung „Warmes GlaSlicht" |
| `comet-mirror` | Kometen-Spiegel | Selten | Felshang rechts | +0,2/min Basis-Rate |
| `solar-sail` | Solar-Segel | Selten | Himmel rechts | +0,2/min Basis-Rate |
| `resonance-bell` | Resonanz-Glocke | Selten | Kuppel-Spitze | +0,2/min Basis-Rate |
| `star-globe` | Sternen-Globus | Mythisch | Observatoriums-Vorplatz | +0,3/min Basis-Rate |
| `aurora-projector` | Nordlicht-Projektor | Mythisch | Himmel oben | Lichtstimmung „Nordlicht" |

- Raritaets-Gewichtung (Operator-Parameter): Standard 70 %, Selten 25 %, Mythisch 5 %.
- Effekt-Basiswert: `reactorMiniBonusPerMinute` (default 0,1) × Raritaets-Einheiten.
- Jedes Relikt erscheint PERMANENT und sichtbar im `ObservatoryWorldCanvas` (Diorama-Slot);
  in `balanced`/`vivid` sanft schwebend/leuchtend, in `calm` statisch.
- Lichtstimmungen verändern die Szenen-Beleuchtung dauerhaft (Laternen-Glühen am
  Biosphaeren-Hang, Nordlicht-Band im Himmel).

### 2.2 Akzeptanzkriterien (GWT)

- **AK-REL-01** Given Ziehung eines unbesetzten Relikts, Then landet es in `relicCollection`,
  die Positiv-Chronik verzeichnet den Fund, und das Objekt ist dauerhaft in Szene und
  Vitrine sichtbar. `// @req REQ-BEL-07`
- **AK-REL-02** Given alle Relikte der gezogenen Raritaet sind besitzt, Then wandelt sich der
  Zug transparent in Duplikat-Energie (Raritaets-abhaengig: Standard/Selten/Mythisch) und
  wird der Chronik als positiver Eintrag verzeichnet. `// @req REQ-BEL-07`
- **AK-REL-03** Given besessene Rate-Relikte, Then erhoeht sich die passive Basis-Rate
  um exakt die Summe der Mini-Boni (sichtbar im HUD `+x/min` und im Basis-Deck).
  `// @req REQ-BEL-07 / REQ-BEL-05`
- **AK-REL-04** Given Save/Reload, Then bleiben Kerne, Sammlung und Effekte identisch
  (Export/Import-Whitelist in chronicleEngine). `// @req REQ-BEL-07`
- **AK-REL-05** Given die Vitrine, Then leuchten entdeckte Relikte und unentdeckte erscheinen
  als Silhouetten ohne Inhaltsverrat. `// @req REQ-BEL-07`

---

## 3. Entschlackte Bruecke (Diorama-First)

- Die Vollbild-Szene (`ObservatoryWorldCanvas`) bleibt optisch im Mittelpunkt; HUD-Fronten
  sind minimal gerahmt und halbtransparent.
- Haupt-HUD der Bruecke auf das Wesentliche reduziert: **genau 1 fokussierte Schritt-Karte**
  mit knackigem Abschluss-Button (spuerbarer Klick-Bounce + Funkenflug Richtung Reaktor)
  und direkt daneben der **leuchtende Reaktor-Trigger** mit Kern-Zaehler.
- Keine Panel-in-Panel-Kästen, keine Erklae.saetze; Klarheit durch Zustaende und Symbole.
- Alle Sprint-8-Funktionen der Bruecke bleiben erreichbar (Orbit-Feld, Routen, Funkspruch);
  die grosse Orbitalscheibe weicht der schlanken Missionskarte.
- `calm`: alles statisch, stumm, reduzierte Kontraste; `balanced`/`vivid`: weiche Bewegung.

### Akzeptanzkriterien (GWT)

- **AK-BRIDGE-01** Given die Bruecke im full-Modus, Then zeigt sie exakt eine Schritt-Karte
  und daneben den Reaktor-Trigger; keine doppelten Rahmen, keine Erklae.saetze.
  `// @req REQ-REI-01`
- **AK-BRIDGE-02** Given `thesis`-Build, Then bleibt die Fokus-Buehne exakt wie in Sprint 1–8.
  `// @req REQ-REI-01`

---

## 4. Willkommens-Bericht (REQ-ERF-05)

Beim Laden (Bruecke): Wenn passiver Basis-Ertrag seit dem letzten Besuch aufgelaufen ist
(Schwelle `welcomeYieldMinimumEnergy`), begruesst ein ruhiges, straffreies Modal mit
Ein-Klick-Abholung. „Spaeter" schliesst ohne jede Konsequenz (Ertrag bleibt unberuehrt
angelauen, kein Verfall). Kein Countdown, keine Dringlichkeit, keine Konsequenz-Drohung.

- **AK-WELCOME-01** Given aufgelaufener Ertrag >= Schwelle beim Laden, Then erscheint das
  Willkommens-Modal einmalig mit Betrag und „Abholen". `// @req REQ-ERF-05`
- **AK-WELCOME-02** Given „Spaeter", Then bleibt der Ertrag unberuehrt und das Modal
  verschwindet ohne jede Folgewirkung. `// @req REQ-ERF-05`
- **AK-WELCOME-03** Given Ertrag unter Schwelle, Then erscheint kein Modal. `// @req REQ-ERF-05`

---

## 5. Parameter (neu in `design-parameters.json`)

- `reactorRarityStandardWeight`: default 0.7, min 0.0, max 1.0 (operator)
- `reactorRaritySeltenWeight`: default 0.25, min 0.0, max 1.0 (operator)
- `reactorRarityMythischWeight`: default 0.05, min 0.0, max 1.0 (operator)
- `reactorDuplicateEnergyStandard`: default 10, min 0, max 100 (operator)
- `reactorDuplicateEnergySelten`: default 25, min 0, max 250 (operator)
- `reactorDuplicateEnergyMythisch`: default 60, min 0, max 500 (operator)
- `reactorMiniBonusPerMinute`: default 0.1, min 0.01, max 1 (operator)
- `welcomeYieldMinimumEnergy`: default 5, min 0, max 100 (operator)

---

## 6. Architektur

- `src/core/reactorEngine.ts` (rein, neu): Relikt-Katalog (8 Objekte, Raritaet, Slot,
  Effekt), Wahrscheinlichkeits-Tabelle, `getRelicRateBonusPerMinute`, `activateReactor`
  (verbraucht 1 Kern, nie Niete, Duplikat-Energie, Chronik-Eintrag), `getReactorView`.
- `src/core/taskEngine.ts` (rein, erweitert): Zustand `energyCores`, `relicCollection`;
  `completeActiveStep` vergibt +1 Kern; `getWelcomeYieldSummary(now)`; Factory-Methoden.
- `src/core/chronicleEngine.ts`: neue Arten `relic_discovered`, `reactor_duplicate`;
  Save-Whitelist um Kern/Sammlung erweitert.
- `src/core/observatoryEngine.ts`: `getPassiveYieldPerMinute(levels, relicBonus = 0)`.
- `src/core/gameSfx.ts`: `playReactorCharge(sensoryMode)`, `playReactorReveal(rarity,
  sensoryMode)` (Web-Audio, headless-sicher, calm zwingend stumm).
- `src/components/game/` (full-exklusiv): `MissionDeck.tsx` (entschlackte Bruecken-Buehne),
  `ReactorModal.tsx` (10-Sekunden-Ritual mit Chancen-Info-Toggle), `RelicVitrine.tsx`
  (Chronik-Deck), `RelicArt.tsx` (SVG-Grafiken je Relikt, util in Vitrine/Modal),
  `WelcomeYieldModal.tsx` (straffreie Abholung).
- `src/components/FocusStage.tsx` wird wieder rein thesis-seitig (volle Entschlackung ohne
  Verluste); `FocusSessionControl` erhaelt eine kompakte full-Variante ohne Prosa.
- `src/components/ObservatoryWorldCanvas.tsx`: permanente Diorama-Relikte + Lichtstimmungen.

---

## 7. Sprint 9 – Definition of Done

- `tsc --noEmit`, `npm run build`, `npm run test` fehlerfrei; neue Vitest-Suite
  `reactorEngine.test.ts` (0-Kern-Sperre, Keine-Nieten-Garantie, Duplikat-Energie,
  Determinismus via rng, Savegame-Roundtrip).
- Playwright `full`-Suite inkl. neuer `tests/e2e/sprint9.spec.ts`: Schritt → Kern +1 →
  Reaktor → Reveal → dauerhafte Platzierung; 0-Kern-Sperre; Willkommens-Abholung;
  Screenshots `full-diorama-bridge.png`, `full-reactor-reveal.png`, `full-relic-gallery.png`.
- Thesis-Regression `npx playwright test` 15/15 gruen; Emoji-Scan (`scripts/emoji-scan.cjs`)
  0 Treffer.
