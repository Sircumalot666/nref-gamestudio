# Sprint 6 – Sternenkarten-Expeditionen & kooperatives Gemeinschaftsziel (`full`)

> Verbindlicher Akzeptanz- und Spezifikations-Entwurf fur den Branch `feat/full-game-studio`
> (Target B, `VITE_APP_MODE=full`). Grundlage: `AGENTS.md`, `DESIGN_SYSTEM.md`,
> `specs/nref-constitution.md`, `specs/design-parameters.json`, `specs/produktkonzept.md`,
> `specs/sprint-5-observatory-world.md`. Schwellenwerte nur in `src/config/designParameters.ts`.
> Keine Unicode-Emojis; eigene SVGs, Lucide-Icons, Framer-Motion, gekoppelt an `useSensory()`.

---

## 0. Einordnung

- **Naechste NREF-Referenzen:** `[REQ-SOZ-02]` Kooperative Gemeinschaftsziele ohne individuelle
  Leistungserwartung — **Status `[KA]`** (kooperativer Meilenstein mit freiwilliger Einzahlung,
  simulierten Basisbeitraegen und garantiert straffreiem Ausgang). Die Himmelskartierung
  verlaengert den konformen Basisaufbau aus `[REQ-BEL-04]` (Sprint 5).
- **Thesis-Isolation:** Im `thesis`-Modus bleibt alles unveraendert auf Stand `v1.0-thesis`
  (Atlas/Expedition rendern nicht; thesis-Suiten muessen 15/15 weitergruene).

---

## 1. Sternenkarten & Himmelskartierung

Vier Himmelssektoren, deren ENTSPERRUNG an Sternwarten-Ausbautufen geknuenft ist:

| Sektor | Entsperrbedingung | Konstellationscharakter |
|--------|--------------------|-------------------------|
| `orion_nebula` | `telescope >= 1` | Jagdgurt mit Nebelhof |
| `lyra_veil` | `astrolabe >= 2` | Leier-Schleier (fuempteckig) |
| `cygnus_band` | `relay >= 2` | Kreuzband des Schwans |
| `draco_depth` | Summe aller Ausbaustufen `>= 4` | Tiefe Schlange (Zickzack) |

### Regeln
1. **Dauerhafter Atlas:** Einmal kartierte Sektoren bleiben PERMANENT verzeichnet; es existiert
   strukturell keine Funktion, die Entdeckungen entfernt (kein Verlust, kein Decay).
2. **Kartierung per Klick:** Freigeschaltete, noch nicht verzeichnete Sektoren lassen sich mit
   einem Klick kartieren; gesperrte zeigen VORHER klar die benoetigte Modul-Stufe.
3. **Keine Kosten-/Zeithuerden** fuer die Kartierung selbst (der Ausbau ist der Schluessel).

### Akzeptanzkriterien (GWT)
- **AK-ATLAS-01** Given `telescope`-Stufe 1, Then ist `orion_nebula` entsperrt; analog
  Astrolabium 2 / Relaisturm 2 / Gesamtsumme 4 fuer die anderen. `// @req REQ-SOZ-02`
- **AK-ATLAS-02** Given entsperrter, unverzeichneter Sektor, When „Kartieren" gewählt, Then
  erscheint er dauerhaft im Atlas (Wiederholen ist wirkungslos — Identitaet). `// @req REQ-SOZ-02`
- **AK-ATLAS-03** (Permanenz) Given verzeichnete Sektoren, When beliebig viel Zeit vergeht und
  der Spielstand neu laedt, Then sind exakt dieselben Sektoren verzeichnet. `// @req REQ-SOZ-02`
- **AK-ATLAS-04** Given gesperrter Sektor, Then nennt die UI die fehlende Modul-Stufe und die
  Kartier-Aktion ist nicht erreichbar. `// @req REQ-SOZ-02`

---

## 2. Kooperatives Gemeinschaftsziel (ohne Gruppenzwang)

Gemeinsamer Expeditions-Meilenstein **„Sektor-Kartierung Orion-Nebel"**:

- **Beitragsquelle 1 (simuliert):** feste Basis-Beitraege aus dem Observatoriums-Strom
  (`expeditionSimulatedCommunityBase`, default 320) — klar als simuliert gekennzeichnet.
