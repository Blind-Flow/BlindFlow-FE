"use client";

import { useEffect, useState, useCallback } from "react";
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
import { getUsers, deleteUser, resetPassword, activateUser } from "@/lib/api/users";
import { WORLD_BLINDS_CLIENT_ID } from "@/constants/worldBlindsClient";
import { getOfficeUserIdFromToken } from "@/lib/auth/jwtPayload";
import { useOfficeNavDropdown } from "@/app/office/_components/useOfficeNavDropdown";
import {
  USERS_PAGE_SIZE,
  buildUsersSortParam,
  type UsersSortField,
  type UsersSortDir,
} from "@/lib/users/listQuery";
import {
  activateUserErrorMessage,
  usersListErrorMessage,
} from "@/lib/users/userAccountErrors";
import type { UserListResponse } from "@/types/user";

type StaffRole = "OFFICE" | "WORKER";

const ROLE_LABEL: Record<StaffRole, string> = {
  OFFICE: "Office",
  WORKER: "Worker",
};

const ROLE_FILTER_OPTIONS: { value: "" | StaffRole; label: string }[] = [
  { value: "", label: "All" },
  { value: "OFFICE", label: "Office" },
  { value: "WORKER", label: "Worker" },
];

export default function UsersListPage() {
  const [page, setPage] = useState(0);
  const [sortField, setSortField] = useState<UsersSortField>("fullName");
  const [sortDir, setSortDir] = useState<UsersSortDir>("asc");
  const [roleFilter, setRoleFilter] = useState<StaffRole | "">("");
  const [fullNameQuery, setFullNameQuery] = useState("");
  const [debouncedFullName, setDebouncedFullName] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const { open: filtersOpen, rootRef: filtersRef, toggle: toggleFilters } = useOfficeNavDropdown();
  const [data, setData] = useState<{
    content: UserListResponse[];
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
  const [resettingId, setResettingId] = useState<number | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      const next = fullNameQuery.trim();
      setDebouncedFullName((prev) => {
        if (prev !== next) setPage(0);
        return next;
      });
    }, 350);
    return () => clearTimeout(t);
  }, [fullNameQuery]);

  const sortParam = buildUsersSortParam(sortField, sortDir);
  const hasActiveFilters = debouncedFullName !== "" || roleFilter !== "";

  const fetchList = useCallback(() => {
    setLoading(true);
    setError(null);
    getUsers({
      page,
      size: USERS_PAGE_SIZE,
      sort: sortParam,
      clientId: WORLD_BLINDS_CLIENT_ID,
      role: roleFilter || undefined,
      fullName: debouncedFullName || undefined,
      isActive: showInactive ? undefined : true,
    })
      .then((usersRes) => {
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
        setError(usersListErrorMessage(err));
      })
      .finally(() => setLoading(false));
  }, [page, sortParam, roleFilter, debouncedFullName, showInactive]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const handleDelete = (user: UserListResponse) => {
    const currentUserId = getOfficeUserIdFromToken();
    const isSelf = currentUserId != null && currentUserId === user.userId;
    const message = isSelf
      ? `Deactivate user "${user.fullName}"? This will deactivate your account. You will be signed out on your next action and will not be able to sign in again until reactivated.`
      : `Deactivate user "${user.fullName}"?`;
    if (!confirm(message)) return;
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

  const handleActivate = (user: UserListResponse) => {
    if (!confirm(`Activate user "${user.fullName}"?`)) return;
    setActivatingId(user.userId);
    setSuccessMessage(null);
    activateUser(user.userId)
      .then(() => {
        setSuccessMessage(
          "Account activated. User can sign in with their existing password, or reset it from the list."
        );
        setTimeout(() => setSuccessMessage(null), 5000);
        fetchList();
      })
      .catch((err) => {
        alert(activateUserErrorMessage(err));
      })
      .finally(() => setActivatingId(null));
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

  const handleSort = (field: UsersSortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
    setPage(0);
  };

  const clearFilters = () => {
    setFullNameQuery("");
    setRoleFilter("");
    setPage(0);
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

  const SortableTh = ({
    field,
    label,
  }: {
    field: UsersSortField;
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
            World Blinds · Total {totalElements}
          </p>
        </div>
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:justify-end">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              type="search"
              placeholder="Search by name..."
              value={fullNameQuery}
              onChange={(e) => setFullNameQuery(e.target.value)}
              className="w-full min-w-[160px] rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba] sm:w-44"
              aria-label="Search staff by name"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value === "" ? "" : (e.target.value as StaffRole));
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

      {!loading && content.length === 0 && !hasActiveFilters ? (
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
      ) : !loading && content.length === 0 && hasActiveFilters ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-12 text-center">
          <Search className="mx-auto h-12 w-12 text-slate-400" />
          <p className="mt-3 font-medium text-slate-700">No staff match your filters</p>
          <p className="mt-1 text-sm text-slate-500">
            Try different name or role filters.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 text-sm font-medium text-[#0070ba] hover:underline"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-300 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50/80">
                <tr className="border-b border-slate-300">
                  <th className="w-10 px-2 py-3 text-center text-xs font-medium text-slate-500">#</th>
                  <th className="px-4 py-3 font-medium text-slate-700">Email</th>
                  <SortableTh field="fullName" label="Name" />
                  <th className="px-4 py-3 font-medium text-slate-700">Phone</th>
                  <SortableTh field="role" label="Role" />
                  <th className="px-4 py-3 font-medium text-slate-700">Master</th>
                  <th className="px-4 py-3 font-medium text-slate-700" title="Can edit the Factory Status ledger">
                    Ledger
                  </th>
                  <th className="px-4 py-3 font-medium text-slate-700">Status</th>
                  <th className="w-0 px-4 py-3" aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {content.map((u, i) => (
                  <tr
                    key={u.userId}
                    className={`border-b border-slate-200 last:border-b-0 hover:bg-slate-50 ${
                      !u.isActive ? "bg-slate-50/80 text-slate-600" : ""
                    }`}
                  >
                    <td className="w-10 px-2 py-3 text-center text-xs text-slate-500">
                      {(data?.number ?? 0) * (data?.size ?? USERS_PAGE_SIZE) + i + 1}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{u.email}</td>
                    <td className="px-4 py-3 text-slate-900">{u.fullName}</td>
                    <td className="px-4 py-3 text-slate-600">{u.phone ?? "—"}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {ROLE_LABEL[u.role as StaffRole] ?? u.role}
                    </td>
                    <td className="px-4 py-3">
                      {u.isMaster ? (
                        <span className="text-xs font-medium text-amber-700">Y</span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    {/* Factory Status 장부 쓰기(F5, #360): Master는 항상, 그 외 Office는 플래그 */}
                    <td className="px-4 py-3">
                      {u.role === "OFFICE" && (u.isMaster || u.canEditFactoryStatus) ? (
                        <span
                          className="text-xs font-medium text-emerald-700"
                          title={u.isMaster ? "Master offices can always edit" : undefined}
                        >
                          {u.isMaster ? "Y (Master)" : "Y"}
                        </span>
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
                        {u.isActive ? (
                          <>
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
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleActivate(u)}
                            disabled={activatingId === u.userId}
                            className="rounded-md px-2 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                          >
                            {activatingId === u.userId ? "…" : "Activate"}
                          </button>
                        )}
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
