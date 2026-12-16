// Fortschritts-Pips: dezente Punkte MIT Titel/aria-Text (keine Zahlen-Badges).
// Ein Baustein fuer Projekt- und Ladungsanzeige. // @req REQ-GJ-48, REQ-GJ-49

export function ProgressPips({
  placed,
  total,
  label,
}: {
  placed: number;
  total: number;
  label: string;
}) {
  return (
    <span
      className="inline-flex items-center gap-1"
      role="img"
      aria-label={`${label}: ${placed} von ${total}`}
      title={`${label}: ${placed} von ${total}`}
    >
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full transition-colors duration-200"
          style={{ backgroundColor: i < placed ? '#F59E0B' : 'rgba(148,163,184,0.35)' }}
        />
      ))}
    </span>
  );
}
