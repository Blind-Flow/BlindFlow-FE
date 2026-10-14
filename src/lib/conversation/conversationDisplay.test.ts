import { describe, expect, it } from "vitest";
import {
  buildConversationMessageRows,
  formatConversationListTime,
  sydneyTodayKey,
} from "./conversationDisplay";
import type { ConversationMessageResponse } from "@/types/conversation";

function msg(
  id: number,
  authorType: "CLIENT" | "OFFICE",
  authorName: string,
  createdAt: string
): ConversationMessageResponse {
  return { id, authorType, authorName, content: `m${id}`, createdAt };
}

describe("buildConversationMessageRows", () => {
  const messages = [
    msg(1, "CLIENT", "Amy", "2026-10-08T09:05:00"),
    msg(2, "CLIENT", "Amy", "2026-10-08T09:06:00"),
    msg(3, "CLIENT", "Ben", "2026-10-08T09:07:00"), // 같은 회사 다른 User
    msg(4, "OFFICE", "Office Kim", "2026-10-08T10:00:00"),
    msg(5, "OFFICE", "Office Kim", "2026-10-09T08:00:00"), // 날짜 바뀜
  ];

  it("Client 화면: CLIENT 메시지는 작성자가 달라도 모두 mine", () => {
    const rows = buildConversationMessageRows(messages, "CLIENT");
    expect(rows.map((r) => r.mine)).toEqual([true, true, true, false, false]);
  });

  it("Office 화면: OFFICE 메시지가 mine", () => {
    const rows = buildConversationMessageRows(messages, "OFFICE");
    expect(rows.map((r) => r.mine)).toEqual([false, false, false, true, true]);
  });

  it("날짜가 바뀌는 첫 메시지에만 날짜 구분선", () => {
    const rows = buildConversationMessageRows(messages, "CLIENT");
    expect(rows.map((r) => r.dayLabel !== null)).toEqual([true, false, false, false, true]);
  });

  it("작성자나 날짜가 바뀔 때만 이름 표시", () => {
    const rows = buildConversationMessageRows(messages, "CLIENT");
    expect(rows.map((r) => r.showAuthor)).toEqual([true, false, true, true, true]);
  });

  it("시각은 HH:mm", () => {
    const rows = buildConversationMessageRows(messages, "CLIENT");
    expect(rows[0].time).toBe("09:05");
  });
});

describe("formatConversationListTime", () => {
  it("오늘이면 시각만, 아니면 날짜", () => {
    expect(formatConversationListTime("2026-10-09T14:30:00", "2026-10-09")).toBe("14:30");
    expect(formatConversationListTime("2026-10-08T14:30:00", "2026-10-09")).toBe("8 Oct 2026");
  });

  it("sydneyTodayKey는 Sydney 날짜 (UTC 2026-10-08 20:00 = Sydney 10-09 07:00)", () => {
    expect(sydneyTodayKey(new Date("2026-10-08T20:00:00Z"))).toBe("2026-10-09");
  });
});
