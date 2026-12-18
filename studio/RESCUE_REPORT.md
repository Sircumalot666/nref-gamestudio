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

1. Sichtbarer +N-Ping: **JA, MIT BEDINGUNG** (Auflage 1) — sofortiger, sinnlicher Lohn am Kernmoment ersetzt sr-only; exakt das <1-s-Signal gegen Delay-Aversion/verkuerzten Verstaerkungsgradient (Wirkmechanismus nach Sonuga-Barke/Sagvolden); rein visuell, null Oekonomie-Aenderung, calm statisch.
2. Crew-Namensschilder: **JA, MIT BEDINGUNG** (Auflage 3) — Verbundenheit ohne Leistungsdruck, deterministisch, ohne Beduerfnis-Felder (code-verifiziert: nur Ausschluss-Kommentar in crewLife.ts), kein stiller Streak-Ersatz.
3. Relikt-Identitaet: **JA, MIT BEDINGUNG** (Auflagen 4-5) — Neugier-Sog statt Rang-Zaehler; Quoten-Klartext 35 % und 25 %-Cap bleiben unangetastet (Konsens Ziffer 2: Expedition bleibt Zusatz-Impuls).
4. Welt-Sprache statt Pflichtenheft-Prosa: **JA, MIT BEDINGUNG** (Auflage 2) — 3-Sekunden-Regel erfuellt, Chance-Transparenz bleibt voll lesbar; Degression muss als Nicht-Null erkennbar bleiben.
5. Andock-Feier: **JA** — Zeilen-Flash 1 s + ein Satz haelt Konsens Ziffer 5 exakt (kein Partikelsturm, keine Versammlung, 1-s-Hardcap, calm statisch, 0 Wirtschaftsaenderung).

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

---

# ITERATION 5 — „DIE WERKSTATT" (@projekt-retter, Schlus Blick „Menschlichkeit")

Datum: 2026-12-16. Preview :4174 HTTP 200 (vorhandener Server genutzt, PID-Angabe plausibel).
Methodik: Bild-Lesen DIESMAL MOEGLICH (iter5-start.png + 12 eigene Live-Shots ausgewertet);
Playwright-Fahrten wie mueder Spieler (Kaltstart 3 s, Anlegen, Abschliessen ×3+, 60 s Idle),
DOM-/Animations-Zensus, MAHN-Grep, Reizmodi-Sweep, Surgical-Polish + Vollbatterie.

## A) Sinnsfragen (Antworten mit Beleg)
1. **Atmet der Raum?** Kaum. Kaltstart: 0 laufende Animationen; nach erster Interaktion
   genau EINE (wk-stroll, Okafor pendelt 26 s). 60-s-Idle: DOM-Mutationen 0, keine
   Second-Life-Signale (kein Dampf, kein Funkeln, kein Drohnenbummeln). Rusty ≙ 9/10,
   hier 3/10 (Gemaelde + 1 Spaziergaenger). Der einzige grosse Atemzug ist der
   Einmal-Durchbruch (Bernsteinwechsel + Drohne — pixelbestaetigt, stark!).
2. **Mahnt er nie?** NEIN — musterhaft. Grep über alle erreichten Flaechen (Init/Fokus/
   Abschluesse/Idle, inkl. aria/title): 0 Treffer auf due/overdue/miss*/late/streak/
   penalty/failure/faellig/verpasst/Streak/Deadline/Strafe/Musst/Solltest/Warn.
   Kein Alarmrot irgendwo; violetter Kanal im Stylesheet vorhanden (A78BFA ×5), friedlich.
3. **Rusty-Gefühl oder Dashboard?** Nahe am Rusty-Ideal, NICHT Dashboard: ein gemaltes
   Diorama mit Charakter (Werkzeugwand, Decke, Kuschelhöhle), Copy warm und knapp
   („Die Werkstatt ruht.", „Wähle etwas, das dich heute weiterbringt."), HUD dünn
   (links Pane, Mitte Pille, rechts Leichter-Tag + 3 Ruhepunkte). Kein Kartenraster nirgends.

