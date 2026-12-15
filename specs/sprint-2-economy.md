# Sprint 2 – Belohnungsökonomie & Transparenz

> Verbindlicher Akzeptanz- und Spezifikations-Entwurf. Grundlage: `AGENTS.md`,
> `DESIGN_SYSTEM.md`, `specs/nref-constitution.md`, `specs/design-parameters.json`,
> `specs/produktkonzept.md`, `specs/sprint-1-core.md`.
> Alle Schwellenwerte liegen ausschließlich in `src/config/designParameters.ts`.
> Keine Unicode-Emojis im UI-Code. Framer-Motion-Übergänge. Lucide-Icons + eigene SVGs.
> Fortsetzung von Sprint 1 (Fundament & Core-Interface).

---

## 0. Legende

**Evidenzkategorien** (`specs/nref-constitution.md`)
- `[Kat. A]` belastbare Forschungsevidenz (repliziert / metaanalytisch)
- `[Kat. B]` eingeschränkte Evidenz (Einzelstudien / konfundiert)
- `[Kat. C]` Erfahrungswissen der Nutzergemeinschaft

**Urteilskategorien**
- `[K]` Konform – Randbedingungen unverändert erfüllt.
- `[KA]` Konform nach Anpassung – Zweck erhalten, Ausgestaltung entschärft.
- `[NK]` Nicht konform – zwingend durch konforme Alternative ersetzen.

**GWT-Format** – Given / When / Then. „Core" = `src/core/rewardEngine.ts` /
`src/core/taskEngine.ts`, „UI" = Render-Baum des `SensoryContext`.

**Bindende NREF-Randbedingungen (alle Requirements):**
- Keine Bestrafung / kein Streak-Verlust; Belohnung ist additiv, nie subtraktiv.
- Degressive Ertragsbegrenzung NIE nullstellen (Floor >= `degressiveFloorMultiplier`).
- Transparente Belohnungswahrscheinlichkeiten (REQ-BEL-02).
- Alle Schwellenwerte nur in `src/config/designParameters.ts`.

---

## 1. REQ-BEL-01 – Variable Verstärkung bei Aufgabenabschluss

- **Status:** `[K]` · **Evidenz:** `[Kat. A]` (Ferster & Skinner, variable Ratio-Reinforcement)
- **Parametrisierung:** `designParameters.baseRewardPoints` (default 10),
  `designParameters.variableBonusProbability` (default 0.20),
  `designParameters.variableBonusMultiplier` (default 2).
- **Zweck:** Kontrollierte, nicht bestrafende Überraschungs-Belohnung auf Basis eines variablen
  Verstärkungsplans (Variable-Ratio-Schedule). Zufallsentscheidung über einen injizierbaren
  `rng: () => number` reproduzierbar testbar.

### Akzeptanzkriterien (GWT)
- **AK-BEL-01-1** Given ein abgeschlossener Schritt, When die Belohnung berechnet wird, Then
  der Basis-Ertrag ist determinisch `baseRewardPoints` (kein Zufall im Basis-Ertrag).
  `// @req REQ-BEL-01`
- **AK-BEL-01-2** Given ein injizierter `rng`, When `rng()` < `variableBonusProbability`, Then
  ein Bonus mit `variableBonusMultiplier` wird gewährt; sonst kein Bonus (determinisch pro `rng`).
  `// @req REQ-BEL-01`
- **AK-BEL-01-3** Given derselbe Seed/`rng`, Then dieselbe `rng`-Reihenfolge ergibt exakt denselben
  Belohnungs-Etat (reproduzierbar). `// @req REQ-BEL-01`
- **AK-BEL-01-4** (Bestrafungs-Verbot) Given keine Bonustreffer, Then der Ertrag ist
  `base * degressiveMultiplier` und stets > 0 (nie bestrafend, nie Null). `// @req REQ-BEL-01`
- **AK-BEL-01-5** (Reiz-Respekt) Given `calm` und Bonus, Then kein Partikel-/Salienz-Feedback,
  nur textlich; `balanced` = Bernstein `#F59E0B` (duration 0.25), `vivid` = Salienz + Bonus-Highlight.
  `// @req REQ-BEL-01`

---

## 2. REQ-BEL-02 – Einsehbare Darstellung der Belohnungslogik

- **Status:** `[K]` · **Evidenz:** `[Kat. A]` (Anti-Dark-Pattern, Transparenz-Standard)
- **Parametrisierung:** `TransparencySnapshot` aus `rewardEngine.ts` (Basis-Ertrag, aktuelle
  Degressionsstufe, Multiplikator, Bonus-Wahrscheinlichkeiten).
- **Zweck:** Völlige Transparenz als Anti-Dark-Pattern-Maßnahme; Nutzer sehen jederzeit exakt,
  wie sich der aktuelle Ertrag zusammensetzt.

### Akzeptanzkriterien (GWT)
- **AK-BEL-02-1** Given geöffnetes Transparenz-Drawer, Then Basis-Ertrag, `currentMultiplier`,
  `degressionStage`, `degressionStartCount`, `degressionFloor`, `variableBonusProbability`
  und `variableBonusMultiplier` sind zahlenmäßig sichtbar. `// @req REQ-BEL-02`
- **AK-BEL-02-2** Given eine degreessionsstufe, Then die Wahrscheinlichkeiten des variablen Bonus
  werden als Prozentwerte dargestellt (nicht als versteckte Formeln). `// @req REQ-BEL-02`
