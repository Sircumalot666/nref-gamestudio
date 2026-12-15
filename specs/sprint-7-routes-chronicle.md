# Sprint 7 – Sternen-Routen, Observatoriums-Chronik & Spielstand-Backup (`full`)

> Verbindlicher Akzeptanz- und Spezifikations-Entwurf fur den Branch `feat/full-game-studio`
> (Target B, `VITE_APP_MODE=full`). Grundlage: `AGENTS.md`, `DESIGN_SYSTEM.md`,
> `specs/nref-constitution.md`, `specs/design-parameters.json`, `specs/produktkonzept.md`,
> `specs/sprint-5-observatory-world.md`, `specs/sprint-6-expeditions.md`.
> Keine Unicode-Emojis; eigene SVGs, Lucide-Icons, Framer-Motion, gekoppelt an `useSensory()`.

---

## 0. Einordnung & harte Schutzregeln

- **Naechste Referenz:** `[REQ-ZIEL-01]` wird im `full`-Modus ERWEITERT (Kampagnen-Verwaltung),
  wobei ihre Kern-Invariante UNANTASTBAR bleibt; `[REQ-ERF-03]`-Geist traegt die Chronik
  (rein lokal, positiv); Backup folgt `[Kat. A]`-Datenhygiene (validiert, deterministisch).
- **Thesis-Isolation:** Im `thesis`-Modus bleiben Routen-Umschalter, Chronik-Drawer und
  Backup-Funktionen vollstaendig ungerendert; thesis-Suiten muessen 15/15 weitergruene.

---

## 1. Sternen-Routen (Kampagnen-Verwaltung)

Nutzer koennen MEHRERE Hauptziele als separate Sternen-Routen anlegen, benennen und wechseln.

### Harte Invariante (NREF-bindend)
> Auf der Fokus-Buehne ist zu JEDEM Zeitpunkt hoechstens EINE Route aktiv — und darauf
> wiederum GENAU EIN naechster Schritt sichtbar. Kein Multi-Tasking-Split, keine
> Parallel-Anzeige zweiter Routen. Beim Anlegen/Wechseln wird die bisher aktive Route
> INTAKT BEISEITE GELEGT (geparkt, nichts verloren) — nie gleichzeitig sichtbar.

Weitere Regeln: Anlegen erfordert Namen (+ mindestens einen Schritt); Wechsel ist jederzeit
moeglich; abgeschlossene Routen koennen ARCHIVIERT werden (verschwinden von der Buehne,
bleiben lesbar erhalten); Loeschen/Verwerfen existiert NICHT (Positiv-Bestand).

### Akzeptanzkriterien (GWT)
- **AK-ROUTE-01** Given aktive Route A, When Route B angelegt wird, Then ist B aktiv und A
  intakt geparkt; die Buehne zeigt ausschliesslich Bs naechsten Schritt. `// @req REQ-ZIEL-01`
- **AK-ROUTE-02** Given geparkte Route A, When Rueckschlag auf A, Then kehrt ihr exakter
  Zustand (Schritte, Fortschritt) unveraendert zurueck und B wird geparkt. `// @req REQ-ZIEL-01`
- **AK-ROUTE-03** (Invarianten-Nachweis) Given beliebiges Routing, Then gilt IMMER:
  `activeMainGoalId != null -> mainGoals enthaelt GENAU EIN unvollendetes Ziel`.
  `// @req REQ-ZIEL-01`
- **AK-ROUTE-04** Given abgeschlossene aktive Route, When archiviert, Then ist die Buehne
  leer (Idle-Anker) bis eine Route gewaehlt/neu angelegt wird. `// @req REQ-ZIEL-01`

---

## 2. Observatoriums-Chronik (Positive-Only)

ZEITLOSES Archiv positiver Ereignisse: `step_completed`, `module_upgraded`,
`sector_discovered`, `expedition_deposited`.

### Harte Schutzregel
> Reine Positiv-Chronik: KEINE Kalender-/Luecken-Darstellung, KEINE Inaktivitaets-Warnung,
> KEIN Streak-Zaehler, KEIN Datumsdruck in der Anzeige (Sortierung intern erlaubt).

### Akzeptanzkriterien (GWT)
- **AK-CHR-01** Given eines der vier Ereignisse, Then entsteht ein Chronikeintrag mit Typ +
  sprechendem Label (neueste oben, Obergrenze 200). `// @req REQ-ERF-03`
