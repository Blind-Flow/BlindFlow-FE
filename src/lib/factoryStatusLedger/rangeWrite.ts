import { cellEditorKind, exactOption, resolveCellInput } from "./cellEdit";
import { isMultiCellRect } from "./cellRange";
import { isNoteLockedCell } from "./noteRows";
import type { RangeRect } from "./cellRange";
import { fieldKeyForColumn, rowFieldValue } from "./rowChanges";
import type {
  FactoryStatusColumn,
  FactoryStatusLedgerRow,
  FactoryStatusOptionList,
  FactoryStatusRowChanges,
  FactoryStatusRowFieldKey,
} from "@/types/factoryStatusLedger";

// =============================================================================
// 범위 쓰기 (#358 F7-2) — 범위 지우기·덮어쓰기 붙여넣기를 칸별 변경으로 계산(순수 함수)
// 화면에 보이는 행·컬럼 기준(필터로 빠진 행·숨긴 컬럼에는 안 씀). 저장은 일괄 PATCH 1번(View)
// =============================================================================

/** 값이 실제로 바뀌는 칸 하나. 값은 PATCH 형식(날짜 ISO, 비움 null) */
export interface CellWrite {
  rowId: number;
  column: FactoryStatusColumn;
  key: FactoryStatusRowFieldKey;
  before: string | null;
  after: string | null;
}

/** 붙일 수 없는 칸(날짜 형식·길이) — 하나라도 있으면 미리보기에서 Paste를 막는다 */
export interface CellWriteError {
  rowId: number;
  column: FactoryStatusColumn;
  text: string;
  message: string;
}

/** 범위 안 칸 하나의 처리 결과 — 미리보기 격자용(화면 순서). value = 바뀔 값(change) 또는 지금 값(same·skip) */
export type PlannedCell = {
  rowId: number;
  column: FactoryStatusColumn;
} & (
  | { kind: "change"; before: string | null; after: string | null }
  | { kind: "same" | "skip"; current: string | null }
  | { kind: "error"; text: string; message: string }
);

export interface RangeWritePlan {
  /** 범위 안 칸 전부(넘친 칸 제외), 화면 순서(행 → 컬럼) */
  cells: PlannedCell[];
  /** 화면 순서(행 → 컬럼) */
  writes: CellWrite[];
  /** 이미 같은 값 */
  unchanged: number;
  /** 상태 칸, 필수 칸(JOB#·DETAILS) 비우기, 메모 행의 JOB# 외 칸 — 자리는 차지하고 건너뜀 */
  skipped: number;
  errors: CellWriteError[];
  /** 표 아래·오른쪽으로 넘쳐 버린 행·컬럼 수(붙여넣기만) */
  rowsNotFit: number;
  columnsNotFit: number;
}

// BE FactoryStatusRow 컬럼 길이·동적 값 500자와 같게(날짜는 ISO라 해당 없음)
const MAX_LENGTH: Partial<Record<NonNullable<FactoryStatusColumn["systemField"]>, number>> = {
  ORDER_NO: 255,
  JOB_NO: 50,
  DETAILS: 1000,
  BAY_NO: 50,
};
const DYNAMIC_MAX_LENGTH = 500;

type ResolvedWrite = { kind: "value"; value: string | null } | { kind: "skip" } | { kind: "error"; message: string };

/**
 * 칸 하나에 쓸 글자 → 저장 값. 셀 편집·값 하나 붙이기와 같은 규칙:
 * 드롭다운은 목록에 없는 값도 그대로(추가 X, 대소문자만 다르면 목록 이름으로), 날짜는 입력 규칙대로.
 * 상태 칸·필수 칸 비우기는 건너뜀(F7-2 결정).
 */
function resolveWrite(
  column: FactoryStatusColumn,
  text: string,
  optionLists: readonly FactoryStatusOptionList[],
  today: Date
): ResolvedWrite {
  const kind = cellEditorKind(column);
  if (!kind) return { kind: "skip" };
  let value: string | null;
  if (kind === "select") {
    const label = text.trim();
    const list = optionLists.find((l) => l.listId === column.optionListId) ?? null;
    value = label ? (list ? exactOption(list, label)?.label : undefined) ?? label : null;
  } else {
    const result = resolveCellInput(column, text, today);
    if (result.ok === false) return text.trim() === "" ? { kind: "skip" } : { kind: "error", message: result.message };
    value = result.value;
  }
  const max = column.systemField ? MAX_LENGTH[column.systemField] : DYNAMIC_MAX_LENGTH;
  if (value !== null && max !== undefined && value.length > max) {
    return { kind: "error", message: `Too long (max ${max} characters).` };
  }
  return { kind: "value", value };
}

