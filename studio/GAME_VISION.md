# GAME_VISION.md -- Aether-Chronik (Dual-Focus: Ein-Seiten-Cockpit x PvE-Booster-TCG)

## 1. Kernversprechen (Dual-Focus)
Selbstorganisation und Spiel sind gleichberechtigte Hauptfokusse:
- **Saeule A (bleibt erhalten):** Das bestehende Phase-7-Ein-Seiten-Cockpit (Zeitblock-Kalender 06:00-22:00, 7-Spalten-Woche, Quest-Brett, Ideen-Parkplatz, Leitstern-Modal, Rueckblick-Modal, Quest-Split, 240-Min.-Deckel, Puffer-Zellen, Leichter Tag).
- **Saeule B (neu, ersetzt die 4 alten Werkstatt-Verwaltungstabs):** **Aether-Chronik**, ein taktisches, im Browser gestochen scharf spielbares Einzelspieler-Sammelkartenspiel mit 3- bis 7-minuetigen Partien, fairen Boosterpacks und handgebauten Boss-Puzzles.

## 2. Unverrueckbare Regeln
- Thesis-Isolation (`VITE_APP_MODE === 'thesis'` 15/15, `.env.local`, `src/config/designParameters.ts`, `vite.config.ts`, `playwright.full.config.ts` 100 % unberuehrt).
- Alle Werte zentral in `src/gamejam/config/jamParameters.ts` (`// @req REQ-TCG-...`).
- 0 Unicode-Emojis, 0 U+2713/U+2714, alle sichtbaren Zahlen strikt `Math.floor()`, keine primitiven Canvas-Formen.
- TopBar <= 52 px (Marken, Staub, Siegelring X/5, Sammlung X/60, Switch `Cockpit | Spiel`, `Leichter Tag`, Reiz-Modus `Ruhig/Normal/Lebhaft`, exakt 1 Audio-Mute-Button).
- BottomDock <= 56 px mit exakt 5 Buttons: `Cockpit` | `Booster` | `Deck & Album` | `Arena` | `Haendler`.
- Save strikt additiv unter `gamejam.venture.v4` (neuer Zweig `tcg`, Cockpit-Daten verlustfrei erhalten).

## 3. Die "Noch-eine-Stunde"-Oekonomie (Asymmetrische Staffel)
- **Verdienstrate:** `20 Marken` je abgeschlossene 15 Min. echter Quest-Zeit (`80 Marken/Stunde`).
- **Tages-Auftakt (Endowed Progress, 1x/Tag ab 15 Min.):** `+20 Marken` (nach 15 Min. sofort 40/110 = 36 %).
- **Takt-Bonus (1x/Tag ab 45 Min. innerhalb Tages-Lastlimit):** `+20 Marken` + `15 Staub`.
- **Split-Abschluss (letztes Teilstueck einer Split-Quest):** `+30 Marken` + `10 Staub`.
- **Leitstern-Etappe abgeschlossen:** `+1 Prismatic-Booster` gratis.
- **240-Min.-Vollausbeute-Deckel (max. 360 Marken/Tag):** Darueber hinaus strikt NREF (kein Verbot, keine Strafe): `+10 Staub / 15 Min.` (gedeckt bis +60 Min. = +40 Staub/Tag) + `Puffer-Zellen` (+1 bei 270 Min. und 300 Min., max. 2 speicherbar; an Leichter/Ruhe-Tag einloesbar fuer `+60 Marken`).
- **Leichter Tag (Anti-Arbitrage):** Lastlimit 8 -> 4, Vollausbeute-Deckel 240 -> 120 Min., exakt **1x pro Leichten Tag** ein verguenstigtes Einstiegs-Standard-Pack fuer `55 Marken` (`Math.floor(110 * 0.5)`). Kein storewide 50-%-Rabatt gegen Horten-Exploit.

## 4. Boosterpacks, Anti-Frust & 60-Karten-Kernset
- **3 Pack-Stufen (je 4 Karten, 0 Fueller):**
  - `Standard-Booster` (`110 Marken`): Gesamtset, Slot 3 garantiert Rare+, Slot 4 Flex mit Upgrade-Chance.
  - `Fraktions-Booster` (`160 Marken`): Gezielt `Bastion`, `Kaskade` oder `Schwarm`.
  - `Prismatic-Booster` (`240 Marken`): Garantiert mind. 1 Epic/Legendary UND mind. 1 Holo-Foil.
- **Anti-Frust-Netz (vollstaendig transparent im UI angezeigt):**
  - Pack #1 garantiert Epic; erste 6 Packs garantieren 1. Legendary; laufender harter Pity: Epic spaetestens nach 4 Packs, Legendary spaetestens nach 12 Packs.
  - **100 % Duplikatschutz je Seltenheit** bis Playset voll. Ueberkopien schmelzen automatisch zu Staub: Common `15` (Craft `40`), Rare `40` (Craft `100`), Epic `100` (Craft `240`), Legendary `200` (Craft `480`).
  - **5-Pack-Wildcard-Siegelring:** Alle 5 geoeffneten Packs 1 Wunsch-Wildcard (Zyklus: Epic -> Epic -> Legendary).
  - **Tages-Haendler (0 RNG):** 3 taeglich rotierende Einzelkarten direkt gegen Marken (Rare `90`, Epic `180`, Legendary `300`) + direktes Staub-Crafting.
  - **Kosmetische Holo-Foils:** 7 % je Karte in Standard/Fraktion, garantiert 1+ in Prismatic (reiner Prestige-Glanz, null Power-Creep).
