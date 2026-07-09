"use client";

import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Archive,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronsUpDown,
  ExternalLink,
  Loader2,
  Search,
  X,
} from "lucide-react";
import { getJobs } from "@/lib/api/jobs";
import { getCategoryList } from "@/lib/api/categories";
import { searchClients } from "@/lib/api/clients";
import type {
  JobSummaryResponse,
  OfficeJobListSortBy,
} from "@/types/job";
import type { CategoryResponse } from "@/types/category";
import type { ClientResponse } from "@/types/client";
import {
  JOB_LIST_PRIORITY_FILTER_OPTIONS,
  formatJobListPriority,
  formatOfficeJobStatusLabel,
  getJobListPriorityAccentBarClass,
  getJobListPriorityCellClass,
  getJobListPriorityRowClass,
  getOfficeJobListStatusBadgeClass,
} from "@/constants/job";
import {
  OFFICE_JOBS_ARCHIVE_TAB_KEYS,
  OFFICE_JOBS_ARCHIVE_TAB_LABEL_BY_KEY,
  parseOfficeJobsArchiveTabKey,
  resolveOfficeJobsArchiveListStatuses,
  type OfficeJobsArchiveTabKey,
} from "@/constants/officeJobsArchive";
import {
  OFFICE_JOB_LIST_SCOPE,
  OFFICE_JOB_LIST_SORT_PRESETS_ARCHIVE,
  officeJobListSortParamsFromPreset,
  type OfficeJobListSortPresetId,
} from "@/constants/officeJobList";
import {
  ARCHIVE_MONTH_OPTIONS,
  ARCHIVE_REGISTERED_FILTER_ALL,
  archiveRegisteredMonthQueryParams,
  buildArchiveYearOptions,
  defaultArchiveRegisteredFilter,
  getSydneyYearMonth,
  type ArchiveRegisteredMonthFilter,
  type ArchiveRegisteredYearFilter,
} from "@/lib/datetime/sydneyCalendar";
import { useOfficeCategoryModal } from "@/app/office/_components/OfficeCategoryModalContext";
import {
  OFFICE_JOB_NAV_FROM_ARCHIVE,
  officeJobDetailHref,
} from "@/lib/office/officeJobBackHref";

const PAGE_SIZE = 20;
const ARCHIVE_YEAR_OPTIONS = buildArchiveYearOptions();

const PRIORITY_OPTIONS = JOB_LIST_PRIORITY_FILTER_OPTIONS;

function activeCategoriesSorted(list: CategoryResponse[]) {
  return list
    .filter((c) => c.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

function isOfficeJobRowInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest("a, button, input, label, select, textarea, [role='dialog']")
  );
}

function OfficeJobsArchivePageContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { openManageCategories } = useOfficeCategoryModal();

  const [page, setPage] = useState(0);
  const [sortPresetId, setSortPresetId] =
    useState<OfficeJobListSortPresetId>("created_at_asc");
  const [archiveFilterYear, setArchiveFilterYear] =
    useState<ArchiveRegisteredYearFilter>(() => defaultArchiveRegisteredFilter().year);
  const [archiveFilterMonth, setArchiveFilterMonth] =
    useState<ArchiveRegisteredMonthFilter>(() => defaultArchiveRegisteredFilter().month);
  const [manualSort, setManualSort] = useState<{
    sortBy: OfficeJobListSortBy;
    sortDir: "asc" | "desc";
  } | null>(null);
  const [priorityFilter, setPriorityFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [categoryOptions, setCategoryOptions] = useState<CategoryResponse[]>(
    []
  );
  const [listClientFilter, setListClientFilter] = useState<{
    clientId: number;
    code: string;
    name: string;
  } | null>(null);
  const [clientSearchOpen, setClientSearchOpen] = useState(false);
  const [clientSearchQuery, setClientSearchQuery] = useState("");
  const [clientSearchResults, setClientSearchResults] = useState<
    ClientResponse[]
  >([]);
  const [clientSearchLoading, setClientSearchLoading] = useState(false);
  const clientFilterRef = useRef<HTMLDivElement>(null);
  const clientSearchInputRef = useRef<HTMLInputElement>(null);
  const [keyword, setKeyword] = useState("");
  const [appliedKeyword, setAppliedKeyword] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<{
    content: JobSummaryResponse[];
    totalPages: number;
    totalElements: number;
    size: number;
    number: number;
    first: boolean;
    last: boolean;
  } | null>(null);
  const [tabCounts, setTabCounts] = useState<
    Partial<Record<OfficeJobsArchiveTabKey, number>>
  >({});
  const [tabCountsLoading, setTabCountsLoading] = useState(true);
  const [deleteFeedback, setDeleteFeedback] = useState<string | null>(null);

  const tabParam = searchParams.get("tab");
  const activeTab = parseOfficeJobsArchiveTabKey(tabParam);
  const archiveNavContext = {
    from: OFFICE_JOB_NAV_FROM_ARCHIVE,
    tab: activeTab,
  } as const;
  const listStatuses = useMemo(
    () => resolveOfficeJobsArchiveListStatuses(activeTab),
    [activeTab]
  );

  const archiveMonthParams = useMemo(
    () =>
      archiveRegisteredMonthQueryParams(archiveFilterYear, archiveFilterMonth),
    [archiveFilterYear, archiveFilterMonth]
  );

  const handleArchiveYearChange = (value: string) => {
    if (value === ARCHIVE_REGISTERED_FILTER_ALL) {
      setArchiveFilterYear(ARCHIVE_REGISTERED_FILTER_ALL);
      setArchiveFilterMonth(ARCHIVE_REGISTERED_FILTER_ALL);
    } else {
      const year = Number(value);
      setArchiveFilterYear(year);
      setArchiveFilterMonth((prev) =>
        prev === ARCHIVE_REGISTERED_FILTER_ALL
          ? getSydneyYearMonth().month
          : prev
      );
    }
    setPage(0);
  };

  const handleArchiveMonthChange = (value: string) => {
    setArchiveFilterMonth(Number(value));
    setPage(0);
  };

  const listSortParams = useMemo(() => {
    if (manualSort) {
      return {
        sortBy: manualSort.sortBy,
        sortDir: manualSort.sortDir === "asc" ? "ASC" : "DESC",
      };
    }
    const preset =
      OFFICE_JOB_LIST_SORT_PRESETS_ARCHIVE.find((p) => p.id === sortPresetId) ??
      OFFICE_JOB_LIST_SORT_PRESETS_ARCHIVE[0];
    return officeJobListSortParamsFromPreset(preset);
  }, [manualSort, sortPresetId]);

  const activeSortField = manualSort?.sortBy ?? null;
  const activeSortDir = manualSort?.sortDir ?? null;

  useEffect(() => {
    if (tabParam === activeTab) return;
    const next = new URLSearchParams(searchParams.toString());
    next.set("tab", activeTab);
    router.replace(`${pathname}?${next.toString()}`);
  }, [activeTab, pathname, router, searchParams, tabParam]);

  useEffect(() => {
    if (searchParams.get("jobDeleted") !== "1") return;
    setDeleteFeedback("Job deleted.");
    const next = new URLSearchParams(searchParams.toString());
    next.delete("jobDeleted");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  }, [pathname, router, searchParams]);

  useEffect(() => {
    if (!deleteFeedback) return;
    const id = window.setTimeout(() => setDeleteFeedback(null), 5000);
    return () => window.clearTimeout(id);
  }, [deleteFeedback]);

  useEffect(() => {
    getCategoryList({ active: true })
      .then((list) => setCategoryOptions(activeCategoriesSorted(list)))
      .catch(() => setCategoryOptions([]));
  }, []);

  useEffect(() => {
    if (!clientSearchOpen) return;
    const t = setTimeout(() => {
      const q = clientSearchQuery.trim();
      setClientSearchLoading(true);
      searchClients({ q: q || undefined, size: 25 })
        .then((pageRes) => setClientSearchResults(pageRes.content ?? []))
        .catch(() => setClientSearchResults([]))
        .finally(() => setClientSearchLoading(false));
    }, 320);
    return () => clearTimeout(t);
  }, [clientSearchQuery, clientSearchOpen]);

  useEffect(() => {
    const handle = (e: MouseEvent) => {
      if (
        clientFilterRef.current &&
        !clientFilterRef.current.contains(e.target as Node)
      ) {
        setClientSearchOpen(false);
        setClientSearchQuery("");
      }
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  useEffect(() => {
    if (!clientSearchOpen) return;
    const id = requestAnimationFrame(() =>
      clientSearchInputRef.current?.focus()
    );
    return () => cancelAnimationFrame(id);
  }, [clientSearchOpen]);

  useEffect(() => {
    let cancelled = false;
    setTabCountsLoading(true);
    Promise.allSettled(
      OFFICE_JOBS_ARCHIVE_TAB_KEYS.map(async (tabKey) => {
        const statuses = resolveOfficeJobsArchiveListStatuses(tabKey);
        const res = await getJobs({
          scope: OFFICE_JOB_LIST_SCOPE.ARCHIVE,
          page: 0,
          size: 1,
          ...archiveMonthParams,
          ...(statuses?.length ? { status: statuses } : {}),
          clientId: listClientFilter?.clientId,
        });
        return { tabKey, total: res.totalElements };
      })
    )
      .then((results) => {
        if (cancelled) return;
        const next: Partial<Record<OfficeJobsArchiveTabKey, number>> = {};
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
  }, [archiveMonthParams, listClientFilter?.clientId]);

  useEffect(() => {
    setLoading(true);
    setError(null);
    getJobs({
      scope: OFFICE_JOB_LIST_SCOPE.ARCHIVE,
      page,
      size: PAGE_SIZE,
      ...listSortParams,
      ...archiveMonthParams,
      ...(listStatuses?.length ? { status: listStatuses } : {}),
      priority: priorityFilter || undefined,
      category: categoryFilter !== "" ? categoryFilter : undefined,
      keyword: appliedKeyword.trim() || undefined,
      clientId: listClientFilter?.clientId,
    })
      .then((res) => {
        setData({
          content: res.content,
          totalPages: res.totalPages,
          totalElements: res.totalElements,
          size: res.size,
          number: res.number,
          first: res.first,
          last: res.last,
        });
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load jobs.");
      })
      .finally(() => setLoading(false));
  }, [
    appliedKeyword,
    archiveMonthParams,
    categoryFilter,
    listClientFilter?.clientId,
    listSortParams,
    listStatuses,
    page,
    priorityFilter,
  ]);

  const selectTab = (tabKey: OfficeJobsArchiveTabKey) => {
    if (tabKey === activeTab) return;
    const next = new URLSearchParams(searchParams.toString());
    next.set("tab", tabKey);
    router.push(`${pathname}?${next.toString()}`);
    setPage(0);
  };

  const handleSort = (field: OfficeJobListSortBy) => {
    setManualSort((prev) => {
      if (prev?.sortBy === field) {
        return {
          sortBy: field,
          sortDir: prev.sortDir === "asc" ? "desc" : "asc",
        };
      }
      return {
        sortBy: field,
        sortDir: field === "priority" ? "asc" : "desc",
      };
    });
    setPage(0);
  };

  const applyFilters = () => {
    setAppliedKeyword(keyword);
    setPage(0);
  };

  const handleJobRowClick = (
    event: React.MouseEvent<HTMLTableRowElement>,
    jobId: number
  ) => {
    if (isOfficeJobRowInteractiveTarget(event.target)) return;
    router.push(officeJobDetailHref(jobId, archiveNavContext));
  };

  const SortableTh = ({
    field,
    label,
  }: {
    field: OfficeJobListSortBy;
    label: string;
  }) => (
    <th className="px-4 py-3 font-medium text-slate-700">
      <button
        type="button"
        onClick={() => handleSort(field)}
        className="inline-flex items-center gap-1 hover:text-slate-900"
        aria-label={`Sort by ${label} ${activeSortField === field ? (activeSortDir === "asc" ? "ascending" : "descending") : ""}`}
      >
        {label}
        {activeSortField === field ? (
          activeSortDir === "asc" ? (
            <ChevronUp className="h-4 w-4 shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" />
          )
        ) : (
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        )}
      </button>
    </th>
  );

  const formatOrderAtDate = (s: string | null | undefined) => {
    if (!s) return "—";
    try {
      const d = new Date(s);
      return d.toLocaleDateString("en-GB", { dateStyle: "short" });
    } catch {
      return s;
    }
  };

  const formatDateTime = (s: string | null | undefined) => {
    if (!s) return "—";
    try {
      const d = new Date(s);
      return d.toLocaleString("en-GB", {
        dateStyle: "short",
        timeStyle: "short",
      });
    } catch {
      return s;
    }
  };

  const content = data?.content ?? [];
  const totalPages = data?.totalPages ?? 0;
  const totalElements = data?.totalElements ?? 0;
  const start = totalElements === 0 ? 0 : page * PAGE_SIZE + 1;
  const end = Math.min((page + 1) * PAGE_SIZE, totalElements);

  if (loading && !data) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <p className="text-slate-500">Loading...</p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
        <p className="font-medium">Error</p>
        <p className="mt-1 text-sm">{error}</p>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Job Archive
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          <Link
            href="/office/jobs"
            className="text-[#0070ba] hover:underline"
          >
            Back to active jobs
          </Link>
        </p>
      </div>

      {deleteFeedback ? (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {deleteFeedback}
        </div>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center justify-end gap-3">
        <div
          role="tablist"
          aria-label="Archive tabs"
          className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1"
        >
          {OFFICE_JOBS_ARCHIVE_TAB_KEYS.map((tabKey) => {
            const isActive = tabKey === activeTab;
            const count = tabCounts[tabKey];
            const countLabel =
              tabCountsLoading && count == null
                ? "..."
                : count == null
                  ? "-"
                  : String(count);
            return (
              <button
                key={tabKey}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => selectTab(tabKey)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-[#0070ba] text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                {OFFICE_JOBS_ARCHIVE_TAB_LABEL_BY_KEY[tabKey]} ({countLabel})
              </button>
            );
          })}
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[100px]">
            <label
              htmlFor="archive-filter-year"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Year
            </label>
            <select
              id="archive-filter-year"
              value={
                archiveFilterYear === ARCHIVE_REGISTERED_FILTER_ALL
                  ? ARCHIVE_REGISTERED_FILTER_ALL
                  : String(archiveFilterYear)
              }
              onChange={(e) => handleArchiveYearChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
            >
              <option value={ARCHIVE_REGISTERED_FILTER_ALL}>All</option>
              {ARCHIVE_YEAR_OPTIONS.map((year) => (
                <option key={year} value={String(year)}>
                  {year}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-[120px]">
            <label
              htmlFor="archive-filter-month"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Month
            </label>
            <select
              id="archive-filter-month"
              value={
                archiveFilterMonth === ARCHIVE_REGISTERED_FILTER_ALL
                  ? ARCHIVE_REGISTERED_FILTER_ALL
                  : String(archiveFilterMonth)
              }
              onChange={(e) => handleArchiveMonthChange(e.target.value)}
              disabled={archiveFilterYear === ARCHIVE_REGISTERED_FILTER_ALL}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba] disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
            >
              {archiveFilterYear === ARCHIVE_REGISTERED_FILTER_ALL ? (
                <option value={ARCHIVE_REGISTERED_FILTER_ALL}>All</option>
              ) : (
                ARCHIVE_MONTH_OPTIONS.map((opt) => (
                  <option key={opt.value} value={String(opt.value)}>
                    {opt.label}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>
        <div className="min-w-[160px]">
          <label
            htmlFor="archive-filter-sort"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Sort
          </label>
          <select
            id="archive-filter-sort"
            value={manualSort ? "" : sortPresetId}
            onChange={(e) => {
              const v = e.target.value as OfficeJobListSortPresetId;
              if (!v) return;
              setSortPresetId(v);
              setManualSort(null);
              setPage(0);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
          >
            {manualSort ? (
              <option value="">Column sort (custom)</option>
            ) : null}
            {OFFICE_JOB_LIST_SORT_PRESETS_ARCHIVE.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-[140px]">
          <label
            htmlFor="archive-filter-priority"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Priority
          </label>
          <select
            id="archive-filter-priority"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(0);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
          >
            <option value="">All</option>
            {PRIORITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div
          ref={clientFilterRef}
          className="relative min-w-[220px] max-w-[min(100%,280px)]"
        >
          <span className="mb-1 block text-xs font-medium text-slate-600">
            Client
          </span>
          <div className="flex items-stretch gap-2">
            <button
              type="button"
              id="archive-filter-client"
              aria-expanded={clientSearchOpen}
              aria-haspopup="listbox"
              onClick={() => setClientSearchOpen((o) => !o)}
              className="flex min-h-[38px] flex-1 items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
            >
              <span
                className={
                  listClientFilter ? "truncate font-medium" : "text-slate-400"
                }
              >
                {listClientFilter
                  ? `${listClientFilter.code} — ${listClientFilter.name}`
                  : "All clients"}
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${clientSearchOpen ? "rotate-180" : ""}`}
                aria-hidden
              />
            </button>
            {listClientFilter ? (
              <button
                type="button"
                onClick={() => {
                  setListClientFilter(null);
                  setClientSearchQuery("");
                  setClientSearchOpen(false);
                  setPage(0);
                }}
                className="inline-flex shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white px-2 text-slate-500 hover:bg-slate-50 hover:text-slate-700"
                aria-label="Clear client filter"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>
          {clientSearchOpen && (
            <div className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-lg border border-slate-300 bg-white shadow-lg">
              <div className="border-b border-slate-100 p-1.5">
                <input
                  ref={clientSearchInputRef}
                  type="search"
                  value={clientSearchQuery}
                  onChange={(e) => setClientSearchQuery(e.target.value)}
                  placeholder="Search by code or name…"
                  autoComplete="off"
                  aria-controls="archive-client-results"
                  className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                />
              </div>
              <ul
                id="archive-client-results"
                role="listbox"
                aria-label="Clients"
                className="max-h-48 overflow-y-auto py-1"
              >
                {clientSearchLoading ? (
                  <li className="flex items-center justify-center gap-2 px-3 py-4 text-sm text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    Searching…
                  </li>
                ) : clientSearchResults.length === 0 ? (
                  <li className="px-3 py-3 text-sm text-slate-500">
                    No clients match. Try another search.
                  </li>
                ) : (
                  clientSearchResults.map((c) => (
                    <li key={c.clientId} role="presentation">
                      <button
                        type="button"
                        role="option"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setListClientFilter({
                            clientId: c.clientId,
                            code: c.code,
                            name: c.name,
                          });
                          setClientSearchQuery("");
                          setClientSearchOpen(false);
                          setPage(0);
                        }}
                        className="flex w-full px-3 py-2 text-left text-sm hover:bg-slate-100 focus:bg-slate-100 focus:outline-none"
                      >
                        <span className="font-medium text-slate-900">
                          {c.code}
                        </span>
                        <span className="ml-2 truncate text-slate-600">
                          {c.name}
                        </span>
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </div>
          )}
        </div>
        <div className="min-w-[160px]">
          <label
            htmlFor="archive-filter-category"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Category
          </label>
          <select
            id="archive-filter-category"
            value={categoryFilter}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "__manage__") {
                openManageCategories((list) => {
                  const active = activeCategoriesSorted(list);
                  setCategoryOptions(active);
                  setCategoryFilter((prev) => {
                    if (prev && !active.some((c) => c.code === prev)) {
                      setPage(0);
                      return "";
                    }
                    return prev;
                  });
                });
                return;
              }
              setCategoryFilter(v);
              setPage(0);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
          >
            <option value="">All categories</option>
            {categoryOptions.map((c) => (
              <option key={c.categoryId} value={c.code}>
                {c.name}
              </option>
            ))}
            <option value="__manage__">Manage categories…</option>
          </select>
        </div>
        <div className="min-w-[220px] flex-1 basis-[200px]">
          <span className="mb-1 block text-xs font-medium text-slate-600">
            Keyword
          </span>
          <div className="relative">
            <Search
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <input
              id="archive-filter-keyword"
              type="search"
              placeholder="Job no., order no., remarks…"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && applyFilters()}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
              aria-label="Search archived jobs"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={applyFilters}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#0070ba] focus:ring-offset-2"
        >
          Apply
        </button>
      </div>

      {loading && data ? (
        <div className="mb-3 flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Refreshing…
        </div>
      ) : null}

      {content.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-12 text-center">
          <Archive className="mx-auto h-12 w-12 text-slate-400" />
          <p className="mt-3 font-medium text-slate-700">No archived jobs</p>
          <p className="mt-1 text-sm text-slate-500">
            {priorityFilter ||
            categoryFilter ||
            appliedKeyword ||
            listClientFilter ||
            activeTab !== "all"
              ? "No jobs match your filters. Try changing or clearing filters."
              : "Completed or cancelled jobs will appear here."}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[840px] text-left text-sm">
              <thead className="bg-slate-50/80">
                <tr className="border-b border-slate-200">
                  <SortableTh field="priority" label="Priority" />
                  <th className="px-4 py-3 font-medium text-slate-700">
                    Status
                  </th>
                  <th className="px-4 py-3 font-medium text-slate-700">
                    Job No.
                  </th>
                  <th className="px-4 py-3 font-medium text-slate-700">
                    Order No.
                  </th>
                  <th className="px-4 py-3 font-medium text-slate-700">
                    Client
                  </th>
                  <th className="px-4 py-3 font-medium text-slate-700">
                    Order at
                  </th>
                  <SortableTh field="updatedAt" label="Updated" />
                  <th className="px-4 py-3 font-medium text-slate-700">By</th>
                  <th className="w-0 px-4 py-3" aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {content.map((job, i) => (
                    <tr
                      key={job.jobId}
                      onClick={(event) => handleJobRowClick(event, job.jobId)}
                      className={`group cursor-pointer border-b border-l-[3px] border-b-slate-200 last:border-b-0 hover:bg-slate-50/80 ${
                        i % 2 === 1 ? "bg-slate-50/30" : "bg-white"
                      } ${getJobListPriorityRowClass(job.priority)} ${getJobListPriorityAccentBarClass(job.priority)}`}
                    >
                      <td className="px-4 py-3">
                        <span className={getJobListPriorityCellClass(job.priority)}>
                          {formatJobListPriority(job.priority)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${getOfficeJobListStatusBadgeClass(job.status)}`}
                        >
                          {formatOfficeJobStatusLabel(job.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={officeJobDetailHref(job.jobId, archiveNavContext)}
                          className="font-semibold text-[#0070ba] hover:underline"
                        >
                          {job.jobNo}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {job.orderNo ?? "—"}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">
                        {job.clientName ?? `#${job.clientId}`}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatOrderAtDate(job.orderAt)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatDateTime(job.updatedAt ?? job.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {job.createdByName?.trim() || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end">
                          <Link
                            href={officeJobDetailHref(job.jobId, archiveNavContext)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-600 opacity-0 transition-opacity hover:bg-slate-100 hover:text-[#0070ba] focus-visible:opacity-100 group-hover:opacity-100"
                            title="View detail"
                          >
                            <ExternalLink className="h-4 w-4" aria-hidden />
                            <span className="sr-only sm:not-sr-only">Detail</span>
                          </Link>
                        </div>
                      </td>
                    </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/50 px-4 py-3">
              <p className="text-sm text-slate-600">
                {totalElements > 0 ? `${start}–${end} of ${totalElements}` : "0"}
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
                  Page {page + 1} of {totalPages}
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
          )}
        </div>
      )}
    </div>
  );
}

export default function OfficeJobsArchivePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[240px] items-center justify-center">
          <p className="text-slate-500">Loading...</p>
        </div>
      }
    >
      <OfficeJobsArchivePageContent />
    </Suspense>
  );
}
