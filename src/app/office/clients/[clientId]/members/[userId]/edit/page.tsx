"use client";

import { useState, useCallback, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getUser, updateUser } from "@/lib/api/users";
import { getClient } from "@/lib/api/clients";
import { WORLD_BLINDS_CLIENT_ID } from "@/constants/worldBlindsClient";
import { updateUserErrorMessage } from "@/lib/users/userAccountErrors";

export default function EditClientMemberPage() {
  const params = useParams();
  const router = useRouter();
  const clientId =
    typeof params.clientId === "string"
      ? parseInt(params.clientId, 10)
      : NaN;
  const userId =
    typeof params.userId === "string"
      ? parseInt(params.userId, 10)
      : NaN;

  const [clientLabel, setClientLabel] = useState("");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (Number.isNaN(clientId) || Number.isNaN(userId)) {
      setLoading(false);
      setError("Invalid client or user ID.");
      return;
    }
    if (clientId === WORLD_BLINDS_CLIENT_ID) {
      setLoading(false);
      setError("World Blinds staff are managed from the Staff tab.");
      return;
    }
    Promise.all([getClient(clientId), getUser(userId)])
      .then(([client, user]) => {
        setClientLabel(`${client.name} (${client.code})`);
        if (user.role !== "CLIENT") {
          router.replace(`/office/users/${userId}/edit`);
          return;
        }
        if (user.clientId != null && user.clientId !== clientId) {
          setError("This member belongs to a different client.");
          return;
        }
        setEmail(user.email);
        setFullName(user.fullName);
        setPhone(user.phone ?? "");
        setAddress(user.address ?? "");
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load member.");
      })
      .finally(() => setLoading(false));
  }, [clientId, userId, router]);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (Number.isNaN(clientId) || Number.isNaN(userId)) return;
      setError(null);
      const body = {
        email: email.trim(),
        fullName: fullName.trim(),
        clientId,
        role: "CLIENT" as const,
        isMaster: false,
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
        .then(() => router.push(`/office/clients/${clientId}/edit#members`))
        .catch((err) => {
          setError(updateUserErrorMessage(err));
        })
        .finally(() => setSubmitting(false));
    },
    [clientId, userId, email, fullName, phone, address, router]
  );

  if (loading) {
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
          href={Number.isNaN(clientId) ? "/office/clients" : `/office/clients/${clientId}/edit#members`}
          className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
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
          href={`/office/clients/${clientId}/edit#members`}
          className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to client
        </Link>
      </div>

      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
        Edit member
      </h1>
      <p className="mt-1 text-sm text-slate-500">{clientLabel}</p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {error}
          </div>
        )}

        <section className="rounded-xl border border-slate-300 bg-white p-4 shadow-sm">
          <div className="space-y-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <label htmlFor="member-email" className="text-sm text-slate-600 sm:w-28">
                Email <span className="text-red-500">*</span>
              </label>
              <input
                id="member-email"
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
              <label htmlFor="member-fullName" className="text-sm text-slate-600 sm:w-28">
                Name <span className="text-red-500">*</span>
              </label>
              <input
                id="member-fullName"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. John Doe"
                required
                className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
              />
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <label htmlFor="member-phone" className="text-sm text-slate-600 sm:w-28">
                Phone
              </label>
              <input
                id="member-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="010-0000-0000"
                className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
              />
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-3">
              <label htmlFor="member-address" className="text-sm text-slate-600 sm:w-28">
                Address
              </label>
              <textarea
                id="member-address"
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
            href={`/office/clients/${clientId}/edit#members`}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
