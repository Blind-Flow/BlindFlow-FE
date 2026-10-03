import {
  PICKUP_SCHEDULE_LUNCH_END,
  PICKUP_SCHEDULE_LUNCH_START,
  PICKUP_SCHEDULE_TIME_STEP_MINUTES,
  PICKUP_SCHEDULE_WORK_END,
  PICKUP_SCHEDULE_WORK_START,
} from "@/constants/pickupScheduleConstraints";

function parseTimeToMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim().slice(0, 5));
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isFinite(h) || !Number.isFinite(min)) return null;
  return h * 60 + min;
}

function minutesToHhmm(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Allowed pickup time slots (15-min steps, lunch excluded). */
export function listPickupScheduleTimeSlots(): string[] {
  const start = parseTimeToMinutes(PICKUP_SCHEDULE_WORK_START);
  const end = parseTimeToMinutes(PICKUP_SCHEDULE_WORK_END);
  const lunchStart = parseTimeToMinutes(PICKUP_SCHEDULE_LUNCH_START);
  const lunchEnd = parseTimeToMinutes(PICKUP_SCHEDULE_LUNCH_END);
  if (start == null || end == null || lunchStart == null || lunchEnd == null) {
    return [];
  }

  const slots: string[] = [];
  for (let t = start; t <= end; t += PICKUP_SCHEDULE_TIME_STEP_MINUTES) {
    if (t >= lunchStart && t < lunchEnd) continue;
    slots.push(minutesToHhmm(t));
  }
  return slots;
}

/** Today as `<input type="date">` value (local calendar date — not UTC). */
export function todayPickupScheduleDateInput(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function isPickupScheduleWeekend(dateIso: string): boolean {
  const parts = dateIso.trim().slice(0, 10).split("-");
  if (parts.length !== 3) return false;
  const y = Number(parts[0]);
  const mo = Number(parts[1]);
  const d = Number(parts[2]);
  if (!Number.isFinite(y) || !Number.isFinite(mo) || !Number.isFinite(d)) {
    return false;
  }
  const day = new Date(y, mo - 1, d).getDay();
  return day === 0 || day === 6;
}

export function isValidPickupScheduleTime(hhmm: string): boolean {
  const v = hhmm.trim().slice(0, 5);
  if (!v) return true;
  return listPickupScheduleTimeSlots().includes(v);
}

/** Snap legacy or off-grid values to the nearest allowed slot. */
export function normalizePickupScheduleTimeInput(hhmm: string): string {
  const v = hhmm.trim().slice(0, 5);
  if (!v) return "";
  const slots = listPickupScheduleTimeSlots();
  if (slots.includes(v)) return v;

  const minutes = parseTimeToMinutes(v);
  if (minutes == null) return "";

  let best = slots[0] ?? "";
  let bestDiff = Infinity;
  for (const slot of slots) {
    const slotMinutes = parseTimeToMinutes(slot);
    if (slotMinutes == null) continue;
    const diff = Math.abs(slotMinutes - minutes);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = slot;
    }
  }
  return best;
}

export function validatePickupScheduleDate(
  dateIso: string | null | undefined,
  options?: { required?: boolean }
): string | null {
  const date = (dateIso ?? "").trim();
  if (!date) {
    return options?.required ? "Choose a proposed date." : null;
  }
  if (isPickupScheduleWeekend(date)) {
    return "Choose a weekday (Mon–Fri). Saturdays and Sundays are not available.";
  }
  return null;
}

export function validatePickupScheduleTime(
  hhmm: string | null | undefined
): string | null {
  const time = (hhmm ?? "").trim();
  if (!time) return null;
  if (!isValidPickupScheduleTime(time)) {
    return "Choose a time between 9:00 AM and 5:00 PM in 15-minute steps (lunch 12:00–12:30 PM excluded).";
  }
  return null;
}

export function validatePickupScheduleTimeRange(
  start: string | null | undefined,
  end: string | null | undefined
): string | null {
  const a = (start ?? "").trim();
  const b = (end ?? "").trim();
  if (!a || !b) return null;

  const startMin = parseTimeToMinutes(a);
  const endMin = parseTimeToMinutes(b);
  if (startMin == null || endMin == null) return null;
  if (endMin <= startMin) {
    return "End time must be after start time.";
  }
  return null;
}

export function validatePickupScheduleFields(fields: {
  date?: string;
  timeStart?: string;
  timeEnd?: string;
  dateRequired?: boolean;
}): string | null {
  return (
    validatePickupScheduleDate(fields.date, {
      required: fields.dateRequired,
    }) ??
    validatePickupScheduleTime(fields.timeStart) ??
    validatePickupScheduleTime(fields.timeEnd) ??
    validatePickupScheduleTimeRange(fields.timeStart, fields.timeEnd)
  );
}
