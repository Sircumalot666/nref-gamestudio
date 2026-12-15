# studio/RESEARCH.md — Studio-Iteration 1

- **Zyklusschritt:** 1 (Rahmen & Forschung)
- **Branch:** `exp/agent-gamejam`
- **Datum:** 2026-12-15
- **Autoren dieses Blatts:** `@adhs-advocate` (Teil A), `@game-director` (Teil B), gemeinsam (Teil C)
- **Leseregeln beachtet:** Dieses Blatt beruht ausschliesslich auf den freigegebenen Studio-Quelldateien (`STUDIO_LOOP.md`, `nref-constitution.md`, Agentendefinitionen) plus belastbarem Fachwissen der Rollen. Es wurden bewusst keine Aussagen ueber bestehenden Quellcode gemacht — der Bestandsvergleich folgt regelgerecht in Zyklusschritt 5 (Abnahme/Regression).

---

## Teil A — `@adhs-advocate`: Neuropsychologischer Wirkrahmen

Alle folgenden Modelle sind real existierende, benannte Konstrukte. Evidenzgrade folgen der NREF-Kategorisierung. Am Ende jedes Blocks steht eine direkte **Spielimplikation**.

### A.1 Exekutive Dysfunktion und Handlungsinitiierung — `[Kat. A]`

Kernaussage: Ein relevanter Teil der ADHS-Symptomatik laesst sich als Beeintraechtigung exekutiver Funktionen beschreiben — insbesondere Handlungsinitiierung, Organisation und Arbeitsgedaechtnis. Diese Sichtweise ist empirisch mehrfach gestuetzt (Metaanalysen zur Validitaet der Exekutionsfunktions-Theorie, u. a. Arbeitsgruppe um Willcutt), gilt aber als Teil-Erklaerung, nicht als Voollerklarung der Heterogenitaet des Stoerbildes. Ergaenzend beschreibt das Selbstregulationsmodell nach **Russell Barkley**, dass zeitnahe, handlungsnah organisierte externe Stuetzen (externalisiertes Gedächtnis, sichtbare Uhrzeit, sichtbarer Fortschritt) die exekutive Last drastisch senken koennen.

Spielimplikationen:
- Der Startpunkt einer jeden Interaktion muss **entscheidungslahm-frei** sein: hoechstens ein hervorgehobener naechster Schritt, keine Auswahlmauern, keine Leeren-Zustaende ohne Angebot.
- Der Spielzustand selbst ist die externe Gedaelchtnis-Stuetze: Alles Wichtige ist *sichtbar in der Welt*, nicht in Menues versteckt.
- Kein Zustand darf "still verschwinden": angefangenes bleibt sichtbar vorhanden (vgl. Zeigarnik-Effekt als Gestaltungsheuristik, `[Kat. B]` — historisch benannt, Reproduktion uneinheitlich, daher nur als Richtlinie, nicht als Wirksamkeitsbeweis).

### A.2 Delay Aversion und verkuerzter Verstaerkungsgradient — `[Kat. A]`

Kernaussage: Das **Dual-Pathway-Modell nach Edmund Sonuga-Barke** unterscheidet neben kognitiven auch motivationale Pfade rund um Verzoegerung: Menschen mit ADHS zeigen systematisch staerkere **Verzoegerungsaversion** (engl. Delay Aversion; Preference for Smaller Sooner Rewards). Passgenau dazu beschreibt die **Dynamic Developmental Theory nach Terje Sagvolden** eine verkuemmerte bzw. steiler abfallende Wirkung entfernter Verstaerker: Je spaeter eine Belohnung liegt, desto weniger steuert sie Verhalten. Klassische Verhaltensexperimente zur Verspatungsgra­tifikation (Tradition um Walter Mischel) und moderne Diskontierungsuntersuchungen stuetzen diese Betrachtung fuer die Gruppe.

Direkte Konsequenz fuer unser Genre: Ein Idle-Game hat *von Natur aus* entfernte Belohnungen (akkumulierte Zahlen, ferne Meilensteine). Ohne Gegenmassnahme arbeitet es gegen die Staerken unserer Zielgruppe.

