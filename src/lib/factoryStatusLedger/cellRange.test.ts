import { describe, expect, it } from "vitest";
import {
  isInAnyRect,
  isInRect,
  isRowInRects,
  isMultiCellRect,
  isRangeExtendKey,
  rangeRect,
  rangeToTsv,
  removeRowFromRanges,
  resolveRange,
  resolveRects,
  rowIdsInRect,
  rowIdsInRects,
  singleCellRange,
} from "./cellRange";
import { parseClipboardTable } from "./pasteRows";
import type { FactoryStatusColumn, FactoryStatusLedgerRow } from "@/types/factoryStatusLedger";

function column(columnId: number, overrides: Partial<FactoryStatusColumn> = {}): FactoryStatusColumn {
  return {
    columnId,
    systemField: null,
    label: "X",
    groupLabel: null,
    valueType: "TEXT",
    optionListId: null,
    sortOrder: columnId,
    hidden: false,
    version: 0,
    ...overrides,
  };
}

function row(rowId: number, overrides: Partial<FactoryStatusLedgerRow> = {}): FactoryStatusLedgerRow {
  return {
    rowId,
    orderDate: "2026-09-22",
    orderNo: "ABC-100",
    jobNo: "1",
    details: "ROLLER 3",
    bayNo: null,
    clientCode: "ABC",
    clientName: "Abc Blinds",
    status: "IN_PROGRESS",
    pickedUpDate: null,
    hasInquiry: false,
    note: false,
    extraValues: {},
    version: 0,
    ...overrides,
  };
}

const rowIds = [10, 20, 30, 40];
const columnIds = [1, 2, 3];

describe("resolveRange", () => {
  it("id → 지금 화면 위치", () => {
    const range = { anchor: { rowId: 30, columnId: 3 }, focus: { rowId: 10, columnId: 2 } };
    expect(resolveRange(range, rowIds, columnIds)).toEqual({ anchor: { row: 2, col: 2 }, focus: { row: 0, col: 1 } });
  });

  it("반대쪽 끝이 빠지면 시작 셀 하나로, 시작 셀이 빠지면 선택 없음", () => {
    const anchor = { rowId: 20, columnId: 1 };
    expect(resolveRange({ anchor, focus: { rowId: 99, columnId: 1 } }, rowIds, columnIds)).toEqual({
      anchor: { row: 1, col: 0 },
      focus: { row: 1, col: 0 },
    });
    expect(resolveRange({ anchor: { rowId: 99, columnId: 1 }, focus: anchor }, rowIds, columnIds)).toBeNull();
    expect(resolveRange(singleCellRange({ rowId: 20, columnId: 9 }), rowIds, columnIds)).toBeNull();
    expect(resolveRange(null, rowIds, columnIds)).toBeNull();
  });
});

describe("rangeRect", () => {
  it("방향과 무관하게 사각형, 걸친 행 id는 화면 순서", () => {
    const rect = rangeRect({ anchor: { row: 3, col: 0 }, focus: { row: 1, col: 2 } });
    expect(rect).toEqual({ top: 1, bottom: 3, left: 0, right: 2 });
    expect(rowIdsInRect(rect, rowIds)).toEqual([20, 30, 40]);
    expect(isInRect(rect, 2, 1)).toBe(true);
    expect(isInRect(rect, 0, 1)).toBe(false);
    expect(isMultiCellRect(rect)).toBe(true);
    expect(isMultiCellRect(rangeRect({ anchor: { row: 1, col: 1 }, focus: { row: 1, col: 1 } }))).toBe(false);
  });
});

