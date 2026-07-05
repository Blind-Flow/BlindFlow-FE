"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronUp,
  ChevronsUpDown,
  Loader2,
  PenLine,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";
import { getOfficeJobPickups } from "@/lib/api/officeJobPickups";
import { getOfficePickupQueue } from "@/lib/api/officePickupQueue";
import { isOfficeForbiddenError } from "@/lib/api/office";
import { getCategoryList } from "@/lib/api/categories";
import { searchClients } from "@/lib/api/clients";
import { formatOfficePickupSignatureError } from "@/lib/office/officePickupSignatureErrorMessage";
import { OfficeEquipmentForbiddenNotice } from "@/app/office/_components/OfficeEquipmentForbiddenNotice";
import { useOfficeCategoryModal } from "@/app/office/_components/OfficeCategoryModalContext";
import type { ClientResponse } from "@/types/client";
import type { CategoryResponse } from "@/types/category";
import type { OfficeJobListSortBy } from "@/types/job";
import type {
  GetOfficePickupQueueParams,
  OfficeJobPickupRoundItem,
  OfficePickupQueueItem,
  PickupQueueItemType,
} from "@/types/officePickupSignature";
import {
  isPickupRoundEligibleForHandoff,
  resolvePickupHandoffStep,
} from "@/lib/office/officePickupHandoffStep";
import {
  JOB_LIST_PRIORITY_FILTER_OPTIONS,
  formatJobListPriority,
  getJobListPriorityCellClass,
  getJobListPriorityRowClass,
} from "@/constants/job";
import {
  OfficePickupBatchHandoffModal,
  type OfficePickupBatchHandoffItem,
} from "./OfficePickupBatchHandoffModal";
import {
  BATCH_HANDOFF_CLIENT_MISMATCH_MESSAGE,
  PICKUP_BATCH_MAX_ITEMS,
} from "@/constants/pickupBatch";
import {
  isAdHocPickupKind,
  pickupDateFilterToQueueParams,
} from "@/lib/office/formatPickupQueueDisplay";
import { OfficePickupEarlyPickupBadge } from "./OfficePickupEarlyPickupBadge";
import { OfficePickupHandoffModal } from "./OfficePickupHandoffModal";
import { OfficePickupQueueScheduledCell } from "./OfficePickupQueueScheduledCell";
import { OfficePickupQueueStatusCell } from "./OfficePickupQueueStatusCell";

type SortDir = "asc" | "desc";

const PRIORITY_OPTIONS = JOB_LIST_PRIORITY_FILTER_OPTIONS;

