import { formatPickupQueueStatusDisplay } from "@/lib/office/formatPickupQueueDisplay";
import type { OfficePickupQueueItem } from "@/types/officePickupSignature";

export function OfficePickupQueueStatusCell({
  row,
}: {
  row: Pick<OfficePickupQueueItem, "pickupExecutionStatus" | "pickupType">;
}) {
  const display = formatPickupQueueStatusDisplay({
    pickupExecutionStatus: row.pickupExecutionStatus,
    pickupType: row.pickupType,
  });

  if (display.primary === "—" && !display.stepHint) {
    return <span className="text-slate-500">—</span>;
  }

  return (
    <div className="min-w-[8.5rem]">
      <span className="text-slate-700">{display.primary}</span>
      {display.stepHint ? (
        <span className="mt-0.5 block text-xs text-slate-500">{display.stepHint}</span>
      ) : null}
    </div>
  );
}
