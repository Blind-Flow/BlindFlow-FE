"use client";

import { Loader2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { BAY_ASSIGNMENT_TYPE_LABEL } from "@/constants/jobBayAssignment";
import { formatBayNumbers } from "@/lib/bayAssignment/formatBayNumbers";
import { buildOfficeNotePatchBody } from "@/lib/bayAssignment/parseAssignmentFields";
import { patchOfficeJobBayAssignment } from "@/lib/api/officeJobBayAssignments";
import { formatOfficeBayAssignmentApiError } from "@/lib/office/jobBayAssignmentApiErrors";
import type { BayAssignment } from "@/types/bayAssignment";

export type JobBayAssignmentNotesSectionProps = {
  assignments: BayAssignment[];
  readOnly?: boolean;
  onSaved?: () => void;
};

type NoteDraftState = {
  noteText: string;
  dirty: boolean;
  error: string | null;
  saved: boolean;
  saving: boolean;
};

export function JobBayAssignmentNotesSection({
  assignments,
  readOnly = false,
  onSaved,
}: JobBayAssignmentNotesSectionProps) {
  const sorted = useMemo(
    () =>
      [...assignments].sort((a, b) => a.assignmentId - b.assignmentId),
    [assignments]
  );
  const [drafts, setDrafts] = useState<Record<number, NoteDraftState>>({});

  useEffect(() => {
    setDrafts((prev) => {
      const next: Record<number, NoteDraftState> = {};
      for (const a of sorted) {
        const existing = prev[a.assignmentId];
        next[a.assignmentId] = {
          noteText: existing?.dirty ? existing.noteText : (a.note ?? ""),
          dirty: existing?.dirty ?? false,
          error: existing?.error ?? null,
          saved: false,
          saving: existing?.saving ?? false,
        };
      }
      return next;
    });
  }, [sorted]);

  const handleSave = useCallback(
    async (assignment: BayAssignment) => {
      const draft = drafts[assignment.assignmentId];
      if (!draft) return;
      if (draft.noteText.length > 255) {
        setDrafts((prev) => ({
          ...prev,
          [assignment.assignmentId]: {
            ...prev[assignment.assignmentId]!,
            error: "Note must be 255 characters or fewer.",
          },
        }));
        return;
      }
      const body = buildOfficeNotePatchBody(assignment.note, draft.noteText);
      if (!body) {
        setDrafts((prev) => ({
          ...prev,
          [assignment.assignmentId]: {
            ...prev[assignment.assignmentId]!,
            error: "No changes to save.",
            dirty: false,
          },
        }));
        return;
      }
      setDrafts((prev) => ({
        ...prev,
        [assignment.assignmentId]: {
          ...prev[assignment.assignmentId]!,
          saving: true,
          error: null,
        },
      }));
      try {
        await patchOfficeJobBayAssignment(assignment.assignmentId, body);
        setDrafts((prev) => ({
          ...prev,
          [assignment.assignmentId]: {
            ...prev[assignment.assignmentId]!,
            dirty: false,
            saved: true,
            saving: false,
            error: null,
          },
        }));
        onSaved?.();
      } catch (e) {
        setDrafts((prev) => ({
          ...prev,
          [assignment.assignmentId]: {
            ...prev[assignment.assignmentId]!,
            saving: false,
            error: formatOfficeBayAssignmentApiError(
              e,
              "Could not save note."
            ),
          },
        }));
      }
    },
    [drafts, onSaved]
  );

  if (sorted.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2">
      {sorted.map((assignment) => {
        const draft = drafts[assignment.assignmentId];
        return (
          <div
            key={assignment.assignmentId}
            className="rounded-lg border border-slate-200 bg-slate-50/60 p-3"
          >
            <p className="text-xs font-medium text-slate-600">
              Bay {assignment.bayNumber} ·{" "}
              {BAY_ASSIGNMENT_TYPE_LABEL[assignment.type]} · EA {assignment.ea}
            </p>
            {readOnly ? (
              <p className="mt-1 text-sm text-slate-900">
                {assignment.note?.trim() ? assignment.note : "—"}
              </p>
            ) : (
              <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-start">
                <textarea
                  value={draft?.noteText ?? ""}
                  onChange={(e) =>
                    setDrafts((prev) => ({
                      ...prev,
                      [assignment.assignmentId]: {
                        ...prev[assignment.assignmentId]!,
                        noteText: e.target.value,
                        dirty: true,
                        error: null,
                        saved: false,
                      },
                    }))
                  }
                  maxLength={255}
                  rows={2}
                  className="min-h-[2.5rem] flex-1 rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                  placeholder="Optional note (max 255 characters)"
                />
                <button
                  type="button"
                  disabled={draft?.saving || !draft?.dirty}
                  onClick={() => void handleSave(assignment)}
                  className="inline-flex min-h-9 shrink-0 items-center justify-center gap-2 rounded-md bg-slate-900 px-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {draft?.saving ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : null}
                  Save note
                </button>
              </div>
            )}
            {draft?.error ? (
              <p className="mt-1 text-xs text-red-700">{draft.error}</p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

/** Read-only bay summary for Order info — "12, 45" */
export function JobBaySummaryDisplay({
  assignments,
}: {
  assignments: BayAssignment[] | null | undefined;
}) {
  return <>{formatBayNumbers(assignments)}</>;
}
