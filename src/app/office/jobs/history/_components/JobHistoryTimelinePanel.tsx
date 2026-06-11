"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getJobHistory } from "@/lib/api/jobHistory";
import type {
  JobHistoryTimelineItemDto,
  JobHistoryTimelineQueryDto,
} from "@/types/jobHistory";

type Props = {
  /** 특정 주문만 조회 — GET `jobNo` 쿼리 */
  jobNo?: string;

  // 전체 페이지에서 changedBy 입력 UI를 노출할지 여부
  showChangedByFilter?: boolean;

  // 전체 페이지에서 아이템 클릭 시 /office/jobs/history/[jobNo]로 이동할지 여부
  enableItemNavigation?: boolean;

  // 기본 size (1차는 20 고정으로 운용)
  pageSize?: number;
};

const DEFAULT_PAGE_SIZE = 20;

function formatDisplayDateTime(iso: string): string {
  if (!iso?.trim()) return "—";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleString("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return "—";
  }
}

function ValueScrollBox({ value }: { value: string | null }) {
  return (
    <div className="max-h-[200px] overflow-y-auto rounded border border-slate-200 bg-slate-50 p-2">
      <pre className="whitespace-pre-wrap break-words text-xs text-slate-800">
        {value ?? "—"}
      </pre>
    </div>
  );
}

function historyFieldLabel(item: JobHistoryTimelineItemDto): string {
  if (item.eventType !== "CONTENT_CHANGED") return item.fieldName ?? "Field";
  return item.displaySubject?.trim() || item.fieldName?.trim() || "Field";
}

function getEventBadgeStyle(eventType: JobHistoryTimelineItemDto["eventType"]): {
  label: string;
  className: string;
} {
  switch (eventType) {
    case "CONTENT_CHANGED":
      return {
        label: "Content changed",
        className: "border-sky-200 bg-sky-50 text-sky-800",
      };
    case "STATUS_CHANGED":
    default:
      return {
        label: "Status changed",
        className: "border-emerald-200 bg-emerald-50 text-emerald-800",
      };
  }
}

