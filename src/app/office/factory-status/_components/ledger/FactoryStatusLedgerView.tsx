"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle } from "lucide-react";

import { isOfficeForbiddenError } from "@/lib/api/office";
import { getFactoryStatusLedger } from "@/lib/api/officeFactoryStatusLedger";
import { pickedUpFromForPeriod } from "@/lib/factoryStatusLedger/dates";
import type { PickedUpPeriod } from "@/lib/factoryStatusLedger/dates";
import {
  EMPTY_LEDGER_FILTERS,
  filterLedgerRows,
  panelFilterCount,
} from "@/lib/factoryStatusLedger/filters";
import type { LedgerFilters } from "@/lib/factoryStatusLedger/filters";
import { OfficeEquipmentForbiddenNotice } from "@/app/office/_components/OfficeEquipmentForbiddenNotice";
import { FactoryStatusLedgerFilterBar } from "./FactoryStatusLedgerFilterBar";
import { FactoryStatusLedgerHistoryPanel } from "./FactoryStatusLedgerHistoryPanel";
import { FactoryStatusLedgerHistoryToolbar } from "./FactoryStatusLedgerHistoryToolbar";
import { useLedgerHistory } from "./useLedgerHistory";
import { FactoryStatusLedgerTable } from "./FactoryStatusLedgerTable";
import type {
  FactoryStatusLedgerResponse,
  FactoryStatusLedgerTab,
  FactoryStatusLedgerTabCounts,
} from "@/types/factoryStatusLedger";

type LedgerTabKey = "wip" | "picked-up" | "history";

const TAB_KEYS: LedgerTabKey[] = ["wip", "picked-up", "history"];

const TAB_LABELS: Record<LedgerTabKey, string> = {
  wip: "WIP",
  "picked-up": "Picked up",
  history: "History",
};

// URL 탭 키 → 조회 API 탭 (History는 행 조회 없음)
const API_TAB: Record<LedgerTabKey, FactoryStatusLedgerTab | null> = {
  wip: "WIP",
  "picked-up": "PICKED_UP",
  history: null,
};

function parseTabKey(value: string | null): LedgerTabKey {
  return TAB_KEYS.includes(value as LedgerTabKey) ? (value as LedgerTabKey) : "wip";
}

/**
 * Factory Status 장부 화면(#358) — 쓰기 권한자 전용(컷오버 전까지).
 * 탭은 URL(?tab=)에 남겨 새로고침·뒤로가기에도 유지한다.
 * 탭을 열 때마다 그 탭 행 전체를 다시 조회한다(다른 사람이 고친 값은 재조회 때 보이는 설계).
 * 검색·필터는 받은 행 안에서 FE가 처리하고, Picked up 기간만 서버 from으로 다시 조회한다.
 * 필터 값은 탭을 바꿔도 유지(WIP 전용 필터는 Picked up 탭에서 적용만 안 함).
 */
