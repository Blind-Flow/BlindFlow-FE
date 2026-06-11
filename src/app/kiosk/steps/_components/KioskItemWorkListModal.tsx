"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Circle, X } from "lucide-react";

import { kioskItemTableSticky } from "@/app/kiosk/steps/_constants/kioskItemTableSticky";
import {
  ITEM_WORK_LIST_GROUP_BY_NONE,
  ITEM_WORK_LIST_SORT_OPTIONS,
  buildFieldSchemaByKey,
  buildItemWorkListRows,
  discoverItemFieldKeys,
  formatItemWorkListCellValue,
  getFieldLabelForWorkList,
  groupItemWorkListRows,
  isItemWorkListGroupByNone,
  type ItemWorkListGroup,
  type ItemWorkListRow,
  type ItemWorkListSectionInput,
  type ItemWorkListSortBy,
} from "@/lib/kiosk/itemWorkList";
import type { KioskFieldSchemaItem } from "@/types/kioskSteps";

import { ITEM_WORK_LIST_PREFS_STORAGE_KEY } from "@/lib/kiosk/kioskStepLocalStorage";
type ItemWorkListPrefsEntry = {
  sortBy: ItemWorkListSortBy;
  groupByFieldKey: string;
};

function isItemWorkListSortBy(value: unknown): value is ItemWorkListSortBy {
  return (
    value === "plan_order" ||
    value === "width_desc" ||
    value === "height_desc" ||
    value === "width_desc_then_height_desc"
  );
}

function readItemWorkListPrefsMap(): Record<string, ItemWorkListPrefsEntry> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(ITEM_WORK_LIST_PREFS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, ItemWorkListPrefsEntry> = {};
    Object.entries(parsed as Record<string, unknown>).forEach(([stepKey, value]) => {
      if (!value || typeof value !== "object" || Array.isArray(value)) return;
      const record = value as Record<string, unknown>;
      const sortBy = record.sortBy;
      const groupByFieldKey = record.groupByFieldKey;
      if (!isItemWorkListSortBy(sortBy)) return;
      if (typeof groupByFieldKey !== "string" || groupByFieldKey.trim() === "") return;
      out[stepKey] = { sortBy, groupByFieldKey };
    });
    return out;
  } catch {
    return {};
  }
}

function WorkListDoneToggleButton({
  isDone,
  onToggle,
}: {
  isDone: boolean;
  onToggle: () => void;
}) {
  const label = isDone ? "Mark pending" : "Mark done";

  return (
    <button
      type="button"
      onClick={onToggle}
      className={`inline-flex min-h-9 min-w-9 items-center justify-center rounded-md border px-2 ${
        isDone
          ? "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
          : "border-slate-300 bg-white text-slate-500 hover:bg-slate-100 hover:text-slate-700"
      }`}
      aria-label={label}
      title={label}
    >
      {isDone ? (
        <CheckCircle2 className="h-5 w-5" aria-hidden />
      ) : (
        <Circle className="h-5 w-5" aria-hidden />
      )}
    </button>
  );
}

