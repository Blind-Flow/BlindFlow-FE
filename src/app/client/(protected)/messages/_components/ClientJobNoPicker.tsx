"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import {
  filterConversationJobOptions,
  type ConversationJobOption,
} from "@/lib/conversation/conversationJobNo";
import type { FactoryJobStatus } from "@/types/factoryStatus";

/** 목록이 길면 앞부분만 그리고 검색으로 좁히게 함 */
const MAX_VISIBLE_OPTIONS = 50;

const STATUS_LABEL: Record<FactoryJobStatus, string> = {
  READY: "Ready for pickup",
  IN_PROGRESS: "In progress",
  HOLD_CANCELLED: "Hold / Cancelled",
  UNKNOWN: "Checking",
  PICKED_UP: "Picked up",
};

/**
 * 입력창 옆 `+ JOB#` 버튼. Factory Status 목록에서 골라 입력창에 JOB# 글자를 넣음(저장은 안 함).
 */
export function ClientJobNoPicker({
  options,
  loading,
  onPick,
}: {
  options: ConversationJobOption[];
  loading: boolean;
  onPick: (jobNo: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => filterConversationJobOptions(options, query), [options, query]);

  // 바깥 클릭·Esc로 닫기
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const pick = (jobNo: string) => {
    onPick(jobNo);
    setOpen(false);
    setQuery("");
  };

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex h-10 items-center rounded-xl border border-slate-200 px-2.5 text-xs font-semibold text-[#0070ba] hover:bg-slate-50"
      >
        + JOB#
      </button>

      {open ? (
        <div className="absolute bottom-12 left-0 z-30 w-[min(28rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2">
            <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search JOB#"
              aria-label="Search JOB#"
              className="min-w-0 flex-1 text-sm outline-none"
            />
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="rounded p-1 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <ul className="max-h-72 overflow-y-auto py-1">
            {loading ? (
              <li className="flex justify-center py-6">
                <Loader2 className="h-4 w-4 animate-spin text-slate-400" aria-label="Loading" />
              </li>
            ) : filtered.length === 0 ? (
              <li className="px-3 py-6 text-center text-sm text-slate-400">No matching JOB#</li>
            ) : (
              filtered.slice(0, MAX_VISIBLE_OPTIONS).map((option) => (
                <li key={option.jobNo}>
                  <button
                    type="button"
                    onClick={() => pick(option.jobNo)}
                    className="w-full px-3 py-2 text-left hover:bg-slate-50"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-slate-900">
                        {option.jobNo}
                        {option.wNumbers.length > 0 ? (
                          <span className="font-normal text-slate-400"> · {option.wNumbers.join(", ")}</span>
                        ) : null}
                      </span>
                      <span className="shrink-0 text-[11px] text-slate-500">
                        {option.statuses.map((s) => STATUS_LABEL[s]).join(" · ")}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-slate-500">{option.details}</span>
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
