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

## 6. Ausbau Phase 4A: Flugplan, Tages-Last, Takt-Oekonomie & Erfolgs-Recap
Wir drehen die Anreizlogik um: Nicht blindes Ueberladen eines Tages wird am staerksten belohnt, sondern realistisches Eintakten, rechtzeitiges Entlasten und bewusstes Abschliessen — weiterhin strikt ohne Strafen, ohne Verfall und ohne neue Waehrungen.

### Planer-Struktur (weiterhin 5 Dock-Buttons, keine neue Leiste)
Der bestehende `Aufgaben`-Drawer wird zum 5-Tab-Planer: `Heute` | `Woche` | `Leitstern` | `Ideen` | `Rueckblick` (das bisherige `Erledigt`-Protokoll lebt chronologisch unterhalb der Recap-Karten im Tab `Rueckblick`).

### Tages-Last & Ueberlastungs-Bremse
- **Last-Punkte pro Aufgabe:** `Kleiner Schritt` = 1, `Standard` = 2, `Grosser Brocken` = 4.
- **Tages-Kapazitaet:** `Normal` = 8 Last, `Leicht` = 4 Last (automatisch aktiv bei `Leichter Tag`), `Ruhe` = 2 Last; pro Tag frei zwischen 2 und 12 anpassbar. Optionale Fix-Blocker (`Langer Termin -2`, `Voller Tag -4`) senken die freie Kapazitaet transparent.
- **Weiche Schichten im Tab `Heute`:** `Start`, `Kern`, `Ausklang` (frei verschiebbar, keine starren Uhrzeiten).
- **Fokus-Modus „Nur 1 Ding jetzt“:** Blendet die uebrige Liste aus und zeigt genau den gewaehlten Schritt neben der ruhigen Werkstatt (optionaler, straffrei abbrechbarer Timer: 10 / 15 / 25 Min.).
- **Sanfte Bremse statt Verbot:** Uebersteigt die geplante Last das Tageslimit, zeigt die Planer-Kopfzeile ruhig den Stand (z. B. `10 / 8`), Okafor gibt einmalig pro Tag einen warmen Hinweis, und ein 1-Klick-Button `Sanft entlasten` schlaegt vor, den juengsten grossen Brocken auf einen freien Wochentag zu schieben oder zu zerlegen.

### 7-Tage-Flugplan (Tab `Woche`)
- Zeigt die naechsten 7 Tage mit Tages-Modus, Fix-Blocker, Last-Balken (`belegt / Limit`) und optionalen Ziel-Markierungen.
- Aufgaben lassen sich per Drag-and-Drop UND per 1-Klick-Tagesauswahl (Tastatur-tauglich) zwischen Tagen verschieben.
- **Straffreie Vortags-Uebernahme:** Blieben am Vortag Aufgaben offen, erscheint beim ersten Oeffnen kein rotes Ueberfaellig-Warnzeichen, sondern eine ruhige Auswahl je Aufgabe: `Heute mitnehmen`, `Auf freien Tag schieben` oder `Parken`.

### Umgedrehte Spielmechanik (nur bestehende Waehrungen)
- **Takt-Bonus (1x/Tag):** Mindestens 1 Aufgabe aus `Kern` erledigt und geplante Tages-Last <= Tageslimit -> +1 Energiezelle, +3 Sternenstaub und ruhige Generator-Resonanz (+15 % Bauteil-Produktion bis Tagesende).
- **Kalibrierungs-Bonus (1x/Tag):** Einen ueberladenen Tag aktiv durch Verschieben oder Zerlegen wieder auf <= Tageslimit gebracht -> +20 XP + warme Okafor-Bestaetigung.
- **Puffer-Zelle (Hyperfokus-Schutz):** Aufgaben jenseits des Tageslimits liefern weiter vollen NREF-Ertrag und laden zusaetzlich eine ruhige `Puffer-Zelle` auf (max. 2 speicherbar). An einem `Leichten Tag` oder `Ruhe`-Tag per 1 Klick einloesbar (+1 Energiezelle, +40 Bauteile).
- **Wochen-Versorgungskapsel (kein Streak-Zwang):** 3 ausgewogene Tage in der laufenden Kalenderwoche (egal welche Wochentage) schalten 1 kostenlose Versorgungskiste auf der Rampe frei.

