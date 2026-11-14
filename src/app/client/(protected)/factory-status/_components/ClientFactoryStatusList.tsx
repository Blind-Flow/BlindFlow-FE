"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { MessageCircle, PackageSearch, Search } from "lucide-react";

import { FactoryStatusSortToggle } from "@/components/factoryStatus/FactoryStatusSortToggle";
import { CONVERSATION_ENABLED } from "@/constants/conversation";
import { getMyFactoryStatus } from "@/lib/api/clientFactoryStatus";
import { isClientPortalForbiddenError } from "@/lib/api/clientFetcher";
import {
  canSortByPickedUp,
  effectiveSortKey,
  sortFactoryStatusItems,
  type FactoryStatusSortKey,
} from "@/lib/factoryStatus/sort";
import type {
  FactoryJobStatus,
  FactoryStatusItemResponse,
} from "@/types/factoryStatus";

const STATUS_LABEL: Record<FactoryJobStatus, string> = {
  READY: "Ready for pickup",
  IN_PROGRESS: "In progress",
  HOLD_CANCELLED: "Hold / Cancelled",
  UNKNOWN: "Checking",
  PICKED_UP: "Picked up",
};

const STATUS_BADGE_CLASS: Record<FactoryJobStatus, string> = {
  READY: "bg-emerald-100 text-emerald-800",
  IN_PROGRESS: "bg-slate-100 text-slate-700",
  HOLD_CANCELLED: "bg-red-100 text-red-800",
  UNKNOWN: "bg-amber-100 text-amber-800",
  PICKED_UP: "bg-sky-100 text-sky-800",
};

// 필터 칩 순서: All → Ready for pickup → In progress → Picked up → Checking (#351)
const STATUS_ORDER: FactoryJobStatus[] = [
  "READY",
  "IN_PROGRESS",
  "PICKED_UP",
  "HOLD_CANCELLED",
  "UNKNOWN",
];

/**
 * HOLD_CANCELLED는 지금 단계에서는 client에게 노출하지 않기로 결정 — 목록/필터/카운트 전부에서 제외.
 * BE는 그대로 정확한 데이터를 내려주고, 숨기는 건 순수 표시 문제라 FE에서만 필터링한다.
 */
const VISIBLE_STATUS_ORDER = STATUS_ORDER.filter(
  (status) => status !== "HOLD_CANCELLED",
);

type StatusFilter = "ALL" | FactoryJobStatus;

const PAGE_SIZE = 12;

/** "2026-08-03" → "3 Aug 2026". 타임존 영향 없게 로컬 날짜로 만든다. */
function formatIsoDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-AU", {
    dateStyle: "medium",
  });
}

