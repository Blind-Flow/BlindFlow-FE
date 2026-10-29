import { describe, expect, it } from "vitest";
import {
  DRAFT_MAX_ROWS,
  canSaveDraftRows,
  draftRowErrors,
  draftRowsFromClipboard,
  draftRowsToCreateItems,
  emptyDraftRow,
  parseClipboardTable,
  pasteIntoDraftRows,
  validateDraftRows,
} from "./pasteRows";
import type { DraftRow } from "./pasteRows";

const TODAY = new Date(2026, 9, 28);

function draft(overrides: Partial<DraftRow> = {}): DraftRow {
  return { date: "22-09-26", orderNo: "ABC-100", jobNo: "1", details: "ROLLER 3", ...overrides };
}

describe("parseClipboardTable", () => {
  it("splits tabs and line breaks, drops the trailing line break", () => {
    expect(parseClipboardTable("a\tb\r\nc\td\r\n")).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
  });

  it("reads Excel quoted cells with line breaks and doubled quotes", () => {
    const text = '22/09/26\tABC-1\t1\t"ROLLER 3\r\n5"" blind"\r\n23/09/26\tABC-2\t\tPANEL\r\n';
    expect(parseClipboardTable(text)).toEqual([
      ["22/09/26", "ABC-1", "1", 'ROLLER 3\n5" blind'],
      ["23/09/26", "ABC-2", "", "PANEL"],
    ]);
  });

  it("keeps a quote as text when it does not wrap the whole cell", () => {
    expect(parseClipboardTable('"A" 5\t5" blind\n"open')).toEqual([
      ['"A" 5', '5" blind'],
      ['"open'],
    ]);
  });

  it("keeps empty cells and drops fully empty rows", () => {
    expect(parseClipboardTable("a\t\t\n\t\t\nb\t")).toEqual([
      ["a", "", ""],
      ["b", ""],
    ]);
    expect(parseClipboardTable("")).toEqual([]);
  });
});

describe("draftRowsFromClipboard", () => {
  it("skips the header row and keeps only the first four columns", () => {
    const result = draftRowsFromClipboard("DATE\tJOB#\t#\tDETAILS\n22/09/26\tABC-1\t1\tROLLER\t38\tx\n");
    expect(result.rows).toEqual([{ date: "22/09/26", orderNo: "ABC-1", jobNo: "1", details: "ROLLER" }]);
    expect(result.extraColumnsIgnored).toBe(true);
  });

  it("fills only the copied columns when fewer than four", () => {
    const result = draftRowsFromClipboard("22/09/26\tABC-1\t1\n");
    expect(result.rows).toEqual([{ date: "22/09/26", orderNo: "ABC-1", jobNo: "1", details: "" }]);
    expect(result.extraColumnsIgnored).toBe(false);
  });
});

describe("pasteIntoDraftRows", () => {
  it("fills right and down from the selected cell, adding rows as needed", () => {
    const rows = [draft({ details: "old" })];
    const result = pasteIntoDraftRows(rows, 0, 2, [
      ["2", "NEW", "overflow"],
      ["3", "NEXT"],
    ]);
    expect(result.rows).toEqual([
      draft({ jobNo: "2", details: "NEW" }),
      { ...emptyDraftRow(), jobNo: "3", details: "NEXT" },
    ]);
    expect(result.extraColumnsIgnored).toBe(true);
    expect(rows[0].details).toBe("old");
  });
});

describe("draft validation", () => {
  it("reports required, date and length errors per cell", () => {
    expect(draftRowErrors(draft(), TODAY)).toEqual({});
    expect(draftRowErrors(draft({ date: "TBA", orderNo: " ", details: "" }), TODAY)).toEqual({
      date: "Enter a date like 22-09-26.",
      orderNo: "JOB# is required.",
      details: "DETAILS is required.",
    });
    expect(draftRowErrors(draft({ jobNo: "x".repeat(51) }), TODAY)).toEqual({ jobNo: "Up to 50 characters." });
    // 앞뒤 공백은 BE처럼 길이에서 뺀다
    expect(draftRowErrors(draft({ jobNo: ` ${"x".repeat(50)} ` }), TODAY)).toEqual({});
  });

  it("ignores blank rows and blocks save on errors or too many rows", () => {
    const ok = validateDraftRows([draft(), emptyDraftRow()], TODAY);
    expect(ok.rowCount).toBe(1);
    expect(canSaveDraftRows(ok)).toBe(true);

    const bad = validateDraftRows([draft(), draft({ details: "" })], TODAY);
    expect(bad.errorCount).toBe(1);
    expect([...bad.rowErrors.keys()]).toEqual([1]);
    expect(canSaveDraftRows(bad)).toBe(false);

    expect(canSaveDraftRows(validateDraftRows([emptyDraftRow()], TODAY))).toBe(false);
    const many = validateDraftRows(Array.from({ length: DRAFT_MAX_ROWS + 1 }, () => draft()), TODAY);
    expect(many.tooManyRows).toBe(true);
    expect(canSaveDraftRows(many)).toBe(false);
  });

  it("converts to create items with ISO dates and trimmed values", () => {
    expect(
      draftRowsToCreateItems(
        [draft({ date: "22/9", orderNo: " ABC-1 ", jobNo: " ", details: "ROLLER\nPANEL " }), emptyDraftRow(), draft({ date: "" })],
        TODAY
      )
    ).toEqual([
      { orderDate: "2026-09-22", orderNo: "ABC-1", jobNo: null, details: "ROLLER\nPANEL" },
      { orderDate: null, orderNo: "ABC-100", jobNo: "1", details: "ROLLER 3" },
    ]);
  });
});
