"use client";

import { useEffect, useRef, useState } from "react";

import { getFactoryStatusLogs } from "@/lib/api/officeFactoryStatusLedger";
import { DEFAULT_LOG_PERIOD, logFromForPeriod } from "@/lib/factoryStatusLedger/logs";
import type { LogPeriod } from "@/lib/factoryStatusLedger/logs";
import type { FactoryStatusRowLog } from "@/types/factoryStatusLedger";

const PAGE_SIZE = 50;
// 검색어 입력 중에는 서버 조회를 미룬다
const SEARCH_DEBOUNCE_MS = 300;

function useDebounced<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}

/**
 * History 탭 상태·조회(#358 F1). 검색·필터 컨트롤은 탭 줄에, 표는 그 아래에 있어서 장부 화면이 들고 있는다.
 * 필터는 탭을 바꿔도 유지하고, History 탭에 들어올 때마다 다시 조회한다(그 사이 수정분 반영).
 */
export function useLedgerHistory(enabled: boolean) {
  const [period, setPeriod] = useState<LogPeriod>(DEFAULT_LOG_PERIOD);
  // "Since date…"를 처음 고를 때는 기본 기간(7일 전)부터
  const [customFrom, setCustomFrom] = useState<string>(
    () => logFromForPeriod(DEFAULT_LOG_PERIOD, "") ?? ""
  );
  const [orderNo, setOrderNo] = useState("");
  const [changedBy, setChangedBy] = useState("");
  const debouncedOrderNo = useDebounced(orderNo.trim(), SEARCH_DEBOUNCE_MS);
  const debouncedChangedBy = useDebounced(changedBy.trim(), SEARCH_DEBOUNCE_MS);

  const [items, setItems] = useState<FactoryStatusRowLog[]>([]);
  const [page, setPage] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 새로 조회할 때마다 올려서 표 스크롤·펼침을 초기화한다
  const [resetKey, setResetKey] = useState(0);
  // 필터를 빠르게 바꿀 때 늦게 온 이전 응답을 버리기 위한 요청 번호
  const requestSeqRef = useRef(0);

  const queryKey = JSON.stringify({
    from: logFromForPeriod(period, customFrom) ?? undefined,
    orderNo: debouncedOrderNo || undefined,
    changedBy: debouncedChangedBy || undefined,
    size: PAGE_SIZE,
  });

  useEffect(() => {
    if (!enabled) return;
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setError(null);
    getFactoryStatusLogs({ ...JSON.parse(queryKey), page: 0 })
      .then((res) => {
        if (seq !== requestSeqRef.current) return;
        setItems(res.content);
        setPage(res.page);
        setHasNext(res.hasNext);
        setResetKey((key) => key + 1);
      })
      .catch((err) => {
        if (seq !== requestSeqRef.current) return;
        setError(err instanceof Error ? err.message : "Failed to load history.");
        setItems([]);
        setHasNext(false);
      })
      .finally(() => {
        if (seq === requestSeqRef.current) setLoading(false);
      });
  }, [enabled, queryKey]);

  const loadMore = () => {
    const seq = requestSeqRef.current;
    setLoadingMore(true);
    getFactoryStatusLogs({ ...JSON.parse(queryKey), page: page + 1 })
      .then((res) => {
        if (seq !== requestSeqRef.current) return;
        setItems((prev) => [...prev, ...res.content]);
        setPage(res.page);
        setHasNext(res.hasNext);
      })
      .catch((err) => {
        if (seq !== requestSeqRef.current) return;
        setError(err instanceof Error ? err.message : "Failed to load more history.");
      })
      .finally(() => setLoadingMore(false));
  };

  const filtering = orderNo.trim() !== "" || changedBy.trim() !== "" || period !== DEFAULT_LOG_PERIOD;

  const clear = () => {
    setOrderNo("");
    setChangedBy("");
    setPeriod(DEFAULT_LOG_PERIOD);
  };

  return {
    period,
    setPeriod,
    customFrom,
    setCustomFrom,
    orderNo,
    setOrderNo,
    changedBy,
    setChangedBy,
    items,
    hasNext,
    loading,
    loadingMore,
    error,
    resetKey,
    loadMore,
    filtering,
    clear,
  };
}

export type LedgerHistoryState = ReturnType<typeof useLedgerHistory>;
