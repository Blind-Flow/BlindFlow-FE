"use client";

import { useEffect, useMemo, useState } from "react";
import { clientProductionStepStatusLabel } from "@/constants/clientProductionStepStatus";
import type {
  ClientJobProductionStepsResponse,
  ClientJobProductionStepsSectionResponse,
} from "@/types/clientJob";

function formatDateTimeLabel(iso: string | null | undefined): string {
  if (iso == null || iso === "") return "—";
  return iso.replace("T", " ").replace(/\.\d{3}Z?$/, "").slice(0, 19);
}

function sectionHeading(
  sectionId: number,
  sectionName: string | null
): string {
  if (sectionName != null && sectionName.trim() !== "") return sectionName;
  return `Section ${sectionId}`;
}

function ClientProductionStepsSectionTabBar({
  sections,
  selectedSectionId,
  onSelect,
}: {
  sections: ClientJobProductionStepsSectionResponse[];
  selectedSectionId: number | null;
  onSelect: (sectionId: number) => void;
}) {
  if (sections.length <= 1) return null;
  return (
    <div
      className="mb-4 flex flex-wrap gap-2"
      role="tablist"
      aria-label="Sections"
    >
      {sections.map((s) => {
        const selected = s.sectionId === selectedSectionId;
        return (
          <button
            key={s.sectionId}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onSelect(s.sectionId)}
            className={`rounded-lg border-2 px-3 py-1.5 text-xs font-medium transition-colors ${
              selected
                ? "border-[#0070ba] bg-[#0070ba] text-white"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {sectionHeading(s.sectionId, s.sectionName)} (#{s.sectionId})
          </button>
        );
      })}
    </div>
  );
}

type ClientJobProductionStepsPanelProps = {
  loading: boolean;
  error: string | null;
  data: ClientJobProductionStepsResponse | null;
  onRetry: () => void;
};

export function ClientJobProductionStepsPanel({
  loading,
  error,
  data,
  onRetry,
}: ClientJobProductionStepsPanelProps) {
  const [selectedSectionId, setSelectedSectionId] = useState<number | null>(
    null
  );

  useEffect(() => {
    setSelectedSectionId(null);
  }, [data?.jobId]);

  const sections = data?.sections ?? [];
  const resolvedSectionId = useMemo(() => {
    if (sections.length === 0) return null;
    if (
      selectedSectionId != null &&
      sections.some((s) => s.sectionId === selectedSectionId)
    ) {
      return selectedSectionId;
    }
    return sections[0].sectionId;
  }, [sections, selectedSectionId]);

  const activeSection = useMemo(
    () =>
      resolvedSectionId != null
        ? sections.find((s) => s.sectionId === resolvedSectionId)
        : undefined,
    [sections, resolvedSectionId]
  );

  return (
    <section
      className="mt-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm ring-1 ring-slate-100"
      aria-labelledby="production-steps-heading"
    >
      <h2
        id="production-steps-heading"
        className="text-base font-semibold text-slate-900"
      >
        Production steps
      </h2>

      {error ? (
        <div
          className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-950"
          role="alert"
        >
          <p>{error}</p>
          <button
            type="button"
            onClick={() => onRetry()}
            className="mt-2 min-h-[44px] rounded-lg bg-amber-100 px-3 text-sm font-medium"
          >
            Retry
          </button>
        </div>
      ) : null}

      {loading && data == null && !error ? (
        <div className="mt-4 space-y-3" aria-busy="true" aria-label="Loading production steps">
          <div className="h-4 max-w-xs w-full animate-pulse rounded bg-slate-100" />
          <div className="h-20 animate-pulse rounded-lg bg-slate-100" />
          <div className="h-20 animate-pulse rounded-lg bg-slate-100" />
        </div>
      ) : null}

      {!loading && data != null && !error ? (
        <div className="mt-3">
          <p className="text-sm text-slate-600">
            <span className="font-medium text-slate-800">{data.remainingSteps}</span>{" "}
            step{data.remainingSteps === 1 ? "" : "s"} remaining ·{" "}
            <span className="font-medium text-slate-800">
              {data.completedSteps}
            </span>{" "}
            / {data.totalSteps} completed
          </p>

          {data.totalSteps === 0 ? (
            <p className="mt-4 text-sm text-slate-600">No production steps yet.</p>
          ) : (
            <div className="mt-4">
              <ClientProductionStepsSectionTabBar
                sections={sections}
                selectedSectionId={resolvedSectionId}
                onSelect={setSelectedSectionId}
              />
              {sections.length === 1 && activeSection != null ? (
                <h3 className="mb-3 text-sm font-semibold text-slate-800">
                  {sectionHeading(
                    activeSection.sectionId,
                    activeSection.sectionName
                  )}{" "}
                  (#{activeSection.sectionId})
                </h3>
              ) : null}
              {activeSection == null ? (
                <p className="text-sm text-slate-600">No sections.</p>
              ) : activeSection.steps.length === 0 ? (
                <p className="text-xs text-slate-500">No steps in this section.</p>
              ) : (
                <ul className="divide-y divide-slate-100 rounded-lg border border-slate-100 bg-slate-50/50">
                  {activeSection.steps.map((step) => {
                    const statusLabel = clientProductionStepStatusLabel(step.status);
                    const hold = step.status === "HOLD";
                    return (
                      <li
                        key={step.stepId}
                        className="px-3 py-3 first:rounded-t-lg last:rounded-b-lg"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <p className="min-w-0 flex-1 text-sm font-medium text-slate-900">
                            {step.stepName != null && step.stepName.trim() !== ""
                              ? step.stepName
                              : `Step ${step.stepId}`}
                          </p>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                              hold
                                ? "bg-amber-100 text-amber-900"
                                : step.status === "COMPLETED"
                                  ? "bg-emerald-100 text-emerald-900"
                                  : step.status === "IN_PROGRESS"
                                    ? "bg-sky-100 text-sky-900"
                                    : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </div>
                        <dl className="mt-2 grid grid-cols-1 gap-1 text-xs text-slate-600 sm:grid-cols-2">
                          <div>
                            <dt className="text-slate-400">Started</dt>
                            <dd className="text-slate-800">
                              {formatDateTimeLabel(step.startedAt)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-slate-400">Completed</dt>
                            <dd className="text-slate-800">
                              {formatDateTimeLabel(step.completedAt)}
                            </dd>
                          </div>
                        </dl>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
