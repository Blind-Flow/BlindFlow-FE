"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Briefcase,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  ExternalLink,
  Loader2,
  X,
} from "lucide-react";
import { getJobs } from "@/lib/api/jobs";
import { getCategoryList } from "@/lib/api/categories";
import { searchClients } from "@/lib/api/clients";
import type { JobSummaryResponse, OfficeJobListSortBy } from "@/types/job";
import type { CategoryResponse } from "@/types/category";
import type { ClientResponse } from "@/types/client";
import {
  OFFICE_JOB_STATUS_VALUES,
  OFFICE_JOB_STATUS_LABEL,
  JOB_LIST_PRIORITY_FILTER,
  formatJobListPriority,
  isUrgentJobListPriority,
} from "@/constants/job";
import { useOfficeCategoryModal } from "@/app/office/_components/OfficeCategoryModalContext";

const PAGE_SIZE = 20;
type SortDir = "asc" | "desc";

const STATUS_OPTIONS = OFFICE_JOB_STATUS_VALUES.map((value) => ({
  value,
  label: OFFICE_JOB_STATUS_LABEL[value],
}));

const PRIORITY_OPTIONS: { value: string; label: string }[] = [
  { value: JOB_LIST_PRIORITY_FILTER.URGENT, label: "Urgent" },
  { value: JOB_LIST_PRIORITY_FILTER.NORMAL, label: "Normal" },
  { value: JOB_LIST_PRIORITY_FILTER.LOW, label: "Low" },
];

