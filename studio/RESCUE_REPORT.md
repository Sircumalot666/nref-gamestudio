# RESCUE_REPORT — "AUSSENPOSTEN" Iteration 2 (@projekt-retter)

Datum: 2026-12-15. Ziel: gebauter full-Dist, Preview :4174 (Boot-Rezept wie Iter 2).
Methode: interaktiver Playwright-Playtest (echte Klicks/Waits/Idle), Pixel-Diff-Messung, Code-Kreuzcheck. Bild-Ansicht lokal nicht verfuegbar — Befunde stammen aus Messwerten (Pixel-Statistik, Latenzen, DOM-Zustaende) plus Quelltext; offen gelegt. Rahmen: Debatten-Konsens Runde 3 (DEBATE.md ~271-294) wird nicht gebrochen.

## A) Live-Befunde je Durchlauf-Schritt (Warmth-Score 0-10)

### Schritt 1 — Startansicht, 10 s ansehen (Warmth 3/10 — "still, edel, sterblich dunkel")
- 5 Panels sichtbar (Blitz-Auftrag, Hauptziel, Ausbau, Expedition, Schmiede), Starttext
  716 Zeichen — kein Text-Wall, gut.
- Erster Magnet: tickender Blitz ("Fuenf Sätze schreiben · 117 s") — sanfter Sog, NREF-sauber.
- Canvas animiert dauerhaft (12/12 unique Hashes in 10 s: Drohnen, Positionslichter).
- Pixel-Statistik: 93,2 % der Flaeche fast schwarz, mittlere Helligkeit 20,8/255,
  Bernsteinanteil 0,003 % — die Szene ist ein kuehler, dunkler Raum; die DESIGN_SYSTEM-
  Belohnungsfarbe #F59E0B ist beim Kaltstart praktisch nicht im Bild.
- Kein Willkommens-Schleier (keine Offline-Ertraege, Zustand neu — korrekt).
- Der klickbare Stern-Kern hat keine sichtbare Einladung (kein Hinweis in HUD/Text).

### Schritt 2 — Brain-Dump: 2 Aufgaben, 1 abhaken (Warmth 5/10 — "Juice da, Zahl unsichtbar")
- Eingabe flott (2 Klicks je Aufgabe: Pille + Feld + Enter); beide Aufgaben bleiben als
  Chips zuverlaessig stehen (Probe-Run verifiziert).
- Canvas-Juice MESSBAR: 14.805 geaenderte Pixel nach dem Abhaken = 4,4x Ambient-Paar
  (3.364 px), in <0,5 s sichtbar, haelt >1 s (Sternengeburt + Schrott-Chunk + Welle).
- ABER: kein sichtbarer +N-Ping im DOM (riseNoteCount = 0 — "+1 Bauteile" nur sr-only).
  DESIGN_SYSTEM verlangt "aufsteigende Floating-Numbers bei JEDEM Abschluss" — genau am
  Kernmoment des Spiels fehlt sie (RewardPing existiert nur beim Blitz, OrdersPanel.tsx:127).
- Oekonomie-Gefuehl: echte Aufgabe zahlt +1 Bauteil (SPARKS_PER_TASK=1, +2 je 5.), ein
  Blitz-Klick zahlt 5 -> die eigene echte Arbeit wiegt optisch weniger als ein Klick.

### Schritt 3 — Ausbau: Antenne kaufen (Warmth 4/10 — "Bestellschein statt Ankunft")
- Ablauf sauber: 50 Bauteile -> Klick -> "x1 angedockt" <2,4 s -> Preis faellt danach
  sichtbar auf 45 ("Je oefter gebaut, desto billiger" — live erlebt, schoenes Moment).
- Farming: 80 Kern-Taps (~40 s) fuer 66 Teile; Kern-Puls sichtbar (Tap-Diff 5.460 px =
  1,6x Ambient, Photon wandert zur Station) — Core Toy funktioniert und fuehlt sich an.
- Gefuehl bleibt Formular: Tabellenzeilen (80/65/50/95/120 Bauteile), kein Ankunfts-
  Moment, keine Zeile leuchtet, niemand empfaengt das Modul (Bauphasen Geruest->Bau->
  angedockt wachsen still mit — gut gemeint, aber die FEIER fehlt).

