import { describe, expect, it } from "vitest";
import { formatDeleteTargetLabel, resolveDeleteTargetRows } from "./deleteTargetRows";

const base = { selectedRows: [], rangeRect: null, activeRow: null, rowCount: 10 };

describe("resolveDeleteTargetRows", () => {
  it("행 번호로 고른 행이 최우선", () => {
    expect(
      resolveDeleteTargetRows({
        ...base,
        selectedRows: [4, 2],
        rangeRect: { top: 0, bottom: 1 },
        activeRow: 7,
      })
    ).toEqual([2, 4]);
  });

  it("고른 행이 없으면 셀 범위의 행", () => {
    expect(
      resolveDeleteTargetRows({ ...base, rangeRect: { top: 1, bottom: 3 }, activeRow: 7 })
    ).toEqual([1, 2, 3]);
  });

  it("둘 다 없으면 마지막 칸의 행", () => {
    expect(resolveDeleteTargetRows({ ...base, activeRow: 7 })).toEqual([7]);
  });

  it("범위 밖 index는 버림, 아무것도 없으면 빈 배열", () => {
    expect(resolveDeleteTargetRows({ ...base, activeRow: 10 })).toEqual([]);
    expect(resolveDeleteTargetRows({ ...base, selectedRows: [9, 12] })).toEqual([9]);
    expect(resolveDeleteTargetRows(base)).toEqual([]);
  });
});

describe("formatDeleteTargetLabel", () => {
  it("한 행 / 연속 / 띄엄띄엄", () => {
    expect(formatDeleteTargetLabel([])).toBeNull();
    expect(formatDeleteTargetLabel([2])).toBe("row 3");
    expect(formatDeleteTargetLabel([3, 1, 2])).toBe("rows 2–4");
    expect(formatDeleteTargetLabel([0, 2])).toBe("2 rows");
  });
});
