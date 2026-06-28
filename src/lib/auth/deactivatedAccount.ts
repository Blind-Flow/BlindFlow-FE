import { clearClientAuthTokens } from "@/lib/auth/clientTokens";
import { clearAuthTokens } from "@/lib/auth/tokens";

export const AUTH_DEACTIVATED_CODE = "AUTH405";
export const LOGIN_DEACTIVATED_QUERY = "deactivated";

const NO_SESSION_CLEAR_PATHS = new Set<string>(["/auth/login", "/auth/reissue"]);

export class DeactivatedAccountError extends Error {
  constructor(message = "This account has been deactivated.") {
    super(message);
    this.name = "DeactivatedAccountError";
  }
}

export function getResponseCode(body: unknown): string | null {
  if (typeof body !== "object" || body === null || !("code" in body)) {
    return null;
  }
  const code = (body as { code: unknown }).code;
  return typeof code === "string" ? code : null;
}

export function getResponseMessage(body: unknown): string | null {
  if (typeof body !== "object" || body === null || !("message" in body)) {
    return null;
  }
  const message = (body as { message: unknown }).message;
  return typeof message === "string" && message.trim() !== "" ? message : null;
}

export function isDeactivatedAccountBody(body: unknown): boolean {
  return getResponseCode(body) === AUTH_DEACTIVATED_CODE;
}

function endpointPath(endpoint: string): string {
  const q = endpoint.indexOf("?");
  return q === -1 ? endpoint : endpoint.slice(0, q);
}

function shouldForceLogoutForDeactivated(endpoint: string, body: unknown): boolean {
  return (
    isDeactivatedAccountBody(body) &&
    !NO_SESSION_CLEAR_PATHS.has(endpointPath(endpoint))
  );
}

let officeRedirectScheduled = false;
let clientRedirectScheduled = false;

export function handleOfficeDeactivatedSession(
  endpoint: string,
  body: unknown
): void {
  if (!shouldForceLogoutForDeactivated(endpoint, body)) return;

  clearAuthTokens();
  if (typeof window !== "undefined" && !officeRedirectScheduled) {
    officeRedirectScheduled = true;
    window.location.href = `/login?reason=${LOGIN_DEACTIVATED_QUERY}`;
  }
  throw new DeactivatedAccountError(
    getResponseMessage(body) ?? "This account has been deactivated."
  );
}

export function handleClientDeactivatedSession(
  endpoint: string,
  body: unknown
): void {
  if (!shouldForceLogoutForDeactivated(endpoint, body)) return;

  clearClientAuthTokens();
  if (typeof window !== "undefined" && !clientRedirectScheduled) {
    clientRedirectScheduled = true;
    window.location.href = `/client/login?reason=${LOGIN_DEACTIVATED_QUERY}`;
  }
  throw new DeactivatedAccountError(
    getResponseMessage(body) ?? "This account has been deactivated."
  );
}

export function redirectOfficeLoginForDeactivatedAccount(): void {
  if (typeof window === "undefined" || officeRedirectScheduled) return;
  officeRedirectScheduled = true;
  clearAuthTokens();
  window.location.href = `/login?reason=${LOGIN_DEACTIVATED_QUERY}`;
}

export function redirectClientLoginForDeactivatedAccount(): void {
  if (typeof window === "undefined" || clientRedirectScheduled) return;
  clientRedirectScheduled = true;
  clearClientAuthTokens();
  window.location.href = `/client/login?reason=${LOGIN_DEACTIVATED_QUERY}`;
}
