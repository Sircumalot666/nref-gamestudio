# Sprint 5 – Interaktiver Sternwarten-Ausbau & Ressourcen-Progression (`full`)

> Verbindlicher Akzeptanz- und Spezifikations-Entwurf fur den Branch `feat/full-game-studio`
> (Target B, `VITE_APP_MODE=full`). Grundlage: `AGENTS.md`, `DESIGN_SYSTEM.md`,
> `specs/nref-constitution.md`, `specs/design-parameters.json`, `specs/produktkonzept.md`.
> Alle Schwellenwerte ausschliesslich in `src/config/designParameters.ts`.
> Keine Unicode-Emojis; nur eigene Multi-Layer-SVGs, Lucide-Icons, Framer-Motion.

---

## 0. Einordnung & Leit-Requirement

- **Governierende Anforderung:** `[REQ-BEL-04]` Zweittaehrung/visueller Basisaufbau —
  **Status: `[KA]`** (konforme Alternative zum urspruenglich `[NK]`-beurteilten Ansatz):
  Einloesung der Fokus-Energie AUSSCHLIESSEND gegen systemeigene Funktionen/Basis-Elemente
  (Sternwarten-Module). Keine kommerziellen Drittanbieter, keine Realgeld-Anreize, keine
  Lotterie-Mechanik im Basisaufbau.
- **Isolation:** Im `thesis`-Modus bleibt das Verhalten von `v1.0-thesis` unberuehrt
  (Deck rendert dort nicht; Engine-Zustaende existieren, veraendern aber keine Sichtbarkeit).

---

## 1. Weltgegenstand: Ausbaubares Observatorium

Vier Module, jeweils 3 Ausbaustufen (0 = Ruhezustand, 1–3 ausgebaut):

| Modul | Weltpassage | Passiver Efekt (rein atmosphaerisch) |
|-------|--------------|--------------------------------------|
| `telescope` | Fernrohr auf der Kuppel | Stufe 1: Tubus oeffnet; 2: feine Zielfaden; 3: tiefenstarke Sterntiefe |
| `astrolabe` | Astrolabium am Podest | Stufe 1: Ring legt sich; 2: zweite Ringbahn; 3: Kalibrierglanz |
| `relay` | Relaisturm am Hang | Stufe 1: Mast ragt auf; 2: Parabolspiegel; 3: Pulslicht bei Empfang |
| `biosphere` | Gewaechshaus am Fuss | Stufe 1: Rahmen; 2: Glaspaneele; 3: warmes Innenlicht |

### Schutzregeln (hart, NREF-bindend)
1. **Kein Gebaeudeverfall:** Ausbaustufen verfallen NIEMALS — bei Inaktivitaet, Tageswechsel
   oder beliebig grossem Zeitfortschritt bleibt jeder erreichte Level permanent bestehen.
   Es existiert strukturell KEINE Funktion, die Levels senkt.
2. **Keine kuenstlichen Wartezeiten:** Upgrades vollziehen sich SOFORT. Keine Countdown-Timer,
   keine Bauzeiten, keine „fertig in X Min"-Mechanik.
3. **Transparente Kosten:** Die Kosten der naechsten Stufe (in Fokus-Energie) sind vor dem Kauf
   sichtbar; Formel und Verlauf sind in der Energie-Matrix nachvollziehbar.
4. **Einsehbarer passiver Efekt:** Jede Stufe beschreibt vor Kauf, welchen sichtbaren
   Weltzuwachs sie bringt (siehe Tabelle); nichts ist versteckt oder zufaellig.

---

## 2. Akzeptanzkriterien (GWT)

### REQ-BEL-04-OBS – Basisaufbau via Fokus-Energie `[KA-konform]`
- **AK-OBS-01** Given genug Fokus-Energie, When ein Modul-Upgrade ausgeloest wird, Then steigt
  dessen Stufe um 1 (max. 3) und die Kosten werden exakt vom Guthaben abgezogen. `// @req REQ-BEL-04`
- **AK-OBS-02** Given unzureichendes Guthaben, Then wird das Upgrade verworfen: Stufe UND
  Guthaben bleiben unveraendert (keine Teilzahlung, kein Kredit). `// @req REQ-BEL-04`