function WorkListTable({
  rows,
  visibleFieldKeys,
  schemaByKey,
  onToggleItemDone,
}: {
  rows: ItemWorkListRow[];
  visibleFieldKeys: string[];
  schemaByKey: Map<string, KioskFieldSchemaItem>;
  onToggleItemDone: (itemId: number) => void;
}) {
  if (rows.length === 0) {
    return <p className="text-sm text-slate-500">No items.</p>;
  }

  return (
    <table className="w-full min-w-[560px] border-collapse text-left text-sm">
      <thead className="bg-slate-50">
        <tr>
          <th
            className={`border border-slate-200 px-3 py-2 font-semibold text-slate-700 ${kioskItemTableSticky.rowIndexHeader}`}
          >
            #
          </th>
          <th
            className={`border border-slate-200 px-3 py-2 font-semibold text-slate-700 ${kioskItemTableSticky.headerCell}`}
          >
            Status
          </th>
          {visibleFieldKeys.map((key) => (
            <th
              key={key}
              className={`border border-slate-200 px-3 py-2 font-semibold text-slate-700 ${kioskItemTableSticky.headerCell}`}
            >
              {getFieldLabelForWorkList(key, schemaByKey)}
            </th>
          ))}
          <th
            className={`border border-slate-200 px-2 py-2 font-semibold text-slate-700 ${kioskItemTableSticky.headerCell}`}
          >
            <span className="sr-only">Action</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={row.itemId}>
            <td
              className={`border border-slate-200 px-3 py-2 text-slate-700 ${kioskItemTableSticky.rowIndexCell}`}
            >
              {index + 1}
            </td>
            <td className="border border-slate-200 px-3 py-2">
              <span
                className={`inline-flex rounded px-2 py-0.5 text-xs font-semibold ${
                  row.isDone
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                {row.isDone ? "Done" : "Pending"}
              </span>
            </td>
            {visibleFieldKeys.map((key) => (
              <td
                key={key}
                className="border border-slate-200 px-3 py-2 text-slate-900"
              >
                {formatItemWorkListCellValue(row.cellValues[key])}
              </td>
            ))}
            <td className="border border-slate-200 px-2 py-2">
              <WorkListDoneToggleButton
                isDone={row.isDone}
                onToggle={() => onToggleItemDone(row.itemId)}
              />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function GroupedWorkListBody({
  groups,
  visibleFieldKeys,
  schemaByKey,
  groupByFieldKey,
  onToggleItemDone,
}: {
  groups: ItemWorkListGroup[];
  visibleFieldKeys: string[];
  schemaByKey: Map<string, KioskFieldSchemaItem>;
  groupByFieldKey: string;
  onToggleItemDone: (itemId: number) => void;
}) {
  if (isItemWorkListGroupByNone(groupByFieldKey)) {
    const rows = groups[0]?.rows ?? [];
    return (
      <WorkListTable
        rows={rows}
        visibleFieldKeys={visibleFieldKeys}
        schemaByKey={schemaByKey}
        onToggleItemDone={onToggleItemDone}
      />
    );
  }

  const groupFieldLabel = getFieldLabelForWorkList(groupByFieldKey, schemaByKey);

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section key={group.groupKey}>
          <h4 className="mb-2 text-sm font-semibold text-slate-800">
            {groupFieldLabel}: {group.groupLabel}
          </h4>
          <WorkListTable
            rows={group.rows}
            visibleFieldKeys={visibleFieldKeys}
            schemaByKey={schemaByKey}
            onToggleItemDone={onToggleItemDone}
          />
        </section>
      ))}
    </div>
  );
}

export function KioskItemWorkListModal({
  open,
  onClose,
  stepId,
  section,
  visibleFieldKeys,
  fieldsSchema,
  completedItemIds,
  progressDoneCount,
  progressTotalCount,
  onToggleItemDone,
}: {
  open: boolean;
  onClose: () => void;
  stepId: number;
  section: ItemWorkListSectionInput | null;
  visibleFieldKeys: string[];
  fieldsSchema: KioskFieldSchemaItem[] | null | undefined;
  completedItemIds: readonly number[];
  progressDoneCount: number;
  progressTotalCount: number;
  onToggleItemDone: (itemId: number) => void;
}) {
  const [sortBy, setSortBy] = useState<ItemWorkListSortBy>("plan_order");
  const [groupByFieldKey, setGroupByFieldKey] = useState<string>(
    ITEM_WORK_LIST_GROUP_BY_NONE
  );
  const [hasHydratedPrefs, setHasHydratedPrefs] = useState(false);

  const schemaByKey = useMemo(
    () => buildFieldSchemaByKey(fieldsSchema),
    [fieldsSchema]
  );

  const allFieldKeys = useMemo(() => {
    if (!section) return [];
    return discoverItemFieldKeys(section);
  }, [section]);

  const completedSet = useMemo(
    () => new Set(completedItemIds),
    [completedItemIds]
  );

  const groups = useMemo(() => {
    if (!section || section.items.length === 0) return [];
    const rows = buildItemWorkListRows({
      section,
      completedItemIds: completedSet,
      fieldKeys: allFieldKeys,
    });
    return groupItemWorkListRows(rows, groupByFieldKey, sortBy);
  }, [allFieldKeys, completedSet, groupByFieldKey, section, sortBy]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !Number.isFinite(stepId)) return;
    const map = readItemWorkListPrefsMap();
    const entry = map[String(stepId)];
    if (entry) {
      setSortBy(entry.sortBy);
      setGroupByFieldKey(entry.groupByFieldKey);
    } else {
      setSortBy("plan_order");
      setGroupByFieldKey(ITEM_WORK_LIST_GROUP_BY_NONE);
    }
    setHasHydratedPrefs(true);
  }, [open, stepId]);

  useEffect(() => {
    if (!open) {
      setHasHydratedPrefs(false);
    }
  }, [open]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!open || !hasHydratedPrefs || !Number.isFinite(stepId)) return;
    try {
      const map = readItemWorkListPrefsMap();
      map[String(stepId)] = { sortBy, groupByFieldKey };
      window.localStorage.setItem(
        ITEM_WORK_LIST_PREFS_STORAGE_KEY,
        JSON.stringify(map)
      );
    } catch {
      // Ignore storage failures.
    }
  }, [groupByFieldKey, hasHydratedPrefs, open, sortBy, stepId]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[160] flex flex-col bg-white"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kiosk-item-work-list-title"
    >
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 md:px-6 md:py-4">
        <div>
          <h2
            id="kiosk-item-work-list-title"
            className="text-lg font-semibold text-slate-900 md:text-xl"
          >
            Work list
          </h2>
          <p className="text-sm text-slate-600">
            {progressDoneCount}/{progressTotalCount} completed
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          aria-label="Close work list"
        >
          <X className="h-6 w-6" />
        </button>
      </header>

      <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-3 md:px-6">
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <span className="font-medium">Sort by</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as ItemWorkListSortBy)}
            className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900"
          >
            {ITEM_WORK_LIST_SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <span className="font-medium">Group by</span>
          <select
            value={groupByFieldKey}
            onChange={(e) => setGroupByFieldKey(e.target.value)}
            className="max-w-[14rem] rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900"
          >
            <option value={ITEM_WORK_LIST_GROUP_BY_NONE}>None</option>
            {allFieldKeys.map((key) => (
              <option key={key} value={key}>
                {getFieldLabelForWorkList(key, schemaByKey)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-4 md:p-6">
        {!section || section.items.length === 0 ? (
          <p className="text-sm text-slate-500">No items.</p>
        ) : (
          <GroupedWorkListBody
            groups={groups}
            visibleFieldKeys={visibleFieldKeys}
            schemaByKey={schemaByKey}
            groupByFieldKey={groupByFieldKey}
            onToggleItemDone={onToggleItemDone}
          />
        )}
      </div>
    </div>
  );
}
