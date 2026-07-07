"use client";

import type { IssueItemSnapshot } from "@/types/officeIssue";
import type { ItemDetailDto } from "@/types/job";
import {
  buildFieldSchemaByKey,
  discoverItemFieldKeys,
  formatItemWorkListCellValue,
  getFieldLabelForWorkList,
} from "@/lib/kiosk/itemWorkList";
import type { KioskFieldSchemaItem } from "@/types/kioskSteps";

function snapshotCellValue(
  snapshot: IssueItemSnapshot,
  key: string
): unknown {
  const display = snapshot.itemDisplayData;
  if (display && key in display) return display[key];
  return snapshot.itemData[key];
}

export function IssueItemsSnapshotTable({
  items,
  fieldsSchema,
  density = "office",
}: {
  items: IssueItemSnapshot[];
  fieldsSchema?: KioskFieldSchemaItem[] | null;
  density?: "office" | "kiosk";
}) {
  if (items.length === 0) return null;

  const sorted = [...items].sort((a, b) => a.itemOrdinal - b.itemOrdinal);
  const pseudoItems = sorted.map((s) => ({
    itemId: s.itemId,
    itemData: s.itemData,
    itemDisplayData: s.itemDisplayData,
  }));
  const fieldKeys = discoverItemFieldKeys({
    items: pseudoItems as ItemDetailDto[],
    fieldsSchema,
  });
  const schemaByKey = buildFieldSchemaByKey(fieldsSchema);

  const textSm = density === "kiosk" ? "text-sm md:text-base" : "text-sm";
  const cellPad = density === "kiosk" ? "px-3 py-2.5" : "px-2.5 py-2";

  return (
    <div className="space-y-2">
      <p className={`text-xs text-slate-500 ${density === "kiosk" ? "md:text-sm" : ""}`}>
        Snapshot at issue creation (unchanged if job spec is updated later).
      </p>
      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className={`w-full min-w-[320px] border-collapse text-left ${textSm}`}>
          <thead className="bg-slate-50">
            <tr>
              <th
                className={`border-b border-r border-slate-200 font-semibold text-slate-700 ${cellPad}`}
              >
                #
              </th>
              {fieldKeys.map((key) => (
                <th
                  key={key}
                  className={`border-b border-r border-slate-200 font-semibold text-slate-700 last:border-r-0 ${cellPad}`}
                >
                  {getFieldLabelForWorkList(key, schemaByKey)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((snapshot) => (
              <tr
                key={snapshot.itemId}
                className="border-b border-slate-100 last:border-b-0"
              >
                <td
                  className={`border-r border-slate-200 font-medium tabular-nums text-slate-700 ${cellPad}`}
                >
                  {snapshot.itemOrdinal}
                </td>
                {fieldKeys.map((key) => (
                  <td
                    key={key}
                    className={`border-r border-slate-200 text-slate-900 last:border-r-0 ${cellPad}`}
                  >
                    {formatItemWorkListCellValue(
                      snapshotCellValue(snapshot, key)
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
