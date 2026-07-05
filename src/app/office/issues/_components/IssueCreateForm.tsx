"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { getJob, getJobSteps } from "@/lib/api/jobs";
import { ISSUE_PRIORITY_OPTIONS } from "@/constants/officeIssue";
import type { IssuePriorityNumber } from "@/constants/officeIssue";
import { IssueItemPicker } from "@/components/issues/IssueItemPicker";
import type { IssueWorkstationItem } from "@/types/officeIssue";
import type {
  ItemDetailDto,
  SectionDetailDto,
  StepDetailDto,
} from "@/types/job";
import type { KioskFieldSchemaItem } from "@/types/kioskSteps";
import {
  ISSUE_NO_STEP_DROPDOWN_LABEL,
  ISSUE_NO_STEP_SELECT_VALUE,
  defaultIssueWorkstationSelection,
  isIssueNoStepSelectValue,
  loadIssueWorkstationCandidates,
} from "@/lib/office/issueFormStepWorkstations";

export type IssueCreateFormValues = {
  title: string;
  description: string;
  priority: IssuePriorityNumber;
  /** null = entire job (step omitted on POST) */
  stepId: number | null;
  /** null = step- or job-level (item omitted on POST) */
  itemId: number | null;
  workstationIds: number[];
};

export function IssueCreateForm({
  jobId,
  initialStepId,
  submitting,
  onSubmit,
}: {
  jobId: number;
  jobNo?: string;
  initialStepId?: number | null;
  submitting: boolean;
  onSubmit: (values: IssueCreateFormValues) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<IssuePriorityNumber>(2);
  /** Empty until user picks no-step or a process step */
  const [stepSelectValue, setStepSelectValue] = useState("");
  const [stepId, setStepId] = useState<number | null>(null);
  const [itemId, setItemId] = useState<number | null>(null);
  const [workstationIds, setWorkstationIds] = useState<number[]>([]);
  const [steps, setSteps] = useState<StepDetailDto[]>([]);
  const [sections, setSections] = useState<SectionDetailDto[]>([]);
  const [candidates, setCandidates] = useState<IssueWorkstationItem[]>([]);
  const [loadingSteps, setLoadingSteps] = useState(true);
  const [loadingWorkstations, setLoadingWorkstations] = useState(false);
  const [metaError, setMetaError] = useState<string | null>(null);

  const stepScopeSelected = stepSelectValue !== "";

  const loadCandidates = useCallback(
    async (nextStepId: number | null, preferred: number[] = []) => {
      const list = await loadIssueWorkstationCandidates(jobId, nextStepId);
      setCandidates(list);
      setWorkstationIds(defaultIssueWorkstationSelection(list, preferred));
      return list;
    },
    [jobId]
  );

  useEffect(() => {
    let cancelled = false;
    setLoadingSteps(true);
    setMetaError(null);
    setCandidates([]);
    setWorkstationIds([]);
    setStepSelectValue("");
    setStepId(null);
    setItemId(null);
    (async () => {
      try {
        const [stepsRes, job] = await Promise.all([
          getJobSteps(jobId),
          getJob(jobId),
        ]);
        const flat = stepsRes.sections.flatMap((s) => s.steps);
        if (cancelled) return;
        setSteps(flat);
        setSections(job.sections ?? []);

        const prefill =
          initialStepId != null && flat.some((s) => s.stepId === initialStepId)
            ? initialStepId
            : null;
        if (prefill != null) {
          setStepSelectValue(String(prefill));
          setStepId(prefill);
          setLoadingWorkstations(true);
          await loadCandidates(prefill);
        }
      } catch (err) {
        if (!cancelled) {
          setMetaError(
            err instanceof Error ? err.message : "Failed to load form data."
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingSteps(false);
          setLoadingWorkstations(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [jobId, initialStepId, loadCandidates]);

  const handleStepChange = async (value: string) => {
    setStepSelectValue(value);
    setItemId(null);
    setLoadingWorkstations(true);
    setMetaError(null);
    try {
      if (isIssueNoStepSelectValue(value)) {
        setStepId(null);
        await loadCandidates(null);
      } else {
        const next = parseInt(value, 10);
        if (Number.isNaN(next)) return;
        setStepId(next);
        await loadCandidates(next);
      }
    } catch (err) {
      setCandidates([]);
      setWorkstationIds([]);
      setMetaError(
        err instanceof Error ? err.message : "Failed to load workstations."
      );
    } finally {
      setLoadingWorkstations(false);
    }
  };

  const toggleWorkstation = (id: number) => {
    setWorkstationIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const stepOptions = useMemo(
    () =>
      steps.map((s) => ({
        value: String(s.stepId),
        label: s.stepName?.trim()
          ? `${s.stepName.trim()} (#${s.stepId})`
          : `Step #${s.stepId}`,
      })),
    [steps]
  );

  const activeSection = useMemo(() => {
    if (stepId == null) return null;
    const step = steps.find((s) => s.stepId === stepId);
    if (!step) return null;
    return sections.find((s) => s.sectionId === step.sectionId) ?? null;
  }, [stepId, steps, sections]);

  const sectionItems: ItemDetailDto[] = activeSection?.items ?? [];
  const sectionFieldsSchema =
    (activeSection?.fieldsSchema as KioskFieldSchemaItem[] | undefined) ?? null;

  const workstationsLegend =
    stepId == null
      ? "Workstations for this job"
      : `Workstations for ${
          stepOptions.find((o) => o.value === stepSelectValue)?.label ??
          "this step"
        }`;

  const workstationsHint =
    stepId == null
      ? "Select every workstation on this job that this issue applies to."
      : "Select every workstation involved for this step.";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stepScopeSelected) return;
    onSubmit({
      title: title.trim(),
      description: description.trim(),
      priority,
      stepId,
      itemId: stepId != null ? itemId : null,
      workstationIds,
    });
  };

  const canSubmit =
    stepScopeSelected && workstationIds.length > 0 && title.trim().length > 0;

  if (loadingSteps && steps.length === 0) {
    return (
      <div className="flex items-center gap-2 py-8 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading form…
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {metaError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {metaError}
        </div>
      ) : null}

      <div className="space-y-1">
        <div className="grid grid-cols-[minmax(9rem,10rem)_minmax(0,1fr)] items-end gap-3">
          <div>
            <label
              htmlFor="issue-priority"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Priority <span className="text-red-600">*</span>
            </label>
            <select
              id="issue-priority"
              required
              value={priority}
              onChange={(e) =>
                setPriority(parseInt(e.target.value, 10) as IssuePriorityNumber)
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
            >
              {ISSUE_PRIORITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label
              htmlFor="issue-step"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Step <span className="text-red-600">*</span>
            </label>
            <select
              id="issue-step"
              required
              value={stepSelectValue}
              onChange={(e) => void handleStepChange(e.target.value)}
              disabled={loadingSteps}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
            >
              <option value="" disabled>
                Select step
              </option>
              <option value={ISSUE_NO_STEP_SELECT_VALUE}>
                {ISSUE_NO_STEP_DROPDOWN_LABEL}
              </option>
              {stepOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="text-xs text-slate-500">
          Choose a process step, or entire job to link all job workstations.
        </p>
      </div>

      {stepScopeSelected ? (
        <fieldset>
          <legend className="mb-1 text-sm font-medium text-slate-700">
            {workstationsLegend} <span className="text-red-600">*</span>
          </legend>
          <p className="mb-2 text-xs text-slate-500">{workstationsHint}</p>
          {loadingWorkstations ? (
            <p className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading workstations…
            </p>
          ) : candidates.length === 0 ? (
            <p className="text-sm text-amber-800">
              No workstations are available for this selection.
            </p>
          ) : stepId != null && candidates.length > 1 ? (
            <p className="mb-2 text-xs text-slate-500">
              This step is not assigned to a single workstation — all related
              workstations are listed.
            </p>
          ) : null}
          {!loadingWorkstations && candidates.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {candidates.map((c) => {
                const checked = workstationIds.includes(c.workstationId);
                return (
                  <label
                    key={c.workstationId}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                      checked
                        ? "border-[#0070ba] bg-blue-50 text-[#0070ba]"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="rounded border-slate-300"
                      checked={checked}
                      onChange={() => toggleWorkstation(c.workstationId)}
                    />
                    {c.workstationName}
                  </label>
                );
              })}
            </div>
          ) : null}
        </fieldset>
      ) : null}

      {stepScopeSelected && stepId != null ? (
        <IssueItemPicker
          items={sectionItems}
          fieldsSchema={sectionFieldsSchema}
          selectedItemId={itemId}
          onSelectItemId={setItemId}
          loading={loadingSteps}
        />
      ) : null}

      <div>
        <label
          htmlFor="issue-title"
          className="mb-1 block text-sm font-medium text-slate-700"
        >
          Title <span className="text-red-600">*</span>
        </label>
        <input
          id="issue-title"
          type="text"
          maxLength={200}
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
        />
      </div>

      <div>
        <label
          htmlFor="issue-description"
          className="mb-1 block text-sm font-medium text-slate-700"
        >
          Description
        </label>
        <textarea
          id="issue-description"
          rows={5}
          maxLength={2000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
        />
      </div>

      <button
        type="submit"
        disabled={submitting || !canSubmit}
        className="inline-flex items-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Creating…
          </>
        ) : (
          "Create issue"
        )}
      </button>
    </form>
  );
}
