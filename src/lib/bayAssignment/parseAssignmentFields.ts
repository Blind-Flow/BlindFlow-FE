import type { BayAssignmentType } from "@/types/bayAssignment";

export type AssignmentFieldDraftInput = {
  eaText: string;
  bayText: string;
  noteText?: string;
};

export type ParsedAssignmentFields = {
  ea: number;
  bayNumber: number;
  note: string;
};

export function parseAssignmentFields(
  input: AssignmentFieldDraftInput
):
  | ParsedAssignmentFields
  | {
      error: string;
    } {
  const ea = Number.parseInt(input.eaText.trim(), 10);
  if (!Number.isFinite(ea) || ea < 1) {
    return { error: "EA must be an integer >= 1." };
  }
  const bayNumber = Number.parseInt(input.bayText.trim(), 10);
  if (!Number.isFinite(bayNumber) || bayNumber < 1 || bayNumber > 100) {
    return { error: "Bay number must be between 1 and 100." };
  }
  const noteText = input.noteText ?? "";
  if (noteText.length > 255) {
    return { error: "Note must be 255 characters or fewer." };
  }
  return {
    ea,
    bayNumber,
    note: noteText.trim(),
  };
}

export function buildKioskAssignmentPatchBody(
  workerUserId: number,
  original: {
    ea: number;
    type: BayAssignmentType;
    bayNumber: number;
    note: string | null;
  },
  draft: ParsedAssignmentFields & { type: BayAssignmentType }
): {
  workerUserId: number;
  ea?: number;
  type?: BayAssignmentType;
  bayNumber?: number;
  note?: string;
} | null {
  const body: {
    workerUserId: number;
    ea?: number;
    type?: BayAssignmentType;
    bayNumber?: number;
    note?: string;
  } = { workerUserId };
  let changed = false;
  if (draft.ea !== original.ea) {
    body.ea = draft.ea;
    changed = true;
  }
  if (draft.type !== original.type) {
    body.type = draft.type;
    changed = true;
  }
  if (draft.bayNumber !== original.bayNumber) {
    body.bayNumber = draft.bayNumber;
    changed = true;
  }
  const origNote = original.note ?? "";
  if (draft.note !== origNote) {
    body.note = draft.note;
    changed = true;
  }
  if (!changed) return null;
  return body;
}

export function buildOfficeAssignmentPatchBody(
  original: {
    ea: number;
    type: BayAssignmentType;
    bayNumber: number;
    note: string | null;
  },
  draft: ParsedAssignmentFields & { type: BayAssignmentType }
): {
  ea?: number;
  type?: BayAssignmentType;
  bayNumber?: number;
  note?: string;
} | null {
  const body: {
    ea?: number;
    type?: BayAssignmentType;
    bayNumber?: number;
    note?: string;
  } = {};
  let changed = false;
  if (draft.ea !== original.ea) {
    body.ea = draft.ea;
    changed = true;
  }
  if (draft.type !== original.type) {
    body.type = draft.type;
    changed = true;
  }
  if (draft.bayNumber !== original.bayNumber) {
    body.bayNumber = draft.bayNumber;
    changed = true;
  }
  const origNote = original.note ?? "";
  if (draft.note !== origNote) {
    body.note = draft.note;
    changed = true;
  }
  if (!changed) return null;
  return body;
}

export function buildOfficeNotePatchBody(
  originalNote: string | null,
  draftNote: string
): { note: string } | null {
  const trimmed = draftNote.trim();
  const orig = originalNote ?? "";
  if (trimmed === orig) return null;
  return { note: trimmed };
}
