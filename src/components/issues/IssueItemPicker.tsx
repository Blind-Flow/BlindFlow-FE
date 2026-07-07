"use client";

import { useMemo } from "react";
import { Loader2 } from "lucide-react";
import type { ItemDetailDto } from "@/types/job";
import type { KioskFieldSchemaItem } from "@/types/kioskSteps";
import { JobItemOpenIssueFlag } from "@/components/issues/JobItemOpenIssueFlag";
import { formatIssueItemLabelsFromItems } from "@/lib/issues/issueItemLabel";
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
  selectedItemIds,
  onSelectItemIds,
  loading = false,
  density = "office",
  readOnly = false,
}: {
  items: ItemDetailDto[];
  fieldsSchema?: KioskFieldSchemaItem[] | null;
  selectedItemIds: number[];
  onSelectItemIds?: (itemIds: number[]) => void;
  loading?: boolean;
  density?: "office" | "kiosk";
  /** When true, selection is frozen (edit form scope lock). */
  readOnly?: boolean;
}) {
  const fieldKeys = useMemo(
    () => discoverItemFieldKeys({ items, fieldsSchema }),
    [items, fieldsSchema]
  );
  const schemaByKey = useMemo(
    () => buildFieldSchemaByKey(fieldsSchema),
    [fieldsSchema]
  );

  const selectedSet = useMemo(
    () => new Set(selectedItemIds),
    [selectedItemIds]
  );

  const textSm = density === "kiosk" ? "text-sm md:text-base" : "text-sm";
  const textXs = density === "kiosk" ? "text-xs md:text-sm" : "text-xs";
  const cellPad = density === "kiosk" ? "px-3 py-2.5" : "px-2.5 py-2";

  const toggleItem = (itemId: number) => {
    if (readOnly || !onSelectItemIds) return;
    if (selectedSet.has(itemId)) {
      onSelectItemIds(selectedItemIds.filter((id) => id !== itemId));
    } else {
      onSelectItemIds([...selectedItemIds, itemId]);
    }
  };

  const clearAll = () => {
    if (readOnly || !onSelectItemIds) return;
    onSelectItemIds([]);
  };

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
          <p className={`font-medium text-slate-700 ${textSm}`}>
            Related items
          </p>
          {readOnly ? (
            <p className={`mt-0.5 text-slate-500 ${textXs}`}>
              Scope cannot be changed. Delete and recreate this issue to change
              linked items.
            </p>
          ) : (
            <p className={`mt-0.5 text-slate-500 ${textXs}`}>
              Optional. Select one or more rows to scope this issue to those
              items.
            </p>
          )}
        </div>
        {!readOnly && selectedItemIds.length > 0 ? (
          <button
            type="button"
            onClick={clearAll}
            className={`rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 ${textXs}`}
          >
            Clear all
          </button>
        ) : null}
      </div>

      {items.length === 0 ? (
        <p
          className={`rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-slate-500 ${textSm}`}
        >
          No items for this step.
        </p>
      ) : (
        <div className="max-h-[min(40vh,360px)] overflow-auto rounded-lg border border-slate-200">
          <table
            className={`w-full min-w-[320px] border-collapse text-left ${textSm}`}
          >
            <thead className="sticky top-0 bg-slate-50">
              <tr>
                {!readOnly ? (
                  <th
                    className={`w-10 border-b border-r border-slate-200 font-semibold text-slate-700 ${cellPad}`}
                  >
                    <span className="sr-only">Select</span>
                  </th>
                ) : null}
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
                const selected = selectedSet.has(item.itemId);
                const rowClass = selected
                  ? "bg-blue-50 ring-1 ring-inset ring-[#0070ba]"
                  : readOnly
                    ? ""
                    : "hover:bg-slate-50";

                return (
                  <tr
                    key={item.itemId}
                    role={readOnly ? undefined : "button"}
                    tabIndex={readOnly ? undefined : 0}
                    aria-pressed={readOnly ? undefined : selected}
                    onClick={
                      readOnly ? undefined : () => toggleItem(item.itemId)
                    }
                    onKeyDown={
                      readOnly
                        ? undefined
                        : (e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              toggleItem(item.itemId);
                            }
                          }
                    }
                    className={`border-b border-slate-100 last:border-b-0 ${
                      readOnly ? "" : "cursor-pointer"
                    } ${rowClass}`}
                  >
                    {!readOnly ? (
                      <td
                        className={`border-r border-slate-200 text-center ${cellPad}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleItem(item.itemId)}
                          className="rounded border-slate-300"
                          aria-label={`Select item ${index + 1}`}
                        />
                      </td>
                    ) : null}
                    <td
                      className={`border-r border-slate-200 font-medium tabular-nums text-slate-700 ${cellPad}`}
                    >
                      <div className="flex items-center gap-1">
                        <span>{index + 1}</span>
                        {item.hasOpenIssue ? (
                          <JobItemOpenIssueFlag itemOrdinal={index + 1} />
                        ) : null}
                      </div>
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

      {selectedItemIds.length > 0 ? (
        <p className={`font-medium text-[#0070ba] ${textXs}`}>
          Selected{" "}
          {formatIssueItemLabelsFromItems(selectedItemIds, items) ??
            `${selectedItemIds.length} item(s)`}
        </p>
      ) : null}
    </div>
  );
}