Spielimplikationen:
- **Sub-Sekunden-Regel:** Jeder echte Aufgabenabschluss loest innerhalb von ca. 1 Sekunde ein klares, multisensorisches Ereignis aus (Licht, Ton, Zahl, Bewegung). Kein Sammel-"Claim"-Dialog, kein Zwischenschirm.
- **Gradienten-Zaehlerbau:** Waehrend laufender Arbeit gibt es bereits kontinuierliche Mini-Verstaerkung (Ticks, Pulsen, wachsende Fuellung) — die Belohnung beginnt *vor* dem Abschluss, nicht erst danach.
- Grosse Belohnungen duerfen gross sein, muessen aber durch **Zwischenstuften** erreichbar bleiben (Treppen statt Klippen).

### A.3 Intrinsische Motivation — Self-Determination Theory — `[Kat. A]`

Kernaussage: Die **Self-Determination Theory nach Edward Deci und Richard Ryan** postuliert drei psychologische Grundbeduerfnisse: **Autonomie** (Selbstbestimmung), **Kompetenz** (Wirksamkeitserleben) und **Verbundenheit** (Bezug zu anderen). Sie ist breit empirisch untersucht; ihre Anwendung auf Spiele/Gamification ist vielfach dokumentiert (u. a. Synthesearbeiten zum Gamification-Effekt, Arbeitskreis um Dylan Johnson), wobei dort deutlich wird: Elemente wirken besonders dann, wenn sie *Kompetenzerleben* und *Autonomie* unterstuetzen — reine Punktezahlen ("Pointsification") dagegen kaum.

Warnsignale aus derselben Evidenzlinie: Stark extrinsische Kontrollreize koennen intrinsische Motivation untergraben (klassische Metaanalyse-Linie um Deci/Koestner/Ryan zur Bewertungseffekt-Frage). Fuer uns bedeutet das doppelt: weder Strafreize noch "Du musst"-Sprachen verwenden.

Spielimplikationen:
- **Autonomie:** Spieler waehlt selbst, welche Aufgabe welchem Stern/Upgrade zugewiesen wird; keine Pflichtreihenfolge, keine Tagesquoten.
- **Kompetenz:** Fortschritt wird als persoenliche Beherrschung zeigbar (Tier-Stufen, sichtbar gewordene Faehigkeiten der Welt), nicht als Vergleich zu anderen.
- **Verbundenheit (spaeter, full-Mode):** Ko-Praesenz (Body Doubling, `[Kat. C]`) ohne Leistungsvergleiche — niemand sieht fremde Mengen, nur dass jemand *da* ist.

### A.4 Reizueberflutung, Hyperfokus-Kaperung und Selbsbegrenzung — `[Kat. B]`/`[Kat. C]`

Kernaussagen:
1. **Sensorische Ueberflutung:** Bei vielen Menschen mit ADHS wirkt hohe gleichzeitige Reizdichte schnell ueberfordernd; gleichzeitig helfen deutliche, einzelne Reizanker bei der Orientierung. Beides zusammen fordert: wenige, praegnante Signale statt Dauer-Show.
2. **Hyperfokus:** Vertieftes Einsinken in eine Taetigkeit (auch in Unterhaltung) ist bei ADHS haeufig beschrieben (u. a. systematische Uebersichtsarbeit von Ashinoff & Abu-Akel); die Evidenzbasis ist klein und begrifflich unscharf — `[Kat. B]`. Gefahr: Das Hilfsspiel wird selbst zur Kapern-Falle.
3. **Interessegetriebene Aufmerksamkeit:** Die klinische Heuristik "Interest-Based Nervous System" (William Dodson, Erfahrungsbericht-Ebene, `[Kat. C]`) beschreibt, dass Neuartigkeit, Dringlichkeit, Interesse und Herausforderung Aufmerksamkeit oeffnen — nutzbar als Designdrehen, solange "Dringlichkeit" *nie* kuenstlich fabriziert wird (Dark Pattern).

