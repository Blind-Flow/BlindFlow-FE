"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Plus,
  Pencil,
  ChevronLeft,
  ChevronRight,
  Trash2,
  KeyRound,
  Search,
  Users,
  X,
} from "lucide-react";
import {
  activateUser,
  deleteUser,
  getUsers,
  resetPassword,
} from "@/lib/api/users";
import { getClientUsers } from "@/lib/api/clients";
import { getOfficeUserIdFromToken } from "@/lib/auth/jwtPayload";
import {
  activateUserErrorMessage,
} from "@/lib/users/userAccountErrors";
import { USERS_PAGE_SIZE } from "@/lib/users/listQuery";
import type { UserListResponse } from "@/types/user";

/** Set by the add-member page after a CLIENT member is created (no email is sent since #325). */
const MEMBER_CREATED_QUERY = "memberCreated";
const MEMBER_CREATED_NOTICE =
  "Member created. Send them the Client portal link so they can activate their account.";

interface ClientMembersSectionProps {
  clientId: number;
  clientName: string;
}

export function ClientMembersSection({
  clientId,
  clientName,
}: ClientMembersSectionProps) {
  const [page, setPage] = useState(0);
  const [fullNameQuery, setFullNameQuery] = useState("");
  const [debouncedFullName, setDebouncedFullName] = useState("");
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
  const router = useRouter();
  const searchParams = useSearchParams();
  const [memberCreatedNotice, setMemberCreatedNotice] = useState(
    () => searchParams.get(MEMBER_CREATED_QUERY) === "1"
  );

  // Drop the one-shot query so a refresh does not show the notice again.
  useEffect(() => {
    if (searchParams.get(MEMBER_CREATED_QUERY) !== "1") return;
    router.replace(`/office/clients/${clientId}#members`, { scroll: false });
  }, [searchParams, router, clientId]);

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

  const fetchList = useCallback(() => {
    setLoading(true);
    setError(null);
    const listPromise = debouncedFullName
      ? getUsers({
          page,
          size: USERS_PAGE_SIZE,
          sort: "fullName,asc",
          role: "CLIENT",
          clientName,
          fullName: debouncedFullName,
        }).then((usersRes) => ({
          ...usersRes,
          content: usersRes.content.filter(
            (u) => u.clientId == null || u.clientId === clientId
          ),
        }))
      : getClientUsers(clientId, {
          page,
          size: USERS_PAGE_SIZE,
          sort: "fullName,asc",
        });

    listPromise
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
        setError(err instanceof Error ? err.message : "Failed to load members.");
      })
      .finally(() => setLoading(false));
  }, [page, debouncedFullName, clientName, clientId]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const handleDelete = (user: UserListResponse) => {
    const currentUserId = getOfficeUserIdFromToken();
    const isSelf = currentUserId != null && currentUserId === user.userId;
    const message = isSelf
      ? `Deactivate member "${user.fullName}"? This will deactivate your account.`
      : `Deactivate member "${user.fullName}"?`;
    if (!confirm(message)) return;
    setDeletingId(user.userId);
    deleteUser(user.userId)
      .then(() => fetchList())
      .catch((err) => {
        alert(err instanceof Error ? err.message : "Delete failed.");
      })
      .finally(() => setDeletingId(null));
  };

  const handleActivate = (user: UserListResponse) => {
    if (!confirm(`Activate member "${user.fullName}"?`)) return;
    setActivatingId(user.userId);
    setSuccessMessage(null);
    activateUser(user.userId)
      .then(() => {
        setSuccessMessage("Member activated.");
        setTimeout(() => setSuccessMessage(null), 3000);
        fetchList();
      })
      .catch((err) => {
        alert(activateUserErrorMessage(err));
      })
      .finally(() => setActivatingId(null));
  };

  // CLIENT reset returns the member to pending activation and signs them out (no email, #325).
  const handleResetActivation = (user: UserListResponse) => {
    if (
      !confirm(
        `Reset activation for "${user.fullName}"? They will be signed out and must activate their account again.`
      )
    )
      return;
    setResettingId(user.userId);
    setSuccessMessage(null);
    resetPassword(user.userId)
      .then(() => {
        setSuccessMessage("Activation reset. The member must activate their account again.");
        setTimeout(() => setSuccessMessage(null), 3000);
        fetchList();
      })
      .catch((err) => {
        alert(err instanceof Error ? err.message : "Activation reset failed.");
      })
      .finally(() => setResettingId(null));
  };

  const content = data?.content ?? [];
  const totalPages = data?.totalPages ?? 1;
  const totalElements = data?.totalElements ?? 0;
  const start = data ? data.number * data.size + 1 : 0;
  const end = data ? Math.min((data.number + 1) * data.size, data.totalElements) : 0;
  const hasNameFilter = debouncedFullName !== "";

  return (
    <section id="members" className="rounded-xl border border-slate-300 bg-white p-4 shadow-sm">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Members</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Client portal users · Total {totalElements}
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative">
            <Search
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <input
              type="search"
              placeholder="Search by name..."
              value={fullNameQuery}
              onChange={(e) => setFullNameQuery(e.target.value)}
              className="w-full min-w-[160px] rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba] sm:w-44"
              aria-label="Search members by name"
            />
          </div>
          <Link
            href={`/office/clients/${clientId}/members/new`}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#005ea6]"
          >
            <Plus className="h-4 w-4" />
            Add member
          </Link>
        </div>
      </div>

      {memberCreatedNotice && (
        <div
          className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          role="status"
        >
          <span>{MEMBER_CREATED_NOTICE}</span>
          <button
            type="button"
            onClick={() => setMemberCreatedNotice(false)}
            className="shrink-0 rounded p-0.5 text-emerald-700 hover:bg-emerald-100"
            aria-label="Dismiss"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {successMessage && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {successMessage}
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading && !data ? (
        <p className="py-8 text-center text-sm text-slate-500">Loading members...</p>
      ) : content.length === 0 && !hasNameFilter ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 py-10 text-center">
          <Users className="mx-auto h-10 w-10 text-slate-400" />
          <p className="mt-3 font-medium text-slate-700">No members yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Add the first client portal user for this organization.
          </p>
          <Link
            href={`/office/clients/${clientId}/members/new`}
            className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-[#0070ba] hover:underline"
          >
            <Plus className="h-4 w-4" />
            Add first member
          </Link>
        </div>
      ) : content.length === 0 && hasNameFilter ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 py-10 text-center">
          <Search className="mx-auto h-10 w-10 text-slate-400" />
          <p className="mt-3 font-medium text-slate-700">No members match your search</p>
          <button
            type="button"
            onClick={() => setFullNameQuery("")}
            className="mt-4 text-sm font-medium text-[#0070ba] hover:underline"
          >
            Clear search
          </button>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="bg-slate-50/80">
                <tr className="border-b border-slate-300">
                  <th className="w-10 px-2 py-3 text-center text-xs font-medium text-slate-500">#</th>
                  <th className="px-4 py-3 font-medium text-slate-700">Email</th>
                  <th className="px-4 py-3 font-medium text-slate-700">Name</th>
                  <th className="px-4 py-3 font-medium text-slate-700">Phone</th>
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
                    <td className="px-4 py-3">
                      {/* Inactive (deactivated) wins over Pending activation. */}
                      <span
                        className={
                          !u.isActive
                            ? "inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600"
                            : u.activationPending
                              ? "inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800"
                              : "inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800"
                        }
                      >
                        {!u.isActive ? "Inactive" : u.activationPending ? "Pending activation" : "Active"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {u.isActive ? (
                          <>
                            <Link
                              href={`/office/clients/${clientId}/members/${u.userId}/edit`}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#0070ba]"
                              title="Edit"
                            >
                              <Pencil className="h-4 w-4" />
                              <span className="sr-only sm:not-sr-only">Edit</span>
                            </Link>
                            {/* Already pending activation — resetting again changes nothing. */}
                            {!u.activationPending && (
                              <button
                                type="button"
                                onClick={() => handleResetActivation(u)}
                                disabled={resettingId === u.userId}
                                className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#0070ba] disabled:opacity-50"
                                title="Reset activation"
                              >
                                <KeyRound className="h-4 w-4" />
                                <span className="sr-only sm:not-sr-only">Reset activation</span>
                              </button>
                            )}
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
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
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
        </>
      )}
    </section>
  );
}
