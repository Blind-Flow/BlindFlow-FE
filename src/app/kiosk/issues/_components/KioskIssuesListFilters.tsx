"use client";

import {
  ISSUE_LIST_SORT_BY_OPTIONS,
  ISSUE_PRIORITY_FILTER_OPTIONS,
  ISSUE_STATUS_VALUES,
  formatIssueStatusLabel,
} from "@/constants/officeIssue";
import type { GetKioskIssuesParams } from "@/types/kioskIssue";

export function KioskIssuesListFilters({
  filters,
  onChange,
}: {
  filters: GetKioskIssuesParams;
  onChange: (next: GetKioskIssuesParams) => void;
}) {
  const set = (patch: Partial<GetKioskIssuesParams>) => {
    onChange({ ...filters, ...patch, page: 0 });
  };

  return (
    <div className="mb-4 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 md:gap-4 md:p-5">
      <div className="min-w-[140px]">
        <label
          htmlFor="kiosk-issue-filter-status"
          className="mb-1 block text-sm font-medium text-slate-600 md:text-base"
        >
          Status
        </label>
        <select
          id="kiosk-issue-filter-status"
          value={filters.status ?? ""}
          onChange={(e) => {
            const v = e.target.value;
            set({ status: v === "" ? undefined : v });
          }}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base md:text-lg"
        >
          <option value="">All</option>
          {ISSUE_STATUS_VALUES.map((s) => (
            <option key={s} value={s}>
              {formatIssueStatusLabel(s)}
            </option>
          ))}
        </select>
      </div>

      <div className="min-w-[120px]">
        <label
          htmlFor="kiosk-issue-filter-priority"
          className="mb-1 block text-sm font-medium text-slate-600 md:text-base"
        >
          Priority
        </label>
        <select
          id="kiosk-issue-filter-priority"
          value={filters.priority ?? ""}
          onChange={(e) => {
            const v = e.target.value;
            set({ priority: v === "" ? undefined : v });
          }}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base md:text-lg"
        >
          <option value="">All</option>
          {ISSUE_PRIORITY_FILTER_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="min-w-[140px]">
        <label
          htmlFor="kiosk-issue-filter-sort"
          className="mb-1 block text-sm font-medium text-slate-600 md:text-base"
        >
          Sort by
        </label>
        <select
          id="kiosk-issue-filter-sort"
          value={filters.sortBy ?? "updatedAt"}
          onChange={(e) => {
            set({ sortBy: e.target.value as GetKioskIssuesParams["sortBy"] });
          }}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base md:text-lg"
        >
          {ISSUE_LIST_SORT_BY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="min-w-[180px] flex-1">
        <label
          htmlFor="kiosk-issue-filter-keyword"
          className="mb-1 block text-sm font-medium text-slate-600 md:text-base"
        >
          Keyword
        </label>
        <input
          id="kiosk-issue-filter-keyword"
          type="search"
          value={filters.keyword ?? ""}
          onChange={(e) => set({ keyword: e.target.value })}
          placeholder="Search title or description"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base md:text-lg"
        />
      </div>
    </div>
  );
}
