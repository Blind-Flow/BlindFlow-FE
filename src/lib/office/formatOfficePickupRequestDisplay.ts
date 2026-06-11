/** Shared display helpers for office pickup schedule request rows. */

export function formatOfficePickupProposedTimeRange(
  start: string | null,
  end: string | null
): string {
  const fmt = (s: string | null) => {
    if (s == null || s === "") return null;
    const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(s.trim());
    if (m) return `${m[1].padStart(2, "0")}:${m[2]}`;
    return s;
  };
  const a = fmt(start);
  const b = fmt(end);
  if (a && b) return `${a}–${b}`;
  if (a) return a;
  if (b) return b;
  return "—";
}

export function formatOfficePickupRequestIsoDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function trimOfficePickupRequestNote(
  note: string | null,
  max = 120
): string {
  if (note == null || note === "") return "—";
  const t = note.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max)}…`;
}