### Schritt 4 — Expedition + Schmiede (Warmth 6/10 — "Schmiede hat Seele, Expedition ist Mathe")
- Expedition: "Losfliegen" -> sofortiger Status ("Unterwegs — Rueckkehr in ca. 36 min",
  "Chance stand fest beim Start: 35 %") — transparent, aber Abflug auf dem Canvas kaum
  ueber Ambient (Start-Diff ~Ambient-Niveau); 36 min Wartezeit ohne sichtbare Spannung.
- Schmiede: Zeremonie-Phasen live im Button ("Glut wird heiss..." 77 ms -> "Schlag!"
  825 ms -> Coupon nach 1.473 ms — Soll 1.466 ms, passt), kein Dialog, kein Modal —
  ZEREMONIE statt Formular, richtig gebaut; Glutbett brennt danach dauerhaft weiter
  (ForgeGlowLayer) — bleibende Waerme, bestes Stueck des Runs.
- Vitrine: "Relikt · +N Bauteile", "Schimmer-Relikt" — Rang-Woerter ohne Identitaet.

### Schritt 5 — 20 s IDLE (Warmth 6/10 — "lebt leise")
- Welt friert NICHT ein: 24/24 unique Canvas-Hashes in 20 s, HUD tickt ("ca. 30/min"),
  0 Konsolen-/Seitenfehler — Drohnen ernten, Positionslichter rotieren, Crew schlendert
  (wanderCadenceSec 45, rosterSize 3).
- Aber: kein Ereignis, kein Fluestern, keine Namen — 0,26 % Pixelbewegung/550 ms: ein
  stilles Aquarium; lebendig, doch anonym.

Warmth-Durchschnitt: 4,8/10.

## B) Benchmark-Delta (AUSSENPOSTEN vs. 4 Referenzen; -3..+3)

| Referenz | Waerme | Sog | Persoenlichkeit |
|---|---|---|---|
| Rusty's Retirement | -2: hell/erdig vs. 93 % Schwarz; Waerme entsteht nur langsam (Fenster leuchten nach Abschluessen) — richtig gedacht, zu leise | +1: Wachstum UM dich sichtbar (Andockpads, Vitrine), Amplitude klein | -2: Rustys Helfer arbeiten sichtbar; unsere Crew ist unsichtbar (Namen nur im Code) |
| Spirit City: Lofi | -1: Sammel-Freundlichkeit ohne Charakter der Sammelobjekte | +1: Chancen-Klartext vorbildlich (35 %) | -2: deren Wesen haben Namen & Launen; unsere Funde heissen "Schimmer-Relikt" |
| Cookie Clicker | -2: deren Kernjug (sichtbar steigende Zahlen) ist hier unsichtbar (sr-only) — Gegenteil des Juice-Prinzips | 0: kein Frust, keine Strafe — NREF-plus uebernommen | -3: null Humor, null Absurditaet, keine charmante Selbstironie im Text |
| Dredge | -1: "noch eine Fahrt"-Sog fehlt: Expedition = Wahrscheinlichkeitszeile + 36-min-Timer | -2: kein Geheimnis, keine Kuriositaet, Fund = Zahlenbonus | -2: Dredge faengt Stimmung; wir dokumentieren Quoten |

## C) TOP-5 Rettungsmassnahmen (priorisiert; Problem -> Loesung -> Dateien -> Aufwand)

1. **Sichtbarer +N-Ping beim echten Aufgaben-Abschluss (Core-Feel).**
   Problem: Der wichtigste Moment des Spiels hat KEINE sichtbare Zahl (riseNoteCount=0,
   "+1 Bauteile" nur sr-only), obwohl DESIGN_SYSTEM "Floating-Numbers bei jedem Abschluss"
   verlangt; RewardPing existiert, wird aber nur beim Blitz genutzt.
   Loesung: RewardPing am abgehakten Chip positionieren (balanced: 1,15 s Rise; calm:
   statischer Wert-Badge ohne Bewegung; vivid: mit Glitzerpunkten) — gleiche Komponente,
   sensorgesteuert, rein visuell, null Oekonomie-Aenderung.
   Dateien: src/gamejam/ui/TaskChips.tsx, src/gamejam/ui/panels/shell.tsx (bestehend), src/gamejam/JamRoot.tsx (flash-State analog OrdersPanel). Aufwand: S.

