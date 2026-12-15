# Sprint 1 – Fundament & Core-Interface

> Verbindlicher Akzeptanz- und Spezifikations-Entwurf. Grundlage: `AGENTS.md`,
> `DESIGN_SYSTEM.md`, `specs/nref-constitution.md`, `specs/design-parameters.json`,
> `specs/produktkonzept.md`.
> Alle Schwellenwerte liegen ausschließlich in `src/config/designParameters.ts`.
> Keine Unicode-Emojis im UI-Code. Framer-Motion-Übergänge. Lucide-Icons + eigene SVGs.

---

## 0. Legende

**Evidenzkategorien** (`specs/nref-constitution.md`)
- `[Kat. A]` belastbare Forschungsevidenz (repliziert / metaanalytisch)
- `[Kat. B]` eingeschränkte Evidenz (Einzelstudien / konfundiert)
- `[Kat. C]` Erfahrungswissen der Nutzergemeinschaft (z. B. Body Doubling)

**Urteilskategorien**
- `[K]` Konform – Randbedingungen unverändert erfüllt.
- `[KA]` Konform nach Anpassung – Zweck erhalten, Ausgestaltung entschärft.
- `[NK]` Nicht konform – zwingend durch konforme Alternative ersetzen.

**Build-Targets** (`VITE_APP_MODE`)
- `thesis`: nur die 12 im Einzelbetrieb prüfbaren Mechaniken, lokale Persistenz, synthetische Beispieldaten, keine externen Requests, keine Art.-9-DSGVO-Daten.
- `full`: alle ~20 Mechaniken inkl. Multi-User-Sync und Basisaufbau.

**GWT-Format** – Given / When / Then. „Core" = `src/core/taskEngine.ts`, „UI" = Render-Baum des `SensoryContext`.

---

## 1. REQ-REI-01 – Nutzerseitige Steuerung der Reizintensität

- **Status:** `[K]` · **Evidenz:** `[Kat. B]`
- **Parametrisierung:** `designParameters.defaultSensoryProfile` (default `balanced`,
  optionen `calm | balanced | vivid`, `configurableBy: "user"`).
- **Zweck:** Nutzer können die sensorische Belastung (Animation, Partikel, Informationsdichte,
  Audio-Cues) selbst bestimmen; jede Stufe respektiert `DESIGN_SYSTEM.md §Reiz-Stufen`.

| Stufe | Hintergrund-Animationen | Fokus-Schritt | Kontraste | Audio-Cues |
|-------|-------------------------|---------------|-----------|------------|
| `calm`  | keine | 1 sichtbar, reduziert | reduziert | keine |
| `balanced` | keine, aber sanfte Transition `duration: 0.25` | 1 sichtbar, dezent | Standard | optional, subtil |
| `vivid` | animierte Basis-Elemente | vollständig | erhöht | aktiv |

### Akzeptanzkriterien (GWT)
- **AK-REI-01-1** Given ein neu initialisierter `SensoryContext`, When das Profil geladen wird,
  Then `mode === "balanced"` (default) gelb. `// @req REQ-REI-01`
- **AK-REI-01-2** Given jeder der drei Modi, When der Reiz-Regler in der Top-Bar bedient wird,
  Then der `SensoryContext` liefert genau einen der Werte `calm | balanced | vivid` und der
  Wert wird in `localStorage` persistiert. `// @req REQ-REI-01`
- **AK-REI-01-3** Given `calm`, When die App renderet, Then es gibt keine Hintergrund-Animation
  und nur 1 aktiver Fokus-Schritt ist sichtbar (Core liefert `activeStep` ausschließlich).
  `// @req REQ-REI-01`
- **AK-REI-01-4** Given `balanced`, When eine Zustandsänderung stattfindet, Then Framer-Motion-
  Übergänge mit `duration: 0.25` laufen; keine Partikel-Feedbacks. `// @req REQ-REI-01`
- **AK-REI-01-5** Given `vivid` und `build === "thesis"`, When eine Aufgabe abgeschlossen wird,
  Then ein (theoretisches) Partikel/Feedback-Anker erscheint; in `thesis` keine externen Requests.
  `// @req REQ-REI-01`
- **AK-REI-01-6** (Dual-Target) Given `thesis`, Then die Reiz-Steuerung ist funktional; Given
  `full`, Then zusätzlich animierte Basis-Elemente im `vivid`-Modus aktiv. `// @req REQ-REI-01`

---

## 2. REQ-ZIEL-01 – Beschränkung auf ein aktives Hauptziel

- **Status:** `[K]` · **Evidenz:** `[Kat. B]`
- **Parametrisierung:** `designParameters.maxActiveMainGoals` (default `1`, min `1`, max `3`,
  `configurableBy: "user"`).
- **Zweck:** Reduktion kognitiver Last; visuell als zentraler Fokus-Anker (SVG-Orbital).

