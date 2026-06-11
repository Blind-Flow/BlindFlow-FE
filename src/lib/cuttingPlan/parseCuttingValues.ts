/** Parses width/height mm — positive integers; strips commas and whitespace from strings. */
export function parsePositiveMm(raw: unknown): number | null {
  if (typeof raw === "number") {
    if (Number.isInteger(raw) && raw > 0) return raw;
    return null;
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const stripped = trimmed.replace(/,/g, "").replace(/\s+/g, "");
    if (!stripped) return null;
    const n = Number(stripped);
    if (Number.isInteger(n) && n > 0) return n;
  }
  return null;
}

/** Parses fabric name or colour — non-empty string only. */
export function parseFabricText(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** @deprecated Use parseFabricText */
export const parseFabricName = parseFabricText;
