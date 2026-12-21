# PLAYTEST.md

Hier tragen **nur Menschen** Ergebnisse ein. Agenten lesen diese Datei, schreiben aber nicht hinein.

## So läuft ein Test (etwa 15 Minuten)
1. Öffne das Spiel im Startzustand, ohne alten Spielstand.
2. Sag nur: „Probier das mal aus und denk laut.“ Erkläre nichts.
3. Lass die Person 10 Minuten spielen. Hilf erst, wenn sie ganz feststeckt, und notiere die Stelle.
4. Stelle die fünf Fragen unten.
5. Schreibe auf, was die Person **getan** hat. Das zählt mehr als Lob.

## Fragen
1. Worum geht es in dem Spiel?
2. Welcher Moment war der beste?
3. Wo war es langweilig oder unklar?
4. Was würdest du als Nächstes tun wollen?
5. Würdest du es morgen wieder öffnen? Warum?

## Weiter oder nachbessern
- **Weiter**, wenn die meisten die Frage 5 mit einem konkreten Grund bejahen und den Durchbruch von selbst als besten Moment nennen.
- **Nachbessern**, wenn zwei Personen an derselben Stelle hängen bleiben oder niemand den Durchbruch erwähnt.

Datenschutz: nur Kürzel notieren, keine Gesundheitsangaben. Das ist ein informeller Spieltest und keine Evaluation für die Bachelorarbeit. Falls du Ergebnisse dort verwenden willst, kläre das vorher mit deinem Betreuer.

## Ergebnisse

| Datum | Kürzel | Version | Bester Moment | Hängengeblieben bei | Morgen wieder? Warum? |
|---|---|---|---|---|---|

## 2026-12-21 — Erster vollstaendiger Mensch-Playtest (Stand Phase 4A+4B)
- **Gesamteindruck:** Technisch sauber, aber spielerisch zu langweilig — die Systeme haengen noch nicht spuerbar zusammen.
- **Bruch 1 (Fehlende Kausalitaet):** Aufgaben lassen sich eintragen und Sekunden spaeter abhaken, ohne spuerbare Verbindung zur Spielwelt.
- **Bruch 2 (Kalender falsch platziert):** Der Kalender versteckt sich im Drawer, statt der Einstieg zu sein, der den Spieler in die heutige Spielrunde schiebt.
- **Bruch 3 (Tag-1-Durchrush):** Man kann an einem einzigen Tag praktisch alles ausbauen — dadurch geht jeder Langzeit-Sog verloren.
- **Zielbild (Dual-Focus):** Selbstorganisation und Spiel sind gleichberechtigte Hauptfokusse. Zeitblock-Kalender mit Quest-Brett fuer wiederkehrende Routinen, Pflicht-Zeitschaetzung, Quest-Split mit proportionalem Loot, aktiver Mission-Run in der Werkstatt und echtes Tages-Pacing (Reifung ueber Nacht).

## 2026-12-21 — Playtest Runde 2 — Cockpit-Architektur (Stand Phase 5A+5B)
- **Layout-Befund:** Der schmale rechte Planer-Drawer erwuerkt den Zeitstrahl und das Quest-Brett; die Wochenansicht zerfaellt in 7 gestapelte Dropdown-Zeilen.
- **Navigation:** Der Nutzer soll zuerst in Ruhe eintakten, bevor er ins Spiel wechselt. Der Kalender gehoert auf eine eigene vollflaechige Cockpit-Seite als Kommandozentrale, von der aus man ueberall hin gelangt (Werkstatt, Stationen, Expeditionen, Schmiede, Forschung, Leitstern, Ideen, Rueckblick).
- **UI-Hygiene:** Doppelte Schichten (`Start/Kern/Ausklang`) neben dem Zeitstrahl entfernen; Okafor-Wegpunkt korrigieren (stand auf dem Amboss); geschuetzte Spielstand-Reset-Funktion fuer frische Durchlaeufe ergaenzen.