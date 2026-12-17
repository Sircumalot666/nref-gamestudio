// rewardText — EINE Format-Hilfe fuer Ertrags-Zeilen im Planer: "+N Bauteile
// · +N Energiezellen · +N XP" als Woerter, Zellen nur wenn echt vorhanden,
// alle Werte Ganzzahlen (Floor an der Anzeige-Grenze). // @req REQ-GJ-61, REQ-GJ-62

export function rewardText(parts: number, cells: number, xp: number): string {
  const segments = [`+${Math.floor(parts)} Bauteile`];
  if (Math.floor(cells) > 0) segments.push(`+${Math.floor(cells)} Energiezellen`);
  segments.push(`+${Math.floor(xp)} XP`);
  return segments.join(' · ');
}
