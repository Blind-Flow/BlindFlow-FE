import { KioskApiError } from "@/lib/api/kioskFetcher";

/** Matches backend `BaseResponse.code` for bay-assignment job status conflicts */
export const JOB409_BAY_ASSIGNMENT_JOB_CODE = "JOB409_BAY_ASSIGNMENT_JOB";

const CODE_UI_MESSAGE: Record<string, string> = {
  JOB400_BAY_ASSIGNMENT:
    "Check your input (quantity, bay 1–100, type, note length). For updates, send at least one changed field besides the worker.",
  JOB404_BAY_ASSIGNMENT:
    "That bay assignment was not found. Refresh the list and try again.",
  JOB404: "Job not found.",
  JOB403_KIOSK_STEP_WORKER_ROLE:
    "The selected user cannot perform this action. Choose a worker with the factory worker role.",
  JOB404_KIOSK_STEP_WORKER:
    "The selected worker is not valid. Pick another worker and try again.",
};

/**
 * Maps known kiosk bay-assignment (and shared worker) API codes to English UI copy.
 * For {@link JOB409_BAY_ASSIGNMENT_JOB_CODE}, prefers the server-provided message.
 */
export function formatKioskBayAssignmentApiError(
  error: unknown,
  fallback: string
): string {
  if (!(error instanceof KioskApiError)) {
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
