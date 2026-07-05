"use client";

import { useMemo } from "react";
import { Loader2 } from "lucide-react";
import type { ItemDetailDto } from "@/types/job";
import type { KioskFieldSchemaItem } from "@/types/kioskSteps";
import {
  formatIssueItemLabel,
  getItemDisplayIndex,
} from "@/lib/issues/issueItemLabel";
import {
  buildFieldSchemaByKey,
  discoverItemFieldKeys,
  formatItemWorkListCellValue,
  getFieldLabelForWorkList,
  getItemCellValueForWorkList,
} from "@/lib/kiosk/itemWorkList";

export function IssueItemPicker({
  items,
  fieldsSchema,
  selectedItemId,
  onSelectItemId,
  loading = false,
  density = "office",
}: {
  items: ItemDetailDto[];
  fieldsSchema?: KioskFieldSchemaItem[] | null;
  selectedItemId: number | null;
  onSelectItemId: (itemId: number | null) => void;
  loading?: boolean;
  density?: "office" | "kiosk";
}) {
  const fieldKeys = useMemo(
    () => discoverItemFieldKeys({ items, fieldsSchema }),
    [items, fieldsSchema]
  );
  const schemaByKey = useMemo(
    () => buildFieldSchemaByKey(fieldsSchema),
    [fieldsSchema]
  );

  const textSm = density === "kiosk" ? "text-sm md:text-base" : "text-sm";
  const textXs = density === "kiosk" ? "text-xs md:text-sm" : "text-xs";
  const cellPad = density === "kiosk" ? "px-3 py-2.5" : "px-2.5 py-2";

  if (loading) {
    return (
      <div className={`flex items-center gap-2 text-slate-500 ${textSm}`}>
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        Loading items…
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className={`font-medium text-slate-700 ${textSm}`}>Related item</p>
          <p className={`mt-0.5 text-slate-500 ${textXs}`}>
            Optional. Select a row to scope this issue to that item. Click again
            to clear.
          </p>
        </div>
        {selectedItemId != null ? (
          <button
            type="button"
            onClick={() => onSelectItemId(null)}
            className={`rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 ${textXs}`}
          >
            Clear item
          </button>
        ) : null}
      </div>

      {items.length === 0 ? (
        <p className={`rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-slate-500 ${textSm}`}>
          No items for this step.
        </p>
      ) : (
        <div className="max-h-[min(40vh,360px)] overflow-auto rounded-lg border border-slate-200">
          <table className={`w-full min-w-[320px] border-collapse text-left ${textSm}`}>
            <thead className="sticky top-0 bg-slate-50">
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
                    <span className="truncate">
                      {getFieldLabelForWorkList(key, schemaByKey)}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => {
                const selected = selectedItemId === item.itemId;
                return (
                  <tr
                    key={item.itemId}
                    role="button"
                    tabIndex={0}
                    aria-pressed={selected}
                    onClick={() =>
                      onSelectItemId(selected ? null : item.itemId)
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectItemId(selected ? null : item.itemId);
                      }
                    }}
                    className={`cursor-pointer border-b border-slate-100 last:border-b-0 ${
                      selected
                        ? "bg-blue-50 ring-1 ring-inset ring-[#0070ba]"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <td
                      className={`border-r border-slate-200 font-medium tabular-nums text-slate-700 ${cellPad}`}
                    >
                      {index + 1}
                    </td>
                    {fieldKeys.map((key) => (
                      <td
                        key={key}
                        className={`border-r border-slate-200 text-slate-900 last:border-r-0 ${cellPad}`}
                      >
                        {formatItemWorkListCellValue(
                          getItemCellValueForWorkList(item, key)
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {selectedItemId != null ? (
        <p className={`font-medium text-[#0070ba] ${textXs}`}>
          Selected{" "}
          {formatIssueItemLabel(getItemDisplayIndex(items, selectedItemId)) ??
            "item"}
        </p>
      ) : null}
    </div>
  );
}
