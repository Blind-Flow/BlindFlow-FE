import { describe, expect, it } from "vitest";
import { parseClipboardTable } from "./pasteRows";
import { changesByRow, isFillPaste, planRangeClear, planRangePaste } from "./rangeWrite";
import type { FactoryStatusColumn, FactoryStatusLedgerRow, FactoryStatusOptionList } from "@/types/factoryStatusLedger";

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
    bayNo: "38",
    clientCode: "ABC",
    clientName: "Abc Blinds",
    status: "IN_PROGRESS",
    pickedUpDate: null,
    hasInquiry: false,
    note: false,
    extraValues: { "10": "KIM" },
    version: 0,
    ...overrides,
  };
}

// 화면 컬럼: JOB# · DETAILS · BAY# · 상태 · CUTTING(날짜) · BY(드롭다운)
const columns = [
  column(1, { systemField: "ORDER_NO", label: "JOB#" }),
  column(2, { systemField: "DETAILS", label: "DETAILS" }),
  column(3, { systemField: "BAY_NO", label: "BAY#" }),
  column(4, { systemField: "STATUS", label: "STATUS" }),
  column(5, { valueType: "DATE", label: "CUTTING" }),
  column(10, { valueType: "SELECT", optionListId: 7, label: "BY" }),
];
const lists: FactoryStatusOptionList[] = [
  { listId: 7, name: "Workers", options: [{ optionId: 1, label: "Kim", hidden: false }] },
];
const rows = [row(100), row(200, { bayNo: null, extraValues: {} }), row(300)];
const today = new Date(2026, 9, 29);

describe("planRangeClear", () => {
  it("JOB#·DETAILS·상태 칸은 건너뛰고, 이미 빈 칸은 unchanged", () => {
    const plan = planRangeClear({ top: 0, bottom: 1, left: 0, right: 5 }, rows, columns);
    expect(plan.skipped).toBe(6); // 2행 × (JOB#·DETAILS·상태)
    expect(plan.unchanged).toBe(4); // CUTTING 둘 + 200행 BAY#·BY
    expect(plan.writes.map((w) => [w.rowId, w.key, w.before, w.after])).toEqual([
      [100, "bay_no", "38", null],
      [100, "col:10", "KIM", null],
    ]);
    expect(plan.errors).toEqual([]);
    // 미리보기 격자 = 범위 칸 전부, 화면 순서
    expect(plan.cells).toHaveLength(12);
    expect(plan.cells.slice(0, 4).map((c) => c.kind)).toEqual(["skip", "skip", "change", "skip"]);
  });
});

describe("planRangePaste", () => {
  it("범위 왼쪽 위부터 클립보드 크기만큼, 상태 칸은 자리만 차지", () => {
    const grid = parseClipboardTable("41\tReady\t22/10/26\r\n42\tIn progress\t23-10-26\r\n", { keepBlankRows: true });
    const plan = planRangePaste(grid, { top: 0, bottom: 0, left: 2, right: 2 }, rows, columns, lists, today);
    expect(plan.skipped).toBe(2);
    expect(plan.writes.map((w) => [w.rowId, w.key, w.after])).toEqual([
      [100, "bay_no", "41"],
      [100, "col:5", "2026-10-22"],
      [200, "bay_no", "42"],
      [200, "col:5", "2026-10-23"],
    ]);
    expect(plan.rowsNotFit).toBe(0);
    expect(plan.columnsNotFit).toBe(0);
  });

  it("넘친 행·컬럼은 버리고 개수만", () => {
    const grid = [["a", "b", "c"], ["d", "e", "f"]];
    const plan = planRangePaste(grid, { top: 2, bottom: 2, left: 4, right: 4 }, rows, columns, lists, today);
    expect(plan.rowsNotFit).toBe(1);
    expect(plan.columnsNotFit).toBe(1);
    // 300행 CUTTING 'a'(날짜 아님 = 오류)·BY 'b'만 대상
    expect(plan.errors.map((e) => [e.rowId, e.column.columnId, e.text])).toEqual([[300, 5, "a"]]);
    expect(plan.writes.map((w) => [w.rowId, w.key, w.after])).toEqual([[300, "col:10", "b"]]);
  });

  it("값 하나 + 여러 칸 범위 = 채우기, 드롭다운은 목록 이름으로 맞춤", () => {
    const rect = { top: 0, bottom: 2, left: 5, right: 5 };
    expect(isFillPaste([["kim"]], rect)).toBe(true);
    const plan = planRangePaste([["kim"]], rect, rows, columns, lists, today);
    // 'KIM' → 'Kim'도 값이 다르니 바뀜
    expect(plan.writes.map((w) => [w.rowId, w.after])).toEqual([
      [100, "Kim"],
      [200, "Kim"],
      [300, "Kim"],
    ]);
  });

  it("필수 칸에 빈 값은 건너뜀, 빈 행도 자리를 차지", () => {
    const grid = parseClipboardTable("\r\nW08-1\r\n", { keepBlankRows: true });
    expect(grid).toEqual([[""], ["W08-1"]]);
    const plan = planRangePaste(grid, { top: 0, bottom: 0, left: 0, right: 0 }, rows, columns, lists, today);
    expect(plan.skipped).toBe(1);
    expect(plan.writes.map((w) => [w.rowId, w.key, w.after])).toEqual([[200, "order_no", "W08-1"]]);
  });

  it("길이 초과는 오류", () => {
    const plan = planRangePaste([["x".repeat(51)]], { top: 0, bottom: 0, left: 2, right: 2 }, rows, columns, lists, today);
    expect(plan.errors[0].message).toBe("Too long (max 50 characters).");
    expect(plan.writes).toEqual([]);
  });
});

describe("메모 행(F8)", () => {
  // 메모 행: JOB# 글자 하나, 나머지 비어 있음
  const note = row(400, {
    orderDate: null, orderNo: "cash", jobNo: null, details: null, bayNo: null, extraValues: {}, note: true,
  });
  const withNote = [row(100), note, row(300)];

  it("범위 지우기·채우기는 메모 행의 JOB# 외 칸을 건너뜀(BE가 값이 같아도 400)", () => {
    const clear = planRangeClear({ top: 0, bottom: 2, left: 2, right: 2 }, withNote, columns);
    expect(clear.writes.map((w) => w.rowId)).toEqual([100, 300]);
    expect(clear.skipped).toBe(1);
    expect(clear.unchanged).toBe(0); // 메모 행 빈 BAY#도 '같음'이 아니라 건너뜀

    const fill = planRangePaste([["Kim"]], { top: 0, bottom: 2, left: 5, right: 5 }, withNote, columns, lists, today);
    expect(fill.writes.map((w) => w.rowId)).toEqual([100, 300]);
    expect(fill.cells[1]).toMatchObject({ rowId: 400, kind: "skip" });
  });

  it("메모 행 JOB# 칸은 붙여넣기로 바꿀 수 있음", () => {
    const plan = planRangePaste([["PB-cash"], ["W08-2"]], { top: 1, bottom: 1, left: 0, right: 0 }, withNote, columns, lists, today);
    expect(plan.writes.map((w) => [w.rowId, w.key, w.after])).toEqual([
      [400, "order_no", "PB-cash"],
      [300, "order_no", "W08-2"],
    ]);
  });
});

describe("changesByRow", () => {
  it("행별 changes로 묶음", () => {
    const plan = planRangeClear({ top: 0, bottom: 2, left: 2, right: 2 }, rows, columns);
    expect([...changesByRow(plan.writes)]).toEqual([
      [100, { bay_no: null }],
      [300, { bay_no: null }],
    ]);
  });
});
