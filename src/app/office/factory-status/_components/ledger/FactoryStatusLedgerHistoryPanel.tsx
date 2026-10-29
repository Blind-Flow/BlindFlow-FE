"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, ChevronDown, ChevronRight } from "lucide-react";

import {
  describeRowEvent,
  formatLogDateTime,
  formatLogValue,
  logKind,
  parseDeletedRowSnapshot,
} from "@/lib/factoryStatusLedger/logs";
import type { FactoryStatusRowLog } from "@/types/factoryStatusLedger";
import type { LedgerHistoryState } from "./useLedgerHistory";

const BOTTOM_GAP = 16;

const CELL = "border-b border-r border-slate-200 px-2 py-1.5 align-top";

function EmptyValue() {
  return <span className="italic text-slate-400">(empty)</span>;
}

export function ChangeCell({ log }: { log: FactoryStatusRowLog }) {
  const oldText = formatLogValue(log.fieldName, log.oldValue);
  const newText = formatLogValue(log.fieldName, log.newValue);
  return (
    <span className="inline-flex flex-wrap items-start gap-x-1.5 gap-y-0.5">
      <span className="whitespace-pre-wrap break-words text-slate-500 line-through decoration-slate-400">
        {oldText ?? <EmptyValue />}
      </span>
      <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
      <span className="whitespace-pre-wrap break-words font-medium text-slate-900">
        {newText ?? <EmptyValue />}
      </span>
    </span>
  );
}

export function DeletedRowCell({
  log,
  expanded,
  onToggle,
}: {
  log: FactoryStatusRowLog;
  expanded: boolean;
  onToggle: () => void;
}) {
  const fields = expanded ? parseDeletedRowSnapshot(log.oldValue) : null;
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="inline-flex items-center gap-1 font-medium text-red-700 hover:underline"
      >
        {expanded ? (
          <ChevronDown className="h-3.5 w-3.5" aria-hidden />
        ) : (
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
        )}
        Row deleted — {expanded ? "hide" : "show"} deleted values
      </button>
      {expanded &&
        (fields ? (
          <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 rounded border border-slate-200 bg-slate-50 p-2 text-xs">
            {fields.map((field) => (
              <div key={field.label} className="contents">
                <dt className="font-medium text-slate-500">{field.label}</dt>
                <dd className="whitespace-pre-wrap break-words text-slate-800">
                  {field.value ?? <EmptyValue />}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          // JSON을 못 읽으면 원문 그대로
          <pre className="mt-1.5 whitespace-pre-wrap break-words rounded border border-slate-200 bg-slate-50 p-2 text-xs text-slate-800">
            {log.oldValue ?? "—"}
          </pre>
        ))}
    </div>
  );
}

/**
 * 장부 이력 타임라인 표(History 탭, #358 F1) — 장부 전체, 최신순, 50개씩 "Load more".
 * 상태·조회는 useLedgerHistory(장부 화면), 검색·필터 컨트롤은 탭 줄의 HistoryToolbar.
 * 동적 컬럼 변경은 BE가 내려주지 않는다(이력 정책).
 */
export function FactoryStatusLedgerHistoryPanel({ history }: { history: LedgerHistoryState }) {
  const { items, hasNext, loading, loadingMore, error, resetKey, loadMore } = history;
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set());
  const scrollRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => {
      const top = el.getBoundingClientRect().top;
      setHeight(Math.max(240, window.innerHeight - top - BOTTOM_GAP));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  // 새로 조회하면 맨 위로, 펼친 삭제 행은 접는다
  useEffect(() => {
    setExpanded(new Set());
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [resetKey]);

  const toggleExpanded = (logId: number) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(logId)) next.delete(logId);
      else next.add(logId);
      return next;
    });

  return (
    <div>
      {error && (
        <div className="mb-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {error}
        </div>
      )}

      <div
        ref={scrollRef}
        className="relative z-0 overflow-auto rounded-md border border-slate-300 bg-white"
        style={{ height: height ?? undefined }}
      >
        <table className="w-full min-w-[1200px] table-fixed border-separate border-spacing-0 text-xs text-slate-800">
          <colgroup>
            <col style={{ width: 120 }} />
            <col style={{ width: 130 }} />
            {/* JOB# — 메모가 붙은 긴 값(40자 안팎)까지 한 줄. Change는 남는 폭 */}
            <col style={{ width: 320 }} />
            {/* # — 'W07-74 FABRIC'·'W06-101 RW 2'(13자)까지 한 줄 */}
            <col style={{ width: 130 }} />
            <col style={{ width: 130 }} />
            <col />
          </colgroup>
          <thead>
            <tr>
              {["When", "By", "JOB#", "#", "Field", "Change"].map((label) => (
                <th
                  key={label}
                  className="sticky top-0 z-10 border-b border-r border-slate-300 bg-slate-100 px-2 py-1.5 text-left font-semibold"
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((log) => {
              const kind = logKind(log);
              return (
                <tr key={log.logId} className={kind === "deleted" ? "bg-red-50/60" : undefined}>
                  <td className={`${CELL} whitespace-nowrap tabular-nums`}>
                    {formatLogDateTime(log.changedAt)}
                  </td>
                  <td className={`${CELL} break-words`}>
                    {log.changedByName ?? <span className="text-slate-400">Unknown</span>}
                  </td>
                  <td className={`${CELL} break-words font-semibold`}>{log.orderNo ?? "—"}</td>
                  <td className={`${CELL} break-words`}>{log.jobNo ?? ""}</td>
                  <td className={`${CELL} break-words`}>{log.fieldLabel}</td>
                  <td className={CELL}>
                    {kind === "change" ? (
                      <ChangeCell log={log} />
                    ) : kind === "deleted" ? (
                      <DeletedRowCell
                        log={log}
                        expanded={expanded.has(log.logId)}
                        onToggle={() => toggleExpanded(log.logId)}
                      />
                    ) : (
                      <span className="text-slate-600">{describeRowEvent(log)}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading history…</p>
        ) : items.length === 0 && !error ? (
          <p className="p-6 text-sm text-slate-500">No changes in this period.</p>
        ) : hasNext ? (
          <div className="p-3 text-center">
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              className="rounded-md border border-slate-300 bg-white px-4 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {loadingMore ? "Loading…" : "Load more"}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
