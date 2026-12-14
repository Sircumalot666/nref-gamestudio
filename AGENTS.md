# AGENTS.md – Verbindliche Studio- & NREF-Regeln

## 1. Tech-Stack & Visueller Qualitätsstandard
- Stack: React, TypeScript (strict), Vite, Tailwind CSS, Framer Motion, Lucide-React.
- HARTES VERBOT: Keine Unicode-Emojis im gesamten UI-Code, keine ungestylten Standard-Buttons, keine "TODO"-Platzhalter.
- Alle visuellen Elemente müssen `DESIGN_SYSTEM.md` folgen (dunkles Atelier-/Observatorium-Theme, klare Typografie, subtile Glasmorphismus-Flächen, physikalisch weiche Übergänge).
- Globale Reiz-Steuerung: Jede Animation, Partikel-Darstellung, Informationsdichte und Audio-Rückmeldung muss den `SensoryContext` (`calm` | `balanced` | `vivid`) respektieren.

## 2. NREF-Compliance & Traceability
- Jede implementierte Mechanik muss im Code mit ihrer Anforderungs-ID annotiert sein: `// @req REQ-<BEREICH>-<NR>`.
- Konformitäts-Regeln (`specs/nref-constitution.md`):
  - Keine Bestrafung oder Streak-Verlust bei verstrichenen Fristen.
  - Degressive Ertragsbegrenzung bei wiederholten Kleinaufgaben (niemals Nullstellung).
  - Transparente Darstellung der Belohnungswahrscheinlichkeiten im UI.
  - Soziale Ko-Regulation (Body Doubling) strikt ohne individuelle Leistungserwartung oder Sanktion.
- Parametertrennung: Alle Schwellenwerte (Zeitfenster, Multiplikatoren, Degressionskurven) liegen ausschließlich in `src/config/designParameters.ts`.

## 3. Dual Build-Targets (`VITE_APP_MODE`)
- `thesis`: Aktiviert ausschließlich die 12 im Einzelbetrieb prüfbaren Mechaniken mit lokaler Persistenz und synthetischen Beispieldaten (keine externen Requests, keine Art.-9-DSGVO-Daten).
- `full`: Aktiviert alle ~20 Mechaniken inklusive Multi-User-Sync und Basisaufbau.

## 4. Definition of Done
- `npm run build` und `npm run test` laufen fehlerfrei durch.
- Playwright-Screenshot bestätigt visuell ruhige, konsistente Darstellung in allen drei `SensoryContext`-Stufen.
