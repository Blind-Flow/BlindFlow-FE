"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createWorkstation } from "@/lib/api/workstations";
import { isOfficeForbiddenError } from "@/lib/api/office";
import { OfficeEquipmentForbiddenNotice } from "@/app/office/_components/OfficeEquipmentForbiddenNotice";

export default function NewWorkstationPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      setError(null);
      const c = code.trim();
      const n = name.trim();
      if (!c || !n) {
        setError("Code and name are required.");
        return;
      }
      setSubmitting(true);
      createWorkstation({ code: c, name: n })
        .then((res) => {
          router.push(`/office/workstations/${res.workstationId}`);
        })
        .catch((err) => {
          if (isOfficeForbiddenError(err)) {
            setForbidden(true);
            return;
          }
          setError(err instanceof Error ? err.message : "Failed to save.");
        })
        .finally(() => {
          setSubmitting(false);
        });
    },
    [code, name, router]
  );

  if (forbidden) {
    return <OfficeEquipmentForbiddenNotice />;
  }

  return (
    <div className="animate-fade-in mx-auto max-w-lg">
      <div className="mb-3">
        <Link
          href="/office/workstations"
          className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to list
        </Link>
      </div>
      <h1 className="text-xl font-semibold text-slate-900">New workstation</h1>
      <p className="mt-1 text-sm text-slate-500">
        Register a code and display name for the shop floor.
      </p>

      <form
        onSubmit={handleSubmit}
        className="mt-6 space-y-4 rounded-xl border border-slate-300 bg-white p-5 shadow-sm"
      >
        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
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
            placeholder="e.g. RB_FAB_1"
            autoComplete="off"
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
            placeholder="e.g. RB Fab 1"
          />
        </div>
        <div className="flex gap-2 pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
          >
            {submitting ? "Saving…" : "Create"}
          </button>
          <Link
            href="/office/workstations"
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
