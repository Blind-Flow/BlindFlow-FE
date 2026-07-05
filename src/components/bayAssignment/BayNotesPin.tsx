"use client";

import { Loader2, Pin } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { BAY_ASSIGNMENT_TYPE_LABEL } from "@/constants/jobBayAssignment";
import { buildOfficeNotePatchBody } from "@/lib/bayAssignment/parseAssignmentFields";
import { patchOfficeJobBayAssignment } from "@/lib/api/officeJobBayAssignments";
import { formatOfficeBayAssignmentApiError } from "@/lib/office/jobBayAssignmentApiErrors";
import type { BayAssignment } from "@/types/bayAssignment";

type NoteDraftState = {
  noteText: string;
  dirty: boolean;
  error: string | null;
  saved: boolean;
  saving: boolean;
};

function sortAssignments(assignments: BayAssignment[]): BayAssignment[] {
  return [...assignments].sort(
    (a, b) => a.bayNumber - b.bayNumber || a.assignmentId - b.assignmentId
  );
}

export function hasBayNotes(
  assignments: BayAssignment[] | null | undefined
): boolean {
  return (assignments ?? []).some((a) => a.note?.trim());
}

export function BayNotesPin({
  assignments,
  jobId,
  readOnly = false,
  editable = false,
  onSaved,
}: {
  assignments: BayAssignment[];
  jobId?: number;
  readOnly?: boolean;
  editable?: boolean;
  onSaved?: () => void;
}) {
  const sorted = useMemo(() => sortAssignments(assignments), [assignments]);
  const popoverId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const clickOpenedRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [drafts, setDrafts] = useState<Record<number, NoteDraftState>>({});

  const hasAnyNote = useMemo(() => hasBayNotes(sorted), [sorted]);
  const showPin = editable
    ? sorted.length > 0
    : hasAnyNote;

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

  const hasDirtyDrafts = useMemo(
    () => Object.values(drafts).some((d) => d.dirty),
    [drafts]
  );

  useEffect(() => {
    if (!open || !clickOpenedRef.current) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current?.contains(e.target as Node)) return;
      if (editable && hasDirtyDrafts) return;
      clickOpenedRef.current = false;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [editable, hasDirtyDrafts, open]);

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

  if (!showPin) return null;

  const handleClick = () => {
    const next = !open;
    clickOpenedRef.current = next;
    setOpen(next);
  };

  const pinMuted = editable && !hasAnyNote;

  return (
    <div
      ref={containerRef}
      className="relative inline-flex"
      onMouseEnter={() => {
        if (editable || clickOpenedRef.current) return;
        setOpen(true);
      }}
      onMouseLeave={() => {
        if (editable || clickOpenedRef.current) return;
        setOpen(false);
      }}
    >
      <button
        type="button"
        aria-label={editable ? "Edit bay notes" : "View bay notes"}
        aria-expanded={open}
        aria-controls={popoverId}
        onClick={handleClick}
        className={`inline-flex items-center justify-center rounded p-0.5 focus:outline-none focus:ring-2 focus:ring-amber-400/40 ${
          pinMuted
            ? "text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            : "text-amber-600 hover:bg-amber-50 hover:text-amber-700"
        }`}
      >
        <Pin
          className={`h-3.5 w-3.5 ${pinMuted ? "" : "fill-current"}`}
          aria-hidden
        />
      </button>
      {open ? (
        <div
          id={popoverId}
          role="dialog"
          aria-label="Bay notes"
          className="absolute left-0 top-full z-50 mt-1 w-80 max-w-[min(20rem,calc(100vw-2rem))] rounded-lg border border-amber-200 bg-white p-3 shadow-lg"
        >
          <p className="text-xs font-medium text-amber-900">Bay notes</p>
          <ul className="mt-1.5 max-h-64 space-y-3 overflow-y-auto">
            {sorted.map((assignment) => {
              const draft = drafts[assignment.assignmentId];
              const canEdit = editable && !readOnly;
              return (
                <li
                  key={assignment.assignmentId}
                  className="border-b border-slate-100 pb-3 last:border-b-0 last:pb-0"
                >
                  <p className="text-xs font-medium text-slate-600">
                    Bay {assignment.bayNumber} ·{" "}
                    {BAY_ASSIGNMENT_TYPE_LABEL[assignment.type]} · EA{" "}
                    {assignment.ea}
                  </p>
                  {canEdit ? (
                    <div className="mt-1.5 flex flex-col gap-1.5">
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
                        className="min-h-[2.5rem] w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                        placeholder="Optional note (max 255 characters)"
                      />
                      <button
                        type="button"
                        disabled={draft?.saving || !draft?.dirty}
                        onClick={() => void handleSave(assignment)}
                        className="inline-flex min-h-8 items-center justify-center gap-1.5 self-end rounded-md bg-slate-900 px-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {draft?.saving ? (
                          <Loader2 className="size-3.5 animate-spin" aria-hidden />
                        ) : null}
                        Save note
                      </button>
                      {draft?.error ? (
                        <p className="text-xs text-red-700">{draft.error}</p>
                      ) : null}
                      {draft?.saved ? (
                        <p className="text-xs text-emerald-700">Saved.</p>
                      ) : null}
                    </div>
                  ) : (
                    <p className="mt-0.5 whitespace-pre-wrap text-sm text-slate-800">
                      {assignment.note?.trim() ? assignment.note : "—"}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
          {!editable && jobId != null ? (
            <Link
              href={`/office/jobs/${jobId}/edit`}
              className="mt-2 inline-block text-xs font-medium text-[#0070ba] hover:underline"
            >
              Edit bay notes
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
