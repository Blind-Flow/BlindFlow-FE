import {
  formatIsoLocalDate,
  formatIsoLocalDateTime,
  formatIsoLocalTimeRange,
  pickupConfirmedDiffersFromScheduled,
} from "@/lib/datetime/formatIsoLocal";

export interface PickupScheduleDisplay {
  primary: string;
  secondary: string | null;
  isConfirmed: boolean;
}

export type PickupScheduleDisplayInput = {
  confirmedDate?: string | null;
  confirmedTimeStart?: string | null;
  confirmedTimeEnd?: string | null;
  scheduledAt?: string | null;
};

export function resolvePickupScheduleDisplay(
  input: PickupScheduleDisplayInput
): PickupScheduleDisplay {
  const hasConfirmed = Boolean(input.confirmedDate?.trim());

  if (hasConfirmed) {
    const dateLabel = formatIsoLocalDate(input.confirmedDate);
    const timeRange = formatIsoLocalTimeRange(
      input.confirmedTimeStart,
      input.confirmedTimeEnd
    );
    const primary =
      dateLabel && timeRange
        ? `${dateLabel}, ${timeRange}`
        : dateLabel || timeRange || "—";

    let secondary: string | null = null;
    if (pickupConfirmedDiffersFromScheduled(input)) {
      secondary = `Scheduled: ${formatIsoLocalDateTime(input.scheduledAt)}`;
    }

    return { primary, secondary, isConfirmed: true };
  }

  const scheduled = input.scheduledAt?.trim();
  if (scheduled) {
    return {
      primary: formatIsoLocalDateTime(scheduled),
      secondary: null,
      isConfirmed: false,
    };
  }

  return { primary: "—", secondary: null, isConfirmed: false };
}
