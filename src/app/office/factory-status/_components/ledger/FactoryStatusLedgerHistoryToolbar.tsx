"use client";

import type { RefObject } from "react";
import { Search } from "lucide-react";

import { LOG_PERIOD_LABELS } from "@/lib/factoryStatusLedger/logs";
import type { LogPeriod } from "@/lib/factoryStatusLedger/logs";
import { FactoryStatusLedgerFiltersPopover } from "./FactoryStatusLedgerFiltersPopover";
import type { LedgerHistoryState } from "./useLedgerHistory";

const INPUT_CLASS =
  "rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]";

/**
 * History 탭 검색·필터 — WIP·Picked up과 같은 자리·모양으로 탭 줄 안에 붙는다.
 * 검색은 서버 조건이라 JOB#만 찾는다(장부 탭 검색과 범위가 달라 placeholder에 명시).
 * 수정자는 [Filters] 안, 기간은 시작일만(끝은 항상 지금).
 */
export function FactoryStatusLedgerHistoryToolbar({
  history,
  searchInputRef,
}: {
  history: LedgerHistoryState;
  searchInputRef: RefObject<HTMLInputElement | null>;
}) {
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
          placeholder="Search JOB# (Ctrl+F)"
          value={history.orderNo}
          onChange={(e) => history.setOrderNo(e.target.value)}
          aria-label="Search history by JOB#"
          className="w-64 rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
        />
      </div>

      <FactoryStatusLedgerFiltersPopover activeCount={history.changedBy.trim() ? 1 : 0}>
        <div>
          <p className="mb-1 text-xs font-medium text-slate-500">Changed by</p>
          <input
            type="search"
            placeholder="Name"
            value={history.changedBy}
            onChange={(e) => history.setChangedBy(e.target.value)}
            aria-label="Search history by who changed"
            className={`${INPUT_CLASS} w-full`}
          />
        </div>
      </FactoryStatusLedgerFiltersPopover>

      <div className="inline-flex items-center gap-1.5 text-sm text-slate-600">
        <span>Changed</span>
        <select
          value={history.period}
          onChange={(e) => history.setPeriod(e.target.value as LogPeriod)}
          aria-label="History period"
          className={INPUT_CLASS}
        >
          {(Object.keys(LOG_PERIOD_LABELS) as LogPeriod[]).map((key) => (
            <option key={key} value={key}>
              {LOG_PERIOD_LABELS[key]}
            </option>
          ))}
        </select>
        {history.period === "custom" && (
          <input
            type="date"
            value={history.customFrom}
            onChange={(e) => e.target.value && history.setCustomFrom(e.target.value)}
            aria-label="Changed since"
            className={INPUT_CLASS}
          />
        )}
      </div>

      {!history.loading && (
        <span className="text-sm text-slate-500">
          {history.items.length.toLocaleString("en-AU")}
          {history.hasNext ? "+" : ""} changes
        </span>
      )}
      {history.filtering && (
        <button
          type="button"
          onClick={history.clear}
          className="text-sm font-medium text-[#0070ba] hover:underline"
        >
          Clear
        </button>
      )}
    </>
  );
}
