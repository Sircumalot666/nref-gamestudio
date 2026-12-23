---
description: Fuehrt jederzeit das unabhaengige qa-gate ueber den gesamten Projektstand aus (inkl. Thesis 15/15 und :4173 SHA-Beweis)
agent: qa-gate
subagent: true
---
Fuehre die vollstaendige 5-Punkte-Pflicht-Pruefbatterie fuer `nref-gamestudio` auf dem aktuellen Disk-Stand aus (`tsc`, Vitest GESAMT, Glyphen- und Guard-Audit inkl. `.env.local`-SHA, Thesis-15/15-Gate ueber `dist-thesis` mit Hash-Divergenz, aktuelle E2E-Specs + Konsolenfehler 0/0 sowie SHA-256-Byte-Abgleich auf `http://localhost:4173/`). Liefere ein kompromissloses `GO` oder `NO-GO`.
