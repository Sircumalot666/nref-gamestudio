# Sprint 3 – Zeitsteuerung, Objektpermanenz, lokale Belege & asynchroner Aktivitätsstrom

> Verbindlicher Akzeptanz- und Spezifikations-Entwurf. Grundlage: `AGENTS.md`,
> `DESIGN_SYSTEM.md`, `specs/nref-constitution.md`, `specs/design-parameters.json`,
> `specs/produktkonzept.md`, `specs/sprint-1-core.md`, `specs/sprint-2-economy.md`.
> Alle Schwellenwerte ausschließlich in `src/config/designParameters.ts`.
> Keine Unicode-Emojis im UI-Code. Lucide-Icons + eigene SVGs, gekoppelt an `useSensory()`.
> Schliesst die letzten 4 Mechaniken von Target A (`thesis`) ab.

---

## 0. Legende

Wie in Sprint 1/2: Evidenz `[Kat. A|B|C]`, Urteile `[K|KA|NK]`, GWT = Given/When/Then.
„Core" = `src/core/focusSessionEngine.ts` / `src/core/taskEngine.ts`, „UI" = Render-Baum.

**Bindende NREF-Randbedingungen (alle Requirements):**
- Keine Bestrafung / kein Streak-Verlust — insbesondere bei Zeitüberschreitung.
- Belohnung additiv; Degression nie nullstellen.
- Soziale Ko-Regulation ohne individuelle Leistungserwartung; Inaktivität unsichtbar.
- Alle Schwellenwerte nur in `src/config/designParameters.ts`.

---

## 1. REQ-FOK-02 – Fokussitzung mit Zeitfenster und optionalem Ablenkungsschild

- **Status:** `[KA]` · **Evidenz:** `[Kat. B]`
- **Anpassung gegenüber Ursprungsidee:** Ablenkungsschild ist sitzungsweise FREIWILLIG
  aktivierbar statt erzwungen; treffsichere Zeitschätzung erhält einen separaten Bonus
  (`estimationAccuracyBonusPoints`), während das Überschreiten des Zeitfensters NIEMALS
  Punktabzug oder Sanktion auslöst.
- **Parametrisierung:** `focusSessionDefaultMinutes` (bestehend, 25),
  `estimationAccuracyBonusPoints` (neu, 5), `estimationTolerancePercent` (neu, 20).

### Akzeptanzkriterien (GWT)
- **AK-FOK-02-1** Given eine gestartete Fokussitzung mit geschätzter Dauer, When die Sitzung
  endet, Then die Evaluation vergleicht Ist- und Soll-Dauer rein informativ (Delta in Minuten).
  `// @req REQ-FOK-02`
- **AK-FOK-02-2** Given |Ist − Schätzung| ≤ `estimationTolerancePercent` der Schätzung, Then
  wird der Schätzbonus (`estimationAccuracyBonusPoints`) additiv gutgeschrieben. `// @req REQ-FOK-02`
- **AK-FOK-02-3** (Straf-Verbot) Given Ist > Schätzung jenseits der Toleranz, Then erfolgt
  KEIN Punktabzug, KEIN Streak-Verlust, KEINE Sanktions-Meldung; die Auswertung bleibt ruhig.
  `// @req REQ-FOK-02`
- **AK-FOK-02-4** Given das Ablenkungsschild ist sitzungsweise aktiviert, Then sind Inbox und
  Aktivitätsstrom während der Sitzung ausgeblendet; ohne Aktivierung bleiben sie sichtbar.
  `// @req REQ-FOK-02`
- **AK-FOK-02-5** (Reiz-Respekt) Given `calm`, Then die Sitzungs-Steuerung zeigt Zeiten rein
  textlich ohne Animation. `// @req REQ-FOK-02`

---

## 2. REQ-ERF-02 – Sichtbarmachung unbearbeiteter Einträge nach Frist

- **Status:** `[K]` · **Evidenz:** `[Kat. A]` (Objektpermanenz ohne Bedrohung)
- **Zweck:** Einträge der Brain-Dump-Inbox mit verstrichener Frist (`dueAt`) tauchen sanft im
  Ruhe-Violett `#A78BFA` wieder auf — ohne Alarm-Rot, ohne Streak-Verlust, ohne Bestrafung.

### Akzeptanzkriterien (GWT)
- **AK-ERF-02-1** Given ein Inbox-Eintrag mit `dueAt < now` und Status `inbox`, Then erscheint
  er im Selector `getOverdueInboxItems(now)` (älteste zuerst). `// @req REQ-ERF-02`
- **AK-ERF-02-2** Given ein Eintrag ohne `dueAt` oder mit Zukunft-Frist oder Status ≠ `inbox`,
  Then gilt er NICHT als überfällig. `// @req REQ-ERF-02`
- **AK-ERF-02-3** (Farbe) Given überfällige Einträge, Then die UI nutzt ausschliesslich
  `#A78BFA` (ruhiges Violett), niemals Rot. `// @req REQ-ERF-02`
- **AK-ERF-02-4** (Adoption) Given ein überfälliger Eintrag, When „Übernehmen" gewählt wird,
  Then wandert er als nächster offener Schritt ins aktive Hauptziel (oder begründet ein neues),
  ohne Bestrafung und ohne Löschung des Originaltexts. `// @req REQ-ERF-02`
- **AK-ERF-02-5** (Bestrafungs-Verbot) Given beliebig viele verstrichene Fristen, Then erfolgen
  keine Punktabzüge, kein Streak-Reset. `// @req REQ-ERF-02`

---

## 3. REQ-ERF-03 – Erfassung eines Aufgabenbelegs mit lokaler Speicherung

