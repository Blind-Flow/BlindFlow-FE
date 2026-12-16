"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp, Loader2, X } from "lucide-react";
import { getJobHistory } from "@/lib/api/jobHistory";
import { getJobs } from "@/lib/api/jobs";
import type {
  JobHistoryTimelineItemDto,
  JobHistoryTimelineQueryDto,
} from "@/types/jobHistory";
import type { JobSummaryResponse } from "@/types/job";

type JobHistoryJobPick = {
  jobId: number;
  jobNo: string;
  clientName: string;
};

type Props = {
  /** 특정 주문만 조회할 때 — GET `jobNo` 쿼리 */
  jobNo?: string;
  /** #106 — 특정 Job만 조회할 때. 있으면 jobNo보다 우선 (같은 번호가 두 연도에 있을 수 있음) */
  jobId?: number;
  showChangedByFilter?: boolean;
  /** 전체 페이지에서 주문번호(Job No) 검색 필터 */
  showJobNoFilter?: boolean;
  /** row 클릭 시 `/office/jobs/history/{jobNo}?jobId={jobId}` 로 이동 */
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

function historyFieldLabel(item: JobHistoryTimelineItemDto): string {
  if (item.eventType !== "CONTENT_CHANGED") return item.fieldName ?? "Field";
  return item.displaySubject?.trim() || item.fieldName?.trim() || "Field";
}

function getChangedFromTo(item: JobHistoryTimelineItemDto): { from: string; to: string } {
  if (item.eventType === "STATUS_CHANGED") {
    return {
      from: item.fromStatus ?? "—",
      to: item.toStatus ?? "—",
    };
  }

  const field = historyFieldLabel(item);
  const oldV = item.oldValue ?? "—";
  const newV = item.newValue ?? "—";
  return {
    from: `${field}: ${oldV}`,
    to: `${field}: ${newV}`,
  };
}

export default function JobHistoryTablePanel({
  jobNo: fixedJobNo,
  jobId: fixedJobId,
  showChangedByFilter = false,
  showJobNoFilter = false,
  enableItemNavigation = false,
  pageSize = DEFAULT_PAGE_SIZE,
  showPagination = true,
  showJobNoColumn = false,
}: Props) {
  const router = useRouter();

  const [page, setPage] = useState(0);
  const [changedAtSortDir, setChangedAtSortDir] = useState<"desc" | "asc">("desc");
  const [changedByDraft, setChangedByDraft] = useState("");
  const [changedByApplied, setChangedByApplied] = useState<string | undefined>(undefined);
  /** Job List의 Client 필터와 같은 패턴: 검색 후 선택 → history `jobNo` 쿼리 */
  const [jobPick, setJobPick] = useState<JobHistoryJobPick | null>(null);
  const [jobSearchOpen, setJobSearchOpen] = useState(false);
  const [jobSearchQuery, setJobSearchQuery] = useState("");
  const [jobSearchResults, setJobSearchResults] = useState<JobSummaryResponse[]>([]);
  const [jobSearchLoading, setJobSearchLoading] = useState(false);
  const jobFilterRef = useRef<HTMLDivElement>(null);
  const jobSearchInputRef = useRef<HTMLInputElement>(null);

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
      setChangedByDraft("");
    }
  }, [showChangedByFilter]);

  useEffect(() => {
    if (!showJobNoFilter) {
      setJobPick(null);
      setJobSearchOpen(false);
      setJobSearchQuery("");
      setJobSearchResults([]);
    }
  }, [showJobNoFilter]);

  useEffect(() => {
    if (!jobSearchOpen || !showJobNoFilter) return;
    const t = setTimeout(() => {
      const q = jobSearchQuery.trim();
      setJobSearchLoading(true);
      getJobs({
        page: 0,
        size: 25,
        keyword: q || undefined,
      })
        .then((res) => setJobSearchResults(res.content ?? []))
        .catch(() => setJobSearchResults([]))
        .finally(() => setJobSearchLoading(false));
    }, 320);
    return () => clearTimeout(t);
  }, [jobSearchQuery, jobSearchOpen, showJobNoFilter]);

  useEffect(() => {
    if (!jobSearchOpen) return;
    const handle = (e: MouseEvent) => {
      if (
        jobFilterRef.current &&
        !jobFilterRef.current.contains(e.target as Node)
      ) {
        setJobSearchOpen(false);
        setJobSearchQuery("");
      }
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [jobSearchOpen]);

  useEffect(() => {
    if (!jobSearchOpen) return;
    const id = requestAnimationFrame(() => jobSearchInputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [jobSearchOpen]);

  const fixedJobNoTrim = fixedJobNo?.trim() ?? "";

  const query = useMemo<JobHistoryTimelineQueryDto>(() => {
    // #106 — 번호는 연도마다 겹칠 수 있어 jobId를 우선 보낸다 (고정 jobId → 필터에서 고른 Job)
    const effectiveJobId = fixedJobId ?? jobPick?.jobId;
    const picked = jobPick?.jobNo.trim();
    const effectiveJobNo =
      fixedJobNoTrim !== "" ? fixedJobNoTrim : picked ? picked : undefined;
    return {
      jobId: effectiveJobId,
      jobNo: effectiveJobNo,
      changedBy: changedByApplied,
      page,
      size: pageSize,
      sort: `changedAt,${changedAtSortDir}`,
    };
  }, [changedAtSortDir, changedByApplied, fixedJobId, fixedJobNoTrim, jobPick, page, pageSize]);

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
    if (!showChangedByFilter) return;
    setPage(0);
    const v = changedByDraft.trim();
    setChangedByApplied(v || undefined);
  };

  const onRowClick = (item: JobHistoryTimelineItemDto) => {
    if (enableItemNavigation) {
      const path = item.jobNo?.trim()
        ? `/office/jobs/history/${encodeURIComponent(item.jobNo.trim())}?jobId=${item.jobId}`
        : null;
      if (path) {
        router.push(path);
        return;
      }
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
      {fixedJobNoTrim === "" && (showChangedByFilter || showJobNoFilter) && (
        <div className="w-full max-w-3xl rounded-xl border border-slate-200 bg-white p-4">
          <div
            className={
              showChangedByFilter && showJobNoFilter
                ? "grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-stretch sm:gap-4"
                : showChangedByFilter
                  ? "grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-stretch sm:gap-4"
                  : "grid grid-cols-1 gap-3"
            }
          >
          {showChangedByFilter && (
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-xs font-medium text-slate-600">Changed by</p>
              <input
                type="text"
                value={changedByDraft}
                onChange={(e) => setChangedByDraft(e.target.value)}
                placeholder="e.g. Jane"
                className="min-h-[38px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
              />
            </div>
          )}
          {showJobNoFilter && (
            <div
              ref={jobFilterRef}
              className="relative flex min-w-0 flex-col gap-1"
            >
              <p className="text-xs font-medium text-slate-600">Job</p>
              <div className="flex items-stretch gap-2">
                <button
                  type="button"
                  aria-expanded={jobSearchOpen}
                  aria-haspopup="listbox"
                  onClick={() => setJobSearchOpen((o) => !o)}
                  className="flex min-h-[38px] flex-1 items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                >
                  <span
                    className={
                      jobPick ? "truncate font-medium" : "text-slate-400"
                    }
                  >
                    {jobPick
                      ? `${jobPick.jobNo} — ${jobPick.clientName}`
                      : "All jobs"}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${jobSearchOpen ? "rotate-180" : ""}`}
                    aria-hidden
                  />
                </button>
                {jobPick ? (
                  <button
                    type="button"
                    onClick={() => {
                      setJobPick(null);
                      setJobSearchQuery("");
                      setJobSearchOpen(false);
                      setPage(0);
                    }}
                    className="inline-flex shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white px-2 text-slate-500 hover:bg-slate-50 hover:text-slate-700"
                    aria-label="Clear job filter"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
              {jobSearchOpen && (
                <div className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-lg border border-slate-300 bg-white shadow-lg">
                  <div className="border-b border-slate-100 p-1.5">
                    <input
                      ref={jobSearchInputRef}
                      type="search"
                      value={jobSearchQuery}
                      onChange={(e) => setJobSearchQuery(e.target.value)}
                      placeholder="JobNo"
                      autoComplete="off"
                      aria-controls="job-history-job-results"
                      className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                    />
                  </div>
                  <ul
                    id="job-history-job-results"
                    role="listbox"
                    aria-label="Jobs"
                    className="max-h-48 overflow-y-auto py-1"
                  >
                    {jobSearchLoading ? (
                      <li className="flex items-center justify-center gap-2 px-3 py-4 text-sm text-slate-500">
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                        Searching…
                      </li>
                    ) : jobSearchResults.length === 0 ? (
                      <li className="px-3 py-3 text-sm text-slate-500">
                        No jobs match. Try another search.
                      </li>
                    ) : (
                      jobSearchResults.map((j) => (
                        <li key={j.jobId} role="presentation">
                          <button
                            type="button"
                            role="option"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setJobPick({
                                jobId: j.jobId,
                                jobNo: j.jobNo,
                                clientName: j.clientName,
                              });
                              setJobSearchQuery("");
                              setJobSearchOpen(false);
                              setPage(0);
                            }}
                            className="flex w-full flex-col px-3 py-2 text-left text-sm hover:bg-slate-100 focus:bg-slate-100 focus:outline-none"
                          >
                            <span className="font-medium text-slate-900">
                              {j.jobNo?.trim() ? j.jobNo : `Job #${j.jobId}`}
                            </span>
                            <span className="truncate text-xs text-slate-600">
                              {j.clientName}
                            </span>
                          </button>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              )}
            </div>
          )}
          {showChangedByFilter && (
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-xs font-medium text-slate-600 opacity-0" aria-hidden>
                Apply
              </p>
              <button
                type="button"
                onClick={applyFilters}
                className="inline-flex min-h-[38px] min-w-[100px] shrink-0 items-center justify-center self-start rounded-lg bg-[#0070ba] px-4 text-sm font-medium text-white hover:bg-[#005ea6] sm:self-auto"
              >
                Apply
              </button>
            </div>
          )}
          </div>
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
                    Field:{" "}
                    <span className="font-medium text-slate-800">
                      {historyFieldLabel(selectedItem)}
                    </span>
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
