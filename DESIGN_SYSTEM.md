# DESIGN_SYSTEM.md – Visuelle Sprache

## Ästhetik & Leitbild
- Stil: "Calm Observatory / Tactical Atelier" – dunkle, augenschonende Oberflächen mit präzisen Lichtakzenten und hoher räumlicher Ruhe.
- Keine bunten Regenbogen-Verläufe, keine Emojis, keine überladenen Dashboard-Karten.

## Farb-Tokens (Tailwind / CSS Variables)
- Hintergrund Primär: `#0B0F17` (Deep Obsidian)
- Hintergrund Sekundär / Karten: `#121826` mit `1px solid rgba(148, 163, 184, 0.12)`
- Erhöhte Flächen / Modals: `#1A2234`
- Text Primär: `#F1F5F9` | Text Sekundär: `#94A3B8`
- Primär-Akzent (Fokus & Fortschritt): `#38BDF8` (Kühles Cyan)
- Belohnungs-Akzent (Salienz): `#F59E0B` (Warmes Bernstein – nur im `balanced`/`vivid`-Modus animiert)
- Sanfter Hinweis (überfällige Aufgaben ohne Alarm-Rot): `#A78BFA` (Ruhiges Violett)

## Reiz-Stufen (`SensoryContext`)
1. `calm` (Minimal): Keine Hintergrund-Animationen, 1 aktiver Fokus-Schritt sichtbar, reduzierte Kontraste, keine Sound-Cues.
2. `balanced` (Standard): Sanfte Framer-Motion-Übergänge (`duration: 0.25`), dezente Fortschritts-Indikatoren, optionale subtile Audio-Cues.
3. `vivid` (Hohe Salienz): Volle Partikel-/Belohnungs-Feedbacks bei Aufgabenabschluss, animierte Basis-Elemente, klare visuelle Anker.