## B) Top-5 „KI-Slop"-Restprobleme (Pixel-Evidenz)
1. **Abschluss-Stillgeburt (behoben, s.u.):** Normales Erledigen löste GARKEIN sichtbares
   Feedback aus (Frames +150/+800 ms pixeltreu kalt; floats=0; wk-breathe nie). Ursache:
   ceremonyUntilMs wurde NUR beim Einmal-Durchbruch gesetzt (werkstatt.ts:126) — die
   komplette Zeremonie-Maschinerie (Beam/Pop/Floats/Audio, WorkshopScene breathe/sparks)
   war für Routine-Aufgaben verriegelt. Vision-Bruch: „sofortiges warmes Feedback <1 s"
   galt faktisch nur jedem 3. Abschluss.
2. **Schwarzer Balken oben Mitte** (~x640–850/y210–290, randhartes Rechteck über Hüll-
   struktur): erscheint im Kaltzustand jeder Session, verschwindet erst im Durchbruchsbild.
   Wirkt wie untexturierte Tote-Lampe/Lade-Slot — hässlichster Einzelfleck, Asset-Reparatur
   nötig (Quellgrafik), deshalb NICHT mikropolished.
3. **Vivid unterscheidet sich nicht von balanced:** gleiche Animationsanzahl (1), gleiche
   Mover (3), kein Salienz-Zuwachs sichtbar. Stufe 3 verspricht „volle Partikel-/Beloh-
   nungsfeedbacks" — aktuell nur ein anderer Punkte-Füllzustand im Toggle.
4. **Schaubenster-Interaktivität:** Raum reagiert nur auf Zustandsschwellen; Objekte
   (Boiler, Werkbank, Radio) sind dekorativ nicht berührbar; keine Nebelgeräusche-prüfbaren
   Kleinleben. (Acoustic nicht geprueft — Kopfhörer-Lane fehlte im Setup.)
5. **Sternernte unsichtbar:** Motor pusht bei jedem Abschluss einen Stern in st.stars
   (JamEngine:1480) samt Slot-Koordinaten — die Werkstatt-UI rendert diese Sammlung
   NIRGENDS. Die poetischste Langzeit-Mechanik (eigener Aufgabenhimmel) existiert nur im Datenmodell.

## C) Sterilitäts-Scorecard (0=unschuldig … 5=schwer)
- Unbelebte Architektur: **3** (herrliches Gemälde, aber null Dauerkinetik jenseits 1 Walkers)
- CAD-Perfektion: **1** (organisch, asymmetrisch, bewohnt wirkend)
- Vector-Glattheit: **1** (Handillustration trägt; UI-Glas angemessen)
- Schaufensterlicht: **4** (schön anzusehen, kaum berührbar — Hauptwunde)
- Geschichtenloser Himmel: **2** (Sternfeld stimmig, aber statisch + Balken-Artefakt)
- Summe: **11/25** — Kunstrichtung rettet viel; Interaktivität/Atmung ist der Engpass.

## D) Mikro-Polish (ANGEWENDET) + Re-Verify-Zahlen
**Hebel: Mini-Zeremonie für jeden Abschluss.** registerWerkstattCompletion setzt
ceremonyUntilMs jetzt bei JEDERM Abschluss: `miniCeremonyMs=900` (neuer Parameter in
jamParameters.ts, unter warmFeedback.maxMs=1000-Vertrag), Durchbruch behält ceremonyMs=3000.
Kommentiert @req REQ-GJ-45; Test werkstatt.test.ts Zeile 41 semantisch fortgeschrieben
(altes Schweigen war kodifizierter Bug, Kommentar erklärt neuen Vertrag).
Live-Gegenprobe (ride5): ANIMS leer → +250 ms wk-breathe+wk-stroll+wk-bob → +1000 ms
breathe pünktlich aus → danach 1 Wanderer. Pixel: r5_mini_600.png zeigt Lampe gold,
Reaktor bernstein, Dachband warm — HEIMKEHR-KUSS pro Aufgabe sichtbar, ohne Überflutung.
Calm-Gegenprobe (ride6): nach Abschluss [] — absolut still, verfassungskonform.
**Batterie: tsc 0 Fehler · Vitest 22/22 Dateien, 128/128 Tests · Build OK
(207,15 kB / gz 62,86 kB, Δ +0,04 kB) · Emoji-Scan 0 Dateien.**

