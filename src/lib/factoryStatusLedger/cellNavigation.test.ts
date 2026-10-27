import { describe, expect, it } from "vitest";
import { nextCellPosition, scrollToReveal } from "./cellNavigation";

const bounds = { rowCount: 100, colCount: 10, pageRows: 20 };
const key = (k: string, mods: { shiftKey?: boolean; ctrlKey?: boolean } = {}) => ({
  key: k,
  shiftKey: mods.shiftKey ?? false,
  ctrlKey: mods.ctrlKey ?? false,
});

describe("nextCellPosition", () => {
  it("방향키는 한 칸, 가장자리에서 멈춤", () => {
    expect(nextCellPosition({ row: 5, col: 5 }, key("ArrowDown"), bounds)).toEqual({ row: 6, col: 5 });
    expect(nextCellPosition({ row: 0, col: 5 }, key("ArrowUp"), bounds)).toEqual({ row: 0, col: 5 });
    expect(nextCellPosition({ row: 5, col: 9 }, key("ArrowRight"), bounds)).toEqual({ row: 5, col: 9 });
  });

  it("Ctrl+방향키는 끝까지", () => {
    expect(nextCellPosition({ row: 5, col: 5 }, key("ArrowDown", { ctrlKey: true }), bounds)).toEqual({ row: 99, col: 5 });
    expect(nextCellPosition({ row: 5, col: 5 }, key("ArrowLeft", { ctrlKey: true }), bounds)).toEqual({ row: 5, col: 0 });
  });

  it("Tab은 오른쪽, Shift+Tab은 왼쪽, 행 끝에서 다음 행으로 넘어가지 않음", () => {
    expect(nextCellPosition({ row: 5, col: 5 }, key("Tab"), bounds)).toEqual({ row: 5, col: 6 });
    expect(nextCellPosition({ row: 5, col: 5 }, key("Tab", { shiftKey: true }), bounds)).toEqual({ row: 5, col: 4 });
    expect(nextCellPosition({ row: 5, col: 9 }, key("Tab"), bounds)).toEqual({ row: 5, col: 9 });
  });

  it("Home/End, Ctrl+Home/End, PageUp/PageDown", () => {
    expect(nextCellPosition({ row: 5, col: 5 }, key("Home"), bounds)).toEqual({ row: 5, col: 0 });
    expect(nextCellPosition({ row: 5, col: 5 }, key("End", { ctrlKey: true }), bounds)).toEqual({ row: 99, col: 9 });
    expect(nextCellPosition({ row: 5, col: 5 }, key("PageDown"), bounds)).toEqual({ row: 25, col: 5 });
    expect(nextCellPosition({ row: 5, col: 5 }, key("PageUp"), bounds)).toEqual({ row: 0, col: 5 });
  });

  it("이동 키가 아니거나 빈 표면 null", () => {
    expect(nextCellPosition({ row: 0, col: 0 }, key("a"), bounds)).toBeNull();
    expect(nextCellPosition({ row: 0, col: 0 }, key("ArrowDown"), { ...bounds, rowCount: 0 })).toBeNull();
  });
});

describe("scrollToReveal", () => {
  it("이미 보이면 그대로", () => {
    expect(scrollToReveal(200, 226, 100, 400, 56)).toBe(100);
  });
  it("고정 영역에 가리면 그만큼 위로", () => {
    expect(scrollToReveal(120, 146, 100, 400, 56)).toBe(64);
  });
  it("아래로 벗어나면 끝이 맞게", () => {
    expect(scrollToReveal(500, 526, 100, 400, 56)).toBe(126);
  });
});