Spielimplikationen:
- **Reiz-Budget:** Alle Schauprozeduren haengen strikt am `SensoryContext` (`calm`/`balanced`/`vivid`); `calm` zeigt Werte statisch, ohne Partikelbewegung, ohne Sound.
- **Antiversumpfung:** Manuelle Spielaktionen (Spammen von Klicks) bringen degressiv sinkenden Zusatzertrag mit Boden oberhalb Null — Spamen lohnt nicht, echte Aufgaben schon. (Deckungsgleich mit NREF-Degression bei Kleinwiederholung.)
- **Natuerliche Selbsbegrenzung:** Das Spiel verausgabt sich von selbst: Wenn nichts Echt-Neues passiert, faellt es in einen ruhigen Ambient-Zustand zurueck statt sich mit Scheinzielen vollzusprechen. Kein Endlos-Minispiel, kein "noch eine Runde"-Hebel.
- **Null Negativitaet:** Kein Verfall, kein Abbau bei Abwesenheit, keine roten Warnfarben, keine Scham-Formulierungen. Verpasstes wird einfach *ruhig violett* markiert (siehe DESIGN_SYSTEM) und bleibt machbar.

### A.5 Zusammenfassendes Wirkziel (Advocate-Sicht)

Das Spiel wirkt, wenn es gelingt: **Anstoepseligkeit hoch, Hemmschwelle tief, Latenz kurz, Reizdose regulierbar, Nie-strafen garantiert.** Genau diese fuenf Groessen bilden spaeter unsere Abnahmekriterien.

---

## Teil B — `@game-director`: Craft-Handwerk erfolgreicher Idle-/Incremental-Games

Genre-Referenzen (als Designquellen, nicht als Studien): *Cookie Clicker*, *A Dark Room*, *Universal Paperclips*, *Melvor Idle*, *Rusty's Retirement*, *Dorfromantik*, *Cell to Singularity*, *Kittens Game*. Gemeinsamer Kern aller Referenzen unten.

### B.1 Lebendige Nebenwelt (Ambient Life)

Die Welt *arbeitet sichtbar*: Raeder drehen, Felder wachsen, Boten wandern — auch wenn der Spieler gerade nichts tut. Entscheidend ist **kausale Lesbarkeit**: Man sieht, *warum* die Zahl waechst (Maschine produziert vor Augen), nicht nur *dass* sie waechst. Das trennt gutes Idle von Excel.

Craft-Details: Parallax-Ebenen, ruhige Wiederkehr-Rhythmen (Tag/Nacht, Wind), kleine Zufallsvariationen, nie blinkende Daueranimationen.

### B.2 Sichtbare Automatisierung als Held

Der groesste Kick des Genres ist der Moment, in dem Arbeit *uebertraegt*: Erst tippst du selbst, dann kaufst du einen Helfer, der es nun vor deinen Augen tut. Starke Referenzen machen Automatisierung **koerperlich sichtbar** (Figuren, Fahrzeuge, Arme) und steigern sie in Tier-Leveln (mehr, schneller, eleganter). Automatisierung ist der sichtbare Verdienst vergangener Entscheidungen.

### B.3 Progressive Disclosure mit Lock-Vorschau

Starke Idle-Games oeffnen Systeme eins nach dem anderen: ein neues Verb, ein neues Panel, ein neuer Begriff pro Schwelle. Zwei Kniffe der Referenzen:
- **Lock-Vorschau:** Gesperrte Inhalte stehen als *Silhouette* sichtbar herum ("da wartet etwas Grosses"), ohne zu nerven.
- **Geschenkter Vorsprung (Endowed Progress, Nunes & Dreze, `[Kat. A]`-nahe Marketingforschung):** Neue Systeme starten leicht gefuellt, sodass der erste Erfolg sekundennahe kommt.