### Erfolgs-Recap (Tab `Rueckblick`)
- Zeigt gegen Erfolgs-Blindheit jederzeit konkret, was geschafft wurde — umschaltbar zwischen `Heute`, `Diese Woche` und `Gesamt`: erledigte Schritte & Unterpunkte, abgeschlossene Brocken, ausgewogene Takt-Tage, bewusst getroffene Entlastungen, Werkstatt-Zuwachs (Kisten, Module, Rang) sowie ab Phase 4B Leitstern-Etappen und geparkte Funken.
- Einmal pro Kalenderwoche (oder jederzeit per Button `Wochen-Rueckblick`) oeffnet sich eine ruhige, Esc-schliessbare Rueckschau-Karte mit warmem Okafor-Fazit — strikt positiv, null Vorwuerfe bei leeren oder ruhigen Tagen.

## 7. Ausbau Phase 4B: Leitstern (Grand Goal), Funken-Speicher & Zerlege-Werkbank
### Der Leitstern (Tab `Leitstern`, WIP-Limit = 1)
- Genau **ein** aktives Grossziel gleichzeitig (z. B. ein echtes Lebens- oder Studienprojekt) mit 4 bis 6 frei benennbaren Etappen und optionalem Zieldatum.
- Jede Aufgabe kann dem aktiven Leitstern und einer seiner Etappen zugeordnet werden.
- Parallel waechst im Spiel ein sichtbares Missions-Bauwerk (Orbital-Relais / Fern-Sonde) ueber die Etappen mit (dezenter Fortschritt auf der Buehne bzw. im Leitstern-Kopf).
- **Etappen-Kiste:** Jede abgeschlossene Etappe wirft sofort eine klickbare Etappen-Kiste ab (Bauteile, Materialien, Sternenstaub).
- **Durchgezogen-Verewigung:** Ist der gesamte Leitstern abgeschlossen, gibt es ein einmaliges Abschluss-Banner, Bonus-Belohnungen und einen dauerhaften Ehren-Eintrag in der Chronik im Tab `Rueckblick`. Pausieren oder Wechseln ist jederzeit ohne Strafe moeglich (Fortschritt bleibt eingefroren erhalten).

### Funken-Speicher (Tab `Ideen`)
- **Null-Reibung-Erfassung:** Einzeiliges Eingabefeld (auch direkt ueber einen kleinen Schnell-Knopf in der Planer-Kopfzeile erreichbar): nur Titel eingeben, Enter, sicher aus dem Kopf — null Pflichtfelder.
- **Vier klare Lebensphasen:** `Funke` (nur geparkt), `Reifung` (naeher geprueft), `Aktiv` (in Leitstern oder Planer uebernommen), `Verabschiedet` (bewusst aussortiert ohne schlechtes Gewissen).
- **Park-Bonus (1x/Tag):** Eine neue Idee im Funken-Speicher ablegen statt impulsiv die laufende Aufgabe abzubrechen -> +10 XP + ruhiger Okafor-Spruch.

### Zerlege-Werkbank (fuer `Ideen` und `Grosse Brocken`)
- Jeder `Grosse Brocken` und jeder Eintrag im Funken-Speicher bietet `In kleine Schritte zerlegen` mit 3 kurzen Leitfragen:
  1. *Woran erkenne ich, dass es fertig ist?* (1 Satz)
  2. *Was ist der kleinste erste 5-Minuten-Handgriff?*
  3. *Was sind die naechsten 2 Schritte danach?*
- **Progressive Sichtbarkeit:** Die erzeugten Schritte landen als `Kleiner Schritt`-Kette; im Tab `Heute` sind standardmaessig nur die naechsten 1 bis 3 Schritte sichtbar, weitere Schritte ruhen verdeckt dahinter und ruecken automatisch nach.
- **Abschluss-Bonus:** Werden alle zerlegten Schritte eines Projekts/Brockens vollstaendig erledigt, gibt es einmalig +5 Sternenstaub und +1 Bonus-Material.

