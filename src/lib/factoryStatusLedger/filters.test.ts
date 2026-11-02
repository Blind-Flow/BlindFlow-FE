import { describe, expect, it } from "vitest";
import { EMPTY_LEDGER_FILTERS, filterLedgerRows, panelFilterCount } from "./filters";
import type { FactoryStatusLedgerRow } from "@/types/factoryStatusLedger";

let nextId = 1;
function row(overrides: Partial<FactoryStatusLedgerRow> = {}): FactoryStatusLedgerRow {
  return {
    rowId: nextId++,
    orderDate: "2026-09-01",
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

describe("filterLedgerRows", () => {
  it("검색은 JOB#·#·DETAILS·BAY# 대소문자 무시 부분 일치", () => {
    const rows = [
      row({ orderNo: "ABC-100", jobNo: "1" }),
      row({ orderNo: "ABC-200", jobNo: "2", details: "Curtain eyelet" }),
      row({ orderNo: "ABC-300", jobNo: "3", bayNo: "82-1" }),
      row({ orderNo: "ABC-400", jobNo: "77" }),
    ];
    const find = (query: string) =>
      filterLedgerRows(rows, { ...EMPTY_LEDGER_FILTERS, query }, true).length;
    expect(find("abc-1")).toBe(1);
    expect(find("CURTAIN")).toBe(1);
    expect(find("82-")).toBe(1);
    expect(find("77")).toBe(1);
    expect(find("  ")).toBe(4);
  });

  it("검색 범위: BAY#는 정확히 일치(앞뒤 공백·대소문자 무시), 나머지 컬럼은 그 컬럼만 부분 일치", () => {
    const rows = [
      row({ orderNo: "W09-385", jobNo: "C10-38", details: "38 PCS", bayNo: "38" }),
      row({ orderNo: "ABC-1", jobNo: "W09-385", bayNo: "138" }),
      row({ orderNo: "ABC-2", details: "BAY 38", bayNo: " back-c " }),
      row({ orderNo: "ABC-3", bayNo: null }),
    ];
    const find = (query: string, searchIn: (typeof EMPTY_LEDGER_FILTERS)["searchIn"]) =>
      filterLedgerRows(rows, { ...EMPTY_LEDGER_FILTERS, query, searchIn }, true).map((r) => r.orderNo);
    expect(find("38", "all")).toEqual(["W09-385", "ABC-1", "ABC-2"]);
    expect(find("38", "bayNo")).toEqual(["W09-385"]);
    expect(find(" BACK-C ", "bayNo")).toEqual(["ABC-2"]);
    expect(find("385", "orderNo")).toEqual(["W09-385"]);
    expect(find("385", "jobNo")).toEqual(["ABC-1"]);
    expect(find("bay", "details")).toEqual(["ABC-2"]);
    expect(find("", "bayNo")).toHaveLength(4); // 검색어 없으면 범위와 무관하게 전부
  });

  it("주문일 범위는 WIP에서만, 양 끝 포함, 주문일 없는 행 제외", () => {
    const rows = [
      row({ orderDate: "2026-09-01" }),
      row({ orderDate: "2026-09-30" }),
      row({ orderDate: "2026-10-01" }),
      row({ orderDate: null }),
    ];
    const filters = { ...EMPTY_LEDGER_FILTERS, orderDateFrom: "2026-09-01", orderDateTo: "2026-09-30" };
    expect(filterLedgerRows(rows, filters, true).map((r) => r.orderDate)).toEqual([
      "2026-09-01",
      "2026-09-30",
    ]);
    expect(filterLedgerRows(rows, filters, false).length).toBe(4);
  });

  it("메모 행은 문의만 필터에 안 걸림(하늘색이어도 문의 아님), 검색은 JOB# 메모 글자로 걸림", () => {
    const rows = [row({ note: true, orderNo: "PB-INV TONY WILL SEND", details: null, orderDate: null }), row({ hasInquiry: true })];
    expect(filterLedgerRows(rows, { ...EMPTY_LEDGER_FILTERS, inquiryOnly: true }, true).map((r) => r.note)).toEqual([false]);
    expect(filterLedgerRows(rows, { ...EMPTY_LEDGER_FILTERS, query: "tony" }, true).map((r) => r.note)).toEqual([true]);
  });

  it("미매칭만·문의만", () => {
    const rows = [row({ clientName: null }), row({ hasInquiry: true }), row()];
    expect(filterLedgerRows(rows, { ...EMPTY_LEDGER_FILTERS, unmatchedOnly: true }, true).length).toBe(1);
    expect(filterLedgerRows(rows, { ...EMPTY_LEDGER_FILTERS, inquiryOnly: true }, true).length).toBe(1);
  });
});

describe("panelFilterCount", () => {
  it("검색어는 세지 않고, 주문일 범위는 WIP에서만 1개로", () => {
    const filters = {
      ...EMPTY_LEDGER_FILTERS,
      query: "abc",
      inquiryOnly: true,
      orderDateFrom: "2026-09-01",
      orderDateTo: "2026-09-30",
    };
    expect(panelFilterCount(EMPTY_LEDGER_FILTERS, true)).toBe(0);
    expect(panelFilterCount(filters, true)).toBe(2);
    expect(panelFilterCount(filters, false)).toBe(1);
  });
});
