"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, X } from "lucide-react";

import { getFactoryStatusLogs } from "@/lib/api/officeFactoryStatusLedger";
import { describeRowEvent, formatLogDateTime, logKind } from "@/lib/factoryStatusLedger/logs";
import type { FactoryStatusLedgerRow, FactoryStatusRowLog } from "@/types/factoryStatusLedger";
import { ChangeCell, DeletedRowCell } from "./FactoryStatusLedgerHistoryPanel";

const PAGE_SIZE = 50;

/**
 * 행 하나의 이력 — 오른쪽 사이드 패널(#358 F2 작업 5, 설계 "페이지 구성"). 탭 이동 없이 표 옆에서 본다.
 * History 탭과 같은 logs API에 rowId만 주고 기간 제한 없이 최신순, 50개씩 Load more.
 * 동적 컬럼 변경은 BE가 내려주지 않는다(이력 정책). 행을 바꾸면 다시 조회.
 */
export function FactoryStatusLedgerRowHistoryPanel({
  row,
  onClose,
}: {
  row: FactoryStatusLedgerRow;
  onClose: () => void;
}) {
  const [items, setItems] = useState<FactoryStatusRowLog[]>([]);
  const [page, setPage] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set());
  // 다른 행으로 바꿨을 때 늦게 온 이전 행 응답을 버린다
  const requestSeqRef = useRef(0);
  const rowId = row.rowId;
  // 저장할 때마다 version이 올라간다 → 패널을 연 채로 고쳐도 새 이력이 보이게 다시 조회
  const version = row.version;

  useEffect(() => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setError(null);
    getFactoryStatusLogs({ rowId, page: 0, size: PAGE_SIZE })
      .then((res) => {
        if (seq !== requestSeqRef.current) return;
        setItems(res.content);
        setPage(res.page);
        setHasNext(res.hasNext);
      })
      .catch((err) => {
        if (seq !== requestSeqRef.current) return;
        setError(err instanceof Error ? err.message : "Failed to load history.");
        setItems([]);
        setHasNext(false);
      })
      .finally(() => {
        if (seq === requestSeqRef.current) setLoading(false);
      });
  }, [rowId, version]);

  useEffect(() => {
    setExpanded(new Set());
  }, [rowId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // 셀 입력·메뉴의 Esc(이미 처리돼 preventDefault됨)로는 닫지 않는다
      if (e.key === "Escape" && !e.defaultPrevented) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const loadMore = () => {
    const seq = requestSeqRef.current;
    setLoadingMore(true);
    getFactoryStatusLogs({ rowId, page: page + 1, size: PAGE_SIZE })
      .then((res) => {
        if (seq !== requestSeqRef.current) return;
        setItems((prev) => [...prev, ...res.content]);
        setPage(res.page);
        setHasNext(res.hasNext);
      })
      .catch((err) => {
        if (seq !== requestSeqRef.current) return;
        setError(err instanceof Error ? err.message : "Failed to load more history.");
      })
      .finally(() => setLoadingMore(false));
  };

  const toggleExpanded = (logId: number) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(logId)) next.delete(logId);
      else next.add(logId);
      return next;
    });

  return (
    <aside
      aria-label="Row history"
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l border-slate-300 bg-white shadow-2xl"
    >
      <header className="flex items-start gap-2 border-b border-slate-200 px-4 py-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-slate-900">Row history</h2>
          <p className="mt-0.5 break-words text-xs font-semibold text-slate-600">
            {row.orderNo}
            {row.jobNo ? ` · # ${row.jobNo}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close history"
          className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-3 text-xs text-slate-800">
        {error && (
          <div className="mb-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-red-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {error}
          </div>
        )}
        {loading ? (
          <p className="text-slate-500">Loading history…</p>
        ) : items.length === 0 && !error ? (
          <p className="text-slate-500">No changes recorded.</p>
        ) : (
          <ol className="space-y-2">
            {items.map((log) => {
              const kind = logKind(log);
              return (
                <li key={log.logId} className="rounded-md border border-slate-200 px-2.5 py-2">
                  <div className="flex flex-wrap items-baseline gap-x-2 text-[11px] text-slate-500">
                    <span className="tabular-nums">{formatLogDateTime(log.changedAt)}</span>
                    <span>{log.changedByName ?? "Unknown"}</span>
                    <span className="ml-auto font-semibold text-slate-700">{log.fieldLabel}</span>
                  </div>
                  <div className="mt-1">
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
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        {!loading && hasNext && (
          <div className="mt-3 text-center">
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              className="rounded-md border border-slate-300 bg-white px-4 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {loadingMore ? "Loading…" : "Load more"}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