## E) Grösste Resthebel (unangetastet, nach Wirkung)
1. **Aufgabenhimmel zeigen:** st.stars-Sammlung als sanfte Lichtpunkte am Fenstersim /
   Deckenband rendern (berechnet liegt vor; reine UI-Arbeit) — macht Langzeit sichtbar.
2. **Schwarzen Balken reparieren** (Asset-/Maskenursache klären).
3. **Vivid wirklich salient machen** (Sparkschwelle, Sternfunkeln, Drohnenpatrouille).
4. **Ambient-Basisatem:** 2–3 Secondary-Motions (Dampfstoß, Kabelleichen, Funkelsterne)
   würden 3/10 → 6/10 heben, ohne calm zu berühren (gate.motion-gated).

## F) Artefakte dieser Sitzung
Shots: tests/e2e/screenshots/{iter5-live-idle3s,iter5-live-taskcreated,iter5-live-complete1,
iter5-live-x3-breakthrough,iter5-live-after3-real,iter5-live-idle-mid2,iter5-live-idle60-final,
iter5-mode-calm/balanced/vived*,fr_*_pre/fr_p*,r4_f*,r5_mini_*}.png (*vived=vivid benannt).
Messkorpus: .tmp-rescue/domtext-log.txt (wird mit Skripten aufgeräumt).

---

## Iteration 6 — Rescue-Pass (Projektretter, 16.12.2026)

### Methode
Fresh-save Full-Build (Port 4174, dist live), Playwright-Lauefaeue ber 5 Sessions
(Kaltstart, Aufgabe, Werkstueck, Generator, Plattform, Expedition, Kiste, Okafor,
Idle 90 s vivid, Calm-Beweis). Instrument: data-hotspot/aria-Discovery, Audio-Zaehler
(AudioContext/Osc/Buffer), fps+WAAPI-Zaehler, Burst-Screenshots. Sehtest vor allen
visuellen Urteilen (iter6-* + rescue6*-Shots als Bilder geoeffnet).

### Scorecard Raum-Atmosphaere (0-10 je Achse)
| Achse | Iter 5 (norm. /50) | Iter 6 VOR Patch | NACH Patch |
|---|---|---|---|
| Fensterlicht | 2 | 6 (kalt kuehl-slate, warm honiggold; Skylight-Artefakte!) | 6 |
| Architektur-Tiefe | 2 | 5 (flaches Poster, wenig Parallax/Vordergrund) | 5 |
| Leben/Bewegung | 2 | 6 (Okafor-Wandel, Drohne, Sternfunkeln; nur 1 Walker) | 6 |
| Klang | 2 | 6 provisorisch (Cues feuern nachweislich; Gehoerpruefung fehlt) | 6 |
| Farbwaerme | 3 | 8 (Kalt-zu-Warm-Bogen ist der Held des Raums) | 8 |
| SUMME | 11/25 ca 22/50 | 31/50 | 32/50 (+1: Kisten-Salienz) |

### Top-5 KI-Slop-Funde
1. ZOMBIE-OEKONOMIE (kritisch): 12 parallele earnParts()-Zuefluesse (JamEngine
   L579/746/843/1098/1195/1409/1570/1717/2191/2212/2386) — Legacysysteme
   (Mottentropf, Trueffer-Ernte, Tippkurve, Settlements) drucken weiter Bauteile,
   obwohl legacyStation.enabled=false nur die SICHTFLAECHE parkt. Ergebnis:
   129-137 Bauteile nach ca. 2 min bei Soll 1/Aufgabe. Verletzt GAME_VION §6
   ("Bauteile entstehen ausschliesslich durch erledigte Aufgaben").
   -> Eigenes Ticket, NICHT mikrog patchbar.