## 8. Ausbau Phase 5: Dual-Focus-Umbau (Quest-Kalender, Split-Loot, Mission-Run & Echtzeit-Tages-Pacing)
Selbstorganisation und Spiel sind gleichberechtigte Hauptfokusse: Der echte Tag liefert den einzigen Treibstoff, und die Werkstatt gibt den Grund, jeden Morgen wieder einzusteigen.

### Phase 5A: Interaktiver Zeitblock-Kalender, Quest-Brett & Split-Loot
- **Kalender als Einstieg:** Beim ersten Oeffnen an einem neuen Kalendertag (solange heute noch keine geplante Quest liegt oder das Tages-Briefing offen ist) fuehrt ein ruhiger Einstieg direkt in den Zeitblock-Kalender statt vor eine stumme Buehne.
- **Pflicht-Zeitschaetzung:** Jede neue Quest erfordert eine Zeitschaetzung (Schnellwahl 15 / 30 / 60 / 90 / 120 / 180 / 300 Min. oder frei 15..480 Min.) und belegt diesen Zeitraum als sichtbaren, verschiebbaren Block im Tages-/Wochen-Zeitstrahl (06:00 bis 22:00, 30-Min.-Raster).
- **Wiederkehrendes Quest-Brett:** Neben dem Zeitstrahl (mobil einklappbar) liegt ein Quest-Brett fuer wiederkehrende Routinen (z. B. Alltag, Lernen, Bewegung plus eigene Vorlagen). Quests werden nicht als nervige Zwangs-Serientermine eingebrannt, sondern per Drag-and-Drop oder 1-Klick genau dann in den Kalender gezogen, wenn heute Platz ist.
- **Anpassbar & weiches Nachrutschen:** Zeitbloecke lassen sich per Drag-and-Drop und per Klick-Steuerung zeitlich verschieben oder auf andere Tage legen. Ein 1-Klick-Knopf `Rest nachschieben` verschiebt spaetere Bloecke sauber nach hinten, ohne roten Ueberfaellig-Druck.
- **Quest-Splitting mit proportionalem Loot:** Groessere Quests (z. B. 5 Std.) koennen vorab ODER mitten im Lauf in Teilstuecke geteilt werden (z. B. 2,5 Std. heute + 2,5 Std. morgen). Die Belohnung wird ganzzahlig proportional zur Dauer jedes Teilstuecks aufgeteilt (`Math.floor`), zusaetzlich gibt es auf das letzte Teilstueck einen spuerbaren Abschluss-Bonus.

### Phase 5B: Mission-Run-Bruecke & Echtzeit-Tages-Pacing (kein Tag-1-Durchrush)
- **Kalender schiebt ins Spiel (Mission-Run):** Ein Klick auf `Starten` an einem Kalenderblock minimiert den Planer zur kompakten Missions-Leiste, schaltet die Werkstatt sichtbar in den aktiven Arbeitsbetrieb (Okafor aktiv, Generator/Drohne arbeitet) und laesst die Quest-Zeit laufen. Beim Abschliessen oder ehrlichen Frueh-Cut (`Jetzt beenden & Rest verschieben`) feuert ein sichtbares Buehnen-Feedback samt proportionalem Loot-Abwurf.
- **Zeit- statt Klick-Oekonomie:** Ertraege berechnen sich aus echter geplanter/bearbeiteter Quest-Zeit (je 15-Min.-Einheit) statt aus beliebigem Aufgaben-Klick-Spam. Ein sanfter Tages-Deckel fuer volle Ausbeute (z. B. 240 Min. produktive Quest-Zeit pro Tag) verhindert Tag-1-Grind; weitere Arbeit bleibt streng NREF (kein Verbot, keine Strafe) und fuellt stattdessen Puffer-Zellen und ruhige Bonus-XP.
- **Echtzeit-Tages-Pacing (Ueber-Nacht-Reifung):** Der allererste Einstiegs-Ausbau (Generator Stufe 1) bleibt an Tag 1 sofort moeglich, damit der Startmoment zuendet. Alle weiteren groesseren Ausbauten (Stationen ab Stufe 2, Forschung ab Rang 2) gehen in eine echte Bau-/Reifungsphase bis zum naechsten Kalendertag (`readyAtDate = morgen`, max. 1 laufender Gross-Ausbau gleichzeitig). Am naechsten Morgen wartet auf der Buehne ein klickbarer `Fertiggestellt — Abnehmen`-Moment.

