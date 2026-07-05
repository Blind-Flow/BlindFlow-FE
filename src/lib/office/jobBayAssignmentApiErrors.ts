import { OfficeApiError } from "@/lib/api/office";

export const JOB409_BAY_ASSIGNMENT_JOB_CODE = "JOB409_BAY_ASSIGNMENT_JOB";

const CODE_UI_MESSAGE: Record<string, string> = {
  JOB400_BAY_ASSIGNMENT:
    "Check your input (quantity, bay 1–100, type, note length). For updates, send at least one changed field.",
  JOB404_BAY_ASSIGNMENT:
    "That bay assignment was not found. Refresh the list and try again.",
};

export function formatOfficeBayAssignmentApiError(
  error: unknown,
  fallback: string
): string {
  if (!(error instanceof OfficeApiError)) {
    return error instanceof Error ? error.message : fallback;
  }

  if (error.code === JOB409_BAY_ASSIGNMENT_JOB_CODE) {
    const fromServer = error.message?.trim();
    return (
      fromServer ||
      "This job cannot accept bay assignment changes in its current status."
    );
  }

  const mapped = CODE_UI_MESSAGE[error.code];
  if (mapped) return mapped;

  const fromServer = error.message?.trim();
  return fromServer || fallback;
}
