"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, Download, Loader2, Plus } from "lucide-react";

import { OfficeApiError, isOfficeForbiddenError } from "@/lib/api/office";
import {
  addFactoryStatusOption,
  createFactoryStatusRows,
  deleteFactoryStatusRow,
  deleteFactoryStatusRows,
  exportFactoryStatusLedger,
  getFactoryStatusLedger,
  importFactoryStatusLedger,
  updateFactoryStatusRow,
  updateFactoryStatusRows,
} from "@/lib/api/officeFactoryStatusLedger";
import { existingGroupLabels, groupColumnIds, visibleColumns } from "@/lib/factoryStatusLedger/columns";
import { columnInsertPlacement, columnTypeChange } from "@/lib/factoryStatusLedger/columnManagement";
import { pickedUpFromForPeriod } from "@/lib/factoryStatusLedger/dates";
import type { PickedUpPeriod } from "@/lib/factoryStatusLedger/dates";
import {
  EMPTY_LEDGER_FILTERS,
  filterLedgerRows,
  panelFilterCount,
} from "@/lib/factoryStatusLedger/filters";
import type { LedgerFilters } from "@/lib/factoryStatusLedger/filters";
import type { DraftRow } from "@/lib/factoryStatusLedger/pasteRows";
import {
  describeChanges,
  effectiveChanges,
  fieldKeyForColumn,
  inverseChanges,
} from "@/lib/factoryStatusLedger/rowChanges";
import { createRowPatchQueue } from "@/lib/factoryStatusLedger/rowPatchQueue";
import { changesByRow } from "@/lib/factoryStatusLedger/rangeWrite";
import type { RangeWritePlan } from "@/lib/factoryStatusLedger/rangeWrite";
import { countJobRows, insertNoteRow } from "@/lib/factoryStatusLedger/noteRows";
import { LEDGER_STATUS_LABELS } from "@/lib/factoryStatusLedger/rowColor";
import { useToast } from "@/lib/notifications/toast/useToast";
import { saveBlob } from "@/lib/download";
import { importErrorMessage } from "@/lib/factoryStatusLedger/importResult";
import { FactoryStatusLedgerImportPanel } from "./FactoryStatusLedgerImportPanel";
import { FactoryStatusLedgerImportResultModal } from "./FactoryStatusLedgerImportResultModal";
import { FactoryStatusLedgerPickupDocketModal } from "./FactoryStatusLedgerPickupDocketModal";
import { OfficeEquipmentForbiddenNotice } from "@/app/office/_components/OfficeEquipmentForbiddenNotice";
import { FactoryStatusLedgerAddRowsModal } from "./FactoryStatusLedgerAddRowsModal";
import { FactoryStatusLedgerColumnDialog } from "./FactoryStatusLedgerColumnDialog";
import type { ColumnDialogMode, ColumnDialogValues } from "./FactoryStatusLedgerColumnDialog";
import type { ColumnMenuAction, ColumnMenuTarget } from "./FactoryStatusLedgerColumnMenu";
import { FactoryStatusLedgerConfirmModal } from "./FactoryStatusLedgerConfirmModal";
import { FactoryStatusLedgerFilterBar } from "./FactoryStatusLedgerFilterBar";
import { FactoryStatusLedgerHiddenColumnsPopover } from "./FactoryStatusLedgerHiddenColumnsPopover";
import { FactoryStatusLedgerHistoryPanel } from "./FactoryStatusLedgerHistoryPanel";
import { FactoryStatusLedgerOptionListDialog } from "./FactoryStatusLedgerOptionListDialog";
import { FactoryStatusLedgerPastePreviewModal } from "./FactoryStatusLedgerPastePreviewModal";
import { FactoryStatusLedgerHistoryToolbar } from "./FactoryStatusLedgerHistoryToolbar";
import { FactoryStatusLedgerRowHistoryPanel } from "./FactoryStatusLedgerRowHistoryPanel";
import type { RowMenuAction } from "./FactoryStatusLedgerRowMenu";
import { useLedgerColumnActions } from "./useLedgerColumnActions";
import { useLedgerHistory } from "./useLedgerHistory";
import { FactoryStatusLedgerTextPromptModal } from "./FactoryStatusLedgerTextPromptModal";
import { FactoryStatusLedgerTable } from "./FactoryStatusLedgerTable";
import type { LedgerTableHandle } from "./FactoryStatusLedgerTable";
import type {
  FactoryStatusColumn,
  FactoryStatusLedgerRow,
  FactoryStatusLedgerResponse,
  FactoryStatusLedgerTab,
  FactoryStatusLedgerTabCounts,
  FactoryStatusRowChanges,
  FactoryStatusRowBulkUpdateItem,
  FactoryStatusRowCreateItem,
  FactoryStatusRowFieldError,
  FactoryStatusImportResponse,
} from "@/types/factoryStatusLedger";

type LedgerTabKey = "wip" | "picked-up" | "history";

// 헤더 메뉴 이름 입력 창 — submit = 저장 성공 여부(실패면 창 유지)
type ColumnPrompt = {
  title: string;
  label: string;
  initialValue: string;
  hint?: string;
  allowEmpty?: boolean;
  suggestions?: string[];
  submit: (value: string) => Promise<boolean>;
};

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

// 상태 변경으로 탭에서 빠진 행 — Undo로 원래 자리에 되돌릴 때 쓴다
type MovedRow = {
  before: FactoryStatusLedgerRow;
  tab: FactoryStatusLedgerTab;
  index: number;
  saved: FactoryStatusLedgerRow;
};

// Ctrl+Z 한 번에 되돌릴 단위. inverse = 직전 값, moved = 그 변경으로 탭에서 빠졌으면 원래 자리 정보
type UndoItem = { rowId: number; inverse: FactoryStatusRowChanges; moved: MovedRow | null };
type UndoEntry =
  | { kind: "changes"; items: UndoItem[] }
  | { kind: "duplicate"; row: FactoryStatusLedgerRow }
  | { kind: "added"; rows: FactoryStatusLedgerRow[] }
  // 범위 쓰기(F7-2) — 행별 직전 값, 되돌릴 때도 일괄 PATCH 1번
  | { kind: "range"; inverse: Map<number, FactoryStatusRowChanges> };

const UNDO_LIMIT = 50;

type PendingConfirm =
  | { kind: "delete"; row: FactoryStatusLedgerRow }
  | { kind: "deleteMany"; rows: FactoryStatusLedgerRow[] }
  | {
      kind: "bulk";
      rowIds: number[];
      changes: FactoryStatusRowChanges;
      label: string;
      skipped: number; // 이미 같은 값
      notesSkipped: number; // 메모 행(F8) — 상태·문의가 없음
    };

/** WIP 탭 = PICKED_UP 외 전부, Picked up 탭 = PICKED_UP */
function belongsToTab(row: FactoryStatusLedgerRow, tab: FactoryStatusLedgerTab): boolean {
  return tab === "PICKED_UP" ? row.status === "PICKED_UP" : row.status !== "PICKED_UP";
}

