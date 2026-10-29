"use client";

import type { RefObject } from "react";
import { Search } from "lucide-react";

import { FactoryStatusLedgerFiltersPopover } from "./FactoryStatusLedgerFiltersPopover";

import type { LedgerFilters } from "@/lib/factoryStatusLedger/filters";
import type { PickedUpPeriod } from "@/lib/factoryStatusLedger/dates";
import { PICKED_UP_PERIOD_LABELS } from "@/lib/factoryStatusLedger/dates";

const INPUT_CLASS =
  "rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]";

/**
 * 장부 검색·필터 (#358 F1) — 탭 줄 안에 붙는 한 묶음.
 * 밖에 보이는 것: 검색(Ctrl+F), Picked up 기간(Picked up 탭 — 필터가 아니라 불러올 범위라서), 행 수.
 * 나머지(미매칭만·문의만·WIP 주문일)는 [Filters] 패널 안에 숨기고, 걸려 있으면 버튼에 개수 배지.
 */
export function FactoryStatusLedgerFilterBar({
  isWip,
  filters,
  onChange,
  onClear,
  panelCount,
  shownCount,
  totalCount,
  period,
  customFrom,
  onPeriodChange,
  onCustomFromChange,
  searchInputRef,
}: {
  isWip: boolean;
  filters: LedgerFilters;
  onChange: (patch: Partial<LedgerFilters>) => void;
  onClear: () => void;
  panelCount: number;
  shownCount: number;
  totalCount: number;
  period: PickedUpPeriod;
  customFrom: string;
  onPeriodChange: (period: PickedUpPeriod) => void;
  onCustomFromChange: (from: string) => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
}) {
  const filtering = shownCount !== totalCount || filters.query.trim() !== "" || panelCount > 0;

  return (
    <>
      <div className="relative">
        <Search
          className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          aria-hidden
        />
        <input
          ref={searchInputRef}
          type="search"
          placeholder="Search (Ctrl+F)"
          value={filters.query}
          onChange={(e) => onChange({ query: e.target.value })}
          aria-label="Search by JOB#, #, details or bay#"
          title="Searches JOB#, #, details and bay#"
          className="w-64 rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
        />
      </div>

      <FactoryStatusLedgerFiltersPopover activeCount={panelCount}>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={filters.unmatchedOnly}
            onChange={(e) => onChange({ unmatchedOnly: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300"
          />
          Unmatched clients only
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={filters.inquiryOnly}
            onChange={(e) => onChange({ inquiryOnly: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300"
          />
          Inquiry only
        </label>
        {isWip && (
          <div>
            <p className="mb-1 text-xs font-medium text-slate-500">Order date</p>
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={filters.orderDateFrom ?? ""}
                onChange={(e) => onChange({ orderDateFrom: e.target.value || null })}
                aria-label="Order date from"
                className={INPUT_CLASS}
              />
              <span className="text-slate-400">–</span>
              <input
                type="date"
                value={filters.orderDateTo ?? ""}
                onChange={(e) => onChange({ orderDateTo: e.target.value || null })}
                aria-label="Order date to"
                className={INPUT_CLASS}
              />
            </div>
          </div>
        )}
      </FactoryStatusLedgerFiltersPopover>

      {!isWip && (
        <div className="inline-flex items-center gap-1.5 text-sm text-slate-600">
          <span>Picked up</span>
          <select
            value={period}
            onChange={(e) => onPeriodChange(e.target.value as PickedUpPeriod)}
            aria-label="Picked up period"
            className={INPUT_CLASS}
          >
            {(Object.keys(PICKED_UP_PERIOD_LABELS) as PickedUpPeriod[]).map((key) => (
              <option key={key} value={key}>
                {PICKED_UP_PERIOD_LABELS[key]}
              </option>
            ))}
          </select>
          {period === "custom" && (
            <input
              type="date"
              value={customFrom}
              onChange={(e) => e.target.value && onCustomFromChange(e.target.value)}
              aria-label="Picked up since"
              className={INPUT_CLASS}
            />
          )}
        </div>
      )}

      <span className="text-sm text-slate-500">
        {filtering
          ? `${shownCount.toLocaleString("en-AU")} of ${totalCount.toLocaleString("en-AU")} rows`
          : `${totalCount.toLocaleString("en-AU")} rows`}
      </span>
      {filtering && (
        <button
          type="button"
          onClick={onClear}
          className="text-sm font-medium text-[#0070ba] hover:underline"
        >
          Clear
        </button>
      )}
    </>
  );
}
