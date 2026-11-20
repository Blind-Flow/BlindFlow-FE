"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, PackageSearch, Search } from "lucide-react";

import { getFactoryStatusItems } from "@/lib/api/officeFactoryStatus";
import { isOfficeForbiddenError } from "@/lib/api/office";
import {
  canSortByPickedUp,
  effectiveSortKey,
  sortFactoryStatusItems,
  type FactoryStatusSortKey,
} from "@/lib/factoryStatus/sort";
import { FactoryStatusClientFilter } from "./FactoryStatusClientFilter";
import type {
  FactoryJobStatus,
  OfficeFactoryStatusItemResponse,
} from "@/types/factoryStatus";

// 라벨·배지·칩 순서는 Client 화면(ClientFactoryStatusList)과 같게 둔다 — Client가 보는 그대로 검증하기 위해.
// 공용으로 빼지 않고 복제한 건 Client 컴포넌트를 건드리는 #354 작업과의 충돌을 피하려는 것 (#356).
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

// Client 화면과 같은 칩 순서, HOLD_CANCELLED는 Client에게 노출하지 않으므로 제외
const VISIBLE_STATUS_ORDER: FactoryJobStatus[] = [
  "READY",
  "IN_PROGRESS",
  "PICKED_UP",
  "UNKNOWN",
];

type StatusFilter = "ALL" | FactoryJobStatus;

const PAGE_SIZE = 20;

/** "2026-08-03" → "3 Aug 2026". 타임존 영향 없게 로컬 날짜로 만든다. */
function formatIsoDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-AU", {
    dateStyle: "medium",
  });
}

/**
 * Client에게 실제로 노출되는 Factory Status 행 목록 (#356).
 * BE는 등록된 Client에 매칭된 행만 내려주고, HOLD_CANCELLED 숨김은 Client 화면과 같게 여기서 처리한다.
 * reloadKey가 바뀌면(업로드 성공) 다시 조회한다.
 */
