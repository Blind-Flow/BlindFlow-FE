"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Pencil, PowerOff } from "lucide-react";
import {
  activateClient,
  deleteClient,
  getClient,
} from "@/lib/api/clients";
import { WORLD_BLINDS_CLIENT_ID } from "@/constants/worldBlindsClient";
import { activateClientErrorMessage } from "@/lib/users/userAccountErrors";
import { ClientMembersSection } from "@/app/office/clients/_components/ClientMembersSection";
import type { ClientResponse } from "@/types/client";

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function ClientDetailPage() {
  const params = useParams();
  const router = useRouter();
  const clientId =
    typeof params.clientId === "string"
      ? parseInt(params.clientId, 10)
      : NaN;

  const [detail, setDetail] = useState<ClientResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deactivating, setDeactivating] = useState(false);
  const [activating, setActivating] = useState(false);

  useEffect(() => {
    if (Number.isNaN(clientId)) {
      setError("Invalid client ID.");
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    getClient(clientId)
      .then((data) => {
        if (!cancelled) setDetail(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load client."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [clientId]);

  const handleDeactivate = () => {
    if (Number.isNaN(clientId) || !detail) return;
    if (!confirm(`Deactivate client "${detail.name}"?`)) return;
    setDeactivating(true);
    setError(null);
    deleteClient(clientId)
      .then(() => {
        router.push("/office/clients");
      })
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : "Failed to deactivate."
        );
      })
      .finally(() => {
        setDeactivating(false);
      });
  };

  const handleActivate = () => {
    if (Number.isNaN(clientId) || !detail) return;
    if (!confirm(`Activate client "${detail.name}"?`)) return;
    setActivating(true);
    setError(null);
    activateClient(clientId)
      .then((updated) => {
        setDetail(updated);
      })
      .catch((err) => {
        setError(activateClientErrorMessage(err));
      })
      .finally(() => {
        setActivating(false);
      });
  };

  if (loading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <p className="text-slate-500">Loading...</p>
      </div>
    );
  }

  if (!detail) {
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
          <p className="font-medium">Error</p>
          <p className="mt-1 text-sm">{error ?? "Could not load data."}</p>
        </div>
      </div>
    );
  }

  const remarks = detail.remarks?.trim() ?? "";

  return (
    <div className="animate-fade-in mx-auto max-w-7xl space-y-8">
      <div className="flex items-center gap-4">
        <Link
          href="/office/clients"
          className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to list
        </Link>
      </div>

      <div className="flex flex-col gap-4 rounded-xl border border-slate-300 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <p className="text-sm font-medium text-slate-500">{detail.code}</p>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              {detail.name}
            </h1>
          </div>
          <div className="flex flex-wrap justify-end gap-3 text-xs sm:text-sm text-slate-600">
            <span
              className={
                detail.isActive
                  ? "rounded-full bg-emerald-100 px-2 py-0.5 font-medium text-emerald-800"
                  : "rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-600"
              }
            >
              {detail.isActive ? "Active" : "Inactive"}
            </span>
            <span className="text-slate-500">
              Created: {formatDate(detail.createdAt)}
            </span>
          </div>
        </div>
        <div className="flex items-end justify-end gap-2">
          <Link
            href={`/office/clients/${detail.clientId}/edit`}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#005ea6] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            <Pencil className="h-4 w-4" />
            Edit
          </Link>
          {detail.isActive ? (
            <button
              type="button"
              onClick={handleDeactivate}
              disabled={deactivating}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <PowerOff className="h-4 w-4" />
              {deactivating ? "Deactivating…" : "Deactivate"}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleActivate}
              disabled={activating}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-300 bg-white px-4 py-2.5 text-sm font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
            >
              {activating ? "Activating…" : "Activate"}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </div>
      )}

      <section className="rounded-xl border-2 border-slate-300 bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-500">
          Client notes
        </h2>
        {remarks ? (
          <p className="whitespace-pre-wrap text-sm text-slate-800">{remarks}</p>
        ) : (
          <p className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-3 py-8 text-center text-sm text-slate-500">
            No notes.
          </p>
        )}
      </section>

      {detail.clientId !== WORLD_BLINDS_CLIENT_ID && (
        <ClientMembersSection
          clientId={detail.clientId}
          clientName={detail.name}
        />
      )}
    </div>
  );
}