- **Beitragsquelle 2 (echt, freiwillig):** jeder abgeschlossene Fokus-Schritt erhoehrt
  AUTOMATISCH das persoenliche **Beitrags-Potential** (`expeditionPending`); die tatsaechliche
  Einzahlung in den Gemeinschaftsstand erfolgt NUR per freiwilligem Klick („Einzahlen").
- **Ziel:** `expeditionCommunityTarget` (default 750). Erreichen wird ruhig gefeiert; das
  NICHT-Erreichen loest NIEMALS Strafe, Abbau oder Verfall aus.

### Akzeptanzkriterien (GWT)
- **AK-EXP-01** Given abgeschlossener Fokus-Schritt, Then waechst `expeditionPending` um 1 —
  ohne dass irgendwelche anderen Werte sinken. `// @req REQ-SOZ-02`
- **AK-EXP-02** Given Pending > 0, When „Einzahlen" gewählt, Then wandert das Gesamte Potential
  in den Gemeinschaftsstand (`deposited`) und Pending ist 0. `// @req REQ-SOZ-02`
- **AK-EXP-03** (Keine Einzel-Rankings) Given die Expeditionsleiste, Then zeigt sie NUR den
  gemeinsamen Gesamtfortschritt — keine Namen, keine Rangliste, keine Inaktivitaets-Sichtbarkeit.
  `// @req REQ-SOZ-02`
- **AK-EXP-04** (Straffrei) Given verfehltes Ziel, Then gibt es keinen Abzug, keinen Verfall
  von Atlas/Modulen/Energie und keine Mahn-Darstellung. `// @req REQ-SOZ-02`
- **AK-EXP-05** (Simulations-Kennzeichnung) Given die Leiste, Then ist der simulierte
  Basisanteil als solcher ausgewiesen. `// @req REQ-SOZ-02`
- **AK-EXP-06** (Fortbestand) Given Gemeinschaftsstand, Then bleibt er permanent persistiert
  (identisches Reload-Verhalten wie AK-ATLAS-03). `// @req REQ-SOZ-02`

---

## 3. Neue Parameter

- `expeditionCommunityTarget`: default 750, min 100, max 5000 (operator)
- `expeditionSimulatedCommunityBase`: default 320, min 0, max 2000 (operator)

---

## 4. Architektur

- `src/core/expeditionEngine.ts` (rein): `SKY_SECTORS` (incl. SVG-Sternenkoordinaten),
  `isSectorUnlocked(levels, sector)`, `getAtlasCards(levels, discovered)`,
  `discoverInto(discovered, id)` (dedupe, additiv), `getExpeditionMeter(deposited, pending)`,
  `depositPending(deposited, pending)`.
- `taskEngine.ts`: neue Staate `discoveredSectors: string[]`, `expeditionPending`,
  `expeditionDeposited`; `completeActiveStep` inkrementiert Pending; Actions
  `discoverSector(id)` / `depositExpedition()`; Views `getAtlasCards`/`getExpeditionMeter`.
- UI: `StarAtlasPanel.tsx` + Expeditionsleiste, gemountet in `ObservatoryDeck` (nur full).

---

## 5. Sprint 6 – Definition of Done

- Gates gruene: `tsc --noEmit`, `npm run build`, `npm run test` (inkl. Freischalt-, Permanenz-,
  Kein-Abzug-Tests).
- Full-E2E (`sprint6.spec.ts` via `playwright.full.config.ts`): Sektor-Entdeckung nach
  Modul-Upgrade + Expeditionsfortschritt; Screenshots `full-atlas-*.png`.
- Thesis-Regression 15/15; Emoji-Scan 0 Treffer.

---

## 6. Testmatrix

| Fall | Core-Assertion | UI-Assertion (full) |
|------|----------------|---------------------|
| Freischaltung | Schwellen exakt (Modul/Summe) | Tile entsperrt nach Upgrade |
| Kartierung | dedupe/additiv, permanent | „Verzeichnet"-Tag nach Klick |
| Sperr-Hinweis | requirementText korrekt | benoetigte Stufe sichtbar |
| Auto-Pending | Schritt -> Pending+1 | Chip zaehlt mit |
| Einzahlung | Pending->Deposited, Pending 0 | Balken waechst, Chip leert |
| Kein Ranking | Meter ohne Namensfelder | keine Listen/Namen |
| Straffrei | keine Senkfunktion existiert | ruhige Darstellung |