/** 지금 탭 건수를 delta만큼, 반대 탭은 그 반대로(행이 두 탭 사이를 옮겨 다니므로). 404 삭제는 지금 탭만 */
function adjustCounts(
  counts: FactoryStatusLedgerTabCounts,
  tab: FactoryStatusLedgerTab,
  delta: number,
  otherTab = true
): FactoryStatusLedgerTabCounts {
  const other = otherTab ? -delta : 0;
  return tab === "WIP"
    ? { wip: counts.wip + delta, pickedUp: counts.pickedUp + other }
    : { wip: counts.wip + other, pickedUp: counts.pickedUp + delta };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const rowName = (row: FactoryStatusLedgerRow) => [row.orderNo, row.jobNo].filter(Boolean).join(" #");

function confirmTitle(confirm: PendingConfirm): string {
  if (confirm.kind === "delete") return "Delete row";
  if (confirm.kind === "deleteMany") return `Delete ${confirm.rows.length} rows`;
  return `Change ${confirm.rowIds.length} rows`;
}

// 여러 행 삭제는 지울 행 이름을 앞 몇 개만 보여 준다(범위를 잘못 잡았는지 확인용)
const DELETE_NAMES_SHOWN = 5;

function confirmMessage(confirm: PendingConfirm): string {
  if (confirm.kind === "delete") {
    return `Delete ${rowName(confirm.row)}?\nThe row is removed for everyone. Its values stay in History.`;
  }
  if (confirm.kind === "deleteMany") {
    const names = confirm.rows.slice(0, DELETE_NAMES_SHOWN).map((r) => `• ${rowName(r)}`);
    const more = confirm.rows.length - names.length;
    return (
      `Delete these ${confirm.rows.length} rows?\n${names.join("\n")}` +
      (more > 0 ? `\n…and ${more} more` : "") +
      "\nThe rows are removed for everyone. Their values stay in History."
    );
  }
  return (
    `Change ${confirm.label} for ${confirm.rowIds.length} rows?` +
    (confirm.skipped > 0 ? `\n${confirm.skipped} selected rows already have it and are skipped.` : "") +
    (confirm.notesSkipped > 0 ? `\n${plural(confirm.notesSkipped, "client note")} skipped (notes have no status or inquiry).` : "")
  );
}

/** 일괄 수정 400의 result({rowId, field})인지 */
function isRowFieldError(value: unknown): value is FactoryStatusRowFieldError {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as FactoryStatusRowFieldError).rowId === "number" &&
    typeof (value as FactoryStatusRowFieldError).field === "string"
  );
}

/** 새 행 덩어리를 afterRowId 행 바로 아래에(없으면 맨 위) — [Add rows] 저장 후. 제자리(Client별 정렬)는 새로고침 때 */
function insertRowsAfter(
  rows: FactoryStatusLedgerRow[],
  added: FactoryStatusLedgerRow[],
  afterRowId: number | null
): FactoryStatusLedgerRow[] {
  const index = afterRowId === null ? -1 : rows.findIndex((r) => r.rowId === afterRowId);
  return [...rows.slice(0, index + 1), ...added, ...rows.slice(index + 1)];
}

function parseTabKey(value: string | null): LedgerTabKey {
  return TAB_KEYS.includes(value as LedgerTabKey) ? (value as LedgerTabKey) : "wip";
}

/**
 * Factory Status 장부 화면(#358) — 쓰기 권한자 전용(컷오버 전까지).
 * 탭은 URL(?tab=)에 남겨 새로고침·뒤로가기에도 유지한다.
 * 탭을 열 때마다 그 탭 행 전체를 다시 조회한다(다른 사람이 고친 값은 재조회 때 보이는 설계).
 * 검색·필터는 받은 행 안에서 FE가 처리하고, Picked up 기간만 서버 from으로 다시 조회한다.
 * 필터 값은 탭을 바꿔도 유지(WIP 전용 필터는 Picked up 탭에서 적용만 안 함).
 * 편집: 쓰기 권한자(canEdit)는 화면을 열면 바로 편집(편집 모드 토글 없음, 2026-10-27), 읽기 전용 Office는 보기만.
 * 셀 저장은 행별 순차 PATCH 큐(rowPatchQueue) — 화면은 바로 바뀌고, 실패·409·404는 토스트.
 * 고친 행은 필터에 더는 안 맞아도 필터를 바꿀 때까지 남겨 둔다(고친 행이 눈앞에서 사라지지 않게).
 * 예외: 상태를 바꿔 탭이 달라지면(WIP ↔ Picked up) 저장 성공 후 그 탭에서 빼고 Undo 토스트.
 * Ctrl+Z(쓰기 권한자): 저장이 성공한 동작만 최근 50개까지 쌓고, 되돌리기도 일반 PATCH(이력엔 수정으로 남음).
 * 셀·상태·문의 = 직전 값으로, 여러 행 변경 = 한 번에, 복제 = 만든 행 DELETE. 삭제는 대상 아님. 새로고침하면 비워짐.
 */
