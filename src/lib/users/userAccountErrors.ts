import { OfficeApiError } from "@/lib/api/office";

const AUTH421_HINT =
  "Go to the staff list to activate the account, or edit the deactivated account's email first.";

const COMMON402_LIST_MESSAGE =
  "Invalid list parameters. Please refresh the page or clear filters.";

function officeMessage(error: OfficeApiError): string {
  return error.message?.trim() || "Request failed.";
}

export function registerUserErrorMessage(error: unknown): string {
  if (error instanceof OfficeApiError) {
    if (error.code === "AUTH421") {
      return `${officeMessage(error)} ${AUTH421_HINT}`;
    }
    return officeMessage(error);
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Registration failed.";
}

export function updateUserErrorMessage(error: unknown): string {
  if (error instanceof OfficeApiError) {
    if (error.code === "AUTH421") {
      return `${officeMessage(error)} ${AUTH421_HINT}`;
    }
    return officeMessage(error);
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Update failed.";
}

export function activateUserErrorMessage(error: unknown): string {
  if (error instanceof OfficeApiError) {
    return officeMessage(error);
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Activation failed.";
}

export function usersListErrorMessage(error: unknown): string {
  if (error instanceof OfficeApiError) {
    if (error.code === "COMMON402") {
      return COMMON402_LIST_MESSAGE;
    }
    return officeMessage(error);
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Failed to load list.";
}

export function activateClientErrorMessage(error: unknown): string {
  if (error instanceof OfficeApiError) {
    return officeMessage(error);
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Activation failed.";
}