export function OfficeFactoryStatusItemsTable({
  reloadKey,
}: {
  reloadKey: number;
}) {
  const [items, setItems] = useState<OfficeFactoryStatusItemResponse[]>([]);
  const [pickedUpFrom, setPickedUpFrom] = useState<string | null>(null);
  const [pickedUpTo, setPickedUpTo] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // null = All clients
  const [clientFilter, setClientFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  // 기본은 주문일순. All·Picked up 칩에서만 바꿀 수 있다 (Client 화면과 같은 규칙, lib/factoryStatus/sort)
  const [sortKey, setSortKey] = useState<FactoryStatusSortKey>("ORDERED");
  const [page, setPage] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    getFactoryStatusItems()
      .then((data) => {
        if (cancelled) return;
        const nextItems = data?.items ?? [];
        setItems(nextItems);
        setPickedUpFrom(data?.pickedUpFrom ?? null);
        setPickedUpTo(data?.pickedUpTo ?? null);
        // 새 업로드에서 선택했던 Client의 행이 사라졌으면 전체로 되돌린다
        setClientFilter((prev) =>
          prev === null || nextItems.some((item) => item.clientCode === prev)
            ? prev
            : null,
        );
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          isOfficeForbiddenError(err)
            ? "You do not have permission to view this list."
            : err instanceof Error
              ? err.message
              : "Failed to load the list.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const visibleItems = useMemo(
    () => items.filter((item) => item.status !== "HOLD_CANCELLED"),
    [items],
  );

  const clientOptions = useMemo(() => {
    const byCode = new Map<string, string>();
    for (const item of visibleItems) {
      byCode.set(item.clientCode, item.clientName);
    }
    return [...byCode.entries()]
      .map(([code, name]) => ({ code, name }))
      .sort((a, b) => a.code.localeCompare(b.code));
  }, [visibleItems]);

  // 칩 숫자는 선택한 Client 기준 — 한 Client를 고르면 그 Client 화면의 숫자와 그대로 대조된다
  const clientScopedItems = useMemo(
    () =>
      clientFilter === null
        ? visibleItems
        : visibleItems.filter((item) => item.clientCode === clientFilter),
    [visibleItems, clientFilter],
  );

  const statusCounts = useMemo(() => {
    const counts: Record<FactoryJobStatus, number> = {
      READY: 0,
      IN_PROGRESS: 0,
      HOLD_CANCELLED: 0,
      UNKNOWN: 0,
      PICKED_UP: 0,
    };
    for (const item of clientScopedItems) {
      counts[item.status] += 1;
    }
    return counts;
  }, [clientScopedItems]);

  const sortable = canSortByPickedUp(statusFilter);
  const activeSortKey = effectiveSortKey(statusFilter, sortKey);

  const filteredItems = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();
    const matched = clientScopedItems.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (
        keyword &&
        !item.orderNo.toLowerCase().includes(keyword) &&
        !(item.jobNo ?? "").toLowerCase().includes(keyword)
      ) {
        return false;
      }
      return true;
    });
    return sortFactoryStatusItems(matched, activeSortKey);
  }, [clientScopedItems, statusFilter, searchQuery, activeSortKey]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages - 1);
  const pageItems = filteredItems.slice(
    currentPage * PAGE_SIZE,
    currentPage * PAGE_SIZE + PAGE_SIZE,
  );

  function handleClientFilterChange(next: string | null) {
    setClientFilter(next);
    setPage(0);
  }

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

  function handleClearFilters() {
    setClientFilter(null);
    setSearchQuery("");
    setStatusFilter("ALL");
    setPage(0);
  }

  return (
    <section className="mt-6">
      <div className="mb-3">
        <h2 className="text-sm font-semibold text-slate-900">
          Visible to clients
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          What each client sees on their Job Status page right now. Excludes
          Hold / Cancelled rows and rows not matched to a registered client.
        </p>
      </div>

      {loading && items.length === 0 ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-10 text-center">
          <PackageSearch
            className="mx-auto h-10 w-10 text-slate-400"
            aria-hidden
          />
          <p className="mt-3 font-medium text-slate-700">
            No rows are visible to clients
          </p>
        </div>
      ) : (
        <>
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
            <FactoryStatusClientFilter
              options={clientOptions}
              value={clientFilter}
              onChange={handleClientFilterChange}
            />
            <div className="relative">
              <Search
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden
              />
              <input
                type="search"
                placeholder="Search order no or job #..."
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                aria-label="Search by order no or job number"
                className="w-full min-w-[200px] rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba] sm:w-64"
              />
            </div>
          </div>

          <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
            <StatusFilterPill
              active={statusFilter === "ALL"}
              onClick={() => handleStatusFilterChange("ALL")}
              label={`All (${clientScopedItems.length})`}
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

          {/* Client 화면과 같은 범위 문구 (시트 전체 기준, #351) */}
          {statusFilter === "PICKED_UP" && pickedUpFrom && pickedUpTo ? (
            <p className="-mt-1 mb-3 text-xs text-slate-500">
              Showing all picked-up jobs in our records:{" "}
              {formatIsoDate(pickedUpFrom)} – {formatIsoDate(pickedUpTo)}
            </p>
          ) : null}

          {filteredItems.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-10 text-center">
              <Search className="mx-auto h-10 w-10 text-slate-400" aria-hidden />
              <p className="mt-3 font-medium text-slate-700">No matches</p>
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-3 text-sm font-medium text-[#0070ba] hover:underline"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-300 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="bg-slate-50/80">
                    <tr className="border-b border-slate-300">
                      <th className="px-4 py-3 font-medium text-slate-700">Client</th>
                      <th className="px-4 py-3 font-medium text-slate-700">Order No</th>
                      <th className="px-4 py-3 font-medium text-slate-700">Job #</th>
                      <th className="px-4 py-3 font-medium text-slate-700">Bay</th>
                      <th className="px-4 py-3 font-medium text-slate-700">Details</th>
                      <th className="px-4 py-3 font-medium text-slate-700">Status</th>
                      <SortableHeader
                        label="Ordered"
                        sortKey="ORDERED"
                        sortable={sortable}
                        activeSortKey={activeSortKey}
                        onSort={handleSortChange}
                      />
                      <SortableHeader
                        label="Picked up"
                        sortKey="PICKED_UP"
                        sortable={sortable}
                        activeSortKey={activeSortKey}
                        onSort={handleSortChange}
                      />
                    </tr>
                  </thead>
                  <tbody>
                    {pageItems.map((item) => (
                      <tr
                        // Order No + Job# 중복 행(#328)이 있고 두 시트의 엑셀 행 번호도 겹쳐서(#351) id를 key로 쓴다
                        key={item.id}
                        className="border-b border-slate-100 last:border-b-0"
                      >
                        <td className="px-4 py-2.5 align-top">
                          <p className="font-medium text-slate-900">{item.clientCode}</p>
                          <p className="max-w-[10rem] truncate text-xs text-slate-500">
                            {item.clientName}
                          </p>
                        </td>
                        <td className="px-4 py-2.5 align-top font-medium text-slate-900">
                          {item.orderNo}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 align-top text-slate-600">
                          {item.jobNo ?? "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 align-top text-slate-600">
                          {item.bayNo?.trim() || "—"}
                        </td>
                        <td className="px-4 py-2.5 align-top text-xs text-slate-500">
                          <p className="line-clamp-2 max-w-[18rem]">{item.details}</p>
                        </td>
                        <td className="px-4 py-2.5 align-top">
                          <span
                            className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGE_CLASS[item.status]}`}
                          >
                            {STATUS_LABEL[item.status]}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 align-top text-xs text-slate-500">
                          {item.orderDate ? formatIsoDate(item.orderDate) : "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 align-top text-xs text-slate-500">
                          {item.pickedUpDate ? formatIsoDate(item.pickedUpDate) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm text-slate-600">
                <span>
                  {filteredItems.length} row{filteredItems.length === 1 ? "" : "s"}
                </span>
                {totalPages > 1 ? (
                  <nav className="flex items-center gap-2" aria-label="Pagination">
                    <button
                      type="button"
                      disabled={currentPage === 0}
                      onClick={() => setPage(currentPage - 1)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <span className="shrink-0">
                      {currentPage + 1} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={currentPage >= totalPages - 1}
                      onClick={() => setPage(currentPage + 1)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      Next
                    </button>
                  </nav>
                ) : null}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/**
 * Ordered / Picked up 헤더 — All·Picked up 칩에서는 클릭으로 정렬을 바꾸고, 적용 중인 쪽에 ▼ (Client 화면의 정렬 버튼과 같은 규칙).
 * 다른 칩에서는 정렬을 바꿀 수 없으므로 일반 헤더로 둔다.
 */
function SortableHeader({
  label,
  sortKey,
  sortable,
  activeSortKey,
  onSort,
}: {
  label: string;
  sortKey: FactoryStatusSortKey;
  sortable: boolean;
  activeSortKey: FactoryStatusSortKey;
  onSort: (next: FactoryStatusSortKey) => void;
}) {
  if (!sortable) {
    return <th className="px-4 py-3 font-medium text-slate-700">{label}</th>;
  }
  const active = activeSortKey === sortKey;
  return (
    <th
      className="px-4 py-3 font-medium text-slate-700"
      aria-sort={active ? "descending" : "none"}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`-mx-1 inline-flex items-center gap-1 rounded px-1 hover:bg-slate-200/60 ${
          active ? "text-slate-900" : "text-slate-700"
        }`}
        title={`Sort by ${label.toLowerCase()} (newest first)`}
      >
        {label}
        <ChevronDown
          className={`h-3.5 w-3.5 ${active ? "text-[#0070ba]" : "text-slate-300"}`}
          aria-hidden
        />
      </button>
    </th>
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