- **AK-CHR-02** (Negative-Free) Given die Chronik-Struktur, Then existiert keine Funktion, die
  Luecken analysiert, Streaks fuehrt oder Warnungen erzeugt (struktureller Test). `// @req REQ-ERF-03`
- **AK-CHR-03** Given der Drawer, Then listet er Eintraege zeitlos (ohne Datum/Uhrzeit) gruppiert
  nach Symbol; leer-Zustand bleibt ruhig. `// @req REQ-ERF-03`

---

## 3. Spielstand-Sicherung (Export/Import)

- **Export:** deterministisches JSON (`nref.save.v1`) des VOLLSTAENDIGEN Zustands:
  Fokus-Energie, Routen (aktiv+geparkt+archiviert), Schritte, Observatoriums-Stufen,
  entdeckte Sektoren, Expeditionsstaende, Chronik, Belege, Reiz-Modus.
- **Import:** Schema-validiert; fremder `buildMode` wird auf den LAUFENDEN Modus normiert;
  defekte Payloads werden GANZ abgewiesen (keine Teilverarbeitung, kein Zustandsverlust).

### Akzeptanzkriterien (GWT)
- **AK-SAVE-01** Given beliebiger Zustand, Then erzeugt der Export stabiles, parsebares JSON
  mit `schema === 'nref.save.v1'` und eingebettetem Zustand. `// @req REQ-ERF-03`
- **AK-SAVE-02** (Roundtrip) Given Export-String, Then gleicht Import nach Reset den
  Originalzustand tiefgleich wieder her (bis auf laufenden `buildMode`). `// @req REQ-ERF-03`
- **AK-SAVE-03** (Robustheit) Given defekte Payloads (kaputtes JSON, falsches Schema,
  fehlender `state`-Zweig, falsche Typen), Then wird der Import GANZ abgewiesen und der
  laufende Zustand bleibt unveraendert. `// @req REQ-ERF-03`
- **AK-SAVE-04** Given erfolgreicher Import, Then persistiert der neue Zustand sofort lokal.
  `// @req REQ-ERF-03`

---

## 4. Architektur

- `src/core/chronicleEngine.ts` (rein): `ChronicleEntry`, `recordChronicle(entries, kind,label)`,
  `serializeSave(state)`, `parseSaveEnvelope(raw)` (Diskriminator + Feldvalidierung),
  `SAVE_SCHEMA`-Konstante. KEINE Zeitanalyse, KEIN Strecktracking.
- `taskEngine.ts`: `parkedRoutes: ParkedRoute[]` (name, goal, archived) neben dem
  BESTEHENDEN Einzel-Slot; Actions `createRoute(name, steps)`, `switchRoute(routeId)`,
  `archiveActiveRoute()`; Chronik-Hooks in den vier Ereignisfunktionen; `exportSave`/
  `applyImportedSave` an der Factory.
- UI: `RouteSwitcher.tsx` (oberhalb der Buehne, full-only, calm eingeklappt),
  `ChronicleDrawer.tsx` (Top-Bar-Trigger, zeitlose Liste + Export/Import).

---

## 5. Sprint 7 – Definition of Done

- Gates gruene (`tsc`, `build`, `test` inkl. Roundtrip + Defekt-Abweisung + Invarianten-Test).
- Full-E2E: zwei Routen anlegen/wechseln, Chronik-Eintraege sichtbar, Export-Download +
  Import-Aenderung; Screenshots `full-routes.png`, `full-chronicle.png`.
- Thesis-Regression 15/15; Emoji-Scan 0 Treffer.

---

## 6. Testmatrix

| Fall | Core-Assertion | UI-Assertion (full) |
|------|----------------|---------------------|
| Anlegen/Wechseln | A geparkt intakt, B aktiv | Chips wechseln, Buehne folgt |
| Invariante | genau 1 unvollendetes Ziel aktiv | nur 1 Schritt sichtbar |
| Archivieren | Buehle leer, Route lesbar | Idle-Anker erscheint |
| Chronik-Hooks | 4 Arten erzeugen Eintraege | Liste zeigt Labels |
| Negative-Free | keine Luecken-/Streak-API | keine Datums-/Warn-UI |
| Export/Import | Deep-Equal-Roundtrip | Energieaenderung sichtbar |
| Defekte Payloads | Ganzabweisung | ruhige Fehlermeldung |