Fruehes Spiel feuert eng getaktete Meilensteine (Minutenrhythmus), spaeter weiten sich Abstaende — begleitet von entsprechend groesseren Beats.

### B.4 Spuerbare Upgrade-Spruenge (Plateau -> Burst)

Zahlwachstum allein reicht nicht; entscheidend ist der **Wechsel der Klasse**: Von "x2 Geschwindigkeit" zu "neue Dimension" (neue Ebene, neue Farbe, neue Musikschicht). Plateauphasen sind dramaturgisch wichtig — sie sparen Spannung fuer den Burst auf. Multiplikative Spruege fuehlen sich magischer an als additive Kraemerlei.

### B.5 Game Juice mit Disziplin

Grundrepertoire: Squash & Stretch bei Trigger, Overshoot-Easing, Partikel-Impulse mit Pool-Limit, Floating Numbers, Schichtenaudio (tiefer Thump + helles Ping), mikroskopisches Hit-Stop. Alles unter Vorbehalt zweier Bremsen, die ich hier aktiv annehme: vestibulaere Schonung (Reduced-Motion-Paritaet) und Reizstufen-Geometrie unseres Systems. Juice ist Dosierung, nicht Menge.

### B.6 Anti-Dashboard-Instrumente

Was Dashboards kaputt macht: rasterige Karten, Formularwaende, Metriken ohne Koerper. Unsere Gegenausruestung:
- **Raum statt Liste:** Jede Information wohnt an einem Ort in der Szene (Instrument am Objekt, nicht Widget im Grid).
- **Diagetische Bedienelemente:** Buttons sind Hebel, Kurbeln, Projektionstaster — eingebettet in die Welt.
- **HUD-Diet:** Halbtransparent, randnah, maximal wenige gleichzeitige Textelemente; Detailzahl nur auf Fokus/Hover.
- **Typografie als Buehne:** Zahlen sind Events (gross, einmalig, choreografiert), keine Tabellenzeilen.

### B.7 Langzeit-Sog ohne Dark Patterns

Legale Suchtfaktoren des Genres: Neugier auf Verschlossenes (Information Gap, George Loewenstein), Sammelgalerie erinnerter Momente, leise Geheimnisse, narrativer Nebel (A Dark Room/Paperclips-Stimme). Illegale Mittel — Countdown-Druck, Energie-Mangel, Verlustframes, Paywalls, FOMO-Events — kommen nicht ans Haus. Der Sog muss aus *Neugier und Stolz* bestehen, nicht aus Angst.

---

## Teil C — Gemeinsame Studio-Hypothesen (Bindung fuer Iteration 1)

Aus A+B destilliert, als verhandelbare Grundannahmen fuer die Debatte (Schritt 2):

| Nr. | Hypothese |
| --- | --- |
| H-1 | Die staerkste Dopaminquelle des Spiels MUSS der echte Aufgabenabschluss sein; Idle-Ertrag ist Kulisse, nie Krone. |
| H-2 | Sub-Sekunden-Juice bei Abschluss + Gradienten-Zaehlerbau waehrend Arbeit deckt beide Seiten des verkuerzten Verstaerkungsgradienten ab. |
| H-3 | Manuelle Spielaktion bringt degressiven Ertrag mit positivem Boden; echte Aufgaben sind die einzige exponentielle Kraft. |
| H-4 | Reizdichte ist ein ersterklassiger Regelknopf (`SensoryContext`), kein Dekor; `calm` ist vollwertig spielbar. |
| H-5 | Abwesenheit kostet nichts; Rueckkehr wird feierlich-neutral empfangen ("weitergearbeitet"-Moment statt Schuldkonto). |
| H-6 | Alle Wahrscheinlichkeiten/Verschaltungen sind offen lesbar (Transparenz als Feature, nicht als Disclaimer). |

**Offene Punkte fuer die Debatte:** Welches Weltgewand traegt dies am besten? Wo drohen Genre-Klassiker (Fabrik-Grids, Reset-Prestige) gegen NREF zu verstossen? -> siehe `DEBATE.md`.