### Akzeptanzkriterien (GWT)
- **AK-ZIEL-01-1** Given `activeMainGoal` ist gesetzt, When ein zweites Hauptziel aktiviert
  werden soll, Then die Engine lehnt es ab und behält `activeMainGoal` unverändert
  (Constraint `maxActiveMainGoals.default === 1`). `// @req REQ-ZIEL-01`
- **AK-ZIEL-01-2** Given ein Hauptziel wird abgeschlossen/abgesetzt, When kein anderes aktiv ist,
  Then die Fokus-Bühne zeigt genau einen „leeren" Anker-State (kein zweites Ziel erscheint).
  `// @req REQ-ZIEL-01`
- **AK-ZIEL-01-3** Given `maxActiveMainGoals` auf `2` (im zulässigen Bereich) gesetzt, Then dürfen
  maximal 2 Hauptziele existieren; die UI zeigt dennoch nur 1 als aktiven Fokus-Anker.
  `// @req REQ-ZIEL-01`
- **AK-ZIEL-01-4** (Bestrafungs-Verbot) Given ein überfälliges Hauptziel, Then es erfolgt KEIN
  Streak-Verlust und KEINE Bestrafung (nur ruhiger Hinweis `#A78BFA`). `// @req REQ-ZIEL-01`

---

## 3. REQ-FOK-01 – Fokusmodus mit genau einem sichtbaren Schritt

- **Status:** `[KA]` · **Evidenz:** `[Kat. B]`
- **Parametrisierung:** `designParameters.focusSessionDefaultMinutes` (default `25`, min `5`,
  max `90`, `configurableBy: "user"`).
- **Zweck:** Monotasks-Fokus; während aktiver Fokussitzung werden alle Nebenaufgaben/Brain-Dump-
  Invis ausgeblendet. `[KA]`: Sitzung ist sitzungsweise freiwillig; Belohnung richtet sich nach
  Schätzgenauigkeit, nicht nach Zeitstrafe.

### Akzeptanzkriterien (GWT)
- **AK-FOK-01-1** Given eine aktives Hauptziel mit Schritten, When der Fokusmodus aktiviert
  wird, Then die `taskEngine` liefert genau einen Schritt als `activeStep` (Array-Länge === 1
  im sichtbaren Kanal). `// @req REQ-FOK-01`
- **AK-FOK-01-2** Given aktive Fokussitzung, When die Brain-Dump-Inbox renderet, Then sie ist
  unsichtbar (opacity 0 / ausgeblendet). `// @req REQ-FOK-01`
- **AK-FOK-01-3** Given die Fokussitzung wird beendet, Then der nächste Schritt wird sichtbar
  (State-Machine Übergang `focussing -> ready`). `// @req REQ-FOK-01`
- **AK-FOK-01-4** (Bestrafungs-Verbot) Given ein Zeitfenstergrenze des Fokus wird überschritten,
  Then es erfolgt KEINE Zeitstrafe; die Belohnung ist an Schätzgenauigkeit gekoppelt.
  `// @req REQ-FOK-01`
- **AK-FOK-01-5** Given `calm`-Modus, Then während Fokus ist exakt 1 Schritt sichtbar und
  Information-Dichte minimal. `// @req REQ-FOK-01`

---

## 4. REQ-ERF-01 – Reibungsfreie Brain-Dump-Erfassung

- **Status:** `[K]` · **Evidenz:** `[Kat. C]`
- **Parametrisierung:** keine harte Schwellenwert-Pflicht (keine Multiplikatoren, keine Frist-
  Sanktion). Freitext-Schnelleingabe.
- **Zweck:** Minimale Reibung beim Erfassen; keine Pflichtfelder, kein Formular, keine Sanktion.

### Akzeptanzkriterien (GWT)
- **AK-ERF-01-1** Given die Schnell-Erfassungsleiste am unteren Rand, When der Nutzer einen
  Freitext eingibt und `Enter` drückt, Then der Eintrag wird ohne Pflichtfelder in die
  `brainDumpInbox` aufgenommen. `// @req REQ-ERF-01`
- **AK-ERF-01-2** Given ein Eintrag ohne Datum/Deadline/Feld, When gespeichert, Then es erfolgt
  KEINE Validierungs-Blockade (kein Pflichtfeld-Fehler). `// @req REQ-ERF-01`
- **AK-ERF-01-3** Given ein neuer Eintrag, Then er erhält einen `id`, `created`-Timestamp und
  Status `inbox`; er erscheint im Invis-List mit ruhigem Hinweis-Ton `#A78BFA` (kein Alarm-Rot).
  `// @req REQ-ERF-01`
- **AK-ERF-01-4** (Dual-Target) Given `thesis`, Then alle Einträge bleiben local (localStorage);
  es gibt keine externen Requests. `// @req REQ-ERF-01`
