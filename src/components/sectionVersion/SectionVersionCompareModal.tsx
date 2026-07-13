"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, X } from "lucide-react";

import { formatSectionVersionOptionLabel } from "@/lib/office/sectionVersionLabel";
import { summarizeSpecDiffChanges } from "@/lib/kiosk/kioskStepSpecDiff";
import type { SectionVersionListItem } from "@/types/sectionVersion";
import type { SectionVersionDiffResponse } from "@/types/kioskSteps";

export function SectionVersionCompareModal({
  open,
  onClose,
  sectionName,
  versions,
  initialFromVersionId,
  initialToVersionId,
  fetchDiff,
  density = "office",
}: {
  open: boolean;
  onClose: () => void;
  sectionName: string | null | undefined;
  versions: SectionVersionListItem[];
  initialFromVersionId: number | null;
  initialToVersionId: number | null;
  fetchDiff: (args: {
    fromVersionId: number;
    toVersionId: number;
  }) => Promise<SectionVersionDiffResponse>;
  density?: "office" | "kiosk";
}) {
  const isKiosk = density === "kiosk";
  const sorted = useMemo(
    () => [...versions].sort((a, b) => a.versionNumber - b.versionNumber),
    [versions]
  );

  const defaultPair = useMemo(() => {
    const current =
      sorted.find((v) => v.isCurrent) ?? sorted[sorted.length - 1] ?? null;
    const currentIdx = current
      ? sorted.findIndex((v) => v.sectionVersionId === current.sectionVersionId)
      : -1;
    const prev = currentIdx > 0 ? sorted[currentIdx - 1] : sorted[0] ?? null;
    return {
      from: initialFromVersionId ?? prev?.sectionVersionId ?? null,
      to: initialToVersionId ?? current?.sectionVersionId ?? null,
    };
  }, [sorted, initialFromVersionId, initialToVersionId]);

  const [fromVersionId, setFromVersionId] = useState<number | null>(null);
  const [toVersionId, setToVersionId] = useState<number | null>(null);
  const [diff, setDiff] = useState<SectionVersionDiffResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFromVersionId(defaultPair.from);
    setToVersionId(defaultPair.to);
    setDiff(null);
    setError(null);
  }, [open, defaultPair.from, defaultPair.to]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    if (fromVersionId == null || toVersionId == null) {
      setDiff(null);
      return;
    }
    if (fromVersionId === toVersionId) {
      setDiff(null);
      setError("Choose two different versions.");
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    void fetchDiff({ fromVersionId, toVersionId })
      .then((res) => {
        if (cancelled) return;
        setDiff(res);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setDiff(null);
        setError(e instanceof Error ? e.message : "Failed to load diff.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, fromVersionId, toVersionId, fetchDiff]);

  if (!open) return null;

  const summary = summarizeSpecDiffChanges(diff);
  const canCompare = sorted.length >= 2;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="section-version-compare-title"
      onClick={onClose}
    >
      <div
        className={`flex max-h-[min(90vh,720px)] w-full flex-col overflow-hidden rounded-xl border-2 border-slate-300 bg-white shadow-xl ${
          isKiosk ? "max-w-4xl" : "max-w-3xl"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="min-w-0">
            <h2
              id="section-version-compare-title"
              className={`font-semibold text-slate-900 ${
                isKiosk ? "text-lg md:text-xl" : "text-base"
              }`}
            >
              Compare versions
            </h2>
            <p
              className={`mt-0.5 text-slate-500 ${
                isKiosk ? "text-sm md:text-base" : "text-xs"
              }`}
            >
              {sectionName?.trim() || "Section"} · saved snapshots only
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`inline-flex rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 ${
              isKiosk ? "min-h-12 min-w-12 items-center justify-center" : "p-1.5"
            }`}
            aria-label="Close compare"
          >
            <X className={isKiosk ? "h-5 w-5" : "h-4 w-4"} aria-hidden />
          </button>
        </header>

        <div className="shrink-0 space-y-3 border-b border-slate-200 px-4 py-3">
          {!canCompare ? (
            <p className={`text-slate-500 ${isKiosk ? "text-base" : "text-sm"}`}>
              Need at least two saved versions to compare.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <label
                className={`block min-w-0 ${isKiosk ? "text-sm md:text-base" : "text-xs"}`}
              >
                <span className="mb-1 block font-medium text-slate-600">From</span>
                <select
                  className={`w-full rounded-lg border-2 border-slate-300 bg-white text-slate-800 ${
                    isKiosk ? "min-h-12 px-3 py-2" : "px-2.5 py-1.5 text-xs"
                  }`}
                  value={fromVersionId ?? ""}
                  onChange={(e) =>
                    setFromVersionId(
                      e.target.value ? Number(e.target.value) : null
                    )
                  }
                >
                  {sorted.map((v) => (
                    <option key={v.sectionVersionId} value={v.sectionVersionId}>
                      {formatSectionVersionOptionLabel(v)}
                      {v.isCurrent ? " (Current)" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label
                className={`block min-w-0 ${isKiosk ? "text-sm md:text-base" : "text-xs"}`}
              >
                <span className="mb-1 block font-medium text-slate-600">To</span>
                <select
                  className={`w-full rounded-lg border-2 border-slate-300 bg-white text-slate-800 ${
                    isKiosk ? "min-h-12 px-3 py-2" : "px-2.5 py-1.5 text-xs"
                  }`}
                  value={toVersionId ?? ""}
                  onChange={(e) =>
                    setToVersionId(
                      e.target.value ? Number(e.target.value) : null
                    )
                  }
                >
                  {sorted.map((v) => (
                    <option key={v.sectionVersionId} value={v.sectionVersionId}>
                      {formatSectionVersionOptionLabel(v)}
                      {v.isCurrent ? " (Current)" : ""}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-auto px-4 py-3">
          {loading ? (
            <div
              className={`flex items-center gap-2 text-slate-500 ${
                isKiosk ? "text-base" : "text-sm"
              }`}
            >
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Loading diff…
            </div>
          ) : error ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </div>
          ) : !canCompare ? null : diff == null ? (
            <p className={`text-slate-500 ${isKiosk ? "text-base" : "text-sm"}`}>
              Select two versions.
            </p>
          ) : !diff.hasChanges ? (
            <p className={`text-slate-500 ${isKiosk ? "text-base" : "text-sm"}`}>
              No changes between these versions.
            </p>
          ) : (
            <div className="space-y-3">
              <p className={`text-slate-600 ${isKiosk ? "text-sm" : "text-xs"}`}>
                {[
                  summary.modified > 0 ? `${summary.modified} modified` : null,
                  summary.added > 0 ? `${summary.added} added` : null,
                  summary.removed > 0 ? `${summary.removed} removed` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <ul className="space-y-2">
                {diff.changes.map((change) => (
                  <li
                    key={`${change.changeType}-${change.itemId}`}
                    className={`rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 ${
                      isKiosk ? "text-sm md:text-base" : "text-xs"
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2 font-medium text-slate-800">
                      <span
                        className={
                          change.changeType === "ADDED"
                            ? "text-emerald-700"
                            : change.changeType === "REMOVED"
                              ? "text-red-700"
                              : "text-amber-800"
                        }
                      >
                        {change.changeType}
                      </span>
                      <span className="tabular-nums text-slate-600">
                        #{change.itemOrdinal}
                      </span>
                    </div>
                    {change.fields.length > 0 ? (
                      <ul className="mt-1.5 space-y-0.5 text-slate-700">
                        {change.fields.map((field) => (
                          <li key={field.key}>
                            <span className="font-medium">
                              {field.label || field.key}
                            </span>
                            :{" "}
                            <span className="text-slate-500">
                              {field.oldValue || "—"}
                            </span>{" "}
                            → <span>{field.newValue || "—"}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
