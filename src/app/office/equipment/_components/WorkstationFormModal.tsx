"use client";

import { useCallback, useEffect, useState } from "react";
import {
  createWorkstation,
  updateWorkstation,
} from "@/lib/api/workstations";
import { isOfficeForbiddenError } from "@/lib/api/office";
import type { WorkstationResponse } from "@/types/workstation";

export function WorkstationFormModal({
  mode,
  workstation,
  onClose,
  onSaved,
  onForbidden,
}: {
  mode: "create" | "edit";
  workstation?: WorkstationResponse;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onForbidden: () => void;
}) {
  const [code, setCode] = useState(workstation?.code ?? "");
  const [name, setName] = useState(workstation?.name ?? "");
  const [usesCuttingPlan, setUsesCuttingPlan] = useState(
    workstation?.usesCuttingPlan === true,
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCode(workstation?.code ?? "");
    setName(workstation?.name ?? "");
    setUsesCuttingPlan(workstation?.usesCuttingPlan === true);
    setError(null);
  }, [workstation, mode]);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setError(null);
      const c = code.trim();
      const n = name.trim();
      if (!c || !n) {
        setError("Code and name are required.");
        return;
      }

      setSubmitting(true);
      try {
        if (mode === "create") {
          await createWorkstation({ code: c, name: n, usesCuttingPlan });
        } else if (workstation) {
          await updateWorkstation(workstation.workstationId, {
            code: c,
            name: n,
            usesCuttingPlan,
          });
        }
        await onSaved();
        onClose();
      } catch (err) {
        if (isOfficeForbiddenError(err)) {
          onForbidden();
          onClose();
          return;
        }
        setError(err instanceof Error ? err.message : "Failed to save.");
      } finally {
        setSubmitting(false);
      }
    },
    [code, name, usesCuttingPlan, mode, workstation, onClose, onSaved, onForbidden],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, submitting]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ws-form-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <h2 id="ws-form-title" className="text-lg font-semibold text-slate-900">
          {mode === "create" ? "New workstation" : "Edit workstation"}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {mode === "create"
            ? "Register a code and display name for the shop floor."
            : "Update workstation code, name, or cutting plan usage."}
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </div>
          )}
          <div>
            <label
              htmlFor="ws-form-code"
              className="block text-sm font-medium text-slate-700"
            >
              Code <span className="text-red-500">*</span>
            </label>
            <input
              id="ws-form-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
              placeholder="e.g. RB_FAB_1"
              autoComplete="off"
            />
          </div>
          <div>
            <label
              htmlFor="ws-form-name"
              className="block text-sm font-medium text-slate-700"
            >
              Name <span className="text-red-500">*</span>
            </label>
            <input
              id="ws-form-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
              placeholder="e.g. RB Fab 1"
            />
          </div>
          <label className="flex cursor-pointer items-start gap-2 text-sm text-slate-700">
            <input
              id="ws-form-uses-cutting-plan"
              type="checkbox"
              checked={usesCuttingPlan}
              onChange={(e) => setUsesCuttingPlan(e.target.checked)}
              className="mt-0.5 rounded border-slate-300"
            />
            <span>
              <span className="font-medium">Uses cutting plan</span>
              <span className="mt-0.5 block text-xs text-slate-500">
                Kiosks on this workstation show the cutting map and Cutting tab
                for fabric cutting target jobs.
              </span>
            </span>
          </label>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
            >
              {submitting
                ? "Saving…"
                : mode === "create"
                  ? "Create"
                  : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
