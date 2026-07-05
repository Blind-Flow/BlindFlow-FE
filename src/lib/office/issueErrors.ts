import { OfficeApiError } from "@/lib/api/office";

const ISSUE_ERROR_MESSAGES: Record<string, string> = {
  ISSUE404: "Issue not found or has been deleted.",
  ISSUE400: "One or more workstations are not linked to this job.",
  ISSUE4001: "The selected step does not belong to this job.",
  ISSUE4002: "The selected step and workstation do not match.",
  ISSUE4003: "This status change is not allowed.",
  ISSUE4004: "Select at least one workstation.",
  ISSUE4005: "Completed issues cannot be modified.",
  ISSUE4006: "An item requires a step. Choose a process step first.",
  ISSUE4007: "Item not found or has been removed.",
  ISSUE4008: "Item does not belong to this job.",
  ISSUE4009: "Item does not belong to this step's section.",

  ISSUE4031: "You can only delete your own comments.",
  ISSUE4032: "You can only delete images you uploaded.",
  ISSUE4042: "Image not found.",
  ISSUE400_ATTACHMENT_NOT_UPLOADED:
    "Upload the file to storage before completing.",
  ISSUE409_ATTACHMENT_DUP: "This image was already attached.",
  COMMON402: "Please check the form and try again.",
};

export function formatOfficeIssueError(error: unknown, fallback: string): string {
  if (error instanceof OfficeApiError) {
    const mapped = ISSUE_ERROR_MESSAGES[error.code];
    if (mapped) return mapped;
    if (error.message?.trim()) return error.message;
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return fallback;
}

export function officeIssueFieldErrors(
  error: unknown
): Record<string, string> | null {
  if (error instanceof OfficeApiError && error.fieldErrors) {
    return error.fieldErrors;
  }
  return null;
}