export default function JobHistoryTimelinePanel({
  jobNo: fixedJobNo,
  showChangedByFilter = false,
  enableItemNavigation = false,
  pageSize = DEFAULT_PAGE_SIZE,
}: Props) {
  const router = useRouter();

  const [page, setPage] = useState(0);
  const [changedByDraft, setChangedByDraft] = useState("");
  const [changedByApplied, setChangedByApplied] = useState<string | undefined>(undefined);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<JobHistoryTimelineItemDto[]>([]);
  const [sliceMeta, setSliceMeta] = useState<{
    hasNext: boolean;
    hasPrevious: boolean;
    number: number;
  } | null>(null);

  // 전체 페이지에서만 changedBy를 필터로 적용 (단일 주문 페이지는 기본적으로 숨김)
  useEffect(() => {
    if (!showChangedByFilter) {
      setChangedByDraft("");
      setChangedByApplied(undefined);
      setPage(0);
    }
  }, [showChangedByFilter]);

  const query = useMemo<JobHistoryTimelineQueryDto>(() => {
    const jn = fixedJobNo?.trim();
    return {
      jobNo: jn ? jn : undefined,
      changedBy: changedByApplied,
      page,
      size: pageSize,
      sort: "changedAt,desc",
    };
  }, [changedByApplied, fixedJobNo, page, pageSize]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    getJobHistory(query)
      .then((slice) => {
        if (cancelled) return;
        setItems(slice.content);
        setSliceMeta({
          hasNext: slice.hasNext,
          hasPrevious: slice.hasPrevious,
          number: slice.number,
        });
      })
      .catch((e) => {
        if (cancelled) return;
        setItems([]);
        setSliceMeta(null);
        setError(e instanceof Error ? e.message : "Failed to load job history.");
      })
      .finally(() => {
        if (cancelled) return;
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [query]);

  const applyChangedBy = () => {
    setPage(0);
    const v = changedByDraft.trim();
    setChangedByApplied(v ? v : undefined);
  };

  const onPrev = () => setPage((p) => Math.max(0, p - 1));
  const onNext = () => setPage((p) => p + 1);

  return (
    <div className="space-y-4">
      {showChangedByFilter && (
        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex min-w-[240px] flex-1 flex-col gap-1">
            <p className="text-xs font-medium text-slate-600">Changed by</p>
            <input
              type="text"
              value={changedByDraft}
              onChange={(e) => setChangedByDraft(e.target.value)}
              placeholder="e.g. Jane"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
            />
          </div>
          <button
            type="button"
            onClick={applyChangedBy}
            className="inline-flex items-center justify-center rounded-lg bg-[#0070ba] px-4 py-2 text-sm font-medium text-white hover:bg-[#005ea6]"
          >
            Apply
          </button>
        </div>
      )}

      {loading && (
        <div className="flex min-h-[120px] items-center justify-center">
          <p className="text-sm text-slate-500">Loading...</p>
        </div>
      )}

      {!loading && error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      {!loading && !error && items.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
          No history found.
        </div>
      )}

      {!loading && !error && items.length > 0 && (
        <div className="space-y-3">
          {items.map((item) => {
            const badge = getEventBadgeStyle(item.eventType);
            const clickable = enableItemNavigation;
            const content = (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={[
                      "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
                      badge.className,
                    ].join(" ")}
                  >
                    {badge.label}
                  </span>

                  <span className="text-xs text-slate-500">
                    {formatDisplayDateTime(item.changedAt)}
                  </span>

                  <span className="text-xs text-slate-500">
                    · {item.changedByName}
                  </span>
                </div>

                {item.eventType === "CONTENT_CHANGED" ? (
                  <div className="space-y-2">
                    <div className="text-xs text-slate-600">
                      Field:{" "}
                      <span className="font-medium text-slate-800">
                        {historyFieldLabel(item)}
                      </span>
                    </div>

                    {(item.reasonType || item.reasonDetail) && (
                      <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                        Reason:{" "}
                        <span className="font-medium">
                          {item.reasonType ?? "—"}
                        </span>
                        {item.reasonDetail ? ` - ${item.reasonDetail}` : ""}
                      </div>
                    )}

                    <div className="space-y-2">
                      <div className="text-xs font-medium text-slate-700">Old</div>
                      <ValueScrollBox value={item.oldValue} />
                      <div className="text-xs font-medium text-slate-700">New</div>
                      <ValueScrollBox value={item.newValue} />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="text-xs text-slate-600">
                      From{" "}
                      <span className="font-medium text-slate-800">
                        {item.fromStatus ?? "—"}
                      </span>{" "}
                      → To{" "}
                      <span className="font-medium text-slate-800">
                        {item.toStatus ?? "—"}
                      </span>
                    </div>

                    {(item.reasonType || item.reasonDetail) && (
                      <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                        Reason:{" "}
                        <span className="font-medium">
                          {item.reasonType ?? "—"}
                        </span>
                        {item.reasonDetail ? ` - ${item.reasonDetail}` : ""}
                      </div>
                    )}

                    {(item.oldValue != null || item.newValue != null) && (
                      <div className="space-y-2">
                        <div className="text-xs font-medium text-slate-700">Old</div>
                        <ValueScrollBox value={item.oldValue} />
                        <div className="text-xs font-medium text-slate-700">New</div>
                        <ValueScrollBox value={item.newValue} />
                      </div>
                    )}
                  </div>
                )}
              </div>
            );

            const cardClass =
              "w-full rounded-xl border-2 border-slate-300 bg-white p-4 text-left transition-colors hover:bg-slate-50";

            const historyPath = item.jobNo?.trim()
              ? `/office/jobs/history/${encodeURIComponent(item.jobNo.trim())}`
              : null;

            return clickable ? (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (historyPath) router.push(historyPath);
                }}
                disabled={!historyPath}
                className={cardClass}
              >
                {content}
              </button>
            ) : (
              <div key={item.id} className={cardClass}>
                {content}
              </div>
            );
          })}
        </div>
      )}

      {sliceMeta && !loading && !error && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <p className="text-sm text-slate-600">
            Page {sliceMeta.number + 1}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onPrev}
              disabled={!sliceMeta.hasPrevious}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-50"
            >
              Prev
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={!sliceMeta.hasNext}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

