"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Loader2, Trash2, Calculator, Scissors } from "lucide-react";
import {
  calculateOfficeCuttingPlan,
  deleteOfficeCuttingPlan,
  getOfficeCuttingPlan,
} from "@/lib/api/cuttingPlan";
import {
  cuttingPlanErrorMessage,
  displayCuttingPlanStoredErrorMessage,
  isCuttingPlanConflict,
  isCuttingPlanNotFound,
} from "@/lib/office/cuttingPlanErrors";
import { validateSectionItemsForCutting } from "@/lib/cuttingPlan/validateCuttingItems";
import { CuttingMapView } from "@/components/cutting-plan/CuttingMapView";
import {
  planDataNeedsRollWidthSort,
  RollWidthSortControl,
  type RollWidthSortOrder,
} from "@/components/cutting-plan/RollWidthSortControl";
import { CuttingPlanSummaryCard } from "@/components/cutting-plan/CuttingPlanSummaryCard";
import { CuttingPlanPullSummary } from "@/components/cutting-plan/CuttingPlanPullSummary";
import { CuttingPlanYieldSummary } from "@/components/cutting-plan/CuttingPlanYieldSummary";
import { JobStepsSectionTabBar } from "./jobDetailShared";
import { CuttingPlanSectionSummaryModal } from "@/components/cutting-plan/CuttingPlanSectionSummaryModal";
import { buildSectionItemDisplayIndex } from "@/lib/cuttingPlan/cuttingPlanItemLabel";
import type { CuttingPlanResponse } from "@/types/cuttingPlan";
import type { JobStepsSectionDto, SectionDetailDto } from "@/types/job";

function toStepsSectionShape(
  sections: SectionDetailDto[]
): JobStepsSectionDto[] {
  return sections.map((s) => ({
    sectionId: s.sectionId,
    sectionName: s.sectionName,
    steps: [],
  }));
}

function isPlanStale(
  plan: CuttingPlanResponse,
  section: SectionDetailDto
): boolean {
  const raw = plan.updatedAt?.trim();
  if (!raw) return false;
  const planAt = new Date(raw).getTime();
  if (Number.isNaN(planAt)) return false;
  return section.items.some((item) => {
    const t = new Date(item.updatedAt).getTime();
    return !Number.isNaN(t) && t > planAt;
  });
}

