import { describe, expect, it } from "vitest";
import {
  isInRect,
  isMultiCellRect,
  isRangeExtendKey,
  rangeRect,
  rangeToTsv,
  resolveRange,
  rowIdsInRect,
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
