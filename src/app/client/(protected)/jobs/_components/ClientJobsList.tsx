"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Package } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CLIENT_JOB_PHASE_LABEL,
  type ClientJobPhase,
} from "@/constants/clientJobPhase";
import {
  CLIENT_JOB_LIST_SCOPE,
  activeTabForClientPhase,
  buildClientJobsActiveListQuery,
  clientJobsSummaryCount,
  parseClientJobActivePhaseInput,
  parseClientJobsActiveSubPhase,
  parseClientJobsActiveTabKey,
  resolveClientJobsActiveListPhase,
  type ClientJobsActiveTabKey,
} from "@/constants/clientJobList";
import { clientJobDetailHref } from "@/lib/client/clientJobBackHref";
import { getClientJobs, getClientJobsSummary } from "@/lib/api/clientJobs";
import { ClientPortalApiError } from "@/lib/api/clientFetcher";
import type {
  ClientJobListItem,
  ClientJobPage,
  ClientJobsSummaryResponse,
} from "@/types/clientJob";
import { ClientPinnedNoticesBanner } from "@/app/client/(protected)/_components/ClientPinnedNoticesBanner";
import {
  ClientJobListRow,
  ClientJobListRowProgress,
} from "./ClientJobListRow";
import { ClientJobsActiveTabs } from "./ClientJobsActiveTabs";
import { ClientJobsScopeSegment } from "./ClientJobsScopeSegment";
import { ClientPickupBatchProposeModal } from "./ClientPickupBatchProposeModal";
import {
  clientPickupBatchSnapshotFromJob,
  isClientJobPickupBatchSelectable,
  type ClientPickupBatchJobSnapshot,
} from "./clientPickupBatchTypes";
import {
  PICKUP_BATCH_MAX_ITEMS,
  isPickupBatchSelectionAtLimit,
} from "@/lib/pickup/pickupBatchError";

const PAGE_SIZE = 20;