- **60-Karten-Kernset (114 Playset-Kopien):** 24 Commons (2x), 18 Rares (2x), 12 Epics (2x), 6 Legendaries (1x) verteilt auf 3 Fraktionen a 18 Karten (7 C, 5 R, 4 E, 2 L) + 6 Neutrale (3 C, 3 R). Starter-Deck: 15 Karten (6 C x2, 1 R x2, 1 E x1). Optionale Welle II (24 Karten / 42 Kopien) nach Boss 5.
- **Haptik nach Reiz-Modus:** 3-Sekunden-Choreografie (Aufreissen, Hover-Seltenheitsglow, 3D-Flip, Siegelring) + immer sofort verfuegbarer Button `Alle aufdecken`; in `Ruhig` ohne Bewegung/Partikel/Sound-Eskalation.

## 5. Spielregeln Aether-Chronik (3-7 Min., 5-8 Zuege)
- **Deckbau:** Exakt 15 Karten, max. 2 Kopien je C/R/E, max. 1 Kopie je Legendary, max. 2 Legendaries gesamt, bis zu 2 Fraktionen + Neutral.
- **Ziehen & Energie:** 4 Startkarten + 1x selektiver Mulligan; kein Extrazug in Zug 1, ab Zug 2 +1 Karte/Zug. Energie startet bei `2` (+1/Zug bis max. `7`) plus bis zu `2 Reserve-Energie` am Zugende fuer Zauber/Overcharge.
- **Spielfeld:** 3 Slots pro Seite (Links, Mitte, Rechts), 25 Spieler-HP + stapelbare Ruestung, 100 % sichtbare Boss-Intent-Anzeige.
- **5 Schluesselwoerter:** `Waechter` (faengt Einzelangriffe ab), `Durchschlag` (ignoriert Ruestung/trifft Boss), `Kaskade` (Bonus ab 2. Karte im Zug), `Aura` (staerkt direkte Nachbarn), `Echo` (Effekt bei Zerstoerung/Opfer).
- **Balance-Gesetze:** Vanilla-Budget `2 * Kosten + 2` (Delta <= +0.5 C/R, <= +1.0 E/L), Turn-1-Brick-Rate < 2 %, NWO-Textlimit (C <= 15 Woerter, R <= 20, E/L <= 30).
- **6-Boss-Leiter (Niederlage = 0 Strafe + 2-Zeilen-Kontertipp):**
  1. `Schrott-Waechter` (24 HP) -> Starter-Deck schlagbar (5-6 Zuege) | Erst-Sieg: 1x Standard + 40 Staub
  2. `Schwarm-Mutter` (30 HP) -> Flanken-Drohnen | Erst-Sieg: 1x Fraktion + Kartenruecken I
  3. `Aegis-Koloss` (36 HP) -> +4 Ruestung | Erst-Sieg: 1x Fraktion + 80 Staub
  4. `Chrono-Stoerer` (42 HP) -> +1 ATK/Runde | Erst-Sieg: 1x Prismatic
  5. `Spiegel-Konstrukt` (48 HP) -> spiegelt Mittelslot | Erst-Sieg: 1x Prismatic + Welle II frei
  6. `Aether-Architekt` (56 HP) -> 2 Phasen (Schild -> Kaskaden-Sturm ab 28 HP) | Erst-Sieg: 1x Leg-Wildcard + Siegel-Modus
- **Endspiel:** Album-Meilensteine (20/40/60 + Fraktionen), taegliches Boss-Kopfgeld (+25 Staub), 3 optionale Herausforderungs-Siegel (schalten kosmetische Prismatik-Foil-Rahmen frei).

## 6. 3-Stufen-Umsetzungsplan
- **Stufe 1:** Treibstoff-Bruecke Cockpit -> Marken/Staub, 60-Karten-Kernset in `jamParameters.ts`, Pack-Engine (Pity, Duplikatschutz, Siegelring), `Booster`-Tab (Ritual), `Haendler`-Tab (0-RNG + Crafting) sowie Album-Ansicht in `Deck & Album` (`Arena` ehrlich als "Folgt in Stufe 2").
- **Stufe 2:** 15-Karten-Deckbuilder (inkl. Kurven-Anzeige & Validierung), reine 3-Slot-Kampf-Engine + Boss-KI, `Arena`-Tab mit Boss 1-4 inkl. Intent-Anzeige und 2-Zeilen-Niederlagen-Analyse.
- **Stufe 3:** Boss 5-6 (inkl. Welle II), 3 Herausforderungs-Siegel + Prismatik-Foil-Rahmen, Album-Meilensteine, taegliches Boss-Kopfgeld, Rueckmeldung ins Cockpit-`Rueckblick`-Modal sowie Audio-/Foil-Feinschliff.
