"use client";

import { useState, useCallback, useEffect, Suspense } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Plus } from "lucide-react";
import { getClient, updateClient } from "@/lib/api/clients";
import { WORLD_BLINDS_CLIENT_ID } from "@/constants/worldBlindsClient";
import { ClientMembersSection } from "@/app/office/clients/_components/ClientMembersSection";

export default function EditClientPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[200px] items-center justify-center">
          <p className="text-slate-500">Loading...</p>
        </div>
      }
    >
      <EditClientPageContent />
    </Suspense>
  );
}

function EditClientPageContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const showAddMemberPrompt = searchParams.get("addMember") === "1";
  const clientId =
    typeof params.clientId === "string"
      ? parseInt(params.clientId, 10)
      : NaN;

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [remarks, setRemarks] = useState("");
  const [loadedClientId, setLoadedClientId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (Number.isNaN(clientId)) {
      setLoading(false);
      setError("Invalid client ID.");
      return;
    }
    getClient(clientId)
      .then((c) => {
        setCode(c.code);
        setName(c.name);
        setRemarks(c.remarks ?? "");
        setLoadedClientId(c.clientId);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load client.");
      })
      .finally(() => setLoading(false));
  }, [clientId]);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (Number.isNaN(clientId)) return;
      setError(null);
      const trimmedRemarks = remarks.trim();
      if (trimmedRemarks.length > 5000) {
        setError("Remarks must be 5000 characters or fewer.");
        return;
      }
      const body = {
        code: code.trim(),
        name: name.trim(),
        remarks: trimmedRemarks || undefined,
      };
      if (!body.code || !body.name) {
        setError("Please enter code and name.");
        return;
      }
      setSubmitting(true);
      updateClient(clientId, body)
        .then(() => router.push(`/office/clients/${clientId}`))
        .catch((err) => {
          setError(err instanceof Error ? err.message : "Update failed.");
        })
        .finally(() => setSubmitting(false));
    },
    [clientId, code, name, remarks, router]
  );

  if (loading) {
    return (
      <div className="flex min-h-[200px] items-center justify-center">
        <p className="text-slate-500">Loading...</p>
      </div>
    );
  }

  if (error && !code && !name) {
    return (
      <div className="space-y-4">
        <Link
          href="/office/clients"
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
    <div className="animate-fade-in mx-auto max-w-3xl">
      <div className="mb-6 flex items-center gap-4">
        <Link
          href={`/office/clients/${clientId}`}
          className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          Detail
        </Link>
      </div>

      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
        Edit client
      </h1>

      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        {showAddMemberPrompt && clientId !== WORLD_BLINDS_CLIENT_ID && (
          <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
            <p className="font-medium">Client created.</p>
            <p className="mt-1">Add the first member for client portal access?</p>
            <Link
              href={`/office/clients/${clientId}/members/new`}
              className="mt-2 inline-flex items-center gap-1 font-medium text-[#0070ba] hover:underline"
            >
              <Plus className="h-4 w-4" />
              Add first member
            </Link>
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {error}
          </div>
        )}

        <section className="rounded-xl border border-slate-300 bg-white p-4 shadow-sm">
          <div className="space-y-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <label
                htmlFor="client-code"
                className="text-sm text-slate-600 sm:w-28"
              >
                Code <span className="text-red-500">*</span>
              </label>
              <input
                id="client-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. CLIENT-01"
                required
                className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
              />
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <label
                htmlFor="client-name"
                className="text-sm text-slate-600 sm:w-28"
              >
                Name <span className="text-red-500">*</span>
              </label>
              <input
                id="client-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Client name"
                required
                className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
              />
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-slate-300 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-medium text-slate-900">Client notes</h2>
          <p className="mt-1 text-xs text-slate-500">
            Shared across Office — visible when viewing jobs for this client.
          </p>
          <div className="mt-3">
            <textarea
              id="client-remarks"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              rows={4}
              placeholder="Optional — e.g. approval process, delivery preferences"
              maxLength={5000}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
            />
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
            href={`/office/clients/${clientId}`}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
        </div>
      </form>

      {loadedClientId != null && clientId !== WORLD_BLINDS_CLIENT_ID && (
        <div className="mt-8">
          <ClientMembersSection clientId={clientId} clientName={name} />
        </div>
      )}
    </div>
  );
}