function parsePage(raw: string | null): number {
  if (raw == null || raw === "") return 0;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function clientJobRowPhaseLabel(phase: ClientJobPhase): string {
  if (phase === "remake_in_progress") {
    return CLIENT_JOB_PHASE_LABEL.in_progress;
  }
  return CLIENT_JOB_PHASE_LABEL[phase] ?? phase;
}

function canonicalActiveListQuery(
  searchParams: URLSearchParams
): string {
  const page = parsePage(searchParams.get("page"));
  const tabRaw = searchParams.get("tab");
  const phaseRaw = searchParams.get("phase");

  let tab = parseClientJobsActiveTabKey(tabRaw);

  if ((tabRaw == null || tabRaw === "") && phaseRaw) {
    const legacyPhase = parseClientJobActivePhaseInput(phaseRaw);
    if (legacyPhase) {
      tab = activeTabForClientPhase(legacyPhase);
    }
  }

  const subPhase = parseClientJobsActiveSubPhase(tab, phaseRaw);
  const listPhase = resolveClientJobsActiveListPhase(tab, subPhase);

  return buildClientJobsActiveListQuery({
    tab,
    phase:
      tab === "production" || tab === "pickup"
        ? listPhase
        : undefined,
    page,
  });
}

export function ClientJobsList() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [data, setData] = useState<ClientJobPage | null>(null);
  const [summary, setSummary] = useState<ClientJobsSummaryResponse | null>(
    null
  );
  const [archiveCount, setArchiveCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [archiveCountLoading, setArchiveCountLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedBatchJobs, setSelectedBatchJobs] = useState<
    Map<number, ClientPickupBatchJobSnapshot>
  >(() => new Map());
  const [batchProposeOpen, setBatchProposeOpen] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const page = useMemo(
    () => parsePage(searchParams.get("page")),
    [searchParams]
  );

  const activeTab = useMemo(() => {
    const tabRaw = searchParams.get("tab");
    if (tabRaw) {
      return parseClientJobsActiveTabKey(tabRaw);
    }
    const legacyPhase = parseClientJobActivePhaseInput(
      searchParams.get("phase")
    );
    if (legacyPhase) {
      return activeTabForClientPhase(legacyPhase);
    }
    return "all";
  }, [searchParams]);

  const subPhase = useMemo(() => {
    const phaseRaw = searchParams.get("phase");
    const fromTab = parseClientJobsActiveSubPhase(activeTab, phaseRaw);
    if (fromTab) return fromTab;
    if (!searchParams.get("tab")) {
      return parseClientJobActivePhaseInput(phaseRaw);
    }
    return undefined;
  }, [activeTab, searchParams]);

  const listPhase = useMemo(
    () => resolveClientJobsActiveListPhase(activeTab, subPhase),
    [activeTab, subPhase]
  );

  const navContext = useMemo(
    () => ({
      activeTab: activeTab !== "all" ? activeTab : undefined,
      phase: listPhase,
    }),
    [activeTab, listPhase]
  );

  useEffect(() => {
    const canonical = canonicalActiveListQuery(
      new URLSearchParams(searchParams.toString())
    );
    const current =
      searchParams.toString().length > 0
        ? `?${searchParams.toString()}`
        : "";
    if (canonical !== current) {
      router.replace(`/client/jobs${canonical}`);
    }
  }, [router, searchParams]);

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    setArchiveCountLoading(true);
    try {
      const [summaryRes, archiveRes] = await Promise.all([
        getClientJobsSummary(),
        getClientJobs({
          scope: CLIENT_JOB_LIST_SCOPE.ARCHIVE,
          page: 0,
          size: 1,
        }),
      ]);
      setSummary(summaryRes);
      setArchiveCount(archiveRes.totalElements);
    } catch {
      setSummary(null);
      setArchiveCount(null);
    } finally {
      setSummaryLoading(false);
      setArchiveCountLoading(false);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getClientJobs({
        scope: CLIENT_JOB_LIST_SCOPE.ACTIVE,
        page,
        size: PAGE_SIZE,
        clientPhase: listPhase,
      });
      setData(res);
    } catch (e) {
      const msg =
        e instanceof ClientPortalApiError
          ? e.message
          : e instanceof Error
            ? e.message
            : "Could not load jobs.";
      setError(msg);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [page, listPhase]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    load();
  }, [load]);

  const setQuery = (next: {
    page?: number;
    tab?: ClientJobsActiveTabKey;
    phase?: ClientJobPhase;
  }) => {
    const tab = next.tab ?? activeTab;
    const phase =
      next.phase !== undefined
        ? next.phase
        : tab === activeTab
          ? subPhase
          : undefined;
    const href = `/client/jobs${buildClientJobsActiveListQuery({
      tab,
      phase,
      page: next.page ?? page,
    })}`;
    router.push(href);
  };

  const totalPages = data?.totalPages ?? 0;
  const items = data?.content ?? [];
  const empty = !loading && data?.empty;
  const invoicedJobTotal = clientJobsSummaryCount(summary, "invoiced");
  const isBulkInvoicedTab =
    activeTab === "pickup" && listPhase === "invoiced";
  const showInvoicedCue =
    invoicedJobTotal != null &&
    invoicedJobTotal > 0 &&
    !isBulkInvoicedTab;

  const selectedBatchList = useMemo(
    () => Array.from(selectedBatchJobs.values()),
    [selectedBatchJobs]
  );
  const selectedBatchCount = selectedBatchList.length;
  const batchSelectableOnPage = useMemo(
    () => items.filter(isClientJobPickupBatchSelectable),
    [items]
  );
  const isAllBatchSelectableOnPage =
    isBulkInvoicedTab &&
    batchSelectableOnPage.length > 0 &&
    batchSelectableOnPage.every((job) => selectedBatchJobs.has(job.jobId));

  useEffect(() => {
    if (!isBulkInvoicedTab) {
      setSelectedBatchJobs(new Map());
      setBatchProposeOpen(false);
    }
  }, [isBulkInvoicedTab]);

  const toggleBatchSelectOne = useCallback((job: ClientJobListItem) => {
    if (!isClientJobPickupBatchSelectable(job)) return;
    setSelectedBatchJobs((prev) => {
      const next = new Map(prev);
      if (next.has(job.jobId)) {
        next.delete(job.jobId);
        return next;
      }
      if (isPickupBatchSelectionAtLimit(next.size)) {
        return prev;
      }
      next.set(job.jobId, clientPickupBatchSnapshotFromJob(job));
      return next;
    });
  }, []);

  const toggleBatchSelectAllOnPage = useCallback(() => {
    if (!isBulkInvoicedTab || batchSelectableOnPage.length === 0) return;
    setSelectedBatchJobs((prev) => {
      if (batchSelectableOnPage.every((job) => prev.has(job.jobId))) {
        const next = new Map(prev);
        for (const job of batchSelectableOnPage) {
          next.delete(job.jobId);
        }
        return next;
      }
      const next = new Map(prev);
      for (const job of batchSelectableOnPage) {
        if (next.size >= PICKUP_BATCH_MAX_ITEMS) break;
        if (!next.has(job.jobId)) {
          next.set(job.jobId, clientPickupBatchSnapshotFromJob(job));
        }
      }
      return next;
    });
  }, [batchSelectableOnPage, isBulkInvoicedTab]);

  const refreshJobs = useCallback(() => {
    void loadSummary();
    void load();
  }, [load, loadSummary]);

  return (
    <div className="mx-auto w-full max-w-lg flex-1 px-4 py-4">
        <ClientPinnedNoticesBanner />

        <ClientJobsScopeSegment
          scope="active"
          activeCount={summary?.all ?? null}
          archiveCount={archiveCount}
          countsLoading={summaryLoading || archiveCountLoading}
        />

        <ClientJobsActiveTabs
          activeTab={activeTab}
          listPhase={listPhase}
          summary={summary}
          summaryLoading={summaryLoading}
          onSelectTab={(tab) => setQuery({ page: 0, tab })}
          onSelectSubPhase={(phase) =>
            setQuery({ page: 0, tab: activeTab, phase })
          }
        />

        {showInvoicedCue ? (
          <div
            className="mb-4 flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-3 py-3 shadow-sm ring-1 ring-slate-100"
            role="status"
          >
            <Package
              className="mt-0.5 h-5 w-5 shrink-0 text-[#0070ba]"
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900">
                Pickup scheduling
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                <span className="font-medium text-slate-800">
                  {invoicedJobTotal}
                </span>{" "}
                invoiced {invoicedJobTotal === 1 ? "job" : "jobs"}.
                {invoicedJobTotal != null && invoicedJobTotal > 0 ? (
                  <> Select jobs on the Invoiced tab to propose pickup in bulk.</>
                ) : (
                  <>
                    {" "}
                    When a job reaches Invoiced, open it to send pickup date
                    proposals.
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setQuery({ page: 0, tab: "pickup", phase: "invoiced" })
              }
              className="shrink-0 rounded-lg bg-[#0070ba] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#005ea6]"
            >
              View
            </button>
          </div>
        ) : null}

        {feedback ? (
          <div
            className={`mb-4 rounded-lg border px-4 py-3 text-sm ${
              feedback.tone === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-800"
            }`}
            role="status"
          >
            {feedback.message}
          </div>
        ) : null}

        {isBulkInvoicedTab && !loading && items.length > 0 ? (
          <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 shadow-sm ring-1 ring-slate-100">
            <label className="inline-flex min-h-[44px] items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={isAllBatchSelectableOnPage}
                onChange={toggleBatchSelectAllOnPage}
                className="h-4 w-4 rounded border-slate-300 text-[#0070ba] focus:ring-[#0070ba]"
                aria-label="Select all on page"
              />
              All on page
            </label>
            <span className="text-sm tabular-nums text-slate-500">
              {selectedBatchCount} / {PICKUP_BATCH_MAX_ITEMS}
            </span>
            <button
              type="button"
              onClick={() => setBatchProposeOpen(true)}
              disabled={selectedBatchCount === 0}
              className="ml-auto min-h-[44px] rounded-lg bg-[#0070ba] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#005ea6] disabled:pointer-events-none disabled:opacity-50"
            >
              Batch pickup proposal
            </button>
          </div>
        ) : null}

        {error ? (
          <div
            className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            role="alert"
          >
            <p>{error}</p>
            <button
              type="button"
              onClick={() => {
                void loadSummary();
                void load();
              }}
              className="mt-2 min-h-[44px] rounded-lg bg-red-100 px-3 text-sm font-medium text-red-900"
            >
              Retry
            </button>
          </div>
        ) : null}

        {loading ? (
          <ul className="space-y-3" aria-busy="true" aria-label="Loading">
            {[0, 1, 2].map((i) => (
              <li
                key={i}
                className="h-[72px] animate-pulse rounded-xl bg-white shadow-sm ring-1 ring-slate-100"
              />
            ))}
          </ul>
        ) : null}

        {empty ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white px-6 py-16 text-center">
            <p className="text-sm font-medium text-slate-700">No jobs yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Try another tab or check back later.
            </p>
          </div>
        ) : null}

        {!loading && !empty && items.length > 0 ? (
          <ul className="space-y-3">
            {items.map((job) => (
              <li key={job.jobId}>
                <ClientJobRow
                  job={job}
                  navContext={navContext}
                  bulkMode={isBulkInvoicedTab}
                  bulkSelected={selectedBatchJobs.has(job.jobId)}
                  bulkSelectDisabled={
                    !selectedBatchJobs.has(job.jobId) &&
                    (isPickupBatchSelectionAtLimit(selectedBatchCount) ||
                      !isClientJobPickupBatchSelectable(job))
                  }
                  onBulkToggle={() => toggleBatchSelectOne(job)}
                />
              </li>
            ))}
          </ul>
        ) : null}

        {!loading && data && totalPages > 1 ? (
          <nav
            className="mt-6 flex items-center justify-between gap-3 border-t border-slate-200 pt-4"
            aria-label="Pagination"
          >
            <button
              type="button"
              disabled={data.first}
              onClick={() => setQuery({ page: page - 1 })}
              className="min-h-[48px] min-w-[48px] flex-1 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-800 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="shrink-0 text-sm text-slate-600">
              {page + 1} / {totalPages}
            </span>
            <button
              type="button"
              disabled={data.last}
              onClick={() => setQuery({ page: page + 1 })}
              className="min-h-[48px] min-w-[48px] flex-1 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-800 disabled:opacity-40"
            >
              Next
            </button>
          </nav>
        ) : null}

        <ClientPickupBatchProposeModal
          open={batchProposeOpen}
          jobs={selectedBatchList}
          onClose={() => setBatchProposeOpen(false)}
          onSuccess={(message) => {
            setFeedback({ tone: "success", message });
            setSelectedBatchJobs(new Map());
            setBatchProposeOpen(false);
            refreshJobs();
          }}
          onListRefresh={refreshJobs}
        />
    </div>
  );
}

