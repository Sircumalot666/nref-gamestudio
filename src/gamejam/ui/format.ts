// Lokale Formatierung (Isolation: keine App-Utils).

const NF = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

export function fmtNum(n: number): string {
  const rounded = n >= 100 ? Math.round(n) : Math.round(n * 10) / 10;
  return NF.format(rounded);
}
