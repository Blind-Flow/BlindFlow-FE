import { resolvePickupScheduleDisplay } from "@/lib/office/formatPickupScheduleDisplay";
import type { OfficePickupQueueItem } from "@/types/officePickupSignature";

export function OfficePickupQueueScheduledCell({
  row,
}: {
  row: Pick<
    OfficePickupQueueItem,
    | "confirmedDate"
    | "confirmedTimeStart"
    | "confirmedTimeEnd"
    | "scheduledAt"
  >;
}) {
  const display = resolvePickupScheduleDisplay({
    confirmedDate: row.confirmedDate,
    confirmedTimeStart: row.confirmedTimeStart,
    confirmedTimeEnd: row.confirmedTimeEnd,
    scheduledAt: row.scheduledAt,
  });

  if (display.primary === "—" && !display.secondary) {
    return <span className="text-slate-500">—</span>;
  }

  return (
    <div className="min-w-[9rem]">
      {display.isConfirmed ? (
        <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
          Confirmed
        </span>
      ) : null}
      <span className="text-slate-700">{display.primary}</span>
      {display.secondary ? (
        <span className="mt-0.5 block text-xs text-slate-500" title={display.secondary}>
          {display.secondary}
        </span>
      ) : null}
    </div>
  );
}
