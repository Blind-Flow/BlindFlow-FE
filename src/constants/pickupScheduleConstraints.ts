/** Pickup schedule request — selectable window (local time). */
export const PICKUP_SCHEDULE_WORK_START = "09:00";
export const PICKUP_SCHEDULE_WORK_END = "17:00";

/** Lunch break — exclusive (12:00–12:30 not selectable). */
export const PICKUP_SCHEDULE_LUNCH_START = "12:00";
export const PICKUP_SCHEDULE_LUNCH_END = "12:30";

export const PICKUP_SCHEDULE_TIME_STEP_MINUTES = 15;

export const PICKUP_SCHEDULE_DATE_HINT =
  "Weekdays only (Mon–Fri). Saturdays and Sundays are not available.";

export const PICKUP_SCHEDULE_TIME_HINT =
  "Every 15 minutes, 9:00 AM–5:00 PM. Lunch break 12:00–12:30 PM is excluded.";
