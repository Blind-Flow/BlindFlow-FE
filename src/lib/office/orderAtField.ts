const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** API ISO / LocalDateTime / date-only → `<input type="date">` value (local calendar date). */
export function isoToOrderDateInput(iso: string | null | undefined): string {
  const raw = (iso ?? "").trim();
  if (!raw) return "";

  const dateOnly = raw.slice(0, 10);
  if (DATE_ONLY_RE.test(dateOnly) && raw.length <= 10) {
    return dateOnly;
  }

  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** `<input type="date">` → API LocalDateTime at start of local day (no timezone shift). */
export function orderDateInputToApiValue(date: string): string | null {
  const d = date.trim().slice(0, 10);
  if (!DATE_ONLY_RE.test(d)) return null;
  return `${d}T00:00:00`;
}

/** Compare two orderAt values by calendar date in local timezone. */
export function orderAtDatesEqual(
  a: string | null | undefined,
  b: string | null | undefined
): boolean {
  return isoToOrderDateInput(a) === isoToOrderDateInput(b);
}

/** Display order date without time (local calendar date). */
export function formatOrderDateDisplay(iso: string | null | undefined): string {
  const date = isoToOrderDateInput(iso);
  if (!date) return "—";
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString("en-AU", { dateStyle: "medium" });
}
