import { OfficeApiError } from "@/lib/api/office";
import {
  CUTTING_FABRIC_COLOUR_KEY_ALIASES,
  CUTTING_FABRIC_NAME_KEY_ALIASES,
  keyMatchesCuttingAliases,
} from "@/lib/cuttingPlan/cuttingFieldKeys";

export const JOB400_FABRIC_UNKNOWN = "JOB400_FABRIC_UNKNOWN";
export const JOB400_FABRIC_NAME = "JOB400_FABRIC_NAME";
export const JOB400_FABRIC_COLOUR = "JOB400_FABRIC_COLOUR";

export type UnknownFabricColour = { name: string; colour: string };

/** English UI copy for JOB400_FABRIC_UNKNOWN (BE Korean message is not shown). */
export const JOB_FABRIC_UNKNOWN_DIALOG_BODY =
  "Unregistered fabric combinations. Register them in Fabric Management, then save the job again.";

const JOB_FABRIC_UNKNOWN_MESSAGE = JOB_FABRIC_UNKNOWN_DIALOG_BODY;

function jobFabricFieldErrorMessage(
  field: "fabric_name" | "fabric_colour"
): string {
  return field === "fabric_colour"
    ? "Fabric colour is required in a cutting section."
    : "Fabric name is required in a cutting section.";
}

export type JobFabricFieldHighlight = {
  itemId: number;
  sectionId: number;
  field: "fabric_name" | "fabric_colour";
};

export type JobFabricSaveError =
  | {
      kind: "unknown";
      message: string;
      unknownFabricColours: UnknownFabricColour[];
    }
  | {
      kind: "field";
      message: string;
      field: "fabric_name" | "fabric_colour";
      itemId?: number;
      sectionId?: number;
    };

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function parseUnknownFabricColours(result: unknown): UnknownFabricColour[] {
  if (!isRecord(result)) return [];
  const raw = result.unknownFabricColours;
  if (!Array.isArray(raw)) return [];

  const out: UnknownFabricColour[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    const name = entry.name;
    const colour = entry.colour;
    if (typeof name !== "string" || typeof colour !== "string") continue;
    const trimmedName = name.trim();
    const trimmedColour = colour.trim();
    if (!trimmedName || !trimmedColour) continue;
    out.push({ name: trimmedName, colour: trimmedColour });
  }
  return out;
}

function parseOptionalPositiveInt(v: unknown): number | undefined {
  if (typeof v === "number" && Number.isInteger(v) && v > 0) return v;
  return undefined;
}

export function parseJobFabricSaveError(
  error: unknown
): JobFabricSaveError | null {
  if (!(error instanceof OfficeApiError)) return null;

  if (error.code === JOB400_FABRIC_UNKNOWN) {
    const unknownFabricColours = parseUnknownFabricColours(error.result);
    return {
      kind: "unknown",
      message: JOB_FABRIC_UNKNOWN_MESSAGE,
      unknownFabricColours,
    };
  }

  if (error.code === JOB400_FABRIC_NAME || error.code === JOB400_FABRIC_COLOUR) {
    const r = isRecord(error.result) ? error.result : {};
    const fieldRaw = r.field;
    const field: "fabric_name" | "fabric_colour" =
      fieldRaw === "fabric_colour" ? "fabric_colour" : "fabric_name";
    return {
      kind: "field",
      message: jobFabricFieldErrorMessage(field),
      field,
      itemId: parseOptionalPositiveInt(r.itemId ?? r.item_id),
      sectionId: parseOptionalPositiveInt(r.sectionId ?? r.section_id),
    };
  }

  return null;
}

export function isJobFabricSaveErrorCode(code: string): boolean {
  return (
    code === JOB400_FABRIC_UNKNOWN ||
    code === JOB400_FABRIC_NAME ||
    code === JOB400_FABRIC_COLOUR
  );
}

export function itemDataKeyMatchesJobFabricField(
  itemDataKey: string,
  field: "fabric_name" | "fabric_colour"
): boolean {
  const aliases =
    field === "fabric_name"
      ? CUTTING_FABRIC_NAME_KEY_ALIASES
      : CUTTING_FABRIC_COLOUR_KEY_ALIASES;
  return keyMatchesCuttingAliases(itemDataKey, aliases);
}

export function jobItemDomId(sectionId: number, itemId: number): string {
  return `job-item-${sectionId}-${itemId}`;
}

export function resolveJobSaveError(
  error: unknown,
  fallback: string
): { message: string; fabricError: JobFabricSaveError | null } {
  const fabricError = parseJobFabricSaveError(error);
  if (fabricError) {
    return { message: fabricError.message, fabricError };
  }
  if (error instanceof OfficeApiError && error.message?.trim()) {
    return { message: error.message.trim(), fabricError: null };
  }
  if (error instanceof Error && error.message.trim()) {
    return { message: error.message.trim(), fabricError: null };
  }
  return { message: fallback, fabricError: null };
}