function activeCategoriesSorted(list: CategoryResponse[]) {
  return list
    .filter((c) => c.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

function isPickupSignatureRow(row: OfficePickupQueueItem): boolean {
  return String(row.queueItemType).trim().toUpperCase() === "PICKUP_SIGNATURE";
}

function queueRowKey(row: OfficePickupQueueItem): string | null {
  if (row.pickupId == null || row.pickupVersion == null) return null;
  return `${row.jobId}-${row.pickupId}`;
}

/** BE same-client 규칙 — clientId가 모두 있으면 id, 아니면 clientName */
function selectedRowsShareSameClient(rows: OfficePickupQueueItem[]): boolean {
  if (rows.length <= 1) return true;
  const allHaveClientId = rows.every(
    (r) => r.clientId != null && Number.isFinite(r.clientId)
  );
  if (allHaveClientId) {
    const firstId = rows[0]!.clientId;
    return rows.every((r) => r.clientId === firstId);
  }
  const firstName = (rows[0]!.clientName ?? "").trim().toLowerCase();
  return rows.every(
    (r) => (r.clientName ?? "").trim().toLowerCase() === firstName
  );
}

async function validateBatchPickupSelections(
  selectedRows: OfficePickupQueueItem[]
): Promise<
  | { ok: true; step: number; items: OfficePickupBatchHandoffItem[] }
  | { ok: false; error: string }
> {
  if (selectedRows.length === 0) {
    return { ok: false, error: "Select at least one pickup." };
  }
  if (selectedRows.length > PICKUP_BATCH_MAX_ITEMS) {
    return {
      ok: false,
      error: `Select at most ${PICKUP_BATCH_MAX_ITEMS} pickups at once.`,
    };
  }
  if (!selectedRowsShareSameClient(selectedRows)) {
    return { ok: false, error: BATCH_HANDOFF_CLIENT_MISMATCH_MESSAGE };
  }
  for (const r of selectedRows) {
    if (r.pickupId == null || r.pickupVersion == null) {
      return {
        ok: false,
        error: "Some selected rows are missing pickup id or version.",
      };
    }
  }

  const jobIds = [...new Set(selectedRows.map((r) => r.jobId))];
  const roundsByJob = new Map<number, OfficeJobPickupRoundItem[]>();
  await Promise.all(
    jobIds.map(async (jid) => {
      const list = await getOfficeJobPickups(jid);
      roundsByJob.set(jid, Array.isArray(list) ? list : []);
    })
  );

  const stepsFound = new Set<number>();
  for (const row of selectedRows) {
    const rounds = roundsByJob.get(row.jobId) ?? [];
    const round = rounds.find((x) => x.pickupId === row.pickupId);
    if (!round) {
      return {
        ok: false,
        error: `Pickup ${row.pickupId} was not found on job ${row.jobNo?.trim() || row.jobId}. Refresh the queue.`,
      };
    }
    if (!isPickupRoundEligibleForHandoff(round)) {
      return {
        ok: false,
        error: `${row.jobNo?.trim() || `Job ${row.jobId}`}: This pickup is not awaiting a signature.`,
      };
    }
    const st = resolvePickupHandoffStep(round);
    if (st == null) {
      return {
        ok: false,
        error: `${row.jobNo?.trim() || `Job ${row.jobId}`}: Signature step could not be determined.`,
      };
    }
    stepsFound.add(st);
  }

  if (stepsFound.size !== 1) {
    return {
      ok: false,
      error:
        "All selected pickups must use the same signature step (e.g. all step 1). Adjust your selection.",
    };
  }

  const step = [...stepsFound][0];
  const items: OfficePickupBatchHandoffItem[] = selectedRows.map((row) => ({
    jobId: row.jobId,
    pickupId: row.pickupId!,
    expectedVersion: row.pickupVersion!,
    jobNo: row.jobNo,
  }));

  return { ok: true, step, items };
}

export interface OfficePickupSignatureQueueListProps {
  /**
   * Jobs 페이지 Handoff 탭 등에 넣을 때 true.
   * 403 시 전체 치환 대신 인라인 안내.
   */
  embedded?: boolean;
  /** 인계 확정 등 후 목록·탭 카운트 동기화용 */
  onQueueMutation?: () => void;
  /**
   * Jobs 큐와 동일한 선택 바에 넣을 툴바(전체 선택·선택 수·Batch handoff)를
   * 부모가 래핑할 때 전달. `inner`는 체크박스·선택 수·버튼 묶음.
   */
  renderSelectionToolbar?: (inner: ReactNode) => ReactNode;
}

export function OfficePickupSignatureQueueList({
  embedded = false,
  onQueueMutation,
  renderSelectionToolbar,
}: OfficePickupSignatureQueueListProps = {}) {
  const { openManageCategories } = useOfficeCategoryModal();
  const [rows, setRows] = useState<OfficePickupQueueItem[]>([]);
  const [handoffRow, setHandoffRow] = useState<OfficePickupQueueItem | null>(
    null
  );
  const [selection, setSelection] = useState(() => new Set<string>());
  const selectAllCheckboxRef = useRef<HTMLInputElement>(null);
  const [batchPrepareLoading, setBatchPrepareLoading] = useState(false);
  const [batchPrepareError, setBatchPrepareError] = useState<string | null>(
    null
  );
  const [batchModal, setBatchModal] = useState<{
    open: boolean;
    step: number;
    items: OfficePickupBatchHandoffItem[];
  }>({ open: false, step: 1, items: [] });

  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const [priorityFilter, setPriorityFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [categoryOptions, setCategoryOptions] = useState<CategoryResponse[]>(
    []
  );
  const [listClientFilter, setListClientFilter] = useState<{
    clientId: number;
    code: string;
    name: string;
  } | null>(null);
  const [clientSearchOpen, setClientSearchOpen] = useState(false);
  const [clientSearchQuery, setClientSearchQuery] = useState("");
  const [clientSearchResults, setClientSearchResults] = useState<
    ClientResponse[]
  >([]);
  const [clientSearchLoading, setClientSearchLoading] = useState(false);
  const clientFilterRef = useRef<HTMLDivElement>(null);
  const clientSearchInputRef = useRef<HTMLInputElement>(null);

  const [keyword, setKeyword] = useState("");
  const [appliedKeyword, setAppliedKeyword] = useState("");

  const [pickupDate, setPickupDate] = useState("");
  const [appliedPickupDate, setAppliedPickupDate] = useState("");

  /** null이면 서버 queueSortAt 정렬 */
  const [jobSort, setJobSort] = useState<{
    sortBy: OfficeJobListSortBy;
    sortDir: SortDir;
  } | null>(null);

  const effectiveJobSort = useMemo(() => {
    if (!jobSort) return null;
    if (jobSort.sortBy === "createdAt") {
      return null;
    }
    return jobSort;
  }, [jobSort]);

  useEffect(() => {
    if (jobSort?.sortBy === "createdAt") {
      setJobSort(null);
    }
  }, [jobSort?.sortBy]);

  const queueParams = useMemo((): GetOfficePickupQueueParams => {
    const base = {
      include: ["PICKUP_SIGNATURE"] as PickupQueueItemType[],
      priority: priorityFilter || undefined,
      category: categoryFilter !== "" ? categoryFilter : undefined,
      keyword: appliedKeyword.trim() || undefined,
      clientId: listClientFilter?.clientId,
      ...pickupDateFilterToQueueParams(appliedPickupDate),
      ...(effectiveJobSort
        ? {
            sortBy: effectiveJobSort.sortBy,
            sortDir: effectiveJobSort.sortDir === "asc" ? "ASC" : "DESC",
          }
        : {}),
    };
    return base;
  }, [
    priorityFilter,
    categoryFilter,
    appliedKeyword,
    listClientFilter?.clientId,
    appliedPickupDate,
    effectiveJobSort,
  ]);

  const load = useCallback(
    async (mode: "initial" | "refresh") => {
      if (mode === "initial") {
        setInitialLoading(true);
      }
      setError(null);
      setForbidden(false);
      try {
        const data = await getOfficePickupQueue(queueParams);
        const list = Array.isArray(data) ? data : [];
        setRows(list.filter(isPickupSignatureRow));
      } catch (err) {
        if (isOfficeForbiddenError(err)) {
          setForbidden(true);
          setRows([]);
          return;
        }
        setError(formatOfficePickupSignatureError(err));
        setRows([]);
      } finally {
        if (mode === "initial") setInitialLoading(false);
      }
    },
    [queueParams]
  );

  const pickupQueueLoadPassRef = useRef(false);
  useEffect(() => {
    if (!pickupQueueLoadPassRef.current) {
      pickupQueueLoadPassRef.current = true;
      void load("initial");
      return;
    }
    void load("refresh");
  }, [load]);

  useEffect(() => {
    getCategoryList({ active: true })
      .then((list) => setCategoryOptions(activeCategoriesSorted(list)))
      .catch(() => setCategoryOptions([]));
  }, []);

  useEffect(() => {
    if (!clientSearchOpen) return;
    const t = setTimeout(() => {
      const q = clientSearchQuery.trim();
      setClientSearchLoading(true);
      searchClients({ q: q || undefined, size: 25 })
        .then((pageRes) => setClientSearchResults(pageRes.content ?? []))
        .catch(() => setClientSearchResults([]))
        .finally(() => setClientSearchLoading(false));
    }, 320);
    return () => clearTimeout(t);
  }, [clientSearchQuery, clientSearchOpen]);

  useEffect(() => {
    const handle = (e: MouseEvent) => {
      if (
        clientFilterRef.current &&
        !clientFilterRef.current.contains(e.target as Node)
      ) {
        setClientSearchOpen(false);
        setClientSearchQuery("");
      }
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  useEffect(() => {
    if (!clientSearchOpen) return;
    const id = requestAnimationFrame(() =>
      clientSearchInputRef.current?.focus()
    );
    return () => cancelAnimationFrame(id);
  }, [clientSearchOpen]);

  const applyFilters = () => {
    setAppliedKeyword(keyword);
    setAppliedPickupDate(pickupDate.trim());
  };

  const clearPickupDateFilter = () => {
    setPickupDate("");
    setAppliedPickupDate("");
  };

  const hasActivePickupDateFilter = appliedPickupDate !== "";

  const handleSort = (field: OfficeJobListSortBy) => {
    setJobSort((prev) => {
      if (prev?.sortBy === field) {
        return {
          sortBy: field,
          sortDir: prev.sortDir === "asc" ? "desc" : "asc",
        };
      }
      return {
        sortBy: field,
        sortDir: field === "priority" ? "asc" : "desc",
      };
    });
  };

  const SortableTh = ({
    field,
    label,
  }: {
    field: OfficeJobListSortBy;
    label: string;
  }) => (
    <th className="px-3 py-2.5 font-medium text-slate-700">
      <button
        type="button"
        onClick={() => handleSort(field)}
        className="inline-flex items-center gap-1 hover:text-slate-900"
        aria-label={`Sort by ${label} ${jobSort?.sortBy === field ? (jobSort.sortDir === "asc" ? "ascending" : "descending") : ""}`}
      >
        {label}
        {jobSort?.sortBy === field ? (
          jobSort.sortDir === "asc" ? (
            <ChevronUp className="h-4 w-4 shrink-0" aria-hidden />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" aria-hidden />
          )
        ) : (
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        )}
      </button>
    </th>
  );

  const selectableRows = useMemo(
    () => rows.filter((r) => queueRowKey(r) != null),
    [rows]
  );

  useEffect(() => {
    const validKeys = new Set(
      selectableRows
        .map((r) => queueRowKey(r))
        .filter((k): k is string => k != null)
    );
    setSelection((prev) => {
      const next = new Set<string>();
      prev.forEach((k) => {
        if (validKeys.has(k)) next.add(k);
      });
      if (next.size === prev.size) {
        for (const k of prev) {
          if (!next.has(k)) return next;
        }
        return prev;
      }
      return next;
    });
  }, [selectableRows]);

  useEffect(() => {
    const el = selectAllCheckboxRef.current;
    if (!el) return;
    const n = selectableRows.length;
    const selCount = selectableRows.filter((r) =>
      selection.has(queueRowKey(r)!)
    ).length;
    el.indeterminate = selCount > 0 && selCount < n;
  }, [selectableRows, selection]);

  const selectedCount = useMemo(
    () =>
      selectableRows.filter((r) => selection.has(queueRowKey(r)!)).length,
    [selectableRows, selection]
  );

  const atSelectionLimit = selectedCount >= PICKUP_BATCH_MAX_ITEMS;

  const toggleRowSelection = (row: OfficePickupQueueItem) => {
    const k = queueRowKey(row);
    if (k == null) return;

    if (selection.has(k)) {
      setBatchPrepareError(null);
      setSelection((prev) => {
        const next = new Set(prev);
        next.delete(k);
        return next;
      });
      return;
    }

    if (selection.size >= PICKUP_BATCH_MAX_ITEMS) {
      setBatchPrepareError(
        `You can select up to ${PICKUP_BATCH_MAX_ITEMS} pickups at once.`
      );
      return;
    }

    setBatchPrepareError(null);
    setSelection((prev) => new Set(prev).add(k));
  };

  const toggleSelectAllVisible = () => {
    const keys = selectableRows
      .map((r) => queueRowKey(r))
      .filter((k): k is string => k != null);
    if (keys.length === 0) return;

    const allOn = keys.every((k) => selection.has(k));
    if (allOn) {
      setBatchPrepareError(null);
      setSelection(new Set());
      return;
    }

    const capped = keys.slice(0, PICKUP_BATCH_MAX_ITEMS);
    if (keys.length > PICKUP_BATCH_MAX_ITEMS) {
      setBatchPrepareError(
        `Only the first ${PICKUP_BATCH_MAX_ITEMS} pickups on this page were selected (maximum ${PICKUP_BATCH_MAX_ITEMS}).`
      );
    } else {
      setBatchPrepareError(null);
    }
    setSelection(new Set(capped));
  };

  const handleOpenBatchModal = async () => {
    setBatchPrepareError(null);
    const chosen = selectableRows.filter((r) =>
      selection.has(queueRowKey(r)!)
    );
    if (chosen.length === 0) return;
    setBatchPrepareLoading(true);
    try {
      const v = await validateBatchPickupSelections(chosen);
      if (v.ok === false) {
        setBatchPrepareError(v.error);
        return;
      }
      setBatchModal({ open: true, step: v.step, items: v.items });
    } catch (e) {
      setBatchPrepareError(formatOfficePickupSignatureError(e));
    } finally {
      setBatchPrepareLoading(false);
    }
  };

  const empty = useMemo(
    () => !initialLoading && !forbidden && !error && rows.length === 0,
    [initialLoading, forbidden, error, rows.length]
  );

  if (initialLoading) {
    return (
      <div className="flex min-h-[280px] flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" aria-hidden />
        <p className="text-sm text-slate-500">Loading pickup queue…</p>
      </div>
    );
  }

  if (forbidden) {
    if (embedded) {
      return (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-6 text-amber-950">
          <h2 className="text-lg font-semibold">Access restricted</h2>
          <p className="mt-2 text-sm text-amber-900/90">
            You do not have permission to view this queue. If you need access,
            contact an office master administrator.
          </p>
        </div>
      );
    }
    return <OfficeEquipmentForbiddenNotice />;
  }

  if (error) {
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
          <p className="font-medium">Could not load queue</p>
          <p className="mt-1 text-sm">{error}</p>
        </div>
        <button
          type="button"
          className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
          onClick={() => void load("refresh")}
        >
          <RefreshCw className="h-4 w-4" aria-hidden />
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
        <div className="min-w-[140px]">
          <label
            htmlFor="pickup-queue-filter-priority"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Priority
          </label>
          <select
            id="pickup-queue-filter-priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
          >
            <option value="">All</option>
            {PRIORITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div
          ref={clientFilterRef}
          className="relative min-w-[220px] max-w-[min(100%,280px)]"
        >
          <span className="mb-1 block text-xs font-medium text-slate-600">
            Client
          </span>
          <div className="flex items-stretch gap-2">
            <button
              type="button"
              id="pickup-queue-filter-client"
              aria-expanded={clientSearchOpen}
              aria-haspopup="listbox"
              onClick={() => setClientSearchOpen((o) => !o)}
              className="flex min-h-[38px] flex-1 items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
            >
              <span
                className={
                  listClientFilter ? "truncate font-medium" : "text-slate-400"
                }
              >
                {listClientFilter
                  ? `${listClientFilter.code} — ${listClientFilter.name}`
                  : "All clients"}
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${clientSearchOpen ? "rotate-180" : ""}`}
                aria-hidden
              />
            </button>
            {listClientFilter ? (
              <button
                type="button"
                onClick={() => {
                  setListClientFilter(null);
                  setClientSearchQuery("");
                  setClientSearchOpen(false);
                }}
                className="inline-flex shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white px-2 text-slate-500 hover:bg-slate-50 hover:text-slate-700"
                aria-label="Clear client filter"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>
          {clientSearchOpen && (
            <div className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-lg border border-slate-300 bg-white shadow-lg">
              <div className="border-b border-slate-100 p-1.5">
                <input
                  ref={clientSearchInputRef}
                  type="search"
                  value={clientSearchQuery}
                  onChange={(e) => setClientSearchQuery(e.target.value)}
                  placeholder="Search by code or name…"
                  autoComplete="off"
                  aria-controls="pickup-queue-client-results"
                  className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                />
              </div>
              <ul
                id="pickup-queue-client-results"
                role="listbox"
                aria-label="Clients"
                className="max-h-48 overflow-y-auto py-1"
              >
                {clientSearchLoading ? (
                  <li className="flex items-center justify-center gap-2 px-3 py-4 text-sm text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    Searching…
                  </li>
                ) : clientSearchResults.length === 0 ? (
                  <li className="px-3 py-3 text-sm text-slate-500">
                    No clients match. Try another search.
                  </li>
                ) : (
                  clientSearchResults.map((c) => (
                    <li key={c.clientId} role="presentation">
                      <button
                        type="button"
                        role="option"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setListClientFilter({
                            clientId: c.clientId,
                            code: c.code,
                            name: c.name,
                          });
                          setClientSearchQuery("");
                          setClientSearchOpen(false);
                        }}
                        className="flex w-full px-3 py-2 text-left text-sm hover:bg-slate-100 focus:bg-slate-100 focus:outline-none"
                      >
                        <span className="font-medium text-slate-900">
                          {c.code}
                        </span>
                        <span className="ml-2 truncate text-slate-600">
                          {c.name}
                        </span>
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </div>
          )}
        </div>
        <div className="min-w-[160px]">
          <label
            htmlFor="pickup-queue-filter-category"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Category
          </label>
          <select
            id="pickup-queue-filter-category"
            value={categoryFilter}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "__manage__") {
                openManageCategories((list) => {
                  const active = activeCategoriesSorted(list);
                  setCategoryOptions(active);
                  setCategoryFilter((prev) => {
                    if (prev && !active.some((c) => c.code === prev)) {
                      return "";
                    }
                    return prev;
                  });
                });
                return;
              }
              setCategoryFilter(v);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
          >
            <option value="">All categories</option>
            {categoryOptions.map((c) => (
              <option key={c.categoryId} value={c.code}>
                {c.name}
              </option>
            ))}
            <option value="__manage__">Manage categories…</option>
          </select>
        </div>
        <div className="min-w-[160px]">
          <label
            htmlFor="pickup-queue-filter-date"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Pickup date
          </label>
          <input
            id="pickup-queue-filter-date"
            type="date"
            value={pickupDate}
            onChange={(e) => setPickupDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
          />
        </div>
        <div className="min-w-[220px] flex-1 basis-[200px]">
          <span className="mb-1 block text-xs font-medium text-slate-600">
            Keyword
          </span>
          <div className="relative">
            <Search
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <input
              id="pickup-queue-filter-keyword"
              type="search"
              placeholder="Job no. or remarks…"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && applyFilters()}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
              aria-label="Search by job number or remarks"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={applyFilters}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#0070ba] focus:ring-offset-2"
        >
          Apply
        </button>
        {hasActivePickupDateFilter ? (
          <button
            type="button"
            onClick={clearPickupDateFilter}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            Clear pickup date
          </button>
        ) : null}
      </div>

      {batchPrepareError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {batchPrepareError}
        </div>
      ) : null}

      {renderSelectionToolbar ? (
        <>
          {renderSelectionToolbar(
            <>
              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  ref={selectAllCheckboxRef}
                  type="checkbox"
                  checked={
                    selectableRows.length > 0 &&
                    selectedCount === selectableRows.length
                  }
                  onChange={toggleSelectAllVisible}
                  disabled={selectableRows.length === 0}
                  className="h-4 w-4 rounded border-slate-300 text-[#0070ba] focus:ring-[#0070ba]"
                  aria-label="Select all pickups on this list"
                />
                Select all on page
              </label>
              <span className="text-sm text-slate-500">
                {selectedCount} selected (max {PICKUP_BATCH_MAX_ITEMS})
              </span>
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-md bg-[#0070ba] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:pointer-events-none disabled:opacity-60"
                onClick={() => void handleOpenBatchModal()}
                disabled={selectedCount === 0 || batchPrepareLoading}
                title={
                  selectedCount === 0
                    ? "Select one or more pickups in the table"
                    : "Sign for all selected pickups at once"
                }
              >
                {batchPrepareLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <Users className="h-4 w-4" aria-hidden />
                )}
                Batch handoff
              </button>
            </>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
            <span>
              {rows.length === 0
                ? "No items"
                : `${rows.length} item${rows.length === 1 ? "" : "s"}`}
            </span>
            {jobSort ? (
              <>
                <span className="text-slate-300">·</span>
                <button
                  type="button"
                  onClick={() => setJobSort(null)}
                  className="font-medium text-[#0070ba] hover:underline"
                >
                  Reset to queue order
                </button>
              </>
            ) : null}
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
            <span>
              {rows.length === 0
                ? "No items"
                : `${rows.length} item${rows.length === 1 ? "" : "s"}`}
            </span>
            {selectedCount > 0 ? (
              <>
                <span className="text-slate-300">·</span>
                <span className="font-medium text-slate-700">
                  {selectedCount} selected (max {PICKUP_BATCH_MAX_ITEMS})
                </span>
              </>
            ) : null}
            {jobSort ? (
              <>
                <span className="text-slate-300">·</span>
                <button
                  type="button"
                  onClick={() => setJobSort(null)}
                  className="font-medium text-[#0070ba] hover:underline"
                >
                  Reset to queue order
                </button>
              </>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="inline-flex items-center justify-center gap-2 rounded-md border border-[#0070ba] bg-white px-3 py-2 text-sm font-medium text-[#0070ba] shadow-sm hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-60"
              onClick={() => void handleOpenBatchModal()}
              disabled={selectedCount === 0 || batchPrepareLoading}
              title={
                selectedCount === 0
                  ? "Select one or more pickups in the table"
                  : "Sign for all selected pickups at once"
              }
            >
              {batchPrepareLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Users className="h-4 w-4" aria-hidden />
              )}
              Batch handoff
            </button>
          </div>
        </div>
      )}

      {empty ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/80 px-6 py-14 text-center">
          <p className="text-sm font-medium text-slate-700">
            No pickup handoff items right now
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            When a job needs a pickup signature, it will appear here. Schedule
            requests are handled under Pickup requests.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
          <table className="min-w-[820px] w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="w-10 px-2 py-2.5 text-center text-xs font-medium text-slate-500">
                  {renderSelectionToolbar ? (
                    <span className="sr-only">Select</span>
                  ) : (
                    <input
                      ref={selectAllCheckboxRef}
                      type="checkbox"
                      checked={
                        selectableRows.length > 0 &&
                        selectedCount === selectableRows.length
                      }
                      onChange={toggleSelectAllVisible}
                      disabled={selectableRows.length === 0}
                      className="h-4 w-4 rounded border-slate-300 text-[#0070ba] focus:ring-[#0070ba]"
                      aria-label="Select all pickups on this list"
                    />
                  )}
                </th>
                <SortableTh field="priority" label="Priority" />
                <th className="px-3 py-2.5 font-medium">Job</th>
                <th className="px-3 py-2.5 font-medium">Client</th>
                <th className="px-3 py-2.5 font-medium">Pickup Type</th>
                <th className="px-3 py-2.5 font-medium">Round</th>
                <th className="px-3 py-2.5 font-medium">Pickup status</th>
                <th className="px-3 py-2.5 font-medium">When</th>
                <th className="w-14 px-3 py-2.5 text-right font-medium">
                  Handoff
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => {
                const rowKey = queueRowKey(row);
                const isSelected = rowKey != null && selection.has(rowKey);
                return (
                <tr
                  key={`${row.jobId}-${row.pickupId ?? "x"}-${idx}`}
                  className={`border-b border-slate-100 last:border-0 hover:bg-slate-50/80 ${
                    isSelected ? "bg-blue-50/70" : ""
                  } ${
                    row.priority != null && typeof row.priority === "number"
                      ? getJobListPriorityRowClass(row.priority)
                      : ""
                  }`}
                >
                  <td className="w-10 px-2 py-2.5 text-center align-middle">
                    {rowKey != null ? (
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleRowSelection(row)}
                        disabled={!isSelected && atSelectionLimit}
                        title={
                          !isSelected && atSelectionLimit
                            ? `Maximum ${PICKUP_BATCH_MAX_ITEMS} pickups`
                            : undefined
                        }
                        className="h-4 w-4 rounded border-slate-300 text-[#0070ba] focus:ring-[#0070ba] disabled:cursor-not-allowed disabled:opacity-50"
                        aria-label={`Select pickup ${row.jobNo || row.jobId} round`}
                      />
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    {row.priority != null &&
                    typeof row.priority === "number" &&
                    !Number.isNaN(row.priority) ? (
                      <span className={getJobListPriorityCellClass(row.priority)}>
                        {formatJobListPriority(row.priority)}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-3 py-2.5 font-medium text-slate-900">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <Link
                        href={`/office/jobs/${row.jobId}`}
                        className="text-[#0070ba] hover:underline"
                      >
                        {row.jobNo || "—"}
                      </Link>
                      {isAdHocPickupKind(row.pickupKind) ? (
                        <OfficePickupEarlyPickupBadge />
                      ) : null}
                    </div>
                  </td>
                  <td className="max-w-[160px] truncate px-3 py-2.5 text-slate-700">
                    {row.clientName || "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">
                    {row.pickupType || "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-slate-700">
                    {row.roundNo != null ? row.roundNo : "—"}
                  </td>
                  <td className="px-3 py-2.5 align-top">
                    <OfficePickupQueueStatusCell row={row} />
                  </td>
                  <td className="px-3 py-2.5 align-top">
                    <OfficePickupQueueScheduledCell row={row} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right">
                    {row.pickupId != null ? (
                      <button
                        type="button"
                        onClick={() => setHandoffRow(row)}
                        className="inline-flex items-center justify-center rounded-md border border-slate-200 bg-white p-2 text-slate-700 hover:border-[#0070ba] hover:text-[#0070ba]"
                        title="Pickup handoff"
                        aria-label={`Pickup handoff for ${row.jobNo || row.jobId}`}
                      >
                        <PenLine className="h-4 w-4" aria-hidden />
                      </button>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              );
              })}
            </tbody>
          </table>
        </div>
      )}

      {batchModal.open ? (
        <OfficePickupBatchHandoffModal
          open
          onClose={() =>
            setBatchModal({ open: false, step: 1, items: [] })
          }
          step={batchModal.step}
          items={batchModal.items}
          onSuccess={() => {
            setSelection(new Set());
            void load("refresh");
            onQueueMutation?.();
          }}
        />
      ) : null}

      {handoffRow != null && handoffRow.pickupId != null ? (
        <OfficePickupHandoffModal
          open
          onClose={() => setHandoffRow(null)}
          jobId={handoffRow.jobId}
          pickupId={handoffRow.pickupId}
          jobNo={handoffRow.jobNo}
          onSuccess={() => {
            void load("refresh");
            onQueueMutation?.();
          }}
        />
      ) : null}
    </div>
  );
}
