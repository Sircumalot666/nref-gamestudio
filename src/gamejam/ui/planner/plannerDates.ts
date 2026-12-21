// plannerDates — mikro Hilfsstelle der Planer-UI: ISO-Kalendertags-Arithmetik
// ohne Bibliothek (UTC-basiert, DST-sicher, ganzzahlig). // @req REQ-GJ-79

/** ISO-Tag (yyyy-mm-dd) um n Tage weiterschieben (UTC-Anker). // @req REQ-GJ-79 */
export function addDaysIso(iso: string, n: number): string {
  const year = Number(iso.slice(0, 4)); // @req REQ-GJ-79
  const month = Number(iso.slice(5, 7)); // @req REQ-GJ-79
  const day = Number(iso.slice(8, 10)); // @req REQ-GJ-79
  const shifted = Date.UTC(year, month - 1, day) + n * 86_400_000; // @req REQ-GJ-79
  return new Date(shifted).toISOString().slice(0, 10); // @req REQ-GJ-79
}