## 9. Ausbau Phase 6: Cockpit-Architektur (Vollbild-Kalender als Startseite & saubere Trennung von der Werkstatt)
Planen und Spielen werden raeumlich sauber getrennt, bleiben aber mit 1 Klick vollstaendig verzahnt.

### Zwei klare Hauptansichten (zwischen TopBar 52 px und Dock 56 px)
- **Ansicht 1 — Das Cockpit (Standard-Startseite):** Vollflaechige, ruhige Kommandozentrale ohne durchscheinende Werkstatt. Der Nutzer taktet hier zuerst seinen Tag ein und gelangt von hier aus ueberall hin.
  - **Cockpit-Kopfzeile:** Kompakte Tages-Kennzahlen (Last, Minuten / 240, Puffer-Zellen), Leitstern-Status, klickbare Live-Hinweise aus der Spielwelt (z. B. wartende Kiste, fertiger Ueber-Nacht-Ausbau, aktive Forschung) und der prominente Primaer-Button `Zur Werkstatt`.
  - **2-Spalten-Arbeitsbereich (Desktop, mobil sauber gestapelt):**
    - **Links (~70 %):** Luftige Hauptflaeche mit 5 klaren Reitern: `Tag` (Zeitstrahl 06:00–22:00 mit breiten, klar lesbaren Bloecken), `Woche` (echte 7-Spalten-Kalenderansicht Mo–So nebeneinander statt gestapelter Dropdown-Listen), `Leitstern`, `Ideen` und `Rueckblick`. Die ueberfluessigen weichen Schichten (`Start`/`Kern`/`Ausklang`) entfallen aus der Tages-UI; der Takt-Bonus greift sauber bei mindestens 1 erledigter geplanter Quest innerhalb des Tageslimits.
    - **Rechts (~30 %):** Ruhiges `Quest-Brett` fuer wiederkehrende Routinen (Drag-and-Drop in den Zeitstrahl + 1-Klick `Einplanen`), `+ Neue Quest` und 1-Zeilen-Feld `Funke parken`.
  - **Ueberall-hin-Navigation:** Das 5-Button-Dock bleibt unten durchgaengig erreichbar (`Cockpit` | `Stationen` | `Expeditionen` | `Schmiede` | `Forschung & Regal`). Ein Klick auf eine Spiel-Kategorie oder auf `Starten` an einem Kalenderblock wechselt direkt in die Werkstatt-Ansicht (und oeffnet dort den gewaehlten Bereich bzw. startet den Mission-Run).
- **Ansicht 2 — Die Werkstatt (100 % freie Spielbuehne):** Sobald der Nutzer ins Spiel wechselt, verschwindet das Cockpit vollstaendig. Die Buehne bleibt zu >= 75 % frei (kein angeklebter Planer-Streifen), bei laufender Quest erscheint nur die kompakte Missions-Leiste am unteren Buehnenrand.

### UI-Hygiene & Playtest-Fixes
- **Okafor-Wegpunkte:** Lauf- und Stehkoordinaten auf den freien Werkstattboden korrigieren (kein Stehen mehr auf dem Amboss).
- **Sauberer Neustart:** Geschuetzter Button `Spielstand zuruecksetzen` mit explizitem Bestaetigungs-Dialog (erreichbar im Cockpit-Kopf / Profil), der `gamejam.venture.v4` sauber auf einen frischen Tag-1-Start zuruecksetzt.

