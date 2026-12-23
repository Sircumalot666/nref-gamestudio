# AGENTS.md -- Projekt-Verfassung fuer nref-gamestudio (Branch exp/tcg-aether-chronik)

## 1. Unverrueckbare Schutzgrenzen (NEVER VIOLATE)
- **Thesis-Isolation:** `VITE_APP_MODE === 'thesis'`, `.env.local` (SHA-256 `6DBC1DBD941D3A6EB7C5294FD6FEB004A0F659F4A628D5CFD8A72CF999F8CB23`), `src/config/designParameters.ts`, `vite.config.ts` und `playwright.full.config.ts` duerfen NIEMALS veraendert werden.
- **Code-Grenze:** Gesamter Spiel- und Cockpit-Code liegt strikt in `src/gamejam/`.
- **Single Source of Truth:** Alle Kosten, Quoten, Pity-Werte, Kartenwerte, Boss-HP und Schwellenwerte stehen ausschliesslich in `src/gamejam/config/jamParameters.ts` (jeder Block mit `// @req REQ-TCG-...`).
- **Playtest-Tabu:** `studio/PLAYTEST.md` gehoert ausschliesslich dem Menschen. Kein Agent darf sie editieren.
- **Cockpit-Schutz:** Das bestehende Ein-Seiten-Cockpit (`src/gamejam/ui/cockpit/`, `src/gamejam/ui/planner/` sowie Zeitblock-, Split-, Leitstern-, Ideen- und Rueckblick-Logik) bleibt voll funktionsfaehig und wird nicht durch Werkstatt-Altlasten oder Umbauten beschaedigt.

## 2. UI-, NREF- und Qualitaets-Invariante
- **0 Glyphen-Muell:** Null Unicode-Emojis und null Haekchen-Symbole (U+2713 / U+2714) im gesamten Code, in Tests und in `studio/*.md`. Nutze saubere SVG-Icons und Klartext.
- **Strikt Ganzzahlen:** Jede sichtbare Zahl (Marken, Staub, Kosten, HP, Schaden, Restzeit) strikt ueber `Math.floor()`. Keine Nachkommastellen im DOM oder im Save-JSON.
- **Kein Canvas-Gebastel:** Karten, Symbole, Siegelring, Arena-Slots und Effekte als gestochen scharfe React/HTML/CSS/SVG-Komponenten.
- **Layout-Budget:** TopBar <= 52 px, BottomDock <= 56 px mit exakt 5 Buttons (`Cockpit`, `Booster`, `Deck & Album`, `Arena`, `Haendler`), exakt EIN Audio-Mute-Button (ueber zentrales `JamAudio`), EINE Reiz-Modus-Flaeche (`Ruhig` / `Normal` / `Lebhaft`), Esc + Fokus-Falle + Fokus-Restore bei allen Modals.
- **NREF-Ethik:** Kein Echtgeld, kein Verfall, kein HP-Verlust durch verpasste Aufgaben, keine zerbrechlichen Streaks, volle Klartext-Offenlegung aller Drop- und Pity-Quoten, keine simulierten Beinahe-Treffer.
- **Save-Vertrag:** Additiv unter bestehendem Key `gamejam.venture.v4` (neuer Zweig `tcg`), dirty-getrackter Autosave-Debounce 1500 ms + `pagehide`-Flush + bestehender Multi-Tab-Waechter.

## 3. Arbeits- und Anti-Fabrikations-Gesetz
- **Disk-Wahrheit vor Wort:** Behaupte niemals, eine Datei geaendert, einen Test bestanden oder einen Server gestartet zu haben, ohne den echten Tool-Call ausgefuehrt und die echte Ausgabe gelesen zu haben.
- **Kein Narrations-Geist:** Wenn ein Edit noetig ist, fuehre das `edit`-Tool aus statt den Code nur im Chat zu erklaeren.
- **Windows / PowerShell 5.1:** Im Shell-Tool auf Windows niemals `&&` verketten, wenn PowerShell 5.1 laeuft; nutze einzelne Befehle oder `; if ($LASTEXITCODE -eq 0) { ... }`.
- **Thesis-Verifikation (exakt):** Niemals gegen den laufenden Full-Preview testen. Immer separater Build mit Prozess-Env `VITE_APP_MODE=thesis` in `dist-thesis`, Hash-Divergenz gegen `dist/` beweisen, Preview auf eigenem Port starten und alle 15 Thesis-Playwright-Tests gruen belegen.
