// =============================================================================
// Cutting plan — office (calculate / get / delete) + kiosk (get)
// =============================================================================

import { officeFetcher } from "./office";
import { kioskFetcher } from "./kioskFetcher";
import type { CuttingPlanResponse } from "@/types/cuttingPlan";

const officeSectionBase = (sectionId: number) =>
  `/office/job-sections/${sectionId}/cutting-plan`;

const kioskSectionBase = (sectionId: number) =>
  `/kiosk/job-sections/${sectionId}/cutting-plan`;

/**
 * POST /office/job-sections/{sectionId}/cutting-plan/calculate
 * Body: none. HTTP 202 with synchronous COMPLETED | FAILED in practice.
 */
export function calculateOfficeCuttingPlan(
  sectionId: number
): Promise<CuttingPlanResponse> {
  return officeFetcher<CuttingPlanResponse>(
    `${officeSectionBase(sectionId)}/calculate`,
    { method: "POST" }
  );
}

/** GET /office/job-sections/{sectionId}/cutting-plan */
export function getOfficeCuttingPlan(
  sectionId: number
): Promise<CuttingPlanResponse> {
  return officeFetcher<CuttingPlanResponse>(officeSectionBase(sectionId));
}

/**
 * DELETE /office/job-sections/{sectionId}/cutting-plan
 * Success: COMMON200; `result` field omitted (@JsonInclude NON_NULL).
 */
export function deleteOfficeCuttingPlan(sectionId: number): Promise<void> {
  return officeFetcher<void>(officeSectionBase(sectionId), {
    method: "DELETE",
  });
}

/** GET /kiosk/job-sections/{sectionId}/cutting-plan — read-only, device token */
export function getKioskCuttingPlan(
  sectionId: number
): Promise<CuttingPlanResponse> {
  return kioskFetcher<CuttingPlanResponse>(kioskSectionBase(sectionId));
}
