# GAME_VISION.md

Kompass fuer alle Agenten. Wir ersetzen die flache Iteration-6-Mechanik durch ein vollwertiges Cozy-Sci-Fi-Idle- und Crafting-Spiel (VentureQIDLE x NREF) auf Basis der 7 verifizierten PNG-Assets.

## 1. Fantasie & Kernversprechen
Ich baue eine stillgelegte Orbital-Werkstatt systematisch von Grund auf wieder auf: Echte Alltagsaufgaben treiben eine tiefgreifende Werkstatt-Oekonomie an, waehrend die Werkstatt auch zwischen Aufgaben aktiv spielbar bleibt (Stationen bis Stufe 10 ausbauen, Drohnen auf 4 Sektor-Expeditionen schicken, Fundkisten oeffnen, Materialien per Drag-and-Drop zu ausruestbaren Modulen schmieden und Forschung freischalten).

## 2. Unverrueckbare Architektur- und NREF-Regeln
- **Thesis-Isolation:** `VITE_APP_MODE === 'thesis'` (15/15 Playwright-Tests), `.env.local` und `src/config/designParameters.ts` bleiben zu 100 % unangetastet. Gesamter Code strikt in `src/gamejam/`.
- **Single Source of Truth:** Alle Kosten, Produktionsraten, Zeiten, XP-Kurven, Dropraten und Boni liegen ausschliesslich in `src/gamejam/config/jamParameters.ts`.
- **Null Emojis:** 0 Unicode-Emojis im gesamten Repository (Code, UI, Kommentare, Tests). Icons ausschliesslich als saubere SVG-Pfade oder Bild-Assets.
- **Zahlen-Disziplin:** Alle sichtbaren Ressourcen-, Kosten- und Produktionswerte sind strikt ganzzahlig (`Math.floor()`). Keine Fließkommazahlen im UI.
- **NREF-Prinzip:** Kein Verfall, kein HP-Verlust, keine gebrochenen Streaks, keine negativen Konsequenzen bei Pausen. „Leichter Tag“ halbiert fuer den heutigen Kalendertag alle Spielkosten (`0.5`), waehrend Aufgaben-Ertraege voll erhalten bleiben.
- **Reiz-Modi (`calm`, `balanced`, `vivid`):** `calm` ohne Schwebe-/Puls-Animationen und ohne Partikel; `balanced` mit sanftem Drohnen-Schweben, warmem Ofen-Atem und klarem Floating-Feedback; `vivid` mit vollem Ofen-Glow, Dachfenster-Impulsen und lebendigen Schmiede-/Kisten-Effekten.

## 3. Saeule A: Echter Aufgaben-Planer (QuestBoard-Prinzip)
Aufklappbares Planer-Panel (blockiert im geschlossenen Zustand nicht die Buehne):
- **Drei Ansichten:** `Heute im Fokus` (frei sortierbar), `Vorrat` (Backlog, per 1 Klick nach Heute verschiebbar) und `Erledigt` (chronologisches Log).
- **Aufgaben-Eigenschaften:** Titel, Kategorie (`Arbeit`, `Studium`, `Alltag`, `Projekt`), Gewicht mit transparenter Belohnungsvorschau:
  - `Kleiner Schritt`: +30 Bauteile, +1 Energiezelle, +15 XP
  - `Standard`: +75 Bauteile, +2 Energiezellen, +40 XP
  - `Grosser Brocken`: +180 Bauteile, +4 Energiezellen, +100 XP
- **Checklisten-Unterpunkte:** Jeder abgehakte Unterpunkt gibt sofort +10 Bauteile und +5 XP.
- **Optionale Tages-Routine:** Kehrt am naechsten Kalendertag automatisch in den Vorrat zurueck (ohne Strafe bei Nicht-Erledigung).

## 4. Saeule B: Spiel-Oekonomie & Progression (VentureQIDLE-Prinzip)
### Ressourcen
- **Bauteile:** Hauptwaehrung fuer Stations-Ausbauten und Schmiede. Entstehen durch Aufgaben, passiv pro Sekunde durch den Generator (inkl. Offline-Ertrag bis 12 Stunden mit sauberem Willkommens-Modal) sowie durch Fundkisten.
- **Energiezellen:** Treibstoff fuer Drohnen-Expeditionen und die Schmiede. Entstehen durch erledigte Aufgaben und Kapitel-Meilensteine (Startguthaben: 3 Energiezellen fuer sofortigen Einstieg).
- **Sternenstaub:** Forschungs-Waehrung aus Sektor-2- bis Sektor-4-Expeditionen, Fundkisten und Dachfenster-Signalen.

