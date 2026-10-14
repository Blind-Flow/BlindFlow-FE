import { describe, expect, it } from "vitest";
import { buildConversationMessagesQuery } from "./conversationQuery";

describe("buildConversationMessagesQuery", () => {
  it("파라미터가 없으면 빈 문자열", () => {
    expect(buildConversationMessagesQuery()).toBe("");
    expect(buildConversationMessagesQuery({})).toBe("");
  });

  it("값이 있는 것만 붙인다", () => {
    expect(buildConversationMessagesQuery({ afterId: 12, size: 30 })).toBe("?afterId=12&size=30");
    expect(buildConversationMessagesQuery({ beforeId: 5 })).toBe("?beforeId=5");
  });

  it("beforeId와 afterId를 같이 쓰면 에러", () => {
    expect(() => buildConversationMessagesQuery({ beforeId: 1, afterId: 2 })).toThrow();
  });
});