export function ClientFactoryStatusList() {
  const [items, setItems] = useState<FactoryStatusItemResponse[]>([]);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [pickedUpFrom, setPickedUpFrom] = useState<string | null>(null);
  const [pickedUpTo, setPickedUpTo] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  // 기본은 주문일순. All·Picked up 칩에서만 바꿀 수 있다 (Office 화면과 같은 규칙, lib/factoryStatus/sort)
  const [sortKey, setSortKey] = useState<FactoryStatusSortKey>("ORDERED");
  const [page, setPage] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setForbidden(false);

    getMyFactoryStatus()
      .then((data) => {
        if (cancelled) return;
        setItems(data?.items ?? []);
        setSyncedAt(data?.syncedAt ?? null);
        setPickedUpFrom(data?.pickedUpFrom ?? null);
        setPickedUpTo(data?.pickedUpTo ?? null);
      })
      .catch((err) => {
        if (cancelled) return;
        if (isClientPortalForbiddenError(err)) {
          setForbidden(true);
          return;
        }
        setError(
          err instanceof Error ? err.message : "Failed to load job status.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const visibleItems = useMemo(
    () => items.filter((item) => item.status !== "HOLD_CANCELLED"),
    [items],
  );

  const statusCounts = useMemo(() => {
    const counts: Record<FactoryJobStatus, number> = {
      READY: 0,
      IN_PROGRESS: 0,
      HOLD_CANCELLED: 0,
      UNKNOWN: 0,
      PICKED_UP: 0,
    };
    for (const item of visibleItems) {
      counts[item.status] += 1;
    }
    return counts;
  }, [visibleItems]);

  const sortable = canSortByPickedUp(statusFilter);
  const activeSortKey = effectiveSortKey(statusFilter, sortKey);

  const filteredItems = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();
    const matched = visibleItems.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (keyword && !item.orderNo.toLowerCase().includes(keyword)) return false;
      return true;
    });
    return sortFactoryStatusItems(matched, activeSortKey);
  }, [visibleItems, statusFilter, searchQuery, activeSortKey]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages - 1);
  const pageItems = filteredItems.slice(
    currentPage * PAGE_SIZE,
    currentPage * PAGE_SIZE + PAGE_SIZE,
  );

  function handleSearchChange(value: string) {
    setSearchQuery(value);
    setPage(0);
  }

  function handleStatusFilterChange(next: StatusFilter) {
    setStatusFilter(next);
    setPage(0);
  }

  function handleSortChange(next: FactoryStatusSortKey) {
    setSortKey(next);
    setPage(0);
  }

  if (loading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <p className="text-sm text-slate-500">Loading…</p>
      </div>
    );
  }

  if (forbidden) {
    return (
      <div className="mx-auto w-full max-w-lg flex-1 px-4 py-4">
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          You do not have permission to view this page.
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto w-full max-w-lg flex-1 px-4 py-4">
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-lg flex-1 px-4 py-4">
      <div className="mb-4">
        <h1 className="text-lg font-semibold text-slate-900">Job Status</h1>
        <p className="mt-1 text-sm text-slate-500">
          A temporary view of your factory work status while we finish
          rolling out the full system.
        </p>
        <p className="mt-1 text-xs text-slate-400">
          {syncedAt
            ? `Last synced at ${new Date(syncedAt).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short", hour12: false })}`
            : "Not synced yet"}
        </p>
      </div>

      {visibleItems.length > 0 && (
        <>
          <div className="relative mb-3">
            <Search
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <input
              type="search"
              placeholder="Search by order no..."
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
              aria-label="Search by order no"
            />
          </div>

          <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1">
            <StatusFilterPill
              active={statusFilter === "ALL"}
              onClick={() => handleStatusFilterChange("ALL")}
              label={`All (${visibleItems.length})`}
            />
            {VISIBLE_STATUS_ORDER.map((status) => (
              <StatusFilterPill
                key={status}
                active={statusFilter === status}
                onClick={() => handleStatusFilterChange(status)}
                label={`${STATUS_LABEL[status]} (${statusCounts[status]})`}
              />
            ))}
          </div>

          {sortable ? (
            <div className="-mt-3 mb-3 flex justify-end">
              <FactoryStatusSortToggle value={sortKey} onChange={handleSortChange} />
            </div>
          ) : null}

          {/* 보관 기간은 엑셀 운영에 맡기므로 실제로 남아 있는 범위를 알려준다 (시트 전체 기준, #351) */}
          {statusFilter === "PICKED_UP" && pickedUpFrom && pickedUpTo ? (
            <p className="-mt-2 mb-3 text-xs text-slate-500">
              Showing all picked-up jobs in our records:{" "}
              {formatIsoDate(pickedUpFrom)} – {formatIsoDate(pickedUpTo)}
            </p>
          ) : null}
        </>
      )}

      {visibleItems.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-10 text-center">
          <PackageSearch
            className="mx-auto h-10 w-10 text-slate-400"
            aria-hidden
          />
          <p className="mt-3 font-medium text-slate-700">No jobs to show</p>
          <p className="mt-1 text-sm text-slate-500">
            There&apos;s nothing to display under your account right now.
          </p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-10 text-center">
          <Search className="mx-auto h-10 w-10 text-slate-400" aria-hidden />
          <p className="mt-3 font-medium text-slate-700">No matches</p>
          <p className="mt-1 text-sm text-slate-500">
            Try a different order no or filter.
          </p>
        </div>
      ) : (
        <>
          <ul className="space-y-2">
            {pageItems.map((item) => (
              <li
                // Order No + Job# 중복 행(#328)이 있고 두 시트의 엑셀 행 번호도 겹쳐서(#351) id를 key로 쓴다
                key={item.id}
                className="rounded-xl bg-white px-3 py-2.5 shadow-sm ring-1 ring-slate-100"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="min-w-0 truncate text-sm font-semibold text-slate-900">
                    <span>{item.orderNo}</span>
                    {item.jobNo ? (
                      <>
                        <span className="font-normal text-slate-400"> · </span>
                        <span className="font-medium text-slate-600">
                          {item.jobNo}
                        </span>
                      </>
                    ) : null}
                  </p>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGE_CLASS[item.status]}`}
                  >
                    {STATUS_LABEL[item.status]}
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-2 text-xs text-slate-500">
                  {item.details}
                </p>
                {item.orderDate || item.pickedUpDate || CONVERSATION_ENABLED ? (
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <p className="min-w-0 text-xs text-slate-400">
                      {item.orderDate ? `Ordered ${item.orderDate}` : null}
                      {item.orderDate && item.pickedUpDate ? " · " : null}
                      {item.pickedUpDate ? `Picked up ${item.pickedUpDate}` : null}
                    </p>
                    {CONVERSATION_ENABLED ? (
                      // 대화창을 열면서 입력창에 이 행의 JOB#를 미리 채움 (#354)
                      <Link
                        href={`/client/messages?job=${encodeURIComponent(item.orderNo)}`}
                        className="-my-1 inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#0070ba] hover:bg-[#0070ba]/10"
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden />
                        Ask
                      </Link>
                    ) : null}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>

          {totalPages > 1 ? (
            <nav
              className="mt-6 flex items-center justify-between gap-3 border-t border-slate-200 pt-4"
              aria-label="Pagination"
            >
              <button
                type="button"
                disabled={currentPage === 0}
                onClick={() => setPage(currentPage - 1)}
                className="min-h-[48px] min-w-[48px] flex-1 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-800 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="shrink-0 text-sm text-slate-600">
                {currentPage + 1} / {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages - 1}
                onClick={() => setPage(currentPage + 1)}
                className="min-h-[48px] min-w-[48px] flex-1 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-800 disabled:opacity-40"
              >
                Next
              </button>
            </nav>
          ) : null}
        </>
      )}
    </div>
  );
}

function StatusFilterPill({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
        active
          ? "bg-[#0070ba] text-white"
          : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
      }`}
    >
      {label}
    </button>
  );
}
