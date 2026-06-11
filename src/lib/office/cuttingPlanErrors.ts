import { OfficeApiError } from "@/lib/api/office";
import { KioskApiError } from "@/lib/api/kioskFetcher";
import type {
  CuttingPlanFabricValidationError,
  CuttingPlanItemValidationError,
} from "@/types/cuttingPlan";

export const CUTTING_PLAN404 = "CUTTING_PLAN404";
export const CUTTING_PLAN409 = "CUTTING_PLAN409";
export const CUTTING_PLAN400 = "CUTTING_PLAN400";
export const CUTTING_TEMPLATE400 = "CUTTING_TEMPLATE400";
export const CUTTING_ITEM400 = "CUTTING_ITEM400";
export const CUTTING_FABRIC400 = "CUTTING_FABRIC400";
export const JOBSECTION404 = "JOBSECTION404";
export const TEMPLATE404 = "TEMPLATE404";

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isCuttingPlanApiError(
  error: unknown
): error is OfficeApiError | KioskApiError {
  return error instanceof OfficeApiError || error instanceof KioskApiError;
}

export function isCuttingPlanNotFound(error: unknown): boolean {
  if (isCuttingPlanApiError(error)) {
    return error.code === CUTTING_PLAN404;
  }
  return false;
}

export function isCuttingPlanConflict(error: unknown): boolean {
  return error instanceof OfficeApiError && error.code === CUTTING_PLAN409;
}

export function parseCuttingItemValidationError(
  error: unknown
): CuttingPlanItemValidationError | null {
  if (!(error instanceof OfficeApiError) || error.code !== CUTTING_ITEM400) {
    return null;
  }
  const r = error.result;
  if (!isRecord(r)) return null;
  const itemId = r.itemId ?? r.item_id;
  const field = r.field;
  const reason = r.reason;
  if (
    typeof itemId !== "number" ||
    typeof field !== "string" ||
    typeof reason !== "string"
  ) {
    return null;
  }
  return { itemId, field, reason };
}

export function parseCuttingFabricValidationError(
  error: unknown
): CuttingPlanFabricValidationError | null {
  if (!(error instanceof OfficeApiError) || error.code !== CUTTING_FABRIC400) {
    return null;
  }
  const r = error.result;
  if (!isRecord(r)) return null;
  const fabricNameRaw = r.fabricName ?? r.fabric_name;
  if (typeof fabricNameRaw !== "string" || !fabricNameRaw.trim()) return null;
  const fabricName = fabricNameRaw.trim();
  const fabricColourRaw = r.fabricColour ?? r.fabric_colour;
  const fabricColour =
    typeof fabricColourRaw === "string" && fabricColourRaw.trim()
      ? fabricColourRaw.trim()
      : undefined;
  return { fabricName, fabricColour };
}

export function formatCuttingFabricValidationMessage(
  err: CuttingPlanFabricValidationError
): string {
  const label = err.fabricColour
    ? `${err.fabricName} · ${err.fabricColour}`
    : err.fabricName;
  return `No active roll width for fabric "${label}". Register an active roll width in Fabric Management.`;
}

/** BE stores this on FAILED plans (CUTTING_FABRIC400); UI shows English only. */
export const CUTTING_FABRIC400_STORED_MESSAGE_KO =
  "커팅 계산에 사용할 활성 원단 롤 폭 규격이 없습니다.";

export const CUTTING_FABRIC400_UI_MESSAGE =
  "No active roll width is available for cutting. Register an active roll width in Fabric Management.";

function isCuttingFabric400StoredMessage(message: string): boolean {
  const trimmed = message.trim();
  return (
    trimmed === CUTTING_FABRIC400_STORED_MESSAGE_KO ||
    trimmed.includes("활성 원단 롤 폭") ||
    trimmed.includes("커팅 계산에 사용할")
  );
}

/** Maps stored plan `errorMessage` (often BE Korean) to English UI copy. */
export function displayCuttingPlanStoredErrorMessage(
  errorMessage?: string | null,
  fallback = "The layout algorithm could not place all items."
): string {
  const trimmed = errorMessage?.trim();
  if (!trimmed) return fallback;
  if (isCuttingFabric400StoredMessage(trimmed)) {
    return CUTTING_FABRIC400_UI_MESSAGE;
  }
  return trimmed;
}

export function cuttingPlanErrorMessage(
  error: unknown,
  fallback: string
): string {
  const itemErr = parseCuttingItemValidationError(error);
  if (itemErr) {
    return `Item #${itemErr.itemId}: ${itemErr.field} — ${itemErr.reason}`;
  }
  const fabricErr = parseCuttingFabricValidationError(error);
  if (fabricErr) {
    return formatCuttingFabricValidationMessage(fabricErr);
  }
  if (isCuttingPlanApiError(error)) {
    if (error.code === CUTTING_FABRIC400) {
      return CUTTING_FABRIC400_UI_MESSAGE;
    }
    const msg = error.message?.trim();
    if (msg) {
      return isCuttingFabric400StoredMessage(msg)
        ? CUTTING_FABRIC400_UI_MESSAGE
        : msg;
    }
  }
  if (error instanceof Error && error.message.trim()) {
    const msg = error.message.trim();
    return isCuttingFabric400StoredMessage(msg)
      ? CUTTING_FABRIC400_UI_MESSAGE
      : msg;
  }
  return fallback;
}
