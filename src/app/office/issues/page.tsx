"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import {
  ISSUE_STATUS,
  OFFICE_ISSUE_LIST_TABS,
  getOfficeIssueListTabIdByStatus,
  type OfficeIssueListTabId,
  type OfficeIssueStatusFilterValue,
} from "@/constants/officeIssue";
import { getOfficeIssues } from "@/lib/api/officeIssues";
import { formatOfficeIssueError } from "@/lib/office/issueErrors";
import type { GetOfficeIssuesParams, OfficeIssueListItemResponse } from "@/types/officeIssue";
import { OfficeIssuesListFilters } from "./_components/OfficeIssuesListFilters";
import { OfficeIssuesListTable } from "./_components/OfficeIssuesListTable";

const PAGE_SIZE = 20;

type OfficeIssueTabCounts = Record<OfficeIssueListTabId, number>;

export default function OfficeIssuesPage() {
  const [statusFilter, setStatusFilter] = useState<OfficeIssueStatusFilterValue>(
    ISSUE_STATUS.OPEN
  );
  const [activeTab, setActiveTab] = useState<OfficeIssueListTabId>("open");
  const [filters, setFilters] = useState<GetOfficeIssuesParams>({
    page: 0,
    size: PAGE_SIZE,
    sortBy: "createdAt",
  });
  const [items, setItems] = useState<OfficeIssueListItemResponse[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tabCounts, setTabCounts] = useState<OfficeIssueTabCounts | null>(null);
  const [countsLoading, setCountsLoading] = useState(true);
  const tabButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const sharedFilterParams = useMemo(
    () => ({
      sortBy: filters.sortBy ?? "createdAt",
      ...(filters.workstationId != null ? { workstationId: filters.workstationId } : {}),
      ...(filters.priority ? { priority: filters.priority } : {}),
      ...(filters.keyword?.trim() ? { keyword: filters.keyword.trim() } : {}),
    }),
    [filters.workstationId, filters.priority, filters.keyword, filters.sortBy]
  );

  const queryParams = useMemo(
    () => ({
      page: filters.page ?? 0,
      size: PAGE_SIZE,
      ...sharedFilterParams,
      ...(statusFilter !== "" ? { status: statusFilter } : {}),
    }),
    [filters.page, sharedFilterParams, statusFilter]
  );

  const applyStatusAndTab = useCallback(
    (nextStatus: OfficeIssueStatusFilterValue, nextTab?: OfficeIssueListTabId) => {
      setStatusFilter(nextStatus);
      setActiveTab(nextTab ?? getOfficeIssueListTabIdByStatus(nextStatus));
      setFilters((current) => ({ ...current, page: 0 }));
    },
    []
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getOfficeIssues(queryParams);
      setItems(res.content);
      setTotalPages(res.totalPages);
      setTotalElements(res.totalElements);
    } catch (err) {
      setError(formatOfficeIssueError(err, "Failed to load issues."));
      setItems([]);
      setTotalPages(0);
      setTotalElements(0);
    } finally {
      setLoading(false);
    }
  }, [queryParams]);

  const loadTabCounts = useCallback(async () => {
    setCountsLoading(true);
    try {
      const entries = await Promise.all(
        OFFICE_ISSUE_LIST_TABS.map(async (tab) => {
          const response = await getOfficeIssues({
            page: 0,
            size: 1,
            ...sharedFilterParams,
            ...(tab.status !== "" ? { status: tab.status } : {}),
          });
          return [tab.id, response.totalElements] as const;
        })
      );
      setTabCounts(Object.fromEntries(entries) as OfficeIssueTabCounts);
    } catch {
      setTabCounts(null);
    } finally {
      setCountsLoading(false);
    }
  }, [sharedFilterParams]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void loadTabCounts();
  }, [loadTabCounts]);

  const selectTab = useCallback(
    (tabId: OfficeIssueListTabId) => {
      const nextTab = OFFICE_ISSUE_LIST_TABS.find((tab) => tab.id === tabId);
      if (!nextTab) return;
      applyStatusAndTab(nextTab.status, nextTab.id);
    },
    [applyStatusAndTab]
  );

  const page = filters.page ?? 0;

  return (
    <div className="animate-fade-in">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Issues
        </h1>
        <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-500">
          Track and resolve job issues across workstations. Create new issues from a
          job&apos;s Issues tab.
        </p>
      </div>

      {!loading && !error ? (
        <p className="mb-4 text-sm text-slate-600">
          Total{" "}
          <span className="font-medium tabular-nums text-slate-900">
            {totalElements}
          </span>
        </p>
      ) : null}

      <div className="mb-4 overflow-x-auto">
        <div
          role="tablist"
          aria-label="Issue status tabs"
          className="inline-flex min-w-full gap-2 border-b border-slate-200 pb-2"
          onKeyDown={(e) => {
            const currentIndex = OFFICE_ISSUE_LIST_TABS.findIndex(
              (tab) => tab.id === activeTab
            );
            if (currentIndex < 0) return;

            let nextIndex: number | null = null;
            if (e.key === "ArrowRight") {
              nextIndex = (currentIndex + 1) % OFFICE_ISSUE_LIST_TABS.length;
            } else if (e.key === "ArrowLeft") {
              nextIndex =
                (currentIndex - 1 + OFFICE_ISSUE_LIST_TABS.length) %
                OFFICE_ISSUE_LIST_TABS.length;
            } else if (e.key === "Home") {
              nextIndex = 0;
            } else if (e.key === "End") {
              nextIndex = OFFICE_ISSUE_LIST_TABS.length - 1;
            }
            if (nextIndex == null) return;

            e.preventDefault();
            const nextTab = OFFICE_ISSUE_LIST_TABS[nextIndex];
            selectTab(nextTab.id);
            tabButtonRefs.current[nextIndex]?.focus();
          }}
        >
          {OFFICE_ISSUE_LIST_TABS.map((tab) => {
            const isActive = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                ref={(node) => {
                  const index = OFFICE_ISSUE_LIST_TABS.findIndex(
                    (item) => item.id === tab.id
                  );
                  tabButtonRefs.current[index] = node;
                }}
                type="button"
                role="tab"
                id={`office-issues-tab-${tab.id}`}
                aria-selected={isActive}
                aria-controls="office-issues-tabpanel"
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

      <OfficeIssuesListFilters filters={filters} onChange={setFilters} />

      {error ? (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      <div id="office-issues-tabpanel" role="tabpanel" aria-labelledby={`office-issues-tab-${activeTab}`}>
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading issues…
          </div>
        ) : (
          <>
            <OfficeIssuesListTable items={items} />
            {totalPages > 1 ? (
              <div className="mt-4 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={page <= 0}
                  onClick={() =>
                    setFilters((current) => ({
                      ...current,
                      page: Math.max(0, page - 1),
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>
                <span className="text-sm text-slate-600">
                  Page {page + 1} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page + 1 >= totalPages}
                  onClick={() =>
                    setFilters((current) => ({ ...current, page: page + 1 }))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