## 10. Ausbau Phase 7: Ein-Seiten-Cockpit & selbsterklaerende Werkstatt (UX-Konsolidierung)
Kein Feature-Verlust, aber radikale Klarheit: Das Cockpit buendelt alle Planungs-Werkzeuge auf einer einzigen, bildschirmfuellenden Seite ohne 5-Tab-Menue, und die Werkstatt zeigt jederzeit klar, wie der Spielkreislauf funktioniert und was als Naechstes moeglich ist.

### Das Ein-Seiten-Cockpit (volle Breite & Hoehe, keine 5 Untermenues)
- **Stabiles Vollbild-Raster:** Nutzt die verfuegbare Viewport-Breite sauber aus (bis 1920+ px sinnvoll proportioniert, kein kleiner Kasten im leeren Schwarz, kein Abrutschen der Seitenleiste).
- **Kopfzeile (1 ruhige Zeile mit Klartext-Labels):**
  - Kompakter **Leitstern-Balken** (zeigt aktives Grossziel + Etappenstand; Klick oeffnet das Leitstern-Modal zum Anlegen/Bearbeiten/Pausieren/Archiv).
  - Klar beschriftete Kennzahlen (`Last 0/8`, `Quest-Zeit 0/240 Min.`, `Puffer 0/2` — keine nackten Raetsel-Icons).
  - Aktive Werkstatt-Sprungpunkte (`Kiste bereit`, `Ausbau fertig`), Button `Rueckblick` (oeffnet Erfolgs-Recap + Erledigt-Log + Chronik als ruhiges Esc-Modal), klar beschrifteter Button `Neustart` (kein Schild-Raetsel-Icon) und Primaer-Button `Zur Werkstatt`.
- **Linke Seitenleiste (~26 % Breite, fest verankert):**
  - `+ Neue Quest`
  - **Quest-Brett** (wiederkehrende Routinen per Drag-and-Drop oder 1-Klick in den Kalender)
  - **Ideen-Parkplatz (Funken)** direkt darunter: genau EIN Eingabefeld `Idee parken...` + kompakte Liste mit Status-Filter und 1-Klick-Aktionen (`Zerlegen`, `Als Leitstern`, `Verabschieden`).
- **Hauptflaeche rechts (~74 % Breite, volle Hoehe):**
  - Der **Kalender** mit schlichtem `Tag | Woche`-Umschalter: `Tag` nutzt die volle Hoehe fuer 06:00–22:00 ohne abgeschnittene Uhrzeiten; `Woche` zeigt 7 breite Spalten Mo–So mit kompaktem Modus-Chip (keine 7 offenen Dropdown-Bloecke); `Vorrat` sauber einklappbar darunter.

### Selbsterklaerende Werkstatt & klarer Spielkreislauf
- **Dynamischer „Naechster Schritt“-Kompass:** Dezente, klickbare Hinweis-Leiste am oberen Buehnenrand (unterhalb TopBar, blockiert die Buehne nicht). Zeigt kontextabhaengig genau den einen naechsten sinnvollen Spielschritt (z. B. Kiste abholen -> Ausbau abnehmen -> Drohne starten -> Modul schmieden -> Station ausbauen -> Quest im Cockpit starten) und springt per Klick direkt dorthin.
- **Sichtbare Stations-Anker auf der Buehne:** Dezente, lesbare Etiketten direkt an Generator, Werkbank, Landeplattform und Sternenprojektor (mit Stufe und goldenem Aktionspunkt, wenn etwas bereit/baubar ist), die direkt den passenden Bereich oeffnen.
- **4-Schritte-Kreislauf-Karte (`Spielprinzip`):** Per 1 Klick aus TopBar/Kompass oeffenbares, kurzes Esc-Modal, das den Zusammenhang in 4 Schritten erklaert (Quest-Zeit -> Bauteile & Energiezellen -> Drohne holt Materialien/Kisten -> Schmiede & Ueber-Nacht-Ausbau).
- **Verstaendliche Drawer & TopBar:** TopBar-Ressourcen mit klaren Tooltips/Kurzlabels; jeder Werkstatt-Drawer erklaert in einer einzigen ruhigen Kopfzeile seinen Zweck im Kreislauf (z. B. *„Schmiede: Kombiniere Expeditions-Materialien zu festen Werkstatt-Boni“*).