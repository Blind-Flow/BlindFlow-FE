import { describe, expect, it } from "vitest";
import {
  existingGroupLabels,
  frozenColumnCount,
  groupColumnIds,
  headerGroups,
  visibleColumns,
} from "./columns";
import { formatLedgerDate } from "./dates";
import { ledgerRowColor } from "./rowColor";
import type { FactoryStatusColumn, FactoryStatusSystemField } from "@/types/factoryStatusLedger";

let nextId = 1;
function col(
  label: string,
  opts: { group?: string | null; system?: FactoryStatusSystemField; hidden?: boolean; sort?: number } = {}
): FactoryStatusColumn {
  const id = nextId++;
  return {
    columnId: id,
    systemField: opts.system ?? null,
    label,
    groupLabel: opts.group ?? null,
    valueType: opts.system ? null : "TEXT",
    optionListId: null,
    sortOrder: opts.sort ?? id,
    hidden: opts.hidden ?? false,
    version: 0,
  };
}

describe("visibleColumns", () => {
  it("숨김 제외 + sortOrder 순", () => {
    const a = col("A", { sort: 2 });
    const b = col("B", { sort: 1 });
    const c = col("C", { sort: 3, hidden: true });
    expect(visibleColumns([a, b, c]).map((x) => x.label)).toEqual(["B", "A"]);
  });
});

describe("headerGroups", () => {
  it("연속된 같은 그룹만 병합, 떨어지면 별개, 그룹 없음은 1칸씩", () => {
    const cols = [
      col("DATE"),
      col("CUTTING", { group: "ROLLER" }),
      col("BY", { group: "ROLLER" }),
      col("MEMO"),
      col("CUTTING", { group: "ROLLER" }),
    ];
    expect(headerGroups(cols).map((g) => [g.groupLabel, g.startIndex, g.span])).toEqual([
      [null, 0, 1],
      ["ROLLER", 1, 2],
      [null, 3, 1],
      ["ROLLER", 4, 1],
    ]);
  });

  it("빈 문자열 그룹은 그룹 없음으로", () => {
    expect(headerGroups([col("A", { group: "" }), col("B", { group: "" })]).length).toBe(2);
  });
});

describe("frozenColumnCount", () => {
  it("BAY# 바로 뒤가 상태면 상태까지", () => {
    const cols = [col("DATE"), col("BAY#", { system: "BAY_NO" }), col("STATUS", { system: "STATUS" }), col("X")];
    expect(frozenColumnCount(cols)).toBe(3);
  });
  it("상태가 떨어져 있으면 BAY#까지", () => {
    const cols = [col("BAY#", { system: "BAY_NO" }), col("X"), col("STATUS", { system: "STATUS" })];
    expect(frozenColumnCount(cols)).toBe(1);
  });
  it("BAY#가 숨겨져 없으면 고정 없음", () => {
    expect(frozenColumnCount([col("DATE"), col("X")])).toBe(0);
  });
});

describe("formatLedgerDate", () => {
  it("ISO는 dd-MM-yy, 아니면 원문", () => {
    expect(formatLedgerDate("2026-09-22")).toBe("22-09-26");
    expect(formatLedgerDate("TBA")).toBe("TBA");
  });
});

describe("ledgerRowColor", () => {
  it("상태 × 문의 표시", () => {
    expect(ledgerRowColor("IN_PROGRESS", false)).toBeNull();
    expect(ledgerRowColor("IN_PROGRESS", true)).toBe("#00B0F0");
    expect(ledgerRowColor("READY_FOR_PICKUP", false)).toBe("#92D050");
    expect(ledgerRowColor("PICKED_UP", true)).toBe("#00B050");
    expect(ledgerRowColor("HOLD", true)).toBe("#FFC000");
    expect(ledgerRowColor("CANCELLED", true)).toBe("#FF0000");
  });
});

describe("groupColumnIds", () => {
  it("병합된 컬럼 + 붙어 있는 숨긴 같은 그룹 컬럼", () => {
    const before = col("X", { group: "ROLLER" , hidden: true });
    const a = col("CUTTING", { group: "ROLLER" });
    const hidden = col("BY", { group: "ROLLER", hidden: true });
    const b = col("PACKING", { group: "ROLLER" });
    const other = col("CUTTING", { group: "VB" });
    const columns = [other, b, hidden, a, before];
    expect(groupColumnIds(columns, [a.columnId, b.columnId])).toEqual([
      before.columnId,
      a.columnId,
      hidden.columnId,
      b.columnId,
    ]);
  });

  it("떨어진 같은 이름 그룹은 포함하지 않음", () => {
    const a = col("CUTTING", { group: "ROLLER" });
    const gap = col("MEMO");
    const far = col("CUTTING", { group: "ROLLER" });
    expect(groupColumnIds([a, gap, far], [a.columnId])).toEqual([a.columnId]);
  });
});

describe("existingGroupLabels", () => {
  it("보이는 컬럼의 그룹 이름, 중복 없이 화면 순서", () => {
    const columns = [
      col("A", { group: "ROLLER" }),
      col("B", { group: "ROLLER" }),
      col("C"),
      col("D", { group: "VB" }),
      col("E", { group: "HIDDEN", hidden: true }),
      col("F", { group: "ROLLER" }),
    ];
    expect(existingGroupLabels(columns)).toEqual(["ROLLER", "VB"]);
  });
});
