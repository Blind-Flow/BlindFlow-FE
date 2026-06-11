"use client";

import { ISSUE_LIST_SORT_BY_OPTIONS, ISSUE_PRIORITY_FILTER_OPTIONS } from "@/constants/officeIssue";
import { useWorkstationOptions } from "@/hooks/useWorkstationOptions";
import type { GetOfficeIssuesParams } from "@/types/officeIssue";

export function OfficeIssuesListFilters({
  filters,
  onChange,
}: {
  filters: GetOfficeIssuesParams;
  onChange: (next: GetOfficeIssuesParams) => void;
}) {
  const { options: workstationOptions, isLoading: workstationsLoading } =
    useWorkstationOptions();

  const set = (patch: Partial<GetOfficeIssuesParams>) => {
    onChange({ ...filters, ...patch, page: 0 });
  };

  return (
    <div className="mb-4 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
      <div className="min-w-[140px]">
        <label htmlFor="issue-filter-workstation" className="mb-1 block text-xs font-medium text-slate-600">
          Workstation
        </label>
        <select
          id="issue-filter-workstation"
          value={filters.workstationId ?? ""}
          onChange={(e) => {
            const v = e.target.value;
            set({ workstationId: v === "" ? undefined : parseInt(v, 10) });
          }}
          disabled={workstationsLoading}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
        >
          <option value="">All</option>
          {workstationOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="min-w-[120px]">
        <label htmlFor="issue-filter-priority" className="mb-1 block text-xs font-medium text-slate-600">
          Priority
        </label>
        <select
          id="issue-filter-priority"
          value={filters.priority ?? ""}
          onChange={(e) => {
            const v = e.target.value;
            set({ priority: v === "" ? undefined : v });
          }}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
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
        <label htmlFor="issue-filter-sort" className="mb-1 block text-xs font-medium text-slate-600">
          Sort by
        </label>
        <select
          id="issue-filter-sort"
          value={filters.sortBy ?? "createdAt"}
          onChange={(e) => {
            set({ sortBy: e.target.value as GetOfficeIssuesParams["sortBy"] });
          }}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
        >
          {ISSUE_LIST_SORT_BY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="min-w-[180px] flex-1">
        <label htmlFor="issue-filter-keyword" className="mb-1 block text-xs font-medium text-slate-600">
          Keyword
        </label>
        <input
          id="issue-filter-keyword"
          type="search"
          value={filters.keyword ?? ""}
          onChange={(e) => set({ keyword: e.target.value })}
          placeholder="Search title or description"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
        />
      </div>
    </div>
  );
}
