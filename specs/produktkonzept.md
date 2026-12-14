# Produktkonzept – Gamifizierte Selbstmanagement-Anwendung (NREF Demonstrationsfall)

## Funktionsbereiche (6 Domänen)
1. Aufgaben- und Zielstruktur
2. Erfassung und Objektpermanenz
3. Fokus- und Zeitsteuerung
4. Belohnungsökonomie
5. Soziale Ko-Regulation
6. Externe Unterstützung

## Target A: `thesis` (12 Mechaniken – im Einzelbetrieb prüfbar)
- [REQ-ZIEL-01] Beschränkung auf ein aktives Hauptziel (visuell als zentraler Fokus-Anker).
- [REQ-FOK-01] Fokusmodus mit genau einem sichtbaren nächsten Schritt (Ausblenden aller Nebenaufgaben).
- [REQ-ERF-01] Reibungsfreie Erfassung (Brain-Dump / Quick-Capture ohne Pflichtfelder).
- [REQ-ERF-02] Sichtbarmachung unbearbeiteter Einträge nach Frist (sanftes Wiederauftauchen ohne Sanktion oder Alarm-Rot).
- [REQ-BEL-01] Variable Verstärkung bei Aufgabenabschluss (kontrollierte Überraschungs-Belohnung).
- [REQ-BEL-02] Einsehbare Darstellung der Belohnungslogik (vollständige Transparenz über Wahrscheinlichkeiten & Multiplikatoren).
- [REQ-REI-01] Nutzerseitige Steuerung der Reizintensität (`calm`, `balanced`, `vivid`).
- [REQ-NOT-01] Notfallmodus mit einer trivialen Einstiegsaufgabe (Überwindung exekutiver Startblockaden).
- [REQ-BEL-03] Degressive Ertragsbegrenzung bei wiederholten Kleinaufgaben (`[KA]`: Abflachung statt Nullstellung).
- [REQ-FOK-02] Fokussitzung mit Zeitfenster und optionalem Ablenkungsschild (`[KA]`: sitzungsweise freiwillig, belohnt Schätzgenauigkeit statt Zeitstrafe).
- [REQ-ERF-03] Erfassung eines Aufgabenbelegs mit lokaler Speicherung (`[KA]`: freiwillig, ohne faktisch erzwingenden Multiplikator).
- [REQ-SOZ-01] Asynchroner Aktivitätsstrom mit gesetzten Beispieldaten (geringe Mutualität, reine Präsenz).

## Target B: `full` (8 zusätzliche Mechaniken für das Vollprodukt)
- [REQ-SOZ-02] Kooperative Gemeinschaftsziele ohne individuelle Leistungserwartung.
- [REQ-SOZ-03] Unterstützungssignale zwischen Mitgliedern (low-friction Impulse).
- [REQ-EXT-01] Zugang für externe Unterstützer.
- [REQ-BEL-04] Zweitwährung und visueller Basisaufbau (`[NK]`-konform: Einlösung nur gegen systemeigene Funktionen/Basis-Elemente).
- [REQ-EXT-02] Wunschlisten-Finanzierung durch Dritte.
- [REQ-EXT-03] Marktplatz / Partnerfläche (`[NK]`-konform: strikt entkoppelt von der Belohnungsschleife).
- [REQ-SOZ-04] Veröffentlichung von Aufgabenbelegen im Aktivitätsstrom.
- [REQ-FOK-03] Erkennung überlanger Fokusphasen (Grenzbefund: alternative Heuristik erforderlich).
