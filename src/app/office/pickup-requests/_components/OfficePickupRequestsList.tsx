"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { OfficePickupRequestReviewModal } from "./OfficePickupRequestReviewModal";
import { OfficePickupBulkReviewModal } from "./OfficePickupBulkReviewModal";
import { OfficePickupConfirmedScheduleModal } from "./OfficePickupConfirmedScheduleModal";
import {
  officePickupBulkSnapshotFromListRow,
  type OfficePickupBulkReviewItemSnapshot,
} from "./officePickupBulkReviewTypes";
import { findOfficePickupRequestById } from "@/lib/api/findOfficePickupRequest";
import { getOfficePickupRequests } from "@/lib/api/officePickupRequests";
import { buildOfficePickupQueueHref } from "@/lib/office/officePickupQueueHref";
import { isClientPickupRequestStatus } from "@/constants/clientPickupRequest";
import { OfficeApiError } from "@/lib/api/office";
import {
  PICKUP_BATCH_MAX_ITEMS,
  isPickupBatchSelectionAtLimit,
} from "@/lib/pickup/pickupBatchError";
import { type ClientPickupRequestStatus } from "@/constants/clientPickupRequest";
import {
  formatOfficePickupScheduleRequestStatus,
} from "@/constants/officePickupScheduleRequest";
import { useOfficeMe } from "@/lib/me/useOfficeMe";
import type {
  OfficePickupRequestsPageResponse,
  OfficePickupScheduleRequestItemResponse,
  PickupScheduleRequestSortBy,
  PickupScheduleRequestSortDir,
} from "@/types/officePickupRequest";

const PAGE_SIZE = 20;
const PICKUP_LIST_FEEDBACK_DISMISS_MS = 5000;

function formatProposedTimeRange(
  start: string | null,
  end: string | null
): string {
  const fmt = (s: string | null) => {
    if (s == null || s === "") return null;
    const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(s.trim());
    if (m) return `${m[1].padStart(2, "0")}:${m[2]}`;
    return s;
  };
  const a = fmt(start);
  const b = fmt(end);
  if (a && b) return `${a}–${b}`;
  if (a) return a;
  if (b) return b;
  return "—";
}

