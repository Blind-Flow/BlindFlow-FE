"use client";

import { useState, useCallback, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getUser, updateUser } from "@/lib/api/users";
import { WORLD_BLINDS_CLIENT_ID } from "@/constants/worldBlindsClient";
import {
  STAFF_ROLE_OPTIONS,
  canAssignMasterOffice,
  isStaffRole,
} from "@/lib/users/userFormRules";
import { updateUserErrorMessage } from "@/lib/users/userAccountErrors";
import type { Role } from "@/types/user";

export default function EditUserPage() {
  const params = useParams();
  const router = useRouter();
  const userId =
    typeof params.userId === "string"
      ? parseInt(params.userId, 10)
      : NaN;

  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<Extract<Role, "OFFICE" | "WORKER">>("OFFICE");
  const [isMaster, setIsMaster] = useState(false);
  // Factory Status 장부 쓰기 권한(F5, #360) — Office만. Master는 항상 쓰기 가능이라 저장값과 무관
  const [canEditFactoryStatus, setCanEditFactoryStatus] = useState(false);
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [redirectClientId, setRedirectClientId] = useState<number | null>(null);

  useEffect(() => {
    if (Number.isNaN(userId)) {
      setLoading(false);
      setError("Invalid user ID.");
      return;
    }
    getUser(userId)
      .then((user) => {
        if (user.role === "CLIENT") {
          setRedirectClientId(user.clientId ?? null);
          return;
        }
        if (!isStaffRole(user.role)) {
          setError("This account cannot be edited from Staff.");
          return;
        }
        setEmail(user.email);
        setFullName(user.fullName);
        setRole(user.role);
        setIsMaster(user.isMaster);
        setCanEditFactoryStatus(user.canEditFactoryStatus);
        setPhone(user.phone ?? "");
        setAddress(user.address ?? "");
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load user.");
      })
      .finally(() => setLoading(false));
  }, [userId]);

  useEffect(() => {
    if (redirectClientId == null) return;
    router.replace(`/office/clients/${redirectClientId}/members/${userId}/edit`);
  }, [redirectClientId, router, userId]);

  const masterOfficeAllowed = canAssignMasterOffice(role);

  useEffect(() => {
    if (!masterOfficeAllowed) {
      setIsMaster(false);
    }
  }, [masterOfficeAllowed]);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (Number.isNaN(userId)) return;
      setError(null);
      const body = {
        email: email.trim(),
        fullName: fullName.trim(),
        clientId: WORLD_BLINDS_CLIENT_ID,
        role,
        isMaster: masterOfficeAllowed ? isMaster : false,
        // Worker로 바꾸면 끈다(장부는 Office 화면)
        canEditFactoryStatus: masterOfficeAllowed ? canEditFactoryStatus : false,
        phone: phone.trim() || undefined,
        address: address.trim() || undefined,
      };
      if (!body.email) {
        setError("Please enter email.");
        return;
      }
      if (!body.fullName) {
        setError("Please enter name.");
        return;
      }
      setSubmitting(true);
      updateUser(userId, body)
        .then(() => router.push("/office/users"))
        .catch((err) => {
          setError(updateUserErrorMessage(err));
        })
        .finally(() => setSubmitting(false));
    },
    [userId, email, fullName, role, isMaster, canEditFactoryStatus, masterOfficeAllowed, phone, address, router]
  );

  if (loading || redirectClientId != null) {
    return (
      <div className="flex min-h-[200px] items-center justify-center">
        <p className="text-slate-500">Loading...</p>
      </div>
    );
  }

  if (error && !email && !fullName) {
    return (
      <div className="space-y-4">
        <Link
          href="/office/users"
          className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to list
        </Link>
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in mx-auto max-w-xl">
      <div className="mb-6 flex items-center gap-4">
        <Link
          href="/office/users"
          className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to list
        </Link>
      </div>

      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
        Edit staff
      </h1>

      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {error}
          </div>
        )}

        <section className="rounded-xl border border-slate-300 bg-white p-4 shadow-sm">
          <div className="space-y-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <label htmlFor="user-email" className="text-sm text-slate-600 sm:w-28">
                Email <span className="text-red-500">*</span>
              </label>
              <input
                id="user-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@example.com"
                required
                autoComplete="email"
                className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
              />
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <label htmlFor="user-fullName" className="text-sm text-slate-600 sm:w-28">
                Name <span className="text-red-500">*</span>
              </label>
              <input
                id="user-fullName"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. John Doe"
                required
                className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
              />
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <label htmlFor="user-role" className="text-sm text-slate-600 sm:w-28">
                Role
              </label>
              <select
                id="user-role"
                value={role}
                onChange={(e) =>
                  setRole(e.target.value as Extract<Role, "OFFICE" | "WORKER">)
                }
                className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
              >
                {STAFF_ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            {masterOfficeAllowed ? (
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                <span className="text-sm text-slate-600 sm:w-28">Master</span>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isMaster}
                    onChange={(e) => setIsMaster(e.target.checked)}
                    className="rounded border-slate-300 text-[#0070ba] focus:ring-[#0070ba]"
                  />
                  <span className="text-sm text-slate-700">Master office</span>
                </label>
              </div>
            ) : null}
            {masterOfficeAllowed ? (
              <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-3">
                <span className="text-sm text-slate-600 sm:w-28 sm:pt-0.5">Factory Status</span>
                <div>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      // Master는 항상 쓰기 가능 — 켜진 채로 잠가 보여 준다(저장값은 그대로 보냄)
                      checked={isMaster || canEditFactoryStatus}
                      disabled={isMaster}
                      onChange={(e) => setCanEditFactoryStatus(e.target.checked)}
                      className="rounded border-slate-300 text-[#0070ba] focus:ring-[#0070ba] disabled:opacity-60"
                    />
                    <span className={`text-sm ${isMaster ? "text-slate-500" : "text-slate-700"}`}>
                      Can edit the ledger
                    </span>
                  </label>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {isMaster
                      ? "Master offices can always edit."
                      : "Without this, the ledger is read-only (view and export only)."}
                  </p>
                </div>
              </div>
            ) : null}
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <label htmlFor="user-phone" className="text-sm text-slate-600 sm:w-28">
                Phone
              </label>
              <input
                id="user-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="010-0000-0000"
                className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
              />
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-3">
              <label htmlFor="user-address" className="text-sm text-slate-600 sm:w-28">
                Address
              </label>
              <textarea
                id="user-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Optional"
                rows={2}
                className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
              />
            </div>
          </div>
        </section>

        <div className="flex gap-3 border-t border-slate-200 pt-6">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
          >
            {submitting ? "Saving…" : "Save"}
          </button>
          <Link
            href="/office/users"
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
