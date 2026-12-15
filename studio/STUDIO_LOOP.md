# Autonomer Studio-Kreislauf (BA-Projekt: Maximal Game x Maximal ADHS)

Dieser Kreislauf steuert alle Iterationen auf dem Branch `exp/agent-gamejam`.
Der eingefrorene Thesis-Stand (`VITE_APP_MODE === 'thesis'`) bleibt dabei jederzeit unangetastet.

## Fester 5-Schritte-Zyklus pro Iteration

1. **Rahmen & Forschung (`@adhs-advocate` + `@game-director`)**
   - Pruefen den aktuellen Stand gegen den BA-Rahmen: Ist die ADHS-Wirkung wissenschaftlich belegbar? Ist die Spielmechanik fest an echte Aufgaben- und Zielerreichung gekoppelt?
   - Aktualisieren `studio/RESEARCH.md` mit fundierten Erkenntnissen (keine erfundenen Quellen!).

2. **Debatte & Konsens (`@game-director` vs. `@adhs-advocate`)**
   - Fuehren in `studio/DEBATE.md` eine direkte, konstruktive Debatte ohne Hoeflichkeitsfloskeln.
   - Ziel: Maximaler Idle-Game-Sog im Einklang mit wissenschaftlicher ADHS-Eignung (sofortiges Dopamin fuer echte Aufgaben, null Bestrafung, keine Hyperfokus-Falle).

3. **Bauauftrag (`@spec-architect`)**
   - Giesst den Konsens als klaren, ueberschaubaren Iterations-Plan (inkl. Mapping `ADHS-Mechanismus <-> Spielmechanik <-> Aufgaben-Kopplung`) in `studio/ITERATIONS.md`.

4. **Umsetzung (`@engine-dev` -> `@ui-artist`)**
   - Bauen die beschlossene Iteration eigenstaendig fuer `VITE_APP_MODE === 'full'` (echte Simulation, lebendige Welt, spuerbarer Juice, reibungsfreie eigene Aufgaben/Ziele).

5. **Abnahme & Naechster Impuls (`@qa-tester` -> `@game-director` + `@adhs-advocate`)**
   - `@qa-tester` prueft Technik, Thesis-Regression (15/15), 0 Emojis und erstellt Screenshots.
   - `@game-director` und `@adhs-advocate` geben ein kurzes, ehrliches Urteil ab ("Passt" vs. "Nachbessern") und formulieren direkt die Empfehlung fuer die naechste Iteration in `studio/ITERATIONS.md`.