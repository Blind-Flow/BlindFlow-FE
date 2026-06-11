// =============================================================================
// GET /me, PATCH /me
// =============================================================================

import { clientFetcher } from "@/lib/api/clientFetcher";
import { officeFetcher } from "@/lib/api/office";
import type { MeResponse, MeUpdateRequest } from "@/types/me";

const BASE = "/me";

export function getOfficeMe(): Promise<MeResponse> {
  return officeFetcher<MeResponse>(BASE);
}

export function patchOfficeMe(body: MeUpdateRequest): Promise<MeResponse> {
  return officeFetcher<MeResponse>(BASE, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function getClientMe(): Promise<MeResponse> {
  return clientFetcher<MeResponse>(BASE);
}

export function patchClientMe(body: MeUpdateRequest): Promise<MeResponse> {
  return clientFetcher<MeResponse>(BASE, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