export function FactoryStatusLedgerView({
  viewSwitch,
  canEdit,
}: {
  viewSwitch: ReactNode;
  canEdit: boolean;
}) {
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
  // 고친 뒤 필터에서 벗어나도 남겨 둘 행. 필터·탭·기간이 바뀌면 비운다
  const [keptRowIds, setKeptRowIds] = useState<ReadonlySet<number>>(() => new Set());
  // 행 메뉴 — 여러 행 변경·삭제는 확인 창부터
  const [confirm, setConfirm] = useState<PendingConfirm | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [historyRowId, setHistoryRowId] = useState<number | null>(null);
  // 헤더 메뉴(F3)의 이름 입력 창
  const [columnPrompt, setColumnPrompt] = useState<ColumnPrompt | null>(null);
  // 컬럼 삽입·타입 변경 창
  const [columnDialog, setColumnDialog] = useState<ColumnDialogMode | null>(null);
  // 드롭다운 목록 관리 창(목록 id)
  const [optionListDialogId, setOptionListDialogId] = useState<number | null>(null);
  // [Add rows] 붙여넣기 등록 창(F4) — rows = 처음 채울 행(빈 배열 = 빈 창),
  // afterRowId = 저장 후 새 행을 넣을 자리(열 때 선택 범위의 맨 아래 행, 선택 없음 = 맨 위)
  const [addRows, setAddRows] = useState<{
    rows: DraftRow[];
    extraColumnsIgnored: boolean;
    afterRowId: number | null;
  } | null>(null);
  // 방금 [Add rows]로 만든 행 — 행 번호 칸 표시(탭·기간이 바뀌거나 다음 등록 때까지)
  const [addedRowIds, setAddedRowIds] = useState<ReadonlySet<number>>(() => new Set());
  // 저장 전 빈 메모 행(F8) — 음수 rowId(만들 때마다 새 값이라 표가 매번 입력을 연다), sourceRowId = 우클릭한 행
  const [draftNote, setDraftNote] = useState<{ sourceRowId: number; row: FactoryStatusLedgerRow } | null>(null);
  const draftNoteRef = useRef(draftNote);
  draftNoteRef.current = draftNote;
  const draftNoteSeqRef = useRef(0);
  // 덮어쓰기 붙여넣기 미리보기(F7-2)
  const [pastePreview, setPastePreview] = useState<RangeWritePlan | null>(null);
  const [pasteBusy, setPasteBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  // 빈 장부 가져오기(F5) — 결과 창을 닫거나 409면 reloadKey로 장부를 다시 읽는다
  const [importing, setImporting] = useState<{ fileName: string } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<FactoryStatusImportResponse | null>(null);
  // Pickup docket(F6) 창 — 우클릭한 행들(장부 순서, 메모 행 포함 — 창에서 뺀다)
  const [docketRows, setDocketRows] = useState<FactoryStatusLedgerRow[] | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const { pushToast } = useToast();
  const columnActions = useLedgerColumnActions(setLedger, pushToast);

  // 큐 콜백은 한 번 만들어지므로 최신 값은 ref로 읽는다
  const ledgerRef = useRef<FactoryStatusLedgerResponse | null>(null);
  ledgerRef.current = ledger;
  const pushToastRef = useRef(pushToast);
  pushToastRef.current = pushToast;
  // 서버가 마지막으로 돌려준 행(탭에서 빠진 행의 Undo는 화면 목록에 없으므로 여기서 최신 값을 읽는다)
  const savedRowsRef = useRef(new Map<number, FactoryStatusLedgerRow>());

  const [patchQueue] = useState(() =>
    createRowPatchQueue(async (rowId, version, changes) => {
      const saved = await updateFactoryStatusRow(rowId, version, changes);
      savedRowsRef.current.set(saved.rowId, saved);
      return saved;
    }, {
      onRowChange: (row) =>
        setLedger((prev) =>
          prev && { ...prev, rows: prev.rows.map((r) => (r.rowId === row.rowId ? row : r)) }
        ),
      onRowRemoved: (rowId) => {
        const tab = ledgerRef.current?.tab;
        if (ledgerRef.current?.rows.some((r) => r.rowId === rowId) && tab) {
          setCounts((prev) => prev && adjustCounts(prev, tab, -1, false));
        }
        setLedger((prev) => prev && { ...prev, rows: prev.rows.filter((r) => r.rowId !== rowId) });
        pushToastRef.current({
          title: "Row no longer exists",
          body: "Someone else deleted this row. It has been removed from the list.",
          durationMs: 8000,
        });
      },
      onConflict: (_rowId, latest, discarded) => {
        const columns = ledgerRef.current?.columns ?? [];
        const lost = discarded.map((changes) => describeChanges(changes, columns)).join(", ");
        pushToastRef.current({
          title: "Someone else changed this row first",
          body: latest
            ? `The row now shows their changes. Not saved: ${lost}`
            : `Not saved: ${lost}. Reload the tab to see the latest values.`,
        });
      },
      onError: (_rowId, error) => {
        pushToastRef.current({
          title: "Not saved",
          body: error instanceof Error ? error.message : "Failed to save the cell.",
          durationMs: 8000,
        });
      },
    })
  );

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
  }, [apiTab, pickedUpFrom, reloadKey]);

  // 가상 스크롤이라 브라우저 Ctrl+F는 화면 밖 행을 못 찾는다 → 검색창으로 보낸다(History는 서버 페이지라 같은 이유)
  // 장부 탭·History 탭 검색창이 같은 ref를 쓴다(한 번에 하나만 그려짐)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.code === "KeyF") {
        // 창(모달) 안에서는 뒤의 검색창으로 포커스를 빼앗지 않는다
        if ((e.target as HTMLElement | null)?.closest('[role="dialog"]')) return;
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    setKeptRowIds(new Set());
  }, [filters, apiTab, pickedUpFrom]);

  useEffect(() => {
    setAddedRowIds(new Set());
    setDraftNote(null);
  }, [apiTab, pickedUpFrom]);

  const isWip = activeTab === "wip";
  const allRows = useMemo(() => ledger?.rows ?? [], [ledger]);
  const filteredRows = useMemo(() => {
    const matched = filterLedgerRows(allRows, filters, isWip);
    if (keptRowIds.size === 0) return matched;
    const matchedIds = new Set(matched.map((r) => r.rowId));
    return allRows.filter((r) => matchedIds.has(r.rowId) || keptRowIds.has(r.rowId));
  }, [allRows, filters, isWip, keptRowIds]);
  // 저장 전 빈 메모 행(F8)을 그 Client 그룹 맨 위에 끼운 표 행
  const tableRows = useMemo(
    () => (draftNote && isWip ? insertNoteRow(filteredRows, draftNote.row, draftNote.sourceRowId) : filteredRows),
    [draftNote, filteredRows, isWip]
  );

  const undoStackRef = useRef<UndoEntry[]>([]);
  // 응답 안 온 범위 저장(F7-2) — 그동안의 셀 편집·Ctrl+Z는 이것 뒤에
  const rangeSaveRef = useRef<Promise<boolean> | null>(null);
  const pushUndo = (entry: UndoEntry) => {
    undoStackRef.current = [...undoStackRef.current, entry].slice(-UNDO_LIMIT);
  };

  /**
   * 변경 확정 → 값이 그대로면 아무것도 안 함. 행은 최신 화면 값으로(드롭다운 항목 추가처럼 늦게 오는 확정 대비).
   * 저장되면 Ctrl+Z 단위(UndoItem)를 돌려준다. recordUndo=false = 부르는 쪽이 모아서 쌓음(여러 행 변경).
   */
  const commitChanges = (
    rowId: number,
    requested: FactoryStatusRowChanges,
    { announceMove = true, recordUndo = true }: { announceMove?: boolean; recordUndo?: boolean } = {}
  ): Promise<UndoItem | null> => {
    // 범위 저장 중이면 끝난 뒤에(그 응답의 version으로 — 자기 자신과 409 방지)
    const rangeSave = rangeSaveRef.current;
    if (rangeSave) return rangeSave.then(() => commitChanges(rowId, requested, { announceMove, recordUndo }));
    const row = ledgerRef.current?.rows.find((r) => r.rowId === rowId);
    if (!row) return Promise.resolve(null);
    const changes = effectiveChanges(row, requested);
    if (Object.keys(changes).length === 0) return Promise.resolve(null);
    setKeptRowIds((prev) => (prev.has(rowId) ? prev : new Set(prev).add(rowId)));
    const inverse = inverseChanges(row, changes);
    return patchQueue.enqueue(row, changes).then((result) => {
      if (result !== "saved") return null;
      // 상태로 탭이 바뀌면 저장이 성공한 뒤에 뺀다(실패하면 큐가 원래 값으로 돌려놓으므로 행이 그대로 남음)
      const moved = changes.status !== undefined ? moveOutIfTabChanged(row) : null;
      if (moved && announceMove) announceMoves([moved]);
      const item: UndoItem = { rowId, inverse, moved };
      if (recordUndo) pushUndo({ kind: "changes", items: [item] });
      return item;
    });
  };

  /** 직전 값으로 되돌리는 PATCH. 행이 지금 목록에 없으면(다른 탭) 마지막 저장 행으로 — 화면은 그 탭 재조회 때 */
  const revertChanges = (rowId: number, inverse: FactoryStatusRowChanges) => {
    const row = ledgerRef.current?.rows.find((r) => r.rowId === rowId) ?? savedRowsRef.current.get(rowId);
    if (!row) return;
    const changes = effectiveChanges(row, inverse);
    if (Object.keys(changes).length === 0) return;
    void patchQueue.enqueue(row, changes);
  };

  /** 화면 행과 마지막 저장 응답 중 version이 높은 쪽(큐 응답이 아직 화면에 안 그려졌을 수 있음) */
  const latestRow = (rowId: number): FactoryStatusLedgerRow | null => {
    const shown = ledgerRef.current?.rows.find((r) => r.rowId === rowId);
    const saved = savedRowsRef.current.get(rowId);
    if (!shown || !saved) return shown ?? saved ?? null;
    return saved.version > shown.version ? saved : shown;
  };

  /** 서버 행으로 화면 갱신. ref도 바로 바꿔 둔다(다음 저장이 렌더 전에 읽음) */
  const replaceRows = (saved: FactoryStatusLedgerRow[]) => {
    saved.forEach((r) => savedRowsRef.current.set(r.rowId, r));
    const byId = new Map(saved.map((r) => [r.rowId, r]));
    const update = (prev: FactoryStatusLedgerResponse | null) =>
      prev && { ...prev, rows: prev.rows.map((r) => byId.get(r.rowId) ?? r) };
    ledgerRef.current = update(ledgerRef.current);
    setLedger(update);
  };

  const removeRows = (rowIds: ReadonlySet<number>) => {
    const tab = ledgerRef.current?.tab;
    // 메모 행(F8)은 탭 건수에 없다
    const onScreen = countJobRows(ledgerRef.current?.rows.filter((r) => rowIds.has(r.rowId)) ?? []);
    const update = (prev: FactoryStatusLedgerResponse | null) =>
      prev && { ...prev, rows: prev.rows.filter((r) => !rowIds.has(r.rowId)) };
    ledgerRef.current = update(ledgerRef.current);
    setLedger(update);
    if (tab && onScreen > 0) setCounts((prev) => prev && adjustCounts(prev, tab, -onScreen, false));
    if (historyRowId !== null && rowIds.has(historyRowId)) setHistoryRowId(null);
  };

  /**
   * 범위 쓰기(F7-2) — 셀 PATCH 큐가 빈 뒤 일괄 PATCH 1번. 낙관적 반영 없이 응답으로 갱신.
   * 하나라도 실패하면 BE가 전부 롤백 → 409 = 최신 행으로 교체, 404 = 그 행 빼기, 400 = 어느 칸인지. 재시도 X.
   * 저장 중 셀 편집·Ctrl+Z·다음 범위 쓰기는 끝난 뒤에 이어서. 성공 = Ctrl+Z 1번 단위.
   */
  const saveRowChanges = (
    byRow: ReadonlyMap<number, FactoryStatusRowChanges>,
    { recordUndo = true }: { recordUndo?: boolean } = {}
  ): Promise<boolean> => {
    const run = async (): Promise<boolean> => {
      await patchQueue.whenIdle();
      const items: FactoryStatusRowBulkUpdateItem[] = [];
      const inverse = new Map<number, FactoryStatusRowChanges>();
      byRow.forEach((requested, rowId) => {
        const row = latestRow(rowId);
        if (!row) return;
        const changes = effectiveChanges(row, requested);
        if (Object.keys(changes).length === 0) return;
        items.push({ rowId, version: row.version, changes });
        inverse.set(rowId, inverseChanges(row, changes));
      });
      if (items.length === 0) return true;
      try {
        replaceRows(await updateFactoryStatusRows(items));
        setKeptRowIds((prev) => new Set([...prev, ...inverse.keys()]));
        if (recordUndo) pushUndo({ kind: "range", inverse });
        return true;
      } catch (err) {
        showRangeSaveError(err);
        return false;
      }
    };
    const previous = rangeSaveRef.current ?? Promise.resolve(true);
    const current = previous.then(run);
    rangeSaveRef.current = current;
    void current.finally(() => {
      if (rangeSaveRef.current === current) rangeSaveRef.current = null;
    });
    return current;
  };

  const showRangeSaveError = (err: unknown) => {
    const httpStatus = err instanceof OfficeApiError ? err.httpStatus : 0;
    const result = err instanceof OfficeApiError ? err.result : null;
    if (httpStatus === 409) {
      if (Array.isArray(result)) replaceRows(result as FactoryStatusLedgerRow[]);
      pushToast({
        title: "Nothing was saved",
        body: "Someone else changed some of these rows first. The rows now show their changes.",
        durationMs: 8000,
      });
      return;
    }
    if (httpStatus === 404) {
      if (Array.isArray(result)) removeRows(new Set(result as number[]));
      pushToast({
        title: "Nothing was saved",
        body: "Some of these rows no longer exist. They have been removed from the list.",
        durationMs: 8000,
      });
      return;
    }
    const message = err instanceof Error ? err.message : "Failed to save.";
    if (isRowFieldError(result)) {
      const row = latestRow(result.rowId);
      const column = ledgerRef.current?.columns.find((c) => fieldKeyForColumn(c) === result.field);
      pushToast({
        title: "Nothing was saved",
        body: `${row?.orderNo ?? `Row ${result.rowId}`} · ${column?.label ?? result.field}: ${message}`,
        durationMs: 8000,
      });
      return;
    }
    pushToast({ title: "Nothing was saved", body: message, durationMs: 8000 });
  };

  /** 미리보기 Paste — 실패해도 창은 닫는다(토스트가 이유를 알리고, 행이 바뀌었으니 다시 붙여야 함) */
  const confirmPaste = async () => {
    if (!pastePreview) return;
    setPasteBusy(true);
    await saveRowChanges(changesByRow(pastePreview.writes));
    setPasteBusy(false);
    setPastePreview(null);
  };

  // 성공 토스트 없음(2026-10-27) — 결과가 표에 바로 보이고 엑셀도 알리지 않는다. 기록이 없으면 아무 일도 안 함
  const undoLast = () => {
    // 범위 저장 응답 전이면 기다렸다가(그 저장이 Ctrl+Z 대상으로 쌓인 뒤)
    const rangeSave = rangeSaveRef.current;
    if (rangeSave) {
      void rangeSave.then(() => undoLastRef.current());
      return;
    }
    const entry = undoStackRef.current.at(-1);
    if (!entry) return;
    undoStackRef.current = undoStackRef.current.slice(0, -1);
    if (entry.kind === "duplicate") {
      void deleteRow(entry.row);
      return;
    }
    if (entry.kind === "added") {
      void deleteAddedRows(entry.rows);
      return;
    }
    if (entry.kind === "range") {
      void saveRowChanges(entry.inverse, { recordUndo: false });
      return;
    }
    // 앞자리부터 다시 넣어야 뒤 행들의 원래 위치가 맞는다
    [...entry.items]
      .sort((a, b) => (a.moved?.index ?? 0) - (b.moved?.index ?? 0))
      .forEach((item) => {
        if (item.moved) undoMove(item.moved.before, item.moved.tab, item.moved.index);
        else revertChanges(item.rowId, item.inverse);
      });
  };
  const undoLastRef = useRef(undoLast);
  undoLastRef.current = undoLast;

  // Ctrl+Z — 쓰기 권한자의 장부 탭에서만. 입력칸 안에서는 브라우저 기본(글자 되돌리기), 확인 창이 떠 있으면 무시
  const dialogOpen =
    confirm !== null ||
    columnPrompt !== null ||
    columnDialog !== null ||
    optionListDialogId !== null ||
    addRows !== null ||
    pastePreview !== null ||
    importResult !== null ||
    docketRows !== null;
  const undoEnabled = canEdit && activeTab !== "history" && !dialogOpen;

  // 창을 닫으면 표로 포커스를 돌려준다(방향키·Ctrl+Z가 바로 먹게, F7-2 작업 5). 장부 탭에서만
  const tableRef = useRef<LedgerTableHandle | null>(null);
  const dialogWasOpenRef = useRef(false);
  useEffect(() => {
    if (dialogWasOpenRef.current && !dialogOpen && activeTab !== "history") tableRef.current?.focus();
    dialogWasOpenRef.current = dialogOpen;
  }, [dialogOpen, activeTab]);
  useEffect(() => {
    if (!undoEnabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.code !== "KeyZ") return;
      const target = e.target as HTMLElement | null;
      if (target && (target.closest("input, textarea, select") || target.isContentEditable)) return;
      e.preventDefault();
      undoLastRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undoEnabled]);

  // 저장 대기 중 PATCH가 있으면 새로고침·닫기 전에 브라우저 경고
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!patchQueue.hasPending()) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [patchQueue]);

  // 표에서 여러 칸·여러 행 Ctrl+V → 그 내용이 채워진 [Add rows] 창(제목 줄뿐이면 빈 창). 저장하면 선택 행 아래에 들어감

  /**
   * [Add rows] 저장(F4) — POST 1번(한 트랜잭션). 성공하면 창을 닫고 새 행을 한 덩어리로(창 순서) Ctrl+V 한 행 아래,
   * 버튼으로 열었으면 맨 위에 넣는다. 다시 불러오지 않음 — 제자리(Client별 정렬)는 새로고침·탭/기간 변경 때.
   * 새 행은 필터에 걸려도 보이게 남기고 행 번호 칸에 표시, Ctrl+Z = 만든 행 전부 삭제.
   * 성공 토스트는 없고(2026-10-27 원칙) 미매칭 Client 코드만 알린다. 실패 = 창·입력 유지 + 토스트.
   */
  const saveAddedRows = async (items: FactoryStatusRowCreateItem[], afterRowId: number | null): Promise<boolean> => {
    let created: FactoryStatusLedgerRow[];
    let unmatched: string[];
    try {
      const res = await createFactoryStatusRows(items);
      created = res.rows;
      unmatched = res.unmatchedClientCodes;
    } catch (err) {
      pushToast({
        title: "Not saved",
        body: err instanceof Error ? err.message : "Failed to add the rows.",
        durationMs: 8000,
      });
      return false;
    }
    const ids = new Set(created.map((r) => r.rowId));
    setAddRows(null);
    pushUndo({ kind: "added", rows: created });
    setKeptRowIds((prev) => new Set([...prev, ...ids]));
    if (unmatched.length > 0) {
      pushToast({
        title: "No client for some rows",
        body: `Not registered: ${unmatched.join(", ")}. The rows are saved with a warning badge.`,
        durationMs: 8000,
      });
    }
    const tab = ledgerRef.current?.tab;
    if (!tab) return true;
    setLedger((prev) => prev && prev.tab === tab ? { ...prev, rows: insertRowsAfter(prev.rows, created, afterRowId) } : prev);
    setCounts((prev) => prev && adjustCounts(prev, tab, created.length, false));
    setAddedRowIds(ids);
    return true;
  };

  /** [Add rows] 되돌리기 — 만든 행을 일괄 DELETE 1번. 이미 지워진 행(404)이 있으면 그 행은 지운 것으로 보고 나머지로 한 번 더 */
  const deleteAddedRows = async (rows: FactoryStatusLedgerRow[]) => {
    let rowIds = rows.map((r) => r.rowId);
    for (let attempt = 0; attempt < 2 && rowIds.length > 0; attempt++) {
      try {
        await deleteFactoryStatusRows(rowIds);
        break;
      } catch (err) {
        const missing =
          err instanceof OfficeApiError && err.httpStatus === 404 && Array.isArray(err.result) ? (err.result as number[]) : null;
        if (attempt === 0 && missing && missing.length > 0) {
          removeRows(new Set(missing));
          rowIds = rowIds.filter((id) => !missing.includes(id));
          continue;
        }
        pushToast({
          title: "Added rows were not removed",
          body: `${err instanceof Error ? err.message : "Failed to delete."} Delete them from the row menu.`,
          durationMs: 8000,
        });
        return;
      }
    }
    const removed = new Set(rows.map((r) => r.rowId));
    removeRows(removed);
    setAddedRowIds((prev) => new Set([...prev].filter((id) => !removed.has(id))));
  };

  const commitCell = (rowId: number, column: FactoryStatusColumn, value: string | null) => {
    void commitChanges(rowId, { [fieldKeyForColumn(column)]: value });
  };

  /** before = 상태 바꾸기 전 행. 저장된 상태가 지금 탭에 안 맞으면 목록에서 빼고 건수 조정(토스트는 announceMoves) */
  const moveOutIfTabChanged = (before: FactoryStatusLedgerRow): MovedRow | null => {
    const current = ledgerRef.current;
    const saved = savedRowsRef.current.get(before.rowId);
    if (!current || !saved || belongsToTab(saved, current.tab)) return null;
    const tab = current.tab;
    const index = current.rows.findIndex((r) => r.rowId === saved.rowId);
    if (index < 0) return null;
    setLedger((prev) => prev && { ...prev, rows: prev.rows.filter((r) => r.rowId !== saved.rowId) });
    setCounts((prev) => prev && adjustCounts(prev, tab, -1));
    return { before, tab, index, saved };
  };

  /** 탭을 옮긴 행들 → 토스트 하나(클릭 = 전부 되돌리기). 여러 행 변경도 토스트는 한 번 */
  const announceMoves = (moved: MovedRow[]) => {
    if (moved.length === 0) return;
    const tab = moved[0].tab;
    const where = tab === "WIP" ? "Picked up" : "WIP";
    const first = moved[0].saved;
    pushToast({
      title: moved.length === 1 ? `Moved to ${where}` : `Moved ${moved.length} rows to ${where}`,
      body:
        moved.length === 1
          ? `${[first.orderNo, first.jobNo].filter(Boolean).join(" #")} — click here to undo.`
          : "Click here to undo.",
      durationMs: 10_000,
      // 앞자리부터 다시 넣어야 뒤 행들의 원래 위치가 맞는다
      onClick: () =>
        [...moved].sort((a, b) => a.index - b.index).forEach((m) => undoMove(m.before, m.tab, m.index)),
    });
  };

  /**
   * 탭 이동 되돌리기 = 상태를 원래대로 PATCH. Picked up 틱 때 비어 있던 픽업일을 BE가 오늘로 채웠으면 그것도 비운다
   * (직접 Picked up → WIP로 되돌릴 때는 픽업일을 지우지 않는 설계와 별개 — Undo는 틱 자체를 없던 일로).
   * 저장되면 원래 자리에 다시 넣는다(그 사이 탭을 옮겼으면 넣지 않음 — 그 탭 재조회 때 보임).
   */
  const undoMove = (before: FactoryStatusLedgerRow, tab: FactoryStatusLedgerTab, index: number) => {
    const latest = savedRowsRef.current.get(before.rowId);
    if (!latest) return;
    const requested: FactoryStatusRowChanges = { status: before.status };
    if (before.pickedUpDate === null && latest.pickedUpDate !== null) requested.picked_up_date = null;
    // 토스트 Undo와 Ctrl+Z를 둘 다 눌러도 두 번째는 할 일 없음
    const changes = effectiveChanges(latest, requested);
    if (Object.keys(changes).length === 0) return;
    void patchQueue.enqueue(latest, changes).then((result) => {
      const restored = savedRowsRef.current.get(before.rowId);
      if (result !== "saved" || !restored || ledgerRef.current?.tab !== tab) return;
      setLedger((prev) => {
        if (!prev || prev.tab !== tab || prev.rows.some((r) => r.rowId === restored.rowId)) return prev;
        const rows = [...prev.rows];
        rows.splice(Math.min(index, rows.length), 0, restored);
        return { ...prev, rows };
      });
      setCounts((prev) => prev && adjustCounts(prev, tab, 1));
    });
  };


  const rowAction = (action: RowMenuAction, rowIds: number[]) => {
    const rows = (ledgerRef.current?.rows ?? []).filter((r) => rowIds.includes(r.rowId));
    if (rows.length === 0) return;
    if (action.kind === "pickup-docket") {
      if (rows.every((r) => r.note)) {
        pushToast({ title: "Nothing to print", body: "Client notes are not printed on a docket.", durationMs: 5000 });
        return;
      }
      setDocketRows(rows);
      return;
    }
    if (action.kind === "history") {
      setHistoryRowId(rows[0].rowId);
      return;
    }
    if (action.kind === "delete") {
      setConfirm(rows.length === 1 ? { kind: "delete", row: rows[0] } : { kind: "deleteMany", rows });
      return;
    }
    if (action.kind === "add-note") {
      if (rows.length === 1) addClientNote(rows[0]);
      return;
    }
    if (action.kind !== "status" && action.kind !== "inquiry") return;
    const changes: FactoryStatusRowChanges =
      action.kind === "status" ? { status: action.status } : { has_inquiry: String(action.on) };
    // 메모 행(F8)은 상태·문의가 없다 — BE도 400이므로 빼고 건수만 알린다
    const jobRows = rows.filter((r) => !r.note);
    const notesSkipped = rows.length - jobRows.length;
    const label =
      action.kind === "status" ? `status to ${LEDGER_STATUS_LABELS[action.status]}` : `inquiry ${action.on ? "on" : "off"}`;
    if (jobRows.length === 0) {
      pushToast({ title: "Nothing to change", body: "Client notes have no status or inquiry.", durationMs: 5000 });
      return;
    }
    // 행 하나는 상태 칸 드롭다운과 같게 바로(틱마다 확인 X)
    if (rows.length === 1) {
      void commitChanges(rows[0].rowId, changes);
      return;
    }
    const target = jobRows.filter((r) => Object.keys(effectiveChanges(r, changes)).length > 0);
    if (target.length === 0) {
      pushToast({
        title: "Nothing to change",
        body:
          `All ${plural(jobRows.length, "row")} already have ${label}.` +
          (notesSkipped > 0 ? ` ${plural(notesSkipped, "client note")} skipped.` : ""),
        durationMs: 5000,
      });
      return;
    }
    setConfirm({
      kind: "bulk",
      rowIds: target.map((r) => r.rowId),
      changes,
      label,
      skipped: jobRows.length - target.length,
      notesSkipped,
    });
  };

  // 여러 행 = 행마다 PATCH(행끼리 독립 — 실패한 행만 큐가 토스트로 알림). 탭 이동은 모아서 토스트 하나
  const runBulk = async (rowIds: number[], changes: FactoryStatusRowChanges) => {
    const results = await Promise.all(
      rowIds.map((rowId) => commitChanges(rowId, changes, { announceMove: false, recordUndo: false }))
    );
    const items = results.filter((item): item is UndoItem => item !== null);
    announceMoves(items.flatMap((item) => (item.moved ? [item.moved] : [])));
    // 여러 행 변경은 Ctrl+Z 한 번에 전부
    if (items.length > 0) pushUndo({ kind: "changes", items });
  };

  // 성공 토스트 없음(행이 표에서 사라지는 것으로 충분) — 실패·404만 알린다
  const deleteRow = async (row: FactoryStatusLedgerRow) => {
    const tab = ledgerRef.current?.tab;
    const remove = () => {
      setLedger((prev) => prev && { ...prev, rows: prev.rows.filter((r) => r.rowId !== row.rowId) });
      if (tab && !row.note) setCounts((prev) => prev && adjustCounts(prev, tab, -1, false));
      if (historyRowId === row.rowId) setHistoryRowId(null);
    };
    try {
      await deleteFactoryStatusRow(row.rowId);
      remove();
    } catch (err) {
      if (err instanceof OfficeApiError && err.httpStatus === 404) {
        remove();
        pushToast({ title: "Row no longer exists", body: "Someone else already deleted this row.", durationMs: 8000 });
        return;
      }
      pushToast({
        title: "Not deleted",
        body: err instanceof Error ? err.message : "Failed to delete the row.",
        durationMs: 8000,
      });
    }
  };

  /**
   * 여러 행 삭제(F7-2) — 일괄 DELETE 1번(한 트랜잭션). 이미 없는 행이 있으면(404) 아무것도 안 지워짐 →
   * 없는 행만 화면에서 빼고 알림(다시 하면 나머지가 지워짐). Ctrl+Z 대상 아님(단건 삭제와 같게, 값은 History에)
   */
  const deleteRows = async (rows: FactoryStatusLedgerRow[]) => {
    const rowIds = rows.map((r) => r.rowId);
    try {
      await deleteFactoryStatusRows(rowIds);
      removeRows(new Set(rowIds));
    } catch (err) {
      if (err instanceof OfficeApiError && err.httpStatus === 404) {
        const missing = Array.isArray(err.result) ? (err.result as number[]) : [];
        removeRows(new Set(missing));
        pushToast({
          title: "Nothing was deleted",
          body: `${missing.length > 0 ? plural(missing.length, "row") : "Some rows"} had already been deleted by someone else and were removed from the list. Delete the rest again.`,
          durationMs: 8000,
        });
        return;
      }
      pushToast({
        title: "Not deleted",
        body: err instanceof Error ? err.message : "Failed to delete the rows.",
        durationMs: 8000,
      });
    }
  };

  const runConfirm = async () => {
    if (!confirm) return;
    setConfirmBusy(true);
    try {
      if (confirm.kind === "delete") await deleteRow(confirm.row);
      else if (confirm.kind === "deleteMany") await deleteRows(confirm.rows);
      else await runBulk(confirm.rowIds, confirm.changes);
    } finally {
      setConfirmBusy(false);
      setConfirm(null);
    }
  };

  /**
   * 행 복제(부분 픽업용) — 동적 컬럼·상태·문의 표시까지 전부 복사(sourceRowId는 created 이력용).
   * 새 행은 원본 바로 아래에 넣고(정렬 위치는 새로고침 때), 필터에 걸려도 보이게 남겨 둔다.
   */
  const duplicateRow = async (rowId: number): Promise<number | null> => {
    const source = ledgerRef.current?.rows.find((r) => r.rowId === rowId);
    const tab = ledgerRef.current?.tab;
    if (!source || !tab) return null;
    try {
      const res = await createFactoryStatusRows([
        {
          orderDate: source.orderDate,
          orderNo: source.orderNo,
          jobNo: source.jobNo,
          details: source.details ?? "",
          bayNo: source.bayNo,
          status: source.status,
          pickedUpDate: source.pickedUpDate,
          hasInquiry: source.hasInquiry,
          extraValues: source.extraValues,
          sourceRowId: source.rowId,
        },
      ]);
      const created = res.rows[0];
      if (!created) return null;
      setLedger((prev) => {
        if (!prev || prev.tab !== tab) return prev;
        const rows = [...prev.rows];
        const index = rows.findIndex((r) => r.rowId === source.rowId);
        rows.splice(index < 0 ? rows.length : index + 1, 0, created);
        return { ...prev, rows };
      });
      setCounts((prev) => prev && adjustCounts(prev, tab, 1, false));
      setKeptRowIds((prev) => new Set(prev).add(created.rowId));
      pushUndo({ kind: "duplicate", row: created });
      return created.rowId;
    } catch (err) {
      pushToast({
        title: "Not duplicated",
        body: err instanceof Error ? err.message : "Failed to duplicate the row.",
        durationMs: 8000,
      });
      return null;
    }
  };

  const addOption = async (listId: number, label: string): Promise<string | null> => {
    try {
      const list = await addFactoryStatusOption(listId, label);
      setLedger((prev) =>
        prev && { ...prev, optionLists: prev.optionLists.map((l) => (l.listId === listId ? list : l)) }
      );
      const saved = list.options.find((o) => o.label.toLowerCase() === label.toLowerCase());
      return saved?.label ?? label;
    } catch (err) {
      pushToast({
        title: "Option not added",
        body: err instanceof Error ? err.message : "Failed to add the option.",
        durationMs: 8000,
      });
      return null;
    }
  };

  /**
   * 메모 행 추가(F8, 엑셀식 2026-10-29) — 우클릭한 행의 Client 그룹 맨 위(기존 메모 아래)에 빈 메모 행(저장 전, FE에만 있음)을
   * 끼우고 표가 바로 JOB# 칸 입력을 연다. Enter·다른 곳 클릭 = 저장(POST), 비우고 나가기·Esc = 없던 일.
   * 새로고침해도 BE 정렬(Client → 메모 먼저 → 주문일)이 같은 자리라 튀지 않는다. 메모는 건수에 없음. Ctrl+Z = 만든 메모 삭제.
   */
  const addClientNote = (source: FactoryStatusLedgerRow) => {
    const clientCode = source.clientCode;
    if (clientCode === null) return;
    draftNoteSeqRef.current -= 1;
    setDraftNote({
      sourceRowId: source.rowId,
      row: {
        rowId: draftNoteSeqRef.current,
        orderDate: null,
        orderNo: "",
        jobNo: null,
        details: null,
        bayNo: null,
        clientCode,
        clientName: source.clientName,
        status: "IN_PROGRESS",
        pickedUpDate: null,
        hasInquiry: false,
        extraValues: {},
        version: 0,
        note: true,
      },
    });
  };

  /** 빈 메모 행 저장 — 실패하면 false(입력칸 유지, 토스트) */
  const submitDraftNote = async (text: string): Promise<boolean> => {
    const draft = draftNoteRef.current;
    if (!draft) return false;
    let created: FactoryStatusLedgerRow | undefined;
    try {
      const res = await createFactoryStatusRows([
        { orderDate: null, orderNo: text, jobNo: null, details: null, note: true, clientCode: draft.row.clientCode },
      ]);
      created = res.rows[0];
    } catch (err) {
      pushToast({
        title: "Note not added",
        body: err instanceof Error ? err.message : "Failed to add the note.",
        durationMs: 8000,
      });
      return false;
    }
    if (!created) return false;
    const note = created;
    setDraftNote(null);
    const tab = ledgerRef.current?.tab;
    if (tab) {
      setLedger((prev) => (prev && prev.tab === tab ? { ...prev, rows: insertNoteRow(prev.rows, note, draft.sourceRowId) } : prev));
    }
    pushUndo({ kind: "added", rows: [note] });
    setKeptRowIds((prev) => new Set(prev).add(note.rowId));
    setAddedRowIds(new Set([note.rowId]));
    return true;
  };

  // 이력 패널의 행(탭 이동·삭제로 목록에서 빠지면 패널도 닫힌 것으로)
  // ---------------------------------------------------------------- 헤더 메뉴(F3)
  // 저장 시점의 최신 컬럼(version)으로 보낸다 — 창을 연 사이 409로 컬럼이 바뀌었을 수 있음
  const latestColumn = (columnId: number) =>
    ledgerRef.current?.columns.find((c) => c.columnId === columnId) ?? null;

  const openColumnPrompt = (prompt: ColumnPrompt) =>
    setColumnPrompt({
      ...prompt,
      submit: async (value) => {
        const ok = await prompt.submit(value);
        if (ok) setColumnPrompt(null);
        return ok;
      },
    });

  const showColumn = async (columnId: number) => {
    const column = latestColumn(columnId);
    if (!column?.hidden) return true;
    return columnActions.updateColumn(columnId, { version: column.version, hidden: false });
  };

  // 숨기기는 확인 없이 바로 + 토스트로 되돌리기(다시 보이기는 툴바 "Hidden columns"에서도)
  const hideColumn = async (columnId: number) => {
    const column = latestColumn(columnId);
    if (!column) return;
    if (!(await columnActions.updateColumn(columnId, { version: column.version, hidden: true }))) return;
    pushToast({
      title: "Column hidden",
      body: `'${column.label}' is hidden. Click to undo.`,
      durationMs: 10000,
      onClick: () => {
        void showColumn(columnId);
      },
    });
  };

  // 새 목록을 고른 경우 먼저 만든다. 같은 이름(대소문자 무시)이 이미 있으면 그 목록을 쓴다
  // — 목록은 만들었는데 컬럼 저장이 실패해 다시 누를 때 이름 중복 409가 나지 않게
  const resolveOptionList = async (values: ColumnDialogValues): Promise<number | null> => {
    if (values.newListName === null) return values.optionListId;
    const name = values.newListName.toLowerCase();
    const existing = ledgerRef.current?.optionLists.find((l) => l.name.toLowerCase() === name);
    if (existing) return existing.listId;
    const list = await columnActions.createOptionList(values.newListName);
    return list?.listId ?? null;
  };

  const submitColumnDialog = async (values: ColumnDialogValues): Promise<boolean> => {
    const mode = columnDialog;
    if (!mode) return false;
    const listId = values.valueType === "SELECT" ? await resolveOptionList(values) : null;
    if (values.valueType === "SELECT" && listId === null) return false;
    let ok: boolean;
    if (mode.kind === "insert") {
      // 창을 연 사이 순서가 바뀌었을 수 있어 저장 시점 컬럼으로 위치를 다시 계산
      const anchor = latestColumn(mode.anchor.columnId) ?? mode.anchor;
      const { afterColumnId, groupLabel } = columnInsertPlacement(
        ledgerRef.current?.columns ?? [],
        anchor,
        mode.side
      );
      ok = await columnActions.createColumn({
        afterColumnId,
        label: values.label,
        groupLabel,
        valueType: values.valueType,
        ...(listId !== null ? { optionListId: listId } : {}),
      });
    } else {
      const column = latestColumn(mode.column.columnId);
      if (!column) return false;
      const change = columnTypeChange(column, values.valueType, listId);
      ok = change === null || (await columnActions.updateColumn(column.columnId, { version: column.version, ...change }));
    }
    if (ok) setColumnDialog(null);
    return ok;
  };

  const columnAction = (action: ColumnMenuAction, target: ColumnMenuTarget) => {
    const columns = ledgerRef.current?.columns ?? [];
    if (target.kind === "group") {
      if (action.kind !== "rename-group") return;
      // 화면에 병합된 컬럼 + 사이·양끝의 숨긴 같은 그룹 컬럼까지(다시 보일 때 그룹이 갈라지지 않게)
      const ids = groupColumnIds(columns, target.columnIds);
      openColumnPrompt({
        title: "Rename group",
        label: "Group name",
        initialValue: target.groupLabel,
        allowEmpty: true,
        hint: "Leave empty to ungroup these columns.",
        submit: (value) => columnActions.changeColumnGroup(ids, value || null),
      });
      return;
    }
    const { columnId } = target.column;
    switch (action.kind) {
      case "insert":
        setColumnDialog({
          kind: "insert",
          side: action.side,
          anchor: target.column,
          groupLabel: columnInsertPlacement(columns, target.column, action.side).groupLabel,
        });
        return;
      case "change-type":
        setColumnDialog({ kind: "type", column: target.column });
        return;
      case "edit-list":
        if (target.column.optionListId !== null) setOptionListDialogId(target.column.optionListId);
        return;
      case "rename":
        openColumnPrompt({
          title: "Rename column",
          label: "Column name",
          initialValue: target.column.label,
          submit: async (label) => {
            const column = latestColumn(columnId);
            return column ? columnActions.updateColumn(columnId, { version: column.version, label }) : false;
          },
        });
        return;
      case "set-group":
        openColumnPrompt({
          title: `Set group — ${target.column.label}`,
          label: "Group name",
          initialValue: target.column.groupLabel ?? "",
          allowEmpty: true,
          suggestions: existingGroupLabels(columns),
          hint: "Next to a column with the same group name, the headers merge. Leave empty for no group.",
          submit: (value) => columnActions.changeColumnGroup([columnId], value || null),
        });
        return;
      case "hide":
        void hideColumn(columnId);
        return;
    }
  };

  /**
   * 항목 수정. 숨긴 항목과 같은 이름(대소문자 무시)으로 바꾸면 BE는 중복 409를 내므로(숨김 포함 검사)
   * 대신 숨긴 항목을 다시 보이게 하고(입력한 대소문자로) 고치던 항목을 숨긴다 — 결과는 이름 변경과 같다(셀 값은 원래 그대로).
   * 두 번 호출이라 두 번째가 실패하면 둘 다 보이는 채로 남는다(토스트로 알림, 다시 숨기면 됨).
   */
  const updateOption = async (
    listId: number,
    optionId: number,
    changes: { label?: string; hidden?: boolean }
  ): Promise<boolean> => {
    const list = ledgerRef.current?.optionLists.find((l) => l.listId === listId);
    const label = changes.label?.toLowerCase();
    const hiddenSame =
      label === undefined
        ? undefined
        : list?.options.find((o) => o.hidden && o.optionId !== optionId && o.label.toLowerCase() === label);
    if (!hiddenSame || changes.label === undefined) {
      return (await columnActions.updateOption(optionId, changes)) !== null;
    }
    const restore = hiddenSame.label === changes.label ? { hidden: false } : { label: changes.label, hidden: false };
    if ((await columnActions.updateOption(hiddenSame.optionId, restore)) === null) return false;
    return (await columnActions.updateOption(optionId, { hidden: true })) !== null;
  };

  const optionListDialog =
    optionListDialogId === null ? null : ledger?.optionLists.find((l) => l.listId === optionListDialogId) ?? null;

  const historyRow = historyRowId === null ? null : allRows.find((r) => r.rowId === historyRowId) ?? null;
  const closeHistory = useCallback(() => setHistoryRowId(null), []);

  const updateFilters = (patch: Partial<LedgerFilters>) =>
    setFilters((prev) => ({ ...prev, ...patch }));

  const selectTab = (tabKey: LedgerTabKey) => {
    if (tabKey === activeTab) return;
    const next = new URLSearchParams(searchParams.toString());
    next.set("tab", tabKey);
    // 탭 전환은 기록에 쌓지 않는다 — 뒤로가기는 이전 페이지로
    router.replace(`${pathname}?${next.toString()}`);
  };

  /** 엑셀 내보내기(F5, BE-5 #373) — 탭·필터와 무관하게 장부 전체(WIP·Picked up 두 시트). 이름은 BE가 정함 */
  const exportExcel = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const { blob, filename } = await exportFactoryStatusLedger();
      saveBlob(blob, filename ?? "NEW_JOB UPDATE List.xlsx");
    } catch (err) {
      pushToast({
        title: "Export failed",
        body: err instanceof Error ? err.message : "Could not export the ledger.",
        durationMs: 8000,
      });
    } finally {
      setExporting(false);
    }
  };

  /**
   * 장부가 비었는지(가져오기 안내를 띄울지) — 쓰기 권한자·WIP 탭에서 WIP 행(메모 포함)이 없고 Picked up 건수도 0.
   * Picked up 건수는 선택된 기간 기준이라 기간 밖에 행이 있으면 BE가 409 → 토스트 후 다시 읽는다.
   */
  const ledgerEmpty = canEdit && isWip && ledger !== null && ledger.rows.length === 0 && (counts?.pickedUp ?? 0) === 0;

  /** 빈 장부 가져오기(F5, BE-6 #367) — 파일 전체 한 트랜잭션, 실패하면 아무것도 저장 안 됨 */
  const importExcel = async (file: File) => {
    if (importing) return;
    setImporting({ fileName: file.name });
    setImportError(null);
    try {
      setImportResult(await importFactoryStatusLedger(file));
    } catch (err) {
      if (err instanceof OfficeApiError && err.httpStatus === 409) {
        pushToast({ title: "Ledger is not empty", body: err.message, durationMs: 8000 });
        setReloadKey((k) => k + 1);
        return;
      }
      const message = err instanceof Error ? err.message : "Could not import the file.";
      setImportError(importErrorMessage(message, err instanceof OfficeApiError ? err.result : null));
    } finally {
      setImporting(null);
    }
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
            // 메모 행(F8)은 Job 건수에서 뺀다(BE counts.wip과 같은 기준)
            shownCount={countJobRows(filteredRows)}
            totalCount={countJobRows(allRows)}
            period={period}
            customFrom={customFrom}
            onPeriodChange={setPeriod}
            onCustomFromChange={setCustomFrom}
            searchInputRef={searchInputRef}
          />
        )}
        {/* 오른쪽 액션: Add rows·숨긴 컬럼·Export(F5) — docket(F6)도 이 줄에 붙는다 */}
        <div className="ml-auto flex items-center gap-2">
          {canEdit && isWip && ledger && (
            <button
              type="button"
              onClick={() =>
                setAddRows({
                  rows: [],
                  extraColumnsIgnored: false,
                  afterRowId: tableRef.current?.selectionBottomRowId() ?? null,
                })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-4 w-4" aria-hidden />
              Add rows
            </button>
          )}
          {canEdit && activeTab !== "history" && ledger && (
            <FactoryStatusLedgerHiddenColumnsPopover columns={ledger.columns} onShow={showColumn} />
          )}
          {/* 모든 탭·읽기 전용 Office도(장부 전체를 내보냄). 화면 전환 바로 왼쪽 고정 — 탭·권한에 따라 바뀌는 버튼들의 오른쪽 */}
          <button
            type="button"
            onClick={() => void exportExcel()}
            disabled={exporting}
            aria-busy={exporting}
            title="Download the whole ledger as the Job Update Excel (WIP and Picked up sheets)"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Download className="h-4 w-4" aria-hidden />
            )}
            {exporting ? "Exporting…" : "Export"}
          </button>
          {viewSwitch}
        </div>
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
      ) : ledgerEmpty ? (
        <FactoryStatusLedgerImportPanel
          importing={importing !== null}
          fileName={importing?.fileName ?? null}
          error={importError}
          onSelectFile={(file) => void importExcel(file)}
        />
      ) : ledger ? (
        <FactoryStatusLedgerTable
          columns={ledger.columns}
          rows={tableRows}
          // 필터가 바뀌면 맨 위로 — 결과가 줄었는데 스크롤이 아래에 남아 빈 화면이 되지 않게
          scrollResetKey={JSON.stringify(filters)}
          emptyMessage={allRows.length > 0 ? "No rows match the filters." : "No rows."}
          canEdit={canEdit}
          optionLists={ledger.optionLists}
          onCellCommit={commitCell}
          onPastePreview={setPastePreview}
          handleRef={tableRef}
          addedRowIds={addedRowIds}
          onAddOption={addOption}
          onRowChanges={(rowId, changes) => void commitChanges(rowId, changes)}
          onRangeChanges={(byRow) => {
            // 저장 전 빈 메모 행은 서버에 없다
            const saved = new Map([...byRow].filter(([rowId]) => rowId > 0));
            if (saved.size > 0) void saveRowChanges(saved);
          }}
          onRowAction={rowAction}
          onDuplicateRow={duplicateRow}
          onColumnAction={columnAction}
          canAddNote={isWip}
          clientBands={isWip}
          draftNoteRowId={draftNote?.row.rowId}
          onDraftNoteSubmit={submitDraftNote}
          onDraftNoteCancel={() => setDraftNote(null)}
        />
      ) : null}

      {docketRows && (
        <FactoryStatusLedgerPickupDocketModal rows={docketRows} onClose={() => setDocketRows(null)} />
      )}

      {importResult && (
        <FactoryStatusLedgerImportResultModal
          result={importResult}
          onClose={() => {
            setImportResult(null);
            setImportError(null);
            setReloadKey((k) => k + 1);
          }}
        />
      )}

      {historyRowId !== null && historyRow && (
        <FactoryStatusLedgerRowHistoryPanel row={historyRow} onClose={closeHistory} />
      )}

      {columnPrompt && (
        <FactoryStatusLedgerTextPromptModal
          title={columnPrompt.title}
          label={columnPrompt.label}
          initialValue={columnPrompt.initialValue}
          hint={columnPrompt.hint}
          allowEmpty={columnPrompt.allowEmpty}
          suggestions={columnPrompt.suggestions}
          onCancel={() => setColumnPrompt(null)}
          onSubmit={columnPrompt.submit}
        />
      )}

      {columnDialog && ledger && (
        <FactoryStatusLedgerColumnDialog
          mode={columnDialog}
          optionLists={ledger.optionLists}
          onCancel={() => setColumnDialog(null)}
          onSubmit={submitColumnDialog}
        />
      )}

      {optionListDialog && ledger && (
        <FactoryStatusLedgerOptionListDialog
          list={optionListDialog}
          usedBy={visibleColumns(ledger.columns)
            .filter((c) => c.optionListId === optionListDialog.listId)
            .map((c) => (c.groupLabel ? `${c.groupLabel} ${c.label}` : c.label))}
          onRenameList={async (name) =>
            (await columnActions.renameOptionList(optionListDialog.listId, name)) !== null
          }
          onAddOption={async (label) => (await addOption(optionListDialog.listId, label)) !== null}
          onUpdateOption={(optionId, changes) => updateOption(optionListDialog.listId, optionId, changes)}
          onClose={() => setOptionListDialogId(null)}
        />
      )}

      {addRows && (
        <FactoryStatusLedgerAddRowsModal
          initialRows={addRows.rows}
          initialExtraColumnsIgnored={addRows.extraColumnsIgnored}
          onCancel={() => setAddRows(null)}
          onSubmit={(items) => saveAddedRows(items, addRows.afterRowId)}
        />
      )}

      {pastePreview && (
        <FactoryStatusLedgerPastePreviewModal
          plan={pastePreview}
          submitting={pasteBusy}
          onCancel={() => setPastePreview(null)}
          onConfirm={() => void confirmPaste()}
        />
      )}
      {confirm && (
        <FactoryStatusLedgerConfirmModal
          title={confirmTitle(confirm)}
          message={confirmMessage(confirm)}
          confirmLabel={confirm.kind === "bulk" ? "Change" : "Delete"}
          danger={confirm.kind !== "bulk"}
          submitting={confirmBusy}
          onCancel={() => setConfirm(null)}
          onConfirm={() => void runConfirm()}
        />
      )}
    </div>
  );
}
