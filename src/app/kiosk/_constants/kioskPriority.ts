/**
 * Kiosk list `priority` → short English label (matches job/office convention).
 * Unknown numeric values fall back to the raw number with neutral styling.
 */

export interface KioskPriorityDisplay {
  label: string;
  className: string;
}

export function getKioskPriorityDisplay(
  priority: number | null
): KioskPriorityDisplay {
  if (priority == null) {
    return { label: "—", className: "text-slate-500" };
  }
  switch (priority) {
    case 0:
      return {
        label: "Super Urgent",
        className: "font-bold text-red-700",
      };
    case 1:
      return {
        label: "Urgent",
        className: "font-semibold text-red-600",
      };
    case 2:
      return {
        label: "Normal",
        className: "font-medium text-slate-800",
      };
    case 3:
      return {
        label: "Low",
        className: "text-slate-600",
      };
    default:
      return {
        label: String(priority),
        className: "text-slate-500",
      };
  }
}
