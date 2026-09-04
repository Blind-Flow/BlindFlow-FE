// =============================================================================
// Kiosk item work list — discover fields, sort, group (pure helpers for modal UI)
// =============================================================================

import type { ItemDetailDto } from "@/types/job";
import type { KioskFieldSchemaItem } from "@/types/kioskSteps";
import {
  formatFieldHeaderLabelUppercase,
  isItemDataKeyCoveredBySchemaFieldKeys,
  itemDataValueForFieldKey,
} from "@/lib/cuttingPlan/itemDataFieldAccess";

export type ItemWorkListSortBy =
  | "plan_order"
  | "width_desc"
  | "height_desc"
  | "width_desc_then_height_desc";

export const ITEM_WORK_LIST_GROUP_BY_NONE = "none" as const;

export type ItemWorkListRow = {
  itemId: number;
  /** Index in section.items[] — plan order from API */
  planIndex: number;
  isDone: boolean;
  sortWidth: number | null;
  sortHeight: number | null;
  /** Display string per discovered field key (grouping) */
  groupValues: Record<string, string>;
  /** Raw cell values per discovered field key */
  cellValues: Record<string, unknown>;
};

export type ItemWorkListGroup = {
  /** Stable React key */
  groupKey: string;
  /** Header display value */
  groupLabel: string;
  fieldKey: string | null;
  rows: ItemWorkListRow[];
};

export type ItemWorkListSectionInput = {
  fieldsSchema?: KioskFieldSchemaItem[] | null;
  items: ItemDetailDto[];
};

export type BuildItemWorkListRowsInput = {
  section: ItemWorkListSectionInput;
  completedItemIds: ReadonlySet<number> | readonly number[];
  /** Defaults to discoverItemFieldKeys(section) */
  fieldKeys?: string[];
  schemaByKey?: ReadonlyMap<string, KioskFieldSchemaItem>;
  /** Blank the BAR CUT cell when it equals WIDTH (RB Fab 1 / RB Cut 1 only — see isBarCutWidthMatchWorkstation). */
  blankBarCutWhenEqualsWidth?: boolean;
};

/** Workstations where a BAR CUT value equal to WIDTH should be hidden instead of shown as a duplicate number. */
const BAR_CUT_WIDTH_MATCH_WORKSTATION_NAMES = new Set(["RB Fab 1", "RB Cut 1"]);

export function isBarCutWidthMatchWorkstation(
  workstationName: string | null | undefined
): boolean {
  if (!workstationName) return false;
  return BAR_CUT_WIDTH_MATCH_WORKSTATION_NAMES.has(workstationName.trim());
}

function normalizeFieldLabelForMatch(label: string): string {
  return label
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Exact "BAR CUT" label family only (e.g. "Bar Cut", "BAR_CUT") — "Tube Cut" does not match. */
function isBarCutFieldLabel(label: string): boolean {
  return normalizeFieldLabelForMatch(label) === "bar cut";
}

function resolveBarCutKey(
  fieldKeys: readonly string[],
  schemaByKey: ReadonlyMap<string, KioskFieldSchemaItem>
): string | null {
  for (const key of fieldKeys) {
    if (isBarCutFieldLabel(getFieldLabelForWorkList(key, schemaByKey))) return key;
  }
  return null;
}

export const ITEM_WORK_LIST_SORT_OPTIONS: ReadonlyArray<{
  value: ItemWorkListSortBy;
  label: string;
}> = [
  { value: "plan_order", label: "Default order" },
  { value: "width_desc", label: "Width ↓" },
  { value: "height_desc", label: "Height ↓" },
  { value: "width_desc_then_height_desc", label: "Width ↓, then Height ↓" },
] as const;

export function isItemWorkListGroupByNone(groupByFieldKey: string): boolean {
  return groupByFieldKey === ITEM_WORK_LIST_GROUP_BY_NONE;
}

export function normalizeItemDataForWorkList(raw: unknown): Record<string, unknown> {
  if (raw != null && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  return {};
}

export function getFieldSchemaKeysForWorkList(schema: KioskFieldSchemaItem): string[] {
  const keys = [schema.field_id, schema.name]
    .filter((value): value is string => typeof value === "string")
    .map((value) => value.trim())
    .filter((value) => value.length > 0);
  return Array.from(new Set(keys));
}

/** Same key ordering as kiosk step detail table (schema order, then extras). */
export function discoverItemFieldKeys(section: ItemWorkListSectionInput): string[] {
  const discoveredFieldKeys = Array.from(
    new Set(
      section.items.flatMap((item) => {
        const rawKeys = Object.keys(normalizeItemDataForWorkList(item.itemData));
        const displayKeys = Object.keys(
          normalizeItemDataForWorkList(item.itemDisplayData)
        );
        return [...rawKeys, ...displayKeys];
      })
    )
  );

  const fieldsSchema = section.fieldsSchema ?? [];
  const schemaOrderedKeys = fieldsSchema
    .flatMap((schema) =>
      getFieldSchemaKeysForWorkList(schema).map((key) => ({
        key,
        order: schema.options?.order ?? Number.MAX_SAFE_INTEGER,
      }))
    )
    .sort((a, b) => a.order - b.order)
    .map((entry) => entry.key);

  const extraKeys = discoveredFieldKeys.filter(
    (key) =>
      !schemaOrderedKeys.includes(key) &&
      !isItemDataKeyCoveredBySchemaFieldKeys(key, schemaOrderedKeys)
  );
  return [...schemaOrderedKeys, ...extraKeys];
}

export function getItemCellValueForWorkList(
  item: ItemDetailDto,
  key: string
): unknown {
  const display = normalizeItemDataForWorkList(item.itemDisplayData);
  const raw = normalizeItemDataForWorkList(item.itemData);

  const displayValue = itemDataValueForFieldKey(display, key);
  if (displayValue != null && displayValue !== "") return displayValue;

  return itemDataValueForFieldKey(raw, key);
}

export function formatItemWorkListCellValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") return value.trim() === "" ? "—" : value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  try {
    return JSON.stringify(value);
  } catch {
    return "—";
  }
}

