// =============================================================================
// API ISO-LOCAL (no TZ suffix) — interpret as Sydney wall-clock for display.
// Parse from string parts to avoid browser-local Date skew.
// =============================================================================

const EN_AU_DATE: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
};

function parseLocalDate(value: string): { y: number; mo: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (!Number.isFinite(y) || !Number.isFinite(mo) || !Number.isFinite(d)) return null;
  return { y, mo, d };
}

function parseLocalDateTime(
  value: string
): { y: number; mo: number; d: number; h: number; mi: number } | null {
  const m =
    /^(\d{4})-(\d{2})-(\d{2})T(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(value.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const h = Number(m[4]);
  const mi = Number(m[5]);
  if (
    ![y, mo, d, h, mi].every((n) => Number.isFinite(n))
  ) {
    return null;
  }
  return { y, mo, d, h, mi };
}

function parseLocalTime(value: string): { h: number; mi: number } | null {
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(value.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  if (!Number.isFinite(h) || !Number.isFinite(mi)) return null;
  return { h, mi };
}

/** datetime-local (YYYY-MM-DDTHH:mm) → API ISO-LOCAL (Sydney wall-clock, no TZ suffix) */
export function datetimeLocalToIsoLocal(value: string): string | null {
  const raw = value.trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(raw);
  if (!m) return null;
  return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00`;
}

/** ISO-LOCAL → datetime-local (YYYY-MM-DDTHH:mm) */
export function isoLocalToDatetimeLocal(
  value: string | null | undefined
): string {
  const p = parseLocalDateTime(value ?? "");
  if (!p) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.y}-${pad(p.mo)}-${pad(p.d)}T${pad(p.h)}:${pad(p.mi)}`;
}

function hasExplicitTimezone(value: string): boolean {
  return /[Zz]$|[+-]\d{2}:\d{2}$/.test(value.trim());
}

/** YYYY-MM-DD or datetime prefix → en-AU short date */
export function formatIsoLocalDate(value: string | null | undefined): string {
  const raw = value?.trim();
  if (!raw) return "";
  const datePart = raw.length >= 10 ? raw.slice(0, 10) : raw;
  const p = parseLocalDate(datePart);
  if (!p) return "";
  return new Intl.DateTimeFormat("en-AU", EN_AU_DATE).format(
    new Date(Date.UTC(p.y, p.mo - 1, p.d))
  );
}

/** LocalTime JSON → HH:mm */
export function formatIsoLocalTimeShort(value: string | null | undefined): string {
  const p = parseLocalTime(value ?? "");
  if (!p) return "";
  return `${String(p.h).padStart(2, "0")}:${String(p.mi).padStart(2, "0")}`;
}

/** True when ISO-LOCAL has no meaningful time (date-only or midnight placeholder). */
export function isIsoLocalMidnight(value: string | null | undefined): boolean {
  const raw = value?.trim();
  if (!raw) return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return true;
  const p = parseLocalDateTime(raw);
  if (!p) return false;
  return p.h === 0 && p.mi === 0;
}

/** True when LocalTime is absent or midnight placeholder. */
export function isIsoLocalTimeUnset(value: string | null | undefined): boolean {
  const raw = value?.trim();
  if (!raw) return true;
  const p = parseLocalTime(raw);
  if (!p) return true;
  return p.h === 0 && p.mi === 0;
}

/** True when at least one bound carries a non-midnight time. */
export function hasMeaningfulIsoLocalTimeRange(
  start: string | null | undefined,
  end: string | null | undefined
): boolean {
  return !isIsoLocalTimeUnset(start) || !isIsoLocalTimeUnset(end);
}

/** Date + time when time is meaningful; otherwise date only. */
export function formatIsoLocalDateTimeOrDate(
  value: string | null | undefined
): string {
  const raw = value?.trim();
  if (!raw) return "";
  if (isIsoLocalMidnight(raw)) return formatIsoLocalDate(raw);
  return formatIsoLocalDateTime(raw);
}

/** LocalDateTime JSON → "9 Jun 2026, 14:30" (Sydney wall-clock; UTC/Z values converted for display) */
export function formatIsoLocalDateTime(value: string | null | undefined): string {
  const raw = value?.trim();
  if (!raw) return "";

  if (hasExplicitTimezone(raw)) {
    const d = new Date(raw);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleString("en-AU", {
        timeZone: "Australia/Sydney",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
    }
  }

  const dateLabel = formatIsoLocalDate(raw);
  const p = parseLocalDateTime(raw);
  if (!p) return dateLabel;
  const time = `${String(p.h).padStart(2, "0")}:${String(p.mi).padStart(2, "0")}`;
  return dateLabel ? `${dateLabel}, ${time}` : time;
}

export function formatIsoLocalTimeRange(
  start: string | null | undefined,
  end: string | null | undefined
): string {
  const s = formatIsoLocalTimeShort(start);
  const e = formatIsoLocalTimeShort(end);
  if (s && e) return `${s}–${e}`;
  if (s) return s;
  if (e) return e;
  return "";
}

/** Compare confirmed schedule vs scheduledAt for display secondary line */
export function pickupConfirmedDiffersFromScheduled(input: {
  confirmedDate?: string | null;
  confirmedTimeStart?: string | null;
  scheduledAt?: string | null;
}): boolean {
  const scheduledRaw = input.scheduledAt?.trim();
  if (!scheduledRaw) return false;
  const confirmedDate = input.confirmedDate?.trim() ?? "";
  if (!confirmedDate) return false;

  const sched = parseLocalDateTime(scheduledRaw);
  const schedKey = sched
    ? `${scheduledRaw.slice(0, 10)}T${String(sched.h).padStart(2, "0")}:${String(sched.mi).padStart(2, "0")}`
    : scheduledRaw;

  const start = formatIsoLocalTimeShort(input.confirmedTimeStart) || "00:00";
  const confKey = `${confirmedDate}T${start}`;
  return confKey !== schedKey;
}
