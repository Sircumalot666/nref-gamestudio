# studio/ITERATIONS.md — Fortlaufendes Iterationsprotokoll

Dieses Dokument ist das verbindliche Bau- und Beschlussregister des Studio-Kreislaufs (`STUDIO_LOOP.md`).
Pro Iteration gilt: Oben steht der Bauauftrag (Schritt 3), unten werden nach Schritt 5 Abnahme-Urteil,
Rollback-Notizen und die Empfehlung für die Folgeberatung angehängt. Nachträge werden niemals
rückwirkend umgeschrieben — Historie bleibt lesbar (Bachelor-Arbeitsnutzung).

---

# Iteration 1 — „NACHTWACHE α · Fundament"

- **Autor:** `@spec-architect` (Zyklusschritt 3, Bauauftrag)
- **Datum:** 2026-12-15 · **Branch:** `exp/agent-gamejam`
- **Quellen:** `studio/RESEARCH.md` (H-1 … H-6), `studio/DEBATE.md` (Konsens Runde 3 + Charta),
  `specs/nref-constitution.md`, `DESIGN_SYSTEM.md`, `AGENTS.md`
- **STATUS: FREIGEGEBEN FÜR UMSETZUNG** (Schritt 4: `@engine-dev` → `@ui-artist`)
- **Codename:** NACHTWACHE α — „Fundament" (Bodenisolierung laut Debatten-Beschluss Nr. 4)

---

## 1. Ziel & Slice-Definition

Baue in einem Durchlauf ein **vollständig spielbares Idle-/Incremental-Vertical-Slice** der Bergobservatorium-Welt:

> Eine lebendige Bergkuppe mit atmendem, bio-kristallinem Herzkern. Echte, selbst formulierte Aufgaben
> zünden permanent sichtbare Sterne an der rotierenden Sternenkuppel. Photonen-Drohnen fliegen sichtbare
> Bahnen, lesen Photonen von den Sternen ab und transportieren sie zum Herzkern. Mit Photonen werden drei
> klar verschiedene Welt-Upgrades gekauft. Mit Impulsfunken (nur aus echten Aufgaben) werden
> Evolutionsstufen des Herzkerns („Ignitionsstufen") freigeschaltet, die die gesamte Szene verwandeln.

**Was Iteration 1 ausdrücklich NICHT enthält** (Scope-Zäune):
- Keine Höhenringe / Türmanätze (nur Sperrsilhouette als Lock-Vorschau), kein Multiplayer/Body-Doubling
  (nur reserviertes Datenfeld), keine Spezialdrohnen-Typen, keine Narrative-Stimme, keine Statistik-Exports.
- Kein Prestige/Reset, keine Streaks, keine Deadlines mit Sanktion, keine Loot-Zufälle (Charta).

**Anti-Bildschirmschoner-Leitsatz (bindend):** Die Szene ist nie nur Dekoration. Jedes sichtbare Element
(Kernatem, Drohnenflug, Strahl, Mottenregen) ist **kausal an die Ökonomie gekoppelt** — wer die Szene liest,
liest seinen Ertrag. Wer nichts tut, sieht eine ruhige, aber messbar weiterarbeitende Maschine, keinen
Sleep-Screen. Show-Exzesse werden vom `SensoryContext` gedrosselt, nicht die Simulation.

---

## 2. Wirk-Mapping (verbindlich, aus DEBATE.md Runde 3 übernommen)

Jede Zeile dieser Tabelle ist Abnahmepflicht. Spalte 4 nennt die konkrete Schnittstelle, an der die
echte Aufgabe eintritt.

| ADHS-Problem | Wirkmechanismus (Evidenz) | Spielmechanik (Iter. 1) | Aufgaben-Kopplung |
| --- | --- | --- | --- |
| Initiierungslähmung | Externe Stützen senken exekutive Last (Barkley; EF-Linie Willcutt, Kat. A) | Ein dominanter Fokus-Chip + Auto-Focus-Composer; Welt merkt alles andere | Composer nimmt Aufgabe in ≤ 2 Eingaben entgegen |
| Zeitblindheit | Sichtbare Externalisierung von Zeit (Barkley, Kat. A) | Fokusring als Lichtbogen am Herzkern, füllt sich nur während echter Bearbeitung | Ring läuft nur, wenn Fokus-Chip aktiv |
| Entfernte Belohnung wirkungslos | Delay Aversion / verkürzter Verstärker-Gradient (Sonuga-Barke; Sagvolden, Kat. A) | Ticker-Pulse während Arbeit; < 1 s Abschlusszeremonie; Overdrive-Schub | Auslöser ist ausschließlich das Abhaken der echten Aufgabe |
| Unsichtbarer Fortschritt frustriert | SDT-Kompetenz (Deci/Ryan, Kat. A) | Permanente Sterne + Ignitionsstufen + Pentatonik-Kombo-Leiter | Nur echte Abschlüsse erhöhen Sterne/Stufen |
| Fremdbestimmung killt Drive | SDT-Autonomie (Kat. A) | Freie Wortwahl, freie Reihenfolge, keine Quoten | Eigene Worte, eigener Moment |
| Reizüberflutung | Sensorisches Regulationsbedürfnis (Kat. B/C) | Hartes `SensoryContext`-Gate (Matrix §8); `calm` voll spielbar | Logik identisch, nur Darstellung gedrosselt |
| Hyperformus-Kaperung | Hyperfokus-Risiko (Ashinoff/Abu-Akel, Kat. B) + NREF-Degression | Degressiver Tap-Ertrag mit Boden > 0; Session-Dämpfer; Meditationszustand | Echte Aufgaben bleiben einzige exponentielle Kraft |
| Pausenschuld / Verfallsangst | Kontrolldreize untergraben Motivation (Deci/Koestner/Ryan-Linie, Kat. A) + NREF Null-Verfall | Linearer Offline-Ertrag; neutrale Willkommenszahlung; Fristen nur violett-informativ | Überfällige Aufgaben bleiben machbar, nie sanktioniert |
| Misstrauen gegen Blackbox | Transparenz fördert Regelakzeptanz (Johnson-Linie, Kat. A) | Alle Preise/Formeln im Hover-Tooltipp; keine verdeckten Drops | Jede Belohnung rückführbar auf konkrete echte Tat |

**Vier Säulen des Bauauftrags** (Schärfung gegen Bildschirmschoner-Langeweile; jede Säule besitzt
dedizierte Tickets §13 und Akzeptanzkriterien §12):

- **P1 — Echte Canvas-Simulation:** `<canvas>` + `requestAnimationFrame`, keine CSS-Fakes für Weltobjekte.
- **P2 — Spürbarer Ausbau-Loop:** 3 heterogene Upgrades, Kauf wirkt binnen 5 s sichtbar in der Bewegung.
- **P3 — Harte Aufgaben-Kopplung:** Aufgabe tippen ≤ 2 s; Abschluss → Stern + Overdrive + Funken < 1 s.
- **P4 — Saubere Isolation & NREF-Schutz:** `src/gamejam/`, nur `full`, thesis intakt, 0 Emojis, Saves lokal.

---

## 3. Architektur & Dateiplan

### 3.1 Prinzip: Dual-Layer (Simulationskern außerhalb React)

- **Hot Path (60 fps):** Eine reine TS-Klasse `JamEngine` besitzt einen mutablen Simulationszustand
  (`simState`) und treibt alles über einen einzigen `requestAnimationFrame`-Loop mit dt-Klemmung
  (`dt = min(rawDtMs, 100)`; Akkumulator-Muster, KEIN `setInterval` für Spiellogik).
- **Cold Path (≤ 4 Hz):** Ein Hook `useJamSnapshot()` abonniert den Engine-Tick und pusht gedrosselte
  Snapshots (Zahlen, Listenlängen, Flags) an React für HUD/Listen. Keine React-Re-Render pro Frame.
- Dadurch funktioniert `calm` (fast statisch) und `vivid` (volle Dichte) mit identischer Logik — nur der
  Renderer und die Cue-Gains ändern sich (P4/§8).

### 3.2 Dateibaum (verbindlich; Zielgröße gesamt ≈ 1800–2400 LOC excl. Tests)

```
src/gamejam/
  index.ts                        // Public Surface: lädt JamRoot dynamisch; noop-guard falls != 'full'
  JamRoot.tsx                     // Vollflächen-Layout: Canvas-Bühne + diëgetische Steuerflächen + Overlays
  engine/
    simTypes.ts                   // ALLE Typen/Enums (Single Source of Truth), inkl. JamSave
    JamEngine.ts                  // rAF-Owner: Tick-Orchestrierung, dt-Klemmung, Visibility-Pause, Debug-Overlay(?)-Toggle
    rng.ts                        // mulberry32, seedbar (Determinismus für Sternplatzierung/Tests)
    systems/
      econLedger.ts               // Photonen-Hauptbuch: Erzeugung, Transport-Buchung, Offline-Formel (PURE)
      tapCurve.ts                 // Degressionskurve Fenster/Boden (PURE)
      pricing.ts                  // Upgrade-/Evolutionskosten, Erschöpfungsregeln (PURE)
      starPlacement.ts            // Phyllotaxis auf Kuppelhemi, seedstabil, Gruppenfarbton (PURE)
      droneBrain.ts               // Zielauswahl, Rundflug-State-Machine, Overdrive-Multiplikator (PURE Kern)
      coreMood.ts                 // Atmephase, Stimmungsstufe, Meditations-Timer (PURE)
    ceremony.ts                   // Skript-Timeline der Zünd-Choreographie (Eventliste, ms-getaktet)
    audio/JamAudio.ts             // WebAudio-Graph (Synthese, keine Assets), Gesture-Unlock, Gain-Matrix
    render/
      SceneRenderer.ts            // Layer-Orchestrierung, DPR-Cap 2, Letterbox 1600×900 virtuelles Viewport
      layers/MountainLayer.ts     // Parallax-Grate (3 Ebenen), ruhige Wolken-/Nebeldrift
      layers/DomeLayer.ts         // Sternenkuppel-Projektion: Rotation, ungezündelt/gezündelt, Slot-Silhouetten
      layers/CoreLayer.ts         // Atmender Kristallkern + Sockel + Stimmungsfarbe + Fokusring
      layers/TransportLayer.ts    // Drohnen, Lichtfäden, getragene Ladungen, Mottenregen (Vor-Drohnen-Ära)
      layers/ParticlePool.ts      // Vorallozierter Funk-/Float-Pool (Limit nach Sinn-Modus)
      layers/AnchorUiLayer.ts     // In-Scene Floats, Hover-Anker, Diëgetische Node-Hitzones
  config/jamParameters.ts         // ALLE Schwellenwerte/Multiplikatoren dieser Iteration (siehe 3.4)
  state/useJamSnapshot.ts         // React-Brücke: subscribe + throttled Snapshot (≤ 4 Hz)
  persistence/saveAdapter.ts      // localStorage v1, Backup-Key, Migration-Stubs, Offline-Berechnung
  ui/
    FocusComposer.tsx             // 2-Sekunden-Aufgabenkomponist (Auto-Focus Input, Enter = speichern)
    TaskChips.tsx                 // Chip-Liste der offenen Aufgaben (abhaken = Zeremonie-Trigger)
    UpgradeNodes.tsx              // 3 diëgetische Knoten an Weltkoordinaten (Preis, Formel-Tooltipp)
    HudFrame.tsx                  // Randnahes Diet-HUD: Photonen, Funken, Stufe, Wächter-Platzhalter-Slot
    SenseBadge.tsx                // 3-Punkt-Sinn-Umschalter (calm/balanced/vivid) + Mute
    Veils.tsx                     // Willkommenszahlung + Meditations-Schleier (neutral, kein Schuldwortschatz)
```

Integrationsvertrag gegenüber der Host-App (ohne Annahmen über interne Struktur):
- Laden **ausschließlich** via dynamischem Import hinter `import.meta.env.VITE_APP_MODE === 'full'`;
  das Gate sitzt beim Integrator an der höchstmöglichen Root-/Routing-Ebene, NIEMALS in `src/gamejam/`
  selbst (das Paket kennt seinen Modus nicht — es wird nur gemountet oder eben nicht).
- `src/gamejam/**` ist ein **Blattmodul**: Imports nur aus React, `lucide-react`, Tailwind-Utility-Classes
  und internen Dateien. KEINE Imports aus bestehenden App-Modulen; benötigte Mikro-Helfer werden lokal
  dupliziert (Isolation schlägt DRY). Styling-Namespaces Präfix `gw-` gegen Kollisionen.

### 3.4 Parameter-Ausnahme (dokumentierte Entscheidung)

Konstitutionsregel sagt: Schwellenwerte gehören nach `src/config/designParameters.ts`. Für Iteration 1
gilt eine **bewusste, protokollierte Ausnahme**: ALLE Jam-Werte leben in `src/gamejam/config/jamParameters.ts`,
damit die gemeinsame Config-Datei unangetastet bleibt und die Thesis-Build-Byte-Identität (Charta) ohne
Tree-Shaking-Annahmen garantierbar ist. Nach Stabilisierung kann die Zusammenführung nachgeholt werden.
Jede Konstante erhält Kommentar mit Bezugs-ID (`// @req NJ-*`).

---

## 4. Datenmodell & Persistenz

```ts
export type Sense = 'calm' | 'balanced' | 'vivid';

export interface JamSave {
  v: 1;
  createdAt: number;            // epoch ms UTC
  lastSeenAt: number;           // Basis Willkommenszahlung
  photons: number;              // weiche Währung (Idle)
  sparks: number;               // Funken — NUR aus echten Aufgaben
  lifetimePhotons: number;
  tasksDoneCount: number;
  tasks: JamTask[];             // offene + abgeschlossene (Immutable-Records)
  stars: JamStar[];
  upgrades: { eggs: number; tether: number; mirror: number };  // Level je Upgrade
  ignitionStage: number;        // 0=Glimmen 1=Flackern 2=Flamme 3=? (α endet bei 3 offen)
  focus?: { taskId: string; startedAtEpoch: number } | null;   // über Reload hinweg
  onboardingBeat: number;       // 0..6, Script-Fortschritt
  settings: { sense?: Sense; muted?: boolean };
  reserved: { otherGuardiansOnline: number };  // Ko-Präsenz-Haken, α stets 0, nie gerendert
}

export interface JamTask {
  id: string; label: string; createdAt: number;
  doneAt?: number;                          // gesetzt =完结, Record friert ein
  dueTs?: number;                           // rein informativ → violett (NREF: nie sanktioniert)
  groupId?: string;                         // frei wählbares Ziel-Bundle (Sterngruppe)
}

export interface JamStar {
  id: string; taskId: string; label: string;
  azDeg: number; alt01: number;             // Placement-Ausgabe (seedstabil)
  litAt: number; hueShift: number;          // Farbnuance aus Gruppe
}
```

Persistenzregeln: Key `gamejam.nachtwache.v1`; Autosave debounced 2 s + Flush bei
`visibilitychange`/`pagehide`; Parse-Fehler → Backup-Key `.bak` versuchen, sonst werkneu OHNE Schuldspruch;
negative Zeitdelta hart auf 0 klemmen; Storage verweigert (Privatmodus) → Memory-Only mit diskretem Badge.
Reload mittendrin im Fokus stellt Ring/Zustand aus `focus.startedAtEpoch` wieder her.

---

## 5. Ökonomie & Formeln (alles in `jamParameters.ts`, IDs `NJ-*`)

### 5.1 Währungen
| Währung | Quelle | Verbrauch | Charakter |
| --- | --- | --- | --- |
| Photonen | Sterne (via Motten/Drohnen), Kern-Taps | 3 Upgrades | stetig, sichtbar fließend |
| Funken | ausschließlich echtes Abhaken (1/Stück; +2 je 5. Abschluss — Formel öffentlich) | Ignitionsstufen | selten, ereignishaft |

### 5.2 Kernformeln
- Sternrate: `1.0/s · (1 + 0.5 · ignitionStage)` pro gezündetem Stern (`NJ-STARRATE`, `NJ-STAGEBONUS`).
- Vor erster Drohne fallen **Motten** regenartig von jedem Stern und tragen effektiv `0.5 ×` Sternrate
  (Aggregation über Intervall-Buckets); mit Drohnen übernimmt Transport logistics sichtbar.
- Drohnen-Rundflug: Basiszyklus 6 s ± 10 % Jitter (hinfliegen → 1–3 s Ablesen → heimfliegen → Depot-
  Blitz). Ladungswert bei ABFLUG eingefroren: `1 · (1 + 0.25 · mirrorLevel) · overdriveCaptureMult`.
- Leitseil (Geschw./Kapazität): Reisegeschwindigkeit `×0.85^lvl` (Floor 0.35), Kapazität `5 + 2·lvl`.
- Kern-Tap (degressiv, Boden > 0): gleitendes 12-s-Fenster, `gainₙ = max(0.5, 3 · 0.85ⁿ)`
  (`NJ-TAPBASE/DECAY/WINDOW/FLOOR`). Kurve im Tooletip als Mini-Graph + Zahlen (H-6).
- Overdrive (pro Abschluss, stapelt Refresh auf max 20 s): `×3` Fluggeschwindigkeit, `×2` Ladungskapazität;
  sichtbar: helle Trails, Streifenblur, Hum-Pitch steigt.
- Offline/Willkommen: `Σ(Sternraten) · 0.6 · min(gapSekunden, 8h)` — neutrale Formulierung
  „Der Berg hat weitergearbeitet: +N". Kein Verlustsprachgebrauch, keine Deckelungsrhetorik.
- Session-Dämpfer (gegen Dauerglanz-Ermüdung): identische Depot-Bursts jenseits von 6 Wiederholungen
  in Folge reduzieren Partikelgröße stufig — Ökonomie unberührt, nur Show (H-4).

### 5.3 Upgrades (kaufbar in Photonen; Preisformeln öffentlich im Tooltipp)
| Node (Position §6.3) | Name | Kosten | Wirkung (sofort sichtbar) | Erschöpfung |
| --- | --- | --- | --- | --- |
| Brutstätte (Hecke) | Drohnenausbrütung | `ceil(25 · 1.6^owned)` | neue Drohne schlüpft animiert aus Luke | max 6 Drohnen; danach Node deaktiviert mit ehrlichem Grund-Tooltipp |
| Mastlaterne (rechtes Gratband) | Leitseil | `ceil(40 · 1.8^lvl)` | Reisen schneller, Kapazität ↑, Seillinie spannt sich sichtbar | unbegrenzte lvl, Floor-Grenze dokumentiert |
| Spiegelanlage (linker Sockelrand) | Resonanzspiegel | `ceil(60 · 1.9^lvl)` | Spiegelflügel klappt aus, Reflex-Halo trifft Kern, Depots größer | unbegrenzte lvl |

Pacing-Ziel: erste Drohne ≤ 90 s aus Mix von Gratis-Impuls-Stern + Taps (AC-E1).

### 5.4 Ignitionsstufen (Funken; Evolution = Totalerhalt, nie Reset)
| Stufe | Kosten (Funken) | Weltverwandlung (permanent) | Ökonomiebonus |
| --- | --- | --- | --- |
| 0 Glimmen | — | Ausgangszustand | — |
| 1 Flackern | 5 | Aurora-Schleifer zieht auf, Kernatem kräftiger, Farbdramatik ↑ | Sternrate ×1.5 |
| 2 Flamme | 15 | Zweite Kuppelring-Slots leuchten auf (mehr Platzierfläche), Sockelrunen glühen | zusätzlich ×1.5 |
| 3 Fernecho | 40 | Fernrohr-Silhouette aktiviert sich, Horizontnebel hebt sich | zusätzlich ×1.5 |

Danach: Stufe-4-Silhouette bleibt UNERREICHBAR gesperrt sichtbar (Lock-Vorschau, Debatten-Beschluss 4).

---

## 6. Canvas-Szene (Composition Order & Choreographie)

### 6.1 Renderpipeline (jeden Frame, in dieser Ordnung)
MountainLayer (Back→Front-Grate, Parallax) → DomeLayer (Rotation 360°/~8 min, `calm`=eingefroren) →
CoreLayer (Atmem ±2 % Radius sinus 4 s; Stimmungsfarbverlauf nie-negativ: ruhiges Blaugrün →
aufmerksames Cyan → glühendes Amber je nach letztem Ereignisalter) → TransportLayer (Motten/Drohnen/
Strahlen) → BeamLayer-Anteile in Transport integriert → ParticlePool → AnchorUiLayer (Floats, Nodes).
Letterboxing auf virtuelles 1600×900; DPR-Cap 2; `prefers-reduced-motion` erzwingt `calm`-Darstellung.

### 6.2 Kernelemente & Verhalten
- **Herzkern:** Kristallkugel auf Instrumentensockel; Adernmuster pulst synchron zum Atem; bei Tap
  Squash-and-Stretch (1→1.06→1) + Staubfuß am Sockel; Meditationszustand: sehr langsamer Atem,
  entsättigt, sanfter Schleier (§10).
- **Sternenkuppel:** Golden-Angle-Phyllotaxis auf Halbkugel projiziert (seedstabil über Sessions);
  Ungezündelte Slots als haarfeine Gravurringe sichtbar (Neugier, kein Druck). Gezündete Sterne
  flackern individuell mit Budget nach Sinn-Modus. Gruppen (frei benannte Ziele) färben Hue leicht.
- **Motten (Vor-Drohnen-Ära):** weiches Fall-Flirren von Sternen talwärts zum Kern — die sichtbare
  Begründung, warum die Zahl ohne Käufer schon wächst.
- **Drohnen:** elliptische Bahnen Stern↔Luke, Trail nach Sinn-Modus; tragen sichtbare Ladung (Glaskugel-
  Schimmer); Depot am Kern = kleiner Aufblitzer + Ledger-Buchung (Kaushalität: Buchungswert ==
  Ladungswert, Tests §12).
- **Zeremonie (< 1 s, Vivid/Balanced; Calm = statisches Aufscheinen ohne Bewegung):**

| t (ms) | Event | Audio |
| --- | --- | --- |
| 0 | Kern squashed, Sockel erzittert (Shake nach Matrix), Funkenwolke am Fuß | tiefer Thump (Sinus 90→60 Hz) |
| 120 | Lichtstrahl schießt Kern→Sternposition (Ease-Out-Expo, sich verjüngend) | Luft-Swoosh + Detune-Glide |
| 350 | Stern flammt auf (Radialflare + 2 Ripple-Ringe), Permanent-Eintritt | FM-Glockencluster, Pentatonik-Stufe = Komboindex |
| 500 | Overdrive: Drohnen stoßen auseinander, schnappen in Boost-Patrullen; Float „+1 Stern/+X Funken" | Harfen-Arpeggio aufsteigend |
| ~850 | Settle; Kombozähler (Fenster 90 s) erhöht nächste Glockenstufe | — |

Überlappende Abschlüsse: Strahlen aggregieren, Pop-Sequenz ≤ 150 ms Abstand, Floats summieren.

### 6.3 Weltanker (diëgetische Dockingpunkte, virtuelle Koordinaten)
| Objekt | Position (x,y) | Funktion |
| --- | --- | --- |
| Herzkern | 800, 560 (r 46) | Tap-Ziel, Fokusring-Träger, Zeremonie-Ursprung |
| Schlupflupe | 868, 520 | Brutstätte-Node |
| Mastlaterne | 1395, 380 | Leitseil-Node |
| Spiegelanlage | 655, 610 | Resonanz-Node |
| Turmansatz-Silhouette | 190, 330 | gesperrte Lock-Vorschau (nicht interaktiv) |

Unter 1280 px Breite: Nodes wandern in eine randnahe Minimalleiste (funktionale Degradation, kein Layoutbruch).

---

## 7. Audio-Design (rein synthetisch, WebAudio, keine Asset-Downloads)

MasterChain: Compressor → MasterGain (persistenter Mute). Context-Erzeugung/-Resume erst nach erster
Pointer-/Keyboard-Geste (Autoplay-Policy). Cue-Table (IDs `AUD-*`): `tap.thud`, `depot.plop` (dreieckiger
Blip aus Pentatonik-Zufallssubset — dekoratives Random erlaubt, KEINE Loot-Mechanik), `purchase.unfold`,
`beam.swoosh`, `star.pop` (FM-Glocke, Komboleiter C-Dur-Pentatonik +Oktaven), `spark.chime`,
`ignition.bloom` (Braunoise + Sub-Swell 600 ms, danach leises Stufen-Ambiencepad), `meditate.in/out`.
Gain-Multiplikatoren folgen exakt der Matrix §8. `calm` = komplette Audiostille.

---

## 8. Reiz-Modi-Matrix (hartes Gate, Logik identisch)

| Aspekt | calm | balanced | vivid |
| --- | --- | --- | --- |
| Hintergrund (Kuppelrotation, Wolken) | eingefroren | ¼-Speed | Normal |
| Kernatem | ±1 %, sehr langsam | Standard | ausgeprägt + Innenflackern |
| Drohnen-Trails | 1 px, kurz | mittel | leuchtende Bänder |
| Zeremonie-Partikel | 0 (statistische Flare-Swap) | Pool ≤ 16 | Pool ≤ 48 + Glutfunken |
| Screenshake | 0 | ≤ 2 px | ≤ 4 px |
| Audio | aus | −6 dB, weich | voll |
| Floating Numbers | statisch ein/aus | steigen & verblassen | Overshoot-Bounce |
| Sternflackern | aus | sparsam | reich |

---

## 9. Onboarding-Drehbuch (6 Beats, ≤ 90 s typisch, Flag persistiert, kein Textblock > 1 Zeile)

| Beat | Auslöser | Inhalt | Lehre ohne Prosawände |
| --- | --- | --- | --- |
| 1 | frischer Save | Dunkle Kuppel, Kern glimmt; Glyphenpuls „Berühre" | Existenz des Kerns |
| 2 | erster Tap | Gratis-Impuls zündet Lehrstern; Kern hellt auf | Ursache-Wirkung sofort |
| 3 | Beat 2 done | Composer gleitet ein: „Benenne eine echte Aufgabe…" | Autonomie, Realbezug |
| 4 | ≥ 1 Aufgabe | Chip erscheint; Fokusstart demonstriert Ringfüllung | Zeit wird sichtbar |
| 5 | erstes Abhaken | Volle Zeremonie; Funkenzähler debutiert (+1 Zeile Microcopy) | Abschluss zahlt doppelt |
| 6 | Beat 5 done | Drohnen-Silhouette (Wireframe-Kreisbahn) + Brutstätte-Node pulst bezahlbar | Automatisierung lockt |

---

## 10. UI-Flächen & Bedienvertrag

- **FocusComposer:** Bottom-Center-Chip; Öffnen autofokussiert Input; Enter = speichern (≤ 2 Inputs, AC-Q1);
  ESC bricht ohne Verlust ab (Text bleibt im Draft). Beispiel-Placeholder: mikro-praktisch („Literaturrecherche Kapitel 2 öffnen").
- **TaskChips:** kompakte Chips über dem Composer; Häkchen-Icon (lucide) = Zeremonie-Trigger; überfällige
  `dueTs` → Violettmarkierung (#A78BFA), sonst identisch behandelt. Löschen nur vor Abschluss möglich.
- **UpgradeNodes:** diëgetisch an §6.3-Ankern; Zustände: bezahlbar (sanfter Puls), gesperrt (Grund +
  Defizit-Zahl ehrlich), erschöpft. Tooltips enthalten Formel + aktuelle Wirkung in Zahlen.
- **HudFrame:** randnah, halbtransparent, max 4 simultane Textanker; Detailzahlen nur Hover/Fokus.
- **SenseBadge:** drei Punkte + Speaker-Toggle; Zustand persistiert.
- **Veils:** Willkommenszahlung (einmalig pro Session bei gap > 10 min) und Meditations-Schleier
  (Trigger: ≥ 300 s ohne Abschluss/Eingabe; Ökonomie läuft WEITER, nur Präsentation ruht; Exit sofort bei
  jeder Eingabe; Formulierung einladend, nie belehrend).
- **A11y:** voll tastaturfähig (Space=Fokus-Toggle, Enter=abhaken), `aria-live="polite"` fasst Zeremonien
  textlich zusammen, Fokusringe nach Design-Token, Icons ausschließlich `lucide-react`.

---

## 11. NREF-Compliance-Anker (Zuordnung Code ↔ Regel)

- `// @req NJ-NODEGRA` — kein Verfall: Sterne/Ignition/Upgrades nur additiv; Records nach Abschluss immutabel.
- `// @req NJ-NOSANCTION` — `dueTs` rein informativ violett; kein Timer straft je.
- `// @req NJ-OPENTRANS` — alle Preise/Quoten/Formeln in Tooltips sichtbar; keine verdeckten Drop-Chancen (α hat ohnehin keine).
- `// @req NJ-DEGRESS` — Tap-Kurve mit Boden > 0 (Nie-Nullstellung); Session-Dämpfer greift nur in Show.
- `// @req NJ-SENSEGATE` — Matrix §8 zentral geschaltet; `prefers-reduced-motion` Override.
- `// @req NJ-ISOLATION` — Mode-Gate + Lazy Chunk; Blattmodul-Imports; `gw-` Namensraum.
- `// @req NJ-COPRES` — `reserved.otherGuardiansOnline` existiert, bleibt 0, wird nie gerendert.
- Übernommene Verwerfungsliste aus DEBATE (Bergwerksgrind, Verwelk-Rot, Blindbox, Prestige-Wipe, Streaks) gilt als Negativ-Checkliste für Reviews.

---

## 12. Akzeptanzkriterien (prüfbar; QA-Basis Schritt 5)

Technik & Isolation
- **AC-T1** `npm run build` grün; Dist enthält separaten Dynamic-Chunk für gamejam (Dateiname nachweisbar).
- **AC-T2** `VITE_APP_MODE=thesis`: kein Link/Route/DOM-Canvas, kein Chunk-Fetch; bestehende Regression (15/15) unverändert grün.
- **AC-T3** `npm run test` grün; Unit-Coverage für: Ledger-Arithmetik (Erzeugung==Verbrauchsbuchung), Tap-Kurve (Monotonie im Fenster, Boden), Offline-Cap, Sternplacement-Determinismus (Seed), Pricing/Erschöpfung, Zeremonie-Timing (< 1000 ms).
- **AC-T4** 60-s-Soak (6 Drohnen, 20 Sterne, vivid): mittlere Framezeit ≥ 55 fps; Debug-Overlay (?) meldet Wert.
- **AC-T5** Scan: 0 Emoji-Codepoints in `src/gamejam/**`.

Ökonomie & Simulation
- **AC-E1** Frischer Save erreicht erste Drohne ≤ 90 s (Playtest-Protokoll).
- **AC-E2** 30 Spam-Taps < 30 verteilter Taps (Gesamtertrag), dennoch jeder Tap > 0.
- **AC-E3** Mit 0 Drohnen fällt Mottenregen bei effektivem 0.5×; nach Drohnenkauf verdoppelt sich messbare Delta-Rate binnen 10 s.
- **AC-E4** Jeder Upgrade-Kauf zeigt binnen 5 s messbaren Effekt (Roundtrip-Span, Depotgröße, neue Figur).
- **AC-E5** Overdrive-Fenster: Besuchsfrequenz ≈ ×3 gegenüber Baseline (gleichlange Samples).

Aufgaben-Kopplung
- **AC-Q1** Aufgabe anlegen ≤ 2 Interaktionen (Autofokus + Enter).
- **AC-Q2** Abhaken → Zeremonie komplett < 1 s Wallclock (instrumentierte Timestamps).
- **AC-Q3** Funkenbilanz exakt: 1/Abschluss, +2 je 5.; Audit über 25 simulierte Abschlüsse.
- **AC-Q4** Ignition nur via Funkenkauf; Insuffizienz unmöglich (ehrliches Defizit-Anzeigen); Kauf irreversibel + persistiert.
- **AC-Q5** Reload mittendrin restauriert Fokus/Ring aus Persistenz.
- **AC-Q6** Abgeschlossene Records unveränderbar; Löschen nur offen.

Systemik & UX
- **AC-U1** Sinn-Wechsel ändert exakt die Matrix-Dimensionen; Wirtschaftswerte identisch.
- **AC-U2** Happy-Path komplett in `calm` (Sound aus, 0 Partikel) durchspielbar (Walkthrough-Aufzeichnung).
- **AC-U3** Meditations-Schleier triggert nach Threshold, Exit sofort, keine ökonomische Strafe.
- **AC-U4** Willkommenszahlung nur bei gap > 10 min, Betrag == Formelrekompilation, neutraler Ton.
- **AC-U5** Keyboard-only Happy-Path vollständig; SR-Ansagen politeness-korrekt.
- **AC-V1** Drei Screenshots (je Sinn-Modus) bestehen Rubrik „visuell ruhig/konsistent/tokenkonform".
- **AC-V2** Kein Panel-im-Panel; Nodes sitzen an Weltankern (unter 1280 px: funktional degradierter Randstreifen erlaubt).
- **AC-V3** `prefers-reduced-motion` erzwingt calm-Darstellung unabhängig von Settings.

---

## 13. Ticket-Zerlegung für Schritt 4 (atomar, in dieser Reihenfolge)

| # | Ticket | Owner | Dependencies |
| --- | --- | --- | --- |
| 1 | Skeleton: Ordnerstruktur, `simTypes.ts`, `rng.ts`, `jamParameters.ts` (alle Konstanten kommentiert), `saveAdapter.ts` | engine-dev | — |
| 2 | Loop-Fundament: `JamEngine` (rAF, dt-Klemme, Visibility-Pause) + `SceneRenderer` + Mountain/Dome/Core-Layer + Sinn-Profil-Plumbing | engine-dev | 1 |
| 3 | Ökonomie: `econLedger`, `tapCurve`, `pricing`, Offline-Berechnung, Autosave-Anbindung | engine-dev | 1 |
| 4 | Transport: `droneBrain`, Motten, Strahlen, `ParticlePool`, Depot-Bursts | engine-dev | 2,3 |
| 5 | Kopplung: `taskPort`-Semantik (add/complete/delete), `ceremony`-Timeline, `JamAudio`-Graph | engine-dev | 3 |
| 6 | Evolution: Ignitions-Staging, Weltverwandlungen, Lock-Silhouette, Erschöpfungsregeln | engine-dev | 4 |
| 7 | React-Brücke: `useJamSnapshot`, `HudFrame`, `FocusComposer`, `TaskChips`, `UpgradeNodes` (diëgetisch), `SenseBadge` | ui-artist | 2–4 |
| 8 | Dramaturgie: Onboarding-Beats 1–6, `Veils` (Willkommen/Meditation), Kombo-Leiter-Feeds | ui-artist (+engine-Support) | 5,6 |
| 9 | Polish: Ease-Audit, Token-Audit, A11y-Sweep, Debug-Overlay, Responsive-Degradation | beide | 7,8 |

Unit-tests entstehen begleitend in Tickets 3–6 (Pure-Module sind absichtlich mock-frei testbar).

---

## 14. Entscheidungs-Log (BA-verwertbare Begründungen)

1. **NACHTWACHE als Träger:** Debatten-Urteil „Bestanden mit Auflagen" — stärkstes Kompetenzdenkmal
   (permanente Sterne) bei glaubwürdigster `calm`-Fähigkeit; Auflagen (Korporalität, Antiversumpfung,
   Ko-Haken) sind hier eingebracht: §§ 5.2, 6.2, 9, 10, 4.
2. **Dual-Layer-Architektur:** React-Reconciliation ist strukturell feindlich zu organischer 60-fps-Bewegung;
   Trennung ermöglicht zudem billiges, vollwertiges `calm` (P4) ohne Doppelimplementierung der Logik.
3. **Parameter-Ausnahme (§3.4):** Thesis-Byte-Integrität (Charta) dominiert Zentralitätsästhetik; Ausnahme
   ist temporär und revidierbar — bewusster, dokumentierter Trade-off.
4. **Deterministische Milestones statt Loot-RNG:** Charta-Transparenz + Advocate-Veto gegen „zweite Zahl";
   Funken kaufen Weltereignisse (Verwandlungen), nie Prozentboni allein.
5. **Meditationszustand ≠ Ökonomiestop:** Passive Erträge laufen weiter (Genre-Erwartung, H-5); nur die
   Schauintensität ruht — schützt Hyperfokus-Gefahr, ohne Idle-Vertrag zu brechen.
6. **Kein Prestige trotz Genre-Sog:** Verlustframes sind NK; Evolution erweitert nur (Totalerhalt).
7. **Solo-Loneliness bewusst vertagt:** Ko-Präsenz-Haken im Modell sichert Anschlussfähigkeit, vermeidet
   aber Früh-Overreach in Iteration 1 (Scope-Disziplin).

## 15. Risiken & Guardrails

| Risiko | Guardrail |
| --- | --- |
| Scope-Creep (Monster-Spec) | Dateibaum + LOC-Ziel + Ticketliste sind geschlossen; Extras = nächster Zyklus |
| Visueller Lärm | Sinn-Matrix + QA-Screenshots + Session-Dämpfer |
| Emotionale Flachheit („nur Sterne anstarren") | Kaushale Kopplung überall, Kombo-Leiter, Overdrive-Körperlichkeit, 30-s-Upgrade-Rhythmus |
| Timing-Drift bei Tab-Throttling | dt-Klemme + Akkumulator; Visibility-Pause; Offline-Pfad übernimmt lange Lücken |
| Thesis-Kontamination | Blattmodul-Importdisziplin + AC-T2 als Regressionstor |

## 16. Ausblick (Kandidaten für Iteration 2 — noch unbeschlossen)

1. **Ko-Präsenz-Beacon** (Body Doubling, Kat. C): `reserved.otherGuardiansOnline` beleben — anonyme
   Anwesenheitsanzeige ohne Mengenvergleich (Advocate-Review Pflicht).
2. **Höhenringe** (geerbte vertikale Offenbarung aus TIFFGRUND-Rettungskern): Ausbau über der Kuppe als
   reine Erweiterung, ohne Tap-Grind.
3. **Momente-Galerie:** anhäufige Erinnerungsansicht der gezündeten Sterne samt Aufgabenworten.
4. **Narrative Nebelstimme** (A-Dark-Room-artig, sparsam) — Priorisierung durch Director.
5. **Lokale Telemetrie für BA-Daten** (Aufgabe→Retention-Korrelation): datenschutzrechtliche Klärung VOR Bau (Art.-9-Sensibilität beachten).

---

## Protokollierung (Schritt 5 — Slots, aktuell offen)

- **Abnahme `@qa-tester`:** _(offen)_ — Technik, Thesis-Regression, Emojiscan, Tri-Modal-Screenshots.
- **Urteil `@game-director` / `@adhs-advocate`:** _(offen)_ — „Passt" vs. „Nachbessern".
- **Empfehlung nächste Iteration:** _(offen)_ — wird nach Abnahme hier eingetragen.

---

# Protokoll-Appendix — Studio-Iteration 1 Abnahme & Polish (2026-12-15, selbe Session)

## A. QA-Bericht `@qa-tester` (technisch, ungeschönt)

**Betriebsvorkommnis „`.env.local`-Unfall" (wichtig für alle künftigen Gates):**
`.env.local` pinnt `VITE_APP_MODE=full`. Jeder nackte `npm run build` bäckte dadurch heimlich
FULL — die Thesis-E2E-Suiten liefen deshalb seit dem Full-Pivot nie mehr wahr (Unit-Grün täuschte).
Konsequenz, verbindlich ab sofort: **Gates pinnen den Modus explizit**
(`$env:VITE_APP_MODE='thesis'|'full'; npm run build`). Kein Gate vertraut auf Defaults.

**Aufräumentscheidung:** `sprint9.spec.ts` (9 Tests, `game-hud-bar`/Decks/Relikte) gehörte zum
ehemaligen Full-Shell und fiel mit dessen Demontage zwangsweise weg; es hing nur an dem Unfall.
Es ist im Thesis-Gate jetzt offiziell stillgelegt (`testIgnore`), Datei bleibt als Historie liegen.
Canonisches Thesis-Gate = die 15 Tests der Sprints 1–3 (deckungsgleich mit dem 15/15-Auftrag).

**Finale Check-Tabelle (alle nach Polish erneut gelaufen):**

| Check | Ergebnis |
| --- | --- |
| `npx tsc --noEmit` | grün |
| `npm run test` | 163/163 (132 Regression + 31 gamejam) |
| `npm run build` (beide Modi gepinnt) | grün; separater Lazy-Chunk `gamejam-*.js` |
| `npx playwright test` (Thesis-Dist) | **15/15 in 13,3 s** |
| `playwright.full.config.ts` (Full-Dist, Port 4174) | 1/1 in 24,5 s — inkl. Drohnenkauf & Overdrive-Abschluss |
| `node scripts/emoji-scan.cjs` | 0 Treffer |

**Screenshots (final, nach Polish):** `tests/e2e/screenshots/iter1-start.png` (197 KB) und
`iter1-active.png` (218 KB). Pixel-Telemetrie: mittlere Luminanz 17,7→18,2 (Start) bzw.
18,0→18,6 (Aktiv) — der Mond/Corona-Polish ist messbar, die Szene bleibt dunkel-dominiert
(gewollt: Deep Obsidian). Hinweis: Bilddirektprüfung war in dieser Session technisch nicht
möglich (Model ohne Vision); Bewertung stützt sich auf DOM-Snapshots, Ökonomie-Telemetrie,
Pixel-Statistik und deterministische Szenen-Mathematik.

**Playtest-Ablauf (automatisiert, reproduzierbar):** Boot → 3 Kern-Taps → Aufgabe 1 → Abschluss
(Zeremonie via aria-live bestätigt) → Brutstätte kaufbar → Drohnenkauf → Aufgabe 2 → Abschluss
im Overdrive-Fenster → Shot. Gesamtdauer ~25 s — das AC-E1-Pacing (erste Drohne «90 s) ist
real knapp unter einer Minute mit gemischtem Tap/Motten-Ertrag.

## B. Ungeschöntes Urteil `@game-director`

**Passt — mit scharfen Ecken.** Was trägt: Die Kopplung ist endlich echt — Funken kommen NUR
aus echtem Abhaken, die Zeremonie ist unter einer Sekunde, und der Drohnenkauf wenige Minuten
hinein fühlt sich nach Eigentum an, nicht nach UI. Der Berg arbeitet sichtbar; das ist der
Genresoul, den Cookie Clicker & Rusty's leben.

Wo es noch trocken ist (ehrlich):
1. **Der erste Blick ist arm.** Vor dem ersten Tap: schwarze Kuppel, ein schwacher Kern. Der
   „Wow" fehlt — Bilder-Sog beginnt erst nach Interaktion. *(Polish P2 adressiert: Mond +
   Horizontsaum.)*
2. **Shop-Toter Winkel.** Bis Beat 6 war die Welt eine Deko ohne Kaufgrundlage — klassische
   Leak im frühen Sog. *(P1: Silhouetten-Knoten ab Beat 3, mit ehrlicher Sperrbotschaft.)*
3. **Micro-Scope der Drohnen.** Winzige Rauten; ihre Bahnen waren zu geradelinig — „Automati-
   sierung als Held" braucht mehr Koerper. *(Session-Polish: Bezier-Bögen, Schlingern, Radiance.)*
4. **Overdrive ohne Flotte unsichtbar.** *(P3: Glut-Strom + Corona-Ringe am Kern.)*
5. **Komboleiter unhörbar in `calm`** — akzeptierter Trade-off, aber Iteration 2 sollte der
   Ruhe-Stufe ein visuelles Pendant geben (statische Stufen-Anzeige am Kern).

## C. Ungeschöntes Urteil `@adhs-advocate`

**Genehmigt — die Auflagen der Debatte sind eingelöst, zwei neue Beobachtungen:**

1. **Kopplung bewiesen, nicht behauptet:** E2E belegt Abschluss→Stern→Funken→Overdrive in
   Sekunden; Funken-Audit (25 Abschlüsse = exakt 35 Funken) ist unitfest. Delay-Aversion ist
   architektonisch besiegt: Der größte Hebel (Ignition) hängt ausschließlich an echten Taten.
2. **Onboarding-Race als Lehrstück:** Der automatisierte Playtest strandete im Beat-Fluss
   (Promotions erforderten exakte Reihenfolge). Für ADHS-Nutzer ist das kein Randfall —
   eagere Reihenfolgen sind der Normalfall. Fix: Promotions sind jetzt ordnungsrobust
   (jede frühe Interaktion promoviert), Beats verkürzt auf 0,7 s. **Merksatz für Iteration 2:
   Kein Dramaturgie-Zustand darf von Timings abhängen, die der Nutzer nicht kontrolliert.**
3. **Verbleibende Risiken:** (a) Der Composer öffnet sich bei Beat 3 von selbst — Autonomie-
   tonisch grenzwertig, derzeit noch einladend genug; beobachten. (b) Meditations-Schleier
   nach 5 min ist Wohlwollen, kein Druck — gut so; nie verschärfen. (c) Die 60/min-Anzeige
   im HUD ist eine Approximation des tatsächlichen Lieferstroms — der Formel-Tooltipp erklärt
   es; akzeptabel, bleibt beobachtet.

## D. Polish-Changelog (diese Session, unmittelbar nach Kritik umgesetzt)

| # | Maßnahme | Wirkung |
| --- | --- | --- |
| P1 | Upgrade-Silhouetten ab Beat 3 (gesperrt, ehrliche Botschaft), kaufbar ab Beat 6 | Kein toter Winkel; Lock-Vorschau mit Koerper |
| P2 | Großer stiller Mond + warmer Horizontsaum | Erster Blick hat Anker; statisch in `calm` |
| P3 | Overdrive-Glut-Strom aus dem Kern + Doppel-Corona | Durchbruch ohne Flotte koerperlich lesbar |
| — | Bezier-Flugbahnen + Schlingern + Radiance + ladungssynchrone Plops | Drohnen wirken belebt, Ton folgt Fracht |
| — | Tap-Schockwelle, Overshoot-Squash, Geburts-Schimmer junger Sterne | Juicy ohne Reiz-Verstoß (Matrix bleibt Gate) |
| — | Beat-Promotions ordnungsrobust, Beats 0,7 s | Onboarding kann nicht mehr stranden |

## E. Empfehlung für Iteration 2 (priorisiert, debattenreif)

1. **Ko-Präsenz-Beacon** beleben (Body Doubling, Kat. C) — das reservierte Feld wartet; anonym,
   mengenfrei. Advocate-Review vor Bau.
2. **Momente-Galerie** (anhäufend, nie löschbar): Sterne mit ihren Aufgabenworten — Kompetenz-
 denkmal mit Textseele; billig, emotionally hochwirksam.
3. **`calm`-taugliche Kombo-/Overdrive-Anzeige** (statisch): Violettfarbene Stufenmarker am
   Sockel — Ruhe-Spieler bekommen ihr Crescendo ohne Bewegung.
4. **Höhenringe** (Turmsilhouette einlösen) — erst wenn 1–3 sitzen; vertikale Offenbarung ist
   der größte Dramaturgie-Hebel, verdient volle Ticket-Breite.
5. **Telemetrie-Klärung (BA-Daten)** vor jeglichem Bau: Datenschutzdesign zuerst.

**Protokollschluss Iteration 1:** Technik-Gate komplett grün, Thesis 15/15 bewiesen, Spielgefühl
durch zwei Polish-Wellen spürbar gehoben. Nächster Zyklus startet bei Schritt 1 (Forschungs-
update) mit der Prioritätenliste E.

---

# Iteration 2 — SOUL-HARVEST & HUMAN-FIRST REBOOT (Bauauftrag)

- **Autor:** `@spec-architect` (vertreten durch den General-Agent — Architekt-Ausfall, vermerkt in `studio/HANDOFF.md`)
- **Datum:** 2026-12-15 · **Branch:** `exp/agent-gamejam`
- **Quellen:** `studio/DEBATE.md` (Iteration-2-Entwurf `@game-director` + Gutachten `@adhs-advocate`),
  `specs/nref-constitution.md`, `DESIGN_SYSTEM.md`, `AGENTS.md`, bestehende Architektur `src/gamejam/`
- **STATUS: FREIGEGEBEN FÜR UMSETZUNG** (Schritt 4: `@engine-dev` → `@ui-artist`)
- **Codename:** AUSSENPOSTEN — Altbau-Ernte aus `SpaceDebris`, `BadBrainDay`, `BountyPanel`, `structures`, `VentureQIDLE`
- **Umsetzungsreihenfolge:** A1 → A10 (Migration A10 zuletzt, aber vor Feature-Freeze); B und C danach bzw. parallel, sobald die A-Verträge stehen.

## 1. Ziel & Wirk-Mapping

Baue auf dem bewährten α-Motor eine zweite, wärmere Welt: Die Station selbst wird das Savegame —
ein kleiner Orbital-Aussenposten mit Crew, in dem jeder echte Gedanke als Schrottbrocken im Orbit
treibt, jeder echte Abschluss ihn per Traktorstrahl in Bauteile zerlegt und jedes Hauptziel als
sichtbare Baustelle wächst, deren fertiges Modul physisch andockt. Alle 8 Advocate-Auflagen sind
eingelöst; Ethik, Sprache und Reizkontrolle gelten unverändert.

| ADHS-Mechanismus | Spielmechanik (Iter. 2) | Aufgaben-Kopplung |
| --- | --- | --- |
| Gedankenstau / Arbeitsgedächtnis-Overflow | Schrottorbit als sichtbares Gewissen; Vergessen-Glow lädt ein, nie Vorwurf | Composer-Gedanke schleudert Brocken in den Orbit |
| Initiierungslähmung bei Micro-Taten | Blitz-Aufträge ≤ 2 min, Tap → sofortiger Loop-1-Juice | Abhaken = Port-Callback „echte Tat erledigt" |
| Verzögerte Großziele wirkungslos | Hauptziel-Baustelle: jede echte Aufgabe setzt ein sichtbares Bauteil | Fortschritt NUR aus selbst benannten Zwischenschritten |
| Entfernte Belohnung / Delay-Aversion | Traktor → Splitter → Strom → Puls → Zahl in < 1 s, feste Choreographie | Auslöser ausschließlich echte Completion-Callbacks |
| Autonomieverlust killt Drive | Eigene Real-Life-Belohnungen in der Schmiede; „Leichter Tag" ohne Etikett | Gutscheine aus echten Aufwandsgrößen definiert |
| Hypermus-Kaperung / Passiv-Überfluss | Bauteile-Hierarchie: Idle + Expedition ≤ 25 % eines Fokus-Abschlusses/h; Session-Dämpfer + Rückkehr-Wink | Echte Aufgaben bleiben einzige exponentielle Kraft |
| Reizüberflutung | Hartes `SensoryContext`-Gate auf jedem neuen Layer/Panel/Effekt | Logik identisch, nur Darstellung gedrosselt |

**Scope-Zäune (was Iteration 2 ausdrücklich NICHT enthält):** kein Body-Doubling-Release (nur der
reservierte anonyme Zähler), keine Mehrspieler-Synchronisation, keine Telemetrie/Exporte, keine
neuen Währungen jenseits von Bauteilen, keine narrative Stimme. Der Berg-α-Kosmos bleibt als
migrationfähige Historie im Savegame erhalten — er wird nicht entfernt, nur überlagert.

## 2. Die acht Advocate-Auflagen (verbindlich, abgearbeitet in Paket A)

- [ ] (1) Einsammeln-Kopplung: EINE degressive Kurve mit positivem Boden für ALLE manuellen Abschlüsse (Paket A)
- [ ] (2) Session-Dämpfer + stiller Rückkehr-Wink aus α-Beschluss 6 übernehmen (Paket A)
- [ ] (3) Bauteile-Hierarchie: Idle-Tropfeln + Expeditions-Ausbeute ≤ 25 % eines Fokus-Abschlusses pro Stunde (Paket A, Anzeige C)
- [ ] (4) Leichter-Tag-Semantik: halbiert NUR offene Kosten/Dauern; Abschaltung stellt Originale still wieder her (Paket A, Schalter C)
- [ ] (5) Schrott-Feld-Dichte: sichtbare Brockenzahl gedeckelt; Glow wächst nie mit Menge (Paket A, Rendering B)
- [ ] (6) Hauptziel-Mapping: Baustelle verbaut ausschließlich selbst benannte, jederzeit umordenbare Zwischenschritte (Paket A, Editor C)
- [ ] (7) Schmiede-Preisanker: Tier-Kosten an echte Aufwandsgrößen gekoppelt, vor dem Schmieden sichtbar, 3 Standardtexte (Paket A, Panel C)
- [ ] (8) Expeditions-Ruhe: kein Push/Popup außerhalb der Szene; Chance dauerhaft sichtbar während Flug UND in der Vitrine (Paket A, Flugpfad B, Anzeige C)

## 3. PAKET A — Engine & Savegame (`@engine-dev`)

Alle Schwellenwerte landen ausschließlich in `config/jamParameters.ts`; jedes System erhält
sein `// @req REQ-GJ-nn`. Req-Band 20–29 ist neu reserviert — falls belegt, fortlaufend ab dem
höchsten vorhandenen Wert vergeben, nie dublettieren. Testdateien unter `__tests__/`.

- **A1 · Schrott-Inventar aus echten Tasks (inkl. Dichte-Deckel):** Composer-Gedanke → Orbit-Brocken; vergessene glimmen wärmer; Kappe für sichtbare Brocken, Überlauf ruht als stille Silhouetten-Zone.
  Dateien: `engine/systems/debrisField.ts` (neu), `JamEngine.ts`, `useJamSnapshot.ts` · Parameter: `debris.maxVisibleChunks`, `debris.nearGlowAfterMin`, `debris.silentZoneShare` · Req: `REQ-GJ-20` · Tests: „thought spawns orbit chunk", „overflow stays counted but silent", „glow independent of pile size"
- **A2 · Blitz-Aufträge ≤ 2 min:** Mikro-Taten, beliebig wiederholbar; Ertrag 5 → 3 → 1 → bleibt 1 (positiver Boden, nie Null), Kurve offen angezeigt.
  Dateien: `engine/systems/blitzOrders.ts` (neu), Wiederverwendung `tapCurve.ts`, `econLedger.ts` · Parameter: `blitz.windowSecMax = 120`, `blitz.yieldCurve = [5, 3, 1]`, `blitz.floorYield = 1` · Req: `REQ-GJ-21` · Tests: „curve floors at 1, never zero", „shares ONE degression bucket with manual completions (Auflage 1)"
- **A3 · Hauptziel-Baustelle:** EIN selbst benanntes Großziel; Fortschritt ausschließlich über selbst benannte, umordenbare Zwischenschritte; investierte Teile bleiben bei Umplanung erhalten; 100 % → Andock-Zeremonie + Crew-Ankunft + 1 Gratis-Gutschein.
  Dateien: `engine/systems/mainQuest.ts` (neu), `simTypes.ts` · Parameter: `mainQuest.stepSlotsMax`, `mainQuest.preserveInvestedOnRemap = true` · Req: `REQ-GJ-22` · Tests: „progress accrues only from named steps", „remap preserves invested parts", „completion fires dock ceremony exactly once"
- **A4 · Stationsmodule + Kosten:** 4 Module (Andockring, Wohnmodul, Gewächshaus-Kuppel, Vitrine) mit Kauf → sichtbarer Bauphase → permanenter Andock; kein Abriss, kein Reset.
  Dateien: `engine/systems/stationModules.ts` (neu), `pricing.ts` (erweitern) · Parameter: `modules.catalog`, `modules.buildPhaseTicks` · Req: `REQ-GJ-23` · Tests: „purchase starts build phase before docking", „docked modules are permanent"
- **A5 · Crew/Drohnen sichtbar arbeitend:** Drohnen sammeln/frachten, Crew schlendert/werkelt — reine Atmosphäre ohne Bedürfnisdruck; `droneBrain.ts` bedient beide.
  Dateien: `engine/systems/droneBrain.ts` (reskin), `engine/systems/crewLife.ts` (neu) · Parameter: `crew.rosterSize`, `crew.wanderCadenceSec` · Req: `REQ-GJ-24` · Tests: „crew follows drone path logic", „crew emits no demand state ever"
- **A6 · Expeditionen mit dauerhaft sichtbarer Chance:** Erfolgswahrscheinlichkeit steht VOR Start, bleibt während des ganzen Flugs UND in der Vitrine eingeblendet; null Popups/Push außerhalb der Szene; Belohnung wartet ewig.
  Dateien: `engine/systems/expedition.ts` (neu) · Parameter: `expedition.durationRangeMin`, `expedition.relicChanceBase`, `expedition.rewardHoldForever = true` · Req: `REQ-GJ-25` · Tests: „chance immutable during flight and in gallery", „no notification events emitted", „reward waits indefinitely"
- **A7 · Coupon-Schmiede-Datenmodell:** Nutzerwünsche in 3 Größen (schlicht/glänzend/golden), Kosten an echte Aufwandsgröße gekoppelt (wenige Blitze / ein Fokus / Hauptziel-Beitrag), 3 Standardtextvorschläge; Gutscheine verfallen nie.
  Dateien: `engine/systems/forgeCoupons.ts` (neu) · Parameter: `forge.tierCostAnchors`, `forge.standardTemplates = 3` · Req: `REQ-GJ-26` · Tests: „tier costs track effort anchors (Auflage 7)", „vouchers carry no expiry"
- **A8 · „Leichter Tag":** Ein Tap halbiert sofort NUR offene Kosten/Dauern (Modulkosten, Expeditionsdauer, Fokus-Ziele); Zeremonien, Crew-Ankunft, Hauptziel-Fortschritt ungeschmälert; Zustand persistiert ohne Rückfrage, Abschaltung stellt Originale still wieder her.
  Dateien: `engine/systems/lightDay.ts` (neu), Persistenz via `saveAdapter.ts` · Parameter: `lightDay.halfFactor = 0.5`, `lightDay.scopeWhitelist` · Req: `REQ-GJ-27` · Tests: „halves open costs only", „earned assets untouched", „disable restores original values silently"
- **A9 · Session-Dämpfer + stiller Rückkehr-Wink:** Passive Ausschüttungen dämpfen automatisch; nach längerem reinem Zuschauen fällt die Welt in einen stillen Zustand und winkt ruhig zurück zur Aufgabe oder Pause.
  Dateien: `engine/systems/sessionGuard.ts` (neu), Hook in `JamEngine.ts` · Parameter: `session.passiveDampingHalfLifeMin`, `session.watchThresholdMin`, `session.returnWaveDelaySec` · Req: `REQ-GJ-28` · Tests: „long watching quiets world and waves once", „damped trickle respects yield hierarchy (Auflage 3: `yieldHierarchy.idlePlusExpeditionMaxOfFocus = 0.25`)"
- **A10 · Savegame-Migration ohne Datenverlust:** Version bump; Funken + Photonen → Bauteile 1 : 1; gezuendete Sterne → „Gründungs-Sterne"-Plakette in der Vitrine; leichter-Tag-Flag ergänzt; älteste Saves laden weiter.
  Dateien: `persistence/saveAdapter.ts` (Migration), `simTypes.ts` · Parameter: `SAVE_VERSION_ITER2` · Req: `REQ-GJ-29` · Tests: „spark+photon merge lossless 1:1", „stars become founding plaque, nothing dropped", „legacy saves roundtrip unchanged"

## 4. PAKET B — Canvas-Welt & Juice (`@ui-artist`)

Layer-Tausch und neue Wirkungen in `engine/render/layers/`; jede Wirkung liegt hinter dem
`SensoryContext`-Gate; `ParticlePool.ts` bleibt die einzige Partikelquelle.

- **Weiterverwendete Primitive (bindend):** `SceneRenderer.ts` als Kompositionsroot, `ceremony.ts`
  für jede Sequenz-Choreographie, `TransportLayer` für alle Materialströme, `droneBrain.ts` für
  Drohnen- UND Crew-Pfade, `rng.ts` für deterministische Placement-Replays.

- **B1 · StationLayer** ersetzt `MountainLayer`/`DomeLayer`/`CoreLayer`: Hülle mit Fenstern (wärmen NUR durch echte Abschlüsse), sanft blinkende Antenne, rotierende Positionslichter.
- **B2 · DockModulesLayer:** 2–4 Andockringe; Module docken sichtbar an, Drohnen parken und starten mit sanftem Schub.
- **B3 · Schrottorbit-Layer:** langsam drehende Brocken (`starPlacement.ts` als Platzierer wiederverwendet), Vergessen-Glow-Wärme rampe, stille Silhouetten-Zone für den gedeckelten Überlauf (Auflage 5).
- **B4 · Traktorstrahl-Zerlege-Sequenz:** feste Choreographie Traktor → Splitter → Bauteile-Sturm (via `TransportLayer`-Streams) → Stationspuls → Floating-Zahl, Gesamtlänge < 1 s, `ceremony.ts`-Framework wiederverwendet.
- **B5 · Baustellen-Wachstumsrenderer:** Gerüst/Kranlicht wachsen mit jedem gesetzten Teil; Endzustand mündet in die Andock-Großzeremonie.
- **B6 · Expeditions-Bogenanimation:** sichtbarer Flugbogen zum Bildrand-Ziel, leuchtende Countdown-Spur, Rückkehr-Andockmanöver; Relikt-Glimmen in warmen Stufen (Schlicht/Schimmer/Gold — Gold-Schimmer nur `vivid`, dezent).
- **B7 · Vitrinen-Layer + Schmiede-Glut:** erleuchteter Schaukasten (unentdeckte Plätze als Umriss-Silhouetten); Werkstatt startet kalt/dunkel, erste Hauptziel-Definition entzündet Glut; Hammer-Stampf-Zeremonie (~2–3 s) mit Funkensprung.
- **B8 · SensoryContext-Matrix (bindend für jede Wirkung):** `calm` = statisch, keine Partikelbewegung, kein Ton, Werte erscheinen ruhig; `balanced` = sanfte Übergänge `duration: 0.25`, dezente Streams, leiser Cue (Hammer, Splitter, Drohnenschub, Stempel via `audio/JamAudio.ts`); `vivid` = voller Burst mit Staub/Nachglimmen, Button-Bounce, Gold-Schimmer.
- **Performance-Budget:** Pool-Caps pro Modus in `jamParameters.ts` (`particles.capByMode`); Ziel ≥ 55 FPS Mid-Tier Laptop bei 200 Brocken + 3 Drohnen + 2 Crew in `vivid`; keine allocations pro Frame; alte Layer werden build-seitig eliminiert.

## 5. PAKET C — Intuitive HUD-Panels & Sprach-Reboot (`@ui-artist`)

Sechs Panels als halbtransparente HUD-Flächen, die die Szene rahmen (Diorama-First) — keine
Panel-in-Panel-Kästen, keine Erklärumtiere, keine ungestylten Buttons, 0 Unicode-Emojis
(nur `lucide-react`-Icons), komplette Übernahme der DEBATE-Sprachtabelle.

- **C1 · Blitz-Aufträge-Panel:** Mikro-Tat-Chips ≤ 2 min mit Kurve-Vorschau („5 → 3 → 1 → bleibt 1"); baut auf `TaskChips.tsx`.
- **C2 · Hauptziel-Panel:** eigenes Zielwort, Zwischenschritte anlegen/umbenennen/umordnen/löschen, Fortschrittsanzeige = gesetzte Bauteile (niemals generische Aufgabenflut).
- **C3 · Ausbau-Panel:** Modulkatalog mit Preisen + offenen Formeln im Tooltip-Muster; Kauf startet sichtbare Bauphase; baut auf `UpgradeNodes.tsx`.
- **C4 · Expedition/Vitrine-Panel:** Startknopf mit permanent nebenstehender Chance-% ; Sammlung mit Glimmstufen; kein Abhol-Druck, keine Verfalssprache.
- **C5 · Schmiede-Zeremonie-Panel:** eigene Belohnungen in 3 Größen definieren, 3 Standardtextvorschläge, Kostenanker vor dem Schmieden sichtbar; gestempelter Gutschein segelt ins Taschen-Icon.
- **C6 · Leichter-Tag-Schalter:** ein Toggle, weiches Bernsteinlicht als Szene-Rückmeldung, persistiert still, Abschaltung kommentarlos; integriert „Nur dieses eine Ding"-Mini-Zeile.
- **C7 · Sprach-Sweep (global, prüfbar):** Funken/Photonen → Bauteile; Stern zünden/gezündet → Einsammeln/Andocken; Ignitionsstufe → Modul bauen; Overdrive-Kick → Schub; Onboarding-Beat → Ankommen; Kern-Laune → Stimmung; Herzkern → Deine Station; SenseBadge → Ruhe-Level (Ruhig/Normal/Lebhaft); Titel → AUSSENPOSTEN. Interne Codenamen (`econLedger`, `cargo`, `BadBrainDay`) tauchen nie im UI auf.

## 6. Abnahme (prüfbare Kriterien) & Gesamt-DoD

**Paket A:** (1) Unit-Suiten A1–A10 grün, insbesondere Boden-≥-1-, Kopplungs- und Migrations-Tests. (2) `debris.count ≤ debris.maxVisibleChunks` invariant auch nach 500 dumps. (3) Nach Migration alter α-Saves: Summe(Bauteile) == Summe(Funken)+Summe(Photonen) und alle Sterne als Plakette auffindbar. (4) Leichter Tag ändert ausschließlich Whitelist-Größen (Diff-Assert gegen Snapshot). (5) Kein Event-Typ „popup/notification" existiert im Expeditions-Codepfad.

**Paket B:** (1) Alle sieben Layer/Effekte hinter `SensoryContext`-Gate; `calm`-Screenshot zeigt null Bewegung. (2) Zerlege-Sequenz < 1 s Wanduhr in `vivid` (Timer-Assertion im Test). (3) Ausschließlich `ParticlePool` als Quelle (kein zweites Pool-Objekt im Bundle). (4) Frame-Budget-Profilauszug im PR-Kommentar belegt ≥ 55 FPS Budget-Szenario. (5) Build-Analyse: `MountainLayer`/`DomeLayer`/`CoreLayer` nicht mehr erreichbar.

**Paket C:** (1) `node scripts/emoji-scan.cjs` Exit 0; kein ungestylter `<button>` (Lint/Review-Liste). (2) Jede Wahrscheinlichkeit/Formel in ≤ 1 Hover erreichbar (Audit-Checkliste im PR). (3) Grep-Audit: verbotene α-Begriffe tauchen in UI-Strings nicht mehr auf. (4) Leichter-Tag-Toggle halbiert angezeigte offene Kosten sofort, verdiente Assets unverändert (Skript-Durchlauf). (5) Panels bei 320 px Viewport ohne Verdeckung der Szene lesbar (Playwright-Shot).

**Gesamt-DoD (alles grün vor Abnahme):**

```
npx tsc --noEmit
npm run test              # alle Suiten inkl. neuer A-Suiten
npm run build             # thesis + full fehlerfrei
node scripts/emoji-scan.cjs
npx playwright test       # 15/15 thesis-Suite, thesis byteidentisch unberührt
Screenshots: iter2-start.png / iter2-active.png / iter2-forge.png — je in calm/balanced/vivid begutachtet
```

## 7. Hartregel-Block (unverhandelbar)

- `thesis`-Build bleibt byteidentisch unberührt (Mode-Gate + Lazy Chunk; Playwright-Suite beweist es).
- Alles Neue lebt isoliert in `src/gamejam/`; außerhalb davon wird nichts angerührt.
- ALLE Schwellenwerte — jede einzelne oben genannte Zahl — ausschließlich in `config/jamParameters.ts`.
- Jedes neue/geänderte System trägt seine `// @req REQ-GJ-nn`-Annotation.
- NREF-Verbote: keine Bestrafung, kein Verfall (Schrott/Pflanzen/Gutscheine/Expeditionsbeuten rosten nie), keine Streaks, kein Leaderboard, kein Prestige-Reset, keine intransparenten Quoten; degressive Erträge stets mit positivem Boden; Fristen rein violett-informativ; keine kommerziellen Drittanbieter in der Belohnungsschleife.
- Body-Doubling bleibt reservierter, anonymer Zähler — Freigabe erst nach Advocate-Review.
- Diese Sektion ist append-only; Nachträume erfolgen als neue Unterabschnitte, nie retrospektiv.