2. Kisten-Enhuellung = Modal-Beleg, kein Moment: zentriertes Popup, Szene stark
   geblurrt, Drahtgitter-SVG-Kiste fremd zur Handillustration, Pager-Dots.
   Copy dennoch edel ("2 Bauteile fliessen in ..."); Quote transparent
   (55/45/1-2 im Choosertext — lobenswert, NREF-konform).
3. Hitbox-Kollision Okafor gegen Werkbank: Rects (216,441,264x270) vs
   (280,509,288x99) ueberlappen real — Klicks auf Okafors Unterkoerper landen
   auf der Werkbank (55 Retry-Beweise im Log). Vertrauenskiller.
4. Chooser-Linger: Projekt-/Expeditions-Scrim bleibt nach Erfolg offen
   (Einsetzen schliesst nicht) -> ESC-Zwang, Szene blockiert, Formular-Anmutung.
5. Kaltstart-Buehne unsauber: dunkle Rechteck-Artefakte ueber dem Skylight +
   blasse Geister-Iconkolumne links (erste 3 s entscheiden — hier rauespert
   sich die Buehne noch).

Charme-Urteile: OKAFOR — Handwerkerseele, kein Chatbot ("Ich halt dir die
Stellung."); Frequenz natuerlich, Bubble kurz. KISTE — buchhalterische
Enhuellung; der Zauber des Auspackens fehlt noch vollstaendig.

### Patches (SELBST eingebaut, alle in src/gamejam/ui/workshop/**)
| # | Datei:Region | Inhalt | Zeilen netto |
|---|---|---|---|
| P1 | HotspotLayer.tsx (aria Plattform-Spot) | Dyn. Label "Fundkiste auf der Plattform oeffnen" wenn cratePending (Prop war deklariert, nie destrukturiert — jetzt genutzt). @req REQ-GJ-50 | +5 |
| P2 | RoomDressing.tsx (Kisten-SVG) | Marker groesser (0.052x0.042), Stroke 2.2, Drop-Shadow-Amber, Atem-Puls nur bei gateMotion (calm bleibt statisch). @req REQ-GJ-50 | +7 |
| P3 | RoomDressing.tsx (Props) + WorkshopStage.tsx | gateMotion durchgereicht | +3 |

### Re-Verify (nach Patch)
- tsc --noEmit -> 0 Fehler
- vitest run src/gamejam -> 187/187 (30 Dateien, 1.74 s)
- npm run build (full) -> gruen; gamejam-Chunk 259.80/78.37 kB gz
  (Baseline 259.47/78.29 -> Delta +0.33/+0.08)
- Live-Nachmessung: LP-ARIA traegt neuen Text; getAnimations() vivid=4
  (Puls aktiv), calm zuvor bewiesen 0 (Sensorium-Invariante haelt).

### Rest-Risiken / naechste Hebel (Prioritaet)
1. OEkonomie-Gate: Engine-Subsysteme bei legacyStation=false OEKO-STILL legen
   (nicht nur unsichtbar) — groeszter einzelner Hebel fuers Fantasieversprechen.
2. Ritual-Inszenierung: Auspacken IN der Szene (Deckel hebt auf der Plattform,
   Bauteile fliegen zum Projektsanker, danach stille Zusammenfassung) statt Modal.
3. Hitbox-Desambiguierung in layoutConstants.ts (Okafor/Werkbank trennen).
4. Menschlicher Ohr-Check der Audio-Cues (headless ungehoert).
5. Skylight-Artefakte im Kaltstart klaeren (Fokusringe? Rendering-Reste?).
