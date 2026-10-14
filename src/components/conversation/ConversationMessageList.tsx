"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, Loader2 } from "lucide-react";
import { buildConversationMessageRows } from "@/lib/conversation/conversationDisplay";
import type {
  ConversationAuthorType,
  ConversationMessageResponse,
} from "@/types/conversation";

/** 이 거리 안이면 "맨 아래에 있음"으로 보고 새 메시지가 오면 따라 내려감 */
const NEAR_BOTTOM_PX = 80;
/** 위로 이만큼 남으면 이전 메시지 자동 조회 */
const NEAR_TOP_PX = 48;

export function ConversationMessageList({
  messages,
  viewerType,
  hasOlder,
  isLoadingOlder,
  onLoadOlder,
  emptyText,
}: {
  messages: ConversationMessageResponse[];
  viewerType: ConversationAuthorType;
  hasOlder: boolean;
  isLoadingOlder: boolean;
  onLoadOlder: () => void;
  emptyText: string;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  // 직전 렌더 기준 정보 — 앞에 붙었는지(이전 메시지) / 뒤에 붙었는지(새 메시지) 판단용
  const prevRef = useRef<{ firstId: number | null; lastId: number | null; scrollHeight: number }>({
    firstId: null,
    lastId: null,
    scrollHeight: 0,
  });
  const nearBottomRef = useRef(true);
  const [showNewPill, setShowNewPill] = useState(false);

  const rows = useMemo(
    () => buildConversationMessageRows(messages, viewerType),
    [messages, viewerType]
  );

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const prev = prevRef.current;
    const firstId = messages.length > 0 ? messages[0].id : null;
    const last = messages.length > 0 ? messages[messages.length - 1] : null;
    const lastId = last?.id ?? null;

    if (prev.lastId === null && lastId !== null) {
      // 첫 표시 → 맨 아래로
      el.scrollTop = el.scrollHeight;
    } else if (firstId !== null && prev.firstId !== null && firstId < prev.firstId) {
      // 이전 메시지가 앞에 붙음 → 보던 위치 유지
      el.scrollTop += el.scrollHeight - prev.scrollHeight;
    }
    if (lastId !== null && prev.lastId !== null && lastId > prev.lastId) {
      // 새 메시지가 뒤에 붙음 → 맨 아래에 있었거나 내가 보낸 거면 따라 내려가고, 아니면 알림 버튼
      if (nearBottomRef.current || last?.authorType === viewerType) {
        el.scrollTop = el.scrollHeight;
        setShowNewPill(false);
      } else {
        setShowNewPill(true);
      }
    }
    prevRef.current = { firstId, lastId, scrollHeight: el.scrollHeight };
  }, [messages, viewerType]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    nearBottomRef.current = distanceFromBottom <= NEAR_BOTTOM_PX;
    if (nearBottomRef.current) setShowNewPill(false);
    if (el.scrollTop <= NEAR_TOP_PX && hasOlder && !isLoadingOlder) onLoadOlder();
  };

  const scrollToBottom = () => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    setShowNewPill(false);
  };

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="h-full overflow-y-auto overscroll-contain bg-slate-50 px-3 py-3"
      >
        {hasOlder || isLoadingOlder ? (
          <div className="mb-2 flex justify-center">
            {isLoadingOlder ? (
              <Loader2 className="h-4 w-4 animate-spin text-slate-400" aria-label="Loading" />
            ) : (
              <button
                type="button"
                onClick={onLoadOlder}
                className="rounded-full px-3 py-1 text-xs text-slate-500 hover:bg-slate-200/60"
              >
                Load earlier messages
              </button>
            )}
          </div>
        ) : null}

        {rows.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-400">{emptyText}</p>
        ) : (
          <ul className="space-y-1">
            {rows.map((row) => (
              <li key={row.message.id}>
                {row.dayLabel ? (
                  <div className="my-3 flex justify-center">
                    <span className="rounded-full bg-slate-200/70 px-3 py-0.5 text-[11px] text-slate-600">
                      {row.dayLabel}
                    </span>
                  </div>
                ) : null}
                <div className={`flex flex-col ${row.mine ? "items-end" : "items-start"} ${row.showAuthor ? "mt-2" : ""}`}>
                  {row.showAuthor ? (
                    <span className="mb-0.5 px-1 text-[11px] text-slate-500">
                      {row.message.authorName}
                    </span>
                  ) : null}
                  <div className={`flex max-w-[85%] items-end gap-1.5 ${row.mine ? "flex-row-reverse" : ""}`}>
                    <p
                      className={`whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm leading-snug ${
                        row.mine
                          ? "rounded-br-md bg-[#0070ba] text-white"
                          : "rounded-bl-md bg-white text-slate-900 ring-1 ring-slate-200"
                      }`}
                    >
                      {row.message.content}
                    </p>
                    <span className="shrink-0 pb-0.5 text-[10px] text-slate-400">{row.time}</span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {showNewPill ? (
        <button
          type="button"
          onClick={scrollToBottom}
          className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-slate-800/90 px-3 py-1.5 text-xs font-medium text-white shadow"
        >
          <ArrowDown className="h-3.5 w-3.5" />
          New messages
        </button>
      ) : null}
    </div>
  );
}
