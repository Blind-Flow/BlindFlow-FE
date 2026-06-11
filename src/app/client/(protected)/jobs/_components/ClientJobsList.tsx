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
  const showInvoicedCue =
    invoicedJobTotal != null &&
    invoicedJobTotal > 0 &&
    !(activeTab === "pickup" && listPhase === "invoiced");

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
                  <> Open a job to propose pickup.</>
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
                <ClientJobRow job={job} navContext={navContext} />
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
    </div>
  );
}

function ClientJobRow({
  job,
  navContext,
}: {
  job: ClientJobListItem;
  navContext: {
    activeTab?: ClientJobsActiveTabKey;
    phase?: ClientJobPhase;
  };
}) {
  const phaseLabel = clientJobRowPhaseLabel(job.clientPhase);
  const showRemakeBadge = job.clientPhase === "remake_in_progress";

  return (
    <ClientJobListRow
      job={job}
      href={clientJobDetailHref(job.jobId, navContext)}
      phaseLabel={phaseLabel}
      showRemakeBadge={showRemakeBadge}
      secondLineRight={
        <ClientJobListRowProgress percent={job.productionProgressPercent ?? 0} />
      }
    />
  );
}
