"use client";

import { useEffect, useRef, useState } from "react";
import { BarChart3 } from "lucide-react";

import type {
  FactoryJobStatus,
  FactoryStatusSyncResultResponse,
} from "@/types/factoryStatus";

const STATUS_LABELS: Record<FactoryJobStatus, string> = {
  READY: "Ready (pickup)",
  IN_PROGRESS: "In progress",
  HOLD_CANCELLED: "Hold / Cancelled",
  UNKNOWN: "Unknown",
  PICKED_UP: "Picked up",
};

// WIP 시트 상태 4개 + Picked up 시트 (#351)
const STATUS_ORDER: FactoryJobStatus[] = [
  "READY",
  "IN_PROGRESS",
  "HOLD_CANCELLED",
  "UNKNOWN",
  "PICKED_UP",
];

/** 상태별 건수 — PICKED_UP은 Picked up 시트 요약, 나머지는 WIP 시트 요약에서 읽는다. */
function statusCount(
  result: FactoryStatusSyncResultResponse,
  status: FactoryJobStatus,
): number {
  const summary = status === "PICKED_UP" ? result.pickedUp : result.wip;
  return summary.byStatus[status] ?? 0;
}

/**
 * 업로드 요약(상태별 건수, UNKNOWN 행, 스킵 행)을 아이콘 뒤로 접어둔다 (#356 — 아래 목록에 공간을 주기 위해).
 * 확인이 필요한 경고(UNKNOWN 행, Picked up 스킵 행)가 있으면 아이콘에 노란 점만 띄우고 자동으로 열지는 않는다.
 */
export function FactoryStatusSummaryPopover({
  result,
}: {
  result: FactoryStatusSyncResultResponse;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handle = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handle);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handle);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  // WIP 스킵(메모/현금 행)은 매번 나오는 정상 제외라 경고로 치지 않는다
  const hasWarning =
    result.wip.unknownRows.length > 0 ||
    (result.pickedUp.skippedRows?.length ?? 0) > 0;

  return (
    <div ref={containerRef} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={
          hasWarning
            ? "Show upload summary (has rows to check)"
            : "Show upload summary"
        }
        aria-expanded={open}
        className="relative rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        <BarChart3 className="h-4 w-4" aria-hidden />
        {hasWarning && (
          <span
            className="absolute right-0 top-0 h-2 w-2 rounded-full bg-amber-400 ring-2 ring-white"
            aria-hidden
          />
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Upload summary"
          className="absolute left-0 top-full z-20 mt-2 w-[28rem] max-w-[calc(100vw-2rem)] rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600 shadow-lg"
        >
          <p className="text-sm font-semibold text-slate-900">Upload summary</p>

          <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {STATUS_ORDER.map((status) => (
              <div
                key={status}
                className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2"
              >
                <dt className="text-xs text-slate-500">
                  {STATUS_LABELS[status]}
                </dt>
                <dd className="mt-0.5 text-lg font-semibold text-slate-900">
                  {statusCount(result, status)}
                </dd>
              </div>
            ))}
          </dl>

          {result.wip.unknownRows.length > 0 && (
            <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
              <p className="font-medium">
                {result.wip.unknownRows.length} WIP row
                {result.wip.unknownRows.length === 1 ? "" : "s"} could not be
                classified — please check these excel row numbers:
              </p>
              <p className="mt-1 font-mono text-xs">
                {result.wip.unknownRows.join(", ")}
              </p>
            </div>
          )}

          {/* skippedRows는 업로드 직후 응답에만 있고, 페이지 진입 시 GET 요약에서는 null (#351) */}
          {result.wip.skippedRows && result.wip.skippedRows.length > 0 && (
            <SkippedRowsNotice
              tone="neutral"
              rows={result.wip.skippedRows}
              description="in WIP were skipped (memo / cash rows, or missing DETAILS)"
            />
          )}
          {result.pickedUp.skippedRows &&
            result.pickedUp.skippedRows.length > 0 && (
              <SkippedRowsNotice
                tone="warning"
                rows={result.pickedUp.skippedRows}
                description="in Picked up were skipped (missing DATE, DETAILS or pickup date) — please check these excel row numbers"
              />
            )}
        </div>
      )}
    </div>
  );
}

function SkippedRowsNotice({
  tone,
  rows,
  description,
}: {
  tone: "neutral" | "warning";
  rows: number[];
  description: string;
}) {
  const title = `${rows.length} row${rows.length === 1 ? "" : "s"} ${description}`;
  // 두 시트 모두 접어두고, 색으로만 구분한다:
  // WIP 스킵은 매번 나오는 메모/현금 행(정상 제외) → 회색,
  // Picked up 스킵은 픽업일 누락 등 실제 job이 Client 화면에서 빠진 것(확인 필요) → 노랑
  const toneClass =
    tone === "neutral"
      ? "border-slate-200 bg-white text-slate-700"
      : "border-amber-200 bg-amber-50 text-amber-900";
  return (
    <details className={`mt-3 rounded-lg border p-3 ${toneClass}`}>
      <summary className="cursor-pointer font-medium">{title}</summary>
      <p className="mt-1 font-mono text-xs">{rows.join(", ")}</p>
    </details>
  );
}
