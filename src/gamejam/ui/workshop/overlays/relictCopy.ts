// Relikt-Kartenkopf: Name, Herkunftsort der Fundkiste, EIN Nutzungsgedanke.
// Reine Kopfwahrheit der Iteration-6-Relikte — null Darstellungslogik.
// // @req REQ-GJ-50

import type { ReliktId } from '../../../engine/simTypes.ts';

export interface ReliktKarte {
  name: string;
  origin: string;
  thought: string;
}

export const RELIKT_KARTEN: Record<ReliktId, ReliktKarte> = {
  kompass: {
    name: 'Kupfer-Kompass',
    origin: 'Geborgen aus der Kiste vom Stillen Trümmerfeld',
    thought: 'Zeigt auf der Werkbank leise Richtung Morgen.',
  },
  prisma: {
    name: 'Bernstein-Prismenglas',
    origin: 'Geborgen aus der Kiste vom Stillen Trümmerfeld',
    thought: 'Fängt Vormittagslicht und streut es sanft ins Zimmer.',
  },
  terrarium: {
    name: 'Kleines Pflanzenterrarium',
    origin: 'Geborgen aus der Kiste vom Alten Wettersatelliten',
    thought: 'Ein Mini-Garten, der nie durstig wird.',
  },
  sternkarte: {
    name: 'Alte Sternenkarte',
    origin: 'Geborgen aus der Kiste vom Alten Wettersatelliten',
    thought: 'Hält fest, welcher Stern wann aufgegangen ist.',
  },
  uhrwerk: {
    name: 'Messing-Uhrwerk',
    origin: 'Geborgen aus der Kiste vom Eis-Kometenschweif',
    thought: 'Tickt leise — ein Herzschlag für den Raum.',
  },
  plaid: {
    name: 'Wollplaid',
    origin: 'Geborgen aus der Kiste vom Eis-Kometenschweif',
    thought: 'Wärmt Schultern an kühlen Bastelabenden.',
  },
};

/** Ein-Zeiler je typisiertem Start-Ablehnungsgrund — freundlich, ohne Vorwurf. */
export const ABLEHNUNGS_SATZ: Record<string, string> = {
  platformLocked: 'Der Generator schläft noch — Strom kommt zuerst.',
  noActiveProject: 'Ohne aktives Projekt weiß die Drohne nicht, wohin mit dem Fund.',
  noCharge: 'Das Ladungslager ruht — eine erledigte Aufgabe lädt es wieder auf.',
  alreadyAway: 'Die Drohne ist schon unterwegs — Geduld zahlt sich aus.',
  cratePadBusy: 'Die Plattform ist belegt — öffne zuerst die wartende Fundkiste.',
  targetUnknown: 'Dieses Ziel kennt die Drohne nicht.',
  targetLocked: 'Für ferne Ziele braucht es den fertigen Funktisch.',
};