/** Parse mm-like numbers from raw item field values. */
export function parseDimension(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "boolean") return null;

  const text = String(value).trim();
  if (text === "") return null;

  const direct = Number.parseFloat(text.replace(/,/g, ""));
  if (Number.isFinite(direct)) return direct;

  const match = text.match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const parsed = Number.parseFloat(match[0]);
  return Number.isFinite(parsed) ? parsed : null;
}

function isWidthFieldKey(key: string): boolean {
  const k = key.toLowerCase();
  if (k.includes("height")) return false;
  if (/^width(_mm)?$/.test(k)) return true;
  return k.includes("width");
}

function isHeightFieldKey(key: string): boolean {
  const k = key.toLowerCase();
  if (/^height(_mm)?$/.test(k)) return true;
  if (k.includes("height")) return true;
  return k.includes("drop");
}

/** First matching keys in schema/discovery order. */
export function resolveWidthHeightKeys(fieldKeys: readonly string[]): {
  widthKey: string | null;
  heightKey: string | null;
} {
  let widthKey: string | null = null;
  let heightKey: string | null = null;

  for (const key of fieldKeys) {
    if (!widthKey && isWidthFieldKey(key)) widthKey = key;
    if (!heightKey && isHeightFieldKey(key)) heightKey = key;
  }

  return { widthKey, heightKey };
}

function toCompletedSet(
  completedItemIds: ReadonlySet<number> | readonly number[]
): ReadonlySet<number> {
  return completedItemIds instanceof Set
    ? completedItemIds
    : new Set(completedItemIds);
}

export function buildItemWorkListRows(
  input: BuildItemWorkListRowsInput
): ItemWorkListRow[] {
  const { section } = input;
  const completed = toCompletedSet(input.completedItemIds);
  const fieldKeys = input.fieldKeys ?? discoverItemFieldKeys(section);
  const { widthKey, heightKey } = resolveWidthHeightKeys(fieldKeys);
  const barCutKey =
    input.blankBarCutWhenEqualsWidth && widthKey && input.schemaByKey
      ? resolveBarCutKey(fieldKeys, input.schemaByKey)
      : null;

  return section.items.map((item, planIndex) => {
    const groupValues: Record<string, string> = {};
    const cellValues: Record<string, unknown> = {};

    for (const key of fieldKeys) {
      const raw = getItemCellValueForWorkList(item, key);
      cellValues[key] = raw;
      groupValues[key] = formatItemWorkListCellValue(raw);
    }

    if (barCutKey && widthKey) {
      const widthValue = parseDimension(cellValues[widthKey]);
      const barCutValue = parseDimension(cellValues[barCutKey]);
      if (widthValue != null && barCutValue != null && widthValue === barCutValue) {
        cellValues[barCutKey] = null;
        groupValues[barCutKey] = formatItemWorkListCellValue(null);
      }
    }

    return {
      itemId: item.itemId,
      planIndex,
      isDone: completed.has(item.itemId),
      sortWidth: widthKey
        ? parseDimension(getItemCellValueForWorkList(item, widthKey))
        : null,
      sortHeight: heightKey
        ? parseDimension(getItemCellValueForWorkList(item, heightKey))
        : null,
      groupValues,
      cellValues,
    };
  });
}