export function CuttingPlanTabPanel({
  mode,
  jobId,
  cuttingSections,
}: {
  mode: "read" | "edit";
  jobId: number;
  cuttingSections: SectionDetailDto[];
}) {
  const isEdit = mode === "edit";
  const editHref = `/office/jobs/${jobId}/edit`;

  const [selectedSectionId, setSelectedSectionId] = useState<number | null>(
    null
  );
  const [plan, setPlan] = useState<CuttingPlanResponse | null>(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [calculating, setCalculating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [rollWidthSort, setRollWidthSort] = useState<RollWidthSortOrder>("desc");
  const [sectionSummaryOpen, setSectionSummaryOpen] = useState(false);

  const resolvedSectionId = useMemo(() => {
    if (cuttingSections.length === 0) return null;
    if (
      selectedSectionId != null &&
      cuttingSections.some((s) => s.sectionId === selectedSectionId)
    ) {
      return selectedSectionId;
    }
    return cuttingSections[0].sectionId;
  }, [cuttingSections, selectedSectionId]);

  const activeSection = useMemo(
    () =>
      resolvedSectionId != null
        ? cuttingSections.find((s) => s.sectionId === resolvedSectionId)
        : undefined,
    [cuttingSections, resolvedSectionId]
  );

  const itemValidationIssues = useMemo(
    () =>
      activeSection
        ? validateSectionItemsForCutting(activeSection.items)
        : [],
    [activeSection]
  );

  const itemsReady = itemValidationIssues.length === 0;

  const loadPlan = useCallback(async (sectionId: number) => {
    setPlanLoading(true);
    setLoadError(null);
    try {
      const res = await getOfficeCuttingPlan(sectionId);
      setPlan(res);
    } catch (err) {
      if (isCuttingPlanNotFound(err)) {
        setPlan(null);
        setLoadError(null);
      } else {
        setPlan(null);
        setLoadError(
          cuttingPlanErrorMessage(err, "Failed to load cutting plan.")
        );
      }
    } finally {
      setPlanLoading(false);
    }
  }, []);

  useEffect(() => {
    if (resolvedSectionId == null) {
      setPlan(null);
      setLoadError(null);
      return;
    }
    setActionError(null);
    setRollWidthSort("desc");
    void loadPlan(resolvedSectionId);
  }, [resolvedSectionId, loadPlan]);

  const handleCalculate = async () => {
    if (!isEdit || resolvedSectionId == null || calculating || deleting) return;
    setCalculating(true);
    setActionError(null);
    try {
      const res = await calculateOfficeCuttingPlan(resolvedSectionId);
      setPlan(res);
    } catch (err) {
      setActionError(
        isCuttingPlanConflict(err)
          ? "A calculation is already in progress. Please wait and try again."
          : cuttingPlanErrorMessage(err, "Cutting plan calculation failed.")
      );
    } finally {
      setCalculating(false);
    }
  };

  const handleDelete = async () => {
    if (!isEdit || resolvedSectionId == null || calculating || deleting) return;
    if (
      !window.confirm(
        "Delete the cutting plan for this section? You can calculate again afterward."
      )
    ) {
      return;
    }
    setDeleting(true);
    setActionError(null);
    try {
      await deleteOfficeCuttingPlan(resolvedSectionId);
      setPlan(null);
    } catch (err) {
      if (isCuttingPlanNotFound(err)) {
        setPlan(null);
      } else {
        setActionError(
          cuttingPlanErrorMessage(err, "Failed to delete cutting plan.")
        );
      }
    } finally {
      setDeleting(false);
    }
  };

  const busy = calculating || deleting;
  const showRunning = calculating || plan?.status === "RUNNING";
  const stale =
    isEdit && plan && activeSection ? isPlanStale(plan, activeSection) : false;

  const stepsSections = toStepsSectionShape(cuttingSections);
  const showRollWidthSort =
    plan?.status === "COMPLETED" && planDataNeedsRollWidthSort(plan.planData);

  const sectionDisplayIndexByItemId = useMemo(
    () =>
      activeSection
        ? buildSectionItemDisplayIndex(activeSection.items)
        : null,
    [activeSection]
  );

  return (
    <section className="rounded-xl border-2 border-slate-300 bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs font-medium uppercase tracking-wide text-slate-500">
          Cutting Plan
        </h2>
        {showRollWidthSort ? (
          <div className="flex items-center gap-2">
            {plan?.status === "COMPLETED" && activeSection && (
              <button
                type="button"
                onClick={() => setSectionSummaryOpen(true)}
                className="inline-flex items-center justify-center rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                aria-label="Open cutting plan summary"
                title="Cutting plan summary"
              >
                <Scissors className="h-4 w-4" aria-hidden />
              </button>
            )}
            <RollWidthSortControl
              value={rollWidthSort}
              onChange={setRollWidthSort}
            />
          </div>
        ) : null}
      </div>

      {loadError && <Banner tone="error">{loadError}</Banner>}
      {actionError && <Banner tone="error">{actionError}</Banner>}
      {stale && (
        <Banner tone="warn">
          Items were updated after this plan was calculated. Recalculate to
          refresh the cutting map for kiosk workers.
        </Banner>
      )}

      <JobStepsSectionTabBar
        sections={stepsSections}
        selectedSectionId={resolvedSectionId}
        onSelect={setSelectedSectionId}
      />
      {cuttingSections.length === 1 && activeSection && (
        <p className="mb-3 text-sm font-medium text-slate-700">
          {activeSection.sectionName} (#{activeSection.sectionId})
        </p>
      )}

      {!itemsReady && activeSection && (
        <Banner tone="warn">
          <p className="font-medium">Items not ready for calculation</p>
          <ul className="mt-1 list-inside list-disc">
            {itemValidationIssues.map((issue, i) => (
              <li
                key={
                  issue.itemId === 0
                    ? `general-${i}`
                    : `${issue.itemId}-${i}`
                }
              >
                {issue.itemId > 0 ? `Item #${issue.itemId}: ` : ""}
                {issue.message}
              </li>
            ))}
          </ul>
        </Banner>
      )}

      {isEdit && activeSection && (
        <div className="mb-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleCalculate()}
            disabled={!itemsReady || busy || showRunning || planLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#0070ba] bg-[#0070ba] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
          >
            {calculating && (
              <Loader2
                className="h-3.5 w-3.5 shrink-0 animate-spin"
                aria-hidden
              />
            )}
            <Calculator className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {plan != null &&
            (plan.status === "COMPLETED" || plan.status === "FAILED")
              ? "Recalculate"
              : "Calculate"}
          </button>
          {plan != null && (
            <button
              type="button"
              onClick={() => void handleDelete()}
              disabled={busy || showRunning || planLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border-2 border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-50 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
              Delete plan
            </button>
          )}
        </div>
      )}

      {planLoading && plan === null ? (
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Loading cutting plan…
        </p>
      ) : !plan ? (
        <EmptyPlanState isEdit={isEdit} editHref={editHref} />
      ) : showRunning ? (
        <p className="flex items-center gap-2 text-sm text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Calculating cutting plan…
        </p>
      ) : plan.status === "FAILED" ? (
        <FailedPlanState plan={plan} isEdit={isEdit} editHref={editHref} />
      ) : plan.status === "COMPLETED" ? (
        <CompletedPlanSummary
          plan={plan}
          rollWidthSort={rollWidthSort}
          onRollWidthSortChange={setRollWidthSort}
          sectionDisplayIndexByItemId={sectionDisplayIndexByItemId}
        />
      ) : (
        <p className="text-sm text-slate-500">
          Unknown plan status: {plan.status}
        </p>
      )}
      {activeSection && (
        <CuttingPlanSectionSummaryModal
          open={sectionSummaryOpen}
          onClose={() => setSectionSummaryOpen(false)}
          onOpenFullCuttingPlan={() => setSectionSummaryOpen(false)}
          section={{
            sectionId: activeSection.sectionId,
            sectionName: activeSection.sectionName,
            sectionItems: activeSection.items,
          }}
        />
      )}
    </section>
  );
}

function Banner({
  tone,
  children,
}: {
  tone: "error" | "warn";
  children: ReactNode;
}) {
  const cls =
    tone === "error"
      ? "border-red-200 bg-red-50 text-red-800"
      : "border-amber-200 bg-amber-50 text-amber-900";
  return (
    <div className={`mb-3 rounded-lg border px-3 py-2 text-xs ${cls}`}>
      {children}
    </div>
  );
}

function EmptyPlanState({
  isEdit,
  editHref,
}: {
  isEdit: boolean;
  editHref: string;
}) {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center">
      <p className="text-sm text-slate-600">No cutting plan for this section yet.</p>
      {isEdit ? (
        <p className="mt-1 text-xs text-slate-500">
          Use Calculate above when items are ready.
        </p>
      ) : (
        <p className="mt-2 text-xs text-slate-500">
          <Link
            href={editHref}
            className="font-medium text-[#0070ba] underline hover:no-underline"
          >
            Open job edit
          </Link>{" "}
          to calculate a cutting plan.
        </p>
      )}
    </div>
  );
}

function FailedPlanState({
  plan,
  isEdit,
  editHref,
}: {
  plan: CuttingPlanResponse;
  isEdit: boolean;
  editHref: string;
}) {
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3">
      <p className="text-sm font-medium text-red-900">Cutting plan failed</p>
      <p className="mt-1 text-sm text-red-800">
        {displayCuttingPlanStoredErrorMessage(plan.errorMessage)}
      </p>
      {!isEdit && (
        <p className="mt-2 text-xs text-red-800">
          <Link
            href={editHref}
            className="font-medium underline hover:no-underline"
          >
            Open job edit
          </Link>{" "}
          to recalculate.
        </p>
      )}
    </div>
  );
}

function CompletedPlanSummary({
  plan,
  rollWidthSort,
  onRollWidthSortChange,
  sectionDisplayIndexByItemId,
}: {
  plan: CuttingPlanResponse;
  rollWidthSort: RollWidthSortOrder;
  onRollWidthSortChange: (order: RollWidthSortOrder) => void;
  sectionDisplayIndexByItemId: Map<number, number> | null;
}) {
  const planData = plan.planData;

  return (
    <div className="space-y-4">
      <CuttingPlanSummaryCard plan={plan} />
      <CuttingPlanYieldSummary plan={plan} />
      <CuttingPlanPullSummary plan={plan} variant="office" />
      {planData ? (
        <CuttingMapView
          planData={planData}
          layout="office"
          hideRollWidthSort
          rollWidthSort={rollWidthSort}
          onRollWidthSortChange={onRollWidthSortChange}
          sectionDisplayIndexByItemId={sectionDisplayIndexByItemId}
        />
      ) : (
        <p className="text-sm text-slate-500">Plan data is missing.</p>
      )}
    </div>
  );
}

