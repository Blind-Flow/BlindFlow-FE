import { OfficeApiError } from "@/lib/api/office";

export const FABRIC409 = "FABRIC409";
export const FABRIC_NAME400 = "FABRIC_NAME400";
export const FABRIC_COLOUR400 = "FABRIC_COLOUR400";

export function isFabricConflict(error: unknown): boolean {
  return error instanceof OfficeApiError && error.code === FABRIC409;
}

export function isFabricNameValidationError(error: unknown): boolean {
  return error instanceof OfficeApiError && error.code === FABRIC_NAME400;
}

export function isFabricColourValidationError(error: unknown): boolean {
  return error instanceof OfficeApiError && error.code === FABRIC_COLOUR400;
}

export function fabricErrorMessage(
  error: unknown,
  fallback: string
): string {
  if (error instanceof OfficeApiError && error.message) {
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}
