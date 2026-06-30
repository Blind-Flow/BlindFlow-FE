// =============================================================================
// Public auth API — no Authorization header (POST /auth/forgot-password, etc.)
// =============================================================================

import type { BaseResponse } from "@/types/api";

const SUCCESS_CODE = "COMMON200";

function fieldErrorsFromBaseResult(result: unknown): Record<string, string> | null {
  if (result == null || typeof result !== "object" || Array.isArray(result)) {
    return null;
  }
  const rec = result as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(rec)) {
    if (typeof value === "string") {
      out[key] = value;
    }
  }
  return Object.keys(out).length > 0 ? out : null;
}

export class PublicAuthApiError extends Error {
  code: string;

  readonly httpStatus: number;

  readonly fieldErrors: Record<string, string> | null;

  constructor(
    code: string,
    message: string,
    meta?: {
      httpStatus?: number;
      fieldErrors?: Record<string, string> | null;
    }
  ) {
    super(message);
    this.name = "PublicAuthApiError";
    this.code = code;
    this.httpStatus = meta?.httpStatus ?? 0;
    this.fieldErrors = meta?.fieldErrors ?? null;
  }
}

async function postPublicAuthVoid(
  endpoint: string,
  body: unknown
): Promise<void> {
  const API_URL = process.env.NEXT_PUBLIC_API_URL;
  if (!API_URL) {
    throw new Error("NEXT_PUBLIC_API_URL is not set");
  }

  const res = await fetch(`${API_URL}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  let data: BaseResponse<unknown>;
  try {
    data = (await res.json()) as BaseResponse<unknown>;
  } catch {
    throw new Error("Could not read response.");
  }

  if (data.code !== SUCCESS_CODE) {
    throw new PublicAuthApiError(data.code, data.message ?? "Request failed.", {
      httpStatus: res.status,
      fieldErrors:
        res.status === 400 ? fieldErrorsFromBaseResult(data.result) : null,
    });
  }
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  email: string;
  code: string;
  newPassword: string;
}

export function forgotPassword(body: ForgotPasswordRequest): Promise<void> {
  return postPublicAuthVoid("/auth/forgot-password", body);
}

export function resetPassword(body: ResetPasswordRequest): Promise<void> {
  return postPublicAuthVoid("/auth/reset-password", body);
}
