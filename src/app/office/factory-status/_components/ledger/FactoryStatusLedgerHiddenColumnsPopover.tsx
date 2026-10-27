"use client";

import { useEffect, useRef, useState } from "react";
import { EyeOff } from "lucide-react";

import type { FactoryStatusColumn } from "@/types/factoryStatusLedger";

/**
 * 탭 줄의 [Hidden columns (n)] 버튼 + 목록(#358 F3 작업 4) — 쓰기 권한자, 숨긴 컬럼이 있을 때만.
 * [Show] = 숨김 해제(값은 숨겨 둔 동안에도 DB에 남아 있어 그대로 다시 보인다). 위치는 숨기기 전 자리.
 */
export function FactoryStatusLedgerHiddenColumnsPopover({
  columns,
  onShow,
}: {
  columns: FactoryStatusColumn[];
  onShow: (columnId: number) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const hidden = columns.filter((c) => c.hidden).sort((a, b) => a.sortOrder - b.sortOrder);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  // 마지막 하나를 다시 보이면 버튼째 사라진다
  if (hidden.length === 0) return null;

  const show = async (columnId: number) => {
    setBusyId(columnId);
    await onShow(columnId);
    setBusyId(null);
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
      >
        <EyeOff className="h-4 w-4" aria-hidden />
        Hidden columns ({hidden.length})
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Hidden columns"
          className="absolute right-0 z-40 mt-1 max-h-80 w-72 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 text-sm text-slate-700 shadow-lg"
        >
          {hidden.map((column) => (
            <div key={column.columnId} className="flex items-center gap-2 px-3 py-1.5">
              <span className="min-w-0 flex-1 truncate">
                {column.groupLabel && <span className="text-slate-400">{column.groupLabel} · </span>}
                <span className="font-medium">{column.label}</span>
              </span>
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => void show(column.columnId)}
                className="rounded-md border border-slate-300 px-2 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {busyId === column.columnId ? "Showing…" : "Show"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
