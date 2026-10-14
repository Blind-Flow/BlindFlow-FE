import { describe, expect, it, vi } from "vitest";
import {
  EMPTY_CONVERSATION_TIMELINE,
  applyFetchedConversationPage,
  applySentConversationMessage,
  fetchNewerConversationMessages,
  mergeConversationMessages,
  oldestConversationMessageId,
  type ConversationTimeline,
} from "./conversationTimeline";
import type {
  ConversationMessageListResponse,
  ConversationMessageResponse,
} from "@/types/conversation";

function msg(id: number, authorType: "CLIENT" | "OFFICE" = "CLIENT", content = `m${id}`): ConversationMessageResponse {
  return { id, authorType, authorName: authorType === "CLIENT" ? "Client" : "Office", content, createdAt: "2026-10-09T10:00:00" };
}

function page(ids: number[], hasMore = false): ConversationMessageListResponse {
  return { messages: ids.map((id) => msg(id)), hasMore };
}

function ids(timeline: ConversationTimeline): number[] {
  return timeline.messages.map((m) => m.id);
}

describe("mergeConversationMessages", () => {
  it("id 기준으로 중복을 제거하고 오름차순 정렬한다", () => {
    const merged = mergeConversationMessages([msg(1), msg(3)], [msg(5), msg(2), msg(3)]);
    expect(merged.map((m) => m.id)).toEqual([1, 2, 3, 5]);
  });

  it("같은 id는 나중에 받은 것으로 바꾼다", () => {
    const merged = mergeConversationMessages([msg(1, "CLIENT", "old")], [msg(1, "CLIENT", "new")]);
    expect(merged).toHaveLength(1);
    expect(merged[0].content).toBe("new");
  });
});

describe("applyFetchedConversationPage", () => {
  it("최신 조회: lastFetchedId = 받은 최대 id, hasOlder = hasMore", () => {
    const next = applyFetchedConversationPage(EMPTY_CONVERSATION_TIMELINE, page([8, 9, 10], true), "latest");
    expect(ids(next)).toEqual([8, 9, 10]);
    expect(next.lastFetchedId).toBe(10);
    expect(next.hasOlder).toBe(true);
  });

  it("빈 방 최신 조회: lastFetchedId는 null 그대로", () => {
    const next = applyFetchedConversationPage(EMPTY_CONVERSATION_TIMELINE, page([]), "latest");
    expect(next.lastFetchedId).toBeNull();
    expect(next.hasOlder).toBe(false);
  });

  it("이전 메시지(beforeId): 앞에 붙고 hasOlder만 바뀌며 lastFetchedId는 그대로", () => {
    const start = applyFetchedConversationPage(EMPTY_CONVERSATION_TIMELINE, page([8, 9, 10], true), "latest");
    const next = applyFetchedConversationPage(start, page([5, 6, 7], false), "older");
    expect(ids(next)).toEqual([5, 6, 7, 8, 9, 10]);
    expect(next.lastFetchedId).toBe(10);
    expect(next.hasOlder).toBe(false);
  });

  it("새 메시지(afterId): hasMore는 새로운 쪽 기준이라 hasOlder를 건드리지 않는다", () => {
    const start = applyFetchedConversationPage(EMPTY_CONVERSATION_TIMELINE, page([8, 9, 10], true), "latest");
    const next = applyFetchedConversationPage(start, page([11], false), "newer");
    expect(next.lastFetchedId).toBe(11);
    expect(next.hasOlder).toBe(true);
  });
});

describe("applySentConversationMessage", () => {
  it("내가 보낸 메시지는 목록에 붙지만 lastFetchedId는 올리지 않는다", () => {
    const start = applyFetchedConversationPage(EMPTY_CONVERSATION_TIMELINE, page([8]), "latest");
    const next = applySentConversationMessage(start, msg(10));
    expect(ids(next)).toEqual([8, 10]);
    expect(next.lastFetchedId).toBe(8);
  });

  it("전송 직후 동기화: 그 사이 온 상대 메시지(id 9)가 내 메시지(id 10) 위 제자리에 들어간다", () => {
    const start = applyFetchedConversationPage(EMPTY_CONVERSATION_TIMELINE, page([8]), "latest");
    const sent = applySentConversationMessage(start, msg(10));
    // afterId = lastFetchedId(8)로 조회했으니 9도 받음. POST id(10)를 afterId로 썼다면 9를 놓쳤을 것
    expect(sent.lastFetchedId).toBe(8);
    const synced = applyFetchedConversationPage(
      sent,
      { messages: [msg(9, "OFFICE"), msg(10)], hasMore: false },
      "newer"
    );
    expect(ids(synced)).toEqual([8, 9, 10]);
    expect(synced.lastFetchedId).toBe(10);
  });
});

describe("oldestConversationMessageId", () => {
  it("가장 작은 id, 비어 있으면 null", () => {
    expect(oldestConversationMessageId(EMPTY_CONVERSATION_TIMELINE)).toBeNull();
    const t = applyFetchedConversationPage(EMPTY_CONVERSATION_TIMELINE, page([4, 5]), "latest");
    expect(oldestConversationMessageId(t)).toBe(4);
  });
});

describe("fetchNewerConversationMessages", () => {
  it("hasMore면 방금 받은 최대 id로 이어서 조회하고, false가 되면 멈춘다", async () => {
    const fetchAfter = vi
      .fn<(afterId: number) => Promise<ConversationMessageListResponse>>()
      .mockResolvedValueOnce(page([11, 12], true))
      .mockResolvedValueOnce(page([13], false));
    const result = await fetchNewerConversationMessages(fetchAfter, 10, 10);
    expect(fetchAfter.mock.calls.map((c) => c[0])).toEqual([10, 12]);
    expect(result.messages.map((m) => m.id)).toEqual([11, 12, 13]);
    expect(result.hasMore).toBe(false);
  });

  it("maxRounds에 걸리면 받은 것까지 돌려주고 hasMore=true", async () => {
    const fetchAfter = vi
      .fn<(afterId: number) => Promise<ConversationMessageListResponse>>()
      .mockResolvedValueOnce(page([11], true))
      .mockResolvedValueOnce(page([12], true));
    const result = await fetchNewerConversationMessages(fetchAfter, 10, 2);
    expect(fetchAfter).toHaveBeenCalledTimes(2);
    expect(result.messages.map((m) => m.id)).toEqual([11, 12]);
    expect(result.hasMore).toBe(true);
  });

  it("빈 페이지인데 hasMore=true면 같은 요청을 반복하지 않고 멈춘다", async () => {
    const fetchAfter = vi
      .fn<(afterId: number) => Promise<ConversationMessageListResponse>>()
      .mockResolvedValue(page([], true));
    const result = await fetchNewerConversationMessages(fetchAfter, 10, 10);
    expect(fetchAfter).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ messages: [], hasMore: false });
  });
});
