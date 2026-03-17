"use client";

import { useEffect, useState, useCallback, useRef } from "react";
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
  X,
} from "lucide-react";
import { getJobs } from "@/lib/api/jobs";
import { searchClients, getClient } from "@/lib/api/clients";
import { getCategoryList } from "@/lib/api/categories";
import type { JobSummaryResponse } from "@/types/job";
import type { ClientResponse } from "@/types/client";
import type { CategoryResponse } from "@/types/category";

const PAGE_SIZE = 20;
const CLIENT_SEARCH_SIZE = 20;
type SortDir = "asc" | "desc";
type SortBy = "createdAt" | "orderAt" | "jobNo" | "estimateDelivery" | "confirmAt" | "priority";

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "PENDING", label: "Pending" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "COMPLETED", label: "Completed" },
];

const PRIORITY_OPTIONS: { value: string; label: string }[] = [
  { value: "HIGH", label: "Urgent / High" },
  { value: "NORMAL", label: "Normal" },
  { value: "LOW", label: "Low" },
];

export default function OfficeJobsListPage() {
  const [page, setPage] = useState(0);
  const [sortBy, setSortBy] = useState<SortBy>("priority");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [priorityFilter, setPriorityFilter] = useState<string>("");
  const [clientIdFilter, setClientIdFilter] = useState<number | "">("");
  const [selectedClientName, setSelectedClientName] = useState<string>("");
  const [clientSearchQuery, setClientSearchQuery] = useState("");
  const [clientSearchResults, setClientSearchResults] = useState<ClientResponse[]>([]);
  const [clientSearchOpen, setClientSearchOpen] = useState(false);
  const clientSearchRef = useRef<HTMLDivElement>(null);
  const [categoryFilter, setCategoryFilter] = useState<number | "">("");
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

  // Load selected client name when clientIdFilter is set (e.g. after refresh)
  useEffect(() => {
    if (clientIdFilter === "" || selectedClientName !== "") return;
    getClient(Number(clientIdFilter))
      .then((c) => c && setSelectedClientName(c.name))
      .catch(() => {});
  }, [clientIdFilter, selectedClientName]);

  // Debounced client search
  useEffect(() => {
    if (!clientSearchQuery.trim()) {
      setClientSearchResults([]);
      return;
    }
    const t = setTimeout(() => {
      searchClients({ q: clientSearchQuery.trim(), page: 0, size: CLIENT_SEARCH_SIZE })
        .then((res) => setClientSearchResults(res.content))
        .catch(() => setClientSearchResults([]));
    }, 300);
    return () => clearTimeout(t);
  }, [clientSearchQuery]);

  useEffect(() => {
    getCategoryList()
      .then((list) => setCategoryOptions(list.filter((c) => c.isActive).sort((a, b) => a.sortOrder - b.sortOrder)))
      .catch(() => setCategoryOptions([]));
  }, []);

  useEffect(() => {
    setLoading(true);
    setError(null);
    getJobs({
      page,
      size: PAGE_SIZE,
      sortBy,
      sortDir,
      status: statusFilter ? [statusFilter] : undefined,
      priority: priorityFilter || undefined,
      clientId: clientIdFilter !== "" ? Number(clientIdFilter) : undefined,
      category: categoryFilter !== "" ? String(categoryFilter) : undefined,
      keyword: appliedKeyword.trim() || undefined,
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
  }, [page, sortBy, sortDir, statusFilter, priorityFilter, clientIdFilter, categoryFilter, appliedKeyword]);

  const handleSort = (field: SortBy) => {
    if (sortBy === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortDir("desc");
    }
    setPage(0);
  };

  const selectClient = useCallback((c: ClientResponse) => {
    setClientIdFilter(c.clientId);
    setSelectedClientName(c.name);
    setClientSearchQuery("");
    setClientSearchResults([]);
    setClientSearchOpen(false);
    setPage(0);
  }, []);

  const clearClientFilter = useCallback(() => {
    setClientIdFilter("");
    setSelectedClientName("");
    setClientSearchQuery("");
    setClientSearchResults([]);
    setClientSearchOpen(false);
    setPage(0);
  }, []);

  // Click outside to close client search dropdown
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (clientSearchRef.current && !clientSearchRef.current.contains(e.target as Node)) {
        setClientSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const applyFilters = () => {
    setAppliedKeyword(keyword);
    setPage(0);
  };

  const content = data?.content ?? [];
  const totalPages = data?.totalPages ?? 1;
  const totalElements = data?.totalElements ?? 0;
  const start = data ? data.number * data.size + 1 : 0;
  const end = data ? Math.min((data.number + 1) * data.size, data.totalElements) : 0;

  const SortableTh = ({
    field,
    label,
  }: {
    field: SortBy;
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
          <p className="mt-1 text-sm text-slate-500">
            Total {totalElements}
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

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
        <div className="min-w-[120px]">
          <label htmlFor="filter-status" className="mb-1 block text-xs font-medium text-slate-600">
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
        <div className="min-w-[140px]">
          <label htmlFor="filter-priority" className="mb-1 block text-xs font-medium text-slate-600">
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
        <div className="min-w-[200px]" ref={clientSearchRef}>
          <label htmlFor="filter-client" className="mb-1 block text-xs font-medium text-slate-600">
            Client
          </label>
          <div className="relative">
            {clientIdFilter !== "" ? (
              <div className="flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900">
                <span className="min-w-0 flex-1 truncate">{selectedClientName || `#${clientIdFilter}`}</span>
                <button
                  type="button"
                  onClick={clearClientFilter}
                  className="shrink-0 rounded p-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-700"
                  aria-label="Clear client filter"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <>
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
                <input
                  id="filter-client"
                  type="text"
                  placeholder="Search client by name or code..."
                  value={clientSearchQuery}
                  onChange={(e) => {
                    setClientSearchQuery(e.target.value);
                    setClientSearchOpen(true);
                  }}
                  onFocus={() => clientSearchQuery && setClientSearchOpen(true)}
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                  aria-label="Search client"
                />
                {clientSearchOpen && clientSearchResults.length > 0 && (
                  <ul
                    className="absolute left-0 right-0 top-full z-10 mt-1 max-h-60 overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
                    role="listbox"
                  >
                    {clientSearchResults.map((c) => (
                      <li
                        key={c.clientId}
                        role="option"
                        className="cursor-pointer px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
                        onClick={() => selectClient(c)}
                      >
                        <span className="font-medium">{c.name}</span>
                        {c.code ? (
                          <span className="ml-2 text-slate-500">{c.code}</span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
                {clientSearchOpen && clientSearchQuery.trim() && clientSearchResults.length === 0 && (
                  <div className="absolute left-0 right-0 top-full z-10 mt-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-500 shadow-lg">
                    No clients found.
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        <div className="min-w-[160px]">
          <label htmlFor="filter-category" className="mb-1 block text-xs font-medium text-slate-600">
            Category
          </label>
          <select
            id="filter-category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value === "" ? "" : Number(e.target.value));
              setPage(0);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
          >
            <option value="">All categories</option>
            {categoryOptions.map((c) => (
              <option key={c.categoryId} value={c.categoryId}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-[200px]">
          <label htmlFor="filter-keyword" className="mb-1 block text-xs font-medium text-slate-600">
            Job No / Order No
          </label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              id="filter-keyword"
              type="search"
              placeholder="Search by Job No or Order No"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && applyFilters()}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
              aria-label="Search by Job No or Order No"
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
            {statusFilter || priorityFilter || clientIdFilter || categoryFilter || appliedKeyword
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
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="bg-slate-50/80">
                <tr className="border-b border-slate-300">
                  <th className="w-10 px-2 py-3 text-center text-xs font-medium text-slate-500">#</th>
                  <SortableTh field="priority" label="Priority" />
                  <SortableTh field="jobNo" label="Job No." />
                  <th className="px-4 py-3 font-medium text-slate-700">Order No.</th>
                  <th className="px-4 py-3 font-medium text-slate-700">Status</th>
                  <th className="px-4 py-3 font-medium text-slate-700">Client</th>
                  <th className="px-4 py-3 font-medium text-slate-700">Bay</th>
                  <SortableTh field="orderAt" label="Order at" />
                  <SortableTh field="confirmAt" label="Confirmed at" />
                  <SortableTh field="estimateDelivery" label="Est. delivery" />
                  <th className="px-4 py-3 font-medium text-slate-700">Progress</th>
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
                          job.priority?.toUpperCase() === "URGENT" || job.priority?.toUpperCase() === "HIGH"
                            ? "font-medium text-red-600"
                            : "text-slate-600"
                        }
                      >
                        {job.priority ?? "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{job.jobNo}</td>
                    <td className="px-4 py-3 text-slate-600">{job.orderNo ?? "—"}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {job.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {job.clientName ?? `#${job.clientId}`}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{job.bayNumber ?? "—"}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDateTime(job.orderAt)}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDateTime(job.confirmAt)}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(job.estimateDelivery)}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {job.totalSteps != null && job.totalSteps > 0
                        ? `${job.completedSteps ?? 0}/${job.totalSteps} (${Math.round(((job.completedSteps ?? 0) / job.totalSteps) * 100)}%)`
                        : "—"}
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
