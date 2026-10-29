import { describe, expect, it } from "vitest";
import { cellCopyText } from "./cellRange";
import { countJobRows, insertNoteRow, isNoteLockedCell, startsClientGroup } from "./noteRows";
import { LEDGER_ROW_COLORS, ledgerRowColor } from "./rowColor";
import type { FactoryStatusColumn, FactoryStatusLedgerRow } from "@/types/factoryStatusLedger";

function column(systemField: FactoryStatusColumn["systemField"], columnId = 1): FactoryStatusColumn {
  return {
    columnId,
    systemField,
    label: "X",
    groupLabel: null,
    valueType: systemField ? null : "TEXT",
    optionListId: null,
    sortOrder: columnId,
    hidden: false,
    version: 0,
  };
}

function row(note: boolean): FactoryStatusLedgerRow {
  return {
    rowId: 1,
    orderDate: null,
    orderNo: note ? "cash" : "PB-1",
    jobNo: null,
    details: note ? null : "ROLLER",
    bayNo: null,
    clientCode: "PB",
    clientName: "Pb Blinds",
    status: "IN_PROGRESS",
    pickedUpDate: null,
    hasInquiry: false,
    extraValues: {},
    version: 0,
    note,
  };
}

describe("noteRows", () => {
  it("메모 행은 JOB# 칸만 열림, 일반 행은 전부 열림", () => {
    expect(isNoteLockedCell(row(true), column("ORDER_NO"))).toBe(false);
    expect(isNoteLockedCell(row(true), column("DETAILS"))).toBe(true);
    expect(isNoteLockedCell(row(true), column("STATUS"))).toBe(true);
    expect(isNoteLockedCell(row(true), column(null, 7))).toBe(true);
    expect(isNoteLockedCell(row(false), column("DETAILS"))).toBe(false);
  });

  it("Job 행 수는 메모 제외(BE counts.wip과 같은 기준)", () => {
    expect(countJobRows([row(true), row(false), row(false)])).toBe(2);
    expect(countJobRows([])).toBe(0);
  });

  it("메모 행 상태 칸은 빈 칸으로 복사(내부 IN_PROGRESS를 드러내지 않음)", () => {
    expect(cellCopyText(row(true), column("STATUS"))).toBe("");
    expect(cellCopyText(row(false), column("STATUS"))).toBe("In progress");
    expect(cellCopyText(row(true), column("ORDER_NO"))).toBe("cash");
  });

  it("메모 행 색은 상태·문의와 무관하게 하늘색", () => {
    expect(ledgerRowColor("IN_PROGRESS", false, true)).toBe(LEDGER_ROW_COLORS.sky);
    expect(ledgerRowColor("IN_PROGRESS", false)).toBeNull();
  });

  it("새 메모는 같은 Client 그룹 맨 위, 기존 메모 아래(새로고침 정렬과 같은 자리)", () => {
    const r = (rowId: number, clientCode: string | null, note = false): FactoryStatusLedgerRow => ({
      ...row(note),
      rowId,
      clientCode,
    });
    const rows = [r(1, "AB"), r(2, "PB", true), r(3, "PB"), r(4, "PB"), r(5, null)];
    const ids = (list: FactoryStatusLedgerRow[]) => list.map((x) => x.rowId);

    expect(ids(insertNoteRow(rows, r(9, "PB", true), 4))).toEqual([1, 2, 9, 3, 4, 5]);
    expect(ids(insertNoteRow(rows, r(9, "AB", true), 1))).toEqual([9, 1, 2, 3, 4, 5]);
    // 그 Client 행이 화면에 없으면(필터 등) 우클릭한 행 아래
    expect(ids(insertNoteRow(rows, r(9, "ZZ", true), 3))).toEqual([1, 2, 3, 9, 4, 5]);
  });

  it("Client 경계 띠는 Client가 바뀌는 행 위에만(첫 행 X, 미등록·코드 없음도 한 그룹)", () => {
    const r = (clientCode: string | null): FactoryStatusLedgerRow => ({ ...row(false), clientCode });
    const rows = [r("AB"), r("AB"), r("PB"), r(null), r(null)];
    expect(rows.map((_, i) => startsClientGroup(rows, i))).toEqual([false, false, true, true, false]);
  });
});
