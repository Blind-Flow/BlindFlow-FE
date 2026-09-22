"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Building2,
  Pencil,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Search,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  FileText,
} from "lucide-react";
import { getClients, deleteClient, activateClient } from "@/lib/api/clients";
import { CLIENTS_PAGE_SIZE } from "@/lib/clients/listQuery";
import { activateClientErrorMessage } from "@/lib/users/userAccountErrors";
import { useOfficeNavDropdown } from "@/app/office/_components/useOfficeNavDropdown";
import type { ClientResponse } from "@/types/client";

type SortDir = "asc" | "desc";

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function ClientsListPage() {
  const [page, setPage] = useState(0);
  const [sortField, setSortField] = useState<"createdAt" | "code" | "name">("createdAt");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [searchQuery, setSearchQuery] = useState("");
  const [data, setData] = useState<{
    content: ClientResponse[];
    totalPages: number;
    totalElements: number;
    size: number;
    number: number;
    first: boolean;
    last: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [activatingId, setActivatingId] = useState<number | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const { open: filtersOpen, rootRef: filtersRef, toggle: toggleFilters } = useOfficeNavDropdown();

  useEffect(() => {
    const t = setTimeout(() => {
      const next = searchQuery.trim();
      setDebouncedSearch((prev) => {
        if (prev !== next) setPage(0);
        return next;
      });
    }, 350);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const sortParam = `${sortField},${sortDir}`;
  const fetchList = () => {
    setLoading(true);
    setError(null);
    getClients({
      page,
      size: CLIENTS_PAGE_SIZE,
      sort: sortParam,
      ...(debouncedSearch !== "" ? { keyword: debouncedSearch } : {}),
      isActive: showInactive ? undefined : true,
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
        setError(err instanceof Error ? err.message : "Failed to load list.");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchList();
  }, [page, sortParam, debouncedSearch, showInactive]);

  const handleDelete = (client: ClientResponse) => {
    if (!confirm(`Deactivate client "${client.name}"?`)) return;
    setDeletingId(client.clientId);
    deleteClient(client.clientId)
      .then(() => fetchList())
      .catch((err) => {
        alert(err instanceof Error ? err.message : "Delete failed.");
      })
      .finally(() => setDeletingId(null));
  };

  const handleActivate = (client: ClientResponse) => {
    if (!confirm(`Activate client "${client.name}"?`)) return;
    setActivatingId(client.clientId);
    setSuccessMessage(null);
    activateClient(client.clientId)
      .then(() => {
        setSuccessMessage("Client activated.");
        setTimeout(() => setSuccessMessage(null), 3000);
        fetchList();
      })
      .catch((err) => {
        alert(activateClientErrorMessage(err));
      })
      .finally(() => setActivatingId(null));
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

  const content = data?.content ?? [];
  const totalPages = data?.totalPages ?? 1;
  const totalElements = data?.totalElements ?? 0;
  const start = data ? data.number * data.size + 1 : 0;
  const end = data ? Math.min((data.number + 1) * data.size, data.totalElements) : 0;
  const hasActiveSearch = debouncedSearch !== "";

  const handleSort = (field: "createdAt" | "code" | "name") => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir(field === "createdAt" ? "desc" : "asc");
    }
    setPage(0);
  };

  const SortableTh = ({
    field,
    label,
  }: {
    field: "createdAt" | "code" | "name";
    label: string;
  }) => (
    <th className="px-4 py-3 font-medium text-slate-700">
      <button
        type="button"
        onClick={() => handleSort(field)}
        className="inline-flex items-center gap-1 hover:text-slate-900"
        aria-label={`Sort by ${label} ${sortField === field ? (sortDir === "asc" ? "ascending" : "descending") : ""}`}
      >
        {label}
        {sortField === field ? (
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

  return (
    <div className="animate-fade-in">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Clients
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Total {totalElements}
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              type="search"
              placeholder="Search by code or name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-w-[200px] rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba] sm:w-56"
              aria-label="Search clients by code or name"
            />
          </div>
          <div className="relative" ref={filtersRef}>
            <button
              type="button"
              onClick={toggleFilters}
              className="rounded-lg px-2 py-2 text-sm text-slate-400 hover:text-slate-600"
              aria-label="More filters"
              aria-expanded={filtersOpen}
            >
              ···
            </button>
            {filtersOpen ? (
              <div className="absolute right-0 z-10 mt-1 w-44 rounded-lg border border-slate-200 bg-white p-3 shadow-lg">
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={showInactive}
                    onChange={(e) => {
                      setShowInactive(e.target.checked);
                      setPage(0);
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-[#0070ba] focus:ring-[#0070ba]"
                  />
                  Show inactive
                </label>
              </div>
            ) : null}
          </div>
          <Link
            href="/office/clients/new"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#005ea6] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            <Plus className="h-4 w-4" />
            Add
          </Link>
        </div>
      </div>

      {successMessage && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {successMessage}
        </div>
      )}

      {!loading && content.length === 0 && !hasActiveSearch ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-12 text-center">
          <Building2 className="mx-auto h-12 w-12 text-slate-400" />
          <p className="mt-3 font-medium text-slate-700">No clients yet</p>
          <p className="mt-1 text-sm text-slate-500">Add your first client.</p>
          <Link
            href="/office/clients/new"
            className="mt-4 inline-flex items-center gap-2 text-[#0070ba] hover:underline"
          >
            <Plus className="h-4 w-4" />
            Add client
          </Link>
        </div>
      ) : !loading && content.length === 0 && hasActiveSearch ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-12 text-center">
          <Search className="mx-auto h-12 w-12 text-slate-400" />
          <p className="mt-3 font-medium text-slate-700">No clients match your search</p>
          <p className="mt-1 text-sm text-slate-500">Try a different keyword, or clear the search.</p>
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="mt-4 text-sm font-medium text-[#0070ba] hover:underline"
          >
            Clear search
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-300 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="bg-slate-50/80">
                <tr className="border-b border-slate-300">
                  <th className="w-10 px-2 py-3 text-center text-xs font-medium text-slate-500">#</th>
                  <SortableTh field="code" label="Code" />
                  <SortableTh field="name" label="Name" />
                  <th className="px-4 py-3 font-medium text-slate-700">Status</th>
                  <SortableTh field="createdAt" label="Created" />
                  <th className="w-0 px-4 py-3" aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {content.map((c, i) => (
                  <tr
                    key={c.clientId}
                    className={`border-b border-slate-200 last:border-b-0 hover:bg-slate-50 ${
                      !c.isActive ? "bg-slate-50/80 text-slate-600" : ""
                    }`}
                  >
                    <td className="w-10 px-2 py-3 text-center text-xs text-slate-500">
                      {(data?.number ?? 0) * (data?.size ?? CLIENTS_PAGE_SIZE) + i + 1}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{c.code}</td>
                    <td className="px-4 py-3 text-slate-900">{c.name}</td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          c.isActive
                            ? "inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800"
                            : "inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600"
                        }
                      >
                        {c.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {formatDate(c.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/office/clients/${c.clientId}`}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          title="Detail"
                        >
                          <FileText className="h-4 w-4" />
                          <span className="sr-only sm:not-sr-only">Detail</span>
                        </Link>
                        {c.isActive ? (
                          <>
                            <Link
                              href={`/office/clients/${c.clientId}/edit`}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#0070ba]"
                              title="Edit"
                            >
                              <Pencil className="h-4 w-4" />
                              <span className="sr-only sm:not-sr-only">Edit</span>
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleDelete(c)}
                              disabled={deletingId === c.clientId}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-600 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                              title="Deactivate"
                            >
                              <Trash2 className="h-4 w-4" />
                              <span className="sr-only sm:not-sr-only">Deactivate</span>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleActivate(c)}
                            disabled={activatingId === c.clientId}
                            className="rounded-md px-2 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                          >
                            {activatingId === c.clientId ? "…" : "Activate"}
                          </button>
                        )}
                        <Link
                          href={`/office/clients/${c.clientId}`}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          title="Go"
                          aria-label="View detail"
                        >
                          <ChevronRight className="h-4 w-4" />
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
