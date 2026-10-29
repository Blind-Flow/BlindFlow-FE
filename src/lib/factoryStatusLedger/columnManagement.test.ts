import { describe, expect, it } from "vitest";
import { OfficeApiError } from "@/lib/api/office";
import {
  canInsertColumn,
  columnInsertPlacement,
  columnTypeChange,
  latestColumnsFromConflict,
  upsertOptionList,
} from "./columnManagement";
import type { FactoryStatusColumn, FactoryStatusOptionList } from "@/types/factoryStatusLedger";

function column(overrides: Partial<FactoryStatusColumn> = {}): FactoryStatusColumn {
  return {
    columnId: 1,
    systemField: null,
    label: "CUTTING",
    groupLabel: "ROLLER",
    valueType: "DATE",
    optionListId: null,
    sortOrder: 1,
    hidden: false,
    version: 0,
    ...overrides,
  };
}

function list(listId: number, name: string): FactoryStatusOptionList {
  return { listId, name, options: [] };
}

describe("latestColumnsFromConflict", () => {
  it("returns the latest columns from a column 409", () => {
    const columns = [column(), column({ columnId: 2, sortOrder: 2 })];
    const error = new OfficeApiError("FACTORYSTATUS4092", "conflict", { httpStatus: 409, result: columns });
    expect(latestColumnsFromConflict(error)).toEqual(columns);
  });

  it("ignores 409 without columns (name duplicate)", () => {
    const error = new OfficeApiError("FACTORYSTATUS4094", "duplicate", { httpStatus: 409, result: null });
    expect(latestColumnsFromConflict(error)).toBeNull();
  });

  it("ignores other statuses and errors", () => {
    const columns = [column()];
    expect(
      latestColumnsFromConflict(new OfficeApiError("X", "bad", { httpStatus: 400, result: columns }))
    ).toBeNull();
    expect(latestColumnsFromConflict(new Error("network"))).toBeNull();
  });
});

describe("upsertOptionList", () => {
  it("replaces an existing list in place", () => {
    const next = upsertOptionList([list(1, "Workers"), list(2, "Faulty")], list(1, "Staff"));
    expect(next.map((l) => l.name)).toEqual(["Staff", "Faulty"]);
  });

  it("appends a new list", () => {
    const next = upsertOptionList([list(1, "Workers")], list(3, "Colours"));
    expect(next.map((l) => l.listId)).toEqual([1, 3]);
  });
});

describe("canInsertColumn", () => {
  // 고정 6칸(0~5)
  it("blocks inserting into the frozen area", () => {
    expect(canInsertColumn(2, 6, "left")).toBe(false);
    expect(canInsertColumn(2, 6, "right")).toBe(false);
    expect(canInsertColumn(5, 6, "left")).toBe(false);
  });

  it("allows right of the last frozen column and anywhere after", () => {
    expect(canInsertColumn(5, 6, "right")).toBe(true);
    expect(canInsertColumn(6, 6, "left")).toBe(true);
    expect(canInsertColumn(9, 6, "right")).toBe(true);
  });
});

describe("columnInsertPlacement", () => {
  const a = column({ columnId: 1, sortOrder: 1, groupLabel: null });
  const hidden = column({ columnId: 2, sortOrder: 2, hidden: true, groupLabel: "ROLLER" });
  const b = column({ columnId: 3, sortOrder: 3, groupLabel: "ROLLER" });
  const columns = [b, hidden, a];

  it("right = after the column, same group", () => {
    expect(columnInsertPlacement(columns, b, "right")).toEqual({ afterColumnId: 3, groupLabel: "ROLLER" });
  });

  it("left = after the previous column in full order (hidden included)", () => {
    expect(columnInsertPlacement(columns, b, "left")).toEqual({ afterColumnId: 2, groupLabel: "ROLLER" });
  });

  it("left of the first column = null", () => {
    expect(columnInsertPlacement(columns, a, "left")).toEqual({ afterColumnId: null, groupLabel: null });
  });
});

describe("columnTypeChange", () => {
  const text = column({ valueType: "TEXT" });
  const select = column({ valueType: "SELECT", optionListId: 7 });

  it("to SELECT needs a list", () => {
    expect(columnTypeChange(text, "SELECT", null)).toBeNull();
    expect(columnTypeChange(text, "SELECT", 7)).toEqual({ valueType: "SELECT", optionListId: 7 });
  });

  it("SELECT list change only sends the list", () => {
    expect(columnTypeChange(select, "SELECT", 8)).toEqual({ optionListId: 8 });
    expect(columnTypeChange(select, "SELECT", 7)).toBeNull();
  });

  it("leaving SELECT sends only the type", () => {
    expect(columnTypeChange(select, "DATE", 7)).toEqual({ valueType: "DATE" });
    expect(columnTypeChange(text, "TEXT", null)).toBeNull();
  });
});
