# GAME_VISION.md

Diese Seite ist der Kompass fuer alle Agenten. **Du schreibst sie.** Agenten duerfen nur Abschnitt 7 anpassen.

## 1. Fantasie
Wer bin ich im Spiel, und warum fuehlt sich das gut an? Ein Satz.
- Entscheidung: Ich erwecke eine stillgelegte Orbital-Werkstatt Stueck fuer Stueck wieder zum Leben, richte sie nach meinen Entscheidungen ein und schicke unsere Sammeldrohne auf Bergungsfluege ins All, indem ich echte Aufgaben anpacke.

## 2. Kernschleife
- Entscheidung: Echte Aufgabe festlegen (Kleiner Schritt oder Grosser Brocken, optional Leichter Tag) -> Aufgabe erledigen -> glühendes Werkstueck auf der Werkbank einsammeln und Bauteile in ein selbst gewaehltes Ausbauprojekt stecken -> mit der geladenen Energie die Sammeldrohne auf Expedition schicken und Fundkisten direkt auf der Landeplattform auspacken -> zufrieden zurueck zur echten Arbeit.

## 3. Hauptvorbild (genau eines)
- Vorbild: Rusty's Retirement, weil es ruhig am Bildschirmrand mitlaeuft, ohne Hektik oder Druck zu erzeugen.
- Das uebernehmen wir davon: Ein lebendiger, warm beleuchteter Raum-Querschnitt, in dem man Bauprojekte auswaehlt, autonome Drohnen arbeitet sieht und kleine Fundstuecke im Raum einsammelt.
- Das uebernehmen wir ausdruecklich nicht: Endloses Optimieren ohne Pausenbremse, komplexe Ressourcenketten und alles, was auch ohne echte Aufgaben vorankommt.

## 4. Welt
- Stil: Warmes, handillustriertes Cozy-Sci-Fi mit Bernstein- und Kupferlicht vor tiefem Nachtblau. Alle 7 bestehenden PNG-Assets in `public/gamejam/assets/` bleiben das visuelle Fundament; interaktive Ausbauten, Fundkisten und Relikte liegen als scharfe HTML/CSS/SVG-Layer darueber.
- Crew: Okafor, Silvana, Marlene
- Je ein Satz, wer sie sind:
  - **Okafor** ist der ruhige Chefmechaniker der Werkstatt, der aus kleinsten Fortschritten wieder funktionierende Maschinen baut und auf Klick kurze Gedanken teilt.
  - **Silvana** kuemmert sich um die begruente Lebenserhaltung nebenan und sorgt fuer Ruhe und klare Gedanken (spaetere Erweiterung).
  - **Marlene** betreut die Funk- und Navigationsbruecke und ordnet ankommende Signale (spaetere Erweiterung).

## 5. Aktueller Umfang (Iteration 6: Spielbarkeit & Raum-Interaktion)
Nur das wird gebaut, bis der Playtest (`studio/PLAYTEST.md`) ueberzeugt:
- **1 Raum mit echter Interaktion:** Die Werkstatt (Okafor, Werkbank, Sessel-Ecke, Regal, Dachfenster und Drohnen-Landeplattform sind direkt anklickbar; kein schwarzer Balken im Dachfenster, keine alten QA-Testaufgaben beim Erststart).
- **1 aktive Aufgabe mit Gewicht:** Genau eine aktive Aufgabe im Fokus, waehlbar als „Kleiner Schritt“ (1 Bauteil + 1 Drohnen-Ladung) oder „Grosser Brocken“ (2 Bauteile + volle Drohnen-Ladung), plus kalendertagsweiter „Leichter Tag“-Schalter (halbiert die Huerde ohne Schuldgefuehl).
- **4 waehlbare Werkstatt-Ausbauten:**
  1. *Hauptgenerator & Warmlicht* (Notstrom -> warmes Bernsteinlicht + Drohnenplattform aktiv)
  2. *Kaffee- & Leseecke am Sessel* (dampfende Kupferkanne & warmes Leselicht; Okafor pausiert dort sichtbar)
  3. *Praezisions-Werkbank & Funkkonsole* (schaltet erweiterte Expeditionsziele frei)
  4. *Dachfenster-Sternenprojektor* (macht erarbeitete `st.stars` als sanftes Sternenbild im Dachfenster sichtbar)
- **Drohnen-Expeditionen & Fundkisten:** Erledigte Aufgaben laden die Drohne auf; auf der Landeplattform waehlt der Spieler 1 von 3 Bergungszielen (Stilles Truemmerfeld, Alter Wettersatellit, Eis-Kometenschweif). Nach Rueckkehr erscheint eine anklickbare Fundkiste auf der Plattform, die Bonus-Bauteile oder 1 von 6 dauerhaften Werkstatt-Relikten fuer das Regal enthaelt.

## 6. Das Spiel ist nicht
- kein Dashboard und keine To-do-Liste mit Punkten
- kein Spiel, das ohne echte Aufgaben vorankommt (Drohnen-Ladung und Bauteile entstehen ausschliesslich durch erledigte Aufgaben)
- nichts mit Verfall, Strafe, Streaks oder verpassbaren Belohnungen
- keine kryptische Zahlen- oder Entwicklersprache im UI (keine Badges wie `[5] [3] [1] [1]`, keine `Flackern 2/5`-Zaehler)

## 7. Balancing-Ziele
Startwerte zum Ausprobieren, keine belegten Werte:

| Ereignis | Ziel |
|---|---|
| Erste sichtbare Reaktion & einsammelbares Werkstueck | direkt nach der 1. Aufgabe |
| Abschluss Ausbauprojekt 1 (Hauptgenerator & Warmlicht) | nach 3 Bauteilen (2 bis 3 Aufgaben) |
| Erste Drohnen-Expedition & Fundkiste | direkt nach Aktivierung der Landeplattform mit 1 Aufgaben-Ladung |
| Komplettausbau aller 4 Werkstatt-Projekte + 6 Relikte | nach etwa 10 bis 14 Aufgaben |
| Fortschritt ganz ohne Aufgaben | keiner |
| Verlust nach 14 Tagen Pause | keiner |