function activeCategoriesSorted(list: CategoryResponse[]) {
  return list
    .filter((c) => c.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export default function OfficeJobsListPage() {
  const { openManageCategories } = useOfficeCategoryModal();
  const [page, setPage] = useState(0);
  const [sortBy, setSortBy] = useState<OfficeJobListSortBy>("priority");
  /** 대시보드 기본: 긴급(1) → 일반(2) → 낮음(3) — BE sortBy=priority, sortDir=ASC */
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [priorityFilter, setPriorityFilter] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [listClientFilter, setListClientFilter] = useState<{
    clientId: number;
    code: string;
    name: string;
  } | null>(null);
  const [clientSearchOpen, setClientSearchOpen] = useState(false);
  const [clientSearchQuery, setClientSearchQuery] = useState("");
  const [clientSearchResults, setClientSearchResults] = useState<ClientResponse[]>(
    []
  );
  const [clientSearchLoading, setClientSearchLoading] = useState(false);
  const clientFilterRef = useRef<HTMLDivElement>(null);
  const clientSearchInputRef = useRef<HTMLInputElement>(null);
  const [keyword, setKeyword] = useState("");
  const [appliedKeyword, setAppliedKeyword] = useState("");
  const [data, setData] = useState<{
    content: JobSummaryResponse[];
    totalPages: number;
    totalElements: number;
    size: number;
    number: number;
    first: boolean;
    last: boolean;
  } | null>(null);
  const [categoryOptions, setCategoryOptions] = useState<CategoryResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const sortDirParam = sortDir === "asc" ? "ASC" : "DESC";

  useEffect(() => {
    getCategoryList()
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
    setLoading(true);
    setError(null);
    getJobs({
      page,
      size: PAGE_SIZE,
      sortBy,
      sortDir: sortDirParam,
      status: statusFilter ? [statusFilter] : undefined,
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
    page,
    sortBy,
    sortDir,
    statusFilter,
    priorityFilter,
    categoryFilter,
    appliedKeyword,
    listClientFilter?.clientId,
  ]);

  const handleSort = (field: OfficeJobListSortBy) => {
    if (sortBy === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortDir(field === "priority" ? "asc" : "desc");
    }
    setPage(0);
  };

  const applyFilters = () => {
    setAppliedKeyword(keyword);
    setPage(0);
  };

  const content = data?.content ?? [];
  const totalPages = data?.totalPages ?? 1;
  const totalElements = data?.totalElements ?? 0;
  const start = data ? data.number * data.size + 1 : 0;
  const end = data
    ? Math.min((data.number + 1) * data.size, data.totalElements)
    : 0;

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
        aria-label={`Sort by ${label} ${sortBy === field ? (sortDir === "asc" ? "ascending" : "descending") : ""}`}
      >
        {label}
        {sortBy === field ? (
          sortDir === "asc" ? (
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

  const formatDate = (s: string | null) => {
    if (!s) return "—";
    try {
      const d = new Date(s);
      return d.toLocaleDateString("en-CA", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
    } catch {
      return s;
    }
  };

  const formatDateTime = (s: string | null) => {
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

  const formatProgress = (rate: number) => {
    if (!Number.isFinite(rate)) return "—";
    return `${Math.round(rate)}%`;
  };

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
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Jobs
          </h1>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-500">
            Dashboard for jobs currently in progress.
          </p>
        </div>
        <Link
          href="/office/jobs/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#005ea6] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
        >
          <Plus className="h-4 w-4" />
          New Job
        </Link>
      </div>

      {/* Filters — Priority → Status → Client → Category */}
      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
        <div className="min-w-[140px]">
          <label
            htmlFor="filter-priority"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Priority
          </label>
          <select
            id="filter-priority"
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
        <div className="min-w-[120px]">
          <label
            htmlFor="filter-status"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Status
          </label>
          <select
            id="filter-status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(0);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
          >
            <option value="">All</option>
            {STATUS_OPTIONS.map((opt) => (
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
              id="filter-client"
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
                  aria-controls="job-list-client-results"
                  className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                />
              </div>
              <ul
                id="job-list-client-results"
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
                        <span className="font-medium text-slate-900">{c.code}</span>
                        <span className="ml-2 truncate text-slate-600">{c.name}</span>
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
            htmlFor="filter-category"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Category
          </label>
          <select
            id="filter-category"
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
              id="filter-keyword"
              type="search"
              placeholder="Job no. or remarks…"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && applyFilters()}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
              aria-label="Search by job number or remarks"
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

      {content.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-12 text-center">
          <Briefcase className="mx-auto h-12 w-12 text-slate-400" />
          <p className="mt-3 font-medium text-slate-700">No jobs yet</p>
          <p className="mt-1 text-sm text-slate-500">
            {statusFilter ||
            priorityFilter ||
            categoryFilter ||
            appliedKeyword ||
            listClientFilter
              ? "No jobs match your filters. Try changing or clearing filters."
              : "Create your first job."}
          </p>
          <Link
            href="/office/jobs/new"
            className="mt-4 inline-flex items-center gap-2 text-[#0070ba] hover:underline"
          >
            <Plus className="h-4 w-4" />
            New Job
          </Link>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-300 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead className="bg-slate-50/80">
                <tr className="border-b border-slate-300">
                  <th className="w-10 px-2 py-3 text-center text-xs font-medium text-slate-500">
                    #
                  </th>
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
                  <th className="px-4 py-3 font-medium text-slate-700">Bay</th>
                  <th className="px-4 py-3 font-medium text-slate-700">
                    Order at
                  </th>
                  <SortableTh field="dueDate" label="Est. delivery" />
                  <SortableTh field="createdAt" label="Created" />
                  <th className="px-4 py-3 font-medium text-slate-700">
                    Progress
                  </th>
                  <th className="w-0 px-4 py-3" aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {content.map((job, i) => (
                  <tr
                    key={job.jobId}
                    className="border-b border-slate-200 last:border-b-0 hover:bg-slate-50"
                  >
                    <td className="w-10 px-2 py-3 text-center text-xs text-slate-500">
                      {page * PAGE_SIZE + i + 1}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          isUrgentJobListPriority(job.priority)
                            ? "font-medium text-red-600"
                            : "text-slate-600"
                        }
                      >
                        {formatJobListPriority(job.priority)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {job.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {job.jobNo}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {job.orderNo ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {job.clientName ?? `#${job.clientId}`}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {job.bayNumber ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatDateTime(job.orderAt)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatDate(job.estimateDelivery)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatDateTime(job.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatProgress(job.progressRate)}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/office/jobs/${job.jobId}`}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#0070ba]"
                        title="View detail"
                      >
                        <ExternalLink className="h-4 w-4" />
                        <span className="sr-only sm:not-sr-only">Detail</span>
                      </Link>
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
                  {page + 1} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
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