export function FactoryStatusLedgerView({ viewSwitch }: { viewSwitch: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeTab = parseTabKey(searchParams.get("tab"));
  const apiTab = API_TAB[activeTab];

  const [period, setPeriod] = useState<PickedUpPeriod>("2m");
  // "Since date…"를 처음 고를 때는 기본 기간(2개월 전)부터 시작
  const [customFrom, setCustomFrom] = useState<string>(
    () => pickedUpFromForPeriod("2m", "") ?? ""
  );
  const pickedUpFrom = pickedUpFromForPeriod(period, customFrom);
  const [filters, setFilters] = useState<LedgerFilters>(EMPTY_LEDGER_FILTERS);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const history = useLedgerHistory(activeTab === "history");
  const [ledger, setLedger] = useState<FactoryStatusLedgerResponse | null>(null);
  // History 탭에 있을 때도 마지막으로 받은 건수를 탭에 남겨 둔다
  const [counts, setCounts] = useState<FactoryStatusLedgerTabCounts | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    if (!apiTab) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setLedger(null);
    // from은 탭과 무관하게 Picked up 건수에도 적용되므로 WIP 탭에서도 보낸다
    getFactoryStatusLedger(apiTab, pickedUpFrom)
      .then((res) => {
        if (cancelled) return;
        setLedger(res);
        setCounts(res.counts);
      })
      .catch((err) => {
        if (cancelled) return;
        if (isOfficeForbiddenError(err)) {
          setForbidden(true);
          return;
        }
        setError(err instanceof Error ? err.message : "Failed to load the ledger.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [apiTab, pickedUpFrom]);

  // 가상 스크롤이라 브라우저 Ctrl+F는 화면 밖 행을 못 찾는다 → 검색창으로 보낸다(History는 서버 페이지라 같은 이유)
  // 장부 탭·History 탭 검색창이 같은 ref를 쓴다(한 번에 하나만 그려짐)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const isWip = activeTab === "wip";
  const allRows = useMemo(() => ledger?.rows ?? [], [ledger]);
  const filteredRows = useMemo(
    () => filterLedgerRows(allRows, filters, isWip),
    [allRows, filters, isWip]
  );

  const updateFilters = (patch: Partial<LedgerFilters>) =>
    setFilters((prev) => ({ ...prev, ...patch }));

  const selectTab = (tabKey: LedgerTabKey) => {
    if (tabKey === activeTab) return;
    const next = new URLSearchParams(searchParams.toString());
    next.set("tab", tabKey);
    // 탭 전환은 기록에 쌓지 않는다 — 뒤로가기는 이전 페이지로
    router.replace(`${pathname}?${next.toString()}`);
  };

  const countLabel = (tabKey: LedgerTabKey): string | null => {
    if (tabKey === "history" || !counts) return null;
    const n = tabKey === "wip" ? counts.wip : counts.pickedUp;
    return n.toLocaleString("en-AU");
  };

  if (forbidden) {
    return <OfficeEquipmentForbiddenNotice />;
  }

  return (
    <div className="animate-fade-in">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Factory Status
        </h1>
        <div
          role="tablist"
          aria-label="Ledger tabs"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1"
        >
          {TAB_KEYS.map((tabKey) => {
            const active = tabKey === activeTab;
            const count = countLabel(tabKey);
            return (
              <button
                key={tabKey}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectTab(tabKey)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#0070ba] text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                {TAB_LABELS[tabKey]}
                {count !== null && (
                  <span className={`ml-1.5 ${active ? "text-white/80" : "text-slate-400"}`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {activeTab === "history" ? (
          <FactoryStatusLedgerHistoryToolbar history={history} searchInputRef={searchInputRef} />
        ) : (
          <FactoryStatusLedgerFilterBar
            isWip={isWip}
            filters={filters}
            onChange={updateFilters}
            onClear={() => setFilters(EMPTY_LEDGER_FILTERS)}
            panelCount={panelFilterCount(filters, isWip)}
            shownCount={filteredRows.length}
            totalCount={allRows.length}
            period={period}
            customFrom={customFrom}
            onPeriodChange={setPeriod}
            onCustomFromChange={setCustomFrom}
            searchInputRef={searchInputRef}
          />
        )}
        {/* 오른쪽 액션: [편집](F2)·내보내기/가져오기(F5)·docket(F6)은 이 줄에 붙는다 */}
        <div className="ml-auto">{viewSwitch}</div>
      </div>

      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <div>
            <p className="font-medium">Error</p>
            <p className="mt-1 text-sm">{error}</p>
          </div>
        </div>
      )}

      {activeTab === "history" ? (
        <FactoryStatusLedgerHistoryPanel history={history} />
      ) : loading ? (
        <p className="text-sm text-slate-500">Loading ledger…</p>
      ) : ledger ? (
        <FactoryStatusLedgerTable
          columns={ledger.columns}
          rows={filteredRows}
          // 필터가 바뀌면 맨 위로 — 결과가 줄었는데 스크롤이 아래에 남아 빈 화면이 되지 않게
          scrollResetKey={JSON.stringify(filters)}
          emptyMessage={allRows.length > 0 ? "No rows match the filters." : "No rows."}
        />
      ) : null}
    </div>
  );
}
