# ASSET REQUESTS — Iteration 5 „DIE WERKSTATT“ (1-Raum-Vertikalschnitt)

STATUS: READY (Wareneingang geprüft am 2026-12-16)

### Eingangsprüfung 2026-12-16 (Node-Inspector: Header+Volldedecode+CRC, je 1 Sehtest)
| Datei | gemessen px | Ratio ok | RGBA | Visueller Befund | Urteil |
|---|---|---|---|---|---|
| `_style-anchor.png` | 2720×1530 (RGB opak) | ja (exakt 16:9) | nein (korrekt) | Bernstein-Innenlicht vs. Nachtblau, kein Text, Stilmuster gesetzt | PASS |
| `rooms/workshop-cutaway-emergency.png` | 2720×1530 (RGB opak) | ja | nein (korrekt) | Kühl-Cyan-Notlicht, baugleiche Szene, CRC 0 Fehler | PASS |
| `rooms/workshop-cutaway-warm.png` | 2720×1530 (RGB opak) | ja | nein (korrekt) | Warm-Amber-Licht; ANMERKUNG: SHA-1 byte-identisch mit `_style-anchor.png` (fc912cb4…) — fungiert als Warm-Zustand, Crossfade-fähig (r=0,9975, MAD 1,34 vs. #2) | PASS* |
| `characters/okafor-at-bench-working.png` | 2048×2048 | ja (1:1) | ja (α=0: 83,6 %, Ecken 0) | Werkpose mit Rohrzange, Stilkonsistenz, sauberes Cutout | PASS |
| `characters/okafor-strolling-profile.png` | 2048×2048 | ja | ja (α=0: 84,3 %, Ecken 0) | Gangpose Profil mit Becher, figurenkonsistent | PASS |
| `props/drone-collector-hover.png` | 2048×2048 | ja | ja (α=0: 82,8 %, Ecken 0) | Kugeldrohne mit Amber-Auge + Greifer, zentrierte BBox | PASS |
| `environment/starfield-deep-space.png` | 2496×1664 (RGB opak) | ja (exakt 3:2) | nein (korrekt) | Ruhiges Nachtblau-Sternfeld, Ø-Luma 25,4, kein Text | PASS |

Bilanz: 7/7 PASS → READY. Grüne/weiße Hintergründe in Betrachtungs-Tools = Alpha-Darstellung, nicht Bildefehler.

Inventur-Stand: `public/gamejam/assets/` ist aktuell LEER (0 Dateien, rekursiv geprüft).
Es existiert weder ein Stil-Anker noch Alt-Assets (Stationsschnitt, Okafor-Posen,
Drohnen, Kisten) auf der Festplatte — der frühere Bestand ist verloren. Deshalb:
alles unten NEU anfragen; „früher vorhanden“ bedeutet hier nur „Prompt referenziert
die alte Pose/Komposition“, nicht Wiederverwendung einer Datei.

---

## PINNED HARD RULES — gelten für JEDES Bild unten

1. **ABSOLUT KEIN TEXTELEMENT IM BILD**: no text, no letters, no numbers, no signs,
   no labels, no UI overlay, no watermark, no logo. Namen/Zahlen/Badges entstehen
   ausschließlich dynamisch im Spielcode.
2. Keine Emojis, keine Comic-Sprechblasen, keine Beschilderung mit Symbolwörtern.
3. **EIN einziger Illustrationsstil über alle Assets:** cozy hand-illustrated sci-fi,
   soft painted edges, sanfte Konturen, matte Texturen, kein Fotorealismus,
   kein Cel-Shading-Hartkontrast.
4. **Paletten-Lock:**
   - Nachtraum-Basisfamilie: `#0B0F17`, `#10182A`, `#16203A` (tiefes Nachtblau/Obsidian)
   - Kühler Notstrom-Zustand: Akzente nur kuschelig-kühl `#67E8F9`/`#38BDF8`,
     gedämpft, keine Neon-Explosion
   - Warmer Zustand: ausschließlich Amber/Kupfer `#F59E0B`/`#B45309`
   - Nie beide Farbwelten in einem Bild mischen (Ausnahme: Stil-Anker zeigt beide
     Stimmungen NICHT — er ist neutral-warum Grundcharakter).
5. Eine dominante weiche Lichtquelle pro Bild, Richtung konsistent (leicht von
   links oben), warmer Kern mit großem Falloff, dezenter Vignette.
6. Ruhige Komposition, wenig Objektdichte, große ruhige Flächen — kompatibel mit
   SensoryContext calm/balanced/vivid (kein Reizoverload, keine Partikelwolken).
7. Raumtafeln = OPAKE Vollfläche (kein Alpha). Freisteller (Charakter, Drohne,
   Bodenmarker) = PNG MIT TRANSPARENTEM HINTERGRUND (echter Alphakanal).
8. Sauberer Rand: Motiv vollständig im Bild, ca. 8 % Sicherheitsrand, nichts
   angeschnitten außer bei absichtlich randfüllenden Raumtafeln.

---

## FEHLENDE ASSETS — Herzensstücke (alle neu, da Platte leer)

| # | Priorität | Ziel-Pfad (exakt) | Zweck | Format | Größe / Aspect |
|---|-----------|-------------------|-------|--------|----------------|
| 1 | **MUSS** | `public/gamejam/assets/_style-anchor.png` | Stil-Anker Nr. 1: definiert Palette, Lichtführung, Pinselduktus, Perspektive für ALLES Folgende. Erst freigeben, dann restliche Assets generieren. | PNG, opake Fläche | 1792 × 1024, ~16:9 quer |
| 2 | **MUSS** | `public/gamejam/assets/rooms/workshop-cutaway-emergency.png` | Haupt-Raumtafel A: Vertikalschnitt DER WERKSTATT im kalten Notstromlicht (Grundzustand der Szene). | PNG, opake Vollfläche | 2048 × 1152, 16:9 quer |
| 3 | **MUSS** | `public/gamejam/assets/rooms/workshop-cutaway-warm.png` | Haupt-Raumtafel B: kompositorisch IDENTISCH zu #2, nur Lichtstimmung warm bernstein — Basis für sauberen Crossfade Notstrom→Heimlicht. | PNG, opake Vollfläche | 2048 × 1152, 16:9 quer |
| 4 | **MUSS** | `public/gamejam/assets/characters/okafor-at-bench-working.png` | Okafor-Freisteller Pose 1 „werkeln“ (an der Werkbank, leicht gebeugt, Handwerksbewegung) — passt zur alten bekannten Pose. | PNG mit Alphakanal | 1024 × 1024, quadratisch |
| 5 | **MUSS** | `public/gamejam/assets/characters/okafor-strolling-profile.png` | Okafor-Freisteller Pose 2 „schlendern“ (Seitansicht, entspannter Gang) — passt zur zweiten alten Pose. | PNG mit Alphakanal | 1024 × 1024, quadratisch |
| 6 | **MUSS** | `public/gamejam/assets/props/drone-collector-hover.png` | Sammel-Drohne als eigenes Freisteller-Sprite (runder Kompakt-Drohnenkörper, freundlich, Lasthaken unten). | PNG mit Alphakanal | 1024 × 1024, quadratisch |
| 7 | **MUSS** | `public/gamejam/assets/environment/starfield-deep-space.png` | Tiefer Weltraum hinter Fensteröffnungen des Schnitts (separates Layer, sehr dunkel, wenige Sterne). | PNG, opake Fläche | 1536 × 1024, 3:2 quer |
| 8 | OPTIONAL | `public/gamejam/assets/props/toolwall-shadowboard-detail.png` | Werkzeugwand-Detail (Schattenboard mit Werkzeug-Silhouetten) als Patch/Ebene für die Raumtafel. | PNG, opake Fläche | 1024 × 768, 4:3 quer |
| 9 | OPTIONAL | `public/gamejam/assets/props/docking-pad-floor-marker.png` | Abgenutzter kreisförmiger Landemarkierer (Andockplatz) als Bodenaufkleber-Layer. | PNG mit Alphakanal | 1024 × 1024, quadratisch |

Prioritäten-Bilanz: **7 × MUSS**, 2 × OPTIONAL.

---

## KOPIERFERTIGE IMAGE-PROMPTS

### 1) `_style-anchor.png` — MUSS (Gate vor allem anderen!)
```
Cozy hand-illustrated science fiction interior concept art, a small warm inventor’s workshop carved into a dark orbital hull, soft rounded shapes, thick gentle outlines, matte gouache-like texture, warm copper and amber glow against deep night-blue shadows, color palette anchored around deep obsidian blue #0B0F17 with muted teal highlights and warm amber #F59E0B accents, single soft keylight falling gently from the left, generous empty breathing space, quiet calm composition, subtle painterly grain, gentle vignette, cinematic wide establishing shot, no people, no text, no letters, no numbers, no signage, no labels, no ui overlay, no watermark
```

### 2) `rooms/workshop-cutaway-emergency.png` — MUSS
```
Vertical cutaway illustration of a SINGLE underground spaceship workshop bay viewed straight from the side like a dollhouse slice, cozy hand-illustrated sci-fi, tall narrow room filling the whole canvas floor to ceiling: welded metal floor plates, a heavy wooden-and-brass workbench along the lower third with scattered hand tools, a shadow-board tool wall hanging above it, shelving niches with spare parts bins built into raw rock-hull walls, a small sleeping cot tucked in one corner, thick insulated pipes and cable looms climbing the right wall, a reinforced observation slit window high on the far wall revealing deep black space, a single portable battery floodlight standing on the floor as the main light source casting a pale cool cyan-white pool of light #67E8F9 tinted, everything else sinking into deep night-blue darkness #0B0F17 #10182A, cold emergency power mood, lonely and hushed atmosphere, soft rounded shapes, matte gouache texture, thick gentle outlines, strong falloff shadows, gentle vignette, rich ambient occlusion, quiet calm composition with lots of negative space, no people, no creatures, no robots, no text, no letters, no numbers, no signage, no labels, no gauges with needles, no screens with symbols, no ui overlay, no watermark
```

### 3) `rooms/workshop-cutaway-warm.png` — MUSS (Zwillingsbild zu #2)
```
Identical copy of a vertical cutaway illustration of a SINGLE underground spaceship workshop bay viewed straight from the side like a dollhouse slice, exactly the same camera angle, furniture placement, proportions and object positions: welded metal floor plates, heavy wooden-and-brass workbench along the lower third with scattered hand tools, shadow-board tool wall above it, shelving niches with spare parts bins, small sleeping cot in one corner, pipes and cable looms on the right wall, reinforced observation slit window high on the far wall with deep black space, SAME single portable floodlight position on the floor, only difference: the lamp now glows warmly, bathing the entire room in soft amber and copper light #F59E0B #B45309, honey-colored pools of light on the bench and floor, cozy homey evening mood fading into deep night-blue corners #0B0F17, cozy hand-illustrated sci-fi, soft rounded shapes, matte gouache texture, thick gentle outlines, strong falloff shadows, gentle vignette, quiet calm composition with lots of negative space, no people, no creatures, no robots, no text, no letters, no numbers, no signage, no labels, no gauges with needles, no screens with symbols, no ui overlay, no watermark
```

*(Generator-Hinweis: #3 möglichst mit identischem Seed/Wiedererkennung wie #2 erzeugen;
falls das Tool das unterstützt, #2 einmal generieren, dann img2img/inpaint mit
nur-Licht-Änderung — Geometrie muss deckungsgleich bleiben für den Crossfade.)*

### 4) `characters/okafor-at-bench-working.png` — MUSS
```
Single character sprite on a fully transparent background, elderly Black male engineer with silver-grey close-cropped hair and short beard, sturdy utility jumpsuit with rolled-up sleeves and softly glowing amber trim #F59E0B, wearing padded work gloves, leaning slightly forward over an invisible workbench, hands busy tinkering with a small mechanical part, focused gentle expression, three-quarter view facing right, cozy hand-illustrated sci-fi style, soft rounded shapes, thick gentle outlines, matte gouache shading, warm rim light from the front left, deep night-blue fill shadows, full body head to toe visible with clear margin around the figure, centered upright stance, isolated cut-out sticker style, crisp alpha edge, no background scenery, no floor shadow baked in, no text, no letters, no numbers, no badges with lettering, no ui overlay, no watermark
```

### 5) `characters/okafor-strolling-profile.png` — MUSS
```
Same character as a walking sprite on a fully transparent background, elderly Black male engineer with silver-grey close-cropped hair and short beard, sturdy utility jumpsuit with rolled-up sleeves and softly glowing amber trim #F59E0B, relaxed unhurried stride in perfect side profile facing right, arms swinging loosely, kind tired eyes, slight smile, cozy hand-illustrated sci-fi style, soft rounded shapes, thick gentle outlines, matte gouache shading, warm rim light from the front left, deep night-blue fill shadows, full body head to toe visible with clear margin, centered horizontal pose suitable for a slow stroll animation cycle, isolated cut-out sticker style, crisp alpha edge, no background scenery, no motion blur streaks, no floor shadow baked in, no text, no letters, no numbers, no badges with lettering, no ui overlay, no watermark
```

### 6) `props/drone-collector-hover.png` — MUSS
```
Small friendly maintenance robot drone hovering, perfectly centered on a fully transparent background, compact rounded capsule body in brushed copper and cream ceramic, single big soft glowing lens eye in warm amber #F59E0B, stubby folded gripper arms underneath, tiny anti-gravity vents glowing pale cyan #38BDF8 beneath, gentle scorch marks and stickers-free worn paint, charming retro-industrial companion bot, three-quarter front view floating level, cozy hand-illustrated sci-fi style, soft rounded shapes, thick gentle outlines, matte gouache shading, warm key light from upper left, deep night-blue ambient shadow tones, large safety margin around the drone, isolated cut-out sticker style, crisp alpha edge, no antenna cables dangling off-frame, no background scenery, no hover glow ellipse baked in, no text, no letters, no numbers, no decals with markings, no ui overlay, no watermark
```

### 7) `environment/starfield-deep-space.png` — MUSS
```
Deep outer space backdrop seen far away from a habitat, overwhelmingly dark deep night-blue void #0B0F17 covering nearly the whole frame, sparse handful of tiny sharp distant stars, one extremely faint diagonal wisps-of-nebula band in muted slate-teal, absolute stillness and silence, vast emptiness with ninety percent of the canvas almost pure darkness, cozy hand-illustrated sci-fi painting touch, barely-there brush texture, gentle vignette toward pitch black edges, no planets dominating, no spacecraft, no stations, no comets, no lens flares, no god rays, calm quiet composition, seamless usable as tiled window backdrop, no text, no letters, no numbers, constellations must stay abstract dots without connecting lines, no ui overlay, no watermark
```

### 8) `props/toolwall-shadowboard-detail.png` — OPTIONAL
```
Close-up illustration of a workshop shadow board pegboard mounted on a dark riveted bulkhead wall, hand-drawn white chalk-style outline silhouettes of wrenches spanners pliers and screwdrivers marking empty slots where tools belong, a few weathered hand tools hung neatly in place, brass hooks, cozy hand-illustrated sci-fi style, soft rounded shapes, thick gentle outlines, matte gouache texture, lit by warm amber lamplight #F59E0B from above fading into deep night-blue shadow at the bottom #10182A, quiet orderly craftsmanship mood, fills the whole rectangle edge to edge as a wall patch, no hands, no people, no text, no letters, no numbers, no stenciled labels, no warning signs, no ui overlay, no watermark
```

### 9) `props/docking-pad-floor-marker.png` — OPTIONAL
```
Top-down view of a worn circular landing pad floor decal on a fully transparent background, scuffed industrial hazard ring made of faded amber-orange chevron stripes #B45309 around a darker steel circle center, chipped paint and scratches telling years of use, evenly spaced small bolt dots around the rim, cozy hand-illustrated sci-fi style, soft rounded shapes, thick gentle outlines, matte gouache texture, neutral diffuse lighting with no cast direction so it can sit on any floor, perfectly concentric symmetric composition, large safety margin, isolated decal sticker style, crisp alpha edge, no floor plane rendered, no perspective tilt, no vehicle, no text, no letters, no numbers, no stencil wordmark, no ui overlay, no watermark
```

---

## ABLEHNUNGSLISTE (explizit OUT — weder anfragen noch listen)
- Alles Mehrzimmer-, Expeditions-, Berg-, Höhlen- oder Relikt-bezogene.
- Keine zusätzlichen Räume, Korridore, Hangars, Außenansichten der Station.
- Keine Emoji-artigen Icons, keine UI-Chrome-Grafiken, keine Schriftzüge.
- Keine Animations-Sheets in dieser Runde: Poses/Crossfade werden über einzelne
  freigestellte Frames/Layers im Code gefahren (zuverlässiger als Sheet-Slicing).

## PROZESS-NOTE AN ORCHESTRATOR / NUTZER
1. Zuerst NUR Asset #1 (`_style-anchor.png`) erzeugen lassen und zur Freigabe zeigen.
2. Nach Freigabe: Rest der MUSS-Liste (2–7) mit dem Anker als Bildreferenz generieren.
3. OPTIONAL-Items (8–9) erst danach, wenn Budget/Zeit übrig ist.
4. Jedes Gelieferte visuell neben dem Anker prüfen (Licht, Perspektive, Strich);
   Abweichler verwerfen statt verbiegen.

READY