function emptyPlan(): RangeWritePlan {
  return { cells: [], writes: [], unchanged: 0, skipped: 0, errors: [], rowsNotFit: 0, columnsNotFit: 0 };
}

function addCell(
  plan: RangeWritePlan,
  row: FactoryStatusLedgerRow,
  column: FactoryStatusColumn,
  text: string,
  optionLists: readonly FactoryStatusOptionList[],
  today: Date
) {
  // 메모 행은 JOB# 칸만 쓸 수 있다(BE가 다른 키를 값이 같아도 400 → 범위 전체 실패)
  const resolved: ResolvedWrite = isNoteLockedCell(row, column)
    ? { kind: "skip" }
    : resolveWrite(column, text, optionLists, today);
  const key = fieldKeyForColumn(column);
  const current = rowFieldValue(row, key);
  const rowId = row.rowId;
  if (resolved.kind === "skip") {
    plan.skipped++;
    plan.cells.push({ rowId, column, kind: "skip", current });
    return;
  }
  if (resolved.kind === "error") {
    plan.errors.push({ rowId, column, text, message: resolved.message });
    plan.cells.push({ rowId, column, kind: "error", text, message: resolved.message });
    return;
  }
  if (current === resolved.value) {
    plan.unchanged++;
    plan.cells.push({ rowId, column, kind: "same", current });
  } else {
    plan.writes.push({ rowId, column, key, before: current, after: resolved.value });
    plan.cells.push({ rowId, column, kind: "change", before: current, after: resolved.value });
  }
}

/** 범위 Delete — 범위 안 칸을 전부 비움(상태·필수 칸은 건너뜀). rows·columns = 화면에 보이는 것 */
export function planRangeClear(
  rect: RangeRect,
  rows: readonly FactoryStatusLedgerRow[],
  columns: readonly FactoryStatusColumn[]
): RangeWritePlan {
  const plan = emptyPlan();
  for (let r = rect.top; r <= rect.bottom; r++) {
    for (let c = rect.left; c <= rect.right; c++) addCell(plan, rows[r], columns[c], "", [], new Date());
  }
  return plan;
}

/**
 * 덮어쓰기 붙여넣기. grid = 클립보드 행·칸(빈 행 포함 — parseClipboardTable keepBlankRows).
 * 값 하나 + 2칸 이상 범위 = 범위 전체를 그 값으로 채움(엑셀처럼).
 * 그 외 = 범위 왼쪽 위 칸부터 클립보드 크기만큼(범위 크기는 무시), 표 밖으로 넘친 행·컬럼은 버리고 개수만 센다.
 */
export function planRangePaste(
  grid: readonly (readonly string[])[],
  rect: RangeRect,
  rows: readonly FactoryStatusLedgerRow[],
  columns: readonly FactoryStatusColumn[],
  optionLists: readonly FactoryStatusOptionList[],
  today: Date = new Date()
): RangeWritePlan {
  const plan = emptyPlan();
  if (isFillPaste(grid, rect)) {
    for (let r = rect.top; r <= rect.bottom; r++) {
      for (let c = rect.left; c <= rect.right; c++) addCell(plan, rows[r], columns[c], grid[0][0], optionLists, today);
    }
    return plan;
  }
  const width = Math.max(0, ...grid.map((cells) => cells.length));
  plan.rowsNotFit = Math.max(0, rect.top + grid.length - rows.length);
  plan.columnsNotFit = Math.max(0, rect.left + width - columns.length);
  grid.forEach((cells, i) => {
    const row = rows[rect.top + i];
    if (!row) return;
    cells.forEach((text, j) => {
      const column = columns[rect.left + j];
      if (column) addCell(plan, row, column, text, optionLists, today);
    });
  });
  return plan;
}

/** 값 하나를 2칸 이상 범위에 = 채우기 */
export function isFillPaste(grid: readonly (readonly string[])[], rect: RangeRect): boolean {
  return grid.length === 1 && grid[0].length === 1 && isMultiCellRect(rect);
}

/** 바뀌는 칸을 행별 PATCH changes로(화면 순서 유지) */
export function changesByRow(writes: readonly CellWrite[]): Map<number, FactoryStatusRowChanges> {
  const byRow = new Map<number, FactoryStatusRowChanges>();
  for (const write of writes) {
    const changes = byRow.get(write.rowId) ?? {};
    changes[write.key] = write.after;
    byRow.set(write.rowId, changes);
  }
  return byRow;
}
