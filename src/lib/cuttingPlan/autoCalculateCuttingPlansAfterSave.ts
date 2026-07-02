import { getJob } from "@/lib/api/jobs";
import { calculateOfficeCuttingPlan } from "@/lib/api/cuttingPlan";
import { getTemplateDetail } from "@/lib/api/templates";
import {
  cuttingPlanErrorMessage,
  isCuttingPlanConflict,
} from "@/lib/office/cuttingPlanErrors";
import type { SectionDetailDto } from "@/types/job";
import { sectionItemsReadyForCutting } from "./validateCuttingItems";

export type AutoCalculateCuttingPlanOutcome =
  | "calculated"
  | "skipped_not_ready"
  | "skipped_not_target"
  | "failed";

export type AutoCalculateCuttingPlanSectionResult = {
  sectionId: number;
  sectionLabel: string;
  outcome: AutoCalculateCuttingPlanOutcome;
  errorMessage?: string;
};

const templateCuttingTargetCache = new Map<number, boolean>();

const JOB_CUTTING_PLAN_FLASH_PREFIX = "blindflow:job-cutting-plan-flash:";

async function isTemplateCuttingTarget(templateId: number): Promise<boolean> {
  if (templateCuttingTargetCache.has(templateId)) {
    return templateCuttingTargetCache.get(templateId) === true;
  }
  const detail = await getTemplateDetail(templateId);
  const isTarget = detail.isFabricCuttingTarget === true;
  templateCuttingTargetCache.set(templateId, isTarget);
  return isTarget;
}

function sectionLabel(section: SectionDetailDto): string {
  return section.sectionName?.trim() || `Section ${section.sectionId}`;
}

export async function autoCalculateCuttingPlansForSections(
  sections: SectionDetailDto[]
): Promise<AutoCalculateCuttingPlanSectionResult[]> {
  const results: AutoCalculateCuttingPlanSectionResult[] = [];

  for (const section of sections) {
    const label = sectionLabel(section);
    const isTarget = await isTemplateCuttingTarget(section.templateId);
    if (!isTarget) {
      results.push({
        sectionId: section.sectionId,
        sectionLabel: label,
        outcome: "skipped_not_target",
      });
      continue;
    }

    if (!sectionItemsReadyForCutting(section.items)) {
      results.push({
        sectionId: section.sectionId,
        sectionLabel: label,
        outcome: "skipped_not_ready",
      });
      continue;
    }

    try {
      await calculateOfficeCuttingPlan(section.sectionId);
      results.push({
        sectionId: section.sectionId,
        sectionLabel: label,
        outcome: "calculated",
      });
    } catch (err) {
      const message = isCuttingPlanConflict(err)
        ? "A calculation is already in progress."
        : cuttingPlanErrorMessage(err, "Cutting plan calculation failed.");
      results.push({
        sectionId: section.sectionId,
        sectionLabel: label,
        outcome: "failed",
        errorMessage: message,
      });
    }
  }

  return results;
}

export async function autoCalculateCuttingPlansAfterJobSave(
  jobId: number
): Promise<AutoCalculateCuttingPlanSectionResult[]> {
  const job = await getJob(jobId);
  return autoCalculateCuttingPlansForSections(job.sections);
}

export function formatAutoCalculateCuttingPlanSummary(
  results: AutoCalculateCuttingPlanSectionResult[]
): string | null {
  const calculated = results.filter((r) => r.outcome === "calculated");
  const failed = results.filter((r) => r.outcome === "failed");

  if (calculated.length === 0 && failed.length === 0) {
    return null;
  }

  const parts: string[] = [];
  if (calculated.length > 0) {
    parts.push(
      calculated.length === 1
        ? "Cutting plan generated."
        : `Cutting plans generated for ${calculated.length} sections.`
    );
  }
  if (failed.length > 0) {
    const detail = failed
      .map((f) => `${f.sectionLabel}: ${f.errorMessage ?? "Failed."}`)
      .join(" ");
    parts.push(
      failed.length === 1
        ? `Cutting plan could not be generated — ${detail}`
        : `Some cutting plans could not be generated — ${detail}`
    );
  }
  return parts.join(" ");
}

export function hasAutoCalculatedCuttingPlan(
  results: AutoCalculateCuttingPlanSectionResult[]
): boolean {
  return results.some((r) => r.outcome === "calculated");
}

export function setJobCuttingPlanFlashMessage(
  jobId: number,
  message: string
): void {
  try {
    sessionStorage.setItem(`${JOB_CUTTING_PLAN_FLASH_PREFIX}${jobId}`, message);
  } catch {
    // ignore quota / private mode
  }
}

export function consumeJobCuttingPlanFlashMessage(jobId: number): string | null {
  try {
    const key = `${JOB_CUTTING_PLAN_FLASH_PREFIX}${jobId}`;
    const message = sessionStorage.getItem(key);
    if (message) {
      sessionStorage.removeItem(key);
    }
    return message;
  } catch {
    return null;
  }
}
