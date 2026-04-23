"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getWorkstation, updateWorkstation } from "@/lib/api/workstations";
import { isOfficeForbiddenError } from "@/lib/api/office";
import { OfficeEquipmentForbiddenNotice } from "@/app/office/_components/OfficeEquipmentForbiddenNotice";

export default function EditWorkstationPage() {
  const params = useParams();
  const router = useRouter();
  const id =
    typeof params.workstationId === "string"
      ? parseInt(params.workstationId, 10)
      : NaN;

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    if (Number.isNaN(id)) {
      setFetchError("Invalid workstation ID.");
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setFetchError(null);
    setForbidden(false);
    getWorkstation(id)
      .then((w) => {
        if (!cancelled) {
          setCode(w.code);
          setName(w.name);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          if (isOfficeForbiddenError(err)) {
            setForbidden(true);
            return;
          }
          setFetchError(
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

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (Number.isNaN(id)) return;
      setFormError(null);
      const c = code.trim();
      const n = name.trim();
      if (!c || !n) {
        setFormError("Code and name are required.");
        return;
      }
      setSubmitting(true);
      updateWorkstation(id, { code: c, name: n })
        .then(() => {
          router.push(`/office/workstations/${id}`);
        })
        .catch((err) => {
          if (isOfficeForbiddenError(err)) {
            setForbidden(true);
            return;
          }
          setFormError(err instanceof Error ? err.message : "Failed to save.");
        })
        .finally(() => {
          setSubmitting(false);
        });
    },
    [code, name, id, router]
  );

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

  if (fetchError) {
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
          <p className="mt-1 text-sm">{fetchError}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in mx-auto max-w-lg">
      <div className="mb-3 flex items-center gap-4">
        <Link
          href={Number.isNaN(id) ? "/office/workstations" : `/office/workstations/${id}`}
          className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
      </div>
      <h1 className="text-xl font-semibold text-slate-900">Edit workstation</h1>

      <form
        onSubmit={handleSubmit}
        className="mt-6 space-y-4 rounded-xl border border-slate-300 bg-white p-5 shadow-sm"
      >
        {formError && (
          <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {formError}
          </div>
        )}
        <div>
          <label htmlFor="ws-code" className="block text-sm font-medium text-slate-700">
            Code <span className="text-red-500">*</span>
          </label>
          <input
            id="ws-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
          />
        </div>
        <div>
          <label htmlFor="ws-name" className="block text-sm font-medium text-slate-700">
            Name <span className="text-red-500">*</span>
          </label>
          <input
            id="ws-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
          />
        </div>
        <div className="flex gap-2 pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
          >
            {submitting ? "Saving…" : "Save"}
          </button>
          <Link
            href={`/office/workstations/${id}`}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
