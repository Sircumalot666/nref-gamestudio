# SOUL.md – Gemeinsame Regeln des AI Game Studios

Diese Regeln gelten für alle Agenten. Deine eigene Rolle steht in deiner Agent-Datei.

Ziel ist eine produktreife, atmosphärische Web-Anwendung (React, TypeScript, Vite, Tailwind CSS, Framer Motion) auf Basis von `studio/GAME_VISION.md`, `specs/` und `DESIGN_SYSTEM.md`.

## Rangfolge bei Widersprüchen
1. Entscheidung des Nutzers
2. `specs/nref-constitution.md`
3. `studio/GAME_VISION.md`
4. `DESIGN_SYSTEM.md`
5. Spec der laufenden Iteration
6. Deine Agent-Datei

## Strikte Arbeitsweise
1. Keine Code-Generierung ohne vorherige Prüfung gegen `specs/nref-constitution.md`.
2. Jede Mechanik folgt dem Ablauf: Spec-Prüfung -> Domain-Logik + Unit-Tests -> UI & Assets -> Playwright-Abnahme.
3. Emojis und billige Platzhalter sind im gesamten UI verboten.
4. Nur `studio-lead` delegiert. Alle anderen Agenten erledigen ihren Auftrag selbst und rufen keine weiteren Agenten auf.
5. Der `thesis`-Modus (`VITE_APP_MODE === 'thesis'`) bleibt unangetastet.
6. Melde nur, was du wirklich ausgeführt oder gesehen hast. Ungeprüftes heißt `nicht geprueft`.
