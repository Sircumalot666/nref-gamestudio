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

---

## Iteration 3 — SEELE AN BOORD (Bauauftrag)

- **Autor:** `@spec-architect` (Zyklusschritt 3, Bauauftrag)
- **Datum:** 2026-12-15 · **Branch:** `exp/agent-gamejam`
- **Quellen:** `studio/RESCUE_REPORT.md` (Live-Playtest `@projekt-retter` + Gutachten `@adhs-advocate`: „FREIGEBEN MIT AUFLAGEN"), `studio/DEBATE.md` Runde-3-Konsens (Ziffern 1–7 — Tabu), `specs/nref-constitution.md`, `DESIGN_SYSTEM.md`, `AGENTS.md`
- **STATUS: FREIGEBEN FÜR UMSETZUNG** (Schritt 4: `@engine-dev` → `@ui-artist`)
- **Codename:** SEELE AN BOORD — Warmth 4,8/10 → sichtbarer Lohn, sichtbare Crew, Funde mit Namen, Ankunft als Moment
- **Umsetzungsreihenfolge:** W1 → W2/W3 parallel, sobald die W1-Datenverträge stehen.

**Ziel (2 Sätze):** Der wichtigste Moment des Spiels — das Abhaken einer echten Aufgabe — zahlt seinen kompletten Lohn ab sofort sichtbar in unter einer Sekunde aus, optisch auf Augenhöhe mit jedem Blitz-Klick, und die Station zeigt von der ersten Sekunde an, wer in ihr werkelt. Ankünfte werden mit einem Satz und einem Lichtimpuls gefeiert, und Expeditions-Funde kommen als benannte Relikte mit Herkunftszeile und Glüh-Wesen an Bord — Rang-Labels verschwinden aus dem UI, ohne dass sich eine einzige Wirtschaftszahl ändert.

### 1. Ziel & Wirk-Mapping

| ADHS-Mechanismus (Evidenz) | Spielmechanik (Iter. 3) | Aufgaben-Kopplung |
| --- | --- | --- |
| Delay-Aversion / verkürzter Verstärker-Gradient (Sonuga-Barke; Sagvolden, Kat. A) | Gesamtlohn-Ping: `totalEarned` (Basis + Meilenstein-Bonus getrennt ausgewiesen) am abgehakten Chip < 1 s sichtbar; Meilenstein-Rhythmus +3 je 5. Abschluss | Auslöser ist ausschließlich das Abhaken der echten Aufgabe; Blitz zahlt aus derselben Degressionsquelle und kann echte Arbeit optisch nie dauerhaft überholen |
| SDT-Verbundenheit ohne Leistungsdruck (Deci/Ryan, Kat. A) | Crew-Positions-API mit stabilen Arbeitsplatz-Ankern + dauerhafte Namensschilder (Marlene/Okafor/Silvana) | Rein atmosphärisch: Anker sind gedockte Module (Welt aus eigener Arbeit), nie Aufgaben-Zähler; strukturell null Bedürfnis-/Straffelder |
| Neugier-Sog / Informationslücke (Kat. B; Dredge-/Spirit-City-Muster) | Relikt-Identität `id/name/herkunftsZeile/glühTier`, seedgeneriert bei Fangzeit, eingefroren; Vitrine zeigt Identität statt Rang | Expedition bleibt Zusatz-Impuls: Chance 35 % und Cap ≤ 25 %/h unangetastet; null Sammelzwang, null Verlustmöglichkeit |
| SDT-Kompetenz + Zeremonien-Hardcap (Konsens Ziffer 5) | Andock-Feier: semantischer Satzbaukasten (Name + Gut + Ort), genau ein Satz + 1-s-Lichtimpuls am `moduleDocked` | Modulkauf aus echten Bauteilen → die Welt antwortet einmal; calm statisch, 0 Wirtschaftsänderung |

**Scope-Zäune (nicht enthalten):** Der M4-Rest der Rettungsliste (Chance-Satzstellung, Schmiede-„· 0 Bauteile"-Badge, HUD-Tooltip-Kürzung) ist bewusst auf später verschoben; keine Notices im Expeditions-Pfad (Iter-2-Auflage 8 bleibt); keine Neu-Kalibrierung von Erträgen; keine neuen Panels/Währungen; Ereignis-Oberfläche wächst nur um `arrival`.

### 2. Die fünf Advocate-Auflagen (verbindlich, mit Paket-Zuordnung)

- [ ] (1) Der +N-Ping zeigt den echten Gesamtlohn inkl. Meilenstein-Bonus (+2), Basis und Bonus getrennt ausgewiesen; die Optik „Blitz 5 vs. Fokus 1" wird über kontextualisierte Anzeige entschärft — echte Arbeit wirkt nie wie ein Bruchteil eines Blitz-Sprints (W1 Datenvertrag + W3 Anzeige; Schwellen stehen bereits in `jamParameters.ts`)
- [ ] (2) Die 5-Punkte-Skala zeigt den Boden sichtbar über Null („bleibt 1" bleibt lesbar) und rahmt Degression als Schutz statt Defizit (W3)
- [ ] (3) Namensschilder in calm: rein statisch, reduzierter Kontrast, höchstens eines je Crew-Mitglied — kein Schilder-Wald, keine Reizflut (W1 Anker-API + W2 Rendering)
- [ ] (4) Vitrine ohne Defizit-Zähler: kein „X von Y", keine exklusiven oder zeitlimitierten Funde — Neugier ohne Sammelzwang, ohne Verlustmöglichkeit (W1 Modell + W3 Text)
- [ ] (5) Fund-Namen bleiben sofort begreiflich: Alltagsobjekt + klarer Herkunftsort; Kunstbegriffe nur, wenn selbsterklärend (W1 Pools + W3 Anzeige)

### 3. PAKET W1 — Engine & Datenverträge (`@engine-dev`)

Alle Schwellenwerte/Arrays ausschließlich in `config/jamParameters.ts`; jede Änderung trägt ihre `// @req REQ-GJ-nn` (Band 30–33; 20–29 ist belegt, 30–33 frei). Tests in `src/gamejam/__tests__/`.

- **W1a · Gesamtlohn-Payload (REQ-GJ-30):** `CompleteReceipt` (`engine/JamEngine.ts:186`) wird zu `{ ok, totalEarned, baseEarned, milestoneBonus, reason? }` erweitert (`sparksEarned` fällt weg, Aufrufer werden mitmigriert). `buildTaskCeremony` (`engine/ceremony.ts`) erhält `totalEarned`/`milestoneBonus` statt `sparksEarned`; Float-Text und sr-only-Notice zeigen den GESAMTwert (+3 am Meilenstein statt +1). Die Berechnung in `completeTask` (Basis + `tasksDoneCount % SPARK_MILESTONE_EVERY`) bleibt unverändert.
  · Parameter: `SPARKS_PER_TASK=1`, `SPARK_MILESTONE_EVERY=5`, `SPARK_MILESTONE_BONUS=2` — UNANGETASTET (Entscheidungs-Log 1)
  · Dateien: `engine/JamEngine.ts`, `engine/ceremony.ts`
  · Tests (JamEngine.test.ts, ceremony.test.ts): „totalEarned separates base and milestone bonus", „milestone fires exactly every 5th completion", „ceremony float shows total, not base"
- **W1b · Crew-Positions-API (REQ-GJ-31):** `CrewMember` (`engine/simTypes.ts`) erhält `workAnchorId: ModuleId | 'core'` — einmalig bei Aufnahme zugewiesen, für immer stabil, deterministisch über die NEUE Reihenfolge `crew.workAnchorOrder`; Fallback `'core'`, solange das Zielmodul nicht gedockt ist. Das Snapshot-Feld `crew` (`engine/JamEngine.ts`, `state/useJamSnapshot.ts`) führt `name`, `phase` und `workAnchorId` mit — „wer arbeitet woran" ist damit rein lesbar beantwortet. Kein Feld für Bedürfnisse/Moral/Forderung wird eingeführt (crewLife-Doktrin unangetastet).
  · Parameter NEU: `crew.workAnchorOrder: ModuleId[]` (Anker-Positionen werden aus vorhandener `station`-Geometrie abgeleitet — keine neuen Magic Numbers)
  · Dateien: `engine/simTypes.ts`, `engine/systems/crewLife.ts`, `engine/JamEngine.ts`, `state/useJamSnapshot.ts`
  · Tests (crewLife.test.ts): „work anchor assigned once, stable for life", „anchor falls back to core until module docked", „workAnchor adds no demand state (structural)"
- **W1c · Relikt-Identität (REQ-GJ-32):** `RelicIdentity { id: string; name: string; herkunftsZeile: string; gluehTier: string }` in `engine/simTypes.ts`. Gewürfelt GENAU EINMAL bei Flugstart zusammen mit outcome/rang über den seedbaren RNG (`nextSeeded`), reitet auf `ExpeditionFlight.relic`, landet bei Rückkehr im (dann eingefrorenen) `GalleryEntry.relic`; `null` bei Leerlauf. Alte Galerie-Einträge ohne Identität werden beim Laden deterministisch nachgefüllt (Seed = `entry.id`) — Wert/Rang/Chance/claimed unberührt. `relicChanceBase`, `relicValues` und `yieldHierarchy.idlePlusExpeditionMaxOfFocus` UNVERÄNDERT (Konsens Ziffer 2).
  · Parameter NEU: `expedition.relicNamePool`, `expedition.relicOriginPool`, `expedition.gluehTierPool` (je ≥ 8 kuratierte Einträge; verbindliche RESCUE-Beispiele: „Verbogene Teetasse" + „der Meridian-7"; Glüh-Wesen einwortig begreiflich, z. B. „Lichtwurm")
  · Dateien: `engine/simTypes.ts`, `engine/systems/expedition.ts`, `persistence/saveAdapter.ts`, `config/jamParameters.ts`
  · Tests (expedition.test.ts, saveMigration.test.ts): „identity rolled exactly once per seed", „identity immutable after gallery freeze", „legacy entries backfilled deterministically, value untouched"
- **W1d · Ankunfts-Satzbaukasten (REQ-GJ-33):** Neues Pure-Modul `engine/systems/arrivalNotices.ts`: `buildArrivalSentence({ crewName, objectLabel, placeLabel })` mit den drei Slots Name/Fund(Gut)/Ort; 2–3 kurze Templates (≤ 1 Zeile, Welt-Sprache, null Pflichtenheft-Prosa), deterministische Auswahl über `hashInt(recordId)`. Verdrahtet ausschließlich am `moduleDocked`-Ereignis: Der JamEngine-Tick-Pfad reichert das Event um `greeting` an, `setNotice` zeigt den Satz, der Snapshot erhält `arrival: { recordId, moduleId, greeting, atMs } | null` (TTL analog `NOTICE_TTL_MS`). Begrüßendes Crew-Mitglied = dasjenige mit `workAnchorId === moduleId` (sonst deterministischer Hash-Fallback). Der Expeditions-Pfad bleibt zellenstill — die Iter-2-Tests „no notification events emitted" müssen unverändert grün bleiben.
  · Parameter NEU: `arrival.impulseMs = 1000` (1-s-Hardcap, Konsens Ziffer 5)
  · Dateien: `engine/systems/arrivalNotices.ts` (neu), `engine/JamEngine.ts`, `engine/simTypes.ts`, `config/jamParameters.ts`
  · Tests (arrivalNotices.test.ts neu, JamEngine.test.ts): „sentence deterministic for same recordId", „moduleDocked emits exactly one greeting", „expedition path still emits zero notices"

**W1-Abnahme (prüfbar):**
1. `npx tsc --noEmit` grün; alle neuen UND bestehenden Vitest-Suiten grün (insbesondere Expeditions-Ruhe- und Meilenstein-Asserts).
2. Meilenstein-Receipt am 5./10./… Abschluss exakt `{ baseEarned: 1, milestoneBonus: 2, totalEarned: 3 }`, dazwischen `{ 1, 0, 1 }`.
3. Gleicher Seed → gleiche Relikt-Identität; nach Galerie-Freeze unveränderlich; Legacy-Nachfüllung ändert `rewardParts`/`chanceAtLaunch`/`claimed` nicht (Diff-Assert).
4. Genau ein `greeting` je `moduleDocked`; null neue Notices im Expeditions-Codepfad (Bestandstest bleibt grün).
5. Alle neuen Zahlen/Arrays stehen in `config/jamParameters.ts`; jede geänderte Stelle trägt `// @req REQ-GJ-30..33`.

### 4. PAKET W2 — Canvas-Welt & Reiz-Matrix (`@ui-artist`)

- **W2a · Namensschilder (REQ-GJ-31, Auflage 3):** `StationLayer` zeichnet je Crew-Mitglied genau EIN diegetisches Mini-Schild an seinem stabilen Arbeitsplatz-Anker (Position aus `crew.workAnchorOrder` + `station`-Geometrie; Fallback Rumpf-Fensterreihe). Dauerhaft sichtbar — kein Ein-/Ausblenden in IRGENDEINEM Modus; der Werkel-Zustand (`phase === 'working'`) ist höchstens ein dezenter Cyan-Marker am Schild (calm: gar keiner). calm: statisch + reduzierter Kontrast; balanced: ruhig; vivid: sanft atmender Namenszug.
- **W2b · Start-Beleuchtung (REQ-GJ-31):** Kaltstart-Anhebung über NEUE Parameter `scene.startLight` (kühle Fenster-Ruhelage statt der bisher hartkodierten 0.22, Rumpf-Konturlicht, sanftes Falllicht um den Korpus). Ausschließlich GW_COLORS-Tokenfamilie; Bernstein (#F59E0B) bleibt strikt an echte Abschlüsse gekoppelt (Invariante D2) — die Anhebung ist kühles Atelier-Licht und in allen drei Modi identisch (statisch).
- **W2c · Glüh-Wesen in der Vitrine (REQ-GJ-32):** `DisplayCaseLayer.relic` setzt neben dem Fund das `gluehTier` als Miniatur-Wesen (2–3 Striche, Glimmen in der bestehenden Rang-Farbpalette — keine neuen Farbtöne); calm statisch, balanced sanftes Glimmen, vivid dezentes Leben. Chance-%-Microprint, Unentdeckt-Silhouetten und Leerlauf-Kiesel unangetastet.
- **W2d · SensoryContext-Matrix (bindend):** Neue Matrix-Zeilen (§8-Stil): Namensschilder (calm statisch/reduzierter Kontrast | balanced ruhig | vivid sanft atmend), Start-Beleuchtung (alle Modi identisch, statisch), Glüh-Wesen (statisch | sanft | dezent lebendig), Andock-Impuls (calm statischer Bernstein-Rahmen | balanced 1-s-Flash | vivid 1-s-Flash + Button-Bounce über die bestehende `gw-balance-pop`-Familie). Das `.gw-calm`-Root-Regime bleibt die einzige Bewegungs-Schaltstelle.

**W2-Abnahme (prüfbar):**
1. Playwright-Pixelmessung am Kaltstart (Erweiterung `scripts/qa-iter2-shots.mjs` → `qa-iter3-shots.mjs`): fast-schwarz-Anteil ≤ 86 % (vorher 93,2 %) UND mittlere Helligkeit ≥ 28/255 (vorher 20,8), je Modus gemessen; Werte im PR.
2. Bernstein-Anteil am Kaltstart ≈ 0 (± Messrauschen); erst nach dem ersten echten Abschluss messbar steigend — Invariante D2 lebt.
3. Genau 3 Schilder bei `crew.rosterSize=3` (Marlene/Okafor/Silvana als Canvas-Text nachweisbar); genau ein Schild je Mitglied; calm-Idle-Shot (20 s) zeigt null Bewegung.
4. `gluehTier` nur auf Fund-Zellen (nie auf Leerlauf/Plaketten); keine Pro-Frame-Allokationen (bestehendes Budget-Regime unverändert).
5. Layer-Diff enthält null Magic Numbers — alle Werte kommen aus `scene.startLight` bzw. `jamParameters.ts`.

### 5. PAKET W3 — Panels & Sprache (`@ui-artist`)

- **W3a · Ping-Integration (REQ-GJ-30, Auflage 1):** `handleComplete` (`JamRoot.tsx:155`) konsumiert den Receipt und führt einen Flash-State analog OrdersPanel (`{ taskId, totalEarned, milestoneBonus, key }`); beide Abschluss-Pfade (Chip-Klick und Enter) speisen denselben State. `TaskChips` rendert die UNVERÄNDERTE `RewardPing`-Komponente (`shell.tsx`) am abgehakten Chip — gleiche Klasse, Größe und Amplitude wie der Blitz-Ping (Optik-Parität). Meilenstein: bei `milestoneBonus > 0` kleines „Meilenstein"-Kontextlabel in Bernstein neben dem Wert. calm: statischer Wert-Badge (bestehende `.gw-calm .gw-rise-note`-Regel greift); vivid: gw-dot-Funkeln. Der GESAMTwert steht < 1 s im DOM.
- **W3b · Vitrinen-Text (REQ-GJ-32, Auflagen 4+5):** `ExpeditionPanel` zeigt „{relic.name} {relic.herkunftsZeile} · +{rewardParts} Bauteile" statt „Schimmer-Relikt · +N"; die `RELIKT_NAME`-Rang-Wörter verschwinden aus dem UI. Die Zeile „Vitrine: N Relikte aus M Flügen" (X-von-Y-Defizitzähler) wird identitätsführend ersetzt (z. B. „Zuletzt an Bord: {Name}") — kein „X von Y", keine Exklusiv-/Zeitlimit-Sprache. Chance-Klartext (`oddsPhrase` + exakte %) und HudFrame-Cap-Zeile UNANGETASTET.
- **W3c · Pfeilkette humanisieren (Auflage 2):** `OrdersPanel` ersetzt die Ertrags-Pfeilkette („Ertrag: … → bleibt 1") durch eine 5-Punkte-Skala aus reinen CSS-Zuständen: verbrauchte Kurvenpositionen entsättigt, aktueller Wert leuchtet, das Boden-Segment dauerhaft markiert mit Zustandslabel „bleibt 1" (auch in calm lesbar). Schutz-Rahmen bleibt: Tooltip „Wiederholst du die Tat, sinkt der Ertrag sanft — unten bleibt er, nie auf null." unverändert; die Degression bleibt in ≤ 1 Hover vollständig erklärbar.
- **W3d · Andock-Feier im Panel (REQ-GJ-33):** `BuildPanel` blendet die Zeile des gerade gedockten Moduls 1 s bernstein auf (Key = `arrival.recordId` aus dem Snapshot; calm: statischer Bernstein-Rahmen statt Flash) und zeigt den Begrüßungssatz als genau eine Zeile in der Zeile (TTL analog Notice, danach still). Kein Modal, keine Partikel, keine Crew-Versammlung (Konsens Ziffer 5); vivid darf den kaufenden Button einmal bouncen.

**W3-Abnahme (prüfbar):**
1. E2E (`qa-iter3-shots.mjs`): Nach `completeTask` steht der Ping < 1 s im DOM und zeigt `totalEarned`; am 5. Abschluss „+3" + Meilenstein-Label; calm rendert statisch (kein rise).
2. Optik-Parität: genau EINE `RewardPing`-Implementierung im Bundle (Grep-Audit: keine Zweit-Komponente); Fokus- und Blitz-Ping nutzen identische Klassen.
3. Vitrine: Identität (Name + Herkunftszeile) lesbar; Grep-Audit über UI-Strings: null Treffer für „Schimmer-Relikt"/„Golden-Relikt" als Label; null „von"-Defizitzähler in der Vitrinenzeile; Chance-% bleibt sichtbar.
4. `OrdersPanel`: kein „→"-Kurven-Text mehr im DOM; Boden-Label „bleibt 1" in calm lesbar; Formel in ≤ 1 Hover erreichbar.
5. `BuildPanel`: Zeilen-Flash exakt `arrival.impulseMs` lang (calm statisch); Satz ≤ 1 Zeile; `node scripts/emoji-scan.cjs` Exit 0.

### 6. Gesamt-DoD (alles grün vor Abnahme)

```
npx tsc --noEmit · npm run test (inkl. neuer Suiten) · npm run build (thesis + full fehlerfrei)
node scripts/emoji-scan.cjs → Exit 0 · Playwright-Thesis-Gate 15/15 (thesis byteidentisch unberührt)
Screenshots: iter3-start.png / iter3-active.png — je calm/balanced/vivid begutachtet, Pixelstatistik im PR
```

### 7. Entscheidungs-Log (BA-verwertbar)

1. **Kontextualisierte Anzeige statt `SPARKS_PER_TASK`-Neukalibrierung (Auflage 1):** Der Fokus-Ertrag ist Kopplungs-Anker für Schmiede-Tiers („ein Fokus-Abschluss") und den 25-%-Cap — eine Erhöhung verschiebt still jede verankerte Schwelle und berührt den Runde-3-Rahmen. Weil Blitz und echte Abschlüsse DIE geteilte Degressionsquelle nutzen (`yieldShared`, REQ-GJ-21), fällt der Blitz ohnehin auf Boden 1; der sichtbare Gesamtlohn plus Meilenstein-Rhythmus (+3 je 5.) macht echte Arbeit optisch überlegen, sobald die Zahl sichtbar ist — null Ökonomie-Änderung, exakt wie vom Gutachten für Maßnahme 1 gefordert.
2. **Satzbaukasten ausschließlich am `moduleDocked`:** Das „Rückkehr-Event" ist hier die Ankunft des gekauften Moduls; jede Notice im Expeditions-Pfad bräche die bereits abgenommene Iter-2-Auflage 8 (Expeditions-Ruhe). Die Slots (Name/Fund/Ort) sind bewusst generisch gehalten — eine spätere, vom Advocate freigegebene Erweiterung auf Expeditions-Rückkehr braucht keinen Umbau.
3. **Dauerhafte statt phasengeblendeter Namensschilder:** Auflage 3 verbietet Ein-/Ausblenden in calm; dauerhafte Schilder sind reizarm und stabil, der Werkel-Zustand wird nur optionaler, gedeckelter Akzent.
4. **Start-Beleuchtung kühl statt warm:** „Sanft beleuchtet" heißt Atelier-Licht aus der Cyan/Slate-Tokenfamilie — Bernstein bleibt der verdiente Lohn echter Abschlüsse (Invariante D2), damit der Verstärkungs-Kern der Belohnungsschleife intakt bleibt.

### 8. Hartregel-Block (unverhandelbar)

- `thesis`-Build bleibt byteidentisch unberührt (Mode-Gate + Playwright-Suite beweist es); alles Neue lebt isoliert in `src/gamejam/`.
- Runde-3-Konsens (DEBATE.md, Ziffern 1–7) ist Tabu: Schub pausenfest, Expedition als Zusatz-Impuls mit Cap ≤ 25 %/h, Golden in Leichter-Tag-Halbierung, Zeremonien-Wucht sublinear mit 1-s-Hardcap, Amboss äquivalent, Hologramm-Wahlrecht.
- Null Ökonomie-Änderung: `SPARKS_PER_TASK`, Meilenstein-Werte, `relicValues`, `relicChanceBase`, `yieldHierarchy`, `modules.catalog` bleiben exakt wie abgenommen.
- Expeditions-Ruhe (Iter-2-Auflage 8) unangetastet: keine Notices/Popups im Expeditions-Pfad.
- Bernstein-Wärme bleibt an echte Abschlüsse gekoppelt; die Canvas-Juice-Kette (Sternengeburt, Schrott-Chunk, Zeremonie-Welle) wird nicht angetastet (RESCUE D1/D2).
- ALLE Schwellenwerte ausschließlich in `config/jamParameters.ts`; jede Änderung trägt `// @req REQ-GJ-30..33`.
- NREF-Verbote unverändert: keine Bestrafung, kein Verfall, keine Streaks, kein Ranking, keine intransparenten Quoten; degressive Erträge stets mit positivem Boden.
- Diese Sektion ist append-only; Nachträge erfolgen als neue Unterabschnitte, nie retrospektiv.

---

## Iteration 4 — DIE WELT ERZÄHLT (Bauauftrag)

- **Autor:** `@spec-architect` (Zyklusschritt 3, Bauauftrag)
- **Datum:** 2026-12-16 · **Branch:** `exp/agent-gamejam`
- **Quellen:** `studio/DEBATE.md` (Debatte „Die Welt erzählt", Runden 1–3 — finaler Konsens Ziffern 1–7 = Tabu), `studio/RESCUE_REPORT.md` (Optik-Gutachten: 5 Sterilitäts-Sünden, Canvas-2D-Gegenmittel, ProcGen-vs-Sprite-Abgrenzung), `studio/RESEARCH.md` (EndeavorRx/OTC-Analyse: Verschärfung 1 „Sättigungs-Kaskade", Verschärfung 2 „Erst-Zündungs-Fenster"; Barkley-Präzisierung „strukturadaptiv"), `specs/nref-constitution.md`, `DESIGN_SYSTEM.md`, `AGENTS.md`
- **STATUS: FREIGEGEBEN FÜR UMSETZUNG** (Schritt 4: `@engine-dev` → `@ui-artist`)
- **Codename:** DIE WELT ERZÄHLT — aus dem Showroom wird eine Wohnung: Weltgedächtnis (Patina, Wear, Himmel), sichtbare Bewohner, Bühnenlicht
- **Umsetzungsreihenfolge:** K1 → K2/K3 parallel, sobald die K1-Datenverträge stehen.

**Ziel (2 Sätze):** Die Station erhält ein Weltgedächtnis: Echte Abschlüsse schreiben goldene Patina, Zeit und Besetzung schreiben Wear-Stufen, und der Himmel taktet den Tag als strukturadaptives Tagesgerüst — die Welt erzählt ihren eigenen Stand, ohne jemals zu mahnen. Gleichzeitig verlässt die Optik den Showroom (alle 5 Sterilitäts-Sünden des Optik-Gutachtens): Crew-Körper mit zwei Posen, Bio-Architektur mit Jitter und Jahresringen, Chiaroscuro-Key-Licht und ein geschichtetes Himmelstheater machen die kornlose Kulisse zur bewohnten Wohnung — bei strikt null Ökonomie-Änderung.

### 1. Wirk-Mapping (5 Zeilen, Abnahmepflicht)

| ADHS-Mechanismus (Evidenz) | Spielmechanik (Iter. 4) | Aufgaben-Kopplung |
| --- | --- | --- |
| Delay-Aversion / verkürzter Verstärker-Gradient (Sonuga-Barke; Sagvolden, Kat. A) | Patina-Ledger + Erst-Zündungs-Fenster: Bernstein-Peak und Voll-Choreo gehören genau EINEM echten Abschluss je Abend | Auslöser ausschließlich der echte Completion-Callback; jede weitere Arbeit zahlt vollen Lohn ohne Choreo |
| Hyperformus-Kaperung (Ashinoff/Abu-Akel, Kat. B; EndeavorRx: eingebaute Selbstbegrenzung, [Kat. B]) | Erst-Zündung max. 1/Kalendertag ab Dämmerung + Sättigungs-Kaskade dämpft Ambient Richtung Grundruhe | Welt bittet nie um Zugabe; Himmel-Takt als natürliche Session-Schwelle; Nachtarbeit = voller Lohn ohne zweite Kette |
| SDT-Kompetenz / unsichtbarer Fortschritt (Deci/Ryan, Kat. A) | Append-only Patina-Ledger + Wear-Stufen: geleistete Arbeit wird dauerhaft lesbar, Pflege = Überschichten | Nur echte Abschlüsse schreiben GOLD; WEAR misst nur Zeit + Zugehörigkeit und sperrt nie, was GOLD verspricht |
| Fehlende Außenstruktur bei Erwachsenen (Barkley: externalisiertes Gedächtnis, Kat. A; Manos/EndeavorRx, [Kat. B]) | Himmelstempo/Licht-Stufen als strukturadaptives Tagesgerüst (Dämmerung als Tagesanker, Welt = HUD) | Welt liest nur Uhr + Anwesenheit — reine Gabe (Samen blühen bei Rückkehr), koppelt nie an Output |
| Reizüberflutung / Habituations-Decay (Kat. B/C; EndeavorRx-Transfer) | Statische Licht-Stufen statt Puls + Gold-Kontrast-Reserve + Wear-Aggregat-Budget gegen Abnutzungs-Inflation | Alle Ambient-Wirkungen in `calm` statisch lesbar; Bernstein-Reserve bleibt dem Moment des echten Abschlusses vorbehalten |

**Scope-Zäune (nicht enthalten):** keine Sprites/Bild-Assets — alles Canvas-2D-Prozedural (Optik-Gutachten: echte Sprites erst für Malerei-Posen, nicht jetzt); null Ökonomie-Änderung; keine neuen Panels jenseits der fünf K3-Berührungspunkte; Body-Doubling bleibt reservierter Zähler; Expeditions-, Schmiede-, Vitrinen- und Zerlege-Pfade unangetastet.

### 2. Advocate-Auflagen (verbindlich, aus allen drei Fundamenten, mit Paket-Zuordnung)

- [ ] (1) Blüte bei Rückkehr: Samen-Blüte referenziert NUR Anwesenheit (H-5-Willkommens-Takt), nie Output oder Ort; unbegrenzt lagerfähig, sichtbar wartende Samen gedeckelt (K1g, K2, K3)
- [ ] (2) Erst-Zündung genügt: exakt 1 Voll-Choreo je Kalendertag, scharf ab Dämmerung, Reset bei Tageswechsel; jedes weitere Häkchen zahlt vollen Lohn ohne Kette (K1f, K3)
- [ ] (3) Stufen statt Puls: Warte-Zustände statisch codiert (Farbe/Helligkeit/Token), EINmaliger 0,5-s-Übergangspuls nur bei Zustandswechsel, in `calm` identisch lesbar (K1d, K2)
- [ ] (4) Überschichten statt Reparatur: Patina-/Wear-Einträge append-only, kein Codepfad löscht/verringert/setzt zurück, keine „besser zurückgesetzten" Zustands-Klassen (K1a, K1b)
- [ ] (5) Wear-Aggregat-Budget: Session-Gesamtbudget + sublineare Ringdichte; Meilensteine rein kosmetisch ohne Freischalt-Koppelung; WEAR sperrt nie, was GOLD sichtbar verspricht (K1b, K1e)
- [ ] (6) Gold-Kontrast-Reserve: Nachglühen sublinear gedeckelt mit fester Kontrast-Distanz zum Zeremonien-Peak (K1a, K2)
- [ ] (7) Posen-Sperre + Wahl ohne Zwang: nur Werkeln/Schlendern, keine dritte „wartet-auf-dich"-Pose; Pairing frei reversibel, null Stat-Unterschiede, kein richtig/falsch, keine „noch-N-mal"-Zähler (K2, K3)
- [ ] (8) Sättigungs-Kaskade weich: Budget-Erschöpfung dämpft Ambient sichtbar Richtung Grundruhe — ohne Sperr-Zustand, ohne Nag, Schwellen in `jamParameters.ts` (K1e, K3)
- [ ] (9) Fund ohne Anspruch: Bodenfunde gratis, verfallen nie, kein Sammelzwang, kein „X von Y", Fund-Namen sofort begreiflich (Alltagsobjekt + Herkunftsort) (K1c, K3)
- [ ] (10) Bewohner zuerst (Optik-Gutachten „größter Einzelgewinn"): Crew-Körper als Pfad-Figuren mit 2 Posen haben Vorfahrt vor allem Deko-Veredelungs-Work; Korn statisch (alpha 0,03–0,06) calm-konform (K2)

### 3. PAKET K1 — Weltgedächtnis-Engine (`@engine-dev`)

Alle Schwellenwerte/Arrays ausschließlich in `config/jamParameters.ts`; jede Änderung trägt `// @req REQ-GJ-34..40` (Band 30–33 ist belegt). Neue Snapshot-Sektion `world` (additiv, persistiert via `saveAdapter.ts` mit Version-Bump; Legacy-Roundtrip bleibt grün). Tests in `src/gamejam/__tests__/`.

- **K1a · Patina-Ledger (REQ-GJ-34):** Append-only Journal pro Modul; Gold-Einträge entstehen ausschließlich im `completeTask`-Callback (Ziel-Anker = deterministische Rotation über besetzte Anker, Fallback Kern), summieren sich sublinear zum Nachglühen der Modul-Grundhelligkeit; es existiert keine Verfall-, Lösch- oder Reset-API; „Pflege" ist nur Überschichten (neue Spur über alte), nie ein Zielzustand.
  · Parameter: `patina.goldPerCompletion`, `patina.glowSublinearExp`, `patina.glowMaxShareOfPeak`
  · Dateien: `engine/systems/patinaLedger.ts` (neu), `engine/JamEngine.ts`, `engine/simTypes.ts`, `persistence/saveAdapter.ts`
  · Tests (patinaLedger.test.ts): „gold accrues only from completion callback", „no path decrements or resets entries", „glow stays sublinear at 1000 completions", „glow keeps fixed contrast distance to ceremony peak"
- **K1b · Wear-in pro Modul (REQ-GJ-35):** Nutzungszähler aus Zeit + Besetzung (nie Output) → diskrete Wear-Stufen je Modul (Dialekte für K2: Ranken, Aufkleber, gewackelte Linien) auf degressiver Kurve; sublinear gedeckelte Ringdichte; selten genutzte Module erhalten Grund-Charme geschenkt; null Freischalt-Koppelung, null Zähler nach außen.
  · Parameter: `wear.sessionBudgetMax`, `wear.stageThresholds`, `wear.ringDensitySublinearExp`, `wear.baseCharmFree`
  · Dateien: `engine/systems/wearLedger.ts` (neu), `engine/systems/stationModules.ts`, `engine/systems/crewLife.ts`, `engine/JamEngine.ts`
  · Tests (wearLedger.test.ts): „wear accrues from time plus occupancy, never output", „accrual softens at session budget, never blocks", „ring density sublinear capped", „wear unlocks nothing gold promises"
- **K1c · Crew-Fund-Pickups (REQ-GJ-36):** Ein Schlendern-Ereignis der Crew kann (Chance) einen Bodenfund spawnen (deterministisch über seedbaren RNG); Fund = benanntes Alltags-Prop (Name + Herkunftsort, Pools im W1c-Stil), null Wirtschaftswert (25-%-Deckel trivial gewahrt); Fund verweilt bis Cap und verfällt nie; Pickup ist reine Geste — das Prop landet im Modul des Finders und nährt dort dessen Wear-Dialekt.
  · Parameter: `fund.spawnChancePerWander`, `fund.maxOnFloor`, `fund.namePool`, `fund.originPool`
  · Dateien: `engine/systems/groundFinds.ts` (neu), `engine/systems/crewLife.ts`, `engine/simTypes.ts`, `persistence/saveAdapter.ts`
  · Tests (groundFinds.test.ts): „wander event may spawn floor find", „floor funds capped, overflow waits silently", „pickup fires small-joy event with zero economy", „fund names deterministic per seed"
- **K1d · Licht-Zustandsmaschine (REQ-GJ-37):** Reine Ableitung (Pure Function) aus bestehenden Engine-Zuständen, ohne eigenen Takt und ohne Puls. Drei statische Stufen: `Grundruhe` (Default, enthält stabiles Nachglühen), `Heimkehr nah` (Expeditions-Rückkehrfenster), `wartende Zeremonie` (Erst-Zündung scharf, noch nicht gefeuert); Stufenwechsel feuert genau EINEN 0,5-s-Übergangspuls, in `calm` identisch lesbar; nach Erst-Zündung ruht die Welt — keine sichtbar winkende nächste Stufe.
  · Parameter: `light.stagePulseMs`, `light.stageBrightness`, `light.stagePriority`
  · Dateien: `engine/systems/lightStages.ts` (neu), `engine/JamEngine.ts`, `state/useJamSnapshot.ts`
  · Tests (lightStages.test.ts): „stages derive only from existing engine states", „stage change fires exactly one 0.5 s pulse", „no periodic pulse on untriggered stages", „after ignition settles to stable rest"
- **K1e · Sättigungs-Kaskade (REQ-GJ-38, Verschärfung 1):** Wear-Budget-Erschöpfung dämpft ALLE Ambient-Stufungen (Posen-Wechsel-Tempo, Licht-Übergangspulse, Himmelstheater-Bewegung) weich und kontinuierlich Richtung Grundruhe — kein Sperr-Zustand, kein Nag, kein Ereignis-Typ „warnung/reminder"; Abschlüsse zahlen zu jeder Dämpfungsstufe unverändert vollen Lohn.
  · Parameter: `saturation.dampStartBudgetShare`, `saturation.dampExp`, `saturation.ambientFloor`
  · Dateien: `engine/systems/saturation.ts` (neu), `engine/systems/wearLedger.ts`, `engine/systems/lightStages.ts`, `engine/JamEngine.ts`
  · Tests (saturation.test.ts): „budget exhaustion damps ambient toward base rest, softly", „no lock and no nag event type exists", „completions pay full wage at any damp level", „damp curve reads thresholds from jamParameters"
- **K1f · Erst-Zündungs-Fenster (REQ-GJ-39, Verschärfung 2):** Exakt EINE Voll-Choreo (Abend-Kette: Zünd-Welle über dem Fund-Prop-Modul des Abends, sonst über dem Gold-Ziel → Kondensation zu Gold-Patina → Übergang in stabiles Nachglühen) je Kalendertag; Scharfstellung erst ab Dämmerungs-Stufe, Reset beim Tageswechsel (danach erst wieder ab nächster Dämmerung); der akute Zünd-Moment hält den bestehenden 1-s-Zeremonien-Hardcap (H-2); jeder weitere Abschluss desselben Tages zahlt byte-identischen Receipt ohne Ketten-Ereignisse.
  · Parameter: `ignition.perDayMax`, `ignition.armFromStage`, `ignition.peakHardcapMs`, `ignition.resetOnDayChange`
  · Dateien: `engine/systems/ignitionWindow.ts` (neu), `engine/JamEngine.ts`, `engine/ceremony.ts`, `engine/systems/patinaLedger.ts`
  · Tests (ignitionWindow.test.ts): „exactly one full choreo per calendar day", „armed only from dusk stage", „day change resets window", „second completion same day pays identical wage, zero chain events"
- **K1g · Himmelstempo (REQ-GJ-40):** Tageszeit aus injizierbarer Uhr (Morgen/Tag/Dämmerung/Nacht als Stimmungs-Stufen, kein Session-Längen-Urteil); Meteor-Abend = deterministischer Gabe-Scheduler je Abend-Dämmerung: schenkt Licht-Samen (reine Gabe), KEIN Countdown, KEIN Verlustfenster — Samen blühen bei nächster Rückkehr im H-5-Willkommens-Takt (Blüte referenziert nur Anwesenheit), unbegrenzt lagerfähig, sichtbar wartende Samen gedeckelt.
  · Parameter: `sky.stageHours`, `sky.meteorAtDuskDaily`, `sky.seedGiftPerMeteor`, `sky.visibleWaitingSeedCap`
  · Dateien: `engine/systems/skyClock.ts` (neu), `engine/systems/sessionGuard.ts` (Blüte-Haken), `engine/simTypes.ts`, `persistence/saveAdapter.ts`
  · Tests (skyClock.test.ts): „day stage derives from injected clock, no session judgment", „meteor scheduler gifts seeds without countdown fields", „seeds wait indefinitely, bloom triggers on return only", „visible waiting seeds capped"

**K1-Abnahme (prüfbar):**
1. Alle Vitest-Suiten grün, inkl. Bestandsschutz (Expeditions-Ruhe, Meilenstein-Asserts, Migrationstests).
2. Diff-Assert: Gold wächst ausschließlich aus Completion-Callbacks; kein Codepfad vermindert/löscht Patina- oder Wear-Einträge (Überschichten-Strukturtest).
3. 1000 Abschlüsse → Glühen ≤ `patina.glowMaxShareOfPeak` × Peak (Kontrast-Reserve bewiesen); Ringdichte sublinear gedeckelt; Budget-Erschöpfung dämpft nur Ambient, nie Lohn.
4. Zweiter Abschluss desselben Kalendertags zahlt byte-identischen Receipt ohne Ketten-Ereignisse; Tageswechsel resettet das Zündfenster (Nachtarbeit = voller Lohn, Null-Strafe).
5. `world`-Snapshot persistiert additiv; Legacy-Save-Roundtrip unverändert; alle neuen Zahlen stehen in `jamParameters.ts` mit `// @req REQ-GJ-34..40`.

### 4. PAKET K2 — Canvas-Verkörperung (`@ui-artist`)

Alles Prozedural in Canvas-2D, keine Sprites/Bild-Assets; jede Wirkung hinter dem `senseGate` (`engine/render/senseGate.ts`); `ParticlePool.ts` bleibt einzige Partikelquelle; keine Pro-Frame-Allokationen.

- **K2a · Crew-Körper als Pfad-Figuren (REQ-GJ-35, Auflage 10):** Kopf+Torso als Pfad-Formen mit exakt 2 Posen — `werkeln` (am stabilen Anker, gedeckelte Mikro-Bewegung) und `schlendern` (Fortbewegung auf `droneBrain`-Pfaden); Positionen ausschließlich aus K1/`crewLife`-Zuständen; Namensschilder (Iter-3 W2a) bleiben genau eins je Crew, keine dritte „wartet-auf-dich"-Pose. Neue Datei: `engine/render/layers/CrewFiguresLayer.ts` (zeichnet auch Bodenfund + Hover-Ring).
- **K2b · Bio-Architektur (REQ-GJ-35):** Per-Modul-Jitter (deterministisch über `rng.ts`), asymmetrische Anbauten korrelieren mit Wear-Stufen (Ranken, Rohr-Bögen, Aufkleber-Schimmer), gewackelte Linien statt 1-px-Hairlines, Jahresring-Textur aus dem Wear-Ledger (Dichte sublinear gedeckelt). Erweiterung: `engine/render/layers/StationLayer.ts` (Rumpf + Modulflächen).
- **K2c · Goldenes-Patina-Overlay (REQ-GJ-34, Auflage 6):** Bernstein-Overlay auf Modul-Flächen direkt aus `patinaLedger` (GOLD = echte Abschlüsse), sublinear gedeckelt mit fester Kontrast-Distanz zum Zeremonien-Peak; animiert ausschließlich in `balanced`/`vivid`, in `calm` statisch lesbar; der Peak bleibt die hellste Stelle der Welt.
- **K2d · Chiaroscuro-Key-Licht (REQ-GJ-37):** Warmes Key-Licht auf den Rumpf, das an der bestehenden ForgeGlow-Glut koppelt (seit Iter-2 an der Hauptziel-Definition verankert — keine neue freischwebende Bernstein-Quelle); sichtbare Vignette; vorgerechnetes Korn-Overlay (statisch, alpha 0,03–0,06, calm-konform). Neue Datei: `engine/render/layers/AtmosphereLayer.ts`.
- **K2e · Himmelstheater (REQ-GJ-40):** Übernimmt den Himmel aus `StationLayer.ts` (bisher `skyGrad`-Linear-Gradient) als neue `engine/render/layers/SkyTheatreLayer.ts`: Milchstraßen-Band aus geschichteten Bögen, Sternkreuz-Funken (keine Pixelquadrate), Horizont-Airglow, Tageszeit-Stimmungen aus `skyClock` inkl. Meteor-Abend-Rendering (Bandlicht + Meteoren-Spur); wartende Licht-Samen als dezente Glimmer im Band (Cap aus K1g), Blüte bei Rückkehr = einmaliges sanftes Aufleuchten (Konsens Ziffer 1). In `calm` alles statisch.
- **K2f · senseGate-Matrix (bindend):** Neue Matrix-Zeilen — Crew-Figuren (calm statisch | balanced sanfter Posen-Wechsel | vivid lebendige Mikro-Bewegung), Bio-Anbauten (alle Modi statisch), Patina-Overlay (statisch | sanft | lebendig), Key-Licht/Vignette/Korn (statisch in allen Modi), Himmelstheater (statisch | langsames Band | Meteor-Spur sichtbar), Übergangspuls (0,5 s, calm identisch lesbar), Samen-Blüte (statisch | sanft | dezent lebendig). 0 Unicode-Emojis, null „TODO"-Platzhalter.

**K2-Abnahme (prüfbar):**
1. `qa-iter4-shots.mjs` (Erweiterung von `qa-iter3-shots.mjs`): 3 Crew-Körper mit Posen sichtbar; `calm`-Idle-Shot (20 s) zeigt null Bewegung (Pixel-Diff).
2. Symmetrie-Audit: Modul-Wiederholungen spiegelsymmetriefrei über Seed-Replay; Anbauten korrelieren mit Wear-Stufen; keine ungewackelten 1-px-Hairlines im neuen Code.
3. Bernstein-Pixelmessung: Kaltstart-Bernsteinanteil bleibt unter der D2-Messschwelle (Glut nur mit Hauptziel-Anker); nach echten Abschlüssen steigend, Glühen ≤ Kontrast-Reserve; Peak bleibt hellste warme Stelle. Werte im PR.
4. Himmelstheater-Audit: Band aus ≥ 3 Bogen-Schichten, Sternpfad ohne fillRect-Quadrate, Korn exakt einmal statisch vorgerechnet; Meteor-Abend in calm rein statisch.
5. `node scripts/emoji-scan.cjs` Exit 0; Frame-Budget ≥ 55 FPS im Budget-Szenario (vivid, 3 Crew + Meteoren-Abend); null „TODO"-String im neuen Layer-Code.

### 5. PAKET K3 — Berührungspunkte (`@ui-artist`)

Halbtransparente HUD-Berührungspunkte (Diorama-First): jede Zeile in ≤ 3 Sekunden erfassbar (3-Sekunden-Sprache), null Pflichtenheft-Prosa, nur `lucide-react`-Icons.

- **K3a · Crew-Pairing-UI (REQ-GJ-35, Auflage 7):** Wer werkelt woran — je Modul-Zeile im `BuildPanel.tsx` zeigt das dort werkende Crew-Mitglied; ein Klick setzt um (frei reversibel, jederzeit); KEIN Malus, kein richtig/falsch (null Stat-Unterschiede), Jahresringe alter Besetzungen bleiben ungelöscht sichtbar.
- **K3b · Fund-Pickup-Interaktion (REQ-GJ-36, Auflage 9):** Bodenfund im Canvas anklicken/überlaufen → Pickup-Impuls < 500 ms (kleine Freude: sanftes Glühen + Floating-Zeile mit Fundname), Prop segelt ins Modul des Finders; kein Anspruch — Ignorieren erzeugt null Verlust-/Druck-Ereignis, der Fund verweilt bis Cap. Klick-Hit-Test im Canvas-Interaktionspfad (`JamRoot.tsx`/`SceneRenderer.ts`), Feedback über `ParticlePool`.
- **K3c · Meteor-Abend-Ansage (REQ-GJ-40, Auflage 1):** Genau EINE sanfte Zeile beim Dämmerungs-Eintritt (Notice-Pfad im `arrivalNotices`-Stil, deterministisch je Kalendertag); KEIN Countdown, keine Uhrzeit-Nennung mit Erwartungsdruck; `calm`: rein statisch.
- **K3d · Abend-Ketten-Anzeige (REQ-GJ-37/39, Auflage 2):** Licht-Stufe als ruhiges Token im `HudFrame.tsx`: „wartende Zeremonie" lesbar, nach Erst-Zündung → Ruhe-Token (Nachglühen); keine „noch eine Welle"-Optik, keine winkende nächste Stufe.
- **K3e · Sättigungs-Kommunikation (REQ-GJ-38, Auflage 8):** Die Ambiente-Ruhe aus K1e wird sanft lesbar (SenseBadge-Familie erweitern, z. B. „Die Welt wird stiller."); strikt ohne Vorwurfsvokabeln (verboten: „erschöpft", „Limit erreicht", „zu viel"), ohne Sperr-Icon, ohne Handlungsaufforderung — reine Zustandsinformation.

**K3-Abnahme (prüfbar):**
1. Pairing-Flip ändert null Stat-/Wirtschaftsfeld (Diff-Assert auf Snapshot); Jahresringe der Altbewohner bleiben; Bedienung in 1 Klick verständlich.
2. Fund-Pickup E2E: Klick → Impuls < 500 ms, Fundname lesbar, Prop im Finder-Modul sichtbar; 60 s Idle ohne Pickup erzeugen null Verlust-/Druckereignis.
3. Meteor-Ansage: genau 1 Zeile je Dämmerungs-Eintritt, deterministisch, kein Countdown-Feld im Snapshot; `calm` rein statisch.
4. Ketten-Anzeige: Erst-Zündungs-Token sichtbar, danach Ruhe-Token; Grep-Audit über UI-Strings: null „noch"-Drucksprache, null Vorwurfsvokabel (Liste im PR).
5. Sättigungs-Anzeige kommuniziert Dämpfung ohne Sperre; alle K3-Strings bestehen die 3-Sekunden-Prüfung (Review-Checkliste im PR).

### 6. Gesamt-DoD (alles grün vor Abnahme)

```
npx tsc --noEmit · npm run test (inkl. neuer Suiten) · npm run build (thesis + full fehlerfrei)
node scripts/emoji-scan.cjs → Exit 0 · Playwright-Thesis-Gate 15/15 (thesis byteidentisch unberührt)
Screenshots: iter4-start.png / iter4-active.png — je calm/balanced/vivid begutachtet, Pixelstatistik im PR
PRINZIPALEN-AUGE (neu, finales Menschlichkeits-Gate): menschlicher Schluss-Blick auf beide Shots in allen
drei Modi gegen die Checkliste „Wohnt hier jemand? Erzählt die Welt, ohne zu mahnen?" plus je 0 Treffer der
5 Sterilitäts-Sünden — ein Nein blockiert die Abnahme und ist durch keinen Automaten ersetzbar.
```

### 7. Entscheidungs-Log (BA-verwertbar, kompakt)

1. **Funde ohne Wirtschaftswert:** Der Runde-1-Deckel (Fund-Menge < 25 % Fokus-Ertrag) ist trivial gewahrt, weil Bodenfunde reine Props sind — jede Ökonomie-Kopplung würde aus der Gabe einen Arbeitsauftrag machen (Zeigegerät-Falle aus Runde 2).
2. **Erst-Zündung hält den 1-s-Zeremonien-Hardcap:** Die Voll-Choreo ist Abend-Inszenierung auf Himmel-Takt; ihr akuter Zünd-Moment (Welle → Gold-Kondensation) bleibt sub-sekund — H-2 und der Iter-2/3-Zeremonien-Konsens sind unangetastet, das Nachglühen ist der stabile Ausklang.
3. **Licht-Stufen als Pure Function:** Die Zustandsmaschine besitzt keinen eigenen Takt — Stufenwechsel entstehen ausschließlich aus Expeditions-, Session-, Zünd- und Himmel-Zuständen; damit ist „Stufen statt Puls" (Konsens Ziffer 4) strukturell beweisbar statt nur stilistisch zugesichert.
4. **EndeavorRx-Transfer als Architektur, nicht Therapie:** Sättigungs-Kaskade und Erst-Zündungsfenster sind die Freizeit-Übersetzung des Treibstoff-Auto-Stopps; die Welt ist strukturadaptiv (Barkley), nie leistungs-adaptiv — das Wort „Kalibrierung" bleibt außen vor (RESEARCH.md §3).

### 8. Hartregel-Block (unverhandelbar)

- `thesis`-Build bleibt byteidentisch unberührt (Mode-Gate + Playwright-Suite beweisen es); alles Neue lebt isoliert in `src/gamejam/`.
- Runde-3-Konsens „Die Welt erzählt" ist Tabu (Ziffern 1–7): Blüte bei Rückkehr, Erst-Zündung je Abend, Nachglühen als Ruhezustand, statische Stufen + Posen-Sperre, Überschichten, Wear-Aggregat-Budget, Gold-Kontrast-Reserve.
- NREF-Verbote unverändert: keine Bestrafung, kein Verfall (Patina, Funds, Samen rosten nie), keine Streaks, kein Ranking, kein Prestige-Reset, keine intransparenten Quoten; degressive Erträge stets mit positivem Boden; Fristen rein violett-informativ.
- Null Ökonomie-Änderung: `totalEarned`, Ertragskurven, `yieldHierarchy`, `modules.catalog`, `relicChanceBase` bleiben exakt wie abgenommen — die Welt erzählt, sie bezahlt nicht anders.
- 3-Sekunden-Sprache: Jede UI-Zeile in ≤ 3 Sekunden erfassbar; keine Pflichtenheft-Prosa; Engine-Begriffe („Patina", „Ledger", „Kaskade", „Aggregat", „Budget") erscheinen nie im UI.
- Das Wort „Kalibrierung" ist verboten (UI-Strings, Spec- und Commit-Sprache): unsere Welt ist strukturadaptiv (Barkley), nie leistungs-adaptiv (EndeavorRx-Abgrenzung aus RESEARCH.md §3).
- ALLE Schwellenwerte ausschließlich in `config/jamParameters.ts`; jede Änderung trägt `// @req REQ-GJ-34..40`.
- Diese Sektion ist append-only; Nachträge erfolgen als neue Unterabschnitte, nie retrospektiv.

---

## Iteration 5 — DIE WERKSTATT (Bauauftrag · Vertikalschnitt-Reboot)

- **Autor:** `@spec-architect` (Zyklusschritt 3, Bauauftrag)
- **Datum:** 2026-12-16 · **Branch:** `exp/agent-gamejam`
- **Quellen:** `studio/GAME_VISION.md` (§5 = bindender Umfang · §6 = Verbotsliste · §7 = Balancing-Ziele), `specs/nref-constitution.md` (Konformitäts-Regeln + Evidenz-/Urteilskategorien), Iter. 1–4 in diesem Dokument (Altbestand), `DESIGN_SYSTEM.md`, `AGENTS.md`
- **STATUS: FREIGEGEBEN FÜR UMSETZUNG** (Schritt 4: `@engine-dev` → `@ui-artist`)
- **Codename:** DIE WERKSTATT — aus der Station wird ein Raum: 1 Raum, 1 aktive Aufgabe, 1 großer Durchbruch
- **Umsetzungsreihenfolge:** W1 → W2 → W3/W4 parallel → W5 → W6 (Inszenierung zuletzt).

**Ziel (2 Sätze):** Der full-Modus wird auf den 1-Raum-Vertikalschnitt „Die Werkstatt“ reduziert: Okafor werkelt an der Werkbank im kühlen Notstromlicht, genau eine echte Aufgabe hält den Fokus, und jeder erledigte Schritt antwortet in unter einer Sekunde mit warmem Licht. Nach drei erledigten Aufgaben springt der Generator einmalig sichtbar auf warmes Bernsteinlicht, die Werkbank erwacht, und die Sammeldrohne startet vor dem Fenster — danach bleibt der Raum dauerhaft warm, ohne je zu mahnen.

### 1. Wirk-Mapping (Abnahmepflicht)

| ADHS-Mechanismus (Evidenz) | Spielmechanik (Iter. 5) | Aufgaben-Kopplung |
| --- | --- | --- |
| Delay-Aversion / verkürzter Verstärker-Gradient (Sonuga-Barke; Sagvolden, [Kat. A]) | Warmes Licht-Feedback < 1 s je Schritt-Abschluss; Durchbruch nach 3 Aufgaben als sichtbarer Nahziel-Anker | Auslöser ausschließlich echte Completion-Callbacks; die Welt stillt sich nie selbst |
| Externalisiertes Gedächtnis / Task-Initiierung (Barkley, [Kat. A]) | Genau 1 aktive Aufgabe im Fokus; optionaler „Leichter Tag“-Schalter (Hürde × 0,5) | Reine Gabe ohne Schuldspruch; null Malus, null Versagens-Label |
| SDT-Kompetenz / sichtbarer Fortschritt (Deci/Ryan, [Kat. A]) | Raumzustand Notstrom → Bernstein als dauerhaft lesbarer Fortschritt; Werkbank und Drohne als Erinnerungsanker | Kein Verfall, kein Zurücksetzen; 14 Tage Pause verändern nichts (GAME_VISION §7) |
| Hyperformus-Kaperung / Habituations-Decay (Ashinoff/Abu-Akel, [Kat. B]; Gemeinschaftswissen, [Kat. C]) | Bernstein-Salienz ausschließlich an echte Abschlüsse und den EINEN Durchbruch gekoppelt; null Parallel-Vorankommen | Durchbruch nie ohne echte Aufgabe; calm bleibt statisch-ruhig |

### 2. Zielbild & Loop (das ist der GESAMTE Umfang, GAME_VISION §5)

- **Zielbild:** 1 Raum „Die Werkstatt“: Okafor an der Werkbank, Werkzeugwand, Fenster mit freiem Andockplatz. Startzustand kühles Notstromlicht (Cyan/Slate-Familie); nach dem Durchbruch warmes Bernsteinlicht, aktive Werkbank, Sammeldrohne vor dem Fenster. Stil: warmes handillustriertes Cozy-Sci-Fi à la Rusty's Retirement; Farbwelt lt. `DESIGN_SYSTEM.md` — Grundfläche `#0B0F17` als Rahmen, Bernstein `#F59E0B` nur als Belohnungs-/Durchbruchsalienz. Keine grauen SaaS-Karten, keine selbstgezeichneten Canvas-Kreise.
- **Loop:** Echte Aufgabe festlegen → genau diese eine im Fokus → Schritt erledigen → sofortiges warmes Feedback < 1 s → nach 3 erledigten Aufgaben DER große Durchbruch (einmalig sichtbar inszeniert) → neue Aufgabe wählen → zufrieden zurück zur echten Arbeit. Der „Leichter Tag“-Schalter ist optional, halbiert die Hürde und enthält keinerlei Schuld- oder Versagenssprache.
- **OUT OF SCOPE (Verbotsliste):** Multi-Raum-Dashboard/Raumübersicht · Expeditions-/Berg-/Relikt-Thematik (auch Chance-Anzeigen) · Schmiede/Bauteil-Ökonomie · Crew-Anker-Management (Pairing, Mehr-Crew-Wanderleben) · kryptische Zahlencodes und Badge-Zahlenreihen (z. B. `[5][3][1]`) · alles, was ohne echte Aufgabe vorankommt · Prestige, Streaks, Strafen, verpassbare Belohnungen. Alles andere geht auf die Ideenliste, nicht in den Umbau.

### 3. Altbestand: Vollansicht reduzieren (Parken statt Entfernen als Regel)

Sichtbar im full-Modus bleiben nur Werkstatt-Szene + minimales Fokus-HUD (Aufgabe, Leichter-Tag-Schalter, Aufgabenwahl). Alte Module verlassen die Sichtfläche hinter dem Feature-Gate `legacyStation` (Default: aus):

| Altbestand | Entscheidung | Begründung (≤ 2 Sätze) |
| --- | --- | --- |
| Expeditions-/Berg-/Relikt-/Vitrinen-Pfad, Schmiede, Bauteil-Ökonomie | parken | Konform getestete Iterationsarbeit bleibt als Erweiterungsreserve nach dem Playtest erhalten. Entfernen brächte keinen neuen Spielwert, nur Churn und Risiko. |
| Ökonomie-Kern (Sparks, Ertragskurven, Meilensteine, Degression) | parken | §6 verbietet Punktedashboards — die Werkstatt antwortet in Licht, nicht in Zahlen. Der Kern bleibt für eine spätere Rückkehr unverändert konform verfügbar. |
| Stations-Canvas + Weltgedächtnis (Module, SkyTheatre, Patina/Wear/Sättigung, crewLife, Pairing) | parken | Der Vertikalschnitt braucht einen eigenen kleinen Raum-Renderer; die Station-Systeme kehren mit der Multi-Raum-Erweiterung zurück. Parken hält alle Alt-Suiten unverändert grün. |
| Alte Vollansichts-Komposition (HUD-Panel-Grid) | entfernen | Diorama-First verlangt die Szene als Mittelpunkt; das Grid ist das Anti-Muster. Es wird 1:1 durch die Werkstatt-Ansicht ersetzt; die Panel-Komponenten selbst bleiben geparkt. |

HARTE GRENZE: `VITE_APP_MODE === 'thesis'` samt 15/15 Playwright-Tests bleibt byteidentisch unangetastet; aller Code bleibt isoliert in `src/gamejam/`. Savegames additiv: alte Sektionen werden nie gelöscht oder umgeschrieben (NREF: kein Verlust).

### 4. Bauauftrag W1–W6 (Traceability REQ-GJ-41..46, Annotationspflicht `// @req REQ-GJ-NN`)

- **W1 · Legacy-Gate & Vollansichts-Reduktion (REQ-GJ-41):** Feature-Gate `legacyStation` in `jamParameters.ts` (Default: aus) parkt alle Alt-Systeme aus der Sichtfläche; die Werkstatt-Ansicht wird die einzige full-Modus-Komposition. Keine Alt-Datei wird gelöscht außer der ersetzten Grid-Komposition.
- **W2 · Werkstatt-Szene (REQ-GJ-42):** Neuer Canvas-Pfad für genau einen Raum: Werkbank mit Okafor (exakt die 2 bestehenden Posen werkeln/schlendern — keine dritte „wartet-auf-dich“-Pose, Iter-4-Konsens bleibt Tabu), Werkzeugwand, Fenster mit Andockplatz, Startzustand kühles Notstromlicht. Wiederverwenden: Vignette/Korn, `ParticlePool` als einzige Partikelquelle, `senseGate`-Matrix (calm statisch, Bernstein nie animiert in calm).
- **W3 · Fokus-Loop (REQ-GJ-43):** Genau 1 aktive echte Aufgabe im Fokus (bestehende Task-Erfassung, reduziert); nach Abschluss neue Aufgabe wählen — kein Auto-Nachschub, keine Warteschlange, kein sichtbarer Zähler im UI.
- **W4 · „Leichter Tag“-Schalter (REQ-GJ-44):** Optional, Faktor 0,5 auf die Hürde, null Schuld-/Versagens-Sprache (String-Audit als Abnahme). [ENTSCHEIDEN: Gilt der Schalter kalendertagsweit oder nur für die aktuelle Aufgabe? Empfehlung: kalendertagsweit, frei umschaltbar, ohne Reset-Meldung.]
- **W5 · Warmes Sofort-Feedback (REQ-GJ-45):** Completion-Callback → sichtbares warmes Licht-Ereignis messbar < 1 s (balanced/vivid animiert + optionaler Sound-Cue, calm statisch und still); kein Zahlen-Ping (§6).
- **W6 · Der große Durchbruch (REQ-GJ-46):** Nach 3 erledigten Aufgaben EINMALIG inszeniert: Generator-Umschwung Notstrom → Bernstein, Werkbank erwacht, Sammeldrohne startet vor dem Fenster; danach stabiler Warmzustand (Drohne bleibt am Andockplatz sichtbar), kein zweiter Durchbruch im Vertikalschnitt (§7: „zweiter erst nach Erweiterung“). [ENTSCHEIDEN: Zählt der Zähler historische Abschlüsse aus Alt-Saves oder startet er bei 0? Empfehlung: 0, damit jeder die einmalige Inszenierung erlebt.]

**Schwellen (alle ausschließlich in `src/gamejam/config/jamParameters.ts`; die thesis-eigene `src/config/designParameters.ts` bleibt unberührt):** `werkstatt.tasksToBreakthrough = 3` (REQ-GJ-46) · `leichterTag.hurdleFactor = 0.5` (REQ-GJ-44) · `feedback.warmFeedbackMaxMs = 1000` (REQ-GJ-45) · `legacyStation.enabled = false` (REQ-GJ-41). Die 3er-Marke, der 0,5-Faktor und die 1-s-Grenze sind Designentscheidungen, nicht belegt — GAME_VISION §7 nennt sie selbst „Startwerte zum Ausprobieren“.

### 5. Abnahme (prüfbar) & Gesamt-DoD

1. Schritt-Abschluss → warmes Feedback messbar < `feedback.warmFeedbackMaxMs` im DOM (E2E); calm rendert statisch.
2. Nach exakt 3 echten Abschlüssen feuert die Durchbruchs-Inszenierung genau einmal (Licht, Werkbank, Drohne); Flag persistiert, Reload zeigt den warmen Raum; null Badge-Zahlenreihe im DOM.
3. 60 s Idle ohne echte Aufgabe: null Fortschritt-Ereignis (Diff-Assert auf Snapshot — Durchbruchszustand unverändert).
4. „Leichter Tag“ halbiert die Hürde exakt um den Faktor aus `jamParameters.ts` (Unit-Assert); String-Audit: null Schuld-/Versagens-Vokabeln (Liste im PR).
5. `legacyStation` aus: alte Panels/Szenen nicht im full-Modus-DOM; thesis-Build byteidentisch; alle Alt-Suiten bleiben grün.
6. `node scripts/emoji-scan.cjs` → Exit 0; Grep-Audit: null Bracket-Badge-Muster (`[5][3][1]`), null Countdown-/Drucksprache im UI.

```
npx tsc --noEmit · npm run test (inkl. Alt-Suiten) · npm run build (thesis + full fehlerfrei)
node scripts/emoji-scan.cjs → Exit 0 · Playwright-Thesis-Gate 15/15 (thesis byteidentisch unberührt)
Screenshots: iter5-start.png / iter5-durchbruch.png — je calm/balanced/vivid begutachtet, Pixelstatistik im PR
PRINZIPALEN-AUGE: menschlicher Schluss-Blick auf beide Shots — „Atmet der Raum? Mahnt er nie?“ — ein Nein blockiert die Abnahme.
```

### 6. NREF-Konformität (betroffene Regeln namentlich, `specs/nref-constitution.md`)

- **Keine Bestrafung oder Streak-Verlust bei verstrichenen Fristen [K]:** Der Vertikalschnitt kennt keine Fristen; verstrichene Zeit verändert nichts (§7: kein Verlust nach 14 Tagen Pause).
- **Degressive Ertragsbegrenzung bei wiederholten Kleinaufgaben, niemals Nullstellung [K]:** Kein sichtbares Ertragssystem im Umfang; der geparkte Ökonomie-Kern bleibt unverändert konform.
- **Transparente Darstellung der Belohnungswahrscheinlichkeiten im UI [K]:** Keine Chance-Mechanik im sichtbaren Umfang (Relikt-Chancen geparkt) — es bleibt nichts Opakes sichtbar.
- **Soziale Ko-Regulation (Body Doubling) strikt ohne individuelle Leistungserwartung oder Sanktion [K]:** Body Doubling bleibt außerhalb des Umfangs; Okafor signalisiert nie individuelle Leistungserwartung.

### 7. Entscheidungs-Log (BA-verwertbar)

1. **Parken statt Entfernen:** Das Gate nimmt den kompletten Altbestand ohne Churn auf — Alt-Suiten bleiben als Regressionsschutz grün, und der Playtest kann Rückforderungen ohne Neubau erfüllen. Nur die abgewirtschaftete Grid-Komposition wird ersetzt, weil Diorama-First sonst strukturell verletzt bliebe.
2. **Einmaliger Durchbruch:** §5 definiert genau EINEN großen Durchbruch; Wiederholung wäre Belohnungs-Inflation (Habituations-Decay) und widerspräche §7 („zweiter Durchbruch erst nach Erweiterung“).
3. **3er-Marke / 0,5-Faktor / 1-s-Grenze:** Designentscheidungen, nicht belegt — GAME_VISION §7 nennt sie selbst „Startwerte zum Ausprobieren“; alle liegen allein in `jamParameters.ts`, damit der Playtest sie ohne Code berühren kann.
4. **Bernstein nur als Durchbruchs-Salienz:** Das kühle Notstromlicht des Startzustands wahrt die Bernstein-Reserve (Iter-3-Invariante D2); der Verstärker-Kern der Belohnungsschleife bleibt intakt und in calm statisch lesbar.

### 8. Hartregel-Block (unverhandelbar)

- `thesis`-Build bleibt byteidentisch unberührt; alles lebt isoliert in `src/gamejam/`.
- GAME_VISION §5 ist der komplette Umfang; die OUT-OF-SCOPE-Liste gilt als Tabu. Nicht-§5-Ideen gehen auf die Ideenliste, nicht in den Umbau.
- NREF-Verbote unverändert: keine Bestrafung, kein Verfall, keine Streaks, kein Ranking, keine intransparenten Quoten; degressive Erträge stets mit positivem Boden; Savegames additiv.
- ALLE Schwellenwerte ausschließlich in `src/gamejam/config/jamParameters.ts` (`src/config/designParameters.ts` gehört dem thesis-Modus); jede Änderung trägt `// @req REQ-GJ-41..46`.
- Das Wort „Kalibrierung“ bleibt verboten (UI-, Spec- und Commit-Sprache); die Welt ist strukturadaptiv, nie leistungs-adaptiv.
- Diese Sektion ist append-only; Nachträge erfolgen als neue Unterabschnitte, nie retrospektiv.

---

## Iteration 6 — Die lebendige Werkstatt: Ausbau, Drohnen-Expeditionen & Raum-Interaktion (REQ-GJ-47..54)

**Status:** SPEC BESCHLOSSEN 2026-12-16 · Autor: Nutzer-Briefing (Iteration 6) · Umfang: GAME_VISION §5 — „die lebendige Werkstatt“.
**Fundament:** Die 7 PNGs der Bühne bleiben unverändert; sämtliche neuen Objekte (Hotspots, Werkstück, Fundkiste, Relikte-Regal, Sterne) entstehen als HTML/CSS/SVG-Overlays über der bestehenden Canvas-Szene.

### 1. Werkpakete (je mit Regeltext, maschinenprüfbaren Akzeptanzkriterien und `@req`-Zuordnung)

#### W1 · Aufgabengewicht & Ressourcenfluss (`// @req REQ-GJ-47`)

- **Regeltext:** Beim Anlegen wählt man zwischen zwei Gewichten: „Kleiner Schritt“ liefert nach Abschluss 1 Bauteil und 1 Drohnen-Ladung, „Großer Brocken“ liefert 2 Bauteile und 2 Drohnen-Ladungen. Bei aktivem „Leichtem Tag“ wird der Ertrag des Kalendertages flächendeckend mit Faktor 0,5 verrechnet (Mechanik existiert bereits und bleibt unverändert; Bruchreste wandern als Teilbestand weiter, es gibt nie eine Abrundung auf Null). Ertrag entsteht ausschließlich durch tatsächlich erledigte Aufgaben (GAME_VISION §6) — kein automatischer Nachschub, keine Tropf-Faucette, kein Offline-Ertrag.
- **Akzeptanz (DOM/Unit):**
  - Dialog „Neue Aufgabe“ enthält zwei Radio-Optionen (`role="radio"`), gewähltes Gewicht persistiert im Task-Objekt.
  - Abschluss kleiner Aufgabe erhöht Bauteil- und Ladungsbestand exakt um 1, großer Brocken exakt um 2 (Snapshot-Diff-Assert).
  - Mit `leichterTag.active` wird der Tagesertrag mit Faktor 0,5 verrechnet (Assert gegen `jamParameters.lightDay.hurdleFactor`); niemals Rundung auf Null.
  - 60 s Idle ohne echten Abschluss: null Bewegung in Ladungs- und Bauteilbeständen (Diff-Assert).

#### W2 · Vier Ausbauten an der Werkbank (`// @req REQ-GJ-48`)

- **Regeltext:** Vier Ausbauprojekte kosten je 3 Bauteile: `generator` (Notstrom geht in bernsteinfarbenes Dauerlicht über und gibt die Landeplattform frei), `cozyCorner` (Kupferkanne dampft, Leselicht angeknipst; Okafor setzt sich dort sichtbar zur Pause), `radioBench` (schaltet Expeditionsziele 2 und 3 frei), `starProjector` (projiziert `st.stars` — nicht das fehlerhafte `st.starts` — als sanftes Sternenbild ins Dachfenster). Das aktive Projekt ist jederzeit frei an der Werkbank wählbar; Teilschritte (0/3, 1/3, 2/3) sind sichtbar im Raum, etwa als aufliegende Overlay-Teile am jeweiligen Objekt. Explizit: Plattform und Expeditionen bleiben gesperrt, bis `generator.fertig == true`; alle übrigen Projekte sind davon unabhängig baubar.
- **Akzeptanz (DOM/Unit):**
  - Werkbank-Hotspot öffnet Overlay mit vier Projektkarten; Klick setzt `activeUpgradeProject` (Selektor-Assert).
  - Bauteilverbrauch erhöht `upgrades[id].placed`; bei 3 flippt `fertig:true` und das Raumobjekt wechselt sichtbar (`data-state`, aria-label).
  - Vor Generator-Fertigstellung: Plattform-Hotspot `disabled` + `aria-disabled="true"`; danach freigeschaltet.
  - StarProjector: Layer rendert Punkte gemäß normalisierter `stars`-Koordinaten (Seed-fixierter Unit-Assert auf Anzahl/Position); vor Fertigstellung verborgen.
  - CozyCorner fertig: Okafors Positionswechsel auf den Pausenplatz (Selector-Assert); Kannen-Dampf nur in balanced/vivid.

#### W3 · Drohnen-Expeditionen (`// @req REQ-GJ-49`)

- **Regeltext:** Sobald der Generator fertig ist, kann die Sammeldrohne vom Andockplatz starten. Ein Start kostet 1 Ladung. Es gibt 3 Ziele: das Stille Trümmerfeld (immer verfügbar), der Alte Wettersatellit und der Eis-Kometenschweif (erst mit fertigem `radioBench`). Flugzeiten sind kurze Realzeitfenster mit Startwerten 75 s / 110 s / 150 s (`jamParameters.expedition.targets[*].etaSec`). Nach Rückkehr legt die Drohne eine Fundkiste auf der Landeplattform ab. Es existiert genau 1 Drohne — maximal 1 gleichzeitige Expedition.
- **Akzeptanz (DOM/Unit):**
  - Start ohne fertigen Generator unmöglich (System-Guard + Hotspot disabled).
  - Start zieht exakt 1 Ladung ab, `expedition.status==='away'`, Countdown mm:ss tickt sichtbar (Timer-Assert).
  - Gesperrte Ziele tragen Lucide-`Lock`-Icon und sind unwählbar; Freischaltung nach `radioBench.fertig` (Assert).
  - ETA-Ablauf wechselt zu `'crateReady'` und rendert den Kisten-Hotspot auf der Plattform; zweiter Start während `away` blockiert (Button disabled mit Grund-Tooltip).

#### W4 · Fundkiste & transparentes Loot (`// @req REQ-GJ-50`)

- **Regeltext:** Ein Klick auf die Fundkiste öffnet eine ruhige Enthüllung — ein Overlay, das langsam aufklappt und den Fund benannt; kein Slotmachine-Trash, kein Hasard-Shuffle. Inhalt: entweder Bonus-Bauteile für das aktuell laufende Ausbauprojekt (Startwert-Spanne 1–2) oder eines von 6 dauerhaften Relikten (Kupfer-Kompass, Bernstein-Prismenglas, Kleines Pflanzenterrarium, Alte Sternenkarte, Messing-Uhrwerk, Wollplaid), die fortan in einer Regalansicht sichtbar bleiben. NREF-PFLICHT Transparenz: Das UI zeigt VOR jedem Start die Quote in Klartext (z. B. „ca. 55 Prozent Bauteile / 45 Prozent Relikt“); die Zahl steht in `jamParameters.crates.partsChancePercent`. Loot ist deterministisch über das vorhandene RNG (`hashInt`/`hashString`) seedbar und testbar; Relikt-Duplikate sind ausgeschlossen (Ziehung aus dem Restpool offener Relikte).
- **Akzeptanz (DOM/Unit):**
  - Enthüllung: Fade-In innerhalb der Sense-Gate-Dauer; null schnell wechselnde Symbole im DOM (Wechselfrequenz > 2 Hz verboten).
  - Klartext-Quote im Expeditionsdialog entspricht exakt dem Parameter (Text-Assert auf den gebildeten Prozent-String).
  - Unit: identischer Seed ⇒ identisches Ergebnis; nach geleertem Reliktpool fällt die Ziehung stets auf Bauteile zurück.
  - Relikt landet einmalig in `relics[]` und erscheint im Regal; Doppelbesetzung unmöglich (Invarianten-Test).

#### W5 · Werkstück & Okafor (`// @req REQ-GJ-51`)

- **Regeltext:** Nach jeder erledigten Aufgabe liegt 1 glühendes Werkstück anklickbar auf der Werkbank. Einsammeln löst warmes Funkenfeedback aus (vivid) bzw. einen stillen Statustausch (calm); das Einsammeln ist nie blockierend — nach `jamParameters.workbench.autoCollectSec = 8` sammelt die Szene das Stück selbst ein. Okafor ist jederzeit anklickbar und äußert einen warmen, kontextbezogenen Gedanken (mindestens 6 Varianten); derselbe Satz folgt nie sofort erneut (No-Immediate-Repeat-Speicher).
- **Akzeptanz (DOM/Unit):**
  - Nach Task-Abschluss existiert `[data-workpiece]`; Klick entfernt es und triggert den Partikelimpuls nur in vivid.
  - Ohne Interaktion verschwindet das Werkstück spätestens nach 8 s (+Toleranz) von selbst; der Task-Flow wartet nie darauf (Timeout-Assert).
  - Okafor-Klick rotiert durch mindestens 6 Varianten; Assert: Folgeklick liefert anderen Text (Index ≠ letzter Index).

#### W6 · Bugfixes: Dachfenster-Balken & Legacy-Aufgaben (`// @req REQ-GJ-52`)

- **Regeltext:** Der schwarze Balken oben Mitte im Dachfenster verschwindet restlos. Verdachtsquelle ist die Diskrepanz zwischen `WINDOW_OPENING {x:0.447, y:0.243, w:0.128, h:0.062}` und der Cover-Fit-Boxmessung über `PLATE_RATIO 2720/1530`: Deckfläche und Öffnung werden derzeit unterschiedlich skaliert. Die Lösung muss geometrisch hergeleitet sein — Öffnungsrechteck in plattenlokale Anteile überführen, Skalierung an dieselbe Ratio wie die Deckplatte binden, Resultat per Unit-Test gegen die Soll-Box pinnen — nicht kosmetisch überdeckt. Zudem startet ein frischer Spielstand ohne die Legacy-QA-Testaufgaben („QA Akte einsortieren“ und Verwandte); sie wandern in einen nur intern erreichbaren Fixture-Zweig.
- **Akzeptanz (DOM/Unit/Pixel):**
  - Unit: berechnete Cover-Box ≡ Soll-Box (Delta 0 px) bei 1920×1080 und 2560×1440.
  - Pixelprobe oberhalb der Öffnung: kein Dunkelfeld mehr (Screenshot-Regression aktualisiert).
  - Frischer Save: null Task mit Label „QA Akte einsortieren“ im Snapshot; Alt-Saves laden unverändert weiter.

#### W7 · Reizmodi & Audio-Gate (`// @req REQ-GJ-53`)

- **Regeltext:** In `calm` bleibt die Szene vollständig statisch und tonlos: keine Partikelbewegung, keine Pulse, Werte erscheinen rein statisch. In `balanced` pulsiert der Ofen sanft, die Drohne schwebt leicht, Einsammeln gibt einen dezenten warmen Klang. In `vivid` kommen Werkbankfunken, Sternenfunkeln und Lichtreflexe dazu. Bindungen: Das `SensoryContext`-Gate existiert (Prop `senseGate` mit `transitionMs`, `particles < 2`, `motion`); der `ParticlePool` liegt unter `src/gamejam/engine/render/layers/ParticlePool.ts`. AUDIO-Befund: In `ui/workshop` existiert heute KEIN Mute-Schalter. Diese Spec fordert daher einen zentralen, speicherbaren Mute-Schalter (Persistenz im Save, Feld `audioMuted`, standardmäßig Ton AN); jeder Audio-Cue läuft ausschließlich über dieses eine Gate — kein verteilter Direktaufruf, keine Umgehung.
- **Akzeptanz (DOM/Unit):**
  - calm: Partikelanzahl konstant 0 (Frame-Differenz-Assert), Animationsdauern 0.
  - balanced/vivid: Ofen-Puls und Drohnen-Schwebe vorhanden; vivid zusätzlich Funken-/Funkeln-Emitter am ParticlePool registriert.
  - Mute-Schalter sichtbar, `aria-pressed` spiegelt `audioMuted`; Toggle überlebt Reload (Save-Assert); Default `false` (= Ton an).
  - Audio-Graph: alle Cue-Aufrufe routen über den zentralen Gain-Knoten (Import-Audit: null zweite Audiobeschaffung).

#### W8 · Parameter-Gates & Hygiene (`// @req REQ-GJ-54`)

- **Regeltext:** Alle neuen Schwellenwerte leben ausschließlich in `src/gamejam/config/jamParameters.ts`, als eigener Block im bestehenden camelCase-Stil neben `legacyStation`/`werkstatt`/`lightDay`; jeder Schlüssel trägt seinen `// @req REQ-GJ-nn` Kommentar. Der thesis-Modus bleibt komplett unberührt (Playwright-Gate 15/15), `.env.local` wird nicht angefasst. Null Unicode-Emojis überall; keine Zahlen-Badges und keine Klammerzähler (`[5][3][1]`) im UI — Fortschritt spricht durch Raumzustände, nicht durch Badge-Reihen.
- **Akzeptanz (Audit):**
  - `node scripts/emoji-scan.cjs` → Exit 0; Grep-Audit: null Bracket-Badge-Muster.
  - Grep: jeder neue Jam-Parameter-Key führt einen `@req`-Kommentar; `designParameters.ts` diff-leer.
  - Thesis-Gate 15/15; `git status` zeigt `.env.local` unberührt.

### 2. Datenmodell-Skizze (additive Save-Erweiterung)

```ts
// Geschwistersektion zu `werkstatt` im Jam-Save (SAVE_VERSION +1)
upgrades: Record<string, { placed: number; total: 3; fertig: boolean }>                                 // @req REQ-GJ-48
activeUpgradeProject: string | null                                                                     // @req REQ-GJ-48
droneCargoCharges: number                                                                               // @req REQ-GJ-47
expedition: {                                                                                           // @req REQ-GJ-49
  status: 'idle' | 'away' | 'crateReady'
  targetId: string | null
  launchedAtMs: number | null
  etaMs: number | null
}
cratePending: boolean                                                                                   // @req REQ-GJ-50
relics: Array<'kompass' | 'prisma' | 'terrarium' | 'sternkarte' | 'uhrwerk' | 'plaid'>                  // max 6 · @req REQ-GJ-50
loosePiece: { present: boolean; spawnedAtMs: number } | null                                            // @req REQ-GJ-51
audioMuted: boolean                                                                                     // @req REQ-GJ-53
```

**Migration:** Fehlende Felder erhalten ihre Defaults; das `normalizeWerkstattSection`-Muster wird um die neue Sektion erweitert. Ein Alt-Save aus Iteration 5 lädt unverändert — insbesondere bleibt der Durchbruchszähler erhalten; `SAVE_VERSION` zählt hoch, die Normalize-Funktion ergänzt Defaults, nichts wird verworfen.

### 3. Modulskizze (Vorschlag; Engine darf feinjustieren)

- Logik: `engine/systems/upgrades.ts` (Projektwahl, Teileverbuchung, Fertigmeldung), `engine/systems/expeditions.ts` (Start, ETA, Rückkehr, Single-Drone-Guard), `engine/systems/crates.ts` (seedbares Loot, Restpool, Quotenbildung).
- Selektoren: `selectUpgrades`, `selectExpedition`, `selectCrates`, `selectRelicts` in `useJamSnapshot.ts`.
- UI: Hotspot-Layer in `WorkshopScene`/`Stage`; Overlays unter `ui/workshop/overlays/*` (Projektwahl, Enthüllung, Regal).

### 4. Balancing-Tabelle (alles „Startwerte zum Ausprobieren“, GAME_VISION §7)

| Moment | Startwert |
| --- | --- |
| Erstreaktion | direkt nach der 1. erledigten Aufgabe |
| Generator | nach 3 Bauteilen = ca. 2–3 Aufgaben |
| Erste Expedition | direkt nach Aktivierung der Plattform |
| Komplettbau | 4 Projekte + 6 Relikte nach ca. 10–14 Aufgaben |
| Fortschritt ohne Aufgaben | keiner |
| Verlust nach Pause | keiner |
| Flugzeiten | 75 s / 110 s / 150 s (Trümmerfeld / Satellit / Schweif) |
| Kistenquote | ca. 55 Prozent Bauteile / 45 Prozent Relikt (Klartext im UI) |
| Bonus-Bauteile je Kiste | Spanne 1–2 für das laufende Projekt |
| Auto-Einsammeln Werkstück | nach 8 s |

### 5. Out-of-Scope

Silvana und Marlene erscheinen höchstens namentlich (keine Rollen, keine Sprachzeilen); Multi-User-Sync; neue Rastergrafiken samt Base64-Fallbacks; Kampagnen und Missionen; Shop und Handel; Leaderboards. All dies bleibt tabu und geht auf die Ideenliste.

### 6. Hartregel-Block (unverhandelbar, adaptiert aus Iteration 5)

- `thesis`-Build bleibt byteidentisch unberührt (Gate 15/15); alles lebt isoliert in `src/gamejam/`.
- GAME_VISION §5 ist der komplette Umfang; die OUT-OF-SCOPE-Liste gilt als Tabu.
- ALLE Schwellenwerte ausschließlich in `src/gamejam/config/jamParameters.ts`; jede Änderung trägt `// @req REQ-GJ-47..54`.
- NREF-Verbote unverändert: keine Bestrafung, kein Verfall, keine Streaks, kein Ranking, keine intransparenten Quoten (Kistenquoten nur in Klartext); degressive Erträge stets mit positivem Boden; Savegames additiv.
- Das Wort „Kalibrierung“ bleibt verboten (UI-, Spec- und Commit-Sprache); die Welt bleibt strukturadaptiv, nie leistungs-adaptiv.
- Diese Sektion ist append-only; Nachträge erfolgen als neue Unterabschnitte, nie retrospektiv.

— Ende Iteration 6 —

## Phase 1 — VentureQIDLE-x-NREF-Neubau: Engine, Ökonomie & Aufgaben-Planer (REQ-GJ-55..62)

**Status:** SPEC BESCHLOSSEN 2026-12-17 · Autor: User-Briefing (Pivot) · Umfang: PHASE 1/3 — Konfiguration, Ökonomie-Kern & Aufgaben-Planer.
**Fundament:** Neues `GAME_VISION.md` („VentureQIDLE x NREF“, 62-Zeilen-Fassung, verbindlich für alles). Die flache Iter-6-Mechanik (3-Bauteile-Ausbauten, HUD-Kasten, Werkstück-Logik, alte Expeditions-/Kisten-Logik) wird demontiert und durch den Kern eines vollwertigen Cozy-Sci-Fi-Idle- und Crafting-Spiels ersetzt. Kisten-/Expeditions-/Schmiede-/Forschungs-Gameplay wird in Phase 2/3 auf dieser Basis neu verankert; Phase 1 liefert dafür bereits Sektoren, Materialien, Module, Relikte und Forschung als reine Konfiguration plus OfflineReport-Modal-Hook.

### 1. Werkpakete (je mit Regeltext, maschinenprüfbaren Akzeptanzkriterien und `@req`-Zuordnung)

#### W1 · Konfiguration: jamParameters-Vollbau (`// @req REQ-GJ-55`)

- **Regeltext:** ALLE Parameter liegen ausschließlich in `src/gamejam/config/jamParameters.ts`, sauber typisiert in camelCase-Blöcken wie bisher; JEDER Key trägt seinen `// @req REQ-GJ-5x`-Kommentar. Inhalt: Aufgabengewichte, Checklisten-Ertrag, Start-Ressourcen, Stationen 0–10 mit Formeln, Sektoren, Materialien, Module, Relikte, Forschung, Kapitel, Rang-XP-Kurve, Offline-Cap 12 h sowie der Leichter-Tag-Faktor 0,5 — dieser halbiert ausschließlich KOSTEN (Stationen, Expeditionen); Aufgabenerträge bleiben unverändert voll erhalten.
- **Akzeptanz (Audit/Unit):**
  - Grep: jeder Parameter-Key in `jamParameters.ts` führt einen `@req REQ-GJ-5x`-Kommentar; null Schwellenwert-Literale außerhalb der Datei in `src/gamejam/`.
  - Unit: Leichter Tag halbiert nur Kosten-Pfade; Aufgabenertrag bei aktivem Leichtem Tag identisch mit Basiswert (Diff-Assert).
  - TypeScript strict ohne `any` in der Konfiguration; `designParameters.ts` diff-leer.

#### W2 · State & Save v4 (`// @req REQ-GJ-56`)

- **Regeltext:** Neuer Spielzustand v4 mit localStorage-Persistenz. Ältere Saves (v2/v3) werden sauber auf den frischen v4-Startzustand zurückgesetzt — keine alten Testaufgaben, keine Legacy-Zuflüsse, keine Alt-Mechanik-Reste im Snapshot. Ein Alt-Save lädt damit bewusst neutral neu; das ist kein Datenverlust im NREF-Sinn, sondern der deklarierte Neubau-Start (Alt-Stände bleiben unangetastet auf Platte, falls eine spätere Phase eine Rückführung beschließt).
- **Akzeptanz (Unit/DOM):**
  - Persistenz: v4-Zustand überlebt Reload (Save-Assert auf Ressourcen, Aufgaben, Rang, audioMuted).
  - Migration: injizierter v2- und v3-Save ergibt exakt den v4-Startzustand (Assert: Start-Ressourcen gemäß Tabelle, null Task, null Expeditions-/Kisten-/Werkstück-Rest).
  - Kein Lesepfad greift außerhalb des v4-Adapters auf localStorage zu (Import-Audit).

#### W3 · Tick-Loop & Offline (`// @req REQ-GJ-57`)

- **Regeltext:** Passive Generator-Produktion nach GAME_VISION §4: Stufe 0 = 0/min, ab Stufe 1 `Math.floor(12 * Math.pow(level, 1.35))` Bauteile/Min. Der Tick arbeitet mit ganzzahligem Akkumulator-Muster (angebrochene Minuten werden als ganzzahliger Restbestand fortgeführt, kein Float-Drift, keine verlorenen Bruchteile). Beim Laden wird Offline-Fortschritt bis maximal 12 h Cap gutgeschrieben; das Ergebnis wird als `OfflineReport`-Datenstruktur aufbereitet (Bauteile, Dauer, Kap-Anteil) und über einen Modal-Hook bereitgestellt, den Phase 2 mit dem Willkommens-Modal belegt.
- **Akzeptanz (Unit):**
  - Produktion für Stufe 1–10 ganzzahlig und formelkonform (Tabellen-Assert gegen `jamParameters`).
  - Akkumulator-Test: 60 s Tick-Lauf liefert exakt die Formel-Summe (Diff = 0).
  - Offline > 12 h wird auf Cap gestutzt; Offline ≤ 12 h vollständig; Output ist ein OfflineReport, keine Direkt-UI-Nebenwirkung im Laden.

#### W4 · Abgeleitete Boni: eine zentrale reine Funktion (`// @req REQ-GJ-58`)

- **Regeltext:** EINE zentrale, reine Funktion leitet aus Stationen, aktiven Modulen, Relikten, Forschung und Rang sämtliche Multiplikatoren ab: Generator-Multiplikator, Aufgaben-Bauteil-Multiplikator, Flugzeit-Faktor, Offline-Cap-Addition, Sternenstaub-Multiplikator, Modul-Slots, Rezept-Tiers, Sektor-Freigaben sowie den Rang-Ertragsfaktor `1 + 0,05 · (Rang − 1)` mit `Math.floor` an der Buchungsgrenze. Kein anderes Modul rechnet Boni selbst.
- **Akzeptanz (Unit):**
  - Determinismus: gleicher Input-Zustand erzeugt identisches Boni-Objekt; Funktion ohne Seiteneffekte (Audit).
  - Je Boni-Kanal ein Assert (Modul aktiv vs. inaktiv, Relikt vorhanden vs. fehlend, Forschung freigeschaltet vs. gesperrt, Rang 1 = Faktor 1).
  - Rang-Ertragsfaktor-Assert: Buchung von 30 Bauteilen bei Rang 3 ergibt floor(30 · 1,10) = 33.

#### W5 · UI-Grundgerüst: Top-Bar, freie Bühne, Dock (`// @req REQ-GJ-59`)

- **Regeltext:** Top-Bar maximal 52 px hoch mit: Bauteile-Anzeige inkl. +X/min-Produktion, Energiezellen, Sternenstaub, Rang mit XP-Balken, aktuellem Kapitel-Ziel, Leichter-Tag-Indikator, Reiz-Modus-Umschalter und EXAKT EINEM Audio-Mute-Button. Die freie Bühne behält mindestens 75 % der Viewport-Höhe — der alte dunkle Kasten unter der Werkstatt entfällt. Ein Bottom-Dock mit maximal 56 px Höhe trägt 5 Buttons (`Aufgaben`, `Stationen`, `Expeditionen`, `Schmiede`, `Forschung & Regal`), die saubere Drawer öffnen; `Esc` schließt sie. Nicht in Phase 1 befindliche Buttons sind dezent deaktiviert mit ehrlichem Kurz-Hinweis (kein TODO-Platzhalter, keine „coming soon“-Prosa).
- **Akzeptanz (DOM):**
  - Höhen-Asserts: Top-Bar ≤ 52 px, Dock ≤ 56 px, freie Bühne ≥ 75 % Höhe (Screenshot-Beweis).
  - Exakt 1 Mute-Button im Baum (Zähl-Assert), Persistenz über Reload.
  - `Esc` schließt jeden geöffneten Drawer; deaktivierte Buttons tragen `aria-disabled` und einen ehrlichen Kurz-Hinweis; null TODO-/„coming soon“-Strings im DOM.

#### W6 · Planer-Ansichten: drei Tabs (`// @req REQ-GJ-60`)

- **Regeltext:** Der Drawer „Aufgaben“ besitzt drei Tabs: „Heute im Fokus“ mit Sortier-Buttons (hoch/runter) für freie Reihenfolge, „Vorrat“ als Backlog mit 1-Klick-Verschiebung nach Heute, „Erledigt“ als chronologisches Log (neueste oben). Der geschlossene Drawer blockiert die Bühne nicht.
- **Akzeptanz (DOM):**
  - Tab-Rollen (`role="tab"`/`tabpanel`) vollständig; aktiver Tab deutlich, Zustand persistiert.
  - Sortier-Buttons tauschen Positionen zweier Karten (DOM-Reihenfolge-Assert); Vorrat-Verschiebung benötigt exakt 1 Klick; Erledigt-Log streng chronologisch.

#### W7 · Aufgaben-CDM: Erstellen & Bearbeiten (`// @req REQ-GJ-61`)

- **Regeltext:** Aufgaben besitzen Titel, Kategorie (`Arbeit`, `Studium`, `Alltag`, `Projekt`) und Gewicht mit transparenter Belohnungsvorschau: `Kleiner Schritt` +30 Bauteile / +1 Energiezelle / +15 XP, `Standard` +75 / +2 / +40, `Großer Brocken` +180 / +4 / +100. Optionale Checklisten-Unterpunkte geben je +10 Bauteile und +5 XP. Optionale Tages-Routine: Die Aufgabe kehrt am nächsten Kalendertag automatisch in den Vorrat zurück — ohne Strafe bei Nicht-Erledigung. Jede Karte zeigt ihre exakten Bauteile-/Energiezellen-/XP-Werte vorab als Ganzzahlen.
- **Akzeptanz (DOM/Unit):**
  - Erstellen, Bearbeiten, Löschen (CRUD-Asserts inkl. Persistenz nach Reload).
  - Belohnungsvorschau: angezeigte Werte entsprechen exakt der Gewicht-Konfiguration und sind Ganzzahlen (Text-Assert, null Dezimalzeichen).
  - Routine-Aufgabe erscheint am Folgetag im Vorrat, ohne Verlust-, Strafe- oder Streak-Meldung.

#### W8 · Verbuchung & Feedback (`// @req REQ-GJ-62`)

- **Regeltext:** Das Abhaken von Unterpunkten und Aufgaben verbucht SOFORT Ressourcen und XP mit `Math.floor`, löst einen Audio-Cue (ausschließlich über das zentrale JamAudio-Mute-Gate; `calm` bleibt still) und Floating-Feedback aus (calm: stiller Textwechsel; balanced: sanftes Aufsteigen; vivid: volles Feedback) und aktualisiert Rang- und Kapitel-Logik. Leichter-Tag-Hook: `costWithLightDay()` halbiert heutige Spielkosten (Stationen, Expeditionen), Aufgabenerträge bleiben voll.
- **Akzeptanz (DOM/Unit):**
  - Unterpunkt-Check: Snapshot-Diff exakt +10 Bauteile und +5 XP ganzzahlig; Aufgaben-Abschluss entsprechend Gewichtskonfiguration inkl. Rang-Ertragsfaktor.
  - Rang-Aufstieg bei XP-Überschreitung (`xpForNextRank`), Kapitel-Meilenstein verbucht Bonus als Ganzzahl.
  - Sense-Asserts: calm ohne Audio-Puls und ohne Floating-Animation; balanced/vivid entsprechend DESIGN_SYSTEM; Mute blockiert jeden Cue.
  - `costWithLightDay()`: Station/Expedition-Kosten bei aktivem Leichtem Tag exakt halbiert (floor), Aufgabenerträge unverändert.

### 2. Startwerte-Tabelle (alle „Startwerte zum Ausprobieren“)

| Bereich | Startwert |
| --- | --- |
| Station-Upgrade-Kosten | `Math.floor(60 * Math.pow(1.55, lvl))` Bauteile je Stufe |
| Generator-Produktion | Stufe 0 = 0/min; ab Stufe 1: `Math.floor(12 * Math.pow(level, 1.35))` Bauteile/min |
| Rang-XP-Kurve | `xpForNextRank(r) = Math.floor(100 * Math.pow(r, 1.5))` (Rang 1–20) |
| Rang-Ertragsfaktor | `1 + 0,05 · (Rang − 1)` Bauteil-Ertrag pro Rang, Floor an Buchungsgrenze |
| Start-Energiezellen | 3 (sofortiger Expeditions-Einstieg) |
| Offline-Cap | 12 h |
| Leichter Tag | Faktor 0,5, ausschließlich Kosten-Halbierung; Erträge voll |
| Expeditions-Sockel | S1: Dock 0 · 1 Zelle · 20 s · S2: Dock 2 · 2 Zellen · 45 s · S3: Dock 4 · 3 Zellen · 90 s · S4: Dock 6 · 5 Zellen · 180 s |
| Werkbank-Freigaben | Rezept-Tiers: Stufe 1 Basis · 3 Fein · 5 Meister; Modul-Slots: Start 1 · Stufe 2: 2 · Stufe 4: 3 · Stufe 6: 4 |
| Sternenprojektor | +10 % seltene Fundstücke/Sternenstaub je Stufe; verkürztes Dachfenster-Intervall |

Forschungs-Knoten (Sternenstaub + Bauteile):

| Knoten | Sternenstaub | Bauteile | Effekt |
| --- | --- | --- | --- |
| 1 | 15 | 100 | +10 % Generator |
| 2 | 30 | 250 | −10 % Flugzeit |
| 3 | 60 | 600 | +5 % Aufgaben-Bauteile |
| 4 | 120 | 1500 | +2 h Offline-Cap |
| 5 | 240 | 4000 | +1 Modul-Slot |
| 6 | 480 | 10000 | +10 % Sternenstaub |

Relikte (Namen aus Iteration 6):

| Relikt | Effekt |
| --- | --- |
| Kupfer-Kompass | +10 % Expeditionsbeute |
| Bernstein-Prismenglas | +15 % Sternenstaub |
| Kleines Pflanzenterrarium | +1 Bauteil/min |
| Alte Sternenkarte | −15 % Dachfenster-Intervall |
| Messing-Uhrwerk | +2 h Offline-Cap |
| Wollplaid | +5 % Aufgaben-XP |
| Kapitel-5-Ehren-Relikt | +10 % Gesamt-Ertrag |

Module-Rezepte (je 2 Materialien; Schmiede folgt in Phase 2):

| Modul | Rezept |
| --- | --- |
| Kupfer-Regler | Kupferspule + Messing-Ritzel |
| Messing-Getriebe | Messing-Ritzel + Quarz-Kern |
| Resonanz-Spule | Kupferspule + Sternenglas |
| Quarz-Speicher | Quarz-Kern + Quarz-Kern |
| Magnet-Greifer | Kupferspule + Quarz-Kern |
| Sternen-Prisma | Sternenglas + Aether-Linse |
| Aether-Fokus | Aether-Linse + Quarz-Kern |
| Chrono-Kern | Aether-Linse + Messing-Ritzel |

Sektor-Beutewerte (Phase 2):

| Sektor | Bauteile | Materialien | Sternenstaub | Relikt-Chance |
| --- | --- | --- | --- | --- |
| S1 Trümmergürtel | 40–70 | Kupferspule 55 % / Messing-Ritzel 45 % | — | — |
| S2 Eisnebel-Station | 90–160 | Quarz-Kern / Sternenglas 50/50 | 1–3 | — |
| S3 Relais-Turm | 150–260 | Sternenglas 40 % / Aether-Linse 60 % | 2–5 | 10 % |
| S4 Tiefraum-Observatorium | 280–450 | Aether-Linse | 5–12 | 25 % |

### 3. Demolition/Keep-Map

**ENTFERNEN** (inkl. deren alter Tests: werkstatt, ausbauSystems, ausbauMigration u. a.):

- `engine/systems/werkstatt.ts`, `engine/systems/upgrades.ts`, `engine/systems/expeditions.ts`, `engine/systems/crates.ts`
- `engine/JamEngine.ts`
- `persistence/saveAdapter` (v2/v3-Lese- und Migrationspfade; ersetzt durch Save v4)
- `state/useJamSnapshot.ts`
- `ui/workshop/WorkshopHUD.tsx`, `ui/workshop/HotspotLayer.tsx`, `ui/workshop/RoomDressing.tsx`
- `ui/workshop/overlays/ProjectChooser`, `ui/workshop/overlays/ExpeditionChooser`, `ui/workshop/overlays/CrateReveal`, `ui/workshop/overlays/RelictShelf`, `ui/workshop/overlays/relictCopy`

**BEHALTEN + UMBETEN:**

- `WorkshopScene`/`Stage` (Platten, Okafor, Drohne, Sternfeld — Warmbild künftig über `generator >= 1` bzw. Kapitel 1 statt altem Phasen-Durchbruch).
- `layoutConstants` (Pane-Mathe; alte Hotspot-Konstanten raus).
- `fxScheduler` inkl. Test (V-2-Reanimation bleibt funktional).
- `ParticlePool` (einzig legaler Partikelweg, Sense-Gated).
- JamAudio-Zentrum (Mute persistiert; neue Cue-Namen für Aufgaben-Abschluss und Unterpunkt).
- `SensoryContext`, `plateRectToScreen`, die 7 PNG-Assets.

**Unberührt:** Die thesis-Fläche (`src/config`, BA-App) bleibt zu 100 % unberührt.

### 4. Hartregeln (unverhandelbar)

- `thesis`-Modus, `.env.local` und `src/config/designParameters.ts` bleiben zu 100 % unberührt (Gate: Playwright 15/15).
- Gesamter Code strikt in `src/gamejam/`.
- 0 Unicode-Emojis im gesamten Repository (Code, UI, Kommentare, Tests).
- Alle sichtbaren Zahlen sind `Math.floor`-Ganzzahlen; keine Fließkommazahlen im UI.
- NREF: kein Verfall, keine Strafe, keine Streaks; Routine-Rückkehr ohne Strafe; Offline ohne Verlust; Leichter Tag halbiert ausschließlich Kosten.
- Diese Sektion ist append-only; Nachträge erfolgen als neue Unterabschnitte, nie retrospektiv.

### 5. Abnahme (Definition of Done, aus User-Briefing)

- `tsc` 0 Fehler.
- `vitest src/gamejam` grün.
- Playwright Thesis 15/15.
- Emoji-Scan 0.
- Live-Flow (echter Lauf): Aufgabe mit 2 Unterpunkten anlegen → 1 Unterpunkt abhaken → Aufgabe erledigen → Bauteile/Energiezellen/XP steigen als Ganzzahlen; exakt 1 Audio-Button sichtbar; Top-Bar + Dock lassen mindestens 75 % der Bühne frei. Screenshot als Abnahme-Artefakt.

— Ende Phase 1 (Spec) —

## Phase 2 — Lebendige Buehne, Stationen & Expeditionen (REQ-GJ-63..70)

**Status:** SPEC BESCHLOSSEN 2026-12-17 · Autor: User-Briefing (Spec-Deputat Phase 2) · Umfang: PHASE 2/3 — lebendige Bühne, Stationen-Ausbau, Expeditions-Engine, Kisten-Zeremonie, Dachfenster-Signale, Offline-Modal, live Kapitel-Fortschritt.
**Fundament:** Baut ausschließlich auf dem Phase-1-Neubau auf (Save v4, Tick mit Akkumulator, `deriveBonuses`, `costWithLightDay`, Store mit `commit()`/Save-Scheduler, `chapterEvidence`/`chapterGrants` als Datenmodell, `OfflineReport`-Hook, `WerkstattPhase`). Bestandsbefund: Die Expeditions-Domain fehlt komplett — `useVentureSnapshot` führt keine Flug-/Kisten-Aktionen, `VentureState` keine Zeitstempel-, Pad- oder Journal-Felder; sie wird hier als Neubau auf v4 verankert (neue Felder additiv, Save-Version bleibt 4, ältere v4-Stände laden neutral befüllt). Der Dock trägt bereits die deaktivierten Platzhalter „Stationen“/„Expeditionen“ („Folgt in Phase 2“), die Top-Bar eine statische Kapitel-Anzeige — beide werden in Phase 2 lebendig. Schmiede sowie Forschung & Regal bleiben Phase 3 vorbehalten (Unterabschnitt 4). Alle genannten Assets existieren unter `public/gamejam/assets/`.

### 1. Werkpakete (je mit Regeltext, maschinenprüfbaren Akzeptanzkriterien und `@req`-Zuordnung)

#### W1 · Lebendige Bühne: Okafor, Drohne, Dachfenster & Hotspots (`// @req REQ-GJ-63`)

- **Regeltext:** Okafor wechselt regelmäßig zwischen Werkbank (`characters/okafor-at-bench-working.png`) und langsamem Gang über die Bühne (`characters/okafor-strolling-profile.png`, horizontal gespiegelt je Laufrichtung); die Takt-Werte liegen als Startwerte in `jamParameters`. Im `calm`-Modus bleibt Okafor ruhig an der Werkbank — null Positions- oder Spiegelungswechsel. Klick auf Okafor zeigt einen kurzen kontextabhängigen Werkstatt-Gedanken: mindestens 8 Varianten, Auswahl abhängig von Stations-Ständen, Expeditions-/Kisten-Zustand und Kapitel-1-Fortschritt; keine sofortige Wiederholung des zuletzt gezeigten Gedankens. Die Drohne (`props/drone-collector-hover.png`) steht dauerhaft geparkt auf der rechten Landeplattform, solange kein Flug läuft — `balanced`/`vivid` mit sanftem Schweben, `calm` statisch. Das Dachfenster zeigt `environment/starfield-deep-space.png` pane-exakt ohne schwarzen Balken — die bestehende Pane-Mathe (`layoutConstants`: `SKYLIGHT_PANES`, `plateRectToScreen`) bleibt beweisbar intakt (Regressionstest). Vier diegetische Hotspots (Werkbank, Generator, Okafor, Landeplattform): Hover UND Tastaturfokus erzeugen einen warmen Lichtsaum plus klares Label; Klick öffnet die passende Fläche — Werkbank -> Stationen-Drawer mit Fokus Werkbank-Karte, Generator -> Stationen-Drawer mit Fokus Generator-Karte, Okafor -> Gedanke, Landeplattform -> Expeditionen-Drawer. Die Bühne bleibt frei (keine Kasten-Wände, mindestens 75 % Höhe); verboten sind primitive Canvas-Figuren, -Gebäude und -Props — die Bühne zeigt ausschließlich die verifizierten PNG-Assets.
- **Akzeptanz (DOM/Unit):**
  - Okafor-Zustandsmaschine pendelt Werkbank und Gang; Spiegelung nur je Laufrichtung; `calm`-Assert: Werkbank-Pose statisch, null Bewegung.
  - Gedanke: mindestens 8 Varianten im Bestand; Kontextwahl berücksichtigt Expeditions-/Kisten-/ch1-Zustand; zwei aufeinanderfolgende Gedanken sind verschieden (Assert).
  - Drohne geparkt sichtbar, solange kein Flug läuft; Schweben ausschließlich in `balanced`/`vivid`; `calm` statisch.
  - Pane-Regressionstest: Dachfenster deckt die Glasscheiben flächendeckend, null schwarzer Balken (Layout-Assert gegen `layoutConstants` plus Screenshot-Beweis).
  - Hotspots: Lichtsaum + Label bei Hover und Tastaturfokus (Focus/aria-Assert); Klick-Routing auf den richtigen Drawer inklusive Fokus-Karte (DOM-Assert).
  - Null Kasten-Wand im DOM; Bühnenanteil mindestens 75 %; null primitive Canvas-Zeichenpfade (Asset-Audit).

#### W2 · Stationen-Panel: Dock-Tab aktiv, 4 Ausbau-Karten (`// @req REQ-GJ-64`)

- **Regeltext:** Der Dock-Tab „Stationen“ wird aktiv und ersetzt den bisherigen deaktivierten „Folgt in Phase 2“-Zustand; „Schmiede“ und „Forschung & Regal“ bleiben deaktiviert mit ehrlichem Kurz-Hinweis „Folgt in Phase 3“ (Phase-3-Exklusivität, KEINE halben Attrappen). Vier Karten (Generator, Drohnen-Dock, Werkbank, Sternenprojektor) zeigen: aktuelle Stufe (0–10), aktuellen Effekt, nächsten Effekt (bei Stufe 10 entfällt er) und ganzzahlige Bauteil-Kosten via `costWithLightDay`; bei aktivem Leichtem Tag trägt jede Kostenanzeige einen klaren Hinweis-Chip „Leichter Tag: Kosten halbiert“. Jede Karte besitzt einen Upgrade-Knopf — Ausbau nur mit ausreichend Bauteilen, andernfalls still deaktiviert (keine Ablehnungs-Prosa, keine Strafe). Erreicht der Generator Stufe 1: sofortiger warmer Raum (Platten-Blend auf `workshop-cutaway-warm.png`), die bestehende Kapitel-1-Verbuchung (+50 Bauteile, +2 Energiezellen) plus kurzes Audio-/Floating-Feedback — im `calm`-Modus ruhig, ohne Blitz.
- **Akzeptanz (DOM/Unit):**
  - Dock: „Stationen“ aktiv; „Schmiede“/„Forschung & Regal“ mit `aria-disabled` und „Folgt in Phase 3“; null „Folgt in Phase 2“-Strings im gesamten DOM.
  - Karten-Asserts: Stufe, aktueller + nächster Effekt und Kosten ganzzahlig (null Dezimalzeichen); Kosten = `costWithLightDay`(`floor(60 · 1,55^lvl)`); Leichter-Tag-Chip sichtbar genau dann, wenn aktiv.
  - Upgrade mit ausreichend Bauteilen: Snapshot-Diff exakt Kosten-Abzug und +1 Stufe; Idempotenz bei Maximalstufe; ohne ausreichend Bauteile: No-Op, Knopf still deaktiviert.
  - Generator 0 -> 1: Warmbild-Bindung über `WerkstattPhase.warmHome`, ch1-Buchung +50/+2 exakt einmal (Idempotenz-Assert), Feedback Sense-gated (calm: ruhig, kein Blitz).

#### W3 · Expeditions-Engine: Neubau auf v4 (`// @req REQ-GJ-65`)

- **Regeltext:** Der Dock-Tab „Expeditionen“ wird aktiv und öffnet einen Drawer mit vier Sektoren-Karten (Voraussetzungen, Zellen-Kosten via `costWithLightDay`, Flugzeit, freundliche Ablehnungsgründe). `startExpedition(sectorId)` prüft Preconditions und lehnt typisiert und freundlich ab: Dock-Stufe zu niedrig (Sektortabelle), Energiezellen kleiner als die via `costWithLightDay` halbierten Kosten (Leichter Tag), ein Flug läuft bereits, ein ungeöffnetes Kisten-Pad blockiert die Plattform — exakt EINE Kiste je Werkstatt. Energiezellen werden beim START abgezogen (nicht erst bei Rückkehr); die Drohne hebt sichtbar ab. Der Flug ist eine reine Zeitstempel-Domain (`launchedAtMs`/`etaMs`, effektives `etaMs` = Start + Basis · `flightTimeFactor` aus `deriveBonuses`): Ein Reload mitten im Flug ändert nichts; die Ankunft wird beim nächsten Tick oder Load erkannt und verarbeitet — kein Refund, kein Verdampfen. Bei Rückkehr landet die Drohne und platziert eine klickbare Fundkiste auf der Landeplattform (`cratePending`); der Dock-Tab „Expeditionen“ zeigt einen Indikator-Punkt. `openCrate` verbucht ATOMAR: Bauteile (Spanne aus der Sektortabelle, gefaltet mit `expeditionLootFactor`), Materialien (Chancen/IDs aus der Sektortabelle), Sternenstaub (Spanne, gefaltet mit `stardustFactor`), ggf. ein Relikt (Relikt-Chance aus der Sektortabelle plus `rareChanceBonus`; Restpool ohne Duplikate; leerer Pool -> Bauteile-Fallback) — die EINE Rundungsstelle sitzt an der Buchungsgrenze (LEKTION P3). Jede Ziehung landet in einem deterministischen Loot-Journal mit persistentem Seq-Zähler (reproduzierbar in Tests). Relikt-Erstantritt und Kapitel 2 „Erster Flug“ (Expedition abgeschlossen + Kiste geöffnet -> +1 Kupferspule, +1 Messing-Ritzel) laufen über den bestehenden `chapterGrants`-Spool und werden beim Kisten-Öffnen atomar materialisiert. KEIN Vorab-Spoiler: HUD/Top-Bar zeigen die Belohnung NICHT vor dem Öffnen — nur der Kisten-Marker existiert.
- **Akzeptanz (Unit):**
  - Precondition-Asserts je Typ (Dock-Stufe, Zellen, laufender Flug, belegtes Pad): typisierte, freundliche Ablehnungs-Rückgabe, null Zustandsänderung bei Ablehnung.
  - Zeitstempel-Persistenz: Reload-Szenario (Store-Neuaufbau) mitten im Flug erhält `launchedAtMs`/`etaMs` exakt; die Ankunft beim nächsten Tick/Load erhöht `chapterEvidence.expeditionsCompleted` und trägt den Sektor in `sectorsFlown` je einmal ein; kein Doppel-Start während des Flugs.
  - Zellen-Abzug beim Start exakt (Diff-Assert), inklusive Leichter-Tag-Halbierung (`floor`, mindestens 1).
  - `openCrate`: atomare Verbuchung aller Kanäle in EINER Transaktion (Bauteile, Material, Sternenstaub, Relikt, `cratesOpened`, ch2-Grant-Materialisierung); Doppel-Öffnen ist No-Op; das Pad wird frei.
  - Loot deterministisch: gleicher Seq-Zähler + gleicher Sektor -> gleiche Ziehung (Assert); Relikt nur aus dem Restpool, nie doppelt; leerer Pool -> Bauteile-Fallback gebucht.
  - DOM-Assert: vor dem Öffnen null Belohnungswerte in HUD/Top-Bar; nur der Kisten-Marker sichtbar.

#### W4 · Kisten-Zeremonie: UI am Fundort (`// @req REQ-GJ-66`)

- **Regeltext:** Das Kisten-Overlay erscheint am Fundort-Motiv auf der Bühne — kein Slotmachine-Zirkus: eine ruhige Deckel-Öffnung/Enthüllung (balanced ca. 500 ms, Dauer als Startwert `crateRevealDurationMs` in `jamParameters`), im `vivid`-Modus zusätzlich dezente Funken ausschließlich über den bestehenden `ParticlePool`-Pfad, im `calm`-Modus ohne Bewegung — das Ergebnis erscheint statisch. Danach Ergebnis-Klartext: Bauteile/Material/Sternenstaub/Relikt in Worten plus Icons; dazu Floating-Feedback und ein warmer Audio-Cue (nur über das zentrale JamAudio-Mute-Gate; `calm` bleibt still). Schließen entfernt die Kiste und gibt das Pad für den nächsten Flug frei. Kern: Die Verbuchung erfolgt ERST beim Öffnen — atomar mit der Enthüllungs-Transaktion.
- **Akzeptanz (DOM/Unit):**
  - Sense-Asserts: `calm` statisch ohne Bewegung und ohne Audio; `balanced` Enthüllung ca. 500 ms; `vivid` dezente Funken ausschließlich via `ParticlePool`; Mute blockiert jeden Cue.
  - Ergebnis-Klartext ganzzahlig (null Dezimalzeichen), Icons als SVG/Bild-Assets, null Emojis, null Quoten-Prosa.
  - Schließen: Kiste verschwindet, `cratePending` aufgehoben, folgender `startExpedition` möglich.

#### W5 · Dachfenster-Signale: Opt-in-Lichtblicke (`// @req REQ-GJ-67`)

- **Regeltext:** Periodisch zieht ein anklickbares Licht-Signal durchs Dachfenster — reines Opt-in: Ignorieren hat null Nachteil, kein Verfall, kein Verpassen-Rückstand. Erscheinen (Startwerte): Intervall-Basis 6 Minuten, Verkürzung 8 % je Sternenprojektor-Stufe (`signalIntervalReductionPerLevelPct`, bestehend), Minimum 40 % der Basis (`minSignalFactor`, bestehend); die neuen Keys `signalIntervalBaseMin`, `signalBasePartsMin`, `signalBasePartsMax`, `signalStardustPerProjectorLevel` liegen in `jamParameters`. Sichtbarkeit: `calm` stark gedämpft (still, kaum wahrnehmbar, KEINE Pflicht), `balanced`/`vivid` deutlich. Klick verbucht ganzzahlige Bonus-Bauteile (Ziehung in [12, 24]) plus — ab Sternenprojektor-Stufe 2 — zusätzlich Sternenstaub (+2 je Stufe über 1; bewusst flach, ohne weitere Ertrags-Multiplikatoren), mit Audio-Cue und Floating-Feedback (`calm` still, ohne Bewegung). Signale laufen nur bei sichtbarem Tab; bei Abwesenheit KEIN Nachziehen.
- **Akzeptanz (Unit/DOM):**
  - Intervall-Assert: effektives Intervall = Basis · max(`minSignalFactor`, 1 - (`signalIntervalReductionPerLevelPct` / 100) · Stufe); Projektoren-Stufen kürzen bis zum Minimum, nie darunter.
  - Bonus-Assert: Bauteile ganzzahlig in [12, 24]; Sternenstaub = (Stufe - 1) · `signalStardustPerProjectorLevel` ab Stufe 2, sonst 0; Verbuchung atomar (Diff-Assert).
  - Sichtbarkeits-Assert: unsichtbarer Tab erzeugt kein Signal; nach Wiederkehr wird KEIN Signal nachgeholt.
  - Sense-Asserts: `calm` still und ohne Bewegung; Mute blockiert jeden Cue.

#### W6 · Offline-Modal: sanfte Abholung (`// @req REQ-GJ-68`)

- **Regeltext:** Beim Laden nach Abwesenheit — nur wenn der Generator mindestens Stufe 1 besitzt — erscheint ein sanftes Modal mit der Abwesenheitsdauer in Menschen-Worten („Du warst 3 Std 12 Min weg“) und dem ganzzahligen Bauteil-Ertrag (Cap bleibt 12 h, `applyOfflineProgress` bleibt Basis); ein Klick auf „Abholen“ verbucht. Die Verbuchung ist idempotent: Der `OfflineReport` wird nach der Abholung geleert, Doppel-Buchung ausgeschlossen. Bei 0 Ertrag erscheint kein Modal.
- **Akzeptanz (Unit/DOM):**
  - Modal-Assert: nur sichtbar bei `partsGained > 0` und Generator-Stufe >= 1; Dauer-Wortlung ganzzahlig gerundete Minuten (Std/Min); 0 Ertrag -> kein Modal.
  - Abholung: exakt EINMALIGE Buchung (Doppelklick-Assert); Report danach null; Reload nach Abholung zeigt kein Modal.
  - Offline > 12 h bleibt auf Cap gestutzt (bestehender Offline-Test bleibt grün).

#### W7 · Kapitel-Fortschritt live in der Top-Bar (`// @req REQ-GJ-69`)

- **Regeltext:** Das Kapitel-Ziel in der Top-Bar zeigt das aktive Kapitel plus live Fortschritt: ch1 als Generator-Stufe (0/1), ch2 als Zwei-Schritte-Fortschritt (Expedition abgeschlossen / Kiste geöffnet), ch3–5 dezent als „Phase 3“ markiert — ehrlich, keine Attrappe, kein Fake-Fortschritt. Der Übergang ch1 -> ch2 geschieht automatisch nach der Verbuchung, ohne manuellen Schritt.
- **Akzeptanz (DOM/Unit):**
  - Live-Update: nach der Generator-1-Verbuchung zeigt die Leiste sofort Kapitel 2 samt Fortschritt 0/2 — ohne Reload, ohne Klick.
  - ch3–5 als „Phase 3“ markiert; null vorgetäuschter Fortschritt; Kapitel-Anzeige persistiert über Reload.

#### W8 · Gates & Abnahme (`// @req REQ-GJ-70`)

- **Regeltext (Gates):** Alle Werte ausschließlich in `jamParameters` (neue Keys tragen `// @req REQ-GJ-63..70`-Kommentare; Expeditions-Loot stammt unverändert aus der bestehenden Sektortabelle — nichts neu erfinden). `thesis`-Modus, `.env.local`, `src/config/designParameters.ts` und `playwright.full.config.ts` bleiben unberührt (Hash-Pflicht). Code ausschließlich in `src/gamejam/`. 0 Unicode-Emojis. Sichtbare Zahlen strikt `Math.floor`-Ganzzahlen. Die Bühne rendert ausschließlich die verifizierten PNG-Assets — keine primitiven Canvas-Figuren, -Gebäude, -Props. NREF-Verbote unverändert: kein Verfall, keine Strafe, keine Streaks; Signale sind Opt-in ohne Nachteil; Offline ohne Verlust. Diese Sektion ist append-only; Nachträge erfolgen als neue Unterabschnitte, nie retrospektiv.
- **Abnahme (Definition of Done):**
  - `tsc` 0 Fehler; `vitest src/gamejam` grün.
  - Playwright Thesis 15/15; `.env`-Hash unverändert.
  - Emoji-Scan 0 im UI-Code; Konsole/Pageerror 0/0.
  - 4 echte Screenshot-Flows: (1) Kaltstart — Notstrom-Raumbild, Drohne geparkt auf der Landeplattform, kein Balken; (2) Aufgabe erledigen -> Generator auf Stufe 1 -> warmer Raum + ch1-Verbuchung; (3) Expedition S1: Abflug -> 20 s -> wartende Kiste -> Öffnen -> Verbuchung erst nach Klick; (4) calm-vs-vivid-Vergleich desselben Zustands.
  - Exakt 1 Audio-Button im Baum; Top-Bar ≤ 52 px, Dock ≤ 56 px, Bühne frei (≥ 75 %).

### 2. Startwerte-Ergänzung (Signal-Werte als neue Keys; Loot aus bestehender Tabelle)

Neue Keys in `jamParameters` (alle „Startwerte zum Ausprobieren“; jeder neue Key trägt seinen `// @req`-Kommentar — Signal: REQ-GJ-67, Kisten-Enthüllung: REQ-GJ-66):

| Bereich | Key | Startwert |
| --- | --- | --- |
| Signal-Intervall | `signalIntervalBaseMin` | 6 (Minuten Basis) |
| Signal-Intervall | `signalIntervalReductionPerLevelPct` | 8 (% je Sternenprojektor-Stufe; bestehend, wird referenziert) |
| Signal-Intervall | `minSignalFactor` | 0,4 (Minimum 40 % der Basis; bestehend, wird referenziert) |
| Signal-Bauteil-Bonus | `signalBasePartsMin` / `signalBasePartsMax` | 12 / 24 (ganzzahlig, inklusive) |
| Signal-Sternenstaub | `signalStardustPerProjectorLevel` | 2 — ab Sternenprojektor-Stufe 2: (Stufe - 1) · 2 |
| Kisten-Enthüllung | `crateRevealDurationMs` | 500 (`balanced`; `calm` statisch, `vivid` zusätzlich Funken via `ParticlePool`) |

Expeditions-Loot: unverändert aus der bestehenden Phase-1-Sektortabelle (`sectors` in `jamParameters`, siehe Phase-1-Startwerte-Tabelle) — Bauteil-Spannen, Material-Chancen/IDs, Sternenstaub-Spannen, Relikt-Chancen. Nichts davon wird neu erfunden; Phase 2 liest nur.

### 3. Keep/Lernen-Block

**KEEP (bleiben Basis, Funktion unangetastet):**

- `layoutConstants` samt Pane-Mathe (`SKYLIGHT_PANES`, `plateRectToScreen`) — pane-exaktes Dachfenster, mit Regressionstest.
- `ParticlePool` (einziger legaler Partikelweg, Sense-gated) und `fxScheduler` inklusive Test.
- JamAudio-Zentrum (Mute persistiert; neue Cue-Namen für Expedition, Kiste, Signal).
- `costWithLightDay` (halbiert ausschließlich Kosten: Stationen UND Expeditions-Zellen; Erträge voll).
- `deriveBonuses` (einzige Bonus-Funktion: `flightTimeFactor`, `expeditionLootFactor`, `stardustFactor`, `rareChanceBonus`, Offline-Cap; kein Modul rechnet selbst).
- Store-Architektur aus `useVentureSnapshot` (`commit()`, Save-Scheduler, EIN Ticker, `windowTokenOwner`); Expeditions-Aktionen werden als neue reine Domain-Funktionen plus Store-Aktionen ergänzt.

**LERNEN (LEKTIONEN P1–P4 aus Iteration 6, in Phase 2 weitergetragen):**

- P1 — keine Lost-Update-Flushes: Buchungen laufen über `commit()` mit Save-Debounce und sofortigem Flush bei `pagehide`/`visibilitychange`.
- P2 — keine Doppel-Credits: exakt EIN Ticker/Listener-Token pro Seite; die Kiste wird genau einmal geöffnet und genau einmal verbucht.
- P3 — atomare Buchungen: `openCrate` verbucht Loot, Evidence und ch2-Grant-Materialisierung in EINER Transaktion; Faktoren intern Float, EINE Rundungsstelle an der Buchungsgrenze.
- P4 — deterministisches Journal: persistenter Seq-Zähler macht jede Loot-Ziehung reproduzierbar; Zeitstempel-Flüge verdampfen oder refundieren nie.

### 4. Phase-3-Reservat

- „Schmiede“ und „Forschung & Regal“ bleiben dezent deaktiviert mit ehrlichem Kurz-Hinweis „Folgt in Phase 3“.
- KEINE halben UIs: kein Inventar-Vorschau-Drawer, keine Rezept-Attrappen, keine Forschungs-Platzhalter, keine Modul-Slot-Prosa.
- Phase 2 verbucht Materialien und Relikte dennoch in die bestehenden v4-Felder (`inventory`, `relics`, `chapterGrants`) — Phase 3 kann dann unverändert andocken.

— Ende Phase 2 (Spec) —

---

## Phase 3 — Schmiede, Ausrüstung, Forschung & Relikt-Regal (REQ-GJ-71..78)

**Status:** SPEC BESCHLOSSEN 2026-12-17 · Autor: User-Briefing (Spec-Deputat Phase 3) · Umfang: PHASE 3/3 — Schmiede & Materialwirtschaft, Modul-Slots, Derived-Aggregation, Forschung, Relikt-Regal, Kapitel-Gates 3–5, Rang-/Kapitel-Banner, Live-Stat-Vertrag.
**Fundament:** Baut ausschließlich auf Phase 1+2 auf (Save v4 additiv, `deriveBonuses` als einzige Bonusfunktion, `costWithLightDay`, Store-`commit()`-Architektur, Loot-Journal mit Seq-Zähler, `chapterEvidence`/`chapterGrants`, `sectorFlown`-Journal). Bestandsbefund: Die Dock-Tabs „Schmiede" und „Forschung & Regal" sind weiterhin deaktiviert („Folgt in Phase 3") und werden hier lebendig. ALLE reservierten Phase-1-Konfigurationswerte (Materialien, Modul-Rezepte, Forschungsknoten, Relikte, Kapitel, Werkbank-Freigaben) werden referenziert — nie dupliziert, nie neu nummeriert.

### 0. Reserve-Alignment (PFLICHTSCHRIFT 0 — gelesen: `src/gamejam/config/jamParameters.ts`, READ-ONLY)

| Reservat (jamParameters, bestehend) | Reservierte Werte | Umgang in Phase 3 |
| --- | --- | --- |
| `materials` (5 IDs) | `kupferspule`, `messingRitzel`, `quarzKern`, `sternenglas`, `aetherLinse` | Referenz; Quellen-Tabelle in W1 zitiert die `sectors`-Chancen, nichts neu erfunden |
| `modules` (8 Rezepte + Effekte) | u. a. `['quarzKern','quarzKern']` beim `quarzSpeicher` | Referenz; Bauteil-Kosten/Xp FEHLEN im Reservat → als Soll-Werte NEU definiert (`forge.*`, §2) |
| `stations.workbench` | `recipeTierLevels [1,3,5]`, `moduleSlotsByLevel {1:1, 2:2, 4:3, 6:4}` | Kanonische Slot-Basislinie (W2); Tier-Gatter für Rezepte (W1) |
| `researchNodes` 1–6 | Fixkosten 15/30/60/120/240/480 Sternenstaub + 100/250/600/1500/4000/10000 Bauteile; Effekte +10 % Gen, −10 % Flug, +5 % Aufgaben, +2 h Cap, +1 Slot, +10 % Sternenstaub | Zahlen UNVERÄNDERT; nur die sechs vorgegebenen NAMEN werden zugeordnet (Tabelle W4) |
| `relics` | 6 Regal-Relikte + `ehrenRelikt` (`honorary: true`, `totalYieldPct: 10`) | Fundquellen-Zuordnung neu (Affinität, W5); Ehren-Relikt bleibt exklusiv Kapitel-5-Grant |
| `sectors` | Material-Chancen; `relicChancePct` S3 = 10 %, S4 = 25 % | Referenz; Draw-Mathe aus Phase 2 (Restpool, Seq-Journal) unangetastet |
| `chapters[2..4]` | Bedingungen + Boni wörtlich | Exakt die Gates ch3/ch4/ch5 (W6); Boni werden 1:1 ausbezahlt |
| `xpForNextRank(r) = floor(100 · r^1.5)` | Rang-Schwelle | Banner-Trigger referenziert sie, ändert sie nie (W7) |
| `lighterDay.costFactor = 0,5` | halbiert Kosten | Scope-Erweiterung dokumentiert: ab Phase 3 auch Schmiede- und Forschungs-BAUTEILKosten; Erträge voll |
| `offline.capHours = 12` | Cap-Basis | Flat-Basis im Cap-Kanal (W3) |
| `saveFormat.version = 4` | v4 | Bleibt 4; additive Felder (§3), Neutral-Befüllung wie Phase 2 |

**Konflikte (alle gelöst):**
1. **Slot-Doppelfreischaltung** (Werkbank-Stufen vs. Kapitel-4-Bonus `bonusModuleSlots: 1` vs. Forschungsknoten 5 `moduleSlots: 1`): Kanonische Regel in W2 — additive Beschleuniger auf EIN Konto, hart gedeckelt auf 4.
2. **Forschungs-Namen ↔ reservierte Effekte:** Zuordnung so, dass Name und reservierter Effekt tragfähig zusammenpassen (Tabelle W4); Zahlen bleiben unberührt.
3. **„Kalibrierung"-Sprachsperre** (Iter-5/6-Hartregel) vs. vorgegebenem Knotennamen „Basis-Kalibrierung": Das Nutzerbriefing rangiert über Alt-Beschlüssen (SOUL-Rangfolge 1). Die Sperre wird für diesen EINEN Eigennamen aufgehoben; im UI bleibt das Wort auf den Knotennamen beschränkt — keine leistungsadaptive Lesart (der Knoten kalibriert einen Generator, nie den Nutzer).
4. **`quarzSpeicher`-Rezept** `['quarzKern','quarzKern']`: Multimengen-Semantik — das Rezept verbraucht ZWEI Quarz-Kerne (W1).
5. **Relikt-Fundquellen** vs. Phase-2-globalem Restpool: Affinitäts-Draw als additive Verfeinerung ohne Änderung der Phase-2-Invarianten (Restpool ohne Duplikate, Bauteile-Fallback, Seq-Determinismus) — W5.

### 1. Werkpakete (je mit Regeltext, maschinenprüfbaren Akzeptanzkriterien und `@req`-Zuordnung)

#### W1 · Schmiede & Materialwirtschaft (`// @req REQ-GJ-71`)

- **Regeltext:** Der Dock-Tab „Schmiede" wird aktiv. Die Materialwirtschaft liest ausschließlich das bestehende v4-Feld `inventory`; die fünf Materialien haben folgende Quellen (zitieren `sectors`, keine neuen Wege): Kupferspule ← S1 (55 %), Messing-Ritzel ← S1 (45 %), Quarz-Kern ← S2 (50 %), Sternenglas ← S2 (50 %) und S3 (40 %), Aether-Linse ← S3 (60 %) und S4 (100 %). Dachfenster-Signale liefern bewusst KEINE Materialien. Die acht Rezepte sind exakt die reservierten `modules` (je 2 Zutaten, reihenfolgeunabhängig); Tier-Zuordnung als Soll-Wert: Basis (Werkbank-Stufe 1) = Kupfer-Regler, Messing-Getriebee, Resonanz-Spule · Fein (Stufe 3) = Quarz-Speicher, Magnet-Greifer, Sternen-Prisma · Meister (Stufe 5) = Aether-Fokus, Chrono-Kern. `craftModule(matA, matB)` validiert VOR jeder Mutation: Ist die Kombination (in beliebiger Reihenfolge) kein Rezept oder reicht die Werkbank-Stufe nicht, kostet der Versuch exakt 0 — null Zustandsdiff — und Okafor gibt einen freundlichen, warmen Ein-Satz-Hinweis (Eigenhint-Pool, mindestens 4 Varianten, kein Sofort-Repeat; NREF: ein Fehlversuch bestraft nie). Ein gültiges Schmieden bucht ATOMAR in EINER `commit()`-Transaktion: Materialverbrauch gemäß Rezept-Multimenge (`quarzSpeicher` verbraucht zwei Quarz-Kerne), Bauteilkosten je Tier (Soll: 60 / 140 / 320) via `costWithLightDay` — Leichter-Tag-Faktor 0,5 auf Bauteile, `floor`, Minimum 1 —, das Modul wandert ins Inventar (`modulesOwned +1`), XP werden gebucht (Soll: 20 / 50 / 120, mit `xpPct`-Faktor, `floor` an der Buchungsgrenze) und die ch3-Evidenz `moduleForged` wird gesetzt. Energiezellen werden beim Schmieden NICHT verbraucht.
- **Akzeptanz (Unit/DOM):**
  - Reihenfolge-Unabhängigkeit: `craftModule(a, b)` und `craftModule(b, a)` erzeugen byte-identische Ergebnisse (Diff-Assert).
  - Fehlrezept: null Diff auf Bauteilen, Materialien, XP, Evidenz; Okafor-Hinweis im DOM; unbegrenzt wiederholbar ohne jede Strafe.
  - Atomarität: erfolgreicher Craft ist EINE Transaktion (Commit-Assert); kein teilweiser Verbrauch bei irgendeinem Fehlerpfad.
  - Leichter Tag: Bauteilkosten exakt `max(1, floor(Tier · 0,5))`; Materialverbrauch und XP ungeschmälert.
  - `quarzSpeicher`: Bestands-Diff exakt −2 `quarzKern`, −0 sonst (Multimengen-Assert).
  - Tier-Gate: Werkbank unter Stufe 3 blockiert Fein-/Meister-Rezepte freundlich, null Diff.
  - XP- und Evidenz-Assert: XP ganzzahlig gemäß Tier-Tabelle; `chapterEvidence.moduleForged` genau einmalig `true`.

#### W2 · Modul-Slots & Ausrüsten (`// @req REQ-GJ-72`)

- **Regeltext:** Es gibt genau 4 Modul-Slots. Kanonische Freischaltregel (EINE Wahrheit, ausschließlich über `jamParameters`): Basisschiene ist ausschließlich `moduleSlotsByLevel` (Werkbank-Stufe); Forschungsknoten 5 (+1) und der Kapitel-4-Bonus (+1) wirken als Beschleuniger auf DEMSELBEN Konto: `effektiveSlots = min(4, slotsAusWerkbankStufe + forschungsBonus + kapitelBonus)`. Es existiert kein zweites Slot-System; der Cap 4 verhindert Überzähligkeit, und die Werkbank-Schiene „holt nie doppelt nach", was ein Beschleuniger bereits vorarbeitete. `equipModule(slotIdx, moduleId)` verlangt: `slotIdx ∈ [0, 3]`, Modul im Besitz (`modulesOwned ≥ 1`), Modul NICHT bereits in einem anderen Slot ausgerüstet (kein Doppelequip desselben Moduls). Ein Tausch auf belegtem Slot ersetzt das Equip atomar: das alte Modul wandert zurück ins Inventar (+1), das neue verlässt es (−1). `unequipModule(slotIdx)` legt das Modul zurück ins Inventar und lässt den Slot leer. Die Ausrüstungsleiste (4 Steckplätze) sitzt in der Schmiede-Fläche unter der Werkbank-Karte; Bedienung per Drag-and-Drop UND vollwertiger Klick-/Tastatur-Kette (§4).
- **Akzeptanz (Unit/DOM):**
  - Slot-Freischaltung: Werkbank 1/2/4/6 → 1/2/3/4 Basisslots; Beschleuniger erhöhen früher, Cap 4 hart (Tabellen-Assert).
  - Doppelequip: zweiter Equip-Versuch desselben Moduls wird freundlich abgelehnt, null Diff.
  - Tausch: Inventar-Diff exakt `alt +1, neu −1`; Slot-Inhalt wechselt in EINER Transaktion.
  - Unequip: Slot leer, Inventar +1; Wiederholung ist No-Op.
  - Reload restore: `equippedModules` persistiert und restauriert die Slots exakt (Save-Assert).

#### W3 · Derived-Aggregation (`// @req REQ-GJ-73`)

- **Regeltext:** `derived.ts` bleibt DIE einzige Bonusfunktion (Phase-1-Vertrag); die bestehenden Kanäle (`flightTimeFactor`, `expeditionLootFactor`, `stardustFactor`, `rareChanceBonus`, Offline-Cap) werden in ihrer Quelle erweitert, es kommt kein zweites Rechzentrum hinzu. Formelrahmen: Prozentkanäle summieren sich je Klasse zu `S_k = Σ pᵢ/100` und wirken multiplikativ als `(1 + S_k)` auf den Basiswert; Flachkanäle addieren absolute Beträge; Reduktionsketten multiplizieren `(1 − pᵢ/100)` mit hartem Boden; `totalYieldPct` ist der LETZTE Faktor auf positiven Buchungen; intern wird float gerechnet und es gibt GENAU EINE Rundungsstelle (`Math.floor`) an der Buchungsgrenze (LEKTION P3). Kanäle und Quellen: Generator-% = aktive Module (`generatorPct`) + Forschung (`generatorPct`) auf `generatorPartsPerMin`; Aufgaben-% = Module + Forschung (`taskPartsPct`) auf Aufgaben-Bauteile; Sternenstaub-% = Module + Relikte + Forschung (`stardustPct`); XP-% = Module (`xpPct`) vereint mit dem Wollplaid (`taskXpPct`) — Vereinheitlichung auf alle XP-Buchungen, großzügige Lesart, dokumentiert; Flugzeit-% = Module + Forschung (`flightTimePct`) multiplikativ mit Boden 0,5 (konsistent zur Dock-Untergrenze); Offline-Cap = 12 h + Module + Forschung + Uhrwerk-Relikt (Flat-Stunden); Bonus-Material/Flug = Module (`bonusMaterialPerFlight`, Flat); Terrarium-`partsPerMin` (+1) wird NACH der Prozentstufe addiert; Kompass-`expeditionLootPct` multipliziert Flug-Bauteile und erhöht Material-Chancen additiv um Prozentpunkte (Cap 100 %); Sternkarten-`skylightIntervalPct` verkürzt das Signal-Intervall GEMEINSAM mit der Projektor-Verkürzung unter Beachtung von `minSignalFactor` 0,4; Ehren-Relikt `totalYieldPct` multipliziert zuletzt.
- **Akzeptanz (Unit):**
  - Je Kanal ein Quellen-Assert (Modul aktiv/inaktiv, Forschung ja/nein, Relikt ja/nein) mit exaktem Sollwert.
  - Reihenfolge-Assert: Prozent → Flachzusätze → totalYield → floor; Zwischenschritte rundungsfrei (float-Audit).
  - Flugzeit-Boden: extreme Stapelung unterschreitet Faktor 0,5 nie (Boundary-Assert).
  - Determinismus: gleicher Zustand → bitgleiches Boni-Objekt; Funktion ohne Seiteneffekte.
  - UI-Fremdrechnung verboten: Import-Audit — kein UI-Modul multipliziert Boni selbst (GJ-78 liest nur).

#### W4 · Forschung (`// @req REQ-GJ-74`)

- **Regeltext:** Der Dock-Tab „Forschung & Regal" wird aktiv; links die 6 Forschungsknoten, rechts das Relikt-Regal (W5). Die reservierten Kosten und Effekte der `researchNodes` gelten unverändert; die vorgegebenen Namen werden so zugeordnet: Knoten 1 „Basis-Kalibrierung" (+10 % Generator) · Knoten 2 „Schnellstart-Rampe" (−10 % Flugzeit) · Knoten 3 „Aufgaben-Synergie" (+5 % Aufgaben-Bauteile) · Knoten 4 „Zweiter Laderaum" (+2 h Offline-Cap) · Knoten 5 „Meister-Schmiede" (+1 Modul-Slot) · Knoten 6 „Tiefraum-Antenne" (+10 % Sternenstaub). Abhängigkeitsgraph: 1 wurzelt frei; 2 ← 1; 3 ← 1; 4 ← 2 ∧ 3; 5 ← 4; 6 ← 5. Kosten: Bauteile via `costWithLightDay` (Faktor 0,5, `floor`, Minimum 1); Sternenstaub bleibt UNVERÄNDERT voll — Festlegung: der Sternenstaub-Anteil folgt exakt den reservierten Werten, es gibt keinen zusätzlichen Rabatt und keinen Mix; Sternenstaub bleibt die seltene, preisstabile Achse. Abschluss ist ATOMAR (Dep-Check, Kostenabzug, `researchCompleted.append(id)`) und wirkt SOFORT: der nächste `derived`-Aufruf reflektiert den Effekt ohne Restart. Sondermechanik „Aufgaben-Zähler" (an Knoten 3 „Aufgaben-Synergie" als additive Klarstellung des reservierten Effekts): ein persistenter, monoton wachsender Zähler (`taskCellCycleCount`) erhöht sich bei JEDEM echten Aufgaben-Abschluss; ist der Zähler modulo 3 === 0, zahlt der Abschluss zusätzlich +1 Bonus-Energiezelle (eigene Floating-Zeile, bernsteinfarben in balanced/vivid). Der Zähler wird nie zurückgesetzt und überlebt Reload (Stand 2 gespeichert + 1 neuer Abschluss = Zahlung).
- **Akzeptanz (Unit/DOM):**
  - Dep-Assert: Knoten ohne erfüllte Voraussetzungen ist freundlich abgelehnt (typisierte Rückgabe), null Diff.
  - Kosten-Assert: Bauteile exakt `max(1, floor(reserviert · 0,5))` bei Leichtem Tag, sonst exakt reserviert; Sternenstaub exakt reserviert.
  - Sofortwirksamkeit: direkt nach Abschluss spiegelt der nächste `derived`-Aufruf den Effekt (Diff-Assert ohne Tick-Wartezeit).
  - Zellen-Zyklus: Abschlüsse 1/2 zahlen keine Bonuszelle, Abschluss 3 zahlt exakt +1; Zähler persistiert über Reload; 6. Abschluss zahlt erneut (modulo-Assert).
  - Graph-Assert: 4 erfordert sowohl 2 ALS AUCH 3; Reihenfolge 2-dann-3 und 3-dann-2 führen beide zur Freigabe.

#### W5 · Relikt-Regal (`// @req REQ-GJ-75`)

- **Regeltext:** Das Regal zeigt die 6 permanenten Sammelrelikte aus Kisten mit Name, Herkunftszeile und Effekt; unerworbene Plätze erscheinen als Silhouette ohne Defizit-Zähler (Iter-3-Auflage 4 bleibt). Konkrete Fundquellen (Affinitäts-Zuordnung, Soll-Wert `relicHomeSector`): S3 Relais-Turm (Relikt-Chance 10 %) → Kupfer-Kompass, Bernstein-Prismenglas, Kleines Pflanzenterrarium · S4 Tiefraum-Observatorium (25 %) → Alte Sternenkarte, Messing-Uhrwerk, Wollplaid. Draw-Verfeinerung innerhalb der bestehenden Phase-2-Mathe: bei einem Relikt-Treffen wird bevorzugt uniform aus den unerworbenen Relikten der Herkunfts-Sektors gezogen; ist dieser Teilpool leer, aus dem Restpool; ist der gesamte Pool leer → Bauteile-Fallback (Konvention unverändert). Determinismus bleibt beim Seq-Journal. Alle 6 wirken PERMANENT und ausschließlich über `derived.ts` (Kanäle siehe W3); es existiert kein Codepfad, der ein Relikt verliert, abbaut oder zurücksetzt (NREF: kein Verfall). Das Kapitel-5-Ehren-Relikt ist KEIN Beuteweg: es erscheint nie in einem Loot-Pool (`honorary: true`), wird ausschließlich durch die atomare Kapitel-5-Auszahlung verliehen (W6) und wirkt als +10 % Gesamt-Ertrag (`totalYieldPct`) dauerhaft; nach einmaliger Verleihung ist sein permanenter Bestand garantiert — weder Doppel-Grant noch Verlust sind möglich.
- **Akzeptanz (Unit/DOM):**
  - Affinität: S3-Kiste bevorzugt S3-Pool (statistischer Assert über Seeds: erste Ziehungen stammen aus dem Heimatpool, solange er nicht leer ist).
  - Pool-Hygiene: kein Relikt je zweimal; erschöpfter Heimatpool fällt in den Restpool; erschöpfter Gesamtpool → Bauteile-Fallback.
  - Permanenz: nach Erwerb ändert kein Aktionspfad den Reliktbestand negativ (Diff-Assert über Aktionsmatrix).
  - Ehren-Relikt: null Occurrence in Loot-Ziehungen über 1000 seeded Flüge; Grant ausschließlich via ch5 (Idempotenz-Assert).
  - Regal-DOM: Name + Herkunftszeile + Effekt lesbar; Silhouetten ohne „X von Y".

#### W6 · Kapitel-Gates 3/4/5 (`// @req REQ-GJ-76`)

- **Regeltext:** Die Gates evaluieren LAZY an Aktions- und Tick-Grenzen aus dem Domänenzustand: **ch3** = `chapterEvidence.moduleForged` UND `chapterEvidence.moduleEquipped` (Modul geschmiedet UND ausgerüstet) → Bonus exakt reserviert: +100 Bauteile, +5 Sternenstaub. **ch4** = mindestens 1 abgeschlossenes Forschungsknoten-Element UND `s2 ∈ sectorsFlown` (erste Forschung abgeschlossen UND Sektor 2 angeflogen) → +1 Modul-Slot (auf das Beschleuniger-Konto, W2) und +15 Sternenstaub. **ch5** = mindestens 3 AKTIVE Modul-Slots UND alle 4 Stationen (Generator, Drohnen-Dock, Werkbank, Sternenprojektor) auf Stufe ≥ 3 → `unlockSector: s4` und Verleih des Ehren-Relikts. Jede Auszahlung ist ATOMAR und idempotent: Der Paid-Flag (`chapterBonusPaid.append(chapterId)`) wird im SELBEN `commit()` gesetzt wie die Bonusbuchung; Evaluierung prüft den Flag VOR der Bedingung. Schwankt der Gate-Zustand später (z. B. Modul wird wieder ausgerüstet, Stationen bleiben), bleibt die Zahlung bestehen — gezahlt bleibt gezahlt; kein Entzug, keine Wiederholung, keine Nachzahlungsdramatik (NREF). Die Top-Bar erweitert die Phase-2-Anzeige: ch3/ch4/ch5 zeigen live ihren Zwei-Schritte-Fortschritt (ehrlich, ohne Attrappe, ohne Drucksprache).
- **Akzeptanz (Unit/DOM):**
  - Gate-Assert je Kapitel: Bedingung exakt wie spezifiziert (Und-Verknüpfungen, Schwellen 3/≥3).
  - Idempotenz: Oscillationstest — Gate erfüllt → Zahlung → Bedingung bricht zusammen → Gate erfüllt erneut: exakt EINE Zahlung je Kapitel über den gesamten Lauf (Diff-Assert).
  - Atomarität: Bonus und Paid-Flag in EINEM Commit (kein Crash-Fenster mit Bonus-ohne-Flag).
  - Top-Bar: Fortschritt live ohne Reload; ch5 zeigt Stationen- und Slot-Anteil getrennt lesbar.

#### W7 · Rang-Aufstiegs- & Kapitel-Banner (`// @req REQ-GJ-77`)

- **Regeltext:** Dezentes Overlay-Banner (Karte in der `#1A2234`-Familie, 1-px-Slate-Rand, Titel + genau 1 Satz + ggf. Bonus-Zeile) bei zwei Trigger-Klassen: Rang-Aufstieg (XP-Buchung überschreitet die UNVERÄNDERTE Schwelle `xpForNextRank(r) = floor(100 · r^1.5)`) mit Key `rang:{neuerRang}` und Kapitelabschluss (W6) mit Key `kapitel:{id}`. Verhalten: ESC schließt (plus Close-Button), Fokus landet auf der Karte und kehrt nach dem Schließen zum Auslöser zurück; mehrere anstehende Keys queuern sequenziell — je ein ruhiger Blick, kein Stapel-Pop. Der dismissed-Status (`bannerDismissedKeys`) persistiert; derselbe Key poppt NIE erneut, auch nicht nach Reload. Im `SensoryContext calm` erscheint das Banner OHNE Bewegung, OHNE Partikel, OHNE Ton — eine statische Karte; `balanced` faded sanft (0,25 s); `vivid` ergibt lediglich einen dezenten Glanzsaum, keinen Partikelburst (das Banner ist Information, kein Feuerwerk).
- **Akzeptanz (DOM/Unit):**
  - Trigger-Assert: Rang-Sprung erzeugt genau den Key `rang:{r+1}`; ch-Abschluss erzeugt `kapitel:{id}`; Queue verarbeitet nacheinander.
  - Persistenz: dismissed Key überlebt Reload; Repopup-Assert über 3 Reloads negativ.
  - ESC/Close: Karte schließt, Fokus-Rückgabe zum Auslöser (Focus-Assert).
  - Sense-Asserts: calm statisch, still, null Partikel; balanced 0,25-s-Fade; vivid ohne Burst (Pixel-Diff-Grenzassert).

#### W8 · Live-Stat-UI-Vertrag (`// @req REQ-GJ-78`)

- **Regeltext:** Ein Übersichtsblock „Aktive Boni" (kopfstehend im Drawer „Forschung & Regal") zeigt alle aktiven Gesamtboni in sechs Zeilen: Generator %, Flugzeit % (als Netto-Reduktion), Aufgaben-Bauteile %, Sternenstaub %, XP %, Offline-Cap in Stunden (inkl. der 12-h-Basis). DATENQUELLE EXKLUSIV `derived.ts` — der Selector liest das derived-Objekt, kein UI-Modul rechnet oder mischt selbst (Import-Audit). Anzeige ausschließlich via `Math.floor` als Ganzzahlen ohne Dezimalzeichen; KEINE `[n]`-Bracket-Badges, keine Zahlenreihen-Kacheln (Iter-6-Verbot bleibt); jede Zeile erklärt ihre Formel in ≤ 1 Hover (Transparenzpflicht). Die Werte aktualisieren live nach jeder Buchung, ohne Reload.
- **Akzeptanz (DOM/Unit):**
  - Wert-Assert: DOM-Text === `Math.floor(erwarteter Gesamtwert)` je Zeile, nach Modul-Equip, Forschungsabschluss und Relikt-Erwerb je aktualisiert.
  - Quellen-Audit: Grep — die Stats-Fläche importiert Bonuszahlen ausschließlich aus dem derived-Selector.
  - Badging-Audit: null Bracket-Muster (`[5][3][1]`) im neuen DOM; null Dezimalzeichen.
  - Hover-Transparenz: jede Zeile erreicht Formel/Klartext in ≤ 1 Hover (Audit-Liste im PR).

### 2. Startwerte-Ergänzung (NEUE Soll-Keys in `jamParameters`; jeder trägt `// @req REQ-GJ-7x`)

| Bereich | Key | Soll-Wert |
| --- | --- | --- |
| Schmiede-Bauteilkosten | `forge.tierPartsCost` | `{ 1: 60, 3: 140, 5: 320 }` (je Rezept-Tier) |
| Schmiede-XP | `forge.craftXp` | `{ 1: 20, 3: 50, 5: 120 }` |
| Fehlrezept-Hinweis | `forge.okaforHintVariantMin` | 4 (Varianten, kein Sofort-Repeat) |
| Bonus-Energiezelle | `research.taskCellEvery` / `research.taskCellBonus` | 3 / 1 (jede 3. Aufgabe +1 Zelle) |
| Relikt-Heimat | `relicHomeSector` | `{ kupferKompass: 's3', bernsteinPrisma: 's3', pflanzenterrarium: 's3', sternenkarte: 's4', uhrwerk: 's4', plaid: 's4' }` |
| Banner-Fade | `banner.fadeMsBalanced` | 250 (`calm` 0 Bewegung; `vivid` Glanzsaum ohne Burst) |
| Slot-Cap | `moduleSlotsHardCap` | 4 (kanonische Deckelung der additiven Beschleuniger) |

Referenziert, NICHT neu gesetzt: alle `materials`-, `modules`-, `researchNodes`-, `relics`-, `chapters`-, `sectors`-, `workbench`-Werte sowie `xpForNextRank`, `lighterDay.costFactor`, `offline.capHours`, `minSignalFactor`.

### 3. Save-Schema-Addon (gamejam.venture.v4 — additiv, Version bleibt 4)

Normalize-Befüllung wie in Phase 2: fehlende Felder erhalten ihre Defaults, Alt-v4-Stände laden neutral weiter, nichts wird verworfen oder gelöscht.

| Feld | Typ | Default |
| --- | --- | --- |
| `modulesOwned` | `Partial<Record<ModuleId, number>>` | `{}` |
| `equippedModules` | `(ModuleId \| null)[]`, Länge exakt 4 | `[null, null, null, null]` |
| `researchCompleted` | `number[]` (Knoten-IDs, aufsteigend) | `[]` |
| `taskCellCycleCount` | `number ≥ 0` (monoton, nie resettiert) | `0` |
| `chapterBonusPaid` | `number[]` (Kapitel-IDs mit materiell gezahltem Bonus) | `[]` |
| `bannerDismissedKeys` | `string[]` | `[]` |

Explizit NICHT dupliziert (existieren bereits aus Phase 1/2): `inventory` (Materialbestand), `relics` (Regal-Bestand), `chapterEvidence`, `sectorsFlown`, Loot-Journal mit Seq-Zähler.

### 4. Barrierefreiheit (bindend)

- Drag-and-Drop (Inventar → Slot, Slot → Slot) besitzt IMMER eine vollwertige Klick-/Tastatur-Alternative mit identischem Ergebnis: Modul fokussieren → Enter „aufnehmen" → Pfeiltasten zum Ziel-Slot → Enter „ablesen"; ESC bricht die Auswahl ab. Beide Pfade laufen durch DIENSELBEN atomaren Domain-Aktionen (`equipModule`/`unequipModule`).
- `aria-live="polite"` meldet Schmiedergebnis, Fehlrezept-Hinweis, Equip/Tausch, Forschungsabschluss, Bonuszelle und Banner-Inhalt textlich.
- Banner und alle neuen Overlays: ESC + Close-Button, Fokusfalle lite, Fokusrückgabe zum Auslöser; null pointer-only Interaktion im gesamten Phase-3-Umfang (Audit).
- Tokens/Kontraste exklusiv aus `DESIGN_SYSTEM.md`; Icons ausschließlich `lucide-react`; 0 Unicode-Emojis.

### 5. Sensory-Verhaltenstabelle (hartes Gate, Logik identisch)

| Moment | calm | balanced | vivid |
| --- | --- | --- | --- |
| Schmieden erfolgreich | statischer Ergebnis-Text, kein Ton | sanfter Hammer-Cue + Floating-Zahl | Funkenstoß via `ParticlePool` + Button-Bounce |
| Fehlrezept-Hinweis | stiller Inline-Hinweis, kein Ton | dezenter Hinweis-Ton | dezenter Hinweis-Ton — kein Straf-Alarm, kein Rot |
| Ausrüsten / Tausch | statischer Slot-Wechsel | 0,25-s-Übergang | 0,25-s-Übergang + sanfter Impuls |
| Forschungsabschluss | statischer Knoten-Wechsel | warmer Cue + Floating-Zahl | Glut-Impuls Richtung Szene |
| Rang-/Kapitel-Banner | statische Karte, still, null Partikel | 0,25-s-Fade | dezenter Glanzsaum, kein Burst |

### 6. Testpflichten (Vitest, `src/gamejam/__tests__/`; je mindestens ein Assert)

1. **Rezept-Reihenfolge:** `craftModule(a, b) ≡ craftModule(b, a)` (byte-identischer Zustandsdiff).
2. **Fehlrezept kostet 0:** null Diff auf allen Kanälen; Okafor-Hinweis erscheint; Wiederholung unbegrenzt straffrei.
3. **Leichter-Tag-Halbierung:** Bauteilkosten (Schmiede UND Forschung) exakt `max(1, floor(x · 0,5))`; Materialien/Sternenstaub/Erträge ungeschmälert.
4. **Atomares Craften:** Erfolg = EIN Commit; kein teilverbrauchter Zustand in irgendeinem Fehlerpfad; `quarzSpeicher` −2 Quarz-Kerne.
5. **Slot-Tausch:** Replace-Semantik (altes Modul zurück im Inventar), kein Doppelequip, `unequip` No-Op-safe, Cap 4 mit Beschleuniger-Tabellen-Assert.
6. **Derived-Rechnung:** je Kanal Quellen-Assert; Reihenfolge Prozent → Flach → totalYield → floor; Flugzeit-Boden 0,5; Terrarium-Addition nach Prozentstufe.
7. **Forschungsdeps:** 4 ← (2 ∧ 3) in beiden Reihenfolgen; freundliche Ablehnung ohne Diff; Sofortwirksamkeit im nächsten derived-Aufruf.
8. **3-Aufgaben-Zelle:** Zahlung exakt an jedem 3. Abschluss; Zähler monoton, modulo-3, Reload-fest; keine Rücksetzung durch irgendeinen Pfad.
9. **ch3/4/5-Idempotenz:** Oscillationstest je Gate — Zahlung genau einmal trotz Gate-Erfüllen/Brechen/Erfüllen; Bonus und Paid-Flag atomar.
10. **v4-Additivität:** Alt-v4-Stand lädt mit Defaults; Roundtrip erhält alle neuen Felder; null Feldlöschung; `saveFormat.version` bleibt 4.
11. **Banner:** Trigger-Keys korrekt; dismissed persistiert; kein Repopup über Reloads; ESC/Fokus-Vertrag; calm ohne Bewegung/Ton/Partikel.
12. **Affinitäts-Draw:** Heimatpool bevorzugt, Restpool-Fallback, Bauteile-Fallback bei leerem Pool; Ehren-Relikt nie im Loot (1000 seeded Flüge).

### 7. NREF-Konformität (betroffene Regeln namentlich, `specs/nref-constitution.md`)

- **Keine Bestrafung bei verstrichenen Fristen [K]:** Phase 3 kennt keine Fristen; Fehlrezepte, gescheiterte Deps und knappe Bestände kosten nichts und mahnen nie.
- **Degressive Begrenzung, niemals Nullstellung [K]:** Keine neue Degressionsquelle; Bonuszelle und Boni sind rein additiv, Bestände verfallen nie (Module, Forschung, Relikte permanent).
- **Transparente Belohnungswahrscheinlichkeiten [K]:** Relikt-Chancen bleiben die publizierten Sektoren-Quoten; alle Formeln in ≤ 1 Hover (W8); kein verdeckter Drop.
- **Body Doubling ohne Leistungserwartung [K]:** unberührt — Phase 3 führt keinen Ko-Regulations-Pfad ein.

### 8. Hartregel-Block (unverhandelbar)

- `thesis`-Build bleibt byteidentisch unberührt (Gate 15/15); `.env.local`, `src/config/designParameters.ts` und `playwright.full.config.ts` werden nicht angefasst; gesamter Code strikt in `src/gamejam/`.
- ALLE Schwellenwerte ausschließlich in `src/gamejam/config/jamParameters.ts`; jeder neue Key trägt `// @req REQ-GJ-71..78`; reservierte Phase-1-Werte werden referenziert, nie doppelt definiert.
- NREF-Verbote unverändert: keine Bestrafung, kein Verfall, keine Streaks, kein Ranking, keine intransparenten Quoten; degressive Erträge stets mit positivem Boden; Savegames strikt additiv (Version bleibt 4).
- Alle sichtbaren Zahlen sind `Math.floor`-Ganzzahlen; null `[n]`-Bracket-Badges; 0 Unicode-Emojis; das Banner drängt nie (dismissed bleibt dismissed).
- Die „Kalibrierung"-Sprachsperre gilt im UI ausschließlich für den Eigennamen „Basis-Kalibrierung" als aufgehoben (Nutzerbeschluss, §0 Konflikt 3); jede weitere Verwendung bleibt verboten.
- Diese Sektion ist append-only; Nachträge erfolgen als neue Unterabschnitte, nie retrospektiv.

— Ende Phase 3 (Spec) —

## Anhang: Multi-Tab-Verhalten (Rescue-Pass)

**Befund (dokumentationsfirst analysiert, dann entschieden):** Zwei simultane Tabs teilen den Save-Key `gamejam.venture.v4`; Hydration erfolgt ausschliesslich beim Boot (`loadVentureState` in der Store-Fabrik), der Debounce-Saver schreibt nach ~1500 ms plus pagehide-/visibilitychange-Flush. Ein `storage`-Listener existierte VOR diesem Pass NIRGENDWO im `src/gamejam/`-Baum (vollständige Suche) — Fremd-Schriebe waren für einen laufenden Tab unsichtbar; letzter Schreiber gewinnt stumm, ältere Mutationen anderer Tabs verdampften kommentarlos beim nächsten Eigen-Schrieb oder Reload.

**Entscheid: Implementation (additiver Guard, konservativ).** Ein sicherer Zusatz-Wächter war in deutlich unter 30 Zeilen machbar und wurde gebaut — bewusst OHNE Blind-Rehydrate im Betrieb:

- `VentureSaveScheduler` merkt sich das serialisierte Abbild seines letzten EIGENEN Schriebs (`lastOwnSerialized`, `null` bis zum ersten Eigen-Schrieb) und liest unmittelbar VOR jedem `setItem` den aktuell gespeicherten Rohstand. Weicht dieser vom eigenen Anker ab (und der Anker existiert), handelt es sich um einen FREMD-Schrieb desselben Keys: der injizierbare Callback `onForeignWrite(storedRaw)` feuert, danach schreibt der eigene autoritative Stand unverändert weiter (Wins-Policy unangetastet, kein Zuschuss, keine Nachzahlung, keine Merge-Magie).
- `createVentureStore` setzt das Flag `foreignConflict` genau einmal und notifiziert die Subscriber; der Hook-Export `store.foreignWriteConflict(): boolean` stellt es bereit. Der Zustand selbst bleibt von der Erkennung UNBERÜHRT (kein Rehydrate, kein Rollback) — die sichtbare Aufklärung (Dialog/Hinweis) baut bewusst der folgende UI-Pass.
- Bekannte, dokumentierte Blinder-Fenster: Fremd-Schriebe VOR dem ersten Eigen-Schrieb der Session sowie während des Debounce-Fensters werden erst beim jeweils nächsten Schrieb bemerkt — konservatives Bias zugunsten der Stabilität, kein Datenverlust durch den Wächter selbst.

**Minimal-Experiment (Unit-Ebene):** Vier Tests in `src/gamejam/__tests__/multitabGuard.test.ts` — (1) Scheduler-Level: ein simulierter Fremd-Schrieb zwischen zwei Eigen-Schrieben löst `onForeignWrite` mit dem durchgereichten Rohstand; (2) Stillhalte-Beweis: wiederholte Eigen-Flushes ohne Fremd-Einfluss erzeugen keinen Fehlalarm; (3) Store-Level: nach zwei Commits mit eingeschobenem Fremd-Schrieb steht `foreignWriteConflict() === true`, während Snapshot-Saldi bitidentisch bleiben (stardust/muted unversehrt); (4) Transport-Experiment: ein simuliertes `storage`-Event über einen EventTarget-Bus liefert Key und `newValue` sauber an einen Listener — die Medium-Tauglichkeit für den späteren UI-Pass ist damit belegt.

**Ausstehend für den UI-Pass:** dezente Konfliktanzeige beim Lesen von `foreignWriteConflict()` (Empfehlung: ruhiger Slate-Hinweis, kein Alarm-Rot, NREF-konform), Acknowledge-Mechanik und optional ein Takeover-Dialog mit transparenter Wahl (Übernehmen/Fortführen) — bewusst NICHT Teil dieses Engine-Passes.

---

## Phase 4B — Leitstern, Funken-Speicher & Zerlege-Werkbank (REQ-GJ-87..93)

**Status:** SPEC BESCHLOSSEN 2026-12-18 · Autor: User-Briefing (Spec-Deputat Phase 4B) · **FREIGEGEBEN FÜR UMSETZUNG** (Schritt 4: `@engine-dev` → `@ui-artist`) · Umfang: `studio/GAME_VISION.md` §7 — Grossziel-Schicht ueber dem bestehenden Planer. **Umsetzungsreihenfolge:** W1 → W2/W3 parallel → W4 → W5 → W6 → W7; E2E-Szenarien (§6) zuletzt.

**Fundament:** Baut ausschliesslich auf Phase 1–3 (Save v4 `gamejam.venture.v4`, `deriveBonuses` als einzige Bonusfunktion, `commit()`-Store mit Save-Scheduler, Loot-Journal mit Seq-Zaehler, `chapterEvidence`, `ui/research/bannerQueue.ts` + `KapitelBanner.tsx`, `dayIsoOf` in `engine/venture/tasks.ts`, `previewTaskRewards`) und auf der **PHASE 4A** auf: 5-Tab-Planer `Heute|Woche|Leitstern|Ideen|Rueckblick` (Leitstern/Ideen als Platzhalter), `computeRecapStats`, Tages-Last/Kapazitaet samt `Sanft entlasten`, Kisten-Warteschlange der Wochen-Versorgungskapsel. Req-Band: REQ-GJ-79..86 bleiben Phase 4A vorbehalten; 4B belegt REQ-GJ-87..93 fortlaufend, keine Dubletten. **Harte Vorbedingung:** 4B startet erst auf gemergtem 4A-Stand; weicht die 4A-Kisten-Queue ab, fuegt sich W2 in den vorgefundenen Warteraum ein — die Pad-Invariante aus Phase 2 (exakt EINE Kiste AUF der Rampe, Flugstart blockiert) bleibt unangetastet, alle Phase-2-Kisten-Tests bleiben gruen.

### 1. Ziel & Wirk-Mapping (Abnahmepflicht)

**Ziel (2 Saetze):** Ueber dem bestehenden Planer waechst die Grossziel-Schicht: Ein aktiver Leitstern mit 4–6 frei benennbaren Etappen laesst ein Inline-SVG-Missionsbauwerk (Orbital-Relais/Fern-Sonde) Etappe fuer Etappe wachsen, jede abgeschlossene Etappe wirft eine transparente Etappen-Kiste auf die Rampe, und der vollendete Leitstern wird mit Banner, Abschluss-Bonus und dauerhaftem Chronik-Eintrag verewigt. Daneben bekommt der Kopf einen Auslauf: Ideen parken als Funken in einer Zeile (Park-Bonus +10 XP), und Grosse Brocken wie Funken zerfallen in der Zerlege-Werkbank in verknuepfte `Kleiner Schritt`-Ketten, von denen im Heute-Tab nur die naechsten 3 sichtbar sind.

| ADHS-Mechanismus (Evidenz) | Spielmechanik (4B) | Aufgaben-Kopplung |
| --- | --- | --- |
| Ferne Ziele verstummen — Delay-Aversion / verkuerzter Verstaerker-Gradient (Sonuga-Barke; Sagvolden, [Kat. A]) | Leitstern-Etappen mit sofortiger Etappen-Kiste + je Etappe wachsendem Missions-Bauwerk (Inline-SVG) | Bewusstes Abschliessen einer Etappe wirft die Kiste; zugeordnete Aufgaben sind der Weg dorthin |
| Gedankenstau / Arbeitsgedaechtnis-Overflow (Barkley: externalisiertes Gedaechtnis, [Kat. A]) | Funken-Speicher: 1-Zeilen-Capture (nur Titel, Enter) aus jedem Tab per Schnell-Knopf | Jeder geparkte Gedanke ist selbst die Kopplung |
| Impulsives Abspringen von laufender Arbeit (Erfahrungswissen der Nutzergemeinschaft, [Kat. C]) | Park-Bonus belohnt das Parken statt dem Aufgaben-Sprung | Erste Park-Aktion des Kalendertags zahlt +10 XP + warmen Okafor-Spruch |
| Initiierunslaehmung bei Grossauftraegen (Barkley; EF-Linie Willcutt, [Kat. A]) | Zerlege-Werkbank: 3 Leitfragen, kleinster 5-Minuten-Handgriff | Erzeugt verknuepfte `Kleiner Schritt`-Kette, deren Start im Heute-Tab liegt |
| Reizueberflutung / Planungs-Overload ([Kat. B/C]; SensoryContext-Linie) | Progressive Sichtbarkeit: max. 3 offene Schritte sichtbar, Rest ruht verdeckt | Ruhende Schritte zaehlen nicht zur Tages-Last (4A-Kopplung) |
| Unsichtbarer Fortschritt frustriert — SDT-Kompetenz (Deci/Ryan, [Kat. A]) | Durchgezogen-Chronik + erweiterte Recap-Karten | Nur echte Abschluesse schreiben Chronik und Zaehler |
| Fremdbestimmung killt Drive — SDT-Autonomie (Deci/Ryan, [Kat. A]) | Straffreies Pausieren/Wechseln (Hangar, Fortschritt eingefroren); Verabschieden ohne schlechtes Gewissen | Null Sanktions- und null Verfallspfade |

**Scope-Zaeune (nicht enthalten):** keine neuen Waehrungen; keine neuen Dock-Buttons (alles lebt im bestehenden Planer-Drawer); kein Multi-User-Sync; keine Statistik-Exports; kein Body-Doubling-Pfad; Missions-Bauwerk rein dekorativ (null Oekonomie-Wirkung); keine Bitmap-Assets; keine Canvas-Aenderungen an der Buehne (GAME_VISION §7 erlaubt explizit die Kopf-Loesung „auf der Buehne bzw. im Leitstern-Kopf"). Alles Weitere geht auf die Ideenliste (§9), nicht in den Bau.

### 2. Bauauftrag W1–W7 (Traceability REQ-GJ-87..93, Annotationspflicht `// @req REQ-GJ-nn`)

#### W1 · Leitstern-Kern (`// @req REQ-GJ-87`)

- **Regeltext:** Genau EIN aktives Grossziel (WIP-Limit `grandGoal.activeLimit`). Erstellen mit Titel, 4–6 frei benennbaren Etappen (Validierung gegen `grandGoal.stagesMin/stagesMax`, freundliche Ablehnung ausserhalb) und optionalem Zieldatum (rein informativ, ruhiges Violett `#A78BFA`, nie sanktioniert — NREF-Fristenregel). Ist bereits ein Leitstern aktiv, zeigt der Anlege-Dialog den BEWUSSTEN Wechsel („Aktiven Leitstern in den Hangar legen und diesen starten") — kein stiller Ruck, keine Strafe. Jede Aufgabe kann optional dem aktiven Leitstern UND genau einer seiner OFFENEN Etappen zugeordnet werden (Auswahl im Aufgaben-Dialog, nur offene Etappen); Zuordnung jederzeit aenderbar/loeschbar. Etappen sind vor Abschluss frei editierbar; abgeschlossene Etappen sind eingefroren (Chronik-Wahrheit). Pausieren legt den Leitstern in den Hangar und friert den Fortschritt ein: abgeschlossene Etappen bleiben abgeschlossen, Aufgaben behalten ihre Anker (Anzeige dezent); Wiederaufnahme setzt alles unveraendert fort; es existiert kein Verlust-Codepfad. TopBar: dezenter Leitstern-Fortschritts-Hinweis als 1 Chip in der bestehenden Zeile (Lucide-Stern + „2/5", ganzzahlig) — KEIN Hoehenbruch, 52-Px-Budget unangetastet; ohne aktiven Leitstern kein Chip. Tab `Leitstern` ersetzt den Platzhalter: Kopf mit Missions-Bauwerk (W1b), Etappenliste (offen/abgeschlossen), Hangar-Bereich, Pause/Resume/Wechsel.
- **W1b · Missions-Bauwerk (Inline-SVG, `// @req REQ-GJ-87`):** Saubere Inline-SVG-Konstruktionsanzeige „Orbital-Relais/Fern-Sonde" im Leitstern-Kopf; `stages.length + 1` diskrete Konstruktionszustaende (Basisgeruest + je abgeschlossener Etappe ein Ausbauteil); Token-Farben der DESIGN_SYSTEM-Familie, Bernstein-Akzent nur am vollendeten Bauwerk in `balanced`/`vivid`. KEIN Canvas, KEINE neuen Bitmap-Assets; `calm`: statisch. Rein dekorativ — null Oekonomie-Kopplung.
- **Akzeptanz (DOM/Unit):**
  - WIP-Assert: nie mehr als 1 Leitstern mit `status: 'active'` (Invariante ueber alle Aktionen inkl. Wechsel/Resume).
  - Etappen-Zahl ausserhalb 4..6 wird freundlich abgelehnt, null Diff; Hinzufuegen jenseits `stagesMax` beim bestehenden Leitstern wird genauso abgelehnt.
  - Zuordnung: Aufgabe mit `grandGoalId` + `stageId` persistiert und Reload-Roundtrip-fest; Zuordnung ohne aktiven Leitstern unmoeglich (Selektor-Assert).
  - Hangar: Pause → Resume → Snapshot der Etappen bitidentisch; kein Aktionspfad vermindert `done`-Stadien (Diff-Assert ueber Aktionsmatrix).
  - TopBar-Hoehe ≤ 52 px mit und ohne Chip (Screenshot-Beweis); Chip ganzzahlig „x/y".
  - SVG: Konstruktionszustand korreliert exakt mit der Anzahl abgeschlossener Etappen (Zustaende-Assert); null `canvas`-Element, null neue Assets (Grep-Audit).

#### W2 · Etappen-Abschluss, Etappen-Kiste & Leitstern-Verewigung (`// @req REQ-GJ-88`)

- **Regeltext:** „Etappe abschliessen" ist ein bewusster 1-Klick auf die Etappe (kein Auto-Abschluss, keine Mindestaufgaben-Schwelle; offene Aufgaben der Etappe bleiben unangetastet). ATOMARE Transaktion: Etappe `done` + Etappen-Kiste landet sofort auf der Rampe, wenn frei, sonst reiht sie sich FIFO in die bestehende Kisten-Warteschlange ein (Phase-4A-Queue; existiert dort keine Warteraum-Struktur, liefert W2 eine minimale FIFO-Queue im Kisten-Domain) und landet automatisch bei Pad-Freigabe; Buchung ERST beim Oeffnen (Klartext-Enthuellung analog Phase-2-Zeremonie), atomar und idempotent. Kisten-Inhalt fest aus `grandGoal.stageCrate*`: Bauteile, Sternenstaub, 1 Material aus dem transparenten Etappen-Pool (Klartext-Quote je 1/3 VOR dem Oeffnen sichtbar; deterministische Wahl ueber das bestehende Loot-Journal/Seq-Zaehler — null neuer Zufallskanal). Sind ALLE Etappen abgeschlossen: Leitstern-Abschluss in EINER Transaktion — Abschluss-Bonus aus `grandGoal.completionBonus`, Banner-Key `leitstern:{id}` ueber die bestehende Ui-Event-Queue (streng FIFO via `bannerQueue.ts`, Erweiterung von `bannerContentForKey` um den neuen Key-Praefix in `engine/venture/events.ts`), dauerhafter Ehren-Eintrag in der `grandGoalChronicle` (append-only, kein Loesch-/Edit-Pfad), Leitstern verlaesst den aktiven Slot (`status: 'completed'`); ein neuer Leitstern kann gestartet werden. Jede Etappe wirft ihre Kiste EXAKT einmal; der Abschluss-Bonus zahlt EXAKT einmal.
- **Akzeptanz (Unit/DOM):**
  - Atomaritaet: Etappen-Abschluss = EIN Commit (Etappe `done` + Kisten-Position); kein Crash-Fenster mit halbem Zustand.
  - FIFO-Assert: Pad belegt → Kiste wartet; nach Freigabe landet sie und ist oeffenbar; Doppel-Oeffnen No-Op; Phase-2-Pad-Tests bleiben gruen.
  - Exactly-once: jede Etappe wirft genau 1 Kiste (Wiederholungsaufruf No-Op); Leitstern-Abschluss zahlt Bonus und Banner genau 1x (Idempotenz-Assert, auch nach Reload).
  - Transparenz: Material-Quote im Klartext vor dem Oeffnen; Buchungswerte === Parameterwerte (Ganzzahl-Diff); null verdeckte Quote.
  - Banner: `leitstern:{id}` loest zu Titel + 1 Satz auf; dismissed persistiert (bannerLedger), kein Repopup ueber Reloads.
  - Chronik: Eintrag append-only; kein Aktionspfad verkuerzt/loescht die Chronik (Strukturtest).

#### W3 · Funken-Speicher (Tab `Ideen`) (`// @req REQ-GJ-89`)

- **Regeltext:** Tab `Ideen` ersetzt den Platzhalter. 1-Zeilen-Erstellung: nur Titel, Enter parkt den Funken (Status `funke`); ESC bricht ohne Verlust ab; null Pflichtfelder. Vier Lebensphasen `funke|reifung|aktiv|verabschiedet`, je 1-Klick-Wechsel, frei reversibel, ohne Begruendungspflicht („Verabschieden" ist ein sauberer Abschluss, kein Verlust). Umwandlung eines Funkens: (a) „Zum Leitstern machen" oeffnet den vorbefuellten Anlege-Dialog (W1-Regeln inkl. bewusstem Hangar-Wechsel), Funke wird `aktiv`; (b) „Zur Aufgabe machen" legt eine `Standard`-Aufgabe im Vorrat an, Funke wird `aktiv`; (c) „In kleine Schritte zerlegen" oeffnet die Zerlege-Werkbank (W5), Funke wird `aktiv`. Kompakter Schnell-Knopf in der Planer-Kopfzeile aus ALLEN 5 Tabs: 1 Klick oeffnet die Eingabezeile, Enter parkt den Funken. Statusfilter (Segmented Control) ueber die vier Phasen.
- **Akzeptanz (DOM/Unit):**
  - Capture: Titel + Enter erzeugt Funke mit Status `funke` (kein weiteres Feld noetig); ESC ohne Diff; Schnell-Knopf aus jedem der 5 Tabs erreichbar (Assert).
  - Phasen: alle 4 Status erreichbar, frei reversibel und persistiert; Filter zeigt die korrekte Teilmenge (Assert je Status).
  - Umwandlung: alle 3 Pfade erzeugen das Zielobjekt mit vorbefuelltem Titel und setzen den Funke auf `aktiv` (Diff-Assert).

#### W4 · Park-Bonus (`// @req REQ-GJ-90`)

- **Regeltext:** Die ERSTE Park-Aktion eines Kalendertags (Neuanlage eines Funkens, egal ob Tab oder Schnell-Knopf) zahlt `sparkBank.parkBonusXp` XP plus einen warmen Okafor-Spruch aus `sparkBank.okaforParkSayings` (mind. 4 Varianten, kein Sofort-Repeat, analog dem `okaforHintVariantMin`-Muster; Darstellung ueber den bestehenden Okafor-/Notice-Pfad). Idempotenz ueber `dayIsoOf(nowMs)` (Tagesschluessel in `sparkParkBonusDayKey`): gleicher Kalendertag zahlt nie doppelt — auch nicht nach Reload; ein neuer Kalendertag stellt den Bonus still wieder her (keine Meldung, kein Rueckstand, NREF). Weitere Parks am selben Tag bleiben frei moeglich, sie zahlen den Bonus nur nicht erneut. XP-Buchung laeuft durch den bestehenden Rang-Pfad (inkl. Rang-Banner-Moeglichkeit).
- **Akzeptanz (Unit/DOM):**
  - Exactly-once: erster Park des Tages zahlt exakt `parkBonusXp`; zweiter Park desselben Tages zahlt 0; Reload dazwischen zahlt nicht erneut.
  - Tagesgrenze: injizierte Uhr ueber Mitternacht → naechster Park zahlt erneut (simulierte-Uhr-Assert).
  - Spruch: mind. 4 Varianten, kein Sofort-Repeat (Assert); `calm`: stille, statische Zeile.

#### W5 · Zerlege-Werkbank (`// @req REQ-GJ-91`)

- **Regeltext:** Dialog „In kleine Schritte zerlegen" erreichbar ueber JEDEN `Grossen Brocken` (Tabs `Heute` UND `Woche`) und JEDEN Funken (Tab `Ideen`, alle Phasen — auch `verabschiedete` bleiben revidierbar, die Zerlegung setzt den Funken auf `aktiv`). Drei Leitfragen mit je 1 Antwortfeld: (1) „Woran erkennst du, dass es fertig ist?" (1 Satz → wird als Fertig-Kriterium am Ketten-Anker gespeichert, KEINE eigene Aufgabe), (2) „Was ist der kleinste erste 5-Minuten-Handgriff?", (3) „Was sind die naechsten 2 Schritte danach?". Die Antworten 2 und 3 erzeugen 3 vorausgefuellte `Kleiner Schritt`-Aufgaben (editierbar, beliebig ergaenzbar bis `breakdown.maxStepsPerChain`). Erzeugt wird eine VERKNUEPFTE Kette: alle Schritte Gewicht `small`, Kette (`chainId`) mit Positionen, Anker = Ursprungsobjekt. Brocken-Anker: wird `zerlegt` markiert (nicht mehr direkt abhakbar, bleibt als Ketten-Kopf mit Fertig-Kriterium sichtbar); bei vollstaendiger Kette schliesst der Anker automatisch ab und zahlt den Brocken-Volllohn EXAKT einmal (identisch dem direkten Abhaken inkl. Rang-Ertragsfaktor; kein Doppelpfad, `previewTaskRewards` als Referenz). Funke-Anker: Kette haelt am Funken; bei vollstaendiger Kette bleibt der Funke `aktiv`, das bewusste Verabschieden obliegt dem Nutzer. Die Schritte entstehen im Heute-Fokus; der 4A-Vorschlag „Sanft entlasten: zerlegen" wird hiermit erstmals einloesbar (Oeffnen des Dialogs per 1 Klick).
- **Akzeptanz (Unit/DOM):**
  - Zugang: Dialog aus Heute-Brocken, Wochen-Brocken und Funke erreichbar (3 Zugangs-Asserts); ESC/Close mit Fokus-Rueckgabe zum Ausloeser.
  - Prefill: 3 Schritte mit Positionen 0..2, Gewicht `small` (Assert); Fertig-Kriterium am Anker, nicht als Task im Heute-Tab.
  - Anker: nach Zerlegung existiert kein direkter Abhak-Pfad (Assert); Anker-Abschluss zahlt den Brocken-Lohn exakt einmal und identisch `previewTaskRewards` des Original-Gewichts (Rang-Faktor eingerechnet).
  - Grenze: Ergaenzen jenseits `maxStepsPerChain` wird freundlich abgelehnt, null Diff.

#### W6 · Progressive Sichtbarkeit & Ketten-Abschluss (`// @req REQ-GJ-92`)

- **Regeltext:** Im Tab `Heute` sind von jeder offenen Kette maximal `breakdown.maxVisibleChainSteps` Schritte sichtbar (Standard 3); weitere ruhen VERDECKT (`chainResting`) und ruecken nach jedem Abhaken automatisch in Ketten-Position nach. Ruhende Schritte zaehlen NICHT zur 4A-Tages-Last (kein Overload durch Zerlegung). Der Anker zeigt den Ketten-Fortschritt ganzzahlig („2 von 5") und die ruhende Zahl dezent („3 ruhen"), ohne Drucksprache. Sind ALLE Schritte einer Kette erledigt: einmaliger Ketten-Abschluss-Bonus `breakdown.chainBonusStardust` Sternenstaub + `breakdown.chainBonusMaterialCount` Material (aus dem Etappen-Pool), garantiert EXAKT 1x (Idempotenz-Anker am Anker-Objekt), plus Anker-Abschluss (W5) in derselben Transaktion; kein Bonus bei partieller Kette, kein Verfall, keine Nachzahlungsdramatik.
- **Akzeptanz (DOM/Unit):**
  - Sichtbarkeit: 5-Schritt-Kette → exakt 3 offene Schritte im Heute-Tab; nach 1 Abhaken rueckt der 4. nach (weiterhin 3 sichtbar); ruhende erscheinen nie im Heute-Tab (DOM-Assert).
  - Tages-Last: ruhende Schritte zaehlen nicht in die 4A-Last-Summe (Diff-Assert).
  - Abschluss: Bonus exakt 1x bei vollstaendiger Kette (Idempotenz nach Reload); partielle Kette zahlt 0.
  - Ketten-Anzeige ganzzahlig; null Drucksprache (String-Audit).

#### W7 · Recap-Integration & Durchgezogen-Chronik (`// @req REQ-GJ-93`)

- **Regeltext:** `computeRecapStats` (Phase 4A) zaehlt ZUSAETZLICH: abgeschlossene Leitstern-Etappen, verewigte (durchgezogene) Leitsterne (Chronik-Laenge), geparkte Funken (Status `funke`), komplett durchgezogene Zerlege-Ketten (abgeschlossene Anker). Der Tab `Rueckblick` erhaelt erweiterte Erfolgs-Karten fuer die vier neuen Zaehler (in den bestehenden Zeitraum-Fenstern `Heute`/`Diese Woche`/`Gesamt`, soweit Zeitstempel vorliegen) UND die „Durchgezogen-Chronik": dauerhafte Ehren-Eintraege der vollendeten Leitsterne (Titel, Etappen-Namen, Abschluss-Datum) unterhalb der Recap-Karten, append-only, chronologisch. NREF: alles rein positiv, null Defizit-Zaehler, null Vorwuerfe bei leeren oder ruhigen Tagen.
- **Akzeptanz (DOM/Unit):**
  - Stat-Assert je Zaehler (Vorher/Nachher je Etappen-Abschluss, Park, Ketten-Abschluss; Zeitraumfilter korrekt).
  - Chronik-Karte rendert Titel, Etappen, Datum; Eintrag erscheint genau mit dem Leitstern-Abschluss, nicht vorher.
  - Null „X von Y"-Defizit-Zaehler in den neuen Karten (Grep-Audit).

### 3. Parameterblock (NEU in `src/gamejam/config/jamParameters.ts`; Bloecke `grandGoal`/`sparkBank`/`breakdown` im bestehenden camelCase-Stil; JEDER Key mit `// @req REQ-GJ-nn`; Logik-Module lesen nur)

| Block | Key | Soll-Startwert | Req |
| --- | --- | --- | --- |
| grandGoal | `activeLimit` | 1 (genau ein aktives Grossziel) | REQ-GJ-87 |
| grandGoal | `stagesMin` / `stagesMax` | 4 / 6 | REQ-GJ-87 |
| grandGoal | `stageCrateParts` | 120 Bauteile je Etappen-Kiste | REQ-GJ-88 |
| grandGoal | `stageCrateStardust` | 3 | REQ-GJ-88 |
| grandGoal | `stageCrateMaterialCount` | 1 Material je Kiste | REQ-GJ-88 |
| grandGoal | `stageCrateMaterialPool` | `['kupferspule','messingRitzel','quarzKern']` je 1/3 (Klartext-Quote) | REQ-GJ-88 |
| grandGoal | `completionBonus` | `{ parts: 300, cells: 3, stardust: 10, materials: 1, xp: 150 }` | REQ-GJ-88 |
| sparkBank | `parkBonusXp` | 10 | REQ-GJ-90 |
| sparkBank | `okaforParkSayings` | 4 warme Varianten (Array) | REQ-GJ-90 |
| breakdown | `maxVisibleChainSteps` | 3 | REQ-GJ-92 |
| breakdown | `maxStepsPerChain` | 12 | REQ-GJ-91 |
| breakdown | `chainBonusStardust` | 5 | REQ-GJ-92 |
| breakdown | `chainBonusMaterialCount` | 1 | REQ-GJ-92 |

Alle Werte sind „Startwerte zum Ausprobieren" — **Designentscheidungen, nicht belegt** (GAME_VISION §7). Der Etappen-Materialpool bleibt bewusst auf S1/S2-Materialien beschraenkt, damit Sternenglas und Aether-Linse Expeditions-Lohn bleiben (Progressionsschutz, Entscheidungs-Log 5).

### 4. Save-Schema-Addon (`gamejam.venture.v4` — ADDITIV, Version BLEIBT 4, kein Bump)

Normalize-Befuellung wie Phase 2/3: fehlende Felder erhalten Defaults, aeltere v4-Staende laden ohne Migrationsschmerz, nichts wird verworfen. (Die Engine darf die interne Verdrahtung konsolidieren — z. B. eine eigene Ketten-Sektion —, solange der additive Vertrag gilt.)

| Feld | Typ | Default |
| --- | --- | --- |
| `grandGoals` | `GrandGoal[]` (Stages je 4..6; `status: 'active' \| 'hangar' \| 'completed'`; `targetDateMs: number \| null`) | `[]` |
| `activeGrandGoalId` | `string \| null` | `null` |
| `sparks` | `SparkEntry[]` (`status: 'funke' \| 'reifung' \| 'aktiv' \| 'verabschiedet'`) | `[]` |
| `grandGoalChronicle` | `ChronicleEntry[]` (Titel, Etappen-Namen, startedAt/completedAt) — append-only | `[]` |
| `sparkParkBonusDayKey` | `string \| null` (Tagesschluessel via `dayIsoOf`) | `null` |
| `TaskItem.grandGoalId` | optional `string \| null` | `null` |
| `TaskItem.stageId` | optional `string \| null` | `null` |
| `TaskItem.chainLink` | optional `{ chainId: string; position: number; resting: boolean } \| null` (nur Ketten-Schritte) | `null` |
| `TaskItem.chainAnchor` | optional `{ chainId: string; doneCriterion: string; bonusPaid: boolean } \| null` (nur Anker-Brocken) | `null` |
| `SparkEntry.chainId` / `chainBonusPaid` | optional | `null` / `false` |

Persistenzregeln unveraendert: Debounce-Save + Flush bei `pagehide`/`visibilitychange`; alle 4B-Aktionen buchen ueber `commit()` (LEKTIONEN P1/P3).

### 5. UI-Layoutbudgets & Sensory-Verhalten (hartes Gate, Logik identisch)

- **Budgets:** TopBar max. 52 px (Leitstern-Chip ohne Hoehenbruch, im Uebrigen unangetastet) · Bottom-Dock max. 56 px (unveraendert) · freie Buehne mind. 75 % (unveraendert) · Planer-Drawer bleibt 5-Tab-Struktur `Heute|Woche|Leitstern|Ideen|Rueckblick`: die Platzhalter `Leitstern`/`Ideen` werden ersetzt, keine sechste Struktur; geschlossener Drawer blockiert die Buehne nicht.
- **Zeichen-Disziplin:** Icons ausschliesslich `lucide-react`-SVG oder saubere Inline-SVG-Pfade (Missions-Bauwerk); 0 Unicode-Emojis UND 0 Unicode-Haekchen (U+2713/U+2714 und Verwandte) — Abhaken ausschliesslich als Lucide-SVG; null TODO-Platzhalter; alle sichtbaren Zahlen `Math.floor`-Ganzzahlen; keine Bracket-Badges.

| Moment | calm | balanced | vivid |
| --- | --- | --- | --- |
| Etappen-Kiste oeffnen | statisch, still | sanfte Enthuellung (bestehende Kisten-Zeremonie) | dezente Funken via `ParticlePool` |
| Leitstern-Abschluss-Banner | statische Karte, still | 0,25-s-Fade (`banner.fadeMsBalanced`) | dezenter Glanzsaum, kein Burst |
| Park-Bonus | stille statische XP-Zeile + stummer Spruch | sanfter Cue + Floating-XP | Glut-Impuls + Button-Bounce |
| Ketten-Nachruecken / -Abschluss | statischer Zustaendstausch | 0,25-s-Uebergang | sanfter Impuls Richtung Szene |
| Missions-Bauwerk-SVG | statisch | sanfter Zustaendsuebergang | sanfter Uebergang + dezenter Bernstein-Akzent |
| Okafor-Park-Spruch | statische Zeile | statische Zeile (bewusst ruhig) | statische Zeile (bewusst ruhig) |

### 6. E2E-Abnahme-Szenarien (Live-Flows; Grundlage spaeterer Playwright-Suiten)

1. **Funke parken:** Planer oeffnen → Schnell-Knopf → Titel + Enter → +10 XP + Okafor-Spruch; zweiter Park am selben Tag zahlt nichts; Reload zahlt nichts nach; Statusfilter `funke` zeigt den geparkten Funken.
2. **Brocken zerlegen:** Grossen Brocken im Heute-Tab anlegen → „In kleine Schritte zerlegen" → 3 Leitfragen beantworten + 2 Schritte ergaenzen (5 Schritte) → Heute-Tab zeigt genau 3 → Schritt abhaken → 4. rueckt nach → alle 5 abhaken → Anker schliesst ab: Brocken-Volllohn + Ketten-Bonus (+5 Sternenstaub, +1 Material) exakt 1x; Reload ohne Nachzahlung.
3. **Leitstern durchziehen:** Leitstern mit 4 Etappen anlegen (TopBar-Chip „0/4") → Aufgabe der Etappe 1 zuordnen und abhaken → „Etappe abschliessen" → Etappen-Kiste landet auf der Rampe (bzw. Queue) und oeffnet sich mit Klartext-Buchung → Leitstern pausieren → Zustand nach Reload bitidentisch eingefroren → Resume → Etappen 2–4 abschliessen → Abschluss-Banner laeuft ueber die FIFO-Bannerqueue + Abschluss-Bonus + Chronik-Eintrag im Tab `Rueckblick` (FIFO-Reihenfolge beweisbar).

### 7. NREF-Konformitaet (betroffene Regeln namentlich, `specs/nref-constitution.md`)

- **„Keine Bestrafung oder Streak-Verlust bei verstrichenen Fristen" [K]:** Zieldatum rein informativ (Violett, kein Alarm-Rot, kein Timer straft je); Pausieren/Wechseln verliert nichts; ruhende Kettenschritte verfallen nie; „Verabschieden" ist straffrei (String-Audit ohne Schuld-Vokabeln als Abnahme).
- **„Degressive Ertragsbegrenzung bei wiederholten Kleinaufgaben (niemals Nullstellung)" [K]:** Keine neue verdeckte Ertragsquelle; Kettenschritte zahlen den unveraenderten `Kleiner Schritt`-Lohn, der Anker zahlt den Brocken-Volllohn exakt einmal; saemtliche 4B-Boni sind einmalig/idempotent (Park-Bonus dayKey, Ketten-Bonus, Etappen-Kiste je Etappe, Abschluss-Bonus) — strukturell kein Farm-Pfad.
- **„Transparente Darstellung der Belohnungswahrscheinlichkeiten im UI" [K]:** Etappen-Kiste mit festen Werten + Klartext-Materialquote (je 1/3) vor dem Oeffnen; Ketten- und Abschluss-Bonus transparent am Anker bzw. Etappen-Kopf; Materialwahl deterministisch ueber das bestehende Loot-Journal — null verdeckte Quoten.
- **„Soziale Ko-Regulation strikt ohne individuelle Leistungserwartung oder Sanktion" [K]:** unberuehrt — 4B fuehrt keinen Ko-Regulations-Pfad ein; Okafor-Sprueche sind warm und erwartungsfrei.

### 8. Hartregel-Block (unverhandelbar)

- `thesis`-Modus, `.env.local`, `src/config/designParameters.ts`, `playwright.full.config.ts` und `vite.config.ts` bleiben zu 100 % unberuehrt (Gate: Playwright 15/15, byteidentisch); gesamter Code strikt in `src/gamejam/`.
- ALLE Schwellenwerte ausschliesslich in `config/jamParameters.ts` (Bloecke `grandGoal`/`sparkBank`/`breakdown`); jeder neue Key traegt `// @req REQ-GJ-87..93`; Logik-Module lesen nur.
- Save additiv; `saveFormat.version` bleibt 4; Normalize-Defaults; kein Feld wird verworfen (NREF: kein Verlust).
- 0 Unicode-Emojis, 0 Unicode-Haekchen (U+2713/U+2714 und Verwandte); null TODO-Platzhalter; `Math.floor`-Ganzzahlen im UI; keine Bracket-Badges; Icons nur `lucide-react`/Inline-SVG.
- Missions-Bauwerk: Inline-SVG, kein Canvas, keine Bitmap-Assets; SensoryContext-Matrix bindend (`calm` statisch, 0 Partikel, still; Logik identisch).
- NREF-Verbote unveraendert: keine Bestrafung, kein Verfall, keine Streaks, kein Ranking, keine intransparenten Quoten, kein Prestige-Reset.
- Diese Sektion ist append-only; Nachtraege erfolgen als neue Unterabschnitte, nie retrospektiv.

### 9. Ideenliste (bewusst NICHT in 4B; keine Versprechen)

1. Missions-Bauwerk zusaetzlich auf der Buehne sichtbar wachsen lassen (derzeit Leitstern-Kopf + TopBar-Hinweis).
2. Sanfte Reifungs-Erinnerungen fuer aeltere Funken (Opt-in, ohne Druck).
3. Zerlege-Vorlagen fuer wiederkehrende Brocken-Typen.
4. Chronik-Export/Druck (z. B. fuer die Bachelor-Universitaet).
5. Leitstern-Fortschritt in die Kapitel-/Welt-Erzaehlung koppeln.

### 10. Entscheidungs-Log (BA-verwertbar)

1. **Etappe per bewusstem 1-Klick statt Auto-Abschluss:** Autorship und Tempo bleiben beim Nutzer (SDT-Autonomie); keine Mindestaufgaben-Schwelle = kein Zwang. Designentscheidung, nicht belegt.
2. **Anker-Oekonomie (Brocken-Lohn bei Ketten-Ende):** Der Brocken zahlt seinen Volllohn exakt einmal, wenn die Kette durchgezogen ist; die Schritte zahlen unterwegs ihren normalen `Kleiner Schritt`-Lohn. Die bewusste Gesamtpraemie fuers Durchziehen IST der Wirk-Mechanismus (Initiierung + Completion); alle Werte einzeln justierbar in `jamParameters.ts`. Designentscheidung, nicht belegt.
3. **Ruhende Schritte zaehlen nicht zur Tages-Last:** verhindert, dass eine Zerlegung den 4A-Tagesplan sprengt, und koppelt 4B an die 4A-Ueberlastungs-Bremse. Designentscheidung, nicht belegt.
4. **Feste Etappen-Kisten-Werte statt RNG:** NREF-Transparenz trivial erfuellt; die Feier kommt aus Banner, Bauwerk und Feedback, nicht aus Loot-Spannung. Designentscheidung, nicht belegt.
5. **Etappen-Pool nur S1/S2-Materialien:** Sternenglas und Aether-Linse bleiben Expeditions-Lohn — die Grossziel-Schicht konkurriert nicht mit der Flug-Progression. Designentscheidung, nicht belegt.
6. **Req-Band 87..93:** 79..86 bleiben Phase 4A vorbehalten (fortlaufende Vergabe, keine Dubletten); 4B belegt 87..93 vollstaendig.
7. **Phase-4A-Abhaengigkeit als harte Vorbedingung:** Ohne gemergtes 4A (5-Tab-Planer, `computeRecapStats`, Kisten-Queue) ist 4B nicht abnahmefaehig; W2 passt sich notfalls an den vorgefundenen Warteraum an, aendert die Pad-Invariante aber nie.

— Ende Phase 4B (Spec) —

---

## Phase 4A — Flugplan, Tages-Last, Takt-Oekonomie & Erfolgs-Recap (REQ-GJ-79..86)

**Status:** RETRO-SPEC BESCHLOSSEN 2026-12-18 · Autor: User-Briefing (Spec-Deputat Phase 4A), ausformuliert durch @spec-architect · Umfang: `studio/GAME_VISION.md` §6 — Planer-Ausbau auf dem GEMERGTEN 4B-Stand. **Freigabe Umsetzung:** steht dem @studio-lead zu (Pfad: `@engine-dev` → `@ui-artist`). **Umsetzungsreihenfolge:** W1 → W2 → W3–W6 → W7 → W8; E2E-Szenarien (§6) zuletzt. **Retro-Hinweis:** Die 4B-Spec setzte gemergtes 4A als harte Vorbedingung; real wurde 4B zuerst gebaut und abgenommen (HANDOFF 18.12.2026, Staffel B). Diese Retro-Spec akzeptiert den Ist-Stand (6-Tab-Planer) und konsolidiert ihn in W1 auf den Soll-Zustand der GAME_VISION §6 (5-Tab-Planer) — ohne 4B-Inhalt anzutasten; die fuenf Integrations-Anker (§0) sind harte Abnahme-Gates.

**Fundament:** Baut auf Phase 1–3 und dem GEMERGTEN 4B-Stand auf: Save v4 `gamejam.venture.v4` mit `commit()`-Store und Save-Scheduler (Debounce ~1500 ms, Flush bei `pagehide`/`visibilitychange`, Multi-Tab-Waechter — unveraendert respektiert), `deriveBonuses` als EINE Bonus-Ableitung (`engine/venture/derived.ts`), `dayIsoOf` + `taskWeights` + `previewTaskRewards` + Checklisten-Loehne (`engine/venture/tasks.ts`), Zerlege-Ketten mit ruhenden Schritten (`engine/venture/breakdown.ts` — ruhende Schritte zaehlen nicht zur Last, 4B-W6), Leitstern- und Kisten-Domain mit FIFO-Queue und Pad-Invariante (`engine/venture/grandGoal.ts`: `goalCrates`, `goalCrateOnPad`, `releaseNextGoalCrate`, `goalCrateSeq`), `computeRecapStats` mit Zeitraum-Fenstern (`engine/venture/recap.ts`), Loot-Journal, `ui/planner/PlannerDrawer.tsx` (aktuell 6 Segmente: Heute im Fokus / Vorrat / Erledigt / Leitstern / Ideen / Rueckblick), `ui/planner/BreakdownDialog.tsx`, `ui/planner/ErledigtLog.tsx`, `ui/planner/RueckblickTab.tsx` (Zeitraum-Schalter bereits positioniert), `config/jamParameters.ts` (Bloecke `grandGoal`/`sparkBank`/`breakdown`), bestehender Leichter Tag. Req-Band: REQ-GJ-79..86 fortlaufend; 87..93 bleiben unveraendert 4B — keine Dubletten.

### 0. Integrations-Anker Phase 4B (PFLICHT-Kapitel — jede Verletzung = Abbruch)

Der 4A-Bau fuegt sich in den gemergten 4B-Stand ein; folgende fuenf Anker sind verbindlich und gehoeren zur Abnahme jedes betroffenen Workpackages:

1. **`Sanft entlasten` → BESTEHENDE Zerlege-Werkbank:** Der Entlastungsvorschlag `zerlegen` oeffnet ausschliesslich den bestehenden `ui/planner/BreakdownDialog.tsx` und laeuft durch die bestehende Ketten-Logik (`engine/venture/breakdown.ts`: `createChainFromBigTask`, `chainLink`/`chainAnchor`, `maybeCompleteChain`, `refreshChainResting`). KEIN zweiter Zerlege-Dialog, KEINE eigene Ketten-Rechnung, KEINE Aenderung an Ketten-Abschluss/-Bonus/-Resting (4B W5/W6 unangetastet); Leitstern-Zuordnungen (`grandGoalId`/`stageId`) bleiben unveraendert.
2. **RueckblickTab — Schalter ÜBER den 4B-Karten:** Der bestehende Zeitraum-Schalter `Heute | Diese Woche | Gesamt` bleibt an seiner Position ÜBER den 4B-Erfolgs-Karten und der Chronik (`ui/planner/RueckblickTab.tsx`); er steuert zusaetzlich saemtliche 4A-Zaehler (W8). Die 4B-Karten (Etappen, verewigte Leitsterne, geparkte Funken, durchgezogene Ketten) und die Chronik bleiben inhaltlich und im Wortlaut unveraendert; das Erledigt-Protokoll (`ErledigtLog.tsx`) zieht chronologisch UNTERHALB der Recap-Karten ein — keine Ueberdeckung, kein Entfernen.
3. **Leitstern-Zieldatum als Woche-Markierung:** Das optionale Zieldatum des aktiven Leitsterns (`GrandGoal.targetDateMs`) erscheint als ruhige Markierung (Violett `#A78BFA`, Lucide-/Inline-SVG) an der Spalte des Zieldatums im Woche-Tab — rein informativ: keine Frist-Logik, keine Erinnerung, keine Zaehlung (NREF-Fristenregel). Faellt das Zieldatum ausserhalb des 7-Tage-Fensters: kein Hinweis, kein Alarm; der Leitstern-Kopf bleibt die eine Informationsquelle.
4. **Wochen-Kapsel → BESTEHENDE Rampen-/Kisten-Queue:** Die Versorgungskiste nutzt die bestehende Pad-Infrastruktur (exakt EINE Kiste auf der Rampe, `goalCrateOnPad`, Pad-Frei-Pruefung inkl. Phase-2-Flugstart-Blockade) sowie die bestehende FIFO-Warteschlange `goalCrates` inkl. automatischer Freigabe (`releaseNextGoalCrate`) und Oeffnungs-Zeremonie mit Klartext-Buchung ueber das Loot-Journal (`goalCrateSeq`; neuer Ursprungs-Schluessel `Versorgung`, gleiche Buchungsstruktur). KEIN zweiter Rampen- oder Kisten-Kanal, keine neue Oeffnungs-Pipeline; alle Phase-2-Kisten- und Pad-Tests bleiben gruen.
5. **Save streng additiv — 4B laedt verlustfrei:** Alle 4B-Felder (`grandGoals`, `activeGrandGoalId`, `sparks`, `grandGoalChronicle`, `sparkParkBonusDayKey`, `TaskItem.grandGoalId`/`stageId`/`chainLink`/`chainAnchor`, `SparkEntry.chainId`/`chainBonusPaid`) laden VERLUSTFREI und unveraendert; `saveFormat.version` bleibt 4; der Persistenz-Vertrag bleibt unangetastet (dirty-flag Autosave mit ~1500 ms Debounce, Flush bei `pagehide`/`visibilitychange`, Multi-Tab-Waechter respektiert jede gleichzeitige Schreib-Sicherung); jede 4A-Aktion bucht ausschliesslich ueber den bestehenden `commit()`-Store. Ein VOR 4A erstellter 4B-Spielstand oeffnet nach 4A ohne Verlust von Leitstern, Funken, Ketten, Chronik und allen Zaehlern (Roundtrip-Beweis, E2E 4).

### 1. Ziel & Wirk-Mapping (Abnahmepflicht)

**Ziel (2 Saetze):** Der Aufgaben-Drawer wird zum 5-Tab-Planer `Heute | Woche | Leitstern | Ideen | Rueckblick`: Weiche Schichten `start | kern | ausklang`, ein Fokus-Modus `Nur 1 Ding jetzt` und ein 7-Tage-Flugplan mit stabiler Tages-Last machen realistisches Planen sichtbar und ruhig. Die Anreizlogik dreht sich um: Takt-Bonus belohnt das Liefern im realistisch geplanten Tag, Kalibrierungs-Bonus das aktive Entlasten, die Puffer-Zelle gleicht Hyperfokus-Arbeit aus, die Wochen-Versorgungskapsel honoriert 3 ausgewogene Tage ohne Streak-Zwang — und der Rueckblick mit Zeitraum-Fenstern und Wochen-Fazit wirkt der Erfolgs-Blindheit entgegen, strikt ohne Strafen, ohne Verfall und ohne neue Waehrungen.

| ADHS-Mechanismus (Evidenz) | Spielmechanik (4A) | Aufgaben-Kopplung |
| --- | --- | --- |
| Ferne Ziele verstummen — Delay-Aversion / verkuerzter Verstaerker-Gradient (Sonuga-Barke; Sagvolden, [Kat. A]) | Takt-Bonus: sofortige Auszahlung nach realistischem Tages-Abschluss (Kern erledigt + `planLast` ≤ Limit), Resonanz +15 % ab sofort | Die erledigte Kern-Aufgabe des Tages loest die Auszahlung aus; die Resonanz wirkt unmittelbar auf Bauteile/min |
| Ueberplanung frustriert — Executive Functions / Selbstregulation (Barkley; Willcutt EF-Linie, [Kat. A]) | Last-Rechner, sanfte Bremse (`10 / 8`, Okafor-Hinweis 1x/Tag, `Sanft entlasten`) und Kalibrierungs-Bonus | Die geplanten Aufgaben des Tages erzeugen die Last; `Sanft entlasten` schiebt oder zerlegt sie durch die 4B-Werkbank |
| Reizueberflutung / zu viele offene Schleifen ([Kat. B/C]; SensoryContext-Linie) | Fokus-Modus `Nur 1 Ding jetzt` + straffreie Vortags-Uebernahme ohne Warnrot | Genau die gewaehlte Aufgabe steht allein; offene Vortags-Aufgaben erhalten drei ruhige 1-Klick-Optionen |
| Hyperfokus erschoepft (Erfahrungswissen der Nutzergemeinschaft, [Kat. C]) | Puffer-Zelle: Ueber-Limit-Abschluesse zahlen vollen Ertrag plus Ausgleichs-Token, einloesbar nur an Leicht-/Ruhe-Tagen | Jede erledigte Aufgabe eines ueberplanten Tages laedt den Puffer; Einloesung bucht +1 Energiezelle und +40 Bauteile |
| Erfolgs-Blindheit — SDT-Kompetenz (Deci/Ryan, [Kat. A]) | Recap-Zeitraeume + Wochen-Rueckblick: jederzeit sichtbar, was geschafft wurde | Zaehler speisen sich aus echten Abschluessen (Aufgaben, Unterpunkte, Brocken, Takt-Tage, Entlastungen, Kisten) |
| Fristen-/Verlustsensibilitaet (NREF-Konstitution: keine Strafe bei verstrichenen Fristen) | Woche ohne Streak-Zwang, Kapsel ohne Kette, Vorrat ohne Verfall, Zieldatum ohne Frist | 3 ausgewogene Tage frei verteilt; verpasste Wochen buchen nichts nach; ungeplante Aufgaben verfallen nie |

**Scope-Zaune (nicht enthalten):** keine neuen Waehrungen (Puffer-Zelle ist ein Ausgleichs-Token, dessen Einloesung bestehende Kanaele bucht; Resonanz ist ein Faktor, kein Gut); keine neuen Dock-Buttons (alles lebt im bestehenden Planer-Drawer); keine starren Uhrzeiten (weiche Schichten); keine Streak-/Kettenlogik (Kapsel: 3 Tage beliebig innerhalb der KW); keine Benachrichtigungen, Erinnerungen oder `2 von 3`-Nudges; kein Auto-Scheduling (ungeplante Aufgaben bleiben unveraendert im Vorrat, kein stiller Eingriff); kein Multi-User-Sync; kein Rating/Ranking; keine Frist-Alarme irgendeiner Art. Alles Weitere geht auf die Ideenliste (§9), nicht in den Bau.

### 2. Bauauftrag W1–W8 (Traceability REQ-GJ-79..86, Annotationspflicht `// @req REQ-GJ-nn`)

#### W1 · Planer-Konsolidierung, Tages-Zuweisung, Schichten & Fokus-Modus (`// @req REQ-GJ-79`)

- **Regeltext:** Der Aufgaben-Drawer wird zum 5-Tab-Planer `Heute | Woche | Leitstern | Ideen | Rueckblick` (GENAU fuenf Segmente, keine sechste Struktur): Der bisherige Fokus-Tab heisst kuenftig `Heute`; der bisherige `Vorrat`-Tab entfaellt als eigenes Segment — ungeplante Aufgaben bleiben als Pool im `Woche`-Tab verlustfrei erreichbar; das bisherige `Erledigt`-Protokoll zieht chronologisch unterhalb der Recap-Karten in den Tab `Rueckblick` (bestehende `ErledigtLog.tsx` wird weiterverwendet, keine Neuimplementierung); `Leitstern`/`Ideen` bleiben unangetastet (4B-Inhalte). JEDE Aufgabe erhaelt `scheduledDate: 'YYYY-MM-DD' | null` — die EINE Planungs-Wahrheit: `null` = Vorrat (verlustfrei erreichbar, keine Frist, kein Verfall, kein automatisches Verschieben), ISO-Datum = geplant auf diesen Kalendertag. Invariante: `status: 'focus'` ⇔ `scheduledDate === dayIsoOf(now)`; `status: 'backlog'` ⇔ `scheduledDate !== heute` (Vorrat ODER ein anderer Tag); `status: 'done'` unveraendert. Die Tagesgrenze wird lazy ausgewertet (beim Laden und bei jeder Planer-Interaktion via `dayIsoOf(now)`; kein Timer, kein Mitternachts-Weckruf): gestrige `focus`-Aufgaben werden als Vortags-Rest erkannt (W3). Migration (einmalig, verlustfrei, Normalize): bestehende `focus`-Aufgaben erhalten `scheduledDate = heute`, `backlog` → `null`, `done` → `null` (Chronologie laeuft weiter ueber `doneAtMs`); Aufgaben-Anzahl-Invariante. Neuanlagen (`createTask`) landen weiterhin auf Heute; `scheduledDate === null` bleibt jederzeit per Drag-and-Drop, 1-Klick-Tagesauswahl und `Parken` erreichbar und umgekehrt. Abhaken bleibt ausschliesslich im `Heute`-Tab moeglich (Vorrat und Woche-Zukunft: erst auf Heute ziehen — bestehende UX-Logik, keine neuen Abhak-Pfade). Weiche Schichten `start | kern | ausklang` im `Heute`-Tab (Default `'start'`, Entscheidungs-Log 6): frei per Klick/Drag verschiebbar, keine Uhrzeiten, keine Pflicht, keine Bewertung. `Woche`-Tab: naechste 7 Tage je mit Tages-Modus, Fix-Blockern, Last-Balken (`belegt / Limit`, ganzzahlig — die offene Planung des Tages) und Leitstern-Zieldatum-Markierung (Anker 3); Aufgaben verschieben sich per Drag-and-Drop UND per 1-Klick-Tagesauswahl (Tastatur-tauglich, das bestehende ARIA-Tablist-Muster des Planers bleibt) zwischen allen Tagen und in beide Richtungen Tag↔Vorrat. Tages-Konfiguration `dayConfig` je Datum (nur bewusste Nutzer-Entscheidungen werden gespeichert): `mode: 'normal' | 'leicht' | 'ruhe' | 'eigenwert'` + `customLimit?: 2..12` (nur bei `eigenwert`; ausserhalb des Fensters freundliche Begrenzung, null Diff) + `blockers?: Array<'longAppt' | 'fullDay'>`; fehlt ein Eintrag, gilt `normal` — bzw. automatisch `leicht`, wenn der BESTEHENDE Leichter Tag an diesem Datum aktiv ist (kein zweiter Leichter-Tag-Speicher: die bestehende Quelle bleibt Wahrheit). Fix-Blocker `Langer Termin` (+2) und `Voller Tag` (+4) wirken als zusaetzliche Lastpunkte auf die Tages-Bilanz (W2), transparent im Kopf angezeigt. Fokus-Modus `Nur 1 Ding jetzt`: 1-Klick auf eine offene Heute-Aufgabe blendet die uebrige Liste aus und zeigt genau diesen Schritt als ruhige Fokus-Karte am Buehnenrand (halbtransparent, minimal gerahmt, Diorama bleibt sichtbar); optionaler, straffrei abbrechbarer Timer mit Presets 10 / 15 / 25 Minuten aus `dayLoad.focusTimerPresetsMin` (Abbruch ohne jeden Nachteil; Ablauf = ruhige Notiz ohne Alarm, ohne Rot, ohne Ton im `calm`); Esc beendet den Fokus, Fokus-Rueckgabe zum Ausloeser.
- **Akzeptanz (DOM/Unit):**
  - Tab-Struktur: exakt 5 Segmente (`planner-tab-*`), keine sechste Struktur; Dock weiterhin exakt 5 Buttons, kein sechster (Screenshot-Beweis); TopBar/Dock-Hoehen unveraendert.
  - Migration: Anzahl offener/erledigter Aufgaben vor/nach Upgrade identisch (Invariante); Zuordnung focus→heute, backlog→null, done→null nach Reload persistiert.
  - Invariante `status ⇔ scheduledDate` nach jeder Verschiebe-Aktion, nach injiziertem Mitternachtswechsel und nach Reload (Assert-Matrix); Verschieben ist atomar (kein Zwischenstand focus-ohne-Datum).
  - Vorrat: `scheduledDate === null` ohne Frist/Verfall; kein Auto-Move ueber Zeit (injizierte Nacht: Diff = 0); Vorrats-Pool im `Woche`-Tab sichtbar und per Klick/Drag planbar.
  - Schichten: jede Heute-Aufgabe in genau einer Schicht; Schichtwechsel per Klick/Drag persistiert (Reload-Roundtrip); Default `'start'`.
  - `dayConfig`: mode/customLimit/blockers persistieren je Datum; `leicht` koppelt an den bestehenden Leichten Tag (keine Dopplung im Save); `customLimit` ausserhalb 2..12 wird freundlich begrenzt, null Diff.
  - Fokus-Modus: genau 1 Fokus-Karte sichtbar, uebrige Liste ausgeblendet (DOM-Assert); Timer-Werte 10/15/25 aus Parametern; Abbruch/Ablauf ohne Kosten; Esc + Fokus-Rueckgabe; `calm`: statisch, still, 0 Partikel, kein Ton.

#### W2 · Last-Rechner `computeDayLoad` & sanfte Bremse (`// @req REQ-GJ-80`)

- **Regeltext:** `computeDayLoad(state, dateIso)` liefert `{ belegt, planLast, limit }` — alles Math.floor-Ganzzahlen. Gewichte aus `dayLoad` (Kleiner Schritt 1, Standard 2, Grosser Brocken 4). **belegt** = Summe der Last GEPLANTER OFFENER Aufgaben des Tages (`scheduledDate === dateIso`, `status !== 'done'`) + Fix-Blocker-Last — die Formel des Briefings wortgenau; **planLast** = Summe der Last ALLER fuer den Tag geplanten Aufgaben (offen + erledigt) + Fix-Blocker-Last; **limit** = Modus-Limit (`normal` 8, `leicht` 4 — automatisch bei Leichter Tag, `ruhe` 2, `eigenwert` customLimit 2..12). Fix-Blocker senken die FREIE Kapazitaet, indem ihr Betrag die Belegt-Seite belastet (Entscheidungs-Log 3). Ruhende Ketten-Schritte (`chainLink.resting`) zaehlen NICHT hinein (4B-W6-Kopplung bleibt). Anzeige-Heimat: Die Kopfzeile des `Heute`-Tabs zeigt `planLast / limit` (z. B. `10 / 8` — GAME-VISION-Beispiel, stabil und ruhig: das Ueberlast-Zeichen schrumpft nicht durch Abhaken); der Last-Balken des `Woche`-Tabs zeigt `belegt / limit` (Fortschritt wird sichtbar, GAME-VISION-Wortlaut). Sanfte Bremse: Bei `planLast > limit` zeigt die Kopfzeile den 1-Klick-Button `Sanft entlasten`; Okafor gibt EINMAL pro Kalendertag (`okaforHintDayKey`-Guard) einen warmen Hinweis (Varianten aus `cadence.okaforHintSayings`, kein Sofort-Repeat; `calm`: stille statische Zeile) — kein zweiter Hinweis am selben Tag, keine Wiederholung nach Reload. `Sanft entlasten` schlaegt den juengsten `Grossen Brocken` des Tages vor: (a) auf den naechsten Tag mit Luft schieben (1-Klick: Zieltag erfuellt `belegt + brockenLast <= limit`; anderer Tag frei waehlbar) ODER (b) zerlegen → oeffnet den BESTEHENDEN `BreakdownDialog` (Anker 1; die Zerlege-Kette laeuft unveraendert durch `breakdown.ts`). Ueberlastung bleibt erlaubt: kein Block, keine Sperre, keine Strafe — die Bremse ist ein Angebot; die Puffer-Zelle (W6) greift schuetzend, wenn trotzdem weitergearbeitet wird.
- **Akzeptanz (Unit/DOM):**
  - `computeDayLoad`: Gewichte-Summen je Gewicht; Differenzierung `belegt` vs. `planLast` bei teilweiser Erledigung; Blocker-Last 2/4; Modus-Limits 8/4/2; `eigenwert` 2..12; ruhende Ketten-Schritte ausgeschlossen — je Assert ganzzahlig.
  - Kopfzeile: `planLast / limit` ganzzahlig; Woche-Balken: `belegt / limit` ganzzahlig; kein roter Ton in irgendeiner Last-Darstellung (Farb- und String-Audit: 0 Treffer `ueberfaellig`, `zu viel`, Alarm-Vokabular).
  - Okafor-Hinweis: exakt 1x pro dayKey; erneutes Ueberladen desselben Tages ohne zweiten Hinweis; Reload ohne Wiederholung; mind. 4 Varianten; kein `du solltest`-Druckvokabular (String-Audit).
  - `Sanft entlasten`: Vorschlags-Zieltag erfuellt `belegt + last <= limit` (Assert); Zerlege-Pfad oeffnet dieselbe `BreakdownDialog`-Komponente (Grep-Audit: genau EIN Zerlege-Dialog im `src/gamejam/`-Baum); nach Verschieben aktualisiert die Kopfzeile im selben Tick.

#### W3 · Straffreie Vortags-Uebernahme (`// @req REQ-GJ-81`)

- **Regeltext:** Offene Aufgaben vergangener Tage (`scheduledDate < heute`, `status !== 'done'`) erzeugen beim Oeffnen des `Heute`-Tabs je Aufgabe eine ruhige Auswahl: `Heute mitnehmen` (`scheduledDate = heute`, Schicht bleibt), `Auf freien Tag schieben` (Vorschlag: naechster Tag, dessen `belegt + Aufgabenlast <= limit`; Ziel frei waehlbar), `Parken` (`scheduledDate = null` → Vorrat, verlustfrei, ohne Datum, ohne Frist). Die Auswahl erscheint hoechstens 1x pro Aufgabe und Kalendertag (dayKey-Guard); eine Entscheidung beendet die Abfrage dieser Aufgabe am selben Tag endgueltig. KEIN rotes Ueberfaelligkeits-Zeichen, kein `seit X Tagen`, kein Zaehler offener Vortage, kein `Verspaetet` — Vortags-Rest ist schlicht weiterhin verfuegbares Material (NREF-Regel `Keine Bestrafung oder Streak-Verlust bei verstrichenen Fristen`, §7). Nichts wird je automatisch verschoben, nichts verfaellt; auch im Vorrat existiert keine versteckte Frist.
- **Akzeptanz (DOM/Unit):**
  - Vortags-Aufgabe zeigt die 3 Optionen (DOM-Assert); `Heute mitnehmen` → `scheduledDate = heute` + `status: 'focus'` (persist); `Auf freien Tag schieben` → Zieltag erfuellt die Luft-Bedingung; `Parken` → `scheduledDate = null`, Aufgabe im Woche-Pool sichtbar und ohne jedes Fristenzeichen (DOM-Assert).
  - Farb-/String-Audit: 0 rote Ueberfaelligkeits-Markierungen; 0 Treffer `ueberfaellig`/`verspaetet`/`seit X Tagen`.
  - Kein Auto-Move: injizierte Mitternacht veraendert nichts (Diff-Assert); nach Entscheidung keine erneute Abfrage derselben Aufgabe am selben Tag; neuer Kalendertag erlaubt eine neue ruhige Abfrage.

#### W4 · Takt-Bonus & Generator-Resonanz (`// @req REQ-GJ-82`)

- **Regeltext:** Bedingung (1x/Kalendertag, idempotent, dayKey-Guard `taktDayKeys`): mindestens 1 Aufgabe der Schicht `kern` des HEUTIGEN Tages wurde erledigt (`scheduledDate = heute`, `shift = 'kern'`, `status: 'done'` mit `doneAtMs` im heutigen Kalendertag) UND `planLast(heute) <= limit(heute)` — die PLANQUALITAET entscheidet, nicht die Restlast (Entscheidungs-Log 2). Auszahlung in EINER Transaktion: +1 Energiezelle, +3 Sternenstaub (bestehende Kanaele/Ressourcen) und Generator-Resonanz +15 % bis Tagesende — `derived.ts` erhaelt das additive Feld `taktResonanceFactor` (`1 + taktResonanzPercent / 100`, wenn `taktDayKeys` den heutigen dayKey enthaelt, sonst `1.0`) und die bestehende Bauteile/min-Berechnung multipliziert diesen Faktor ein; `deriveBonuses` bleibt die EINE Bonus-Ableitung (kein Parallel-Pfad, kein zweiter Resonanz-Kanal, keine Aenderung existierender Bonus-Felder). `Bis Tagesende` = bis der dayKey wechselt (lazy Auswertung beim Lesen; kein Timer, kein Weckruf). Die Auszahlung ist still und warm: `calm` statische Zeile, 0 Partikel, 0 Ton; `balanced` sanfter Cue + Floating-Numbers; `vivid` Glut-Impuls + dezente Partikel Richtung Szene (`ParticlePool`). Alle Anzeigen Math.floor-Ganzzahlen.
- **Akzeptanz (Unit/DOM):**
  - Bedingungs-Matrix: Zahlung EXAKT bei (Kern erledigt ∧ `planLast` ≤ Limit) — nicht bei Kern-Erledigung im Ueberlimit, nicht bei Nicht-Kern-Erledigung im Limit, nicht ohne Kern-Erledigung (je Assert).
  - Idempotenz: 2. Kern-Erledigung desselben Tages zahlt nicht erneut; Reload zahlt nicht nach; `taktDayKeys`-Eintrag + Buchung im selben commit (kein Crash-Fenster).
  - Resonanz: Bauteile/min mit/ohne aktiven Takt = exakter Faktor 1,15 (Faktor-Assert auf die Rate; Ganzzahl-Floor in der Anzeige); injizierter Tageswechsel: Faktor faellt auf 1,00.
  - Save-Roundtrip: `taktDayKeys` + Energiezellen/Sternenstaub-Buchung persistiert; 4B-Zaehler unveraendert.
  - Sensory: `calm` 0 Partikel, 0 Ton (DOM-Assert); Logik in allen drei Stufen identisch.

#### W5 · Kalibrierungs-Bonus (`// @req REQ-GJ-83`)

- **Regeltext:** Bedingung (1x/Kalendertag, idempotent, dayKey-Guard `kalibrationDayKeys`): die `planLast` des heutigen Tages war im Lauf des Kalendertags mindestens einmal `> limit` (Ueberladung registriert) UND wurde danach durch bewusste Nutzungsaktion auf `<= limit` gebracht — gueltige Aktionen: Verschieben einer heutigen Aufgabe auf einen anderen Tag (Drag-and-Drop oder 1-Klick-Tagesauswahl), Parken einer heutigen Aufgabe in den Vorrat, oder Entlasten durch die BESTEHENDE Zerlege-Werkbank (Zerlegen eines heutigen `Grossen Brocken` via `BreakdownDialog` — Anker 1; die sichtbaren Schritte zaehlen gemaess W2 in die Last, ruhende nicht). Auszahlung in EINER Transaktion: +20 XP (bestehender Rang-Pfad inkl. moeglicher Rang-Banner) + warme Okafor-Bestaetigung (Varianten aus `cadence.okaforKalibrationSayings`, kein Sofort-Repeat; `calm`: stille statische Zeile). Nur echte Nutzeraktionen zaehlen: kein Zeitablauf `entlastet`, kein Auto-Abbau; Loeschen einer Aufgabe ist KEINE Entlastung (die bestehende Loesch-Mechanik bleibt unberuehrt). Takt (W4) und Kalibrierung sind bewusst kombinierbar: ein kalibrierter Tag kann danach noch Takt erreichen (Doppel-Anerkennung fuer Korrektur + Lieferung, Entscheidungs-Log 4).
- **Akzeptanz (Unit/DOM):**
  - Flow-Matrix: Ueberladung → Verschieben → +20 XP exakt 1x; Ueberladung → Zerlegen → +20 XP exakt 1x; Ueberladung → Parken → +20 XP exakt 1x; ohne registrierte Ueberladung: 0 Zahlung; erneutes Ueberladen + Entlasten am selben Tag: keine 2. Zahlung (dayKey-Guard); Reload ohne Nachzahlung.
  - Buchung: exakt `calibrationBonusXp` (Ganzzahl-Diff); Okafor-Bestaetigung im selben Commit-Tick wie die Buchung.
  - Zerlege-Pfad: Kalibrierung durch `BreakdownDialog` belegt die Anker-1-Verdrahtung (kein zweiter Zerlege-Pfad, Grep-Audit).

#### W6 · Puffer-Zelle — Hyperfokus-Schutz (`// @req REQ-GJ-84`)

- **Regeltext:** Jede erledigte Aufgabe an einem Tag mit `planLast > limit` (Bewertung zum Abschluss-Zeitpunkt) liefert den VOLLSTAENDIGEN, unveraenderten NREF-Ertrag (`previewTaskRewards`, Rang-Faktor inklusive — keine Degression, keine Nullstellung) und laedt ZUSAETZLICH die Puffer-Zelle auf: `pufferStored: 0..2`, MAX 2 speicherbar; eine Ladung ueber Cap hinaus bleibt stilles No-Op auf den Zaehler, der Ertrag der Aufgabe bleibt unveraendert voll. Die Puffer-Zelle ist KEINE neue Waehrung — sie ist ein Ausgleichs-Token, dessen Einloesung bestehende Kanaele bucht. Einloesung: 1-Klick auf die Puffer-Anzeige im Planer-Kopf des `Heute`-Tabs (ruhiges Lucide-Icon + ganzzahliger Stand `0..2`) — moeglich NUR an Tagen mit Modus `leicht` oder `ruhe`; bucht +1 Energiezelle und +40 Bauteile (bestehende Kanaele, Ganzzahlen) und senkt `pufferStored` um 1, in EINER Transaktion. An `normal`/`eigenwert`-Tagen bleibt der Button ruhig inaktiv mit sanftem Hinweis (`An einem leichten oder ruhigen Tag einloesbar`) — kein Countdown, keine Drucksprache. KEIN Verfall: Puffer bleiben unbeschraenkt liegen (auch ueber Wochen und Reloads), verfallen nie — NREF `kein Verfall`. KEIN TopBar-Zusatz: die Puffer-Anzeige lebt im Planer; das 52-px-Budget bleibt unangetastet.
- **Akzeptanz (Unit/DOM):**
  - Ladung: Abschluss unter `planLast > limit` laedt +1 (Diff-Assert); jede weitere solche Aufgabe laedt weiter bis Cap; 3. Ladung bei Stand 2 → Stand bleibt 2 (Cap-Assert), Ertrag der Aufgabe bleibt exakt `previewTaskRewards` (Gleichheits-Assert).
  - Einloesung: nur an `leicht`/`ruhe` moeglich (Button-Zustands-Assert an `normal`/`eigenwert`); Klick bucht +1 Zelle +40 Bauteile exakt 1x, `pufferStored` −1, alles in EINER Transaktion; Reload persistiert.
  - Verfall: Puffer-Stand ueber injizierte Woche/nach Reload unveraendert; kein Ablauf-Codepfad (Grep-Audit: kein TTL/Verfall auf `pufferStored`).
  - Anzeige ganzzahlig 0..2; TopBar-Hoehe unveraendert mit/ohne Pufferstand (Screenshot-Beweis).
  - Sensory: `calm` statisch, still, 0 Partikel; Logik in allen drei Stufen identisch.

#### W7 · Wochen-Versorgungskapsel (`// @req REQ-GJ-85`)

- **Regeltext:** Kalenderwoche = Montag..Sonntag (lokal, aus `dayIsoOf` abgeleitet). Ausgewogener Tag = Kalendertag mit Takt-Auszahlung (`taktDayKeys`). Erreicht die laufende KW `capsuleBalancedDaysThreshold` (3) ausgewogene Tage, landet GENAU 1 kostenlose Versorgungskiste: mit dem 3. Takt-Tag automatisch und atomar (commit) auf der Rampe, wenn frei — sonst reiht sie sich FIFO in die BESTEHENDE Kisten-Warteschlange `goalCrates` ein und rueckt bei Pad-Freigabe automatisch nach (`releaseNextGoalCrate`) — Anker 4: Pad-Invariante (exakt EINE Kiste auf der Rampe, Phase-2-Flugstart-Blockade) unangetastet; Oeffnung laeuft durch die bestehende Zeremonie mit Klartext-Buchung ueber das Loot-Journal (`goalCrateSeq`; neuer Ursprungs-Schluessel `Versorgung`, gleiche Buchungsstruktur — kein zweiter Kisten-Kanal). Inhalt fest und transparent (Klartext VOR dem Oeffnen sichtbar; Materialwahl deterministisch ueber das bestehende Loot-Journal/Seq-Zaehler — kein neuer Zufallskanal): `capsuleParts` Bauteile, `capsuleStardust` Sternenstaub, `capsuleMaterialCount` Material aus dem transparenten S1/S2-Pool. GENAU 1x/Woche (`capsulePaidWeekKey`-Guard): weitere ausgewogene Tage derselben KW zaehlen keine zweite Kiste. KEIN Streak-Zwang: die 3 Tage muessen nicht aufeinanderfolgen; eine Woche ohne 3 ausgewogene Tage verliert nichts und bucht nichts nach — jede KW startet mit frischer Zaehlung. Kein `2 von 3`-Nudge, keine Benachrichtigung, kein Erinnerungsdruck — der KW-Fortschritt lebt ausschliesslich in der Wochen-Rueckblick-Karte (W8).
- **Akzeptanz (Unit/DOM):**
  - Schwelle: 3. Takt-Tag der KW → genau 1 Kiste (Buchung + `capsulePaidWeekKey`); 4./5. Takt-Tag derselben KW → keine 2. Kiste (Guard-Assert).
  - Queue: Rampe belegt → Kiste in `goalCrates` (FIFO-Position, Reihenfolge beweisbar); Pad-Freigabe → Landung + bestehende Oeffnungs-Zeremonie; Doppel-Oeffnen No-Op; alle Phase-2-Kisten- und Pad-Tests bleiben gruen.
  - KW-Grenze: injizierter Sonntag→Montag-Wechsel → Zaehlung startet bei 0, keine Kisten-Schuld, keine Nachzahlung; Woche mit 2 ausgewogenen Tagen → 0 Kisten.
  - Transparenz: Klartext-Inhalt (Bauteile/Sternenstaub/Material) vor dem Oeffnen; Buchungswerte === Parameterwerte (Ganzzahl-Diff); Materialwahl deterministisch (Seq-Assert; kein neuer Zufallskanal, Grep-Audit).

#### W8 · Recap-Zeitraeume & Wochen-Rueckblick (`// @req REQ-GJ-86`)

- **Regeltext:** `computeRecapStats` (`engine/venture/recap.ts`) wird um die 4A-Zaehler ERWEITERT — gleiche Funktion, gleiches Zeitraum-Fenster-Argument (`RecapRange`), keine zweite Filter-Pipeline: erledigte Aufgaben (`doneAtMs`), erledigte Unterpunkte (Checklisten-Eintraege; Zeitraum-Filter nur mit `doneAtMs`-Stempel — Eintraege ohne Stempel zaehlen nur ins Fenster `Gesamt`, kein Rueckrechnen, kein Verlust), abgeschlossene Grosse Brocken (erledigte `big`-Aufgaben inkl. zerlegter Ketten-Anker, `doneAtMs`), Takt-Tage (`taktDayKeys` im Fenster), Entlastungen/Kalibrierungen (`kalibrationDayKeys` im Fenster), geoeffnete Kisten (bestehendes Loot-Journal: Expedition/Etappe/Versorgung), Module (Fertigungs-Zeitstempel, soweit vorhanden — sonst nur `Gesamt`, kein Rueckrechnen), Rang (aktueller Rang, Zustandsanzeige, kein erzwungenes Zeitraum-Delta). Die 4B-Zaehler (Etappen, verewigte Leitsterne, geparkte Funken, durchgezogene Ketten) und deren Karten/Chronik bleiben unveraendert erhalten und in ALLEN Fenstern sichtbar (Anker 2; Vorher/Nachher-Regression). Der bestehende Zeitraum-Schalter `Heute | Diese Woche | Gesamt` bleibt OBEN im `RueckblickTab` ueber den 4B-Karten/Chronik positioniert und steuert jetzt saemtliche Karten. Wochen-Rueckblick-Karte: ruhige, Esc-schliessbare Karte mit warmem Okafor-Fazit (Varianten aus `cadence.okaforWeekReviewSayings`, kein Sofort-Repeat) — strikt positiv, null Vorwuerfe bei leeren oder ruhigen Tagen; Inhalt: KW-Fortschritt 0..3 ausgewogener Tage (ganzzahlig; bei Erreichen der Schwelle gedeckelt: Anzeige `3`, keine `4 von 3`-Ueberschussformulierung) und die Highlights der Woche aus den Recap-Zaehlern. Oeffnet automatisch GENAU 1x je Kalenderwoche (`weekReviewSeenWeekKey`-Ledger) — beim ersten Planer-Oeffnen nach Wochenwechsel; verpasste Wochen stapeln KEINE Karten nach (keine Kartenschuld); jederzeit per Button `Wochen-Rueckblick` im Tab `Rueckblick` oeffenbar. Das Erledigt-Protokoll (`ErledigtLog.tsx`) lebt chronologisch unterhalb der Recap-Karten (Struktur aus W1, hier verortet).
- **Akzeptanz (DOM/Unit):**
  - Fenster-Korrektheit je neuem Zaehler (injizierte Uhr: heute / KW-Montag / Gesamt; `doneAtMs`- bzw. `dayKey`-basiert).
  - 4B-Regression: Etappen-/Leitstern-/Funken-/Ketten-Zaehler, Chronik und deren Karten zeigen identische Werte und Formulierungen vor/nach dem 4A-Bau (Diff-Assert).
  - Kisten-Zaehler deckt Expedition/Etappe/Versorgung (Journal-Assert ueber alle drei Urspruenge).
  - Wochen-Rueckblick: Auto-Oeffnung exakt 1x/KW (Ledger-Assert); 2 Wochen Pause → genau 1 Karte (keine Stapelung); Button jederzeit verfuegbar; Esc schliesst + Fokus-Rueckgabe; KW-Fortschritt ganzzahlig 0..3, bei 3 gedeckelt; String-Audit: 0 Treffer Defizit-/Vorwurfs-Vokabeln (`fehlen`, `nur`, `noch nicht`, `musstest`); `calm`: statisch, 0 Partikel, 0 Ton; `vivid`: sanfter Glanzsaum, kein Burst.
  - Rang-Karte ganzzahlig; `ErledigtLog` unterhalb der Recap-Karten sichtbar, ohne Ueberdeckung.

### 3. Parameterblock (NEU in `src/gamejam/config/jamParameters.ts`; Bloecke `dayLoad` + `cadence` im bestehenden camelCase-Stil; JEDER Key mit `// @req REQ-GJ-nn`; Logik liest nur)

| Block | Key | Soll-Startwert | Req |
| --- | --- | --- | --- |
| dayLoad | `weightSmall` / `weightStandard` / `weightBig` | 1 / 2 / 4 (Lastpunkte je Gewicht) | REQ-GJ-80 |
| dayLoad | `limitNormal` / `limitLight` / `limitRest` | 8 / 4 / 2 (Modus-Limits; `leicht` automatisch bei Leichter Tag) | REQ-GJ-80 |
| dayLoad | `limitCustomMin` / `limitCustomMax` | 2 / 12 (Eigenwert-Fenster) | REQ-GJ-79 |
| dayLoad | `blockerLongApptLoad` / `blockerFullDayLoad` | 2 / 4 (Kapazitaetsabzug als Lastpunkte) | REQ-GJ-79 |
| dayLoad | `focusTimerPresetsMin` | `[10, 15, 25]` | REQ-GJ-79 |
| cadence | `taktCellBonus` / `taktStardustBonus` | 1 Energiezelle / 3 Sternenstaub | REQ-GJ-82 |
| cadence | `taktResonanzPercent` | 15 (Faktor `1 + p / 100` in `derived.ts`) | REQ-GJ-82 |
| cadence | `calibrationBonusXp` | 20 | REQ-GJ-83 |
| cadence | `pufferCap` | 2 (MAX speicherbar) | REQ-GJ-84 |
| cadence | `pufferRedeemCells` / `pufferRedeemParts` | 1 / 40 (Einloesung an `leicht`/`ruhe`) | REQ-GJ-84 |
| cadence | `capsuleBalancedDaysThreshold` | 3 (pro KW Montag–Sonntag) | REQ-GJ-85 |
| cadence | `capsuleParts` / `capsuleStardust` / `capsuleMaterialCount` | 60 / 2 / 1 (Material aus transparentem S1/S2-Pool) | REQ-GJ-85 |
| cadence | `okaforHintSayings` / `okaforKalibrationSayings` / `okaforWeekReviewSayings` | je 4 warme Varianten (Array, Muster `okaforParkSayings`) | REQ-GJ-80 / 83 / 86 |

Gewichte, Modus-Limits, Eigenwert-Fenster 2..12, Blocker-Deltas, Timer-Presets 10/15/25, Takt- (+1 Zelle / +3 Staub / +15 %), Kalibrierungs- (+20 XP) und Puffer-Werte (Cap 2, +1 Zelle / +40 Bauteile) sowie die Kapsel-Schwelle 3/Woche sind durch das User-Briefing bzw. GAME_VISION §6 festgelegt. Die Kisten-Inhaltswerte (60/2/1) und die Spruch-Anzahl (je 4) sind **Startwerte zum Ausprobieren — Designentscheidungen, nicht belegt**. Splitting-Entscheidung: `dayLoad` (Struktur & Kapazitaet: Gewichte, Limits, Blocker, Timer) und `cadence` (Rhythmus & Boni: Takt, Kalibrierung, Puffer, Kapsel, Sprueche) statt einem einzigen Block — kleinere Review-Diffs, klare Ownership; Logik-Module lesen NUR hier (keine Magic Numbers im Code).

### 4. Save-Schema-Addon (`gamejam.venture.v4` — ADDITIV, Version BLEIBT 4, kein Bump)

Normalize-Befuellung wie Phase 2/3/4B: fehlende Felder erhalten Defaults, aeltere v4-Staende laden ohne Migrationsschmerz, nichts wird verworfen — 4B-Felder laden verlustfrei (Anker 5). `DayConfig` ist ein Spezialobjekt mit `mode: 'normal' | 'leicht' | 'ruhe' | 'eigenwert'`, optional `customLimit: number` (2..12, nur bei `eigenwert` bewertet) und optional `blockers: Array<'longAppt' | 'fullDay'>`; die Migration der Aufgaben obliegt W1.

| Feld | Typ | Default |
| --- | --- | --- |
| `TaskItem.scheduledDate` | `'YYYY-MM-DD' \| null` | `null` (Migration: focus→heute, backlog→null, done→null) |
| `TaskItem.shift` | `'start' \| 'kern' \| 'ausklang'` | `'start'` |
| `dayConfigs` | `Record<'YYYY-MM-DD', DayConfig>` (nur bewusste Nutzer-Entscheidungen; ohne Eintrag gilt `normal`, bzw. `leicht` bei aktivem Leichten Tag) | `{}` |
| `taktDayKeys` | `string[]` (append-only; jeder Takt-Auszahlungstag exakt einmal — speist Idempotenz, Resonanz und Recap) | `[]` |
| `kalibrationDayKeys` | `string[]` (append-only; jede Kalibrierungs-Auszahlung exakt einmal — speist Idempotenz und Recap `Entlastungen`) | `[]` |
| `okaforHintDayKey` | `string \| null` (1x/Tag Ueberlastungs-Hinweis) | `null` |
| `pufferStored` | `number` (0..2, kein Verfall) | `0` |
| `capsulePaidWeekKey` | `string \| null` (letzte KW mit Kapsel-Buchung) | `null` |
| `weekReviewSeenWeekKey` | `string \| null` (letztes Auto-Oeffnen der Wochen-Rueckblick-Karte) | `null` |
| `ChecklistItem.doneAtMs` | `number \| null` (additiv; Alteintraege ohne Stempel zaehlen nur `Gesamt`) | `null` |

Persistenzregeln unveraendert: dirty-flag Autosave mit ~1500 ms Debounce, Flush bei `pagehide`/`visibilitychange`, Multi-Tab-Waechter respektiert; alle 4A-Aktionen buchen ueber `commit()` (LEKTIONEN P1/P3). `saveFormat.version` bleibt 4.

### 5. UI-Layoutbudgets & Sensory-Verhalten (hartes Gate, Logik identisch)

- **Budgets:** TopBar max. 52 px unveraendert (KEIN neuer Chip — die Puffer-Anzeige lebt im Planer) · Bottom-Dock max. 56 px · exakt 5 Dock-Buttons (KEIN sechster) · freie Buehne mind. 75 % (die Fokus-Karte rahmt die Szene, ueberdeckt sie nicht) · Planer bleibt 5-Tab-Struktur `Heute | Woche | Leitstern | Ideen | Rueckblick`, keine sechste Struktur · Drawer-Shell: Inset top 52 / bottom 56, Esc-Kaskade, Fokus-Falle, Fokus-Rueckgabe (bestehende Verdrahtung unangetastet) · EIN Audio-Mute-Button · EINE Reiz-Modus-Flaeche (keine zweite).
- **Zeichen-Disziplin:** 0 Unicode-Emojis, 0 Unicode-Haekchen (U+2713/U+2714 und Verwandte) — Abhaken ausschliesslich Lucide-SVG; alle sichtbaren Zahlen `Math.floor`-Ganzzahlen (`tabular-nums`); keine Bracket-Badges; keine TODO-Platzhalter; Last-, Kapazitaets- und Rueckblicks-Texte ohne Druckvokabular (String-Audit je Workpackage).

| Moment | calm | balanced | vivid |
| --- | --- | --- | --- |
| Takt-Bonus-Auszahlung | statische Zeile, still | sanfter Cue + Floating-Numbers | Glut-Impuls + dezente Partikel Richtung Szene |
| Kalibrierungs-Bonus | stille XP-Zeile | Floating-XP + sanfter Cue | dezenter Impuls + Button-Bounce |
| Puffer-Ladung / -Einloesung | statischer Zahlenwechsel | 0,25-s-Uebergang | sanfter Impuls, kein Burst |
| Kapsel-Landung / -Oeffnung | statisch, still (bestehende Zeremonie) | sanfte Enthuellung | dezente Funken via `ParticlePool` |
| Wochen-Rueckblick-Karte | statisch, still | 0,25-s-Fade | sanfter Glanzsaum, kein Burst |
| Fokus-Modus `Nur 1 Ding jetzt` | ruhig, still, Timer ohne Ton | ruhig, dezente Zahlenaktivitaet | ruhig, dezente Zahlenaktivitaet (bewusst keine Steigerung) |
| Vortags-Auswahl (W3) | statisch, ruhiges Cyan/Violett | statisch (bewusst ruhig) | statisch (bewusst ruhig) |
| Okafor-Ueberlastungs-Hinweis | stille statische Zeile | statische Zeile (bewusst ruhig) | statische Zeile (bewusst ruhig) |

### 6. E2E-Abnahme-Szenarien (Live-Flows; Grundlage spaeterer Playwright-Suiten; die 4 Szenarien des Briefings wortgetreu)

1. **Ueberladung > 8 → ruhiger Hinweis + `Sanft entlasten` → Kalibrierungs-Bonus 1x + Reload-Persistenz:** Tag `normal` (Limit 8) → 3 Standard-Aufgaben + 1 Grossen Brocken auf heute planen → Kopfzeile zeigt `10 / 8` → Okafor-Hinweis exakt 1x (warm, kein Rot) → `Sanft entlasten` → Vorschlag: juengster Brocken auf Tag mit Luft → 1-Klick-Verschiebung → `planLast` ≤ 8 → Kalibrierungs-Bonus +20 XP exakt 1x + Okafor-Bestaetigung → Reload: Bonus nicht erneut gezahlt, Brocken auf dem Zieltag, Kopfzeile klein.
2. **Woche: Klick UND Drag&Drop-Verschiebung, Last-Balken ganzzahlig:** Woche-Tab → Aufgabe A per 1-Klick-Tagesauswahl auf Uebermorgen → Quell- und Ziel-Last-Balken aktualisieren ganzzahlig → Aufgabe B per Drag-and-Drop auf einen anderen Tag → beide Balken deckungsgleich mit `computeDayLoad` (Math.floor-Assert); Vorrats-Pool per Klick und Drag auf einen Tag planbar und zurueck.
3. **`Nur 1 Ding jetzt`: Kern-Aufgabe im Limit erledigt → Takt-Bonus 1x:** Tag `normal`, 2 Standard-Aufgaben in Schicht `kern` (`planLast` 4 ≤ 8) → `Nur 1 Ding jetzt` auf die erste Kern-Aufgabe → genau 1 Fokus-Schritt sichtbar, Rest ausgeblendet → Abhaken (Timer optional) → +1 Energiezelle, +3 Sternenstaub, Resonanz-Faktor 1,15 auf Bauteile/min (Faktor-Assert) — Auszahlung exakt 1x → zweite Kern-Aufgabe abhaken → keine zweite Auszahlung → Reload ohne Nachzahlung.
4. **Rueckblick inkl. 4B-Chronik intakt + Wochen-Rueckblick-Karte in calm & lebhaft:** 4B-Fixture laden (vollendeter Leitstern mit Chronik-Eintrag, geparkte Funken, gezogene Kette) → Tab `Rueckblick`: 4B-Karten/Chronik unveraendert sichtbar, Zeitraum-Schalter `Heute`/`Diese Woche`/`Gesamt` steuert saemtliche Karten (auch die 4A-Zaehler), Erledigt-Protokoll unterhalb → Button `Wochen-Rueckblick` → ruhige Karte mit KW-Fortschritt 0..3 und warmem Okafor-Fazit → Durchlauf in `calm` (statisch, 0 Partikel, 0 Ton) UND in `vivid`/lebhaft (sanfter Glanz, kein Burst) → Esc schliesst + Fokus-Rueckgabe → String-Audit: keine Defizit-/Vorwurfs-Vokabeln.

### 7. NREF-Konformitaet (betroffene Regeln namentlich, `specs/nref-constitution.md`)

- **„Keine Bestrafung oder Streak-Verlust bei verstrichenen Fristen" [K]:** Vortags-Aufgaben ohne Warnrot, ohne Ueberfaelligkeitszaehler (W3); Leitstern-Zieldatum rein informative Woche-Markierung (Anker 3); Puffer ohne Verfall (W6); KW ohne Streak-Zwang — 3 Tage frei verteilt, verpasste Wochen ohne Nachzahlung (W7); kein Frist-Alarm irgendeiner Art (String-Audits je Workpackage).
- **„Degressive Ertragsbegrenzung bei wiederholten Kleinaufgaben (niemals Nullstellung)" [K]:** Ueber-Limit-Abschluesse liefern den VOLLSTAENDIGEN Ertrag — keine Degression, keine Nullstellung (W6); die degressive Begrenzung liegt im Puffer-Cap 2 (kein Farm-Pfad ueber Ueberlastung); saemtliche 4A-Boni idempotent (dayKey-/weekKey-Guards: Takt, Kalibrierung, Kapsel) — strukturell keine Doppelbuchung.
- **„Transparente Darstellung der Belohnungswahrscheinlichkeiten im UI" [K]:** Kapsel-Inhalt fest und im Klartext vor dem Oeffnen sichtbar (W7); Takt-, Puffer- und Kalibrierungs-Werte sichtbar am Ausloesungsort (Werte aus `jamParameters.ts`, keine verdeckten Quoten); Materialwahl deterministisch ueber das bestehende Loot-Journal — null neue Zufallskanaele.
- **„Soziale Ko-Regulation (Body Doubling) strikt ohne individuelle Leistungserwartung oder Sanktion" [K]:** unberuehrt — 4A fuehrt KEINEN Ko-Regulations-Pfad ein (Scope-Zaun §1); Okafor-Aeusserungen (Hinweis, Kalibrierung, Wochen-Fazit) sind warm und erwartungsfrei (keine `du solltest`-Vokabeln, String-Audit).

### 8. Hartregel-Block (unverhandelbar)

- `thesis`-Modus, `.env.local`, `src/config/designParameters.ts`, `playwright.full.config.ts` und `vite.config.ts` bleiben zu 100 % unberuehrt (Gate: Thesis-Playwright 15/15, byteidentisch); gesamter Code strikt in `src/gamejam/`.
- ALLE Schwellenwerte ausschliesslich in `config/jamParameters.ts` (Bloecke `dayLoad`/`cadence`); jeder neue Key traegt `// @req REQ-GJ-79..86`; Logik-Module lesen nur.
- Save additiv; `saveFormat.version` bleibt 4; Normalize-Defaults; kein Feld wird verworfen; 4B-Felder laden verlustfrei (Anker 5) — kein Bump, keine Migration mit Verlust.
- 0 Unicode-Emojis, 0 Unicode-Haekchen (U+2713/U+2714 und Verwandte); null TODO-Platzhalter; `Math.floor`-Ganzzahlen im UI (`tabular-nums`); keine Bracket-Badges; Icons nur `lucide-react`/Inline-SVG.
- TopBar max. 52 px (KEIN neuer Chip — Puffer-Anzeige lebt im Planer) · Bottom-Dock max. 56 px · exakt 5 Dock-Buttons (KEIN sechster) · Buehne mind. 75 % · EIN Audio-Button · EINE Reiz-Modus-Flaeche · Planer 5 Tabs, keine sechste Struktur · Drawer: Esc-Kaskade, Fokus-Falle, Fokus-Rueckgabe, Inset top 52 / bottom 56.
- NREF-Verbote unveraendert: keine Bestrafung, kein Verfall, keine Streaks, kein Ranking, keine intransparenten Quoten, kein Prestige-Reset, kein Warnrot/Druck-Vokabular.
- Die 5 Integrations-Anker (§0) sind Abnahme-Gates JEDES betroffenen Workpackages; Verletzung = Abbruch des Baus.
- Diese Sektion ist append-only; Nachtraege erfolgen als neue Unterabschnitte, nie retrospektiv.

### 9. Ideenliste (bewusst NICHT in 4A; keine Versprechen)

1. Erinnerungs-/Nudge-Kanuele fuer Vortags-Aufgaben und `2 von 3`-Fortschrittsanzeigen — bewusst verworfen: kein Druck, kein Streak-Effekt.
2. Puffer-Cap konfigurierbar machen (derzeit fix 2) — erst nach Nutzungserkenntnissen.
3. Takt-Resonanz zusaetzlich auf Expeditions-/Flugzeiten wirken lassen (derzeit nur Bauteile/min).
4. KW-Fortschritt-Chip in der TopBar — verworfen zugunsten des 52-px-Budgets (lebt in der Wochen-Rueckblick-Karte).
5. Wochen-Statistik-Export/Druck (Rekap-Chronik) — verwandt zur 4B-Idee `Chronik-Export`, dort weiterverfolgt.
6. Schicht-Vorschlaege aus historischem Tagesverhalten (Opt-in; ausdruecklich kein Auto-Scheduling).

### 10. Entscheidungs-Log (BA-verwertbar)

1. **Retro-Reihenfolge 4A nach 4B:** Die 4B-Spec nannte gemergtes 4A als harte Vorbedingung; real wurde 4B zuerst gebaut und abgenommen (HANDOFF 18.12.2026). Diese Retro-Spec akzeptiert den Ist-Stand (6-Tab-Planer) und konsolidiert ihn in W1 auf den GAME-VISION-Soll-Zustand (5 Tabs), ohne 4B-Inhalt anzutasten — die fuenf Anker (§0) sind harte Gates. Methodischer Wert fuer die BA: Vorbedingungs-Ketten koennen brechen; ein Anker-Kapitel haelt Regressionen auf und macht die Abnahme pruefbar.
2. **Zwei Last-Zahlen mit klarer Anzeige-Heimat:** `belegt` = Summe geplanter OFFENER Aufgaben + Fix-Blocker-Last (Nutzerformel REQ-GJ-80 wortgenau) — die Zahl des Woche-Balkens (`belegt / Limit`, GAME_VISION §6) und der `Luft`-Berechnung fuer Zieltage; `planLast` = Summe ALLER geplanten Aufgaben (offen + erledigt) + Fix-Blocker-Last — die Zahl der Heute-Kopfzeile (`10 / 8`, GAME-VISION-Beispiel) und saemtlicher Belohnungs- und Ueberlastungs-Entscheidungen (Takt, Puffer, Kalibrierung, `Sanft entlasten`). Im Frisch-Ueberladungs-Moment fallen beide zusammen; danach bleibt die Kopfzeile stabil (kein Zusammenschrumpfen des Ueberlast-Zeichens durch Abhaken), waehrend der Woche-Balken Fortschritt zeigt. Grund: Takt soll die PLANQUALITAET belohnen — sonst liesse sich ein ueberladener Tag durch bloses Abhaken taktfaehig machen, was der umgedrehten Anreizlogik (GAME_VISION §6) widerspraeche. Designentscheidung, nicht belegt.
3. **Fix-Blocker als Last statt als Limit-Senkung:** `Langer Termin -2` / `Voller Tag -4` senken die FREIE Kapazitaet (GAME-VISION-Sprache), indem ihr Betrag die Belegt-Seite belastet (Nutzerformel: belegt = Aufgaben-Summe + Fix-Blocker-Abzug): Ein Termin ist SICHTBARE Tages-Last, kein unsichtbar geschrumpftes Limit — ein Tag mit `Voller Tag` und keiner Aufgabe zeigt 4/8, nicht 0/4. Designentscheidung, nicht belegt.
4. **Takt und Kalibrierung kombinierbar:** Ein ueberladener Tag, der aktiv auf ≤ Limit kalibriert wird, kann danach noch Takt erreichen — Doppel-Anerkennung fuer Korrektur UND Lieferung; beide Boni bleiben je dayKey idempotent. Grund: Genau dieses Verhalten (Ueberplanung bemerken → korrigieren → liefern) soll die umgedrehte Anreizlogik am staerksten belohnen. Designentscheidung, nicht belegt.
5. **Puffer-Ladung pro Ueber-Limit-Abschluss statt pro `ueberzaehligem Lastpunkt`:** Eine kuenstliche Ordnung, WELCHE Aufgabe `ueber dem Limit` liegt, gibt es bei Lastpunkten nicht — jede erledigte Aufgabe eines ueberplanten Tages laedt den Puffer (Cap 2 schliesst einen Farm-Pfad aus; NREF: degressive Begrenzung ohne Nullstellung). Grund: einfache, pruefbare Regel; schuetzt Hyperfokus statt ihn zu bestrafen. Designentscheidung, nicht belegt.
6. **Fokus-Modus und Woche-Tab in W1 verortet:** Das Briefing nannte fuer REQ-GJ-79 Zuweisung, Schichten und Tages-Konfiguration; der Fokus-Modus `Nur 1 Ding jetzt` und der 7-Tage-Flugplan stehen gleichrangig in GAME_VISION §6 und erhalten ihre Struktur-Heimat in W1 — innerhalb des Nummernkreises 79..86 gab es keinen freieren Platz.
7. **Kapsel-Inhaltswerte (60/2/1) und Spruch-Anzahl (je 4):** Startwerte zum Ausprobieren; GAME_VISION §6 definiert die Mechanik, nicht die Hoehe der Werte — jederzeit in `jamParameters.ts` justierbar. Designentscheidung, nicht belegt.
8. **Unterpunkte-Zeitstempel nur additiv:** Checklisten-Eintraege erhalten `doneAtMs` nur bei NEUER Erledigung; Alteintraege ohne Stempel zaehlen ins Fenster `Gesamt` — kein Rueckrechnen, kein Verlust (NREF-Verlustfreiheit). Designentscheidung.
9. **Auto-Oeffnung der Wochen-Rueckblick-Karte 1x/KW ohne Stapelung:** verpasste Wochen erzeugen keine Kartenschuld (kein Rueckstands-Gefuehl — NREF: kein Vorwurf); das Ledger `weekReviewSeenWeekKey` speichert nur die zuletzt gesehene KW. Designentscheidung, nicht belegt.

— Ende Phase 4A (Retro-Spec) —

# Phase 5A — Interaktiver Zeitblock-Kalender, Quest-Brett & Split-Loot (REQ-GJ-94..100)

## 1. Ziele

Der erste vollstaendige Mensch-Playtest (studio/PLAYTEST.md, 2026-12-21) befand: die Systeme haengen nicht spuerbar zusammen, der Kalender versteckt sich im Drawer, und Tag 1 duldet Durchrush. Phase 5A setzt studio/GAME_VISION.md §8 Z.116-122 um: Der Zeitblock-Kalender wird zur Eingangstuere des Tages, wiederkehrende Routinen leben auf einem Quest-Brett statt als Zwangs-Serientermine, grosse Quests werden mit proportionalem Ganzzahl-Loot geteilt. Phase 5B (Mission-Run, Echtzeit-Pacing) bleibt STRIKT draussen — keine Stub-Buttons, keine toten Felder. Alles baut additiv auf Phase 4A+4B auf (REQ-GJ-79..93 unangetastet).

## 2. Arbeitspakete

### W1 — Parameter (REQ-GJ-94, REQ-GJ-95, REQ-GJ-96, REQ-GJ-98, REQ-GJ-99)

In src/gamejam/config/jamParameters.ts, eingefuegt zwischen `cadence` (endet Z.649) und `saveFormat` (Z.653), zwei neue Bloecke, jeder Key mit // @req:

- `timeblocks`: estimatePresetsMin [15,30,60,90,120,180,300] (REQ-GJ-94) · estimateFreeMinMin 15, estimateFreeMinMax 480 (REQ-GJ-94) · estimateFallbackMin 30 (nur Alt-Aufgaben ohne Dauer, weich, REQ-GJ-94) · dayStartMinute 360 (06:00), dayEndMinute 1320 (22:00), slotGranularityMin 30, defaultStartMinute 540 (09:00) (alles REQ-GJ-95) · splitMinPartMin 15 (REQ-GJ-98) · splitFinishBonus { stardust: 4, xp: 25 } (REQ-GJ-99).
- `questBoard`: starterTemplates: Alltag "Kueche aufräumen" 15 Min repeatHint "Taeglich sinnvoll"; Lernen "Englisch-Vokabeln" 30 Min repeatHint "Mo-Fr"; Bewegung "Spaziergang" 20 Min repeatHint "Nachmittag" (REQ-GJ-96) · Feldschema title/category/durationMin/repeatHint (REQ-GJ-96).

### W2 — Engine-Felder + schedule.ts (REQ-GJ-94, REQ-GJ-97, REQ-GJ-98, REQ-GJ-96)

src/gamejam/engine/ventureTypes.ts ADDITIV: Task erhaelt estimatedMinutes:number|null, startMinute:number|null (0..1439|null), splitGroupId:string|null, splitIndex:number|null, splitTotalParts:number|null, splitTotalMinutes:number|null, sourceTemplateId:string|null.

NEUES PURE-Modul src/gamejam/engine/venture/schedule.ts: scheduleQuestBlock(state,taskId,dateKey,startMinute) mit Clamp in [dayStartMinute, dayEndMinute-durationMin] und 30-Min-Raster · cascadeShiftDayBlocks(state,dateKey,fromMinute,deltaMinutes) schiebt alle spaeteren Bloecke weich nach, OHNE Ueberfaellig-Strafe, OHNE Datenverlust · splitQuestBlock(state,taskId,firstPartMinutes,secondDateKey,secondStartMinute?) erzeugt 2 verknuepfte Teil-Quests (gemeinsame splitGroupId, splitIndex 1/2, splitTotalParts 2, identische splitTotalMinutes), Mindestteil-Dauer splitMinPartMin, Voreinstellung 50/50 (300 -> 150+150), zweiter Teil frei auf einen anderen Tag legbar · claimQuestFromBoard(state,templateId,dateKey,startMinute) erzeugt eine konkrete Kalender-Instanz mit sourceTemplateId; der Vorlagen-Bestand auf dem Brett BLEIBT idempotent bestehen (Abholen veraendert die Vorlage nie).

### W3 — Split-Loot-Mathematik (REQ-GJ-99)

computeQuestReward (Bestandsmodul, additive Erweiterung) nutzt bei Tasks mit splitGroupId strikt den Math.floor-proportionalen Anteil an splitTotalMinutes. INVARIANTE (Anti-Drift-Exploit): Summe der Teil-Ertraege == Original-Ertrag der ungeteilten Quest; Restminuten werden deterministisch dem FRUEHEREN Teil zugeschlagen (bei 300 -> 150+150 exakt symmetrisch). splitFinishBonus faellt EXAKT EINMAL an, sobald alle Teile der splitGroupId erledigt sind — idempotent auch ueber Reload (Ledger-Key je splitGroupId).

### W4 — Persistence (alle)

src/gamejam/persistence/ventureSave.ts ADDITIVE v4-Validatoren fuer alle neuen Felder; saveFormat.version bleibt 4 (KEIN Bump); alte 4A/4B-Saves laden verlustfrei (fehlende Felder = neutrale Defaults). Autosave-Debounce 1500 ms + pagehide-Flush + Multi-Tab-Waechter bleiben intakt.

### W5 — UI (REQ-GJ-95, REQ-GJ-96, REQ-GJ-100)

- Kalender-Einstieg (REQ-GJ-100): Beim ersten Oeffnen am Kalendertag ohne bestaetigtes Tages-Briefing und ohne geplante Bloecke oeffnet ein RUHIGER, Esc-schliessbarer Tages-Einstieg direkt im Kalender (Planer -> Kalender). Compatibility-Klausel: Fuer bestehende E2E-Specs muss ein frisch geladener Testzustand den Einstieg sauber schliessen koennen; die Buehnen-Freiheits-Messung darf nicht blockiert werden (Overlay zaehlt nicht zur Buehne, solange schliessbar).
- Zeitstrahl (REQ-GJ-95): In Tabs `Heute` und `Woche` ein visueller Zeitstrahl 06:00-22:00 mit 30-Min-Raster; Quest-Bloecke proportional hoch (5 Std. nimmt sichtbar den halben Tag ein). Verschieben per Drag-and-Drop UND per Klick-Steuerung (Startzeit/Tag waehlen) — voll tastatur- und 390px-tauglich. 1-Klick-Button `Rest nachschieben` (+delta ab aktuellem Block, Vorschlag 30 Min).
- Quest-Brett (REQ-GJ-96): Desktop kompakte Seitenspalte neben dem Zeitstrahl, mobil einklappbare Leiste DARUEBER. Vorlagen mit Dauer-Chip; Abholung per DnD in den Zeitstrahl ODER 1-Klick `Einplanen`; eigener `+ Routine`-Dialog zum Erstellen/Loeschen eigener Vorlagen.
- Schaetzung + Split-Dialoge (REQ-GJ-94, REQ-GJ-98, REQ-GJ-99): Im Erstell-Dialog ist die Zeitschaetzung Pflicht (Presets + Freifeld 15..480) mit LIVE ganzzahliger Belohnungsvorschau. Jede geplante Quest >= 30 Min. erhaelt Button `Teilen` (bei 300 Min. Voreinstellung 150 heute / 150 morgen, beide Seiten frei schiebbar) mit klarer Vorschau des proportionalen Teil-Loots plus Abschluss-Bonus am letzten Teil.

### W6 — Tests + E2E (alle)

Unit-Matrix (Minimum): Pflicht-Dauer-Validierung (Presets/Freifeld-Clamps/Fallback) · Split-Mathe 300 -> 150+150 exakt + Drift-Sicherheit bei ungleichen Werten (Summen-Invariante) · Finish-Bonus genau 1x inkl. Reload · Brett-Abholung idempotent (Vorlage bleibt) · cascadeShiftDayBlocks ohne Strafe und ohne Verlust · v4-Save-Roundtrip alt/neu.

E2E tests/e2e/venture-phase5a.spec.ts, 3 Szenarien mit Live-Shots tests/e2e/screenshots/ph5a-*.png: (1) 300-Min-Quest mit Schaetzung anlegen -> blockt Zeitstrahl sichtbar -> `Teilen` 150/150 -> Teil-Ertraege proportional pruefen -> Teil 1 erledigen (Teil-Loot) -> Teil 2 erledigen (Teil-Loot + Bonus 1x) -> Reload-Persistenz. (2) Routine PER KLICK UND PER DRAG-AND-DROP abholen -> erscheint als Zeitblock, Vorlage bleibt auf dem Brett. (3) Zeitblock verschieben + `Rest nachschieben` -> Zeiten sauber aktualisiert, 0 Konsolenfehler.

## 3. Integrations-Anker (unangetastet)

5 Planer-Tabs (Heute/Woche/Leitstern/Ideen/Rueckblick) · dayLoad/cadence-Bloecke · 4B-Systeme (Leitstern, Funken-Speicher, Zerlege-Werkbank) · TopBar <= 52 px · Dock <= 56 px WEITERHIN 5 Buttons · Buehne >= 75 % bei geschlossenem Drawer · exakt 1 Audio-Button · Esc + Fokus-Falle + Fokus-Restore · thesis-Recipe (VITE_APP_MODE=thesis -> dist-thesis -> eigener Port), .env.local SHA-256 6DBC1DBD941D3A6EB7C5294FD6FEB004A0F659F4A628D5CFD8A72CF999F8CB23, src/config/designParameters.ts, playwright.full.config.ts, vite.config.ts unangetastet · gesamter neuer Code in src/gamejam/.

## 4. Out of Scope (hart)

ALLE Phase-5B-Elemente: Mission-Run-Bruecke, Starten-Button an Bloecken, Echtzeit-Laufenlassen, Zeit-Deckel-Oekonomie, Ueber-Nacht-Reifung/readyAtDate. Keine Vorwegnahmen, keine disabled Plaetze.

## 5. NREF-Konformitaet

- REQ-GJ-94 [Kat. B] [KA]: Pflicht-Schaetzung kostet Dialog-Aufwand, straft nicht; weicher Fallback haelt Alt-Bestand beweglich; keine Nullstellung.
- REQ-GJ-95 [Kat. B] [K]: Raster ist Angebot, kein Zwangsraster; Nachschieben straffrei.
- REQ-GJ-96 [Kat. C] [K]: Brett = Angebot ohne Serienzwang; Loeschen eigener Vorlagen ohne Folgekosten.
- REQ-GJ-97 [Kat. B] [K]: Verschieben/Nachschieben ohne Ueberfaelig-Druck (Konstitution: keine Bestrafung verstrichener Fristen).
- REQ-GJ-98/99 [Kat. B] [K]: Proportionale Ganzzahl-Teilung ohne Drift-Exploit; Bonus idempotent; transparente Vorschau (Konstitution: transparente Wahrscheinlichkeiten/Werte).
- REQ-GJ-100 [Kat. C] [KA]: Einstieg fuehrt SANFT (Esc-schliessbar), kein erzwungener Trichter.

## 6. Entscheidungs-Log (BA-verwertbar)

1. Fallback 30 Min fuer Alt-Aufgaben: niedrigste Hemmschwelle, die noch einen sinnvollen Block ergibt. Designentscheidung, nicht belegt.
2. defaultStartMinute 540 (09:00): Mitte des haeufigsten Arbeitsfensters; jeder Block individuell verschiebbar. Designentscheidung, nicht belegt.
3. splitFinishBonus 4/25 (Staub/XP): spuerbar, aber klein gegen Teil-Loot; verhindert Split-Farming (Bonus einmalig je Gruppe). Designentscheidung, nicht belegt.
4. Summen-Invariante als Anti-Exploit-Prinzip: Teilen darf niemals mehr werfen als das Ganze; Restminute deterministisch beim frueheren Teil. Designentscheidung, nicht belegt.
5. Kalender-Einstieg als Overlay statt Modal-Sperre: E2E- und Freiheits-Kompatibilitaet schlagen Dramaturgie; Esc-Schluss ist Pflicht. Designentscheidung, nicht belegt.
6. Starter-Vorlagen bewusst banal (15/30/20 Min): Brett soll TAEGLICH nutzbar sein, nicht beeindrucken. Designentscheidung, nicht belegt.

— Ende Phase 5A (Spec) —

# Phase 5B — Mission-Run-Bruecke & Echtzeit-Tages-Pacing (REQ-GJ-101..107)

## 1. Ziele
Der Mensch-Playtest (studio/PLAYTEST.md) benannte Bruch 3: Tag-1-Durchrush ohne Langzeit-Sog. Phase 5B setzt studio/GAME_VISION.md §8 Z.123-126 um: Der Kalender schiebt ins Spiel (Mission-Run), Ertraege kommen aus echter Quest-Zeit statt Klick-Spam, und groessere Ausbauten reifen ueber Nacht. Phase 5A (REQ-GJ-94..100) bleibt voll erhalten; alles additiv auf Phase 4A+4B.

## 2. Arbeitspakete

### W1 — Parameter (REQ-GJ-101, REQ-GJ-102, REQ-GJ-105, REQ-GJ-106)
In src/gamejam/config/jamParameters.ts, eingefuegt zwischen `questBoard` (endet Z.698) und "--- Save-Format ---" (Z.700), neuer Block `pacing`, jeder Key mit // @req:
- quarterHourUnitMin: 15 (Referenz-Einheit der Zeit-Oekonomie) // @req REQ-GJ-101
- instantCheckoffUnitsCap: 1 (reines Abhaken ohne Zeitlauf zahlt hoechstens 1 Einheit — gedeckelter Kleinertrag, ehrlich klein) // @req REQ-GJ-101
- dailyFullYieldMinutes: 240 (bis dahin voller Ertrag) // @req REQ-GJ-102
- overflowRedirect: { bufferChargePerOverflowUnit: 1, bonusXpPerOverflowUnit: 5 } (Ueberschuss laedt Puffer-Zellen im Rahmen des bestehenden Caps 2 aus cadence.bufferCell und zahlt ruhige Bonus-XP; NIEMALS Nullung, NIEMALS Strafe) // @req REQ-GJ-102
- construction: { instantUntilStationLevel: 1, instantUntilRank: 1, maxConcurrentProjects: 1 } (Generator Stufe 1 + Forschung bis Werkstatt-Rang 1 sofort; ALLES darueber reift ueber Nacht; genau 1 laufender Gross-Ausbau gleichzeitig) // @req REQ-GJ-105
- clockBridge: { enabledInProd: true } (Deterministische Uhr-Quelle; simulierte Zeit ist Teil des Spielstands und allein spielwirksam — kein Netzeffekt) // @req REQ-GJ-106

### W2 — Engine-Felder + Uhren-Quelle (REQ-GJ-106)
src/gamejam/engine/ventureTypes.ts ADDITIV: State erhaelt activeRun?: { taskId: string; startedAtMs: number; plannedMinutes: number } | null · dailyWorkedMinutesByDate?: Record<string, number> · pendingConstruction?: { kind: 'station'|'research'; refId: string; targetLevel: number; bookedAtDayKey: string; readyAtDate: string } | null · simClockIso?: string | null (Test-Bridge: wenn gesetzt, liest die Engine "jetzt" daraus, sonst Date.now()). NEUES PURE-Modul src/gamejam/engine/venture/tempo.ts: resolveNowMs(state) (simClockIso VOR Date.now) · todayKeyOf(ms)/tomorrowKeyOf(ms) (Wiederverwendung bestehender dayKey-Helfer wo moeglich) · quarterUnitsOf(minutes) (floor, Minimum 0).

### W3 — Mission-Run (REQ-GJ-103, REQ-GJ-101)
PURE Functions in tempo.ts (Signaturen wie vom Auftraggeber genannt):
- startMissionRun(state, taskId, now): setzt activeRun {taskId, startedAtMs, plannedMinutes = effectiveEstimateMin}; nur EIN Run gleichzeitig (bestehender Run blockiert freundlich); Task muss geplant/erreichbar sein.
- cutMissionRunEarly(state, taskId, workedMinutes, moveRemainderToDateKey, now): workedMinutes >= 1 und < plannedMinutes erzwungen; zahlt SOFORT proportionalen Loot (Basis = gewichtsbasierter Voll-Ertrag des Tasks, Anteil = floor ueber kumulative Methode analog splitRewardsFor-Prinzip; Quantisierung auf quarterHourUnitMin), bucht dailyWorkedMinutesByDate[todayKey] += workedMinutes, erzeugt AUTOMATISCH eine Rest-Quest (Rest = plannedMinutes - workedMinutes, >= quarterHourUnitMin sonst Rest entfaellt und gilt als voll gearbeitet) auf moveRemainderToDateKey (Snapping/Bounds wie schedule.ts), beendet activeRun, loest Buehnen-Event `missionCutShort` aus.
- completeMissionRun(state, taskId, now): zahlt vollen/proportionalen Loot (siehe Deckel-Regel W4), bucht gearbeitete Minuten, beendet activeRun, feuert sichtbares Buehnen-Event `missionCompleted` (Payload mit Ganzzahl-Loot).
- Sofort-Abhaken OHNE Run (Bestandsroute): zahlt nur instantCheckoffUnitsCap-Einheiten anteilig (floor), dokumentiert ehrlich im Code-Kommentar WHY (Klick-Spam-Ende ohne Bestrafung).

### W4 — Tages-Ausbeute-Deckel (REQ-GJ-102, REQ-GJ-104)
Helper applyDailyYieldCeiling(state, dayKey, wantedFullMinutes): Minuten bis dailyFullYieldMinutes zahlen VOLL; Ueberschuss-Minuten (in quarterHourUnitMin-Einheiten) redirecten in overflowRedirect (Puffer-Ladung respektiert cadence.bufferCell.cap 2 — volle Ladungen bleiben voll, kein Verlust; Bonus-XP kumuliert). dailyWorkedMinutesByDate wird bei JEDER bezahlten Arbeit gefuehrt (Runs, Frueh-Cuts, Split-Teile, normale Abschluesse mit Schaetzung) und ist TRANSPARENT (UI liest spaeter). Tracker ist additiv im Save, unbekannte Tage = 0.

### W5 — Ueber-Nacht-Ausbau (REQ-GJ-105)
PURE Logic in tempo.ts: evaluatePurchaseTiming(state, kind, refId, targetLevel, rank, now): liefert 'instant' | 'overnight' nach construction-Regeln (Generator Stufe 1 IMMER instant; Stationen ab Stufe 2 overnight; Forschung overnight ab Werkstatt-Rang 2, darunter instant) UND maxConcurrentProjects (besetzte pendingConstruction blockt neue Gross-Ausbauten freundlich). purchaseStation/purchaseResearch-Buchungswege (Bestandsmodule, additiv erweitert): Kosten werden SOFORT FAIR gebucht (wie bisher), bei overnight wird pendingConstruction gesetzt (bookedAtDayKey = todayKey, readyAtDate = tomorrowKeyOf). claimFinishedConstruction(state, now): nur wenn todayKeyOf(now) >= readyAtDate; schaltet Stufe/Forschung frei (Bestandsupgrade-Logik WIEDERVERWENDEN), leert Queue-Slot, feuert Event `constructionFinished` (Buehnen-Impuls + Okafor-Meldung), 100 % idempotent (doppelte Claims inert). Reload-fest (Zustaende im Save).

### W6 — Persistence (alle)
src/gamejam/persistence/ventureSave.ts ADDITIVE Validatoren: activeRun (Shape-Check), dailyWorkedMinutesByDate (Record<string,posInt>), pendingConstruction (kind/refId/targetLevel/bookedAtDayKey/readyAtDate), simClockIso (ISO-String|null). saveFormat bleibt 4; alte Saves laden neutral.

### W7 — UI (REQ-GJ-107)
- STARTEN-Button an jedem geplanten Block (TimelineRail-Block + TaskCard-Zeile, testid run-start-<taskId>): Klick => startMissionRun, Planer-Drawer MINIMIERT zu kompakter Missions-Leiste am unteren Buehnenrand (HOEHE <= 64px, Buehne bleibt >= 75 % frei; testid mission-bar), Werkstatt geht sichtbar in Aktiv-Zustand (Okafor arbeitet an der Station, Generator dreht sichtbar schneller in balanced/vivid, calm NUR statischer Zustandswechsel ohne Bewegung; leiser Audio-Impuls NUR balanced/vivid, bestehenden AudioService nutzen), Buttons `Fertig` (run-finish) und `Frueher stoppen & Rest verschieben` (run-cut, oeffnet Mini-Dialog: gearbeitete Minuten ganzzahlig 15..planned-15 + Folgetag-Select).
- PAYOFF: Bei missionCompleted Buehnen-Impuls Richtung Werkbank/Generator (ParticlePool in vivid, dezenter Puls balanced, calm statisch), schwebende Ganzzahl-Belohnung (Floating-Numbers bestehendes System), kurze Okafor-Reaktion (bestehendes Spruch-System).
- BAUANZEIGEN: Stationen/Forschung mit pendingConstruction zeigen ruhig "Im Bau — bereit morgen" (Badge, kein Countdown-Stress); am Folgetag erscheint auf der Buehne klickbarer Anker `Ausbau fertig — Abnehmen` (testid construction-claim) => claimFinishedConstruction mit Impuls + Okafor.
- AUSBEUTE-BALKEN: dezente Zeile im Planer-Kopf (Heute-Tab): "120 / 240 Min. volle Ausbeute — danach Puffer-Ladung" (aus dailyWorkedMinutesByDate + Params, ganzzahlig; testid yield-meter).
- KEINE neuen Emojis, KEIN 6. Dock-Button, TopBar/Dock-Groessen unangetastet.

### W8 — Tests + E2E
Unit-Matrix: Zeit-Oekonomie (Quantisierung, Proportionalitaet) · 240-Min-Deckel + Puffer-Ueberlauf (Cap 2 respektiert, kein Verlust, Bonus-XP kumuliert) · Frueh-Cut mit Rest-Split (Rest auf morgen, Rest < 15 Min entfaellt als voll gearbeitet) · Gen-1-sofort vs Stufe-2-overnight · Forschung Rang-1-instant vs Rang-2-overnight · maxConcurrentProjects blockt · claimFinishedConstruction idempotent + Reload · simClockIso-Bridge (Tageswechsel simulieren) · v4-Roundtrip aller neuen Felder. E2E tests/e2e/venture-phase5b.spec.ts (tmp_ph5b.config.ts, Port 4205, dynamische dist-Aufloesung wie tmp_ph5a): SZENARIO 1 Kalender-Quest starten → Planer minimiert, Werkstatt aktiv → Frueh-Cut nach Teilzeit → proportionaler Loot + Rest-Block automatisch morgen. SZENARIO 2 Tages-Deckel > 240 Min via simClock-Bracketing/Seeding → kein Verbot, Ueberschuss laedt Puffer-Zelle (Zaehler sichtbar). SZENARIO 3 Generator Stufe 1 sofort → Stufe 2 startet Ueber-Nacht-Bau (Badge) → Test-Tageswechsel (simClockIso) → `Ausbau fertig — Abnehmen` → Stufe 2 aktiv + Reload-Persistenz. Shots tests/e2e/screenshots/ph5b-*.png (min. 5). Bestehende Specs: dort, wo Tag-1-Sofortausbau angenommen wird (Stufe-2+-Kaefe), auf die Test-Bridge umstellen, OHNE Abdeckung zu schwaechen.

## 3. Integrations-Anker (unangetastet)
5 Planer-Tabs · dayLoad/cadence/timeblocks/questBoard · 4B-Systeme · 5A-Kalender (Rails, Brett, Split, Einstieg) · TopBar <= 52 px · Dock <= 56 px WEITERHIN 5 Buttons · Buehne >= 75 % · 1 Audio-Button · Esc + Fokus-Falle + Restore · Autosave 1500 ms + pagehide + Multi-Tab-Waechter · thesis-Rezept, .env.local SHA 6DBC1DBD941D3A6EB7C5294FD6FEB004A0F659F4A628D5CFD8A72CF999F8CB23, designParameters.ts, playwright.full.config.ts, vite.config.ts unangetastet · Code in src/gamejam/.

## 4. Out of Scope (hart)
Keine Multiplayer-/Sync-Features, keine neuen Waehrungen, keine Push-Benachrichtigungen, kein echter Hintergrund-Timer ueber Browser-Tab-Grenzen (Reifung ist DATUMSBASIERT, kein Tick-Server).

## 5. NREF-Konformitaet
- REQ-GJ-101 [Kat. B] [KA]: Zeit statt Spam belohnt Echtheit; Sofort-Abhaken zahlt ehrlich klein (gedeckelt), keine Bestrafung, keine Nullung.
- REQ-GJ-102 [Kat. B] [K]: Deckel ist ANREIZ-UMLENKUNG (Puffer + XP), nie Verbot; Puffer-Cap aus 4A bleibt, kein Verlust.
- REQ-GJ-103 [Kat. C] [K]: Frueh-Cut ist EHRLICHKEITS-Belohnung (Rest wandert straffrei), kein Abbruch-Malus.
- REQ-GJ-104 [Kat. B] [K]: Tracker transparent sichtbar, keine versteckte Bewertung.
- REQ-GJ-105 [Kat. B] [KA]: Ueber-Nacht-Reifung vertagt BELOHNUNG, nicht Zugang; Kosten fair sofort gebucht; Gen-1-Einstiegsprivileg bewahrt den Startmoment; 1-Projekt-Limit schuetzt vor Tunnelblick ohne Strafe.
- REQ-GJ-106 [Kat. B] [K]: Deterministische Uhr macht Tageswechsel pruefbar; Simulation ist lokal, kein Manipulationswettkampf (Single-Player-Toy).
- REQ-GJ-107 [Kat. C] [K]: Spuerbarkeit dient Verstaendnis, nicht Druck; calm bleibt still.

## 6. Entscheidungs-Log (BA-verwertbar)
1. Basis-Ertrag bleibt gewichtsbasiert, Zeit SKALIERT ihn (Harmonie mit 5A-Split-Mathe; keine zweite Waehrungskurve). Designentscheidung, nicht belegt.
2. instantCheckoffUnitsCap = 1: ehrlicher Kleinertrag statt Verhoer-Dialog (weniger Reibung als "Dauer erfragen"). Designentscheidung, nicht belegt.
3. Overflow zahlt Puffer + XP statt Hauptwaehrung: Energie-Redirect spuerbar, aber nie Vernichtung (Konstitution: degressiv, nicht null). Designentscheidung, nicht belegt.
4. Reifung datumsbasiert statt tickbasiert: robust gegen Tab-Sleep/Battery, testbar per Bridge. Designentscheidung, nicht belegt.
5. simClockIso im Save statt im RAM: E2E und Tests teilen EINE Quelle; manipulierbarkeit akzeptiert (Single-Player). Designentscheidung, nicht belegt.
6. Gen-1-Privileg: Vision nennt den Einstiegs-Moment explizit; alle hoeheren Stufen reifen. Designentscheidung, nicht belegt.

— Ende Phase 5B (Spec) —
---

## Phase 6 — Cockpit-Architektur (SPEC, REQ-GJ-108..114, beschlossen 21.12.2026)
Grundlage: GAME_VISION.md §9 (Z.128-142) + PLAYTEST.md Runde 2. Alles in `src/gamejam/`; Save v4 additiv (aktivView NICHT persistiert); 0 Emojis; Ganzzahlen via Math.floor; SensoryContext calm/balanced/vivid überall respektiert. Debatten-Konsens integriert (siehe W7).

### REQ-GJ-108 — Zwei Hauptansichten & Navigation
- Runtime-State `activeView: 'cockpit' | 'workshop'` in JamRoot (Standard `'cockpit'`, NICHT im Save).
- Cockpit füllt den ganzen Raum zwischen TopBar (52px) und Dock (56px); Werkstatt-Ansicht blendet Cockpit komplett aus: Bühne >= 75% frei, nur TopBar/Dock + ggf. MissionBar/MissionPayoffFx/Abhol-Anker/OfflineModal/DayEntrance/KapitelBanner wie gehabt.
- BottomDock: Label/Button 1 umbenannt `Aufgaben` -> `Cockpit` (Icon ListChecks behalten, testid `venture-dock-tasks` BEIBEHALTEN fuer E2E-Stabilität). Klick im Workshop-Modus -> zurück ins Cockpit (Drawers zu). Klick auf `Stationen|Expeditionen|Schmiede|Forschung & Regal` aus dem Cockpit -> Wechsel nach workshop UND oeffnet den jeweiligen Drawer.
- TopBar erhält am Flex-Spacer einen kompakten Ansichts-Umschalter (2 Segmente `Cockpit`/`Werkstatt`, testids `view-switch-cockpit`/`view-switch-workshop`); TopBar bleibt <= 52px, exakt 1 Audio-Button, 1 Reiz-Fläche unangetastet.

### REQ-GJ-109 — Cockpit-Kopfzeile (Hub „Von hier überall hin")
- Links ruhige Chips: `Last belegt/Limit`, `Minuten / 240` (volle Ausbeute-Grenze), Puffer-Zellen mit Einlösen-Button bei Leicht/Ruhe (existierende Logik wiederverwenden), Leitstern-Kurzstatus (Titel + Etappe x/y oder leer-Zustand).
- Klickbare Live-Sprungpunkte (nur sichtbar wenn zutreffend): `Kiste bereit` -> workshop + Expeditions-Drawer; `Ausbau fertig — Abnehmen` -> workshop (Abhol-Anker fokussiert, Drawer geschlossen); `Expedition läuft` -> workshop + Expeditions-Drawer; `Forschung offen` (forschbare Knoten vorhanden) -> workshop + Forschungs-Drawer. Datenquellen: vorhandener Snapshot-Selector, KEINE duplizierte Business-Logik.
- Laufschild-Run-Chip (Debatten-Konsens): Solange ein Run aktiv ist, arbeiten seine Uhren ansichts-unabhängig weiter. GENAU EIN Live-Chip im Kopf = Rückkehr-Jump zum aktiven Run (workshop, Drawer zu). Farbe Violett #A78BFA, niemals rot, keine Warn-Rhetorik, Fenster-Formulierung („läuft noch ~X min"). vivid/balanced: minutengenaue Restzeit + max. ein kurzer dezenter Aufhell-Impuls bei Phasenwechsel; calm: komplett statisch, gleicher Text, null Animation, kein Sekunden-Countdown, kein Puls.
- Geschützter Button `Neustart` (confirm-Icon, testid `cockpit-reset`) öffnet Bestätigungs-Modal (`cockpit-reset-dialog`, Bestätigen-Button `cockpit-reset-confirm`, Abbrechen `cockpit-reset-cancel`) -> ruft `resetVentureSave()` (REQ-GJ-113).
- Primaer-Button `Zur Werkstatt` (testid `go-workshop`) rechts im Kopf.

### REQ-GJ-110 — Cockpit-Arbeitsbereich (linke Hauptspalte ~70 %)
- Wrapper: Desktop-Grid 70/30, unter 960px vertikale Stapelung (Param `cockpit.stackBelowPx` in jamParameters.ts). Großzügiges Spacing, wenig verschachtelte Rahmen, klare Hierarchie.
- 5 Reiter (testids `cockpit-tab-tag|-woche|-leitstern|-ideen|-rueckblick`, Panels analog):
  - `Tag`: Luftiger Zeitstrahl 06:00-22:00 (bestehende TimelineRail-Logik wiederverwendet, breitere Blocks/Typo), direkter `Starten`-Button pro Block -> WECHSELT AUTOMATISCH nach workshop UND startet den Mission-Run (gleicher Pflicht-Pfad wie bisher: Schaetzung vorhanden, sonst Dialog). `Teilen`, Verschieben (DnD + Klick), `Rest nachschieben`, einklappbarer `Vorrat` (testid `cockpit-vorrat-toggle`). KEINE Start/Kern/Ausklang-Schicht-UI mehr (LayerBand entfernt aus dieser Ansicht; Layer-Daten bleiben im Save unangetastet).
  - `Woche`: ECHTE 7-Spalten-Kalenderansicht Mo-So nebeneinander (Desktop); auf 390px sauber horizontal scrollbar/kompakt. Pro Spalte: Datum, kompakter Last-Balken, Tages-Modus als KLAPP-CHIP (Popover, testid `week-mode-chip-<idx>`, kein offener Dropdown-Block), geplante Quests mit Dauer; Drag-and-Drop UND Klick-Verschiebung zwischen allen 7 Tagen (testids `wkcol-<iso>`/Segmente `wkseg-<taskId>`).
  - `Leitstern`, `Ideen`, `Rueckblick`: bestehende Tab-Kinder (LeitsternTab/IdeenTab/RueckblickTab) in voller Breite mit entspanntem 2-Spalten-/Karten-Layout (Container-CSS, keine Fachänderung).
- Alte PlannerDrawer-Sidebar wird als Ansicht abgelöst: Ihre Dialoge (TaskFormDialog, SplitDialog, BreakdownDialog, Weekly-Review-Modal, ErledigtLog) wandern in CockpitView-Kontext; `plannerJumpTab`-Semantik wird auf Cockpit-Reiter gemappt.

### REQ-GJ-111 — Rechte Spalte (Quest-Brett & Quick-Actions, ~30 %)
- Prominenter Button `+ Neue Quest` (testid `cockpit-new-quest`, oeffnet TaskFormDialog mit Schaetzungspflicht).
- Kompaktes 1-Zeilen-Feld `Funke parken` (testid `cockpit-spark-input`): Enter speichert sofort (bestehende Park-Logik), null Pflichtfelder.
- Wiederkehrendes `Quest-Brett` (bestehende Komponente): DnD direkt in `Tag`-Zeitstrahl UND `Woche`-Spalten (Dual-Channel-Payload beibehalten), 1-Klick `Einplanen`, `+ Routine`.

### REQ-GJ-112 — Takt-Bonus-Vereinfachung (abwärtskompatibel)
- Eligibility in cadence.ts `claimTaktBonus`: ALT `kernDone >= 1 && plannedLoad <= limit` -> NEU `anyPlannedDone >= 1 && plannedLoad <= limit`, wobei anyPlannedDone = mind. 1 erledigte geplant gewesene Quest des Tages (scheduledDate=today, status done, BELIEBIGE Ebene). Keine Schicht-Pflicht mehr.
- `slot`-Felder (Layer start|kern|ausklang) im v4-Save bleiben vollständig lesbar/harmlos (Serialize/Validate unveraendert); AttemptTaktCascade-Auto-Trigger bleibt bestehen; Payout/Resonanz-Parameter unveraendert (jamParameters.ts:619-622).
- Unit-Tests: Bonus faellt OHNE jegliche Schicht-Zuordnung (Tasks ohne layer), alt-Pfad (kern) gilt weiterhin, Ueberlast-Day (planned > limit) trotz Abschluss KEIN Bonus, Doppel-Claim 1x/Tag unverändert.

### REQ-GJ-113 — resetVentureSave()
- Neu in persistence/ventureSave.ts: `resetVentureSave()` — singulaerer atomarer Write eines FRISCHEN Initial-Zustands (createFreshVentureState) unter `gamejam.venture.v4` (setItem statt delete+gap), Scheduler-Timer/Dirty-Flags terminiert, LEGACY_KEYS unberuehrt.
- Hook/Store: Action `resetVenture` tauscht den kompletten Store-State gegen den frischen Initialzustand (commit-Trichter erneut durchlaufen => Lazy-Kapitel-Gates neu), notify sofort, KEIN Reload-Zwang; Autosave-Flag neutral gesetzt (kein Race mit altem Blob).
- Multi-Tab-konform: `window.addEventListener('storage')` im Shared-Store — fremdes Write desselben Keys fuehrt zu sauberem Adoptieren des Remote-Standes (parsen+State-Swap), wodurch ein Reset im Tab A auch Tab B ohne Conflict-Note uebernimmt; Parse-Fehler ignorieren (kein Crash).
- Unit-Tests: Reset liefert frischen Tag-1-Zustand (0 Bauteile etc.), alter Blob weg/ersetzt, erneuter Load == Fresh, Store-Notify gefeuert, Storage-Event-Adoption funktioniert (Mock).

### REQ-GJ-114 — Okafor-Boden-Korridor
- OkaforActor/WorkshopScene: Lauf-/Stehkoordinaten ausschliesslich auf FREIEM Werkstattboden vor Werkbank/Generator/Rampe; niemals Überlappung mit Werkbank-(„Amboss")-Grafik oder Generatorsockel. Konkreter Korridor als Konstante in layoutConstants.ts (z.B. `OKAFOR_FLOOR_CORRIDOR` mit cxRange/cyFoot), Frames dagegen geclampt; benchLock bei laufendem Run bleibt (Position auf freier Bodenzone VOR der Bank, nicht AUF ihr).
- Optimierter Spanne: stroll-Korridor seitlich versetzt (cx ~0.26-0.40 BLEIBT nur wenn pixelcheck-frei gegen BENCH-Grafikrect; sonst Shift nach rechts in freie Zone), footY leicht abgesenkt auf Bodenfuge.
- Akzeptanz: E2E-Screenshot-Beweis (Ph6-Szenario 6) + Code-Reviewer-Check gegen BENCH_GFX_RECT.

### W-Fenster (Reihenfolge)
- W1: Params + Types (cockpit.stackBelowPx; keine Save-Aenderung) · W2: REQ-GJ-112 Engine + Tests · W3: REQ-GJ-113 Reset + Tests · W4: REQ-GJ-114 Okafor · W5: UI Shell (REQ-GJ-108) · W6: CockpitView Kopf+Rechts (109/111) · W7: Tag-Tab (110a) · W8: Woche-7-Spalten (110b) · W9: Breite Reiter (110c) · W10: E2E-Anpassung + ph6-Spec + QA/RECERT/Deploy.

### E2E-Matrix (tests/e2e/venture-phase6-cockpit.spec.ts, Port tmp, 6 Szenarien)
1. Boot direkt im vollflächigen Cockpit: Tag-Zeitstrahl links + Quest-Brett rechts, luftig; Desktop 1440x900 UND Mobile 390x844 (Stapelung).
2. Woche-Tab: 7 Spalten nebeneinander (Desktop), Quest per DnD UND Klick zwischen Tagen verschiebbar.
3. `Starten` im Tag-Tab -> automatischer Wechsel in 100%-freie Werkstatt (Bühne >= 75%), aktive MissionBar; Dock `Cockpit` -> saubere Rückkehr (Run-Chip sichtbar im Kopf).
4. Vom Cockpit via Dock `Stationen` ODER Jump-Point in Werkstatt + richtiger Drawer offen.
5. `Neustart`-Confirm -> frischer Tag-1-Zustand (0 Bauteile) + Reload-Persistenz des Frischstands.
6. Okafor-Bodennachweis: Screenshot Werkstattbühne, steht auf freiem Boden (nicht auf Werkbankgrafik).
- BESTEHENDE SPECS: Boot-Weg ehrlich anpassen (via `Zur Werkstatt` wechseln), KEINE fachliche Assertion streichen; Run-/Kalender-Spezs starten künftig im Cockpit-Tag-Tab (Selektoren nachführen).

### Abnahme (Pflicht)
tsc 0 · Vitest GESAMT (gamejam + src-core) 100% grün · Production-Build grün · Glyphen-Audit 0/0 · Konsole/PageErrors 0/0 · Thesis-Gate 15/15 via dist-thesis (eigener Port, .env.local SHA byte-identisch 6DBC1DBD941D3A6E...) · Deploy :4173 mit SHA-Beweis · HANDOFF-Update (Phase 6 komplett).

---
---
## Phase 7 — Ein-Seiten-Cockpit & selbsterklärende Werkstatt (SPEC, REQ-GJ-115..121, beschlossen 21.12.2026)
Grundlage: GAME_VISION.md §10 (Z.144-164) + PLAYTEST.md Runde 3 (Layout-Bruch, 5-Tab-Bruch, Werkstatt-Unklarheit). Alles in src/gamejam/; Save v4 additiv (KEINE neuen Save-Felder nötig); 0 Emojis; Math.floor-Ganzzahlen; SensoryContext calm/balanced/vivid überall. Debatten-Konsens (Kompass-Disambiguierung) integriert in REQ-GJ-120.

### REQ-GJ-115 — computeNextWorkshopStep (Pure Engine)
- NEU src/gamejam/engine/venture/nextStep.ts: deterministisch `computeNextWorkshopStep(state, nowMs)` -> Deskriptor `{ stepId, kind: 'action'|'running', label, targetKind?, altReadyCount }`. Priorität EXAKT: (1) fertiger Über-Nacht-Ausbau (hasClaimableConstruction) -> 'Ausbau abnehmen' (target stations-claim); (2) wartende Kiste auf Rampe (crateReady) -> 'Kiste öffnen'; (3) laufende Mission (activeRun) -> kind 'running', Label 'Mission läuft' + Restminuten-Fenster (prozessbasiert, Minute-genau, NIE Enduhrzeit); (4) genug Material für ein NOCH NICHT hergestelltes Modul bei freiem Slot/passender Werkbank-Stufe -> 'Modul schmieden'; (5) genug Energiezellen für verfügbare Expedition bei freier Drohne -> 'Drohne starten'; (6) genug Bauteile für Station-Ausbau ODER kaufbare Forschung (kein Bau laufend) -> 'Ausbauen / Forschen'; (7) Fallback -> 'Quest im Cockpit starten (liefert Energie & Bauteile)'.
- altReadyCount = Anzahl zusätzlicher Bereitschaften jenseits des höchstprioritären (informative Zählung, keine Bewertung). Keine Side-Effects, keine Zufälle; Signalsuche NUR über bestehende Selektoren/State-Felder (crateReady, hasClaimableConstruction, activeRun, inventar/Rezepte-Bedingungen, expeditionsCost/idle-Drohne, Kosten-Tabellen).
- Unit-Tests venturePhase7NextStep.test.ts: ALLE 7 Prioritätsstufen (Fixture je Stufe, höhere Priorität dominiert nachweisbar), altReadyCount korrekt, running-Fenster ganzzahlig, Fallback bei jungfräulischem State.

### REQ-GJ-116 — Ein-Seiten-Raster (volle Breite & Höhe)
- CockpitView ersetzt 5-Tab-Struktur durch PERMANENTES 2-Spalten-Raster: links ~26% PLANUNGS-LEISTE (fest verankert, rutscht NIE nach unten, eigene Scroll-Region), rechts ~74% KALENDER-FLÄCHE (volle Höhe). Desktop 1280..2560px: Raster nutzt verfügbare Breite proportional (kein max-w-Kasten im leeren Schwarz); <960px sauber gestapelt (Kalender unter Leiste). Kein doppeltes Funke/Idee-parken-Feld im ganzen Cockpit; 06:00-Zeile unangeschnitten (Padding-/Clip-Fix).
- Alte Reiter-Komponenten werden NICHT gelöscht: Leitstern/Ideen/Rueckblick-Inhalte wandern in Modals/Left-Rail (REQ-GJ-117/118); TagTab/WeekColumns bleiben Kalender-Kerne (REQ-GJ-119).

### REQ-GJ-117 — Kopfzeile (1 ruhige Zeile, Klartext)
- Links: Kompakter Leitstern-Balken (testid cockpit-goal-bar): aktives Großziel + Etappenstand 'Etappe x/y'; leer-Zustand '+ Leitstern setzen'; KLICK öffnet Leitstern-Modal (testid cockpit-goal-modal, Esc+Fokus-Falle+Fokus-Restore) mit VOLLUMFANG aus LeitsternTab (SVG-Relais-Fortschritt, Etappen-Editor, Zieldatum, Pausieren/Wechseln, Archiv/Chronik-Ehre) — bestehende Komponenten wiederverwendet, kein Fachumbau.
- Mitte: Klartext-Chips 'Last X/Y', 'Zeit X/240 Min.', 'Puffer X/2' (Einlösen-Button bei Leicht/Ruhe unverändert); KEINE nackten Icon-Zahlen.
- Rechts: Live-Werkstatt-Chips (nur wenn wahr: Kiste bereit/Ausbau fertig/Expedition läuft/Forschung offen — bestehende jump-*-Logik); Button 'Rueckblick' (testid cockpit-recap-btn) öffnet RUHIGES Esc-Modal (testid cockpit-recap-modal) mit Erfolgs-Recap (Heute/Woche/Gesamt) + Wochen-Rückblick-Karte + Durchgezogen-Chronik + Erledigt-Log — Aggregat aus RueckblickTab+ErledigtLog+WeeklyReview, 1:1 wiederverwendet; Button 'Neustart' als KLARTEXT (kein Schild-Icon allein; bestehendes ResetDialog unverändert); Primaer-Button 'Zur Werkstatt'.

### REQ-GJ-118 — Linke Planungs-Leiste (~26%)
1. Prominenter Button '+ Neue Quest' (bestehender Pfad).
2. Quest-Brett (bestehende Komponente, Drag&Dual-Channel + Einplanen + + Routine unverändert).
3. Ideen-Parkplatz: GENAU EIN Eingabefeld 'Idee parken...' (testid cockpit-spark-input — EINMALIG im DOM; das zweite Feld aus Phase-6-Rechtsschiene entfällt), darunter kompakte Funken-Liste mit Status-Filter (Funke/Reifung/Aktiv/Verabschiedet) und 1-Klick-Aktionen je Funke: 'Zerlegen' (BreakdownDialog-Pfad), 'Als Leitstern' (sparkToGoal-Pfad), 'Verabschiedet' (Statuswechsel) — bestehende Actions, keine neue Logik.

### REQ-GJ-119 — Kalender-Fläche (~74%, volle Höhe)
- Kalender-Kopf: schlichter Tag|Woche-Umschalter (testid cal-view-tag/cal-view-woche, aria-pressed) + 'Rest nachschieben' + BEDINGT 'Sanft entlasten' (bei Überladung, bestehende SoftenControl-Logik) + 'Nur 1 Ding jetzt' (bestehender Fokus-Dock-Pfad).
- Tag: volle Höhe für 06:00-22:00 (uneschnittene Uhrzeile, pxPerMinute skaliert auf verfügbare Höhe), Blöcke mit Starten/Teilen/Verschieben + Unterpunkt-Expansion (BESTAND).
- Woche: 7 BREITE Spalten Mo-So (WeekColumns, kompakte Modus-Chips, keine offenen Dropdowns; Popover/Menü-Isolation BESTAND).
- 'Vorrat / Ungeplant' einklappbar am unteren Kalenderende (bestehender Vorrat-Pfad umgezogen, testid bleibt cockpit-vorrat-toggle).

### REQ-GJ-120 — Naechster-Schritt-Kompass + Spielprinzip + Stations-Anker (Werkstatt)
- Kompass: dezente 1-Zeilen-Pill am oberen Bühnenrand (unter TopBar, blockiert Bühne nicht; testid ws-compass), Inhalt = Deskriptor aus REQ-GJ-115; kind 'action': Label + 1-Klick-Sprung zum Ziel (Drawer/Aktion/View-Wechsel); kind 'running': 'läuft noch ~X Min.' + Link zur Missionsleiste; altReadyCount>0: passiver Zähler-Chip '+N weitere bereit' (STRIKT passiv: kein Puls, keine Count-Up-Animation, neutrale Formulierung). SALIENZ-REGEL: Genau EIN Anker trägt Rolle 'kompass-ziel' (golden pulse + juice in balanced/vivid); ALLE anderen Anker statischer goldener DOT ohne Handlungssignal. calm: Pill, Chips, Anker, Zähler komplett statisch.
- '? Spielprinzip'-Button an der Pill öffnet 4-Schritte-Kreislauf-Modal (testid ws-principle-modal, Esc+Fokus-Falle): 1) Quest-Zeit liefern 2) Bauteile & Energiezellen entstehen 3) Drohne holt Material/Kisten 4) Schmieden & Über-Nacht-Ausbau — ruhige Karte, Klartext, keine Fachsprache.
- Stations-Anker: dezente Beschriftungs-Chips direkt an Generator, Werkbank, Rampe(Landeplattform), Sternenprojektor (testid anchor-generator/-workbench/-ramp/-projector): Name + 'Stufe N' + goldener Aktionspunkt bei fertigem Ausbau/Kiste/Upgrade-Möglichkeit; Klick öffnet passenden Drawer bzw. Aktion (Rampe->Expeditionen, Generator/Werkbank->Stationen, Projektor->Forschung); Positionen aus layoutConstants (kein Okafor-Korridor-Verstoß); Bühne bleibt >=75% frei (Pill+Anker dünn, randnah).

### REQ-GJ-121 — Klartext-Hygiene (TopBar & Drawer)
- TopBar-Ressourcen: native title/aria-label mit Funktionserklärung (Bauteile='Bauteile: Hauptwährung für Ausbau & Schmiede...', Energiezellen='Treibstoff für Drohnen & Schmiede...', Sternenstaub='Forschungswährung aus Expeditionen & Kisten...', Rang/XP, Leichter-Tag, Reiz-Modus); Layout/Höhen unverändert (<=52px, 1 Audio-Button).
- Jeder der 4 Drawer (Stationen, Expeditionen, Schmiede, Forschung & Regal) erhält EINE ruhige 1-Zeilen-Unterzeile unter seinem Titel (z.B. Schmiede: 'Kombiniere Expeditions-Materialien zu festen Werkstatt-Boni.') — reine Textzeile, keine Fachprosa, Drawer-Funktionen unverändert.

### Parameter (jamParameters.ts)
- Neuer Block `clarity` (// @req REQ-GJ-120): `{ compassRefreshMs: 1000, altReadyCounterCap: 3 }` — Kompass folgt dem bestehenden 1s-Tick-Rhythmus; Zähler-Chip zeigt max. Cap ('+3+ weitere bereit' vermeiden: bei >Cap Text '>3 weitere bereit'... Entscheidung: Anzeige 'mehrere bereit' ab Cap OHNE Zahl). Sonst KEINE neuen Thresholds.

### W-Fenster
W1 nextStep+Tests · W2 Params · W3 Cockpit-Raster+Kopfzeile+Modals (116/117) · W4 Left-Rail (118) · W5 Kalender-Fläche (119) · W6 Werkstatt Kompass/Anker/Spielprinzip (120) · W7 Hygiene (121) · W8 E2E-Migration ALLE Specs (inkl. 5a/5b/6) + ph7-Spec · W9 QA-Batterie+RECERT · W10 Deploy+HANDOFF.

### E2E-Matrix (tests/e2e/venture-phase7-clarity.spec.ts, tmp-Config Port 4209)
1. Ein-Seiten-Cockpit 1920x1080 & 1440x900 & 390x844: keine cockpit-tab-* im DOM; Brett+EIN spark-input stabil links (Bounding-Boxes), Tag-Strahl 06:00 ungeschnitten, Woche 7 breite Spalten ohne offene Dropdowns; Leitstern-Modal & Rueckblick-Modal öffnen/schließen per Esc; Screenshots ph7-cockpit-1920/-1440/-mobile.png.
2. Werkstatt-Kompass: Tag-1-Reset -> Fallback 'Quest im Cockpit starten'; nach Starten/Mission -> 'läuft noch ~X Min.'; nach Abschluss+Ausbau-Seed -> 'Ausbau abnehmen' (Priorität 1 dominiert); Klick springt ans Ziel; Spielprinzip-Modal öffnet/Esc; Stations-Anker sichtbar+klickbar (Drawer öffnet), Bühne >=75%; Screenshots ph7-compass.png, ph7-anchor.png, ph7-principle.png.
- BESTEHENDE SPECS: ALLE nachführen (5a/5b/4a/4b/1/2/3/6) — cockpit-tab-* Selektoren auf neue Struktur (Modals/Left-Rail/Cal-Toggle), KEINE fachliche Assertion streichen.

### Abnahme (Pflicht)
tsc 0 · Vitest GESAMT 100% grün · Build grün · Glyphen 0/0 · Konsole/PageErrors 0/0 · Thesis-Gate 15/15 via ENV-Pin dist-thesis (Hash-Divergenz + .env.local SHA 6DBC1DBD941D3A6E... byte-identisch) · Deploy :4173 mit SHA-Beweis · HANDOFF-Update (Phase 7 komplett).
---

# Sprint TCG Stufe 1 — Aether-Chronik Treibstoff-Bruecke (REQ-TCG-01..08)

Quelle: studio/GAME_VISION.md §§2,3,4,6 (Stufe 1). Alle Spielwerte ausschliesslich in `src/gamejam/config/jamParameters.ts` (Block `tcg`, je Key `// @req REQ-TCG-...`). Cockpit (Phase 7) bleibt voll funktionsfaehig; Thesis-Isolation unberuehrt; Save additiv unter `gamejam.venture.v4` (Version bleibt 4).

### REQ-TCG-01 — Oekonomie-Bruecke Cockpit -> Marken/Staub
- Verdienst: 20 Marken je Viertelstunde ECHTER Quest-Zeit, abgeleitet aus dem transparenten Tages-Arbeits-Tracker (`dailyWorkedMinutesByDate`) per Prev/Next-Extraktion in der `commit()`-Naht; Reload-fest ueber `quarterUnitsPaidByDay`-Ledger (kein Doppelpay, kein Zero-Reset-Revival).
- Tages-Auftakt +20 Marken ab 15 Min (1x/Tag); Takt-Bonus +20 Marken +15 Staub ab 45 Min innerhalb Tageslastlimit (1x/Tag); Split-Abschluss +30 Marken +10 Staub (Ledger-Key `split:<gid>`); Leitstern-Etappen-Abschluss -> +1 Prismatic-Booster (Kanten-basiert, exactly-once).
- 240-Min-Vollarbeit-Deckel: darueber +10 Staub je 15 Min bis max +60 Min (Leichter Tag: Deckel 120); Puffer-Zellen-Einloesung zahlt zusaetzlich +60 Marken je Ladung (nur der bestehende Leicht/Ruhe-Pfad).
- Anti-Arbitrage: Leichter Tag senkt den Deckel 240->120 und ermoeglicht GENAU 1x ein Einstiegs-Standard-Pack fuer 55 Marken (`Math.floor(110*0.5)`); kein flacher Warenkorb-Rabatt; Ledger-Key `introPack:<dayKey>`.
- Alle sichtbaren Zahlen strikt `Math.floor()`; keine zweite Zeit-Quelle (Resolve folgt der bestehenden Uhr-Bridge).

### REQ-TCG-02 — 60-Karten-Kernset + Starter-Deck
- 60 Karten: 3 Fraktionen (Bastion, Kaskade, Schwarm) je 18 (7 C, 5 R, 4 E, 2 L) + 6 Neutrale (3 C, 3 R). Playsets: C/R/E x2, L x1 => 114 Kopien.
- Balance: Budget `2*Kosten+2` (Delta <= +0.5 C/R, <= +1.0 E/L); NWO-Textlimit C<=15, R<=20, E/L<=30 Woerter; Schluesselwoerter Waechter/Durchschlag/Kaskade/Aura/Echo (fuer Stufe 2 kompatibel gedruckt).
- Starter-Deck: exakt 15 Karten (6 C x2, 1 R x2, 1 E x1), Bastion-lastig, Boss 1 schlagbar (Stufe 2).
- Dataset lebt kompakt typisiert in jamParameters (`tcg.cardSet`), Engine liest nur.

### REQ-TCG-03 — Pack-Engine (fair, deterministisch, transparent)
- 3 Pack-Stufen je 4 Karten: Standard 110 (Slot 3 garantiert Rare+, Slot 4 Upgrade-Chance), Fraktion 160 (Ziel-Fraktion), Prismatic 240 (garantiert >=1 Epic/L + >=1 Holo-Foil).
- Pity: Pack #1 garantiert Epic; erste 6 Packs enthalten insgesamt >=1 Legendary; harter Pity Epic <= 4 Packs Gap, Legendary <= 12 Packs Gap. Foil-Chance 7 % je Karte (Standard/Fraktion).
- 100 %-Duplikatschutz je Seltenheit bis Playset voll; Ueberkopien schmelzen sofort zu Staub (C 15, R 40, E 100, L 200).
- 5-Pack-Siegelring: Wildcard alle 5 Packs, Zyklus Epic->Epic->Legendary; UI zeigt X/5.
- RNG: Seed+Seq aus dem Save (Mulberry32-Familie), gleicher Stand + gleiche Seq => gleiche Karten; kein versteckter Zufallszweig.

### REQ-TCG-04 — Save-Vertrag (additiv, neutral, Roundtrip)
- Neuer Zweig `tcg` unter `gamejam.venture.v4`: Marken, Staub, Sammlung (Counts je Karten-Id), Foil-Counts, PacksOpened, Pity-Zaehler, Wildcard-Stock, Ledger (quarterUnits/introPack/splits), Pack-Seed+Seq. Version BLEIBT 4.
- Alt-v4-Staende laden NEUTRAL: Starter-Deck initialisiert, Zaehler 0; falsch belegte tcg-Felder verwerfen den GESAMTEN Stand (keine Legacy-Reste). Serialize/Validate symmetrisch; Autosave/Flush/Multi-Tab-Waechter unangetastet.

### REQ-TCG-05 — Tages-Haendler (0 RNG) + Crafting
- 3 rotierende Einzelkarten je Kalendertag (1 je Seltenheit R/E/L), Preise 90/180/300 Marken; Auswahl deterministisch aus dayKey-Seed, Playset-volle Karten werden UEBERSPRUNGEN (ehrliches Aussetzen des Angebots statt Sinnkauf; Schmelze betrifft ausschliesslich Pack-Ueberkopien).
- Direktes Staub-Crafting fehlender Karten: 40/100/240/480 Staub (C/R/E/L).

### REQ-TCG-06 — Chrome: Dock, TopBar, ehrliche Arena
- BottomDock <= 56 px, exakt 5 Buttons: `Cockpit`, `Booster`, `Deck & Album`, `Arena`, `Haendler`. Alte Werkstatt-Fachwege bleiben ueber Buehnen-Hotspots/Anker erreichbar (Drawer-Logik unangetastet), nur der Dock verweist neu.
- TopBar <= 52 px: Marken, Staub, Siegelring X/5, Sammlung X/60, Switch `Cockpit | Spiel`, Leichter Tag, Reiz-Modus, EIN Audio-Button. Werkstatt-Oekonomie-Chips (Bauteile/Zellen/Rang/Kapitel) sichtbar auf Cockpit/Werkstatt-Ansicht, ausgeblendet auf Spiel-Ansicht (52-px-Budget).
- `Arena` rendert ehrlich "Folgt in Stufe 2" (keine Attrappe, kein Fake-Battle).

### REQ-TCG-07 — Booster-Ritual (UI)
- BoosterView: 3 Pack-Karten mit Preis + Klartext-Quoten (Pity-Staende sichtbar), Siegelring-Fortschritt, Leichter-Tag-Einstiegsangebot (1x, 55).
- Ritual: 3-Sekunden-Choreografie (Aufreissen, Hover-Seltenheitsglow, 3D-Flip, Siegelring-Moment) + IMMER sofort klickbarer Button `Alle aufdecken`; calm ohne Bewegung/Partikel/Sound, balanced dezent, vivid voll. Audio ueber zentrales JamAudio (neue Cues `tcg.*`) mit Mute-Gate.
- Karten als gestochen scharfe React/SVG-`CardFrame` (Foil-Sheen via CSS/SVG, keine Canvas-Geometrie).

### REQ-TCG-08 — Album, Haendler-UI, Cockpit-Vorschau
- AlbumView im `Deck & Album`-Tab: Grid aller 60 Karten (Besitz/Playset/Foil-Marker), Filter Fraktion x Seltenheit; Arena-Bereich zeigt Stufe-2-Hinweis.
- MerchantView: 3 Tagesangebote mit Preisen + Staub-Crafting-Liste (nur fehlende Karten, aufsteigend nach Seltenheit).
- Cockpit-Vorschau: dezente Marken/Booster-Fortschritts-Chip-Zeile im Cockpit-Kopf (Klartext, ganzzahlig), ohne Cockpit-Layoutbruch.

### Parameter (jamParameters.ts)
- Neuer Block `tcg` mit earn/packs/pity/melt/craft/merchant/wildcard/cardSet/starterDeck (je `// @req REQ-TCG-xx`). Sonst KEINE bestehenden Werte angeruehrt.

### Abnahme (Pflicht)
tsc 0 -> Vitest gesamt gruen (inkl. neue TCG-Suiten: Anti-Arbitrage, Pity, Duplikatschutz, Zero-Reset, Roundtrip, Merchant-Rotation) -> Build gruen -> Glyphen 0/0 -> E2E `tcg-stage1.spec.ts` (60-Min-Quest -> Marken -> Pack #1 Epic-garantiert -> Alle aufdecken -> 55-M-Leichttag-Limit -> Haendlerkauf -> Reload-Persistenz -> calm/vivid Shots) + `cockpit-core.spec.ts` intakt -> Thesis 15/15 via dist-thesis (ENV-Pin, Hash-Divergenz, .env.local-SHA byte-identisch) -> Deploy :4173 mit SHA-Beweis -> HANDOFF-Update.

---

# Sprint TCG Stufe 2 — Deckbuilder, 3-Slot-Kampf-Engine & Boss 1-4 (REQ-TCG-09..16)

Quelle: studio/GAME_VISION.md §§5,6 (Stufe 2). Alle Spielwerte ausschliesslich in `src/gamejam/config/jamParameters.ts` (Block `tcg.combat`/`tcg.bosses`, je Key `// @req REQ-TCG-...`). Stufe-1-Vertraege bleiben unangetastet; Save weiterhin additiv (Version 4).

### REQ-TCG-09 — Deckbuilder-Domaene
- Deck = exakt 15 Karten; max. 2 Kopien je C/R/E, max. 1 Kopie je Legendary, max. 2 Legendaries gesamt, bis zu 2 Fraktionen + Neutral.
- Bis zu 3 gespeicherte Decks (Name + Kartenliste), 1-Klick-Aktivierung/Wechsel; das Starter-Deck bleibt als Slot-0-Vorlage unverletzlich.
- Kurven-Anzeige: Kartenanzahl je Kosten-Stufe 1..7 als Balken; Live-Validierung mit klaren Verletzungsmeldungen (Klartext, keine Fachprosa).
- Deckbau konsumiert SAMMLUNGS-Bestand (Kopien begrenzen Deck-Instanzen); Foils sind kosmetisch und zaehlen als normale Kopie.

### REQ-TCG-10 — Kampffluss (deterministisch)
- 4 Startkarten + GENAU EIN selektiver Mulligan (beliebige Teilmenge tauschen, einmalig, vor Zug 1).
- Kein Extrazug in Zug 1; ab Zug 2 +1 Karte/Zug (Hand-Cap 8, Ueberlauf verfällt ehrlich).
- Energie startet 2, +1/Zug bis max. 7; ungebrauchte Energie wandert am Zugende in bis zu 2 RESERVE-Kristalle (Cap 2, kein Verfall innerhalb des Kampfs).
- Reserve finanziert Zauber UND Überladung (+2 ATK dauerhaft auf eigene Kreatur, je 1 Reserve).
- Zugstruktur: Ziehen (ab Z2) -> Spielen (Kreaturen auf freien Slot, Zauber mit Ziel) -> Angriffsphase (je Kreatur 1 Angriff) -> Boss-Zug -> Reserve-Bankung. Siege: Boss-HP <= 0; Niederlage: Spieler-HP <= 0 (0 Strafe, 2-Zeilen-Tipp).
- RNG: Seed+Nonce aus dem Save-Journal-Idiom (eigener `battleSeed`/`battleSeq`); gleicher Stand + gleiche Sequenz => gleiche Kaende/Boss-Zuege.

### REQ-TCG-11 — Board & Schluesselwoerter
- 3 Slots pro Seite (Links/Mitte/Rechts); Spieler 25 HP + stapelbare Ruestung.
- `Waechter`: feindliche Waechter fangen Einzelangriffe ab, die Boss oder Nicht-Waechter zielen (links-erster Interceptor).
- `Durchschlag`: ignoriert Ruestung UND trifft den Boss vorbei an Intercept (nur bei Boss-Ziel).
- `Kaskade`: ab der 2. Karte im selben Zug erhält jede weitere gespielte Karte +1 STAERKE (Wesen +1 ATK, Zauber +1 Magnitude).
- `Aura`: kontinuierlicher Nachbar-Buffs (ATK oder HP laut Kartentext) auf Links/Rechts-Nachbarn.
- `Echo`: Effekt loest bei Zerstoerung der eigenen Kreatur aus (Tod durch Angriff ODER Opfer-kein-Pfad in Stufe 2).

### REQ-TCG-12 — Boss-KI & Telegraphing (Boss 1-4)
- 100 % sichtbare Intent-Anzeige (naechste Boss-Aktion als Klartext-Chip VOR dem Spielerzug).
- 1 `Schrott-Waechter` 24 HP: Zyklus Angriff 4 / Angriff 4; mit Starter-Deck schlagbar (5-8 Zuege).
- 2 `Schwarm-Mutter` 30 HP: beschwoert Flanken-Drohnen (2/2) in freie Slots, Angriff 5, Drohnen-Buff +1 ATK.
- 3 `Aegis-Koloss` 36 HP: alle 2 Runden +4 Ruestung (stapelbar), Angriff 6.
- 4 `Chrono-Stoerer` 42 HP: permanente Eskalation +1 ATK je Runde (Start 3), Angriff jede Runde.
- Boss-Zuege deterministisch aus dem Battle-Stream; Niederlagen-Analyse = je Boss 2 Zeilen Kontertipp (Konstanten in jamParameters).

### REQ-TCG-13 — Erst-Sieg-Belohnungen & Geschenk-Packs
- Erst-Sieg-Belohnungen (exakt einmal, Ledger `boss:<id>`): Boss1 = 1 Standard-Booster + 40 Staub; Boss2 = 1 Fraktions-Booster (Kaskade) + Kartenruecken I; Boss3 = 1 Fraktions-Booster (Bastion) + 80 Staub; Boss4 = 1 Prismatic-Booster.
- Geschenk-Packs landen als Token-Stock (`giftPacks {standard,fraction,prismatic}`) und werden im Booster-Ritual VOR bezahlten Packs angeboten (gratis, gleiche Engine).
- Wiederholungssiege zahlen NICHT erneut (ehrliche Praxis-Modus-Kennzeichnung).

### REQ-TCG-14 — Arena-UI
- `ArenaView` ersetzt den Platzhalter: Boss-Leiter 1-4 (sequentielles Entsperren), 3-Slot-Spielfeld beidseitig, Intent-Chips ueber dem Boss, Energie-Orbs + Reserve-Kristalle, Handfane mit Klick-Ziel-/Slot-Wahl, Kampf-Log-Zeile.
- Sieg-Modal mit Belohnungs-Klartext; Niederlagen-Screen straffrei mit 2-Zeilen-Tipp + Direkt-Knopf `Zum Deckbuilder`.
- Audio-Cues ueber zentrales JamAudio (`tcg.hit/win/loss`); calm bleibt stil (keine Bewegung/Partikel/Sound).

### REQ-TCG-15 — Deckbuilder-UI
- `Deck & Album` bekommt Segmente `Album | Deckbau`: Deck-Liste (15 Slots), Sammlungs-Picker (nur besessene Karten, Playset-respektierend), Kurven-Balken, Legalitaets-Check (Fraktionen/Legendaries/Kopien), Speichern/Aktivieren/Wechseln 1-Klick.
- Arena startet mit dem AKTIVEN Deck; ohne aktives Deck gilt das Starter-Deck (ehrlicher Hinweis).

### REQ-TCG-16 — Save-Additiva & Abnahme
- Neue tcg-Felder: `savedDecks[<=3]`, `activeDeckId`, `bossVictories[]`, `giftPacks`, `cardBacks[]`, `battleSeed`/`battleSeq`. Version bleibt 4; Neutral-Load = leere Decks (Starter aktiv), korrupte Felder verwerfen den Gesamtstand.
- Abnahme: tsc 0 -> Vitest gesamt gruen (inkl. Deck-Matrix, 10.000-Haende-Brick-Rate < 2 %, Starter besiegt Boss 1, je Schluesselwort, Boss-Determinismus, Reward-Ledger) -> Build gruen -> Glyphen 0/0 -> E2E `tcg-stage2.spec.ts` (Deck umbauen & speichern -> Boss 1 mit Starter-Deck -> Intent sichtbar -> Sieg & Belohnung -> Reload-Persistenz -> Screenshots) + `tcg-stage1.spec.ts` + Legacy-Batterie gruen -> Thesis 15/15 via dist-thesis (ENV-Pin, Hash-Divergenz, SHA) -> Deploy :4173 SHA-bewiesen -> HANDOFF-Update.

---

# Sprint TCG Stufe 3 — Endspiel: Boss 5-6, Welle II, Siegel, Meilensteine & Rueckblick (REQ-TCG-17..23)

Quelle: studio/GAME_VISION.md §§4,5,6 (Stufe 3). Alle Werte ausschliesslich in `src/gamejam/config/jamParameters.ts` (Block `tcg`, je Key `// @req REQ-TCG-...`). Save additiv (Version 4).

### REQ-TCG-17 — Boss 5 & 6 (Endspiel-Leiter)
- 5 `Spiegel-Konstrukt` 48 HP: Zyklus `mirrorMiddle` (klont die MITTLERE eigene Kreatur als Spiegelbild auf die feindliche Mittelposition; der Spiegel schlaegt je Boss-Zug den Helden mit seiner ATK) / `attack6`. Erst-Sieg: Welle II frei (24 Karten / 42 Kopien) .
- 6 `Aether-Architekt` 56 HP, 2 Phasen: Phase 1 `Bastion` (Ruestung +6 / Angriff 6); ab <= 28 HP Phase 2 `Kaskaden-Sturm` (Sturm-Surge: Held 7 + alle eigenen Kreaturen 2, ATK eskaliert +1 je Sturm-Zug). Erst-Sieg: 1 Legend-Wildcard + Siegel-Modus frei.
- Intent-Chips zeigen die AKTUELLE Phase; 2-Zeilen-Tipps je Boss.

### REQ-TCG-18 — Welle II (24 Karten / 42 Kopien)
- Verteilung: 3 Fraktionen je 7 (2 C, 2 R, 1 E, 2 L) + 3 Neutrale (1 C, 1 R, 1 E); Playsets C/R/E x2, L x1 => 42 Kopien; Budget/NWO-Regeln identisch Stufe 1.
- Freischaltung: erst nach Boss-5-Sieg in Pack-Pools, Haendler, Crafting und Album sichtbar (vorher ehrlich ausgeblendet); Sammlungs-Zaehlung wird X/84.
- Determinismus: Welle-II-Karten wandern in DIESELBEN Seeded-Stroeme (kein zweiter Zufallskanal).

### REQ-TCG-19 — Herausforderungs-Siegel & Prismatik-Rahmen
- 3 optionale Siegel (VOR Kampf aktivierbar, Klartext-Wirkung): `Stahlhaut` (Boss startet mit +6 Ruestung, Minions +1), `Fruehsturm` (Boss-ATK +2 ab Beginn; Eskalations-Bosseskaliert JEDEN Zug), `Schmaler Start` (Opening-Hand 3, Start-Energie 1).
- Sieg MIT aktivem Siegel: Ledger `seal:<id>` exactly-once; Belohnung = Prismatik-Foil-Rahmen fuer ALLE Karten des siegreichen Decks (Union in `prismFrames`, kosmetisch, kein Power-Creep).
- Siegel-Modus erst nach Boss-5-Ertsieg sichtbar/aktivierbar (parallele Endspiel-Freischaltung neben Welle II; Boss 6 ist das natuerliche Siegel-Jagdrevier).

### REQ-TCG-20 — Album-Meilensteine & Kosmetik-Wahl
- Meilensteine (einmalig, Ledger): 20 einzigartige Karten -> Kartenruecken II + 30 Staub; 40 -> Brett-Stil II + 60 Staub; 60 -> Kartenruecken III + 100 Staub; JE komplette Fraktion (Playset voll) -> 50 Staub.
- UI: Meilenstein-Leiste im Album + Wahl des aktiven Kartenrückens/Brett-Stils aus den freigeschalteten (`activeCardBack`/`activeBoardStyle`).

### REQ-TCG-21 — Taegliches Boss-Kopfgeld
- JEDE Boss-Niederlage (auch Praxislauf) zahlt +25 Staub GENAU 1x je Kalendertag (Ledger `bountyDays`); Klartext-Banner in der Arena.

### REQ-TCG-22 — Rueckblick-Anbindung
- `computeRecapStats` erweitert (gleiche Funktion, additive Felder): Packs geoeffnet, Sammlung X/84, besiegte Bosse, gewonnene Siegel — als eigene TCG-Erfolgskarte im Cockpit-`Rueckblick`-Modal (Zeitraum-Schalter laesst Kumulativa unangetastet).

### REQ-TCG-23 — Save-Additiva & Abnahme
- Neue tcg-Felder: `sealsWon[]`, `prismFrames[]`, `milestoneLedger[]`, `bountyDays[]`, `activeCardBack`, `activeBoardStyle`. Version bleibt 4; Neutral-Load = leere Endspiel-Domaene; korrupte Felder verwerfen den Gesamtstand.
- Abnahme: tsc 0 -> Vitest gesamt gruen (Welle-II-Gating, Spiegel-Klon, Phasenwechsel, Siegel-Wirkung/Ledger/Frames-Union, Meilensteine, Kopfgeld-Idempotenz, Recap-Felder, Roundtrip) -> Build gruen -> Glyphen 0/0 -> E2E `tcg-stage3.spec.ts` (Boss 5 -> Welle II -> Boss 6 mit Siegel -> Frames -> Meilenstein -> Rueckblick -> Reload -> Shots) + stage1/2 + Legacy gruen -> Thesis 15/15 via dist-thesis (ENV-Pin, Hash-Divergenz, SHA) -> Deploy :4173 SHA-bewiesen -> HANDOFF-Update + Abschlussbericht.