- **AK-BEL-02-3** Given aktueller Ertrag, Then die Zusammensetzung (Basis × Multiplikator + Bonus)
  ist additiv aufsummiert und nachvollziehbar. `// @req REQ-BEL-02`
- **AK-BEL-02-4** (Anti-Dark-Pattern) Given `vivid`-Modus, Then keine irreführende
  „garantierter Gewinn"-Darstellung; Wahrscheinlichkeiten bleiben wahr. `// @req REQ-BEL-02`
- **AK-BEL-02-5** (Dual-Target) Given `thesis`, Then die Transparenz ist lokal sichtbar;
  Given `full`, Then zusätzlich der Basisaufbau-Bezug (keine kommerziellen Drittangebote).
  `// @req REQ-BEL-02`

---

## 3. REQ-BEL-03 – Degressive Ertragsbegrenzung (NREF `[KA]`)

- **Status:** `[KA]` · **Evidenz:** `[Kat. A]`
- **Parametrisierung:** `designParameters.degressiveRewardStartCount` (default 4),
  `designParameters.degressiveFloorMultiplier` (default 0.25).
- **Zweck:** `[KA]` – Nach `degressiveRewardStartCount` wiederholten Kleinaufgaben flacht der
  Ertrag schrittweise bis auf `degressiveFloorMultiplier` ab, fällt aber NIE auf 0 (Abflachung
  statt Nullstellung; Bestrafungs-Verbot).

### Akzeptanzkriterien (GWT)
- **AK-BEL-03-1** Given `repeatedCount < degressiveRewardStartCount`, Then `multiplier === 1`
  (voller Ertrag). `// @req REQ-BEL-03`
- **AK-BEL-03-2** Given `repeatedCount >= degressiveRewardStartCount`, Then `multiplier` fällt
  degressiv (geometrisch, `0.85^beyond`) ab. `// @req REQ-BEL-03`
- **AK-BEL-03-3** (Floor) Given beliebiger `repeatedCount`, Then `multiplier >= degressiveFloorMultiplier`
  und der Ertrag > 0 (nie Null). `// @req REQ-BEL-03`
- **AK-BEL-03-4** (Grenzttest) Given sehr großer `repeatedCount`, Then `multiplier === degressiveFloorMultiplier`
  (asymptotischer Floor, niemals darunter, niemals 0). `// @req REQ-BEL-03`
- **AK-BEL-03-5** (Persistenz) Given abgeschlossene Aufgabe, Then Punktestand, Tages-Zähler und
  letztes Belohnungsereignis werden lokal persistiert. `// @req REQ-BEL-03`

---

## 4. Integration & State

`TaskEngineState` erweitert (lokal persistiert):
- `points: number` (Punktestand, kumulativ).
- `repeatedSmallTaskCount: number` (für Degression; vorhanden).
- `dailySmallTaskCount: number` + `activeDayKey: string` (Tages-Zähler, pro Tag reset).
- `lastReward: RewardEvent | null` (letztes Belohnungsereignis: base, multiplier, core, bonus, total, bonusGranted, probability, at).

`rewardEngine.ts` (rein, kein React):
- `computeBaseReward(kind)` determinist.
- `computeDegressiveMultiplier(repeatedCount)` aus `designParameters`, nie < Floor, nie 0.
- `computeReward(input, rng)` → `RewardResult` (core + variable bonus).
- `getTransparencySnapshot(repeatedCount)` → `TransparencySnapshot`.
- `mulberry32(seed)` / `defaultRng()` für reproduzierbare Tests.

---

## 5. Sprint 2 – Definition of Done

- `npm run build` (`tsc --noEmit && vite build`) läuft fehlerfrei.
- `npm run test` (Vitest) läuft fehlerfrei; `rewardEngine.test.ts` (inkl. Grenztest, Multiplikator
  nie < Floor, nie 0) + `taskEngine.test.ts` grün.
- Belohnungs-Feedback in allen drei SensoryContext-Stufen (calm/balanced/vivid) + Transparenz-Drawer.
- Playwright-Screenshots unter `tests/e2e/screenshots/` (Task-Abschluss, degressive Abflachung,
  Transparenz-Drawer); visuell ruhig/konsistent.
- KEINE Unicode-Emojis im Code. `// @req`-Annotationen vorhanden.
- Alle Schwellenwerte nur in `src/config/designParameters.ts`.

---

## 6. Testmatrix

| Requirement | Core-Engine-Assertion (rewardEngine.test.ts) | UI-Assertion (Playwright) |
|-----------|------------------------------------------|-----------------------------|
| REQ-BEL-01 | `computeReward` determinist. pro `rng`; Bonus < probability; total > 0. | Feedback pro Reizstufe; Bonus-Highlight in `vivid`. |
| REQ-BEL-02 | `getTransparencySnapshot` liefert alle Felder. | Transparenz-Drawer zeigt Basis × Multiplikator + Wahrscheinlichkeiten. |
| REQ-BEL-03 | `computeDegressiveMultiplier` >= Floor, nie 0; Floor asymptotisch. | Degressive Abflachung nach N Aufgaben; Punktestand sinkt nicht auf 0. |

**NREF-Randbedingungen (bindend, alle Requirements):**
- Keine Bestrafung; Belohnung additiv, nie subtraktiv.
- Degressive Ertragsbegrenzung NIE nullstellen (Floor >= `degressiveFloorMultiplier`).
- Transparente Belohnungswahrscheinlichkeiten.
- Soziale Ko-Regulation strikt ohne individuelle Leistungserwartung / Sanktion.
- Alle Schwellenwerte nur in `src/config/designParameters.ts`.
