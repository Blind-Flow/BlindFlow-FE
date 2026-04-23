"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { deleteWorkstation, getWorkstation } from "@/lib/api/workstations";
import { isOfficeForbiddenError } from "@/lib/api/office";
import { OfficeEquipmentForbiddenNotice } from "@/app/office/_components/OfficeEquipmentForbiddenNotice";
import type { WorkstationResponse } from "@/types/workstation";

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleString("en-US", {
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

export default function WorkstationDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id =
    typeof params.workstationId === "string"
      ? parseInt(params.workstationId, 10)
      : NaN;

  const [detail, setDetail] = useState<WorkstationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (Number.isNaN(id)) {
      setError("Invalid workstation ID.");
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setForbidden(false);
    getWorkstation(id)
      .then((data) => {
        if (!cancelled) setDetail(data);
      })
      .catch((err) => {
        if (!cancelled) {
          if (isOfficeForbiddenError(err)) {
            setForbidden(true);
            return;
          }
          setError(
            err instanceof Error ? err.message : "Failed to load workstation."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleDelete = () => {
    if (Number.isNaN(id)) return;
    if (!confirm("Delete this workstation? This cannot be undone.")) return;
    setDeleting(true);
    deleteWorkstation(id)
      .then(() => {
        router.push("/office/workstations");
      })
      .catch((err) => {
        if (isOfficeForbiddenError(err)) {
          setForbidden(true);
          return;
        }
        setError(err instanceof Error ? err.message : "Failed to delete.");
      })
      .finally(() => {
        setDeleting(false);
      });
  };

  if (loading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <p className="text-slate-500">Loading...</p>
      </div>
    );
  }

  if (forbidden) {
    return <OfficeEquipmentForbiddenNotice />;
  }

  if (error || !detail) {
    return (
      <div className="space-y-4">
        <Link
          href="/office/workstations"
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

  return (
    <div className="animate-fade-in mx-auto max-w-2xl space-y-6">
      <Link
        href="/office/workstations"
        className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-[#0070ba]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to list
      </Link>

      <div className="rounded-xl border border-slate-300 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Workstation
            </p>
            <h1 className="mt-1 text-xl font-semibold text-slate-900">{detail.name}</h1>
            <p className="mt-2 font-mono text-sm text-slate-600">{detail.code}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={
                detail.isActive
                  ? "rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800"
                  : "rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600"
              }
            >
              {detail.isActive ? "Active" : "Inactive"}
            </span>
            <span className="text-xs text-slate-500">
              Created {formatDate(detail.createdAt)}
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          <Link
            href={`/office/workstations/${detail.workstationId}/edit`}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#005ea6]"
          >
            <Pencil className="h-4 w-4" />
            Edit
          </Link>
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
            {deleting ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}
