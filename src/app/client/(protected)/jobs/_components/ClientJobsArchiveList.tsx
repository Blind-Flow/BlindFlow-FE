"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import { Archive, Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CLIENT_JOB_PHASE_LABEL } from "@/constants/clientJobPhase";
import {
  CLIENT_JOB_LIST_ARCHIVE_DEFAULT_SORT,
  CLIENT_JOB_LIST_SCOPE,
  CLIENT_JOBS_ARCHIVE_TAB_KEYS,
  CLIENT_JOBS_ARCHIVE_TAB_LABEL_BY_KEY,
  parseClientJobsArchiveTabKey,
  resolveClientJobsArchiveListPhase,
  type ClientJobsArchiveTabKey,
} from "@/constants/clientJobList";
import { getClientJobs, getClientJobsSummary } from "@/lib/api/clientJobs";
import { ClientPortalApiError } from "@/lib/api/clientFetcher";
import {
  clientJobDetailHref,
  clientJobNavContextFromArchiveList,
} from "@/lib/client/clientJobBackHref";
import type { ClientJobListItem, ClientJobPage } from "@/types/clientJob";
import { ClientJobListRow } from "./ClientJobListRow";
import { ClientJobsScopeSegment } from "./ClientJobsScopeSegment";

const PAGE_SIZE = 20;

