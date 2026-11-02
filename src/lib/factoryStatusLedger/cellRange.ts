import { cellEditText } from "./cellEdit";
import { LEDGER_STATUS_LABELS } from "./rowColor";
import type { CellPosition } from "./cellNavigation";
import type { FactoryStatusColumn, FactoryStatusLedgerRow } from "@/types/factoryStatusLedger";

// =============================================================================
// 장부 표 셀 범위 (#358 F7-1) — 엑셀식 범위 선택 계산·범위 복사(순수 함수)
// 범위는 행·컬럼 id로 기억하고(필터·저장 응답으로 순서가 바뀌어도 같은 셀), 그릴 때 화면 위치로 바꾼다
// =============================================================================

/** 셀 하나를 id로 */
export interface CellIds {
  rowId: number;
  columnId: number;
}

/** anchor = 시작 셀(굵은 테두리, 편집·이동 기준), focus = 범위 반대쪽 끝(Shift로 움직이는 쪽) */
export interface CellRangeIds {
  anchor: CellIds;
  focus: CellIds;
}

export interface CellRangePositions {
  anchor: CellPosition;
  focus: CellPosition;
}

/** 화면 위치 기준 사각형(양끝 포함) */
export interface RangeRect {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** 셀 하나 범위 */
export function singleCellRange(cell: CellIds): CellRangeIds {
  return { anchor: cell, focus: cell };
}

/**
 * id 범위 → 지금 화면 위치. 시작 셀이 화면에 없으면(필터로 빠짐·컬럼 숨김) null,
 * 반대쪽 끝만 없으면 시작 셀 하나로 줄인다(F7-1 결정 3).
 */
export function resolveRange(
  range: CellRangeIds | null,
  rowIds: readonly number[],
  columnIds: readonly number[]
): CellRangePositions | null {
  if (!range) return null;
  const anchor = positionOf(range.anchor, rowIds, columnIds);
  if (!anchor) return null;
  const focus = positionOf(range.focus, rowIds, columnIds) ?? anchor;
  return { anchor, focus };
}

function positionOf(cell: CellIds, rowIds: readonly number[], columnIds: readonly number[]): CellPosition | null {
  const row = rowIds.indexOf(cell.rowId);
  const col = columnIds.indexOf(cell.columnId);
  return row >= 0 && col >= 0 ? { row, col } : null;
}

export function rangeRect(range: CellRangePositions): RangeRect {
  return {
    top: Math.min(range.anchor.row, range.focus.row),
    bottom: Math.max(range.anchor.row, range.focus.row),
    left: Math.min(range.anchor.col, range.focus.col),
    right: Math.max(range.anchor.col, range.focus.col),
  };
}

/** 셀 하나보다 큰 범위인지 */
export function isMultiCellRect(rect: RangeRect): boolean {
  return rect.top !== rect.bottom || rect.left !== rect.right;
}

export function isInRect(rect: RangeRect, row: number, col: number): boolean {
  return row >= rect.top && row <= rect.bottom && col >= rect.left && col <= rect.right;
}

/** 범위가 걸친 행 id(화면 순서) — 우클릭 메뉴 대상 */
export function rowIdsInRect(rect: RangeRect, rowIds: readonly number[]): number[] {
  return rowIds.slice(rect.top, rect.bottom + 1);
}

// -----------------------------------------------------------------------------
// 떨어진 다중 선택 (#358 F7-3) — Ctrl+클릭/드래그로 범위 여러 개. 목록 마지막 = 현재 범위
// -----------------------------------------------------------------------------

/** 범위 여러 개 → 지금 화면 사각형. 시작 셀이 화면에서 빠진 범위는 버린다(resolveRange 규칙) */
export function resolveRects(
  ranges: readonly CellRangeIds[],
  rowIds: readonly number[],
  columnIds: readonly number[]
): RangeRect[] {
  const rects: RangeRect[] = [];
  for (const range of ranges) {
    const resolved = resolveRange(range, rowIds, columnIds);
    if (resolved) rects.push(rangeRect(resolved));
  }
  return rects;
}

export function isInAnyRect(rects: readonly RangeRect[], row: number, col: number): boolean {
  return rects.some((rect) => isInRect(rect, row, col));
}

/** 범위들이 걸친 행 id 합집합(화면 순서, 중복 없음) — 떨어진 선택의 우클릭 메뉴 대상 */
export function rowIdsInRects(rects: readonly RangeRect[], rowIds: readonly number[]): number[] {
  return rowIds.filter((_, index) => rects.some((rect) => index >= rect.top && index <= rect.bottom));
}

/** 그 행이 어느 범위에든 걸쳐 있는지(행 번호 Ctrl+클릭 = 해제 판정) */
export function isRowInRects(rects: readonly RangeRect[], rowIndex: number): boolean {
  return rects.some((rect) => rowIndex >= rect.top && rowIndex <= rect.bottom);
}

/**
 * 행 번호 Ctrl+클릭 해제 — 모든 범위에서 그 행만 뺀다. 행이 범위 가운데면 위·아래 두 범위로 나눈다.
 * 나뉜 조각의 시작 셀·반대쪽 끝 = 원래 시작 셀·끝 행을 조각 안으로 당긴 자리(컬럼은 그대로) —
 * 시작 셀이 든 조각은 시작 셀이 그대로 남는다. 원래 범위 자리에 두 조각, 시작 셀이 든 조각이 뒤
 * (목록 마지막 = 현재 범위라서 — 현재 범위가 나뉘어도 시작 셀 쪽이 현재 범위로 남음).
 * 시작 셀이 화면에 없는 범위는 손대지 않는다(그릴 때 어차피 버려짐). 결과가 빈 배열일 수 있음 — 호출부가 셀 하나로.
 */
export function removeRowFromRanges(
  ranges: readonly CellRangeIds[],
  rowId: number,
  rowIds: readonly number[],
  columnIds: readonly number[]
): CellRangeIds[] {
  const target = rowIds.indexOf(rowId);
  if (target < 0) return [...ranges];
  const result: CellRangeIds[] = [];
  for (const range of ranges) {
    const resolved = resolveRange(range, rowIds, columnIds);
    if (!resolved) {
      result.push(range);
      continue;
    }
    const rect = rangeRect(resolved);
    if (target < rect.top || target > rect.bottom) {
      result.push(range);
      continue;
    }
    const above: [number, number] = [rect.top, target - 1];
    const below: [number, number] = [target + 1, rect.bottom];
    // 시작 셀이 든 조각을 뒤에 — 현재 범위가 나뉘면 시작 셀 쪽이 계속 현재 범위
    const pieces = resolved.anchor.row < target ? [below, above] : [above, below];
    for (const [top, bottom] of pieces) {
      if (top > bottom) continue;
      const clampRow = (r: number) => Math.min(Math.max(r, top), bottom);
      result.push({
        anchor: { rowId: rowIds[clampRow(resolved.anchor.row)], columnId: columnIds[resolved.anchor.col] },
        focus: { rowId: rowIds[clampRow(resolved.focus.row)], columnId: columnIds[resolved.focus.col] },
      });
    }
  }
  return result;
}

/** Shift와 함께 누르면 범위를 늘리는 키(Shift+Tab은 왼쪽 이동이라 제외) */
export function isRangeExtendKey(key: string): boolean {
  return (
    key === "ArrowUp" ||
    key === "ArrowDown" ||
    key === "ArrowLeft" ||
    key === "ArrowRight" ||
    key === "Home" ||
    key === "End" ||
    key === "PageUp" ||
    key === "PageDown"
  );
}

/** 복사할 때 셀 글자 = 화면에 보이는 모양(날짜 dd-MM-yy, 상태 라벨) */
export function cellCopyText(row: FactoryStatusLedgerRow, column: FactoryStatusColumn): string {
  if (column.systemField !== "STATUS") return cellEditText(row, column);
  // 메모 행(F8)은 상태가 없는 것으로 보인다(내부 값은 IN_PROGRESS)
  return row.note ? "" : LEDGER_STATUS_LABELS[row.status];
}

/**
 * 범위 → 엑셀에 붙일 수 있는 TSV. 칸 = 탭, 행 = \r\n(엑셀이 복사할 때와 같게, 끝 줄바꿈 없음), 헤더 없음.
 * 줄바꿈·탭·따옴표가 든 칸은 "..."로 감싸고 안의 "는 ""로 — 엑셀에서 한 칸에 붙는다.
 */
export function rangeToTsv(
  rect: RangeRect,
  rows: readonly FactoryStatusLedgerRow[],
  columns: readonly FactoryStatusColumn[]
): string {
  const lines: string[] = [];
  for (let r = rect.top; r <= rect.bottom; r++) {
    const cells: string[] = [];
    for (let c = rect.left; c <= rect.right; c++) cells.push(tsvCell(cellCopyText(rows[r], columns[c])));
    lines.push(cells.join("\t"));
  }
  return lines.join("\r\n");
}

function tsvCell(text: string): string {
  return /[\t\r\n"]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