function formatIsoDate(iso: string) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function trimNote(note: string | null, max = 80): string {
  if (note == null || note === "") return "—";
  const t = note.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max)}…`;
}

type StatusFilterValue = "" | ClientPickupRequestStatus;
type PickupRequestTabId = "needs-review" | "in-progress" | "rejected" | "all";
type PickupRequestTabCounts = Record<PickupRequestTabId, number>;

const PICKUP_REQUEST_TABS: ReadonlyArray<{
  id: PickupRequestTabId;
  label: string;
  status: StatusFilterValue;
}> = [
  { id: "needs-review", label: "Proposed", status: "PROPOSED" },
  { id: "in-progress", label: "Confirmed", status: "OFFICE_CONFIRMED" },
  { id: "rejected", label: "Rejected", status: "OFFICE_REJECTED" },
  { id: "all", label: "All", status: "" },
];

function getTabIdByStatus(status: StatusFilterValue): PickupRequestTabId {
  const matched = PICKUP_REQUEST_TABS.find((tab) => tab.status === status);
  return matched?.id ?? "all";
}

export function OfficePickupRequestsList() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { canMutatePickupSchedule } = useOfficeMe();
  const deepLinkHandledRef = useRef<number | null>(null);
  const jobFilterDeepLinkHandledRef = useRef<string | null>(null);

  const [page, setPage] = useState(0);
  const [statusFilter, setStatusFilter] = useState<StatusFilterValue>("PROPOSED");
  const [activeTab, setActiveTab] = useState<PickupRequestTabId>("needs-review");
  const [jobIdInput, setJobIdInput] = useState("");
  const [appliedJobId, setAppliedJobId] = useState<number | undefined>(
    undefined
  );
  const [sortBy, setSortBy] = useState<PickupScheduleRequestSortBy>("createdAt");
  const [sortDir, setSortDir] = useState<PickupScheduleRequestSortDir>("desc");

  const [data, setData] = useState<OfficePickupRequestsPageResponse | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reviewRow, setReviewRow] =
    useState<OfficePickupScheduleRequestItemResponse | null>(null);
  const [scheduleRow, setScheduleRow] =
    useState<OfficePickupScheduleRequestItemResponse | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);
  const [tabCounts, setTabCounts] = useState<PickupRequestTabCounts | null>(null);
  const [countsLoading, setCountsLoading] = useState(true);
  const tabButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [selectedBulkItems, setSelectedBulkItems] = useState<
    Map<number, OfficePickupBulkReviewItemSnapshot>
  >(() => new Map());
  const [bulkReviewOpen, setBulkReviewOpen] = useState(false);

  useEffect(() => {
    const raw = searchParams.get("requestId");
    if (raw == null || raw.trim() === "") {
      deepLinkHandledRef.current = null;
      return;
    }
    const requestId = Number.parseInt(raw.trim(), 10);
    if (!Number.isInteger(requestId) || requestId <= 0) {
      router.replace("/office/pickup-requests");
      return;
    }
    if (deepLinkHandledRef.current === requestId) return;
    deepLinkHandledRef.current = requestId;

    let cancelled = false;

    (async () => {
      try {
        const row = await findOfficePickupRequestById(requestId);
        if (cancelled) return;

        if (!row) {
          router.replace("/office/pickup-requests", { scroll: false });
          setFeedback({
            tone: "error",
            message: `Pickup request #${requestId} was not found.`,
          });
          return;
        }

        router.replace(
          buildOfficePickupQueueHref({
            pickupJobId: row.jobId,
            pickupRequestId: row.requestId,
          }),
          { scroll: false }
        );
      } catch {
        if (!cancelled) {
          router.replace("/office/pickup-requests");
          setFeedback({
            tone: "error",
            message: "Could not open the pickup request from the notification.",
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [searchParams, router]);

  useEffect(() => {
    const rawRequestId = searchParams.get("requestId");
    if (rawRequestId != null && rawRequestId.trim() !== "") return;

    const rawJobId = searchParams.get("jobId");
    const rawStatus = searchParams.get("status");
    const hasJobId = rawJobId != null && rawJobId.trim() !== "";
    const hasStatus = rawStatus != null && rawStatus.trim() !== "";

    if (!hasJobId && !hasStatus) {
      jobFilterDeepLinkHandledRef.current = null;
      return;
    }

    const deepLinkKey = `${rawJobId?.trim() ?? ""}|${rawStatus?.trim() ?? ""}`;
    if (jobFilterDeepLinkHandledRef.current === deepLinkKey) return;
    jobFilterDeepLinkHandledRef.current = deepLinkKey;

    if (hasJobId) {
      const jobId = Number.parseInt(rawJobId!.trim(), 10);
      if (Number.isInteger(jobId) && jobId > 0) {
        setAppliedJobId(jobId);
        setJobIdInput(String(jobId));
        setPage(0);
        setError(null);
      }
    }

    if (hasStatus) {
      const status = rawStatus!.trim().toUpperCase();
      if (isClientPickupRequestStatus(status)) {
        setStatusFilter(status);
        setActiveTab(getTabIdByStatus(status));
        setPage(0);
      }
    }
  }, [searchParams]);

  const queryParams = useMemo(
    () => ({
      page,
      size: PAGE_SIZE,
      ...(statusFilter !== "" ? { status: statusFilter } : {}),
      ...(appliedJobId != null ? { jobId: appliedJobId } : {}),
      sortBy,
      sortDir,
    }),
    [page, statusFilter, appliedJobId, sortBy, sortDir]
  );

  const applyStatusAndTab = useCallback(
    (nextStatus: StatusFilterValue, nextTab?: PickupRequestTabId) => {
      setStatusFilter(nextStatus);
      setActiveTab(nextTab ?? getTabIdByStatus(nextStatus));
      setPage(0);
    },
    []
  );

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    getOfficePickupRequests(queryParams)
      .then(setData)
      .catch((e: unknown) => {
        const msg =
          e instanceof OfficeApiError
            ? e.message
            : e instanceof Error
              ? e.message
              : "Failed to load pickup requests.";
        setError(msg);
        setData(null);
      })
      .finally(() => setLoading(false));
  }, [queryParams]);

  const loadTabCounts = useCallback(() => {
    setCountsLoading(true);
    const sharedParams = {
      page: 0,
      size: 1,
      ...(appliedJobId != null ? { jobId: appliedJobId } : {}),
    };

    Promise.all(
      PICKUP_REQUEST_TABS.map(async (tab) => {
        const response = await getOfficePickupRequests({
          ...sharedParams,
          ...(tab.status !== "" ? { status: tab.status } : {}),
        });
        return [tab.id, response.totalElements] as const;
      })
    )
      .then((entries) => {
        setTabCounts(Object.fromEntries(entries) as PickupRequestTabCounts);
      })
      .catch(() => {
        setTabCounts(null);
      })
      .finally(() => {
        setCountsLoading(false);
      });
  }, [appliedJobId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    loadTabCounts();
  }, [loadTabCounts]);

  useEffect(() => {
    if (!feedback) return;
    const id = window.setTimeout(() => {
      setFeedback(null);
    }, PICKUP_LIST_FEEDBACK_DISMISS_MS);
    return () => window.clearTimeout(id);
  }, [feedback]);

  const content = data?.content ?? [];
  const totalPages = data?.totalPages ?? 1;
  const totalElements = data?.totalElements ?? 0;
  const start =
    data && totalElements > 0 ? data.number * data.size + 1 : 0;
  const end = data
    ? Math.min((data.number + 1) * data.size, totalElements)
    : 0;

  const applyJobIdFilter = () => {
    const raw = jobIdInput.trim();
    if (raw === "") {
      setAppliedJobId(undefined);
      setPage(0);
      return;
    }
    const n = Number(raw);
    if (!Number.isInteger(n) || n <= 0) {
      setError("Job ID must be a positive integer.");
      return;
    }
    setError(null);
    setAppliedJobId(n);
    setPage(0);
  };

  const clearJobIdFilter = () => {
    setJobIdInput("");
    setAppliedJobId(undefined);
    setPage(0);
  };

  const selectTab = useCallback(
    (tabId: PickupRequestTabId) => {
      const nextTab = PICKUP_REQUEST_TABS.find((tab) => tab.id === tabId);
      if (!nextTab) return;
      setSelectedBulkItems(new Map());
      setBulkReviewOpen(false);
      applyStatusAndTab(nextTab.status, nextTab.id);
    },
    [applyStatusAndTab]
  );

  const isBulkSelectableTab =
    activeTab === "needs-review" && canMutatePickupSchedule;
  const selectedBulkList = useMemo(
    () => Array.from(selectedBulkItems.values()),
    [selectedBulkItems]
  );
  const selectedBulkCount = selectedBulkList.length;
  const isAllProposedSelectedOnPage =
    isBulkSelectableTab &&
    content.length > 0 &&
    content.every((row) => selectedBulkItems.has(row.requestId));

  const toggleBulkSelectOne = useCallback(
    (row: OfficePickupScheduleRequestItemResponse) => {
      if (row.status !== "PROPOSED") return;
      setSelectedBulkItems((prev) => {
        const next = new Map(prev);
        if (next.has(row.requestId)) {
          next.delete(row.requestId);
          return next;
        }
        if (isPickupBatchSelectionAtLimit(next.size)) {
          return prev;
        }
        next.set(row.requestId, officePickupBulkSnapshotFromListRow(row));
        return next;
      });
    },
    []
  );

  const toggleBulkSelectAllOnPage = useCallback(() => {
    if (!isBulkSelectableTab || content.length === 0) return;
    setSelectedBulkItems((prev) => {
      if (content.every((row) => prev.has(row.requestId))) {
        const next = new Map(prev);
        for (const row of content) {
          next.delete(row.requestId);
        }
        return next;
      }
      const next = new Map(prev);
      for (const row of content) {
        if (row.status !== "PROPOSED") continue;
        if (next.size >= PICKUP_BATCH_MAX_ITEMS) break;
        if (!next.has(row.requestId)) {
          next.set(row.requestId, officePickupBulkSnapshotFromListRow(row));
        }
      }
      return next;
    });
  }, [content, isBulkSelectableTab]);

  const refreshList = useCallback(() => {
    load();
    loadTabCounts();
  }, [load, loadTabCounts]);

  return (
    <div className="space-y-4">
      {!loading && data ? (
        <p className="text-sm text-slate-600">
          Total{" "}
          <span className="font-medium tabular-nums text-slate-900">
            {totalElements}
          </span>
        </p>
      ) : null}

      <div className="overflow-x-auto">
        <div
          role="tablist"
          aria-label="Pickup request status tabs"
          className="inline-flex min-w-full gap-2 border-b border-slate-200 pb-2"
          onKeyDown={(e) => {
            const currentIndex = PICKUP_REQUEST_TABS.findIndex(
              (tab) => tab.id === activeTab
            );
            if (currentIndex < 0) return;

            let nextIndex: number | null = null;
            if (e.key === "ArrowRight") {
              nextIndex = (currentIndex + 1) % PICKUP_REQUEST_TABS.length;
            } else if (e.key === "ArrowLeft") {
              nextIndex =
                (currentIndex - 1 + PICKUP_REQUEST_TABS.length) %
                PICKUP_REQUEST_TABS.length;
            } else if (e.key === "Home") {
              nextIndex = 0;
            } else if (e.key === "End") {
              nextIndex = PICKUP_REQUEST_TABS.length - 1;
            }
            if (nextIndex == null) return;

            e.preventDefault();
            const nextTab = PICKUP_REQUEST_TABS[nextIndex];
            selectTab(nextTab.id);
            tabButtonRefs.current[nextIndex]?.focus();
          }}
        >
          {PICKUP_REQUEST_TABS.map((tab) => {
            const isActive = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                ref={(node) => {
                  const index = PICKUP_REQUEST_TABS.findIndex(
                    (item) => item.id === tab.id
                  );
                  tabButtonRefs.current[index] = node;
                }}
                type="button"
                role="tab"
                id={`pickup-requests-tab-${tab.id}`}
                aria-selected={isActive}
                aria-controls="pickup-requests-tabpanel"
                tabIndex={isActive ? 0 : -1}
                onClick={() => selectTab(tab.id)}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? "bg-[#0070ba] text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <span>{tab.label}</span>
                <span className="ml-1.5 rounded-full bg-black/15 px-1.5 py-0.5 text-xs tabular-nums">
                  {countsLoading ? "…" : (tabCounts?.[tab.id] ?? 0)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
        <div className="flex min-w-[200px] flex-col gap-1 sm:flex-row sm:items-end">
          <div className="min-w-[120px] flex-1">
            <label
              htmlFor="pickup-filter-job-id"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Job ID
            </label>
            <input
              id="pickup-filter-job-id"
              type="text"
              inputMode="numeric"
              placeholder="Optional"
              value={jobIdInput}
              onChange={(e) => setJobIdInput(e.target.value.replace(/\D/g, ""))}
              onKeyDown={(e) => {
                if (e.key === "Enter") applyJobIdFilter();
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={applyJobIdFilter}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              Apply
            </button>
            {appliedJobId != null ? (
              <button
                type="button"
                onClick={clearJobIdFilter}
                className="rounded-lg px-3 py-2 text-sm font-medium text-[#0070ba] hover:underline"
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>

        <div className="min-w-[140px]">
          <label
            htmlFor="pickup-sort-by"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Sort by
          </label>
          <select
            id="pickup-sort-by"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as PickupScheduleRequestSortBy);
              setPage(0);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
          >
            <option value="createdAt">Created</option>
            <option value="updatedAt">Updated</option>
            <option value="proposedDate">Proposed date</option>
          </select>
        </div>

        <div className="min-w-[110px]">
          <label
            htmlFor="pickup-sort-dir"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Direction
          </label>
          <select
            id="pickup-sort-dir"
            value={sortDir}
            onChange={(e) => {
              setSortDir(e.target.value as PickupScheduleRequestSortDir);
              setPage(0);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
          >
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>
        </div>
      </div>

      {feedback ? (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            feedback.tone === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          <p className="font-medium">{feedback.message}</p>
        </div>
      ) : null}

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      {isBulkSelectableTab && !loading && content.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={isAllProposedSelectedOnPage}
              onChange={toggleBulkSelectAllOnPage}
              className="h-4 w-4 rounded border-slate-300 text-[#0070ba] focus:ring-[#0070ba]"
              aria-label="Select all on page"
            />
            Select all on page
          </label>
          <span className="text-sm tabular-nums text-slate-500">
            {selectedBulkCount} / {PICKUP_BATCH_MAX_ITEMS}
          </span>
          <button
            type="button"
            onClick={() => setBulkReviewOpen(true)}
            disabled={selectedBulkCount === 0}
            className="inline-flex items-center gap-2 rounded-md bg-[#0070ba] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:pointer-events-none disabled:opacity-60"
          >
            Bulk pickup review
          </button>
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-16 text-slate-500">
          <Loader2 className="h-6 w-6 shrink-0 animate-spin" aria-hidden />
          Loading…
        </div>
      ) : !loading && content.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-12 text-center">
          <p className="font-medium text-slate-700">No pickup requests</p>
          <p className="mt-1 text-sm text-slate-500">
            Try changing filters or check back later.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-300 bg-white shadow-sm">
        <div
          id="pickup-requests-tabpanel"
          role="tabpanel"
          aria-labelledby={`pickup-requests-tab-${activeTab}`}
          className="overflow-x-auto"
        >
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="bg-slate-50/80">
                <tr className="border-b border-slate-300">
                  {isBulkSelectableTab ? (
                    <th className="w-10 px-2 py-3 text-center text-xs font-medium text-slate-600">
                      <span className="sr-only">Select</span>
                    </th>
                  ) : null}
                  <th className="whitespace-nowrap px-3 py-3 text-xs font-medium text-slate-600">
                    Req #
                  </th>
                  <th className="whitespace-nowrap px-3 py-3 text-xs font-medium text-slate-600">
                    Job
                  </th>
                  <th className="whitespace-nowrap px-3 py-3 text-xs font-medium text-slate-600">
                    Client
                  </th>
                  <th className="whitespace-nowrap px-3 py-3 text-xs font-medium text-slate-600">
                    Status
                  </th>
                  <th className="whitespace-nowrap px-3 py-3 text-xs font-medium text-slate-600">
                    Proposed
                  </th>
                  <th className="min-w-[140px] px-3 py-3 text-xs font-medium text-slate-600">
                    Note
                  </th>
                  <th className="whitespace-nowrap px-3 py-3 text-xs font-medium text-slate-600">
                    Updated
                  </th>
                  <th className="whitespace-nowrap px-3 py-3 text-xs font-medium text-slate-600">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {content.map((row) => (
                  <PickupRequestRow
                    key={row.requestId}
                    row={row}
                    showBulkSelect={isBulkSelectableTab}
                    bulkSelected={selectedBulkItems.has(row.requestId)}
                    bulkSelectDisabled={
                      !selectedBulkItems.has(row.requestId) &&
                      isPickupBatchSelectionAtLimit(selectedBulkCount)
                    }
                    onBulkToggle={() => toggleBulkSelectOne(row)}
                    canMutateActions={canMutatePickupSchedule}
                    onReview={() => setReviewRow(row)}
                    onEditSchedule={() => setScheduleRow(row)}
                  />
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/50 px-4 py-3">
              <p className="text-sm text-slate-600">
                {totalElements > 0 ? `${start}–${end} / ${totalElements}` : "0"}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={data?.first}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-50"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </button>
                <span className="text-sm text-slate-600">
                  {page + 1} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPage((p) => Math.min(totalPages - 1, p + 1))
                  }
                  disabled={data?.last}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-50"
                  aria-label="Next page"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {canMutatePickupSchedule ? (
        <>
          <OfficePickupBulkReviewModal
            open={bulkReviewOpen}
            items={selectedBulkList}
            onClose={() => setBulkReviewOpen(false)}
            onSuccess={(message) => {
              setFeedback({ tone: "success", message });
              setSelectedBulkItems(new Map());
              setBulkReviewOpen(false);
              refreshList();
            }}
            onListRefresh={refreshList}
          />
          <OfficePickupRequestReviewModal
            row={reviewRow}
            open={reviewRow != null}
            onClose={() => setReviewRow(null)}
            onSuccess={() => {
              setFeedback({
                tone: "success",
                message: "Pickup request updated.",
              });
              load();
              loadTabCounts();
            }}
            onOptimisticLockConflict={() => {
              load();
              loadTabCounts();
              setFeedback({
                tone: "error",
                message:
                  "Version conflict — the list was refreshed. Review the row and try again.",
              });
            }}
          />
          <OfficePickupConfirmedScheduleModal
            row={scheduleRow}
            open={scheduleRow != null}
            onClose={() => setScheduleRow(null)}
            onSuccess={() => {
              setFeedback({
                tone: "success",
                message: "Confirmed schedule saved.",
              });
              load();
              loadTabCounts();
            }}
            onOptimisticLockConflict={() => {
              load();
              loadTabCounts();
              setFeedback({
                tone: "error",
                message:
                  "Version conflict — the list was refreshed. Review the row and try again.",
              });
            }}
          />
        </>
      ) : null}
    </div>
  );
}

function PickupRequestRow({
  row,
  showBulkSelect,
  bulkSelected,
  bulkSelectDisabled,
  onBulkToggle,
  canMutateActions,
  onReview,
  onEditSchedule,
}: {
  row: OfficePickupScheduleRequestItemResponse;
  showBulkSelect: boolean;
  bulkSelected: boolean;
  bulkSelectDisabled: boolean;
  onBulkToggle: () => void;
  canMutateActions: boolean;
  onReview: () => void;
  onEditSchedule: () => void;
}) {
  const statusLabel = formatOfficePickupScheduleRequestStatus(row.status);
  const variant = statusBadgeVariant(row.status);

  return (
    <tr className="border-b border-slate-200 last:border-b-0 hover:bg-slate-50">
      {showBulkSelect ? (
        <td className="w-10 px-2 py-3 text-center">
          {row.status === "PROPOSED" ? (
            <input
              type="checkbox"
              checked={bulkSelected}
              onChange={onBulkToggle}
              disabled={bulkSelectDisabled}
              className="h-4 w-4 rounded border-slate-300 text-[#0070ba] focus:ring-[#0070ba] disabled:opacity-40"
              aria-label={`Select ${row.jobNo} for bulk review`}
            />
          ) : null}
        </td>
      ) : null}
      <td className="whitespace-nowrap px-3 py-3 font-mono text-xs text-slate-700">
        {row.requestId}
      </td>
      <td className="whitespace-nowrap px-3 py-3">
        <Link
          href={`/office/jobs/${row.jobId}`}
          className="font-medium text-[#0070ba] hover:underline"
        >
          {row.jobNo}
        </Link>
      </td>
      <td className="max-w-[160px] truncate px-3 py-3 text-slate-800">
        {row.clientName}
      </td>
      <td className="whitespace-nowrap px-3 py-3">
        <span
          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${variant}`}
        >
          {statusLabel}
        </span>
      </td>
      <td className="whitespace-nowrap px-3 py-3 text-slate-700">
        <div>{row.proposedDate}</div>
        <div className="text-xs text-slate-500">
          {formatProposedTimeRange(row.proposedTimeStart, row.proposedTimeEnd)}
        </div>
      </td>
      <td className="max-w-[200px] px-3 py-3 text-xs text-slate-600" title={row.note ?? undefined}>
        {trimNote(row.note)}
      </td>
      <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-500">
        {formatIsoDate(row.updatedAt)}
      </td>
      <td className="whitespace-nowrap px-3 py-3">
        {!canMutateActions ? (
          <span className="text-xs text-slate-400">—</span>
        ) : row.status === "PROPOSED" ? (
          <button
            type="button"
            onClick={onReview}
            className="rounded-md border border-[#0070ba] bg-white px-2.5 py-1 text-xs font-medium text-[#0070ba] hover:bg-slate-50"
          >
            Review
          </button>
        ) : row.status === "OFFICE_CONFIRMED" ? (
          <button
            type="button"
            onClick={onEditSchedule}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50"
          >
            Edit schedule
          </button>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        )}
      </td>
    </tr>
  );
}

function statusBadgeVariant(status: string): string {
  switch (status) {
    case "PROPOSED":
      return "bg-amber-100 text-amber-900";
    case "OFFICE_CONFIRMED":
      return "bg-emerald-100 text-emerald-900";
    case "OFFICE_REJECTED":
      return "bg-rose-100 text-rose-900";
    case "CANCELLED":
      return "bg-slate-200 text-slate-700";
    default:
      return "bg-slate-100 text-slate-700";
  }
}