function parsePage(raw: string | null): number {
  if (raw == null || raw === "") return 0;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function formatDateTimeLabel(iso: string | null | undefined): string {
  if (iso == null || iso === "") return "—";
  return iso.replace("T", " ").replace(/\.\d{3}Z?$/, "").slice(0, 16);
}

function ClientJobsArchiveListContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [page, setPage] = useState(() => parsePage(searchParams.get("page")));
  const [keyword, setKeyword] = useState(() => searchParams.get("keyword") ?? "");
  const [appliedKeyword, setAppliedKeyword] = useState(
    () => searchParams.get("keyword")?.trim() ?? ""
  );
  const [data, setData] = useState<ClientJobPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tabCounts, setTabCounts] = useState<
    Partial<Record<ClientJobsArchiveTabKey, number>>
  >({});
  const [tabCountsLoading, setTabCountsLoading] = useState(true);
  const [activeCount, setActiveCount] = useState<number | null>(null);
  const [scopeCountsLoading, setScopeCountsLoading] = useState(true);

  const tabParam = searchParams.get("tab");
  const activeTab = parseClientJobsArchiveTabKey(tabParam);
  const listPhase = resolveClientJobsArchiveListPhase(activeTab);
  const archiveNavContext = clientJobNavContextFromArchiveList({
    tab: activeTab,
    keyword: appliedKeyword || undefined,
  });

  useEffect(() => {
    if (tabParam === activeTab) return;
    const next = new URLSearchParams(searchParams.toString());
    next.set("tab", activeTab);
    router.replace(`${pathname}?${next.toString()}`);
  }, [activeTab, pathname, router, searchParams, tabParam]);

  useEffect(() => {
    setPage(parsePage(searchParams.get("page")));
    const kw = searchParams.get("keyword")?.trim() ?? "";
    setAppliedKeyword(kw);
    setKeyword(searchParams.get("keyword") ?? "");
  }, [searchParams]);

  useEffect(() => {
    let cancelled = false;
    setScopeCountsLoading(true);
    getClientJobsSummary()
      .then((res) => {
        if (!cancelled) setActiveCount(res.all);
      })
      .catch(() => {
        if (!cancelled) setActiveCount(null);
      })
      .finally(() => {
        if (!cancelled) setScopeCountsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setTabCountsLoading(true);
    Promise.allSettled(
      CLIENT_JOBS_ARCHIVE_TAB_KEYS.map(async (tabKey) => {
        const phase = resolveClientJobsArchiveListPhase(tabKey);
        const res = await getClientJobs({
          scope: CLIENT_JOB_LIST_SCOPE.ARCHIVE,
          page: 0,
          size: 1,
          ...(phase ? { clientPhase: phase } : {}),
          ...(appliedKeyword ? { keyword: appliedKeyword } : {}),
        });
        return { tabKey, total: res.totalElements };
      })
    )
      .then((results) => {
        if (cancelled) return;
        const next: Partial<Record<ClientJobsArchiveTabKey, number>> = {};
        for (const result of results) {
          if (result.status === "fulfilled") {
            next[result.value.tabKey] = result.value.total;
          }
        }
        setTabCounts(next);
      })
      .finally(() => {
        if (!cancelled) setTabCountsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [appliedKeyword]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getClientJobs({
        scope: CLIENT_JOB_LIST_SCOPE.ARCHIVE,
        page,
        size: PAGE_SIZE,
        sort: CLIENT_JOB_LIST_ARCHIVE_DEFAULT_SORT,
        ...(listPhase ? { clientPhase: listPhase } : {}),
        ...(appliedKeyword ? { keyword: appliedKeyword } : {}),
      });
      setData(res);
    } catch (e) {
      const msg =
        e instanceof ClientPortalApiError
          ? e.message
          : e instanceof Error
            ? e.message
            : "Could not load archive jobs.";
      setError(msg);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [appliedKeyword, listPhase, page]);

  useEffect(() => {
    load();
  }, [load]);

  const pushArchiveQuery = (next: {
    tab?: ClientJobsArchiveTabKey;
    page?: number;
    keyword?: string;
  }) => {
    const q = new URLSearchParams();
    const tab = next.tab ?? activeTab;
    q.set("tab", tab);
    const p = next.page ?? page;
    if (p > 0) q.set("page", String(p));
    const kw =
      next.keyword !== undefined ? next.keyword.trim() : appliedKeyword;
    if (kw) q.set("keyword", kw);
    router.push(`${pathname}?${q.toString()}`);
  };

  const selectTab = (tabKey: ClientJobsArchiveTabKey) => {
    pushArchiveQuery({ tab: tabKey, page: 0 });
  };

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    pushArchiveQuery({ page: 0, keyword: keyword.trim() });
  };

  const totalPages = data?.totalPages ?? 0;
  const items = data?.content ?? [];
  const empty = !loading && data?.empty;

  return (
    <div className="mx-auto w-full max-w-lg flex-1 px-4 py-4">
        <ClientJobsScopeSegment
          scope="archive"
          activeCount={activeCount}
          archiveCount={tabCounts["all"] ?? null}
          countsLoading={scopeCountsLoading || tabCountsLoading}
        />

        <p className="mb-4 text-sm text-slate-600">
          Shipped and cancelled jobs.
        </p>

        <div
          role="tablist"
          aria-label="Archive tabs"
          className="mb-4 flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-white p-1"
        >
          {CLIENT_JOBS_ARCHIVE_TAB_KEYS.map((tabKey) => {
            const isActive = tabKey === activeTab;
            const count = tabCounts[tabKey];
            const countLabel =
              tabCountsLoading && count == null
                ? "…"
                : count == null
                  ? "—"
                  : String(count);
            return (
              <button
                key={tabKey}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => selectTab(tabKey)}
                className={`flex min-h-[44px] flex-1 items-center justify-center rounded-md px-2 py-2 text-center text-xs font-medium transition-colors sm:text-sm ${
                  isActive
                    ? "bg-[#0070ba] text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                {CLIENT_JOBS_ARCHIVE_TAB_LABEL_BY_KEY[tabKey]} ({countLabel})
              </button>
            );
          })}
        </div>

        <form onSubmit={onSearch} className="mb-4 flex gap-2">
          <label htmlFor="archive-keyword" className="sr-only">
            Search job or order number
          </label>
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <input
              id="archive-keyword"
              type="search"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Job no. or order no."
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
            />
          </div>
          <button
            type="submit"
            className="min-h-[44px] shrink-0 rounded-xl bg-[#0070ba] px-4 text-sm font-medium text-white hover:bg-[#005ea6]"
          >
            Search
          </button>
        </form>

        {error ? (
          <div
            className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            role="alert"
          >
            <p>{error}</p>
            <button
              type="button"
              onClick={() => load()}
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
            <Archive className="mb-3 h-8 w-8 text-slate-300" aria-hidden />
            <p className="text-sm font-medium text-slate-700">
              No archived jobs
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try another tab or search term.
            </p>
          </div>
        ) : null}

        {!loading && !empty && items.length > 0 ? (
          <ul className="space-y-3">
            {items.map((job) => (
              <li key={job.jobId}>
                <ClientArchiveJobRow
                  job={job}
                  navContext={archiveNavContext}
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
              onClick={() => pushArchiveQuery({ page: page - 1 })}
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
              onClick={() => pushArchiveQuery({ page: page + 1 })}
              className="min-h-[48px] min-w-[48px] flex-1 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-800 disabled:opacity-40"
            >
              Next
            </button>
          </nav>
        ) : null}
    </div>
  );
}

function ClientArchiveJobRow({
  job,
  navContext,
}: {
  job: ClientJobListItem;
  navContext: ReturnType<typeof clientJobNavContextFromArchiveList>;
}) {
  const phaseLabel = CLIENT_JOB_PHASE_LABEL[job.clientPhase] ?? job.clientPhase;
  const showShippedAt =
    job.clientPhase === "shipped" && job.shippedAt != null && job.shippedAt !== "";
  const phaseBadgeClassName =
    job.clientPhase === "shipped"
      ? "bg-emerald-100 text-emerald-800"
      : job.clientPhase === "cancelled"
        ? "bg-slate-200 text-slate-700"
        : "bg-slate-100 text-slate-700";

  return (
    <ClientJobListRow
      job={job}
      href={clientJobDetailHref(job.jobId, navContext)}
      phaseLabel={phaseLabel}
      phaseBadgeClassName={phaseBadgeClassName}
      secondLine={
        <div className="space-y-0.5">
          <p className="truncate text-xs text-slate-500">
            <span className="text-slate-400">Ordered </span>
            {formatDateTimeLabel(job.orderAt)}
          </p>
          {showShippedAt ? (
            <p className="truncate text-xs text-slate-500">
              <span className="text-slate-400">Shipped </span>
              {formatDateTimeLabel(job.shippedAt)}
            </p>
          ) : null}
        </div>
      }
    />
  );
}

export function ClientJobsArchiveList() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh min-h-screen flex-col items-center justify-center gap-2 px-4">
          <p className="text-sm text-slate-600">Loading…</p>
        </div>
      }
    >
      <ClientJobsArchiveListContent />
    </Suspense>
  );
}
