"use client";

import {
  CLIENT_JOBS_ACTIVE_TAB_KEYS,
  CLIENT_JOBS_ACTIVE_TAB_LABEL,
  CLIENT_JOBS_PICKUP_SUB_LABEL,
  CLIENT_JOBS_PICKUP_SUB_PHASES,
  CLIENT_JOBS_PRODUCTION_SUB_LABEL,
  CLIENT_JOBS_PRODUCTION_SUB_PHASES,
  clientJobsActiveTabCount,
  clientJobsSummaryCount,
  clientJobsSummaryKeyForPhase,
  type ClientJobsActiveTabKey,
} from "@/constants/clientJobList";
import type { ClientJobPhase } from "@/constants/clientJobPhase";
import type { ClientJobsSummaryResponse } from "@/types/clientJob";

function formatTabCount(count: number | null, loading: boolean): string {
  if (loading && count == null) return "…";
  if (count == null) return "—";
  return String(count);
}

export function ClientJobsActiveTabs({
  activeTab,
  listPhase,
  summary,
  summaryLoading,
  onSelectTab,
  onSelectSubPhase,
}: {
  activeTab: ClientJobsActiveTabKey;
  listPhase: ClientJobPhase | undefined;
  summary: ClientJobsSummaryResponse | null;
  summaryLoading: boolean;
  onSelectTab: (tab: ClientJobsActiveTabKey) => void;
  onSelectSubPhase: (phase: ClientJobPhase) => void;
}) {
  const showProductionSub = activeTab === "production";
  const showPickupSub = activeTab === "pickup";

  return (
    <div className="mb-4 space-y-2">
      <div
        role="tablist"
        aria-label="Active job tabs"
        className="flex gap-1 rounded-lg border border-slate-200 bg-white p-1"
      >
        {CLIENT_JOBS_ACTIVE_TAB_KEYS.map((tabKey) => {
          const isActive = tabKey === activeTab;
          const count = clientJobsActiveTabCount(summary, tabKey);
          const countLabel = formatTabCount(count, summaryLoading);
          return (
            <button
              key={tabKey}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectTab(tabKey)}
              className={`flex min-h-[44px] flex-1 items-center justify-center rounded-md px-1.5 py-2 text-center text-[11px] font-medium leading-tight transition-colors sm:px-2 sm:text-xs ${
                isActive
                  ? "bg-[#0070ba] text-white"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              {CLIENT_JOBS_ACTIVE_TAB_LABEL[tabKey]} ({countLabel})
            </button>
          );
        })}
      </div>

      {showProductionSub ? (
        <div
          role="tablist"
          aria-label="Production phase"
          className="flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1"
        >
          {CLIENT_JOBS_PRODUCTION_SUB_PHASES.map((phase) => {
            const isActive = listPhase === phase;
            const count = clientJobsSummaryCount(
              summary,
              clientJobsSummaryKeyForPhase(phase)
            );
            const countLabel = formatTabCount(count, summaryLoading);
            return (
              <button
                key={phase}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectSubPhase(phase)}
                className={`min-h-[40px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                  isActive
                    ? "bg-white text-[#0070ba] shadow-sm ring-1 ring-slate-200"
                    : "text-slate-700 hover:bg-white/80"
                }`}
              >
                {CLIENT_JOBS_PRODUCTION_SUB_LABEL[phase]} ({countLabel})
              </button>
            );
          })}
        </div>
      ) : null}

      {showPickupSub ? (
        <div
          role="tablist"
          aria-label="Pickup phase"
          className="flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1"
        >
          {CLIENT_JOBS_PICKUP_SUB_PHASES.map((phase) => {
            const isActive = listPhase === phase;
            const count = clientJobsSummaryCount(
              summary,
              clientJobsSummaryKeyForPhase(phase)
            );
            const countLabel = formatTabCount(count, summaryLoading);
            return (
              <button
                key={phase}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectSubPhase(phase)}
                className={`min-h-[40px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                  isActive
                    ? "bg-white text-[#0070ba] shadow-sm ring-1 ring-slate-200"
                    : "text-slate-700 hover:bg-white/80"
                }`}
              >
                {CLIENT_JOBS_PICKUP_SUB_LABEL[phase]} ({countLabel})
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
