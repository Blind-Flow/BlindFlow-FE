"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { getJob, getJobSteps } from "@/lib/api/jobs";
import { ISSUE_PRIORITY_OPTIONS } from "@/constants/officeIssue";
import type { IssuePriorityNumber } from "@/constants/officeIssue";
import { IssueItemPicker } from "@/components/issues/IssueItemPicker";
import type { IssueWorkstationItem, OfficeIssueDetailResponse } from "@/types/officeIssue";
import type {
  ItemDetailDto,
  SectionDetailDto,
  StepDetailDto,
} from "@/types/job";
import type { KioskFieldSchemaItem } from "@/types/kioskSteps";
import {
  defaultIssueWorkstationSelection,
  formatIssueStepDetailLabel,
  loadIssueWorkstationCandidates,
} from "@/lib/office/issueFormStepWorkstations";

function arraysEqual(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  const sa = [...a].sort((x, y) => x - y);
  const sb = [...b].sort((x, y) => x - y);
  return sa.every((v, i) => v === sb[i]);
}

function stepIdsEqual(
  a: number | null | undefined,
  b: number | null | undefined
): boolean {
  return (a ?? null) === (b ?? null);
}

export function IssueEditForm({
  issue,
  submitting,
  onSubmit,
}: {
  issue: OfficeIssueDetailResponse;
  submitting: boolean;
  onSubmit: (body: Record<string, unknown>) => void;
}) {
  const initialWorkstationIds = useMemo(
    () => issue.workstations.map((w) => w.workstationId),
    [issue.workstations]
  );
  const initialItemId = issue.itemId ?? null;

  const [title, setTitle] = useState(issue.title);
  const [description, setDescription] = useState(issue.description ?? "");
  const [priority, setPriority] = useState<IssuePriorityNumber>(issue.priority);
  const isEntireJobIssue = issue.stepId == null;

  const [stepSelectValue, setStepSelectValue] = useState(() =>
    issue.stepId != null ? String(issue.stepId) : ""
  );
  const [stepId, setStepId] = useState<number | null>(issue.stepId);
  const [itemId, setItemId] = useState<number | null>(initialItemId);
  const [workstationIds, setWorkstationIds] = useState<number[]>(initialWorkstationIds);
  const [steps, setSteps] = useState<StepDetailDto[]>([]);
  const [sections, setSections] = useState<SectionDetailDto[]>([]);
  const [candidates, setCandidates] = useState<IssueWorkstationItem[]>([]);
  const [loadingSteps, setLoadingSteps] = useState(true);
  const [loadingWorkstations, setLoadingWorkstations] = useState(false);
  const [metaError, setMetaError] = useState<string | null>(null);

  const loadCandidates = useCallback(
    async (nextStepId: number | null, preferredIds: number[]) => {
      const list = await loadIssueWorkstationCandidates(issue.jobId, nextStepId);
      setCandidates(list);
      setWorkstationIds(defaultIssueWorkstationSelection(list, preferredIds));
      return list;
    },
    [issue.jobId]
  );

  useEffect(() => {
    let cancelled = false;
    setLoadingSteps(true);
    setMetaError(null);
    (async () => {
      try {
        const [stepsRes, job] = await Promise.all([
          getJobSteps(issue.jobId),
          getJob(issue.jobId),
        ]);
        if (cancelled) return;
        setSteps(stepsRes.sections.flatMap((s) => s.steps));
        setSections(job.sections ?? []);
        setLoadingWorkstations(true);
        await loadCandidates(issue.stepId, initialWorkstationIds);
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
  }, [issue.jobId, issue.stepId, initialWorkstationIds, loadCandidates]);

  const handleStepChange = async (value: string) => {
    const next = parseInt(value, 10);
    if (Number.isNaN(next)) return;
    setStepSelectValue(value);
    setStepId(next);
    // Step change may move to another section — clear item and send explicitly on save.
    setItemId(null);
    setLoadingWorkstations(true);
    setMetaError(null);
    try {
      const keepIds = next === issue.stepId ? initialWorkstationIds : [];
      await loadCandidates(next, keepIds);
      if (next === issue.stepId) {
        setItemId(initialItemId);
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const body: Record<string, unknown> = {};

    const trimmedTitle = title.trim();
    if (trimmedTitle && trimmedTitle !== issue.title.trim()) {
      body.title = trimmedTitle;
    }

    const initialDesc = issue.description ?? "";
    if (description !== initialDesc) {
      body.description = description;
    }

    if (priority !== issue.priority) {
      body.priority = priority;
    }

    const stepChanged = !isEntireJobIssue && !stepIdsEqual(stepId, issue.stepId);
    const itemChanged = (itemId ?? null) !== initialItemId;

    if (stepChanged) {
      body.stepId = stepId;
      // Always send itemId when step changes (omit would keep old item → ISSUE4009).
      body.itemId = itemId;
    } else if (!isEntireJobIssue && itemChanged) {
      body.itemId = itemId;
    }

    if (!arraysEqual(workstationIds, initialWorkstationIds)) {
      body.workstationIds = workstationIds;
    }

    onSubmit(body);
  };

  const stepOptions = steps.map((s) => ({
    value: String(s.stepId),
    label: s.stepName?.trim()
      ? `${s.stepName.trim()} (#${s.stepId})`
      : `Step #${s.stepId}`,
  }));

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
      : undefined;

  const canSubmit = workstationIds.length > 0;

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {metaError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {metaError}
        </div>
      ) : null}

      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">Job</label>
        <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800">
          {issue.jobNo?.trim() || `#${issue.jobId}`}
        </p>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
        <div className="min-w-[140px] sm:w-40">
          <label
            htmlFor="edit-issue-priority"
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            Priority
          </label>
          <select
            id="edit-issue-priority"
            value={priority}
            onChange={(e) =>
              setPriority(parseInt(e.target.value, 10) as IssuePriorityNumber)
            }
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {ISSUE_PRIORITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0 flex-1">
          <label
            htmlFor={isEntireJobIssue ? undefined : "edit-issue-step"}
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            Step <span className="text-red-600">*</span>
          </label>
          {isEntireJobIssue ? (
            <p
              id="edit-issue-step"
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800"
            >
              {formatIssueStepDetailLabel(issue.stepId, issue.stepName)}
            </p>
          ) : (
            <select
              id="edit-issue-step"
              required
              value={stepSelectValue}
              onChange={(e) => void handleStepChange(e.target.value)}
              disabled={loadingSteps || stepOptions.length === 0}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {stepOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <fieldset>
        <legend className="mb-1 text-sm font-medium text-slate-700">
          {workstationsLegend} <span className="text-red-600">*</span>
        </legend>
        {workstationsHint ? (
          <p className="mb-2 text-xs text-slate-500">{workstationsHint}</p>
        ) : null}
        {loadingWorkstations ? (
          <p className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading workstations…
          </p>
        ) : candidates.length === 0 ? (
          <p className="text-sm text-amber-800">
            No workstations are available for this selection.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {candidates.map((c) => {
              const checked = workstationIds.includes(c.workstationId);
              return (
                <label
                  key={c.workstationId}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                    checked
                      ? "border-[#0070ba] bg-blue-50 text-[#0070ba]"
                      : "border-slate-300 bg-white text-slate-700"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleWorkstation(c.workstationId)}
                  />
                  {c.workstationName}
                </label>
              );
            })}
          </div>
        )}
      </fieldset>

      {!isEntireJobIssue && stepId != null ? (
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
          htmlFor="edit-issue-title"
          className="mb-1 block text-sm font-medium text-slate-700"
        >
          Title
        </label>
        <input
          id="edit-issue-title"
          type="text"
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
        />
      </div>

      <div>
        <label
          htmlFor="edit-issue-description"
          className="mb-1 block text-sm font-medium text-slate-700"
        >
          Description
        </label>
        <textarea
          id="edit-issue-description"
          rows={5}
          maxLength={2000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
            Saving…
          </>
        ) : (
          "Save changes"
        )}
      </button>
    </form>
  );
}