### Werkstatt-Rang (1-20) & 5 Kapitel
- XP aus Aufgaben, Expeditionen und Schmieden erhoehen den Werkstatt-Rang (+5 % Bauteil-Ertrag pro Rang).
- **5 Kapitel als roter Faden (oben in der Leiste sichtbar):**
  1. *Notstrom beenden:* Generator auf Stufe 1 ausbauen -> Raum wechselt dauerhaft auf `workshop-cutaway-warm.png`, Bonus: +50 Bauteile, +2 Energiezellen.
  2. *Erster Flug:* Eine Drohnen-Expedition abschliessen und Kiste auf der Rampe oeffnen -> Bonus: +1 Kupferspule, +1 Messing-Ritzel.
  3. *Erstes Werkstueck:* Ein Modul an der Werkbank schmieden und ausruesten -> Bonus: +100 Bauteile, +5 Sternenstaub.
  4. *Horizont erweitern:* Erste Forschung abschliessen und Sektor 2 anfliegen -> Bonus: 2. Modul-Slot frei, +15 Sternenstaub.
  5. *Vollbetrieb:* 3 aktive Module ausruesten und alle 4 Stationen mindestens auf Stufe 3 bringen -> Sektor 4 offen + Ehren-Relikt.

### Die 4 ausbaubaren Stationen (Stufe 0 bis 10)
1. **Generator (`generator`):** Passive Bauteil-Produktion (`Stufe 0 = 0/min`, ab Stufe 1: `Math.floor(12 * Math.pow(level, 1.35))` Bauteile/Min). Stufe 1 schaltet `workshop-cutaway-warm.png` frei.
2. **Drohnen-Dock (`droneDock`):** -6 % Expeditionsdauer pro Stufe (max. -50 %) und schaltet Sektoren frei (Stufe 0: Sektor 1; Stufe 2: Sektor 2; Stufe 4: Sektor 3; Stufe 6: Sektor 4).
3. **Werkbank (`workbench`):** Schaltet Rezept-Tiers frei (Stufe 1: Basis; Stufe 3: Fein; Stufe 5: Meister) und aktive Modul-Slots (Start: 1 Slot; Stufe 2: 2 Slots; Stufe 4: 3 Slots; Stufe 6: 4 Slots).
4. **Sternenprojektor (`starProjector`):** +10 % Chance auf seltene Fundstuecke und Sternenstaub pro Stufe; verkuerzt den Abstand zwischen Dachfenster-Signalen.

### 4 Sektor-Expeditionen & Kisten-Zeremonie
Drohne (`props/drone-collector-hover.png`) steht dauerhaft sichtbar auf der rechten Rampe, hebt beim Start sichtbar ab und stellt bei Rueckkehr eine klickbare Fundkiste ab (Belohnung wird erst beim Oeffnen verbucht):
1. **Truemmerguertel** (Dock 0 | 1 Energiezelle | 20 Sek.) -> Bauteile + `Kupferspule` / `Messing-Ritzel`
2. **Eisnebel-Station** (Dock 2 | 2 Energiezellen | 45 Sek.) -> Bauteile + `Quarz-Kern` / `Sternenglas` + Sternenstaub
3. **Relais-Turm** (Dock 4 | 3 Energiezellen | 90 Sek.) -> Bauteile + `Sternenglas` / `Aether-Linse` + Sternenstaub + Relikt-Chance
4. **Tiefraum-Observatorium** (Dock 6 | 5 Energiezellen | 180 Sek.) -> Hohe Bauteile + `Aether-Linse` + viel Sternenstaub + hohe Relikt-Chance

### Inventar, Drag-and-Drop-Schmiede, 4 Modul-Slots, 6 Relikte & 6 Forschungen
- **5 Materialien:** `Kupferspule`, `Messing-Ritzel`, `Quarz-Kern`, `Sternenglas`, `Aether-Linse`.
- **8 herstellbare Module (2 Materialien per Drag-and-Drop oder Rezept-Klick kombinieren):** *Kupfer-Regler* (+25 % Generator), *Messing-Getriebe* (-15 % Flugzeit), *Resonanz-Spule* (+20 % Aufgaben-Bauteile), *Quarz-Speicher* (+4h Offline-Cap), *Magnet-Greifer* (+1 Bonus-Material/Flug), *Sternen-Prisma* (+35 % Sternenstaub), *Aether-Fokus* (+40 % Generator & +20 % XP), *Chrono-Kern* (-25 % Flugzeit & +25 % Aufgaben-Bauteile).
- **6 Regal-Relikte** aus Kisten (permanente Passiv-Boni) + **6 Forschungs-Knoten** mit Sternenstaub & Bauteilen.

## 5. Layout-Disziplin
- **Top-Bar (max. 52px):** Bauteile (+X/min), Energiezellen, Sternenstaub, Rang + XP-Balken, aktuelles Kapitel-Ziel, Leichter Tag, Reiz-Modus, exakt EIN Audio-Mute-Button.
- **Freie Raum-Buehne (mind. 75 % Hoehe):** Keine dunkle Kasten-Wand mehr ueber der Werkstatt.
- **Bottom-Dock (max. 56px):** 5 Buttons (`Aufgaben`, `Stationen`, `Expeditionen`, `Schmiede`, `Forschung & Regal`) oeffnen saubere Drawer; `Esc` schliesst sie wieder.