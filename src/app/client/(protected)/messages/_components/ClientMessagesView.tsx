"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useClientConversationBadge } from "@/app/client/_components/ClientConversationBadgeProvider";
import { ConversationView } from "@/components/conversation/ConversationView";
import type { ConversationComposerHandle } from "@/components/conversation/ConversationComposer";
import { CONVERSATION_ENABLED } from "@/constants/conversation";
import { useConversationMessages } from "@/hooks/useConversationMessages";
import {
  getClientConversationMessages,
  postClientConversationMessage,
} from "@/lib/api/clientConversation";
import { getMyFactoryStatus } from "@/lib/api/clientFactoryStatus";
import {
  appendJobNoBeforeCaret,
  buildConversationJobOptions,
  type ConversationJobOption,
} from "@/lib/conversation/conversationJobNo";
import { ClientJobNoPicker } from "./ClientJobNoPicker";

/** 우리 회사 방은 하나라 고정값 */
const CLIENT_ROOM_KEY = "client";

/** 헤더 아래부터 화면 끝까지 대화창을 채우려고 헤더 높이를 잼 */
function useClientHeaderHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const header = document.getElementById("client-portal-header");
    if (!header) return;
    const update = () => setHeight(header.getBoundingClientRect().height);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);
  return height;
}

export function ClientMessagesView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // 행 Ask로 들어오면 ?job=W08-85 → 입력창에 "W08-85 " 미리 채움(처음 한 번만)
  const [initialText] = useState(() => {
    const job = searchParams.get("job")?.trim();
    return job ? `${job} ` : "";
  });
  const headerHeight = useClientHeaderHeight();
  const { refresh: refreshBadge } = useClientConversationBadge();
  const composerRef = useRef<ConversationComposerHandle>(null);

  const [jobOptions, setJobOptions] = useState<ConversationJobOption[]>([]);
  const [jobOptionsLoading, setJobOptionsLoading] = useState(true);

  // 새로고침해도 다시 채워지지 않게 주소에서 ?job= 제거
  useEffect(() => {
    if (searchParams.has("job")) router.replace("/client/messages");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!CONVERSATION_ENABLED) return;
    let cancelled = false;
    getMyFactoryStatus()
      .then((data) => {
        if (!cancelled) setJobOptions(buildConversationJobOptions(data?.items ?? []));
      })
      // 자동완성은 보조 기능이라 실패해도 대화는 그대로 씀
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setJobOptionsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const knownJobNos = useMemo(
    () => new Set(jobOptions.map((o) => o.jobNo.toUpperCase())),
    [jobOptions]
  );

  const conversation = useConversationMessages({
    roomKey: CONVERSATION_ENABLED ? CLIENT_ROOM_KEY : null,
    fetchPage: getClientConversationMessages,
    postMessage: postClientConversationMessage,
    onMarkedRead: refreshBadge,
  });

  if (!CONVERSATION_ENABLED) {
    return (
      <p className="mx-auto max-w-lg px-4 py-10 text-center text-sm text-slate-500">
        Messages are not available yet.
      </p>
    );
  }

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-10 flex justify-center bg-slate-50"
      style={{ top: headerHeight }}
    >
      <div className="flex w-full max-w-lg flex-col bg-white sm:border-x sm:border-slate-200">
        <div className="border-b border-slate-200 px-4 py-2.5">
          <h1 className="text-sm font-semibold text-slate-900">Messages with World Blinds</h1>
          <p className="text-xs text-slate-500">Ask us anything about your jobs.</p>
        </div>
        <ConversationView
          conversation={conversation}
          viewerType="CLIENT"
          emptyText="No messages yet. Send us a message to get started."
          initialText={initialText}
          composerRef={composerRef}
          composerAccessory={
            <ClientJobNoPicker
              options={jobOptions}
              loading={jobOptionsLoading}
              onPick={(jobNo) =>
                composerRef.current?.editBeforeCaret((before) =>
                  appendJobNoBeforeCaret(before, jobNo, knownJobNos)
                )
              }
            />
          }
        />
      </div>
    </div>
  );
}
