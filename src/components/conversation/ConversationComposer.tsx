"use client";

import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from "react";
import { Loader2, SendHorizontal } from "lucide-react";
import { CONVERSATION_CONTENT_MAX_LENGTH } from "@/constants/conversation";
import { formatConversationError } from "@/lib/conversation/conversationErrors";

/** 이 글자 수를 넘으면 남은 글자 수 표시 */
const COUNTER_THRESHOLD = CONVERSATION_CONTENT_MAX_LENGTH - 200;
/** 입력창 최대 높이(약 5줄), 넘으면 스크롤 */
const MAX_TEXTAREA_HEIGHT_PX = 120;

export interface ConversationComposerHandle {
  /**
   * 커서 위치 편집(+ JOB# 자동완성용). 커서 앞 글자를 받아 바꿀 글자를 돌려주면,
   * 커서 뒤 글자는 그대로 두고 커서를 바뀐 글자 끝에 두고 입력창에 포커스
   */
  editBeforeCaret: (edit: (before: string) => string) => void;
}

export function ConversationComposer({
  onSend,
  initialText = "",
  placeholder = "Type a message",
  accessory,
  composerRef,
}: {
  /** 실패하면 throw — 입력 내용은 유지하고 에러를 보여줌 */
  onSend: (content: string) => Promise<void>;
  /** 처음 열 때 미리 채울 글자(행 Ask: "W08-85 ") */
  initialText?: string;
  placeholder?: string;
  /** 입력창 왼쪽 버튼 자리(+ JOB#) */
  accessory?: ReactNode;
  composerRef?: Ref<ConversationComposerHandle>;
}) {
  const [text, setText] = useState(initialText);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // 줄 수에 맞춰 높이 조절
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_TEXTAREA_HEIGHT_PX)}px`;
  }, [text]);

  // 미리 채운 글자가 있으면 끝에 커서
  useEffect(() => {
    const el = textareaRef.current;
    if (!el || !initialText) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useImperativeHandle(composerRef, () => ({
    editBeforeCaret: (edit: (before: string) => string) => {
      const el = textareaRef.current;
      const start = el?.selectionStart ?? text.length;
      const end = el?.selectionEnd ?? text.length;
      const before = edit(text.slice(0, start));
      setText(before + text.slice(end));
      const caret = before.length;
      requestAnimationFrame(() => {
        el?.focus();
        el?.setSelectionRange(caret, caret);
      });
    },
  }), [text]);

  const trimmed = text.trim();
  const overLimit = text.length > CONVERSATION_CONTENT_MAX_LENGTH;
  const canSend = trimmed.length > 0 && !overLimit && !sending;

  const submit = async () => {
    if (!canSend) return;
    setSending(true);
    setError(null);
    try {
      await onSend(trimmed);
      setText("");
    } catch (err) {
      setError(formatConversationError(err, "Failed to send. Please try again."));
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.shiftKey) return;
    // 한글 조합 중 Enter는 글자 확정용
    if (e.nativeEvent.isComposing) return;
    // 터치 기기는 Enter = 줄바꿈, 전송은 버튼으로만
    if (window.matchMedia("(pointer: coarse)").matches) return;
    e.preventDefault();
    void submit();
  };

  return (
    <div className="border-t border-slate-200 bg-white px-3 py-2">
      {error ? (
        <p className="mb-2 rounded-lg bg-red-50 px-3 py-1.5 text-xs text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex items-end gap-2">
        {accessory}
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          rows={1}
          aria-label="Message"
          className="min-h-[40px] flex-1 resize-none rounded-xl border border-slate-200 px-3 py-2 text-sm leading-snug outline-none focus:border-[#0070ba] focus:ring-1 focus:ring-[#0070ba]"
        />
        <button
          type="button"
          onClick={() => void submit()}
          disabled={!canSend}
          aria-label="Send"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0070ba] text-white disabled:opacity-40"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <SendHorizontal className="h-4 w-4" />}
        </button>
      </div>
      {text.length > COUNTER_THRESHOLD ? (
        <p className={`mt-1 text-right text-[11px] ${overLimit ? "text-red-600" : "text-slate-400"}`}>
          {text.length} / {CONVERSATION_CONTENT_MAX_LENGTH}
        </p>
      ) : null}
    </div>
  );
}
