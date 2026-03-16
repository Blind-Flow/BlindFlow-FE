"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  Plus,
  Users,
  Pencil,
  ChevronLeft,
  ChevronRight,
  Trash2,
  KeyRound,
  Search,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
} from "lucide-react";
import { getUsers, deleteUser, resetPassword } from "@/lib/api/users";
import { getClients } from "@/lib/api/clients";
import type { UserListResponse, Role } from "@/types/user";
import type { ClientResponse } from "@/types/client";

const PAGE_SIZE = 20;
const CLIENT_LIST_SIZE = 500;
type SortDir = "asc" | "desc";

const ROLE_LABEL: Record<Role, string> = {
  OFFICE: "Office",
  WORKER: "Worker",
  CLIENT: "Client",
};

const ROLE_FILTER_OPTIONS: { value: "" | Role; label: string }[] = [
  { value: "", label: "All" },
  { value: "CLIENT", label: "Client" },
  { value: "OFFICE", label: "Office" },
  { value: "WORKER", label: "Worker" },
];

export default function UsersListPage() {
  const [page, setPage] = useState(0);
  const [sortField, setSortField] = useState<"role" | "fullName" | "email">("role");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [roleFilter, setRoleFilter] = useState<Role | "">("");
  const [searchQuery, setSearchQuery] = useState("");
  const [data, setData] = useState<{
    content: UserListResponse[];
    totalPages: number;
    totalElements: number;
    size: number;
    number: number;
    first: boolean;
    last: boolean;
  } | null>(null);
  const [clientMap, setClientMap] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [resettingId, setResettingId] = useState<number | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const sortParam = `${sortField},${sortDir}`;
  const fetchList = () => {
    setLoading(true);
    setError(null);
    Promise.all([
      getUsers({ page, size: PAGE_SIZE, sort: sortParam, role: roleFilter || undefined }),
      getClients({ page: 0, size: CLIENT_LIST_SIZE }).then((res) => {
        const map: Record<number, string> = {};
        res.content.forEach((c: ClientResponse) => {
          map[c.clientId] = c.name;
        });
        setClientMap(map);
      }),
    ])
      .then(([usersRes]) => {
        setData({
          content: usersRes.content,
          totalPages: usersRes.totalPages,
          totalElements: usersRes.totalElements,
          size: usersRes.size,
          number: usersRes.number,
          first: usersRes.first,
          last: usersRes.last,
        });
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load list.");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchList();
  }, [page, sortParam, roleFilter]);

  // Frontend filter: by staff name (fullName)
  const filteredContent = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return data?.content ?? [];
    return (data?.content ?? []).filter((u) =>
      u.fullName.toLowerCase().includes(q)
    );
  }, [data?.content, searchQuery]);

  const handleDelete = (user: UserListResponse) => {
    if (!confirm(`Deactivate (delete) user "${user.fullName}"?`)) return;
    setDeletingId(user.userId);
    deleteUser(user.userId)
      .then(() => {
        fetchList();
      })
      .catch((err) => {
        alert(err instanceof Error ? err.message : "Delete failed.");
      })
      .finally(() => setDeletingId(null));
  };

  const handleResetPassword = (user: UserListResponse) => {
    if (!confirm(`Reset PW for "${user.fullName}"?`)) return;
    setResettingId(user.userId);
    setSuccessMessage(null);
    resetPassword(user.userId)
      .then(() => {
        setSuccessMessage("Password has been reset.");
        setTimeout(() => setSuccessMessage(null), 3000);
      })
      .catch((err) => {
        alert(err instanceof Error ? err.message : "Password reset failed.");
      })
      .finally(() => setResettingId(null));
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

  const handleSort = (field: "role" | "fullName" | "email") => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
    setPage(0);
  };

  const SortableTh = ({
    field,
    label,
  }: {
    field: "role" | "fullName" | "email";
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
            Staff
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
              placeholder="Search by name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-w-[200px] rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba] sm:w-56"
              aria-label="Search staff by name"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value === "" ? "" : (e.target.value as Role));
              setPage(0);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
            aria-label="Filter by role"
          >
            {ROLE_FILTER_OPTIONS.map((opt) => (
              <option key={opt.value || "all"} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <Link
            href="/office/users/new"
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

      {content.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-12 text-center">
          <Users className="mx-auto h-12 w-12 text-slate-400" />
          <p className="mt-3 font-medium text-slate-700">No staff yet</p>
          <p className="mt-1 text-sm text-slate-500">Add your first staff member.</p>
          <Link
            href="/office/users/new"
            className="mt-4 inline-flex items-center gap-2 text-[#0070ba] hover:underline"
          >
            <Plus className="h-4 w-4" />
            Add staff
          </Link>
        </div>
      ) : filteredContent.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-12 text-center">
          <Search className="mx-auto h-12 w-12 text-slate-400" />
          <p className="mt-3 font-medium text-slate-700">No staff match your search</p>
          <p className="mt-1 text-sm text-slate-500">Try a different name or clear the search.</p>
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
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50/80">
                <tr className="border-b border-slate-300">
                  <th className="w-10 px-2 py-3 text-center text-xs font-medium text-slate-500">#</th>
                  <SortableTh field="email" label="Email" />
                  <SortableTh field="fullName" label="Name" />
                  <th className="px-4 py-3 font-medium text-slate-700">Phone</th>
                  <SortableTh field="role" label="Role" />
                  <th className="px-4 py-3 font-medium text-slate-700">Client</th>
                  <th className="px-4 py-3 font-medium text-slate-700">Master</th>
                  <th className="px-4 py-3 font-medium text-slate-700">Status</th>
                  <th className="w-0 px-4 py-3" aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {filteredContent.map((u, i) => (
                  <tr
                    key={u.userId}
                    className="border-b border-slate-200 last:border-b-0 hover:bg-slate-50"
                  >
                    <td className="w-10 px-2 py-3 text-center text-xs text-slate-500">
                      {page * PAGE_SIZE + i + 1}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{u.email}</td>
                    <td className="px-4 py-3 text-slate-900">{u.fullName}</td>
                    <td className="px-4 py-3 text-slate-600">{u.phone ?? "—"}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {ROLE_LABEL[u.role]}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {u.clientId != null ? (clientMap[u.clientId] ?? `#${u.clientId}`) : "—"}
                    </td>
                    <td className="px-4 py-3">
                      {u.isMaster ? (
                        <span className="text-xs font-medium text-amber-700">Y</span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          u.isActive
                            ? "inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800"
                            : "inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600"
                        }
                      >
                        {u.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/office/users/${u.userId}/edit`}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#0070ba]"
                          title="Edit"
                        >
                          <Pencil className="h-4 w-4" />
                          <span className="sr-only sm:not-sr-only">Edit</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleResetPassword(u)}
                          disabled={resettingId === u.userId}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#0070ba] disabled:opacity-50"
                          title="Reset PW"
                        >
                          <KeyRound className="h-4 w-4" />
                          <span className="sr-only sm:not-sr-only">Reset PW</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(u)}
                          disabled={deletingId === u.userId}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-600 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                          title="Deactivate"
                        >
                          <Trash2 className="h-4 w-4" />
                          <span className="sr-only sm:not-sr-only">Deactivate</span>
                        </button>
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