2. **Crew sichtbar machen — Namen leben lassen.**
   Problem: crewLife.ts traegt 8 schoene Namen (Marlene, Okafor, Silvana, Torben, Ilse,
   Baraka, Henrike, Mateo — "klein, deterministisch, ohne Schnickschnack"), aber KEIN
   UI-Element zeigt je einen Namen; die Station wirkt unbemannt, Idle bleibt anonym.
   Loesung: diegetisches Mini-Namensschild (Canvas-Text im StationLayer), wenn ein
   Crew-Mitglied an einer Station werkelt ("Marlene werkelt an der Werkstatt"); beim
   Andocken begruesst ein Crew-Mitglied (kombiniert mit Massnahme 5). Reine Atmosphaere,
   keine Beduerfnis-Felder (Hunger/Moral sind laut crewLife.ts strukturell unmoeglich).
   Dateien: src/gamejam/engine/render/layers/StationLayer.ts (Schild), src/gamejam/engine/systems/crewLife.ts (Arbeitsort je Mitglied), src/gamejam/state/useJamSnapshot.ts, src/gamejam/engine/JamEngine.ts (Snapshot-Feld crew erweitern). Aufwand: M.

3. **Vitrine mit Seele: Relikt-Identitaet statt Rang-Zaehler.**
   Problem: Funde heissen "Relikt/Schimmer-Relikt/Golden-Relikt · +N Bauteile" — Rang-
   Label ohne Geschichte; Dredge-Sog (Neugier) entsteht nicht.
   Loesung: kuratierte Fund-Poole (Objekt + Herkunft, z. B. "Verbogene Teetasse der
   Meridian-7", "Navinations-Buchstabe, fast lesbar") in jamParameters.ts; Anzeige im
   ExpeditionPanel + Vitrinen-Tooltip; Chance-Klartext und 25 %-Cap bleiben unangetastet
   (Konsens Runde 3: Expedition bleibt Zusatz-Impuls).
   Dateien: src/gamejam/config/jamParameters.ts (Pool), src/gamejam/engine/systems/expedition.ts (Fund-Generierung), src/gamejam/ui/panels/ExpeditionPanel.tsx. Aufwand: S-M.

4. **Pflichtenheft-Prosa raus: Notation -> Welt-Sprache.**
   Problem (Zitate, live im DOM gesehen): "Ertrag: 5 -> 3 -> 1 -> 1 -> bleibt 1" (Kurve
   als Pfeilkette im UI), "Chance stand fest beim Start: 35 %" (Halbjuristendeutsch),
   Schmiede-Badge "· 0 Bauteile" (Aufzaehlungspunkt mit Null als leerer Zustand), HUD-
   Tooltip "Offen sichtbar, nichts versteckt." (Audit-Satz statt UI).
   Loesung: Pfeilkette -> 5-Punkte-Skala (visuelle Zustaende, DESIGN_SYSTEM: "Klarheit
   entsteht durch visuelle Zustaende"); "· 0 Bauteile" -> Ticket-Icon mit 0 oder "Noch
   nichts gebunden"; Tooltip kuerzen ("Bauteile: Drohnen-Ernte und Abschluesse fuellen,
   Bauen und Schmiede entnehmen — offen sichtbar"); Satzstellung "Die Chance stand beim
   Start fest: 35 %".
   Dateien: src/gamejam/ui/panels/OrdersPanel.tsx, src/gamejam/ui/panels/ForgePanel.tsx,
   src/gamejam/ui/HudFrame.tsx, src/gamejam/ui/panels/ExpeditionPanel.tsx. Aufwand: S.

5. **Ankunft statt Bestellschein: Andock-Moment feiern.**
   Problem: Modulkauf = Tabellenzeile klicken; "x1 angedockt" erscheint still; Bauphasen
   wachsen leise (gut!), aber die FEIER fehlt — Einkauf fuehlt sich wie Formular an.
   Loesung: beim Dock eine einzeilige diegetische Notiz ("Werkstatt liegt an — Marlene
   macht das Licht an") + einmaliger Bernstein-Flash der Zeile (1 s; calm: statisch).
   KEINE Crew-Versammlung, KEIN Partikelsturm (Konsens Ziffer 5: Zeremonien-Wucht
   sublinear gedeckelt, 1-s-Hardcap) — hier nur ein Zeilen-Flash + ein Satz.
   Dateien: src/gamejam/engine/JamEngine.ts (purchaseModule -> setNotice), src/gamejam/ui/panels/BuildPanel.tsx (Flash), src/gamejam/engine/render/layers/GrowSiteLayer.ts (optionaler Start-Puls). Aufwand: S-M.

## D) Was unbedingt BLEIBT (nicht kaputtmachen)

1. Die Canvas-Juice-Kette beim Abschluss: Sternengeburt + Schrott-Chunk + Zeremonie-Welle
   — live 4,4x Ambient in <0,5 s sichtbar — das Herzstueck, nichts davon entfernen.
2. Warme Fenster durch echte Abschluesse (StationLayer: "Waerme NUR durch echte
   Abschluesse") + dauerhafte Schmiede-Glut — bleibende Waerme ohne Konsum.
3. Transparente Chancen-Klartexte ("Etwa jeder dritte Flug fuehrt zu einem Relikt
   (35 %)") — NREF-Auflage, NIE verstecken.
4. Degressions-Kurve & "Jedes Modul bleibt. Je oefter gebaut, desto billiger." —
   Preisverfall live erlebt (50 -> 45) — nicht antasten (degressiv, nie Nullstellung).
5. Schub pausenfest (Stufen Glimmen/Flackern/Flamme/Fernecho), Expeditions-Cap <= 25 %/h
   im HudFrame, Golden in Leichter-Tag-Halbierung — Runde-3-Konsens ist Tabu.
6. Schmiede-Zeremonie Hitze->Schlag->Stempel (~1,47 s) als In-Panel-Zeremonie OHNE
   Dialog — genau richtig gebaut.
7. Ruhe in calm (statische Werte, keine Partikel) + 20-s-Leben (Drohnen, Lichter,
   Crew-Schlendern) ohne Ereignis-Druck — die Stille ist Teil der Therapie, kein Bug.
8. Technisch gruen: 0 Konsolen-/Seitenfehler ueber alle Laeufe; Starttext 716 Zeichen —
   kein Text-Wall; Screenshots als Beweis in tests/e2e/screenshots/ (rescue-step1..5.png).

## Messwerte (Rohdaten)

Start 12/12 unique Hashes/10 s · Juice 14.805 px vs. Ambient 3.364 px (4,4x), riseNote=0, notice 106 ms (sr-only) · +1 Bauteil je Aufgabe (SPARKS_PER_TASK=1, Milestone +2 je 5.) · Antenne 50 -> "x1 angedockt" <2,4 s -> Preis 45 · 80 Taps -> 66 Teile, Tap-Diff 5.460 px · Schmiede: Glut 77 ms, Schlag 825 ms, Coupon 1.473 ms (Soll 1.466 ms) · Expedition: "Unterwegs — Rueckkehr in ca. 36 min", Chance 35 % fest beim Start · Idle 20 s: 24/24 unique, HUD tickt, 0 Fehler · Pixel: Helligkeit 20,8-21,4/255, dunkel 91-93 %, Bernstein 0,003 % (Start) -> 0,199 % (nach einem Abschluss), Detail 4,8 -> 5,8. Temporaere Playwright-Skripte nach Lauf geloescht; Beweis-Screenshots: tests/e2e/screenshots/rescue-step1-start.png .. rescue-step5-idle.png.

## Gutachten @adhs-advocate (Freigabe Iteration 3)

**URTEIL: FREIGEBEN MIT AUFLAGEN** — keine NREF-Hartregel verletzt, kein Runde-3-Konsens gebrochen, keine verkappte Druck-Schiene, keine versteckte Wirtschaft.

1. Sichtbarer +N-Ping: **✔ MIT BEDINGUNG** (Auflage 1) — sofortiger, sinnlicher Lohn am Kernmoment ersetzt sr-only; exakt das <1-s-Signal gegen Delay-Aversion/verkuerzten Verstaerkungsgradient (Wirkmechanismus nach Sonuga-Barke/Sagvolden); rein visuell, null Oekonomie-Aenderung, calm statisch.
2. Crew-Namensschilder: **✔ MIT BEDINGUNG** (Auflage 3) — Verbundenheit ohne Leistungsdruck, deterministisch, ohne Beduerfnis-Felder (code-verifiziert: nur Ausschluss-Kommentar in crewLife.ts), kein stiller Streak-Ersatz.
3. Relikt-Identitaet: **✔ MIT BEDINGUNG** (Auflagen 4-5) — Neugier-Sog statt Rang-Zaehler; Quoten-Klartext 35 % und 25 %-Cap bleiben unangetastet (Konsens Ziffer 2: Expedition bleibt Zusatz-Impuls).
4. Welt-Sprache statt Pflichtenheft-Prosa: **✔ MIT BEDINGUNG** (Auflage 2) — 3-Sekunden-Regel erfuellt, Chance-Transparenz bleibt voll lesbar; Degression muss als Nicht-Null erkennbar bleiben.
5. Andock-Feier: **✔** — Zeilen-Flash 1 s + ein Satz haelt Konsens Ziffer 5 exakt (kein Partikelsturm, keine Versammlung, 1-s-Hardcap, calm statisch, 0 Wirtschaftsaenderung).

**Auflagen (operativ, je 1 Satz):**
1. Der +N-Ping zeigt den echten Gesamtlohn inkl. Meilenstein-Bonus (+2), und die Optik "Blitz 5 vs. Fokus 1" wird entschärft (Neukalibrierung SPARKS_PER_TASK oder kontextualisierte Anzeige) — echte Arbeit darf optisch nie wie ein Bruchteil eines Blitz-Sprints wirken; Schwellen in jamParameters.ts.
2. Die 5-Punkte-Skala zeigt den Boden sichtbar ueber Null ("bleibt 1" bleibt lesbar, z. B. Zustandslabel) und rahmt Degression als Schutz statt Defizit.
3. Namensschilder in calm: rein statisch (kein Ein-/Ausblenden, reduzierter Kontrast), hoechstens eines je Crew-Mitglied — kein Schilder-Wald, keine Reizflut.
4. Vitrine ohne Defizit-Zaehler: kein "X von Y", keine exklusiven oder zeitlimitierten Funde — Neugier ohne Sammelzwang, ohne Verlustmoeglichkeit.
5. Fund-Namen bleiben sofort begreiflich (Alltagsobjekt + klarer Herkunftsort, z. B. "Teetasse der Meridian-7"); Kunstbegriffe nur, wenn ihre Bedeutung selbsterklaerend ist.

## Optik-Gutachten (visuelle Konfrontation, Iteration 4-Vorstufe)

Methode: Bild-Lesen hier nicht verfuegbar — Befund aus Render-Code (Station/Transport/
Nameplate-Layer) plus Iter-3-Pixelwerten (93 % fast schwarz, Bernstein 0,003 %).
Konfrontation: Rusty's lebt von gezeichneten Pastell-Assets, handschriftlichem Duktus und
sichtbaren Helfern; Spirit City von Illustration, weichen Texturen, Wesen mit Pose; Cookie
Clicker karikiert mit Comic-Outline und Deko-Chaos; Dredge fuehrt Licht dramaturgisch durch
Fog und Vignette. Unsere Szene: spiegelsymmetrische Konstruktionszeichnung im Showroom-Licht —
edel, kornlos, unbewohnt. NREF-Ruhe ist nicht das Problem (gemuetlich ≠ laut); das Problem ist
die fehlende Menschenhand in Form, Material, Licht, Bevoelkerung. Top-5 (→ Gegenmassnahme):
1. Niemand ist zu Hause — Crew nur Namensschild-Platten, Fenster identische Rasterpunkte →
   Crew-Figuren als Pfad-Formen (Kopf+Torso, 2 Posen: werkeln/schlendern) an den Ankern.
2. CAD-Perfektion — spiegelsymmetrische Kapsel, identische Rundrechteck-Module im Ellipsen-
   Raster, mathematisches Fenstergitter → Per-Modul-Jitter + asymmetrische Anbauten.
3. Vektor-Glattheit ohne Material — flache Fills, 1-px-Hairlines, Staub als 1-px-Quadrate →
   vorgerechnetes Korn-Overlay (statisch, alpha 0.03-0.06, calm-konform) + gewackelte Linien.
4. Showroom- statt Buehnenlicht — gleichmaessige gecachte Verlaeufe, kein Chiaroscuro →
   warmes Key-Licht (Schmiede-Glut auf Rumpf), Vignette sichtbar ausziehen.
5. Himmel ohne Geschichte — Linear-Gradient + 5-%-Nebel-Radiale, Sterne als Pixelquadrate →
   Milchstrassen-Band aus geschichteten Boegen, Sternkreuz-Funken, Horizont-Airglow.
Klassifikation: ProcGen-Gross-Win in Canvas-2D = Korn, Vignette, Jitter, Himmelsbandoer,
Lichtdramaturgie, einfache Crew-Pfad-Figuren; echte Sprites (SVG/PNG) erst fuer Dredge-
Malerei, Spirit-City-Posen, illustrierte Relikt-Props.
Groesster Einzelgewinn: BEWOHNER ZEIGEN — sichtbare Crew-Koerper mit Posen machen die
kornlose Kulisse zur Wohnung; alles andere ist Veredelung desselben Prinzips.
