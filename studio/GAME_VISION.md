# GAME_VISION.md

Diese Seite ist der Kompass fuer alle Agenten. **Du schreibst sie.** Agenten duerfen nur Abschnitt 7 anpassen.

## 1. Fantasie
Wer bin ich im Spiel, und warum fuehlt sich das gut an? Ein Satz.
- Entscheidung: Ich erwecke eine stillgelegte, gemuetliche Orbital-Werkstatt Licht fuer Licht wieder zum Leben, indem ich echte Aufgaben im Alltag anpacke.

## 2. Kernschleife
- Entscheidung: Eine echte Aufgabe festlegen -> einen konkreten Schritt erledigen -> sofortiges warmes Feedback in der Werkstatt (<1s UX-Ziel) -> nach 3 Aufgaben ein sichtbarer Durchbruch im Raum -> zufrieden zurueck zur echten Arbeit.

## 3. Hauptvorbild (genau eines)
- Vorbild: Rusty's Retirement, weil es ruhig am Bildschirmrand mitlaeuft, ohne Hektik oder Druck zu erzeugen.
- Das uebernehmen wir davon: Ein lebendiger, warm beleuchteter Raum-Querschnitt mit sichtbaren Arbeitsablaeufen und kleinen autonomen Helfern, die nach erledigter Arbeit sichtbar aktiv werden.
- Das uebernehmen wir ausdruecklich nicht: Endloses Optimieren ohne Pausenbremse, komplexe Ressourcenketten und alles, was auch ohne echte Aufgaben vorankommt.

## 4. Welt
- Stil: Warmes, handillustriertes Cozy-Sci-Fi mit Bernstein- und Kupferlicht vor tiefem Nachtblau. Keine grauen SaaS-Karten, keine selbstgezeichneten Canvas-Kreise.
- Crew: Okafor, Silvana, Marlene
- Je ein Satz, wer sie sind:
  * **Okafor** ist der ruhige Chefmechaniker der Werkstatt, der aus kleinsten Fortschritten wieder funktionierende Maschinen baut.
  * **Silvana** kuemmert sich um die begruente Lebenserhaltung nebenan und sorgt fuer Ruhe und klare Gedanken (spaetere Erweiterung).
  * **Marlene** betreut die Funk- und Navigationsbruecke und ordnet ankommende Signale (spaetere Erweiterung).

## 5. Aktueller Umfang
Nur das wird gebaut, bis der Playtest (`studio/PLAYTEST.md`) ueberzeugt:
- **1 Raum:** Die Werkstatt (mit Okafor an der Werkbank, warmem Licht, Werkzeugwand und einem freien Andockplatz fuer eine Sammeldrohne).
- **1 aktive Aufgabe:** Genau eine aktuelle Aufgabe im Fokus plus ein optionaler „Leichter Tag“-Schalter (halbiert die Huerde ohne Schuldgefuehl).
- **1 grosser Durchbruch:** Nach 3 erledigten Aufgaben springt der Hauptgenerator der Werkstatt vom kuehlen Notstrom auf warmes Bernsteinlicht um, die Werkbank erwacht zum Leben und eine kleine Sammeldrohne startet autonom vor dem Fenster.

## 6. Das Spiel ist nicht
- kein Dashboard und keine To-do-Liste mit Punkten
- kein Spiel, das ohne echte Aufgaben vorankommt
- nichts mit Verfall, Strafe, Streaks oder verpassbaren Belohnungen
- keine kryptische Zahlen- oder Entwicklersprache im UI (keine Badges wie `[5] [3] [1] [1]`, keine `Flackern 2/5`-Zaehler)

## 7. Balancing-Ziele
Startwerte zum Ausprobieren, keine belegten Werte:

| Ereignis | Ziel |
|---|---|
| Erste sichtbare Reaktion der Welt | direkt nach der 1. Aufgabe |
| Erster grosser Durchbruch | nach 3 Aufgaben |
| Zweiter Durchbruch (erst nach Erweiterung) | nach etwa 8 Aufgaben |
| Durchbruch ganz ohne Aufgaben | nie |
| Verlust nach 14 Tagen Pause | keiner |