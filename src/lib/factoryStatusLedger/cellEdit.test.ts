import { describe, expect, it } from "vitest";
import {
  cellEditText,
  cellEditorKind,
  cellValueWarning,
  exactOption,
  matchingOptions,
  resolveCellInput,
} from "./cellEdit";
import { parseLedgerDateInput } from "./dates";
import type {
  FactoryStatusColumn,
  FactoryStatusLedgerRow,
  FactoryStatusOptionList,
} from "@/types/factoryStatusLedger";

function column(overrides: Partial<FactoryStatusColumn> = {}): FactoryStatusColumn {
  return {
    columnId: 10,
    systemField: null,
    label: "X",
    groupLabel: null,
    valueType: "TEXT",
    optionListId: null,
    sortOrder: 1,
    hidden: false,
    version: 0,
    ...overrides,
  };
}

function row(overrides: Partial<FactoryStatusLedgerRow> = {}): FactoryStatusLedgerRow {
  return {
    rowId: 1,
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

const workers: FactoryStatusOptionList = {
  listId: 1,
  name: "Workers",
  options: [
    { optionId: 1, label: "JIN", hidden: false },
    { optionId: 2, label: "KIM", hidden: false },
    { optionId: 3, label: "PARK", hidden: true },
  ],
};

const today = new Date(2026, 9, 27);

describe("parseLedgerDateInput", () => {
  it("일-월-연(2·4자리), 연-월-일, 연도 생략 = 올해", () => {
    expect(parseLedgerDateInput("22-09-26", today)).toBe("2026-09-22");
    expect(parseLedgerDateInput("22/09/26", today)).toBe("2026-09-22");
    expect(parseLedgerDateInput("22/09/2026", today)).toBe("2026-09-22");
    expect(parseLedgerDateInput("2026-09-22", today)).toBe("2026-09-22");
    expect(parseLedgerDateInput("1.9", today)).toBe("2026-09-01");
    expect(parseLedgerDateInput(" 2/9/26 ", today)).toBe("2026-09-02");
  });

  it("없는 날짜·날짜 아닌 글자는 null", () => {
    expect(parseLedgerDateInput("31-02-26", today)).toBeNull();
    expect(parseLedgerDateInput("TBA", today)).toBeNull();
    expect(parseLedgerDateInput("22-13-26", today)).toBeNull();
  });
});

describe("cellEdit", () => {
  it("입력기 종류", () => {
    expect(cellEditorKind(column({ systemField: "STATUS", valueType: null }))).toBeNull();
    expect(cellEditorKind(column({ systemField: "DETAILS", valueType: null }))).toBe("multiline");
    expect(cellEditorKind(column({ systemField: "ORDER_DATE", valueType: null }))).toBe("date");
    expect(cellEditorKind(column({ valueType: "DATE" }))).toBe("date");
    expect(cellEditorKind(column({ valueType: "SELECT", optionListId: 1 }))).toBe("select");
    expect(cellEditorKind(column({ systemField: "BAY_NO", valueType: null }))).toBe("text");
  });

  it("이어서 편집 글자는 화면 모양(날짜 dd-MM-yy)", () => {
    expect(cellEditText(row(), column({ systemField: "ORDER_DATE", valueType: null }))).toBe("22-09-26");
    expect(cellEditText(row(), column({ systemField: "BAY_NO", valueType: null }))).toBe("");
  });

  it("입력 변환: 공백 정리·비움·필수·날짜", () => {
    const bay = column({ systemField: "BAY_NO", valueType: null });
    expect(resolveCellInput(bay, " 38 ")).toEqual({ ok: true, value: "38" });
    expect(resolveCellInput(bay, "  ")).toEqual({ ok: true, value: null });
    expect(resolveCellInput(column({ systemField: "ORDER_NO", valueType: null }), "")).toEqual({
      ok: false,
      message: "JOB# is required.",
    });
    expect(resolveCellInput(column({ systemField: "DETAILS", valueType: null }), "  A\nB  ")).toEqual({
      ok: true,
      value: "  A\nB",
    });
    expect(resolveCellInput(column({ valueType: "DATE" }), "1/9/26", today)).toEqual({ ok: true, value: "2026-09-01" });
    expect(resolveCellInput(column({ valueType: "DATE" }), "soon", today).ok).toBe(false);
  });

  it("항목 검색은 숨김 제외·부분 일치, 같은 이름은 숨김 포함", () => {
    expect(matchingOptions(workers, "i").map((o) => o.label)).toEqual(["JIN", "KIM"]);
    expect(matchingOptions(workers, "").map((o) => o.label)).toEqual(["JIN", "KIM"]);
    expect(exactOption(workers, "kim")?.optionId).toBe(2);
    expect(exactOption(workers, "park")?.optionId).toBe(3);
    expect(exactOption(workers, "KI")).toBeNull();
  });

  it("기존 값 경고: 날짜 아님·목록에 없음(숨긴 항목은 경고 X)", () => {
    const dateCol = column({ columnId: 5, valueType: "DATE" });
    const selectCol = column({ columnId: 6, valueType: "SELECT", optionListId: 1 });
    const r = row({ extraValues: { "5": "TBA", "6": "PICK UP" } });
    expect(cellValueWarning(r, dateCol, [workers])).toBe("Not a date");
    expect(cellValueWarning(r, selectCol, [workers])).toBe("Not in list");
    expect(cellValueWarning(row({ extraValues: { "6": "park" } }), selectCol, [workers])).toBeNull();
    expect(cellValueWarning(row(), selectCol, [workers])).toBeNull();
  });
});