describe("떨어진 다중 선택 (F7-3)", () => {
  const ids = [10, 20, 30, 40, 50, 60];
  const cell = (rowId: number, columnId: number) => ({ rowId, columnId });

  it("범위 여러 개 → 사각형, 시작 셀이 빠진 범위는 버림", () => {
    const rects = resolveRects(
      [
        { anchor: cell(10, 1), focus: cell(20, 2) },
        { anchor: cell(99, 1), focus: cell(30, 1) },
        singleCellRange(cell(50, 3)),
      ],
      ids,
      columnIds
    );
    expect(rects).toEqual([
      { top: 0, bottom: 1, left: 0, right: 1 },
      { top: 4, bottom: 4, left: 2, right: 2 },
    ]);
    expect(isInAnyRect(rects, 1, 1)).toBe(true);
    expect(isInAnyRect(rects, 4, 2)).toBe(true);
    expect(isInAnyRect(rects, 4, 1)).toBe(false);
    expect(isRowInRects(rects, 4)).toBe(true);
    expect(isRowInRects(rects, 2)).toBe(false);
  });

  it("걸친 행 합집합 = 화면 순서·중복 없음(추가한 순서 무관, 겹침 허용)", () => {
    const rects = [
      { top: 4, bottom: 5, left: 0, right: 0 },
      { top: 0, bottom: 1, left: 1, right: 1 },
      { top: 1, bottom: 1, left: 2, right: 2 },
    ];
    expect(rowIdsInRects(rects, ids)).toEqual([10, 20, 50, 60]);
    expect(rowIdsInRects([], ids)).toEqual([]);
  });

  it("행 빼기: 가운데면 위·아래로 나눔, 시작 셀 든 조각이 뒤(현재 범위 유지), 컬럼 그대로", () => {
    // 시작 셀이 위(10), 끝이 아래(50) → 아래 조각 먼저, 시작 셀 든 위 조각이 뒤
    expect(removeRowFromRanges([{ anchor: cell(10, 1), focus: cell(50, 3) }], 30, ids, columnIds)).toEqual([
      { anchor: cell(40, 1), focus: cell(50, 3) },
      { anchor: cell(10, 1), focus: cell(20, 3) },
    ]);
    // 시작 셀이 아래(50)
    expect(removeRowFromRanges([{ anchor: cell(50, 2), focus: cell(10, 1) }], 30, ids, columnIds)).toEqual([
      { anchor: cell(20, 2), focus: cell(10, 1) },
      { anchor: cell(50, 2), focus: cell(40, 1) },
    ]);
  });

  it("행 빼기: 끝 행이면 한 조각, 한 행짜리 범위는 사라짐, 안 걸친 범위·화면 밖 범위는 그대로", () => {
    const untouched = { anchor: cell(60, 1), focus: cell(60, 3) };
    const offscreen = { anchor: cell(99, 1), focus: cell(30, 1) };
    expect(
      removeRowFromRanges(
        [{ anchor: cell(30, 1), focus: cell(10, 3) }, singleCellRange(cell(30, 2)), untouched, offscreen],
        30,
        ids,
        columnIds
      )
    ).toEqual([{ anchor: cell(20, 1), focus: cell(10, 3) }, untouched, offscreen]);
    expect(removeRowFromRanges([singleCellRange(cell(30, 2))], 30, ids, columnIds)).toEqual([]);
    // 화면에 없는 행은 무동작
    expect(removeRowFromRanges([untouched], 99, ids, columnIds)).toEqual([untouched]);
  });
});

describe("isRangeExtendKey", () => {
  it("방향키·Home/End·PageUp/Down만(Tab 제외)", () => {
    expect(isRangeExtendKey("ArrowDown")).toBe(true);
    expect(isRangeExtendKey("End")).toBe(true);
    expect(isRangeExtendKey("Tab")).toBe(false);
    expect(isRangeExtendKey("a")).toBe(false);
  });
});

describe("rangeToTsv", () => {
  const columns = [
    column(1, { systemField: "ORDER_DATE", valueType: null }),
    column(2, { systemField: "DETAILS", valueType: null }),
    column(3, { systemField: "STATUS", valueType: null }),
  ];
  const rows = [
    row(1, { details: 'ROLLER 3\n"LEFT"', status: "READY_FOR_PICKUP" }),
    row(2, { orderDate: null, details: "VENETIAN" }),
  ];

  it("보이는 모양(날짜 dd-MM-yy·상태 라벨), 탭·\\r\\n, 줄바꿈·따옴표 칸은 감싸기", () => {
    const tsv = rangeToTsv({ top: 0, bottom: 1, left: 0, right: 2 }, rows, columns);
    expect(tsv).toBe('22-09-26\t"ROLLER 3\n""LEFT"""\tReady\r\n\tVENETIAN\tIn progress');
  });

  it("붙여넣기 파서로 다시 읽으면 같은 칸", () => {
    const tsv = rangeToTsv({ top: 0, bottom: 0, left: 1, right: 2 }, rows, columns);
    expect(parseClipboardTable(tsv)).toEqual([['ROLLER 3\n"LEFT"', "Ready"]]);
  });
});
