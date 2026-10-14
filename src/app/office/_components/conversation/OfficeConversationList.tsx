"use client";

import { useEffect, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { WORLD_BLINDS_CLIENT_ID } from "@/constants/worldBlindsClient";
import { searchClients } from "@/lib/api/clients";
import { getOfficeConversations } from "@/lib/api/officeConversations";
import { formatConversationError } from "@/lib/conversation/conversationErrors";
import {
  formatConversationListTime,
  sydneyTodayKey,
} from "@/lib/conversation/conversationDisplay";
import type { ClientResponse } from "@/types/client";
import type { OfficeConversationListItemResponse } from "@/types/conversation";

const PAGE_SIZE = 30;
const CLIENT_SEARCH_SIZE = 20;
const CLIENT_SEARCH_DEBOUNCE_MS = 250;

/**
 * 위젯 목록 화면.
 * - 검색어 없음: 대화방 목록(last_message_at desc)
 * - 검색어 있음: Client 검색 결과 → 누르면 그 방 열기(방이 없으면 첫 메시지 때 생김 = 새 대화 시작)
 */
export function OfficeConversationList({
  refreshKey,
  onOpenRoom,
}: {
  /** WS 알림·읽음 처리 때 올라감 → 목록 다시 조회 */
  refreshKey: number;
  onOpenRoom: (clientId: number, clientName: string) => void;
}) {
  const [query, setQuery] = useState("");
  const searching = query.trim() !== "";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2">
        <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search clients to start a chat"
          aria-label="Search clients"
          className="min-w-0 flex-1 text-sm outline-none"
        />
      </div>
      {searching ? (
        <ClientSearchResults query={query.trim()} onOpenRoom={onOpenRoom} />
      ) : (
        <ConversationRooms refreshKey={refreshKey} onOpenRoom={onOpenRoom} />
      )}
    </div>
  );
}

function ConversationRooms({
  refreshKey,
  onOpenRoom,
}: {
  refreshKey: number;
  onOpenRoom: (clientId: number, clientName: string) => void;
}) {
  const [rooms, setRooms] = useState<OfficeConversationListItemResponse[]>([]);
  const [pageCount, setPageCount] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const todayKey = sydneyTodayKey();

  // 다시 조회할 때는 지금까지 펼친 페이지 수만큼 한 번에 받음(순서가 바뀌어도 중복·누락 없게)
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getOfficeConversations({ page: 0, size: Math.min(PAGE_SIZE * pageCount, 100) })
      .then((res) => {
        if (cancelled) return;
        setRooms(res.content);
        setHasMore(!res.last);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(formatConversationError(err, "Failed to load conversations."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey, pageCount]);

  if (loading && rooms.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-slate-400" aria-label="Loading" />
      </div>
    );
  }
  if (error && rooms.length === 0) {
    return <p className="px-4 py-10 text-center text-sm text-red-600">{error}</p>;
  }
  if (rooms.length === 0) {
    return (
      <p className="px-6 py-10 text-center text-sm text-slate-400">
        No conversations yet. Search a client above to start one.
      </p>
    );
  }

  return (
    <ul className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto">
      {rooms.map((room) => (
        <li key={room.clientId}>
          <button
            type="button"
            onClick={() => onOpenRoom(room.clientId, room.clientName)}
            className="w-full px-3 py-2.5 text-left hover:bg-slate-50"
          >
            <span className="flex items-center justify-between gap-2">
              <span className={`truncate text-sm ${room.unreadCount > 0 ? "font-bold" : "font-semibold"} text-slate-900`}>
                {room.clientName}
              </span>
              <span className="shrink-0 text-[11px] text-slate-400">
                {formatConversationListTime(room.lastMessageAt, todayKey)}
              </span>
            </span>
            <span className="mt-0.5 flex items-center justify-between gap-2">
              <span className="truncate text-xs text-slate-500">{room.lastMessagePreview}</span>
              <span className="flex shrink-0 items-center gap-1">
                {room.lastMessageAuthorType === "CLIENT" ? (
                  // 마지막 메시지가 Client 것 = 읽었어도 아직 답장 안 함
                  <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                    Awaiting reply
                  </span>
                ) : null}
                {room.unreadCount > 0 ? (
                  <span className="flex min-h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-[#0070ba] px-1 text-[10px] font-bold leading-none text-white">
                    {room.unreadCount > 99 ? "99+" : room.unreadCount}
                  </span>
                ) : null}
              </span>
            </span>
          </button>
        </li>
      ))}
      {hasMore ? (
        <li className="flex justify-center py-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => setPageCount((n) => n + 1)}
            className="rounded-full px-3 py-1 text-xs text-slate-500 hover:bg-slate-100 disabled:opacity-50"
          >
            {loading ? "Loading…" : "Load more"}
          </button>
        </li>
      ) : null}
    </ul>
  );
}

function ClientSearchResults({
  query,
  onOpenRoom,
}: {
  query: string;
  onOpenRoom: (clientId: number, clientName: string) => void;
}) {
  const [clients, setClients] = useState<ClientResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(() => {
      searchClients({ q: query, size: CLIENT_SEARCH_SIZE })
        .then((res) => {
          if (cancelled) return;
          // 비활성 Client, World Blinds 내부 Client(직원 소속)는 대화 상대가 아님
          setClients(res.content.filter((c) => c.isActive && c.clientId !== WORLD_BLINDS_CLIENT_ID));
          setError(null);
        })
        .catch((err: unknown) => {
          if (!cancelled) setError(formatConversationError(err, "Failed to search clients."));
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, CLIENT_SEARCH_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-slate-400" aria-label="Loading" />
      </div>
    );
  }
  if (error) {
    return <p className="px-4 py-10 text-center text-sm text-red-600">{error}</p>;
  }
  if (clients.length === 0) {
    return <p className="px-4 py-10 text-center text-sm text-slate-400">No matching clients</p>;
  }

  return (
    <ul className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto">
      {clients.map((client) => (
        <li key={client.clientId}>
          <button
            type="button"
            onClick={() => onOpenRoom(client.clientId, client.name)}
            className="w-full px-3 py-2.5 text-left hover:bg-slate-50"
          >
            <span className="block truncate text-sm font-semibold text-slate-900">{client.name}</span>
            <span className="block text-xs text-slate-400">{client.code}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
