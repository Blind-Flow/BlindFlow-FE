"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { getJobHistory } from "@/lib/api/jobHistory";
import type {
  JobHistoryTimelineItemDto,
  JobHistoryTimelineQueryDto,
} from "@/types/jobHistory";

type Props = {
  /** 특정 Job만 조회할 때 — GET `jobId` 쿼리 */
  jobId?: number;
  showChangedByFilter?: boolean;
  /** 전체 페이지에서 Job ID 검색 필터 */
  showJobIdFilter?: boolean;
  /** row 클릭 시 `/office/jobs/history/{jobId}` 로 이동 */
  enableItemNavigation?: boolean;
  pageSize?: number;
  showPagination?: boolean;
  /** 응답의 jobNo 컬럼 표시 */
  showJobNoColumn?: boolean;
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

function getTypeBadge(item: JobHistoryTimelineItemDto): { label: string; className: string } {
  switch (item.eventType) {
    case "CONTENT_CHANGED":
      return { label: "Content changed", className: "border-sky-200 bg-sky-50 text-sky-800" };
    case "STATUS_CHANGED":
    default:
      return { label: "Status changed", className: "border-emerald-200 bg-emerald-50 text-emerald-800" };
  }
}

function collapseWhitespace(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

function getChangedFromTo(item: JobHistoryTimelineItemDto): { from: string; to: string } {
  if (item.eventType === "STATUS_CHANGED") {
    return {
      from: item.fromStatus ?? "—",
      to: item.toStatus ?? "—",
    };
  }

  const field = item.fieldName ?? "Field";
  const oldV = item.oldValue ?? "—";
  const newV = item.newValue ?? "—";
  return {
    from: `${field}: ${oldV}`,
    to: `${field}: ${newV}`,
  };
}

function getSafeFirstLine(s: string | null): string {
  if (s == null) return "—";
  const oneLine = s.split(/\r?\n/)[0];
  return collapseWhitespace(oneLine);
}

function parseJobIdFilterInput(v: string): number | undefined {
  const t = v.trim();
  if (!/^\d+$/.test(t)) return undefined;
  const n = parseInt(t, 10);
  return Number.isFinite(n) ? n : undefined;
}

export default function JobHistoryTablePanel({
  jobId: fixedJobId,
  showChangedByFilter = false,
  showJobIdFilter = false,
  enableItemNavigation = false,
  pageSize = DEFAULT_PAGE_SIZE,
  showPagination = true,
  showJobNoColumn = false,
}: Props) {
  const router = useRouter();

  const [page, setPage] = useState(0);
  const [changedAtSortDir, setChangedAtSortDir] = useState<"desc" | "asc">("desc");
  const [searchDraft, setSearchDraft] = useState("");
  const [changedByApplied, setChangedByApplied] = useState<string | undefined>(undefined);
  const [jobIdApplied, setJobIdApplied] = useState<number | undefined>(undefined);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<JobHistoryTimelineItemDto[]>([]);

  const [sliceMeta, setSliceMeta] = useState<{
    hasNext: boolean;
    hasPrevious: boolean;
    number: number;
  } | null>(null);

  const [selectedItem, setSelectedItem] = useState<JobHistoryTimelineItemDto | null>(null);

  useEffect(() => {
    if (!showChangedByFilter) {
      setChangedByApplied(undefined);
    }
  }, [showChangedByFilter]);

  useEffect(() => {
    if (fixedJobId != null || !showJobIdFilter) {
      setJobIdApplied(undefined);
      return;
    }
    setPage(0);
  }, [fixedJobId, showJobIdFilter]);

  useEffect(() => {
    if (!showJobIdFilter) {
      setJobIdApplied(undefined);
    }
  }, [showJobIdFilter]);

  const query = useMemo<JobHistoryTimelineQueryDto>(() => {
    const effectiveJobId = fixedJobId != null ? fixedJobId : jobIdApplied;
    return {
      jobId: effectiveJobId,
      changedBy: changedByApplied,
      page,
      size: pageSize,
      sort: `changedAt,${changedAtSortDir}`,
    };
  }, [changedAtSortDir, changedByApplied, fixedJobId, jobIdApplied, page, pageSize]);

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

  const applyFilters = () => {
    setPage(0);
    const v = searchDraft.trim();
    if (!v) {
      setChangedByApplied(undefined);
      setJobIdApplied(undefined);
      return;
    }

    const onlyChangedBy = showChangedByFilter && !showJobIdFilter;
    const onlyJobId = showJobIdFilter && !showChangedByFilter;
    const both = showChangedByFilter && showJobIdFilter;
    const parsedId = parseJobIdFilterInput(v);

    if (onlyChangedBy) {
      setChangedByApplied(v);
      setJobIdApplied(undefined);
      return;
    }

    if (onlyJobId) {
      setJobIdApplied(parsedId);
      setChangedByApplied(undefined);
      return;
    }

    if (both) {
      if (parsedId != null) {
        setJobIdApplied(parsedId);
        setChangedByApplied(undefined);
      } else {
        setChangedByApplied(v);
        setJobIdApplied(undefined);
      }
    }
  };

  const onRowClick = (item: JobHistoryTimelineItemDto) => {
    if (enableItemNavigation) {
      router.push(`/office/jobs/history/${item.jobId}`);
      return;
    }
    setSelectedItem(item);
  };

  const onPrev = () => setPage((p) => Math.max(0, p - 1));
  const onNext = () => setPage((p) => p + 1);

  const baseIndex = sliceMeta ? sliceMeta.number * pageSize : page * pageSize;

  const toggleChangedAtSort = () => {
    setPage(0);
    setChangedAtSortDir((d) => (d === "desc" ? "asc" : "desc"));
  };

  return (
    <div className="space-y-3">
      {fixedJobId == null && (showChangedByFilter || showJobIdFilter) && (
        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex min-w-[240px] flex-1 flex-col gap-1">
            <p className="text-xs font-medium text-slate-600">
              {showChangedByFilter && showJobIdFilter
                ? "Search (Changed by / Job ID)"
                : showChangedByFilter
                  ? "Changed by"
                  : "Job ID"}
            </p>
            <input
              type="text"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder={
                showChangedByFilter && showJobIdFilter
                  ? "e.g. Jane or 42"
                  : showChangedByFilter
                    ? "e.g. Jane"
                    : "e.g. 42"
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
            />
          </div>
          <button
            type="button"
            onClick={applyFilters}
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
        <div className="overflow-x-auto rounded-xl bg-white">
          <table className="min-w-[1120px] w-full table-fixed border-collapse border border-slate-300 text-left text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="w-12 border-b border-r border-slate-300 px-3 py-3 text-center text-xs font-medium text-slate-500">
                  #
                </th>
                <th className="w-40 border-b border-r border-slate-300 px-3 py-3 font-medium text-slate-700">
                  Type
                </th>
                {showJobNoColumn && (
                  <th className="w-32 border-b border-r border-slate-300 px-3 py-3 font-medium text-slate-700">
                    Job No
                  </th>
                )}
                <th className="w-44 border-b border-r border-slate-300 px-3 py-3 font-medium text-slate-700">
                  Changed By
                </th>
                <th className="w-44 border-b border-r border-slate-300 px-3 py-3 font-medium text-slate-700">
                  <button
                    type="button"
                    onClick={toggleChangedAtSort}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                    aria-label={`Sort by Changed At (${changedAtSortDir === "desc" ? "newest first" : "oldest first"})`}
                  >
                    Changed At
                    {changedAtSortDir === "desc" ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronUp className="h-4 w-4" />
                    )}
                  </button>
                </th>
                <th className="border-b border-r border-slate-300 px-3 py-3 font-medium text-slate-700">
                  From
                </th>
                <th className="border-b border-slate-300 px-3 py-3 font-medium text-slate-700">
                  To
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, idx) => {
                const badge = getTypeBadge(item);
                const { from, to } = getChangedFromTo(item);
                const fromTitle = collapseWhitespace(from);
                const toTitle = collapseWhitespace(to);
                const rowIndex = baseIndex + idx + 1;
                const rowKey = [
                  item.id,
                  item.changedAt,
                  item.eventType,
                  item.jobId,
                  item.jobNo,
                  idx,
                ].join("-");

                return (
                  <tr
                    key={rowKey}
                    role="button"
                    tabIndex={0}
                    onClick={() => onRowClick(item)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") onRowClick(item);
                    }}
                    className="cursor-pointer hover:bg-slate-50"
                  >
                    <td className="border-b border-r border-slate-300 bg-white px-3 py-3 text-center text-xs text-slate-500">
                      {rowIndex}
                    </td>
                    <td className="border-b border-r border-slate-300 bg-white px-3 py-3">
                      <span
                        className={[
                          "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
                          badge.className,
                        ].join(" ")}
                      >
                        {badge.label}
                      </span>
                    </td>
                    {showJobNoColumn && (
                      <td className="border-b border-r border-slate-300 bg-white px-3 py-3 text-slate-600">
                        {item.jobNo?.trim() ? item.jobNo : "—"}
                      </td>
                    )}
                    <td className="border-b border-r border-slate-300 bg-white px-3 py-3 text-slate-600">
                      {item.changedByName}
                    </td>
                    <td className="border-b border-r border-slate-300 bg-white px-3 py-3 text-slate-600">
                      {formatDisplayDateTime(item.changedAt)}
                    </td>
                    <td className="border-b border-r border-slate-300 bg-white px-3 py-3 text-slate-600">
                      <div className="max-w-[420px] truncate" title={fromTitle}>
                        {fromTitle}
                      </div>
                    </td>
                    <td className="border-b border-slate-300 bg-white px-3 py-3 text-slate-600">
                      <div className="max-w-[420px] truncate" title={toTitle}>
                        {toTitle}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {sliceMeta && showPagination && !loading && !error && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <p className="text-sm text-slate-600">Page {sliceMeta.number + 1}</p>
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

      {selectedItem && !enableItemNavigation && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/40 px-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-3xl rounded-xl bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {(() => {
                    const badge = getTypeBadge(selectedItem);
                    return (
                      <span
                        className={[
                          "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
                          badge.className,
                        ].join(" ")}
                      >
                        {badge.label}
                      </span>
                    );
                  })()}
                  <span className="text-xs text-slate-500">{formatDisplayDateTime(selectedItem.changedAt)}</span>
                  <span className="text-xs text-slate-500">· {selectedItem.changedByName}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {selectedItem.eventType === "CONTENT_CHANGED" ? (
                <div className="space-y-3">
                  <div className="text-xs text-slate-600">
                    Field: <span className="font-medium text-slate-800">{selectedItem.fieldName ?? "—"}</span>
                  </div>

                  {(selectedItem.fromStatus || selectedItem.toStatus) && (
                    <div className="text-xs text-slate-600">
                      Status:{" "}
                      <span className="font-medium text-slate-800">
                        {selectedItem.fromStatus ?? "—"} → {selectedItem.toStatus ?? "—"}
                      </span>
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="text-xs font-medium text-slate-700">Old</div>
                    <ValueScrollBox value={selectedItem.oldValue} />
                    <div className="text-xs font-medium text-slate-700">New</div>
                    <ValueScrollBox value={selectedItem.newValue} />
                  </div>

                  {(selectedItem.reasonType || selectedItem.reasonDetail) && (
                    <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                      Reason:{" "}
                      <span className="font-medium">{selectedItem.reasonType ?? "—"}</span>
                      {selectedItem.reasonDetail ? ` - ${selectedItem.reasonDetail}` : ""}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="text-xs text-slate-600">
                    From{" "}
                    <span className="font-medium text-slate-800">
                      {selectedItem.fromStatus ?? "—"}
                    </span>{" "}
                    → To{" "}
                    <span className="font-medium text-slate-800">
                      {selectedItem.toStatus ?? "—"}
                    </span>
                  </div>

                  {(selectedItem.reasonType || selectedItem.reasonDetail) && (
                    <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                      Reason:{" "}
                      <span className="font-medium">{selectedItem.reasonType ?? "—"}</span>
                      {selectedItem.reasonDetail ? ` - ${selectedItem.reasonDetail}` : ""}
                    </div>
                  )}

                  {(selectedItem.oldValue != null || selectedItem.newValue != null) && (
                    <div className="space-y-2">
                      <div className="text-xs font-medium text-slate-700">Old</div>
                      <ValueScrollBox value={selectedItem.oldValue} />
                      <div className="text-xs font-medium text-slate-700">New</div>
                      <ValueScrollBox value={selectedItem.newValue} />
                    </div>
                  )}
                </div>
              )}

            </div>
          </div>
        </div>
      )}
    </div>
  );
}