- **AK-OBS-03** Given Stufe 3, Then ist das Modul ausgebaut; weitere Upgrade-Versuche sind
  wirkungslos (Cap, keine Schleuderpreise, keine Resets). `// @req REQ-BEL-04`
- **AK-OBS-04** Given unbekannte Modul-ID, Then wirkt die Aktion nicht (Defensive). `// @req REQ-BEL-04`
- **AK-OBS-05** (No-Decay-Nachweis) Given aufgebaute Stufen in Persistenz, When beliebig viel
  Zeit vergeht (Simulation weit in der Zukunft) und der Spielstand neu laedt, Then sind alle
  Stufen identisch erhalten. `// @req REQ-BEL-04`
- **AK-OBS-06** (Kosten-Transparenz) Given Modul auf Stufe L, Then betraegt die Kostenfunktion
  `ceil(costBase * growth^L)` mit Parametern ausschliesslich aus `designParameters.ts`.
  `// @req REQ-BEL-04`
- **AK-OBS-07** (Passiver Efekt einsiehbar) Given die Upgrade-Karte, Then nennt sie Kosten und
  den konkreten Weltzuwachs der Naechststufe vor dem Kauf. `// @req REQ-BEL-04`
- **AK-OBS-08** (Reiz-Respekt) Given `calm`, Then ist die Szene statisch und gedampaft;
  `balanced` fuegt sanfte Rotation hinzu; `vivid` erlaubt Leuchten/Puls. `// @req REQ-BEL-04`
- **AK-OBS-09** (Thesis-Isolation) Given `VITE_APP_MODE=thesis`, Then rendert kein Deck und
  bestaehige thesis-Flows verhaelten sich exakt wie in Sprint 1–4. `// @req REQ-BEL-04`

---

## 3. Parameter (neu in `design-parameters.json` / `designParameters.ts`)

- `observatoryMaxModuleLevel`: default 3, min 1, max 5 (operator)
- `observatoryUpgradeCostBase`: default 40, min 10, max 200 (operator)
- `observatoryUpgradeCostGrowth`: default 1.6, min 1.1, max 2.5 (operator)

---

## 4. Architektur

- `src/core/observatoryEngine.ts` (rein): Modulkatalog, `createObservatoryLevels`,
  `getModuleDefinition`, `getUpgradeCost(level)`, `canUpgrade(levels,id,pool)`,
  `applyUpgradeCalc` — KEINE Wanduhr, KEIN Decay-Pfad.
- `taskEngine.ts`: `observatoryLevels` im Staat (persistiert), Action `upgradeModule(id)`
  (validiert, zieht Energie ab, erhoeht Stufe), View-Helfer fuers UI.
- UI: `ObservatoryDeck.tsx` nur bei `buildMode==='full'`; ersetzt die Rails-Composition
  NICHT in thesis.

---

## 5. Sprint 5 – Definition of Done

- `tsc --noEmit`, `npm run build`, `npm run test` fehlerfrei; `observatoryEngine.test.ts`
  inkludiert No-Decay-Nachweis, Cap-, Kosten- und Ablehnungsfaelle.
- Playwright im `full`-Build: Upgrade-Flow (Kostenabzug + sichtbare Stufenaenderung),
  Screenshots `tests/e2e/screenshots/full-*.png`; danach Rueckbau auf thesis-Build.
- Emoji-Scan 0 Treffer; thesis-Regression via bestehende Suite abgesichert.

---

## 6. Testmatrix

| Fall | Core-Assertion | UI-Assertion (full-Build) |
|------|----------------|---------------------------|
| Upgrade glueck | Level+1, Pool exakt mind. Kosten | Karte zeigt neue Stufe, Szene erweitert |
| Zu wenig Energie | unverandert | Knopf inaktiv/Hinweis |
| Cap Stufe 3 | wirkungslos | Karte als ausgebaut markiert |
| No-Decay | Reload nach Zeitraffer: identisch | Szene nach Reload gleich |
| Kostenformel | ceil(base*growth^L) | Angezeigte Kosten = Formel |
| Thesis-Isolation | — | Deck fehlt; alte Suites gruen |
