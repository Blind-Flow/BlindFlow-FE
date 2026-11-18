import { describe, expect, it } from "vitest";
import {
  pickNearestInDirection,
  textareaCaretAllowsLeave,
  textCaretAllowsLeave,
  type NavRect,
} from "./fieldNavigation";

const rect = (left: number, top: number, width = 100, height = 30): NavRect => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
});

describe("pickNearestInDirection", () => {
  // Identification 블록 흉내: [JobNo][OrderNo] / [Client 전체폭] / [Ref jobs 전체폭], 오른쪽에 다음 블록 [Category]
  const jobNo = rect(0, 0);
  const orderNo = rect(110, 0);
  const client = rect(0, 40, 210);
  const refJobs = rect(0, 80, 210);
  const category = rect(230, 0);
  const pickup = rect(230, 40);
  const all = [jobNo, orderNo, client, refJobs, category, pickup];
  const pick = (from: NavRect, dir: Parameters<typeof pickNearestInDirection>[2]) => {
    const others = all.filter((r) => r !== from);
    const i = pickNearestInDirection(from, others, dir);
    return i < 0 ? null : others[i];
  };

  it("아래: 겹치는 칸 우선", () => {
    expect(pick(jobNo, "down")).toBe(client);
    expect(pick(orderNo, "down")).toBe(client);
    expect(pick(client, "down")).toBe(refJobs);
  });

  it("위", () => {
    expect(pick(client, "up")).toBe(jobNo);
    expect(pick(jobNo, "up")).toBeNull();
  });

  it("오른쪽/왼쪽: 같은 줄 우선, 다음 블록으로 넘어감", () => {
    expect(pick(jobNo, "right")).toBe(orderNo);
    expect(pick(orderNo, "right")).toBe(category);
    expect(pick(client, "right")).toBe(pickup);
    expect(pick(category, "left")).toBe(orderNo);
    expect(pick(jobNo, "left")).toBeNull();
  });
});

describe("textCaretAllowsLeave", () => {
  it("빈 칸은 양쪽 다 나감", () => {
    expect(textCaretAllowsLeave("left", "", 0, 0)).toBe(true);
    expect(textCaretAllowsLeave("right", "", 0, 0)).toBe(true);
  });

  it("caret이 끝에 있을 때만", () => {
    expect(textCaretAllowsLeave("left", "abc", 0, 0)).toBe(true);
    expect(textCaretAllowsLeave("left", "abc", 1, 1)).toBe(false);
    expect(textCaretAllowsLeave("right", "abc", 3, 3)).toBe(true);
    expect(textCaretAllowsLeave("right", "abc", 2, 2)).toBe(false);
  });

  it("전체 선택이면 양쪽 다 나감, 부분 선택이면 안 나감", () => {
    expect(textCaretAllowsLeave("left", "abc", 0, 3)).toBe(true);
    expect(textCaretAllowsLeave("right", "abc", 0, 3)).toBe(true);
    expect(textCaretAllowsLeave("right", "abc", 1, 3)).toBe(false);
    expect(textCaretAllowsLeave("left", "abc", 0, 2)).toBe(false);
  });

  it("selection을 못 읽으면 나감", () => {
    expect(textCaretAllowsLeave("left", "12", null, null)).toBe(true);
  });
});

describe("textareaCaretAllowsLeave", () => {
  const text = "line1\nline2\nline3";
  it("첫 줄에서만 위로, 마지막 줄에서만 아래로", () => {
    expect(textareaCaretAllowsLeave("up", text, 2, 2)).toBe(true);
    expect(textareaCaretAllowsLeave("up", text, 8, 8)).toBe(false);
    expect(textareaCaretAllowsLeave("down", text, 14, 14)).toBe(true);
    expect(textareaCaretAllowsLeave("down", text, 8, 8)).toBe(false);
  });
});
