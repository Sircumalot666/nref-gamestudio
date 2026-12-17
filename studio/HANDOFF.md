# Studio Handoff (Max. 40 Zeilen — lebender Kurzstatus)

- **PIVOT 2026-12-17 — KOMPLETT-NEUBAU NACH NEUEM GAME_VISION.md („VentureQIDLE x NREF", 62-Zeilen-Fassung):** Flache Iter-6-Mechanik (3-Bauteile-Ausbauten, HUD-Kasten, Werkstück-Logik, alte Expeditions-/Kisten-Logik) wird durch vollwertiges Cozy-Sci-Fi-Idle- und Crafting-Spiel ersetzt. PHASE 1/3 = Konfiguration, Ökonomie-Kern & Aufgaben-Planer (User-Briefing). Sektionen unterhalb = Historie.
- **PHASE 1 ABGESCHLOSSEN (17.12., Deputat):** tsc 0 · Vitest 295/295 (gamejam 163/163) · Thesis-Playwright 15/15 · Emoji 0 · Build 0 (Chunk 83,63, 24,37 kB/gz) · Live-Flow-Shot `ph1-aufgaben-flow.png` (85/5/45-Ganzzahl-Beweis, 1 Audio-Button, ≥ 75 % Bühne) · Alt-Spec ersetzt: `venture-phase1.spec.ts`.
- **HISTORIE ITER 6 (konserviert):** SHIP MIT AUFLAGEN (Retter-Scorecard 32/50) · Zombie-Ökonomie gestoppt (4 autonome Rohre via legacyOn-Guard, 11 Zeilen) · Auflagen (Kisten-Ritual in-situ, Audio-Ohr-Check, Skylight-Kaltstart-Artefakte, Multi-Tab-CAS ≤ 2 s) — Kisten-/Expeditions-Gameplay wird in Phase 2/3 des Neubaus neu verankert.

- **STATUS ITERATION 3 „SEELE AN BOORD": ABGESCHLOSSEN** — W1 Ökonomie 94/94 · W2 Canvas-Welt · W3 Panels (Crew-Anker, Relikt-Identität, Ankunftsfeier) · QA-Proxy grün, Shots `iter3-start/active.png` frisch · Verify: tsc 0 · gamejam 95/95 (20 Dateien) · Root 227/227 (29 Dateien) · Build grün (Chunk 162,12 kB / gzip 49,0 kB) · Playwright 15/15 (thesis-Override, `.env.local` unangetastet) · Ping 179 ms, Bernstein 118 ms, Cluster 4/5, 0 Konsolen-/Seitenfehler.
- **Desync-Fix („Unterwegs" vs. Save `active=null`, 3× repliziert):** Platte-Lesung im Debounce-Fenster (`JamEngine.ts:778`) erntete den Vor-Start-Stand; Fix = synchrone `flushSave()` direkt im Start-Commit (`JamEngine.ts:1714`); Regression `expedition.test.ts:183`. Skript-Injektion bleibt bewusst legitim: skript-only Beschleunigung über den gültigen Save-Pfad, Produktcode unberührt.
- **Branch:** `exp/agent-gamejam`
- **STATUS ITERATION 2: ABGESCHLOSSEN** — Polish-Pass P1–P4 (Float-Leak, EaseSwitch-Umbruch, „Steine"→Bauteile, Schmiede-zu) + Ausbau-Akkordeon-Regression; Details in Git-Historie dieser Datei.
- **STATUS ITERATION 5 „DIE WERKSTATT" — BAU ABGESCHLOSSEN, OFFIZIELLE QA-ABNAHME GRÜN (Deputy, 2026-12-16):** Vertikalschnitt nach GAME_VISION §5 — W1 Gate `legacyStation.enabled=false` (Alt geparkt, Markup gekapselt) · W2 Phasenmaschine coldEmergency→ceremony(transient)→warmHome in `engine/systems/werkstatt.ts` + asset-getreue Szene (2 Tafeln Crossfade, Sternfeld im Dachlicht, Okafor 2 Posen, Drohne erst nach Durchbruch, Partikel nur via `ParticlePool`) · W3 genau 1 aktive Aufgabe, kein Auto-Nachschub · W4 Leichter Tag kalendertagsweit, Faktor 0,5 · W5 Completion SYNCHRON (Callback+Event im selben Tick) · W6 Durchbruch bei 3, GENAU EINMAL persistent, Alt-Saves starten bei 0; Saves additiv. Neu: `ui/workshop/*`; geändert: `JamRoot.tsx`.
- **QA-PROTOKOLL ITER 5 (echte Läufe):** tsc 0 · gamejam-Vitest 22 Dateien/128 Tests · gesamt 31/260 · Build Exit 0 (gamejam-Chunk 207,11 kB / gzip 62,84 kB; Δ +0,03/+0,02 ggü. Referenz) · Emoji-Scan 0 · Bracket-Badge-Audit 0 · Thesis-Gate 15/15 (Build-Override prozessweise, `.env.local` SHA-256 unverändert `6DBC1DBD941D3A6E`) · Trio unter `tests/e2e/screenshots/` (`iter5-start.png`: Notstrom opacity 1 / warm 0, Okafor sichtbar, HUD fokussiert, 0 Badges · `iter5-after1.png`: warmes Feedback Upper-Bound 1 ms («1000), Notstrom stabil, 0 Badges · `iter5-breakthrough.png`: Bernstein opacity 1, Drohne im Bild, Warmzustand persistiert über Reload) · 0 Konsolen-/Seitenfehler während Gate+Szenario · Methode: Save-Injektion über Origin-Key (3 offene Aufgaben), dann 3 ECHTE UI-Abschlüsse; Preview-Port 4174.
- **Restvorbehalt ITER 5:** Menschengenautes Pixel-Auge über die drei Shots steht noch aus (maschinelle Asserts decken Opacity/Drohne/Badges/Timing ab); Legacy-On-Laufzeit nicht neu gefahren (bytegleiche Kapselung); Durchbruchs-Audio erbt bestehende Completion-Cues (bewusst, Zeremonie visuell).
- **RETTER-URTEIL ITER 5 (2026-12-16, Projektretter):** Pixel-Auge geliefert — Diorama-atmig schwach (3/10, nur 1 Walker wk-stroll; 60-s-Idle 0 DOM-Bewegung), MAHNUNG 0/0 sauber, Rusty-nahe Cozy statt Dashboard. Kernbug behoben: Mini-Zeremonie (900 ms, jamParameters.miniCeremonyMs) jetzt bei JEDEM Abschluss statt nur Beim Einmal-Durchbruch; Live-Gegenprobe breathe+sparks sichtbar (r5_mini_600.png), calm bewiesen still ([], ride6). Re-Verify: tsc 0 · 22/22 · 128/128 · Build 207,15/62,86 · Emoji 0. Offen (RESCUE_REPORT „Iteration 5"): schwarzer Balken oben Mitte (Kaltzustand), Sternernte st.stars unsichtbar, Vivid≡Balanced. URTEIL: SHIP nach Patch (Patch bereits enthalten).

## Artefakte

- Shots: `iter2-start/active/forge.png` (historisch) · `iter3-start/active.png` · `iter5-start/after1/breakthrough.png` (kanonisches Trio, 13:24 Ortszeit, je ~2 MB).
- Mini-DOM-Checks aktuell: Spaltenende 810 ≤ 850 ✔ · Ausbau-Badge ganzzahlig ✔ · iter5: 0 Bracket-Badges, aria-Labels phasenkorrekt ✔.

## Übergabe / Nächste Iteration

- **Debatten-Konsens „Die Welt erzählt" (DEBATE.md R1–3)** = Input Iter. 4/5; 7 Ziffern Tabu; Spez-Details in ITERATIONS.md (append-only).
- **RESCUE_REPORT.md (2026-12-15):** Playtest grün, Warmth 4,8/10; Hebel +N-Ping/Crew-Namen/Relikt-Identität — teils eingeflossen, Rest auf Ideenliste.
- **Adhs-Advocate:** Freigabe Iter. 3 „MIT AUFLAGEN" (echter Gesamtlohn im +N-Ping; Blitz darf Fokus optisch nie abwerten) · RX-Analyse EndeavorRx stärkt Session-Dämpfer + Erst-Zündung (RESEARCH.md).
- Infra-Vermerk: Deputy-Muster (stellvertretende Ausführung, Rollen-Inhaber lesen quer) bewährt; Agent-Mesh zeitweise instabil.

## Hartregeln (ungebrochen)

Thesis unberührt · alles isoliert in `src/gamejam/` · Schwellen nur in `jamParameters.ts` · `// @req REQ-GJ-nn` Pflicht · NREF-Verbote (Strafe/Verfall/Streaks/Ranking/Prestige/opake Quoten) · keine Emojis.