function ClientJobRow({
  job,
  navContext,
  bulkMode = false,
  bulkSelected = false,
  bulkSelectDisabled = false,
  onBulkToggle,
}: {
  job: ClientJobListItem;
  navContext: {
    activeTab?: ClientJobsActiveTabKey;
    phase?: ClientJobPhase;
  };
  bulkMode?: boolean;
  bulkSelected?: boolean;
  bulkSelectDisabled?: boolean;
  onBulkToggle?: () => void;
}) {
  const phaseLabel = clientJobRowPhaseLabel(job.clientPhase);
  const showRemakeBadge = job.clientPhase === "remake_in_progress";
  const hasPendingProposal = job.pendingPickupRequest != null;

  return (
    <ClientJobListRow
      job={job}
      href={clientJobDetailHref(job.jobId, navContext)}
      phaseLabel={phaseLabel}
      showRemakeBadge={showRemakeBadge}
      secondLineRight={
        <ClientJobListRowProgress percent={job.productionProgressPercent ?? 0} />
      }
      bulkSelect={
        bulkMode
          ? {
              checked: bulkSelected,
              disabled:
                bulkSelectDisabled ||
                hasPendingProposal,
              disabledTitle: hasPendingProposal
                ? "A pickup proposal is already pending for this job."
                : undefined,
              onToggle: onBulkToggle ?? (() => {}),
            }
          : undefined
      }
    />
  );
}