- **Status:** `[KA]` · **Evidenz:** `[Kat. B]`
- **Anpassung:** Freiwillige Text-/Metadaten-Belegnotiz pro Schritt, rein lokal persistiert;
  kein Upload an Dritte; KEIN Ertragsmultiplikator, der Freiwilligkeit faktisch aufhebt
  (Beleg bringt weder Bonus noch Malus).

### Akzeptanzkriterien (GWT)
- **AK-ERF-03-1** Given der aktive Schritt, When eine freie Belegnotiz gespeichert wird, Then
  werden `evidenceNote` und `evidenceRecordedAt` am Schritt persistiert. `// @req REQ-ERF-03`
- **AK-ERF-03-2** (Neutralität) Given gespeicherter Beleg, Then ändert sich der Punktestand
  NICHT (weder Bonus noch Abzug). `// @req REQ-ERF-03`
- **AK-ERF-03-3** (Lokalität) Given `thesis`, Then verlässt der Beleg das Gerät nicht
  (nur localStorage, keine externen Requests). `// @req REQ-ERF-03`
- **AK-ERF-03-4** (Leere) Given leere Notiz, Then wird nichts persistiert (kein Leer-Beleg).
  `// @req REQ-ERF-03`

---

## 4. REQ-SOZ-01 – Asynchroner Aktivitätsstrom mit gesetzten Beispieldaten

- **Status:** `[K]` · **Evidenz:** `[Kat. C]` (Body Doubling, Eagle et al.: Pol geringer Mutualität)
- **Zweck:** Reine Präsenz: asynchroner Strom klar als Beispieldaten gekennzeichneter Einträge;
  ohne gegenseitige Leistungserwartung, ohne Sichtbarkeit von Inaktivität.

### Akzeptanzkriterien (GWT)
- **AK-SOZ-01-1** Given `thesis`, Then stellt die Engine einen festen Satz synthetischer
  Beispiel-Einträge bereit, jeder klar als Beispieldata markiert (`kind: 'sample'`).
  `// @req REQ-SOZ-01`
- **AK-SOZ-01-2** Given der Strom, Then enthält er Kennzeichnung „Synthetische Beispieldaten
  (Demonstrationsbetrieb)" und KEINE Leistungs-, Vergleichs- oder Rangdarstellungen.
  `// @req REQ-SOZ-01`
- **AK-SOZ-01-3** (Unsichtbarkeit von Inaktivität) Given der Strom, Then gibt es keine
  Online-/Offline-Statusanzeigen und keine Abwesenheits-Indikatoren. `// @req REQ-SOZ-01`
- **AK-SOZ-01-4** (Reiz/Schild) Given `calm` oder aktives Ablenkungsschild, Then ist der Strom
  automatisch ausgeblendet. `// @req REQ-SOZ-01`
- **AK-SOZ-01-5** (Mutualität) Given der Strom, Then fordert er zu keiner Antwort, Bewertung
  oder Gegenleistung auf. `// @req REQ-SOZ-01`

---

## 5. Neue Parameter & Integrationspunkte

`design-parameters.json` / `designParameters.ts` (neu):
- `estimationAccuracyBonusPoints` (default 5, operator) — `// @req REQ-FOK-02`
- `estimationTolerancePercent` (default 20, operator) — `// @req REQ-FOK-02`

Neue Core-Datei `focusSessionEngine.ts` (rein, Zeit injiziert):
`startFocusSession`, `toggleShield`, `elapsedMinutes`, `evaluateSession` (Bonus ja/nein,
niemals Sanktion), `SessionEvaluation`.

`taskEngine.ts` Erweiterungen: `dueAt` + `getOverdueInboxItems(now)`, `adoptInboxItem`,
`evidenceNote`/`evidenceRecordedAt` + `recordEvidenceOnActiveStep`, `SYNTHETIC_ACTIVITY_FEED`
+ `getActivityFeed(buildMode)`, Sitzungszustand `focusSession`/`lastSessionEvaluation`.

---

## 6. Sprint 3 – Definition of Done

- `tsc --noEmit`, `npm run build`, `npm run test` fehlerfrei (Vitest: Timer, Schätzbonus ohne
  Zeitstrafe, überfällige Einträge, lokale Belege).
- UI: Sitzungs-Steuerung, violette Überfälligkeiten mit Ein-Klick-Adoption, Beleg-Notizfeld,
  Aktivitätsstrom mit Beispieldaten-Hinweis (ausgeblendet bei `calm`/Schild).
- Playwright-Erweiterung + neue Screenshots unter `tests/e2e/screenshots/`.
- KEINE Unicode-Emojis im Code; `// @req`-Annotationen überall.

---

## 7. Testmatrix

| Requirement | Core-Assertion (Vitest) | UI-Assertion (Playwright) |
|-----------|--------------------------|----------------------------|
| REQ-FOK-02 | Evaluate: Bonus innerh. Toleranz; Überziehen → kein Abzug, keine Sanktion. | Schild blendet Inbox/Strom aus; ruhige Auswertung ohne Straf-Wording. |
| REQ-ERF-02 | `getOverdueInboxItems` Filter + Sortierung; Adoption erhält Text. | Violetter Indikator; Ein-Klick-Übernahme. |
| REQ-ERF-03 | Beleg persistiert lokal; Punkte unverändert; Leer ignoriert. | Notizfeld speichert; Hinweis „rein lokal". |
| REQ-SOZ-01 | Feed nur Samples mit `kind:'sample'`; thesis-only. | Hinweis-Label sichtbar; ausgebld. bei calm/Schild. |

**NREF-Randbedingungen (bindend):** siehe §0 — insbesondere absolutes Straf-Verbot bei
Zeitüberschreitung und verstrichenen Fristen.
