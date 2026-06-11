"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import { JOB_FABRIC_UNKNOWN_DIALOG_BODY } from "@/lib/office/jobFabricErrors";
import type { UnknownFabricColour } from "@/lib/office/jobFabricErrors";

type Props = {
  open: boolean;
  onClose: () => void;
  unknownFabricColours: UnknownFabricColour[];
};

export function JobUnregisteredFabricDialog({
  open,
  onClose,
  unknownFabricColours,
}: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="job-unregistered-fabric-dialog-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/40"
        aria-label="Close dialog"
        onClick={onClose}
      />
      <div className="relative z-10 max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <h2
            id="job-unregistered-fabric-dialog-title"
            className="text-lg font-semibold text-slate-900"
          >
            Unregistered fabric
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 px-4 py-4">
          <p className="text-sm text-slate-700">{JOB_FABRIC_UNKNOWN_DIALOG_BODY}</p>

          {unknownFabricColours.length > 0 ? (
            <ul className="max-h-48 list-inside list-disc overflow-y-auto rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900">
              {unknownFabricColours.map((u) => (
                <li key={`${u.name}\0${u.colour}`}>
                  <span className="font-medium">{u.name}</span>
                  {" · "}
                  <span className="font-medium">{u.colour}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">
              No combination details were returned. Check Fabric Management, then
              save again.
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-[#0070ba] px-4 py-2 text-sm font-medium text-white hover:bg-[#005ea6]"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