- **AK-ERF-01-5** Given aktive Fokussitzung (REQ-FOK-01), Then die Invis ist ausgeblendet,
  bleibt aber funktionsfähig (kein Datenverlust). `// @req REQ-ERF-01`

---

## 5. REQ-NOT-01 – Notfallmodus mit einer trivialen Aufgabe

- **Status:** `[KA]` · **Evidenz:** `[Kat. C]`
- **Parametrisierung:** Notfall-Dauer fix `2` Minuten (2-Minuten-Aufgabe); KEIN Alarm-Rot.
- **Zweck:** Überwindung exekutiver Startblockaden; ruhiger Einstieg mit genau einer trivialen
  Aufgabe. `[KA]`: statt Zeitstrafe wird eine geringe, sofortige Belohnung geboten.

### Akzeptanzkriterien (GWT)
- **AK-NOT-01-1** Given der Notfallmodus-Auslöser in der Top-Bar, When aktiviert, Then die
  Engine geht in State `emergency` und liefert genau EINE triviale 2-Minuten-Aufgabe
  (`activeStep` Länge === 1, `durationMinutes === 2`). `// @req REQ-NOT-01`
- **AK-NOT-01-2** Given `emergency`-State, Then das Overlay renderet ruhig (Tonen aus
  `DESIGN_SYSTEM.md`), KEIN Alarm-Rot, nur `#A78BFA` (ruhiges Violett) als Hinweis.
  `// @req REQ-NOT-01`
- **AK-NOT-01-3** Given die 2-Minuten-Aufgabe wird abgeschlossen, Then die Engine kehrt in den
  Zustand `ready`/`focussing` zurück und die vorherige Fokussitzung bleibt erhalten (kein
  Datenverlust, keine Bestrafung). `// @req REQ-NOT-01`
- **AK-NOT-01-4** (Bestrafungs-Verbot) Given der Notfallmodus wird verlassen, ohne dass die
  Aufgabe abgeschlossen wird, Then es erfolgt KEIN Streak-Verlust und KEINE Bestrafung.
  `// @req REQ-NOT-01`
- **AK-NOT-01-5** (Reiz-Respekt) Given `calm`-Modus und `emergency`, Then das Overlay ist
  besonders gedämpft (keine Animation, minimaler Kontrast). `// @req REQ-NOT-01`

---

## 6. Sprint 1 – Definition of Done

- `npm run build` (tsc + vite build) läuft fehlerfrei.
- `npm run test` (Vitest) läuft fehlerfrei; alle Unit-Tests für `src/core/taskEngine.ts` sind grün.
- Playwright-Screenshots unter `tests/e2e/screenshots/` für `calm`, `balanced`, `vivid` und
  Notfallmodus; visuell ruhig und konsistent in allen drei SensoryContext-Stufen.
- KEINE Unicode-Emojis im Code (stattdessen Lucide-Icons / eigene SVGs).
- Jede Mechanik trägt `// @req REQ-<BEREICH>-<NR>` im Code.
- Alle Schwellenwerte liegen ausschließlich in `src/config/designParameters.ts`.

---

## 7. Testmatrix

| Requirement | Core-Engine-Assertion (taskEngine.test.ts) | UI-Assertion (Playwright) |
|-----------|------------------------------------------|-----------------------------|
| REQ-REI-01 | `setSensoryMode` wechselt zwischen `calm\|balanced\|vivid`; Default `balanced`; Persistenz. | Regler in Top-Bar; visuelle Dichte pro Stufe. |
| REQ-ZIEL-01 | `setActiveMainGoal` verweigert >1 aktives Ziel bei `default=1`. | Fokus-Bühne zeigt genau 1 Anker; kein zweites Ziel. |
| REQ-FOK-01 | `activeStep` Länge === 1 während Fokus; State `focussing -> ready`. | Brain-Dump-Invis ausgeblendet; 1 Schritt sichtbar. |
| REQ-ERF-01 | `captureBrainDump` ohne Pflichtfelder; `id`/`created`/Status `inbox`. | Schnell-Erfassung am Rand; Enter speichert. |
| REQ-NOT-01 | `enterEmergency` liefert 1 Aufgabe `2min`; `exitEmergency` ohne Bestrafung. | Ruhiges Overlay; kein Alarm-Rot. |

**NREF-Randbedingungen (bindend, alle Requirements):**
- Keine Bestrafung / kein Streak-Verlust bei verstrichenen Fristen.
- Degressive Ertragsbegrenzung NIE nullstellen (Floor >= `degressiveFloorMultiplier`).
- Transparente Belohnungswahrscheinlichkeiten (falls im Sprint sichtbar).
- Soziale Ko-Regulation strikt ohne individuelle Leistungserwartung / Sanktion.
- Alle Schwellenwerte nur in `src/config/designParameters.ts`.
