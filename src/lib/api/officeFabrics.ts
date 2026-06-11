import { officeFetcher } from "./office";
import { normalizeFabricTextForApi } from "@/lib/office/fabricFormUtils";
import type {
  FabricCreateRequest,
  FabricListParams,
  FabricPatchRequest,
  FabricResponse,
} from "@/types/fabric";

const BASE = "/office/fabrics";

/** Builds `/office/fabrics` with optional `name`, `colour` (exact), and `active` query params. */
export function buildFabricsListEndpoint(params?: FabricListParams): string {
  if (params == null) return BASE;
  const qs = new URLSearchParams();
  if (params.name !== undefined && params.name !== "") {
    qs.set("name", params.name);
  }
  if (params.colour !== undefined && params.colour !== "") {
    qs.set("colour", params.colour);
  }
  if (params.active !== undefined) {
    qs.set("active", String(params.active));
  }
  const query = qs.toString();
  return query ? `${BASE}?${query}` : BASE;
}

export async function getFabrics(
  params?: FabricListParams
): Promise<FabricResponse[]> {
  const data = await officeFetcher<FabricResponse[]>(
    buildFabricsListEndpoint(params)
  );
  return Array.isArray(data) ? data : [];
}

export async function getFabric(fabricId: number): Promise<FabricResponse> {
  return officeFetcher<FabricResponse>(`${BASE}/${fabricId}`);
}

export async function createFabric(
  body: FabricCreateRequest
): Promise<FabricResponse> {
  return officeFetcher<FabricResponse>(BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function patchFabric(
  fabricId: number,
  body: FabricPatchRequest
): Promise<FabricResponse> {
  return officeFetcher<FabricResponse>(`${BASE}/${fabricId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** Soft delete — sets isActive to false; response result is omitted (null). */
export async function deactivateFabric(fabricId: number): Promise<void> {
  await officeFetcher<null>(`${BASE}/${fabricId}`, { method: "DELETE" });
}

/**
 * After FABRIC409 on POST: locate inactive row with same (name, colour, rollWidthMm).
 * Uses GET ?name=&colour=&active=false then client-side rollWidthMm match.
 */
export async function findInactiveFabricByNameColourAndWidth(
  name: string,
  colour: string,
  rollWidthMm: number
): Promise<FabricResponse | null> {
  const normalizedName = normalizeFabricTextForApi(name);
  const normalizedColour = normalizeFabricTextForApi(colour);
  if (!normalizedName || !normalizedColour) return null;

  const list = await getFabrics({
    name: normalizedName,
    colour: normalizedColour,
    active: false,
  });
  return list.find((f) => f.rollWidthMm === rollWidthMm) ?? null;
}
