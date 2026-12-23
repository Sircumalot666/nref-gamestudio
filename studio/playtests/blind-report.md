# BLIND-PLAYTEST BERICHT — Aether-Chronik (Stufe 1-3 Build)

- Datum: 23. Dezember 2026
- Tester: Blind-Fahrt (Playwright, echte Klicks auf http://localhost:4173/)
- Briefing (nur grob): Nach der Arbeit Marken sammeln, ein Boosterpack oeffnen, Haendler/Deckbau ansehen, gegen Boss 1 (und bei Sieg Boss 2).
- Transparenz: Der Tester kennt das Projekt theoretisch; die Fahrt wurde bewusst auf Spieler-Sichtflaechen beschraenkt (Sichttexte, keine Interna). Screenshots: tests/e2e/screenshots/blind-01..13*.png.

## 1. Ablauf der Session

| Phase | Ergebnis |
| --- | --- |
| Boot | Cockpit laedt sauber; Tages-Einstieg begruesst; TopBar zeigt Marken/Staub/Siegelring/Sammlung (blind-01) |
| Quests x3 | Angelegt ueber '+ Neue Quest' — landen ALLE unter 'OHNE ZEIT' (blind-02); kein Starten-Knopf dort; kein Run; Marken bleiben 0 |
| Booster | Shop sauber; Leichter-Tag-Einstieg 55 sichtbar; Kauf-Klick mit 0 Marken wurde STILL verweigert (blind-03/04 zeigen den Shop, kein Ritual) |
| Absturz 1 | Nach ca. 10 Min Gesamtsession starb der Browser-Renderer (mitten im Haendler-Schritt) |
| Browse | Haendler (3 Angebote, Crafting), Album (8/60, Meilensteine, Kosmetik), Deckbau (Kurve, Legalitaet, Starter aktiv) — alle ueberzeugend (blind-06..08) |
| Arena | Leiter klar (blind-09), Mulligan verstaendlich (blind-10), Kampf lief einige Runden (Log: 'Boss erleidet 3 Schaden', blind-13) — dann Absturz 2 (Normal) und Absturz 3 (Ruhig) mitten im Kampf |
| Boss 2 | Nie erreicht (Abstuerze) |

## 2. Befunde (priorisiert)

### F1 — KRITISCH: Die Quest-zu-Markan-Kette ist fuer Blindspieler unwegsam
Neue Aufgaben landen unausgesprochen im 'OHNE ZEIT'-Parkplatz (blind-02 rechts). Dort gibt es keinen 'Starten'-Weg, keinen Hinweis auf Einplanen, und ohne Run fällt KEINE Marke an. Das Kernversprechen ('echte Quest-Zeit zahlt Marken') war in 10 Minuten ohne externe Hilfe nicht erreichbar. Der Tages-Einstieg ('Zum Kalender') deutet es an, reicht aber nicht.
Empfehlung: Nach dem Anlegen einer ungeplanten Aufgabe einen ruhigen Hinweis/1-Klick 'Heute einplanen' direkt an der Karte im OHNE-ZEIT-Regal anzeigen.

### F2 — SCHWERWIEGEND: Arena-Kampf destabilisiert den Renderer (3 Abstuerze)
Zwei von zwei Kampf-Sessions starben nach ca. 3-5 Minuten ('Target page has been closed'), einmal sogar im Ruhig-Modus. Der Kampf war bis dahin spielbar (Log-Zeile, Zug-Button aktiv), aber ein Bosskampf ueber 6-9 Zuege ist so nicht absolvierbar. Reproduktion: Arena -> Boss 1 -> Mulligan -> mehrere Zuege spielen.
Empfehlung: Performance-/Memory-Untersuchung der Battle-Ansicht (Re-Render-Last pro Klick, SVG-Kartenmenge, Event-Listener). Prio 1 vor jeglichem Content.

### F3 — SCHWERWIEGEND: Tages-Einstieg-Modal ploppt mitten in den Bosskampf
blind-13 zeigt das 'TAGES-EINSTIEG'-Modal ueber dem Kampf, weil (a) keine Aufgabe heute geplant ist und (b) das Modal an die Ansicht denkt statt an den Kontext. Es verdeckt Spielfeld und Hand und fordert 'Zum Kalender' waehrend eines Bossfights.
Empfehlung: Tages-Einstieg nur im Cockpit anbieten (nie ueber Spiel-Ansichten), oder Kontext-Sperre bei aktivem Battle.

### F4 — DEUTLICH: Stille Kauf-Verweigerung
Der Pack-Kauf mit 0 Marken tat NICHTS: kein Hinweis, kein Shake, nichts (blind-03/04 identisch). Ein Spieler glaubt, der Button sei kaputt.
Empfehlung: Abgelehnte Kaeufe zeigen eine kurze Klartext-Zeile ('Zu wenig Marken — Quest-Zeit zahlt 20/15 Min.').

### F5 — UNKLAER: Zeit-Zaehler ohne Marken-Buchung
Nach den drei Quest-Versuchen zeigte die Kopfzeile 'Zeit 90 / 240 Min.' bei simultanen Marken 0 (blind-02). Entweder bucht der Tracker Minuten ohne Zahlungsfolge, oder die Schaetzungen flossen ohne Run hinein. Ursache aus Blaender-Sicht unerklaerlich; Verifikations-Ticket empfohlen (Erwartung: Zeit wächst NUR mit bezahlten Marken zusammen).

### F6 — Kosmetik: Monotone Kartenkunst im Kampf
Alle Hand-Karten zeigen dasselbe grosse Fraktions-Schild (blind-13). Funke fehlt; die scharfen Rahmendaten (Kosten/ATK/HP) tragen allein.
Empfehlung: Zwei-drei Variations-Motive je Fraktion oder Mini-Szenen-Silhouetten.

### F7 — Positiv (wird gern zu wenig gesagt)
- Boot- und Shop-Impression sind auf Level eines echten Produkts (Typografie, Ruhigkeit, Klartext).
- Das Quoten-/Pity-Panel im Booster ist vorbildlich transparent (blind-03).
- Haendler/Album/Deckbau lesen sich in Sekunden; Legalitaets-Check verstaendlich.
- Mulligan und Intent-Chip kommunizieren klar; Niederlagen-Tipps existieren (nicht live erlebt wegen Absturz).

## 3. Fazit (ehrlich)

Fuehlt sich Aether-Chronik wie ein echtes Game an? **Die Buehnen sagen JA — die Reise sagt NOCH NICHT.**
- Atmosphaere, Klarheit und Transparenz: 8/10.
- Zugang zum Kernloop (Quest -> Marken -> Pack) fuer einen Neuling: 3/10 (F1/F2/F4).
- Stabilitaet in der Arena: 2/10 (F2, drei Abstuerze).
- Gesamt als 'Noch-eine-Stunde'-Erlebnis heute: **5/10** — mit F1/F2/F4 behoben ist das Fundament da, um deutlich zu ziehen.

Naechste Schritte in dieser Reihenfolge: (1) Arena-Stabilitaet (F2), (2) OHNE-ZEIT-Klammer (F1), (3) sichtbare Kauf-Ablehnung (F4), (4) Modal-Kontext-Sperre (F3), (5) Zeit/Marks-Konsistenz klaeren (F5).