function comparePlanIndex(a: ItemWorkListRow, b: ItemWorkListRow): number {
  return a.planIndex - b.planIndex;
}

function compareNullableDesc(a: number | null, b: number | null): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  return b - a;
}

export function sortItemWorkListRows(
  rows: readonly ItemWorkListRow[],
  sortBy: ItemWorkListSortBy
): ItemWorkListRow[] {
  const sorted = [...rows];
  sorted.sort((a, b) => {
    switch (sortBy) {
      case "plan_order":
        return comparePlanIndex(a, b);
      case "width_desc": {
        const byWidth = compareNullableDesc(a.sortWidth, b.sortWidth);
        return byWidth !== 0 ? byWidth : comparePlanIndex(a, b);
      }
      case "height_desc": {
        const byHeight = compareNullableDesc(a.sortHeight, b.sortHeight);
        return byHeight !== 0 ? byHeight : comparePlanIndex(a, b);
      }
      case "width_desc_then_height_desc": {
        const byWidth = compareNullableDesc(a.sortWidth, b.sortWidth);
        if (byWidth !== 0) return byWidth;
        const byHeight = compareNullableDesc(a.sortHeight, b.sortHeight);
        return byHeight !== 0 ? byHeight : comparePlanIndex(a, b);
      }
      default:
        return comparePlanIndex(a, b);
    }
  });
  return sorted;
}

export function groupItemWorkListRows(
  rows: readonly ItemWorkListRow[],
  groupByFieldKey: string,
  sortBy: ItemWorkListSortBy
): ItemWorkListGroup[] {
  if (isItemWorkListGroupByNone(groupByFieldKey)) {
    return [
      {
        groupKey: ITEM_WORK_LIST_GROUP_BY_NONE,
        groupLabel: "",
        fieldKey: null,
        rows: sortItemWorkListRows(rows, sortBy),
      },
    ];
  }

  const buckets = new Map<string, ItemWorkListRow[]>();
  for (const row of rows) {
    const label = row.groupValues[groupByFieldKey] ?? "—";
    const bucket = buckets.get(label);
    if (bucket) {
      bucket.push(row);
    } else {
      buckets.set(label, [row]);
    }
  }

  const groups: ItemWorkListGroup[] = [];
  for (const [groupLabel, bucketRows] of buckets) {
    groups.push({
      groupKey: `${groupByFieldKey}\0${groupLabel}`,
      groupLabel,
      fieldKey: groupByFieldKey,
      rows: sortItemWorkListRows(bucketRows, sortBy),
    });
  }

  groups.sort((a, b) => {
    const minA = Math.min(...a.rows.map((row) => row.planIndex));
    const minB = Math.min(...b.rows.map((row) => row.planIndex));
    return minA - minB;
  });

  return groups;
}

export function layoutItemWorkList(
  section: ItemWorkListSectionInput,
  options: {
    completedItemIds: ReadonlySet<number> | readonly number[];
    sortBy: ItemWorkListSortBy;
    groupByFieldKey: string;
    fieldKeys?: string[];
  }
): ItemWorkListGroup[] {
  const rows = buildItemWorkListRows({
    section,
    completedItemIds: options.completedItemIds,
    fieldKeys: options.fieldKeys,
  });
  return groupItemWorkListRows(rows, options.groupByFieldKey, options.sortBy);
}

export function getFieldLabelForWorkList(
  fieldKey: string,
  schemaByKey: ReadonlyMap<string, KioskFieldSchemaItem>
): string {
  const schema = schemaByKey.get(fieldKey);
  return formatFieldHeaderLabelUppercase(schema?.label, fieldKey);
}

export function buildFieldSchemaByKey(
  fieldsSchema: readonly KioskFieldSchemaItem[] | null | undefined
): Map<string, KioskFieldSchemaItem> {
  const map = new Map<string, KioskFieldSchemaItem>();
  (fieldsSchema ?? []).forEach((schema) => {
    getFieldSchemaKeysForWorkList(schema).forEach((key) => map.set(key, schema));
  });
  return map;
}
