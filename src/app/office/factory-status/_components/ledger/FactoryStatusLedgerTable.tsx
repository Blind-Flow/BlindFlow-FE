"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ClipboardEvent, CSSProperties, KeyboardEvent, MouseEvent } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ChevronDown } from "lucide-react";

import {
  cellRawValue,
  columnWidth,
  frozenColumnCount,
  headerGroups,
  isDateColumn,
  visibleColumns,
} from "@/lib/factoryStatusLedger/columns";
import {
  cellEditText,
  cellEditorKind,
  cellValueWarning,
  exactOption,
  resolveCellInput,
} from "@/lib/factoryStatusLedger/cellEdit";
import { nextCellPosition, scrollToReveal } from "@/lib/factoryStatusLedger/cellNavigation";
import { canInsertColumn } from "@/lib/factoryStatusLedger/columnManagement";
import type { CellPosition } from "@/lib/factoryStatusLedger/cellNavigation";
import { formatLedgerDate } from "@/lib/factoryStatusLedger/dates";
import { LEDGER_STATUS_LABELS, ledgerRowColor } from "@/lib/factoryStatusLedger/rowColor";
import { useToast } from "@/lib/notifications/toast/useToast";
import { FactoryStatusLedgerCellEditor } from "./FactoryStatusLedgerCellEditor";
import { FactoryStatusLedgerColumnMenu } from "./FactoryStatusLedgerColumnMenu";
import type { ColumnMenuAction, ColumnMenuTarget } from "./FactoryStatusLedgerColumnMenu";
import type { CellEditMode, CellMove } from "./FactoryStatusLedgerCellEditor";
import { FactoryStatusLedgerRowMenu } from "./FactoryStatusLedgerRowMenu";
import type { RowMenuAction } from "./FactoryStatusLedgerRowMenu";
import { FactoryStatusLedgerStatusMenu } from "./FactoryStatusLedgerStatusMenu";
import type { StatusMenuChoice } from "./FactoryStatusLedgerStatusMenu";
import type {
  FactoryStatusColumn,
  FactoryStatusLedgerRow,
  FactoryStatusOptionList,
  FactoryStatusRowChanges,
} from "@/types/factoryStatusLedger";

const HEADER_ROW_HEIGHT = 28;
const BODY_ROW_HEIGHT = 26;
// 맨 왼쪽 행 번호 칸(엑셀 행 머리글처럼 항상 고정). 화면 표시 순서 기준 1..N — 저장 값 아님
const ROW_NUMBER_WIDTH = 44;
// 화면 밖 위·아래로 미리 그려 둘 행 수(빠른 스크롤 때 빈 칸 방지)
const OVERSCAN_ROWS = 20;
// 표 아래 여백 — 컨테이너 높이 = 창 높이 - 표 시작 위치 - 이 값
const BOTTOM_GAP = 16;

// border-separate라야 sticky 셀에도 격자선이 남는다(collapse면 스크롤 중 선이 사라짐)
const CELL_BORDER = "border-b border-r border-slate-300";
// 틀 고정 경계선 — 엑셀의 고정선처럼 굵게
const FROZEN_EDGE = "border-r-2 border-r-slate-500";
// 선택 셀 표시 — 배경(행 색)을 덮지 않게 안쪽 굵은 테두리로
const SELECTED_CELL_SHADOW = "inset 0 0 0 2px #0b57d0";
// 행 번호 칸으로 고른 행 — 위·아래 파란 선(행 색은 그대로)
const SELECTED_ROW_SHADOW = "inset 0 1px 0 #0b57d0, inset 0 -1px 0 #0b57d0";

// 선택은 화면 위치가 아니라 행·컬럼 id로 기억한다(필터·저장 응답으로 행 순서가 바뀌어도 같은 셀)
type SelectedCell = { rowId: number; columnId: number };
type EditingCell = SelectedCell & { initialText: string; mode: CellEditMode };

const MOVE_KEYS: Record<CellMove, string> = {
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
};

// 지우지 않고 둔 기존 값(날짜 아님·목록에 없음) 표시 — 엑셀 오류 표시처럼 칸 왼쪽 위 작은 삼각형
const WARNING_MARK =
  "pointer-events-none absolute left-0 top-0 h-0 w-0 border-r-[7px] border-t-[7px] border-r-transparent border-t-orange-500";

/**
 * 장부 표(읽기 전용) — 2단 헤더, 헤더 고정, BAY#(+상태)까지 틀 고정, 행 전체 색.
 * 날짜·상태 칸 외에는 엑셀 "텍스트 줄 바꿈"처럼 칸 안에서 줄바꿈 — 긴 값이 있는 행만 높아진다(모든 칸 위 정렬).
 * (2026-10-27: #·BY 등 짧은 칸도 "2/10/26 SS AB" 같은 값이 잘려서 폭을 늘리는 대신 줄바꿈으로)
 * 행 가상 스크롤: 보이는 행(+여유분)만 그리고 위·아래는 빈 spacer 행으로 높이를 채운다.
 * 행 높이가 가변이라 그린 행은 실제 높이를 재서(measureElement) 위치를 보정한다.
 * 페이지가 아니라 표 안에서 스크롤해야 헤더 고정이 유지되므로 컨테이너 높이를 창에 맞춘다.
 * 셀 선택·키보드 이동(엑셀식)은 읽기 전용 Office도. 값 편집은 쓰기 권한자(canEdit)만 — 편집 모드 토글 없음:
 * 바로 타이핑 = 덮어쓰기, Enter·F2·더블클릭 = 이어서 편집, 확정 = onCellCommit(저장 순서는 View의 큐).
 * 상태 칸은 클릭·Enter·F2·Space로 색 견본 드롭다운(상태 + Inquiry) → onRowChanges.
 * 행 번호 칸 클릭(Shift = 범위, Ctrl = 하나씩 추가)으로 여러 행 선택, 우클릭 = 행 메뉴 → onRowAction.
 * 셀 하나 단위: Ctrl+C = 보이는 값 복사(읽기 전용도), 쓰기 권한자 Delete = 비우기·Backspace = 비우고 편집·Ctrl+V = 값 하나 붙이기.
 * 여러 칸·여러 행 붙여넣기는 F4(새 행 등록)·F7-2(범위) — 지금은 안내만. Ctrl+Z는 View(저장 기록을 들고 있음).
 * 헤더 우클릭·칸 오른쪽 ▾ = 컬럼·그룹 메뉴(쓰기 권한자, F3) → onColumnAction.
 */
export function FactoryStatusLedgerTable({
  columns,
  rows,
  scrollResetKey,
  emptyMessage = "No rows.",
  canEdit = false,
  optionLists,
  onCellCommit,
  onAddOption,
  onRowChanges,
  onRowAction,
  onDuplicateRow,
  onColumnAction,
  onPasteRows,
  addedRowIds,
}: {
  columns: FactoryStatusColumn[];
  rows: FactoryStatusLedgerRow[];
  scrollResetKey?: string;
  emptyMessage?: string;
  canEdit?: boolean;
  optionLists: FactoryStatusOptionList[];
  /** 셀 확정. value = PATCH 값(null = 비움). 같은 값이면 저장 안 하는 판단은 받는 쪽 */
  onCellCommit: (rowId: number, column: FactoryStatusColumn, value: string | null) => void;
  /** 드롭다운에 없는 항목 추가 → 저장된 이름(실패 = null) */
  onAddOption: (listId: number, label: string) => Promise<string | null>;
  /** 상태·문의 표시처럼 셀 입력이 아닌 변경 */
  onRowChanges: (rowId: number, changes: FactoryStatusRowChanges) => void;
  /** 행 메뉴(복제 제외). rowIds = 행 하나 또는 선택한 여러 행. 확인 창은 받는 쪽 */
  onRowAction: (action: RowMenuAction, rowIds: number[]) => void;
  /** 행 복제 → 새 행 id(실패 = null). 새 행을 선택해 둔다 */
  onDuplicateRow: (rowId: number) => Promise<number | null>;
  /** 헤더 메뉴(F3). 입력 창·저장은 받는 쪽 */
  onColumnAction?: (action: ColumnMenuAction, target: ColumnMenuTarget) => void;
  /** 여러 칸·여러 행 Ctrl+V = 새 행 등록 창(F4). afterRowId = 선택 행(저장 후 그 아래에 넣음, 없으면 null). 없으면(Picked up 탭) 안내만 */
  onPasteRows?: (text: string, afterRowId: number | null) => void;
  /** 방금 [Add rows]로 만든 행 — 행 번호 칸 표시, 바뀌면 첫 행으로 스크롤·선택 */
  addedRowIds?: ReadonlySet<number>;
}) {
  const { pushToast } = useToast();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  const [selected, setSelected] = useState<SelectedCell | null>(null);
  const [editing, setEditing] = useState<EditingCell | null>(null);
  // 행 번호 칸으로 고른 행(화면 순서와 무관한 id 집합) + Shift 범위의 기준 행
  const [selectedRowIds, setSelectedRowIds] = useState<ReadonlySet<number>>(() => new Set());
  const [anchorRowId, setAnchorRowId] = useState<number | null>(null);
  // 우클릭 메뉴: rowIds = 대상, single = 행 하나 메뉴(null = 여러 행)
  const [rowMenu, setRowMenu] = useState<{ x: number; y: number; rowIds: number[]; single: number | null } | null>(
    null
  );
  const [columnMenu, setColumnMenu] = useState<{ x: number; y: number; target: ColumnMenuTarget } | null>(null);
  // 상태 드롭다운이 열린 칸(td — 메뉴 위치 기준)
  const [statusMenu, setStatusMenu] = useState<{ rowId: number; cell: HTMLElement } | null>(null);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => {
      const top = el.getBoundingClientRect().top;
      setHeight(Math.max(240, window.innerHeight - top - BOTTOM_GAP));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [scrollResetKey]);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => BODY_ROW_HEIGHT,
    overscan: OVERSCAN_ROWS,
    // tbody 앞에 헤더 2줄이 있어 행 위치가 그만큼 밀린다
    scrollMargin: HEADER_ROW_HEIGHT * 2,
    getItemKey: (index) => rows[index].rowId,
  });
  const virtualRows = virtualizer.getVirtualItems();
  const paddingTop =
    virtualRows.length > 0 ? virtualRows[0].start - virtualizer.options.scrollMargin : 0;
  const paddingBottom =
    virtualRows.length > 0
      ? virtualizer.getTotalSize() - virtualRows[virtualRows.length - 1].end + virtualizer.options.scrollMargin
      : 0;

  const visible = visibleColumns(columns);
  const widths = visible.map(columnWidth);
  const frozenCount = frozenColumnCount(visible);
  const groups = headerGroups(visible);
  const tableWidth = ROW_NUMBER_WIDTH + widths.reduce((sum, w) => sum + w, 0);

  // 틀 고정 컬럼의 sticky left 값(행 번호 칸 + 왼쪽 컬럼 폭 누적)
  const stickyLefts: number[] = [];
  widths.reduce((left, w, i) => {
    stickyLefts[i] = left;
    return left + w;
  }, ROW_NUMBER_WIDTH);

  const frozenStyle = (index: number): CSSProperties | undefined =>
    index < frozenCount ? { position: "sticky", left: stickyLefts[index] } : undefined;
  const frozenEdge = (index: number) => (index === frozenCount - 1 ? FROZEN_EDGE : "");

  // 선택 셀의 지금 화면 위치. 필터로 행이 빠졌거나 컬럼이 숨겨졌으면 null
  const selectedRowIndex = selected ? rows.findIndex((r) => r.rowId === selected.rowId) : -1;
  const selectedColIndex = selected ? visible.findIndex((c) => c.columnId === selected.columnId) : -1;
  const position: CellPosition | null =
    selectedRowIndex >= 0 && selectedColIndex >= 0
      ? { row: selectedRowIndex, col: selectedColIndex }
      : null;

  // 선택한 셀이 헤더·틀 고정 영역에 가리거나 화면 밖이면 그만큼만 스크롤(엑셀처럼)
  const reveal = (target: CellPosition) => {
    const el = scrollRef.current;
    if (!el) return;
    // 그리지 않은 행도 추정 위치가 있다(start는 헤더 높이 scrollMargin 포함)
    const item = virtualizer.measurementsCache[target.row];
    if (item) {
      el.scrollTop = scrollToReveal(item.start, item.end, el.scrollTop, el.clientHeight, HEADER_ROW_HEIGHT * 2);
    }
    if (target.col >= frozenCount) {
      const frozenWidth = ROW_NUMBER_WIDTH + widths.slice(0, frozenCount).reduce((sum, w) => sum + w, 0);
      const left = ROW_NUMBER_WIDTH + widths.slice(0, target.col).reduce((sum, w) => sum + w, 0);
      el.scrollLeft = scrollToReveal(left, left + widths[target.col], el.scrollLeft, el.clientWidth, frozenWidth);
    }
  };

  const selectAt = (target: CellPosition) => {
    setSelected({ rowId: rows[target.row].rowId, columnId: visible[target.col].columnId });
    reveal(target);
  };

  // [Add rows] 저장 직후 — 새 행 덩어리의 첫 행을 선택하고 보이게
  useEffect(() => {
    if (!addedRowIds || addedRowIds.size === 0 || visible.length === 0) return;
    const first = rows.findIndex((r) => addedRowIds.has(r.rowId));
    if (first < 0) return;
    clearRowSelection();
    selectAt({ row: first, col: 0 });
    scrollRef.current?.focus({ preventScroll: true });
    // 새 등록 때만(행·컬럼 변경마다 다시 선택하지 않음)
  }, [addedRowIds]);

  const pageRows = () => {
    const el = scrollRef.current;
    return el ? Math.floor((el.clientHeight - HEADER_ROW_HEIGHT * 2) / BODY_ROW_HEIGHT) : 20;
  };

  const openStatusMenu = (row: FactoryStatusLedgerRow, column: FactoryStatusColumn, cell?: HTMLElement | null) => {
    if (!canEdit) return;
    const target =
      cell ?? scrollRef.current?.querySelector<HTMLElement>(`[data-cell="${row.rowId}-${column.columnId}"]`);
    if (!target) return;
    setSelected({ rowId: row.rowId, columnId: column.columnId });
    setStatusMenu({ rowId: row.rowId, cell: target });
  };

  // 메뉴가 열린 행(저장 응답으로 바뀐 최신 값). 필터 등으로 빠지면 메뉴도 닫힌 것으로
  const statusMenuRow = statusMenu ? rows.find((r) => r.rowId === statusMenu.rowId) ?? null : null;

  const closeStatusMenu = (refocus: boolean) => {
    setStatusMenu(null);
    if (refocus) scrollRef.current?.focus({ preventScroll: true });
  };

  const chooseStatus = (row: FactoryStatusLedgerRow, choice: StatusMenuChoice) => {
    closeStatusMenu(true);
    if (choice.kind === "inquiry") onRowChanges(row.rowId, { has_inquiry: String(!row.hasInquiry) });
    else if (choice.status !== row.status) onRowChanges(row.rowId, { status: choice.status });
  };

  const clearRowSelection = () => {
    setSelectedRowIds(new Set());
    setAnchorRowId(null);
  };

  // 행 번호 칸: 클릭 = 그 행만, Ctrl+클릭 = 넣고 빼기, Shift+클릭 = 기준 행부터 화면 순서로 범위
  const onRowNumberMouseDown = (row: FactoryStatusLedgerRow, e: MouseEvent) => {
    if (e.button !== 0) return;
    if (visible.length > 0) setSelected({ rowId: row.rowId, columnId: visible[0].columnId });
    const anchorIndex = anchorRowId === null ? -1 : rows.findIndex((r) => r.rowId === anchorRowId);
    if (e.shiftKey && anchorIndex >= 0) {
      e.preventDefault(); // 글자 범위 선택 방지
      const index = rows.findIndex((r) => r.rowId === row.rowId);
      const [from, to] = anchorIndex <= index ? [anchorIndex, index] : [index, anchorIndex];
      setSelectedRowIds(new Set(rows.slice(from, to + 1).map((r) => r.rowId)));
      return;
    }
    if (e.ctrlKey || e.metaKey) {
      setSelectedRowIds((prev) => {
        const next = new Set(prev);
        if (next.has(row.rowId)) next.delete(row.rowId);
        else next.add(row.rowId);
        return next;
      });
    } else {
      setSelectedRowIds(new Set([row.rowId]));
    }
    setAnchorRowId(row.rowId);
  };

  // 지금 화면에 있는 선택 행(탭 이동·필터로 빠진 행 제외), 화면 순서
  const selectedRowsInView = rows.filter((r) => selectedRowIds.has(r.rowId));

  // 우클릭: 선택한 여러 행 위면 여러 행 메뉴, 아니면 그 행 하나(선택은 그 셀로 옮김)
  const openRowMenu = (row: FactoryStatusLedgerRow, column: FactoryStatusColumn | null, e: MouseEvent) => {
    e.preventDefault();
    if (editing) return;
    setStatusMenu(null);
    if (selectedRowIds.has(row.rowId) && selectedRowsInView.length > 1) {
      setRowMenu({ x: e.clientX, y: e.clientY, rowIds: selectedRowsInView.map((r) => r.rowId), single: null });
      return;
    }
    if (!selectedRowIds.has(row.rowId)) clearRowSelection();
    if (column) setSelected({ rowId: row.rowId, columnId: column.columnId });
    setRowMenu({ x: e.clientX, y: e.clientY, rowIds: [row.rowId], single: row.rowId });
  };

  // 헤더 메뉴 — 우클릭(마우스 위치) 또는 ▾ 버튼(버튼 아래)
  const openColumnMenu = (target: ColumnMenuTarget, x: number, y: number) => {
    if (!canEdit || !onColumnAction || editing) return;
    setStatusMenu(null);
    setRowMenu(null);
    setColumnMenu({ x, y, target });
  };

  const closeColumnMenu = (refocus: boolean) => {
    setColumnMenu(null);
    if (refocus) scrollRef.current?.focus({ preventScroll: true });
  };

  const chooseColumnAction = (action: ColumnMenuAction) => {
    const menu = columnMenu;
    closeColumnMenu(false);
    if (menu) onColumnAction?.(action, menu.target);
  };

  const columnTarget = (column: FactoryStatusColumn, index: number): ColumnMenuTarget => ({
    kind: "column",
    column,
    canInsertLeft: canInsertColumn(index, frozenCount, "left"),
    canInsertRight: canInsertColumn(index, frozenCount, "right"),
  });

  // 헤더 칸 공통: 우클릭 핸들러 + hover 때 보이는 ▾ 버튼
  const headerMenuProps = (target: ColumnMenuTarget) =>
    canEdit && onColumnAction
      ? {
          onContextMenu: (e: MouseEvent) => {
            e.preventDefault();
            openColumnMenu(target, e.clientX, e.clientY);
          },
        }
      : {};

  const headerMenuButton = (target: ColumnMenuTarget) =>
    canEdit && onColumnAction ? (
      <button
        type="button"
        aria-label="Column menu"
        tabIndex={-1}
        onMouseDown={(e) => {
          // 표 포커스·셀 선택에 영향 없이 메뉴만
          e.preventDefault();
          e.stopPropagation();
          const rect = e.currentTarget.getBoundingClientRect();
          openColumnMenu(target, rect.left, rect.bottom + 2);
        }}
        className="absolute right-0 top-0 flex h-full w-4 items-center justify-center text-slate-500 opacity-0 hover:bg-slate-200 group-hover:opacity-100"
      >
        <ChevronDown className="h-3 w-3" aria-hidden />
      </button>
    ) : null;

  const closeRowMenu = (refocus: boolean) => {
    setRowMenu(null);
    if (refocus) scrollRef.current?.focus({ preventScroll: true });
  };

  const chooseRowAction = (action: RowMenuAction) => {
    const menu = rowMenu;
    closeRowMenu(true);
    if (!menu) return;
    if (action.kind === "duplicate" && menu.single !== null) {
      const columnId = selected?.columnId ?? visible[0]?.columnId;
      void onDuplicateRow(menu.single).then((newRowId) => {
        if (newRowId !== null && columnId !== undefined) {
          clearRowSelection();
          setSelected({ rowId: newRowId, columnId });
        }
      });
      return;
    }
    onRowAction(action, menu.rowIds);
  };

  /*
   * 복사·붙여넣기용 순간 입력칸(2026-10-27). 표 컨테이너는 입력칸이 아니라서 Chrome이 Ctrl+V 때 paste 이벤트를
   * 보내지 않는다(실측). 그래서 Ctrl+C·Ctrl+V 키가 눌린 순간(브라우저 기본 동작 직전)에만 포커스를 안 보이는
   * textarea로 옮겨 브라우저가 거기서 복사·붙여넣기를 하게 하고, 끝나면 표로 포커스를 돌려준다.
   * 클립보드 API(readText)와 달리 권한 팝업이 없고, 키 판단은 e.code라 한/영 상태와 무관.
   */
  const clipboardRef = useRef<HTMLTextAreaElement>(null);

  const returnFocusToTable = () => {
    if (document.activeElement === clipboardRef.current) scrollRef.current?.focus({ preventScroll: true });
  };

  // 엑셀처럼 보이는 모양 그대로(날짜 dd-MM-yy, 상태 라벨). 브라우저 기본 복사가 textarea 선택 글자를 가져간다
  const copyCell = (row: FactoryStatusLedgerRow, column: FactoryStatusColumn) => {
    const clip = clipboardRef.current;
    if (!clip) return;
    clip.value = column.systemField === "STATUS" ? LEDGER_STATUS_LABELS[row.status] : cellEditText(row, column);
    clip.focus({ preventScroll: true });
    clip.select();
    setTimeout(returnFocusToTable, 0);
  };

  // 붙여넣기 준비 — 이어지는 브라우저 기본 붙여넣기가 textarea로 들어가 onClipboardPaste가 받는다
  const preparePaste = () => {
    const clip = clipboardRef.current;
    if (!clip) return;
    clip.value = "";
    clip.focus({ preventScroll: true });
    // 클립보드가 비어 있어 paste가 안 오면 포커스만 되돌린다
    setTimeout(returnFocusToTable, 100);
  };

  const clearCell = (row: FactoryStatusLedgerRow, column: FactoryStatusColumn) => {
    const result = resolveCellInput(column, "");
    if (result.ok === false) {
      pushToast({ title: "Not cleared", body: result.message, durationMs: 5000 });
      return;
    }
    onCellCommit(row.rowId, column, null);
  };

  // 여러 칸·여러 행 = 새 행 등록 창(F4 — 선택 칸에 덮어쓰지 않음, 선택 칸이 없어도 됨).
  // 값 하나 = 선택 셀에 붙이기(편집 중이 아닐 때). 드롭다운 칸은 목록에 없는 값도 그대로 저장(목록에 추가하지 않음 — 경고 표시)
  const onClipboardPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    e.preventDefault();
    scrollRef.current?.focus({ preventScroll: true });
    if (!canEdit) return;
    const raw = e.clipboardData.getData("text/plain");
    // 엑셀에서 셀 하나를 복사하면 끝에 줄바꿈이 붙는다
    const text = raw.replace(/\r?\n$/, "");
    if (/[\t\r\n]/.test(text)) {
      if (onPasteRows) onPasteRows(raw, position ? rows[position.row].rowId : null);
      else pushToast({ title: "Not pasted", body: "Add new rows from the WIP tab.", durationMs: 5000 });
      return;
    }
    if (!position) return;
    const row = rows[position.row];
    const column = visible[position.col];
    const kind = cellEditorKind(column);
    if (!kind) {
      pushToast({ title: "Not pasted", body: "Use the status menu to change the status.", durationMs: 5000 });
      return;
    }
    if (kind === "select") {
      const list = optionLists.find((l) => l.listId === column.optionListId) ?? null;
      const label = text.trim();
      const exact = list && label ? exactOption(list, label) : null;
      onCellCommit(row.rowId, column, label ? exact?.label ?? label : null);
      return;
    }
    const result = resolveCellInput(column, text);
    if (result.ok === false) {
      pushToast({ title: "Not pasted", body: result.message, durationMs: 5000 });
      return;
    }
    onCellCommit(row.rowId, column, result.value);
  };

  const startEdit = (row: FactoryStatusLedgerRow, column: FactoryStatusColumn, mode: CellEditMode, typed?: string) => {
    if (!canEdit || !cellEditorKind(column)) return;
    setSelected({ rowId: row.rowId, columnId: column.columnId });
    setEditing({
      rowId: row.rowId,
      columnId: column.columnId,
      mode,
      initialText: typed ?? cellEditText(row, column),
    });
  };

  // 입력칸을 닫고 선택 셀을 move 방향으로. 키보드로 끝냈을 때만 표로 포커스를 돌려준다(다른 곳 클릭은 그쪽으로)
  const finishEdit = (move: CellMove | null, refocus: boolean) => {
    setEditing(null);
    if (refocus) scrollRef.current?.focus({ preventScroll: true });
    if (!move || !position) return;
    const next = nextCellPosition(
      position,
      { key: MOVE_KEYS[move], shiftKey: false, ctrlKey: false },
      { rowCount: rows.length, colCount: visible.length, pageRows: pageRows() }
    );
    if (next) selectAt(next);
  };

  /** 입력칸 글자 확정. false = 잘못된 값이라 입력칸을 열어 둠(포커스가 빠진 경우엔 취소) */
  const commitText = (
    row: FactoryStatusLedgerRow,
    column: FactoryStatusColumn,
    text: string,
    move: CellMove | null,
    fromBlur: boolean,
    addOption = false
  ): boolean => {
    if (cellEditorKind(column) === "select") {
      const list = optionLists.find((l) => l.listId === column.optionListId) ?? null;
      const label = text.trim();
      const exact = list ? exactOption(list, label) : null;
      // 목록에 없는 기존 값을 그대로 확정 = 변경 없음(목록에 추가하지 않음). "Add 'X'"를 직접 고른 경우는 추가
      if (!addOption && label === (cellRawValue(row, column) ?? "")) {
        finishEdit(move, !fromBlur);
        return true;
      }
      if (!label) onCellCommit(row.rowId, column, null);
      else if (exact && !exact.hidden) onCellCommit(row.rowId, column, exact.label);
      else if (list) {
        // 목록에 추가한 뒤 그 이름으로 저장(대소문자는 BE가 저장한 대로). 숨긴 같은 이름이면 BE가 숨김을 풀고 그 항목을 돌려줌
        void onAddOption(list.listId, label).then((saved) => {
          if (saved) onCellCommit(row.rowId, column, saved);
        });
      }
      finishEdit(move, !fromBlur);
      return true;
    }
    const result = resolveCellInput(column, text);
    if (result.ok === false) {
      pushToast({ title: "Not saved", body: result.message, durationMs: 5000 });
      if (fromBlur) setEditing(null);
      return false;
    }
    onCellCommit(row.rowId, column, result.value);
    finishEdit(move, !fromBlur);
    return true;
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // 표 컨테이너에 포커스가 있을 때만(셀 입력칸 안 키는 입력칸이 처리)
    if (e.target !== e.currentTarget || e.altKey) return;
    const ctrlKey = e.ctrlKey || e.metaKey;
    // e.code(키 위치) — 한글 상태면 e.key가 "ㅍ"라서. preventDefault 하지 않음(브라우저 기본 붙여넣기를 써야 함).
    // 빈 표에서도 여러 행 붙여넣기(새 행 등록)는 되도록 행 수 확인보다 먼저
    if (ctrlKey && !e.shiftKey && e.code === "KeyV") {
      if (!canEdit) {
        e.preventDefault();
        pushToast({ title: "Read only", body: "You don't have permission to edit.", durationMs: 3000 });
        return;
      }
      preparePaste();
      return;
    }
    if (rows.length === 0 || visible.length === 0) return;
    if (e.key === "Escape" && selectedRowIds.size > 0) {
      e.preventDefault();
      clearRowSelection();
      return;
    }

    // Ctrl+C도 e.code(한글 상태면 e.key가 "ㅊ"), 브라우저 기본 복사를 쓰므로 preventDefault 하지 않음
    if (ctrlKey && !e.shiftKey && e.code === "KeyC" && position) {
      copyCell(rows[position.row], visible[position.col]);
      return;
    }

    if (canEdit && position && !ctrlKey && cellEditorKind(visible[position.col])) {
      const row = rows[position.row];
      const column = visible[position.col];
      if (e.key === "Delete") {
        e.preventDefault();
        clearCell(row, column);
        return;
      }
      // 엑셀처럼 Backspace = 비우고 바로 입력 시작
      if (e.key === "Backspace") {
        e.preventDefault();
        startEdit(row, column, "replace", "");
        return;
      }
    }

    if (canEdit && position) {
      const row = rows[position.row];
      const column = visible[position.col];
      if (column.systemField === "STATUS" && (e.key === "Enter" || e.key === "F2" || e.key === " ") && !ctrlKey) {
        e.preventDefault();
        openStatusMenu(row, column);
        return;
      }
      if (cellEditorKind(column)) {
        if ((e.key === "Enter" || e.key === "F2") && !ctrlKey && !e.shiftKey) {
          e.preventDefault();
          startEdit(row, column, "edit");
          return;
        }
        // 글자 하나(한글 IME 조합 시작은 key가 "Process"라 제외) = 기존 값을 지우고 그 글자로 시작
        if (e.key.length === 1 && !ctrlKey) {
          e.preventDefault();
          startEdit(row, column, "replace", e.key);
          return;
        }
      }
    }

    const next = nextCellPosition(
      position ?? { row: 0, col: 0 },
      { key: e.key, shiftKey: e.shiftKey, ctrlKey },
      { rowCount: rows.length, colCount: visible.length, pageRows: pageRows() }
    );
    if (!next) return;
    // 행 끝에서 Tab은 브라우저 기본(다음 요소로 포커스) — 키보드 포커스가 표에 갇히지 않게
    if (e.key === "Tab" && position && next.col === position.col) return;
    e.preventDefault();
    // 선택이 없으면(처음·필터로 빠짐) 첫 키는 맨 왼쪽 위 셀 선택
    selectAt(position ? next : { row: 0, col: 0 });
  };

  const renderCell = (
    row: FactoryStatusLedgerRow,
    column: FactoryStatusColumn,
    index: number,
    background: string,
    isSelected: boolean,
    inRowSelection: boolean
  ) => {
    const raw = cellRawValue(row, column);
    const isFrozen = index < frozenCount;
    // td height는 최소 높이로 동작 — 줄바꿈된 DETAILS가 있으면 그 행만 높아진다
    // 데이터 칸은 전부 굵게(이사님 장부 기본 서식). 행 번호 칸은 엑셀 머리글처럼 보통 굵기
    // 틀 고정 칸은 sticky라 그대로 경고 삼각형의 기준이 되고, 나머지는 relative
    const base = `${CELL_BORDER} ${frozenEdge(index)} ${isFrozen ? "" : "relative"} h-[26px] px-1.5 py-[5px] align-top font-bold leading-4`;
    const singleLine = `${base} overflow-hidden whitespace-nowrap text-ellipsis`;
    // 날짜(길이 고정)·상태(라벨 고정)만 한 줄, 나머지는 칸 안 줄바꿈
    const wrapping = !isDateColumn(column) && column.systemField !== "STATUS";
    const style: CSSProperties = { ...frozenStyle(index), background };
    if (isFrozen) style.zIndex = 10;
    if (isSelected) style.boxShadow = SELECTED_CELL_SHADOW;
    else if (inRowSelection) style.boxShadow = SELECTED_ROW_SHADOW;
    // 클릭한 셀 선택(행 선택은 풀림 — 선택한 행 위 우클릭은 메뉴용이라 유지). 포커스는 가장 가까운 focusable 조상(표 컨테이너)으로
    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 2 && selectedRowIds.has(row.rowId)) return;
      if (selectedRowIds.size > 0) clearRowSelection();
      setSelected({ rowId: row.rowId, columnId: column.columnId });
    };
    const onDoubleClick = () => startEdit(row, column, "edit");

    const kind = cellEditorKind(column);
    if (kind && editing?.rowId === row.rowId && editing.columnId === column.columnId) {
      return (
        <td key={column.columnId} className={wrapping ? `${base} break-words` : singleLine} style={style}>
          <FactoryStatusLedgerCellEditor
            kind={kind}
            initialText={editing.initialText}
            mode={editing.mode}
            optionList={optionLists.find((l) => l.listId === column.optionListId) ?? null}
            onSubmit={(text, move, addOption) => commitText(row, column, text, move, false, addOption)}
            onBlurCommit={(text) => commitText(row, column, text, null, true)}
            onCancel={() => finishEdit(null, true)}
            onEditList={
              onColumnAction &&
              (() => onColumnAction({ kind: "edit-list" }, columnTarget(column, visible.indexOf(column))))
            }
          />
        </td>
      );
    }

    const warning = canEdit ? cellValueWarning(row, column, optionLists) : null;
    const handlers = { onMouseDown, onDoubleClick, onContextMenu: (e: MouseEvent) => openRowMenu(row, column, e) };

    if (column.systemField === "STATUS") {
      return (
        <td
          key={column.columnId}
          data-cell={`${row.rowId}-${column.columnId}`}
          className={`${singleLine} ${canEdit ? "cursor-pointer" : ""}`}
          style={style}
          onMouseDown={onMouseDown}
          onContextMenu={handlers.onContextMenu}
          // 쓰기 권한자는 클릭 한 번으로 색 드롭다운(엑셀 채우기 색 고르듯)
          onClick={(e) => openStatusMenu(row, column, e.currentTarget)}
        >
          {LEDGER_STATUS_LABELS[row.status]}
        </td>
      );
    }

    if (column.systemField === "ORDER_NO") {
      return (
        <td key={column.columnId} className={`${base} break-words`} style={style} {...handlers}>
          {raw}
          {row.clientName === null && (
            <span
              title={`Client not registered${row.clientCode ? `: ${row.clientCode}` : ""}`}
              className="ml-1 inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-yellow-300 align-[-2px] text-[10px] font-bold leading-none text-yellow-900 ring-1 ring-yellow-600"
            >
              !
            </span>
          )}
        </td>
      );
    }

    if (column.systemField === "DETAILS") {
      return (
        <td
          key={column.columnId}
          className={`${base} whitespace-pre-wrap break-words`}
          style={style}
          {...handlers}
        >
          {raw}
        </td>
      );
    }

    const text = raw === null ? "" : isDateColumn(column) ? formatLedgerDate(raw) : raw;
    const title = warning ? `${text} (${warning})` : text || undefined;
    return (
      <td
        key={column.columnId}
        className={wrapping ? `${base} whitespace-pre-wrap break-words` : singleLine}
        style={style}
        title={title}
        {...handlers}
      >
        {warning && <span aria-label={warning} className={WARNING_MARK} />}
        {text}
      </td>
    );
  };

  return (
    <div
      ref={scrollRef}
      // relative z-0: sticky 헤더(z-index)가 표 밖 드롭다운(Client 필터 등) 위로 올라오지 않게 쌓임 맥락을 가둔다
      // tabIndex: 셀 클릭으로 포커스를 받아 방향키 이동
      className="relative z-0 overflow-auto rounded-md border border-slate-300 bg-white outline-none"
      style={{ height: height ?? undefined }}
      tabIndex={0}
      onKeyDown={onKeyDown}
    >
      <textarea
        ref={clipboardRef}
        aria-hidden
        tabIndex={-1}
        onPaste={onClipboardPaste}
        // 화면에 안 보이고 스크롤도 안 생기게 — 포커스는 preventScroll로 옮긴다
        className="pointer-events-none fixed left-0 top-0 h-px w-px resize-none opacity-0"
      />
      <table
        className="border-separate border-spacing-0 text-xs text-slate-900"
        style={{ tableLayout: "fixed", width: tableWidth }}
      >
        <colgroup>
          <col style={{ width: ROW_NUMBER_WIDTH }} />
          {widths.map((w, i) => (
            <col key={visible[i].columnId} style={{ width: w }} />
          ))}
        </colgroup>
        <thead>
          {/* 윗줄: 그룹 헤더. 그룹 없는 컬럼은 라벨이 두 줄을 차지 */}
          <tr style={{ height: HEADER_ROW_HEIGHT }}>
            <th
              rowSpan={2}
              aria-label="Row number"
              className={`${CELL_BORDER} ${frozenCount === 0 ? FROZEN_EDGE : ""} bg-slate-200`}
              style={{ position: "sticky", top: 0, left: 0, zIndex: 30 }}
            />
            {groups.map((group) => {
              const column = visible[group.startIndex];
              const isFrozen = group.startIndex < frozenCount;
              const lastIndex = group.startIndex + group.span - 1;
              const headerTarget: ColumnMenuTarget =
                group.groupLabel === null
                  ? columnTarget(column, group.startIndex)
                  : {
                      kind: "group",
                      groupLabel: group.groupLabel,
                      columnIds: visible.slice(group.startIndex, lastIndex + 1).map((c) => c.columnId),
                    };
              return (
                <th
                  key={`${group.startIndex}-${group.groupLabel ?? column.columnId}`}
                  colSpan={group.span}
                  rowSpan={group.groupLabel === null ? 2 : 1}
                  {...headerMenuProps(headerTarget)}
                  className={`${CELL_BORDER} ${frozenEdge(lastIndex)} group bg-slate-100 px-1.5 text-center font-semibold whitespace-nowrap`}
                  style={{
                    position: "sticky",
                    top: 0,
                    left: isFrozen ? stickyLefts[group.startIndex] : undefined,
                    zIndex: isFrozen ? 30 : 20,
                  }}
                >
                  {group.groupLabel ?? column.label}
                  {headerMenuButton(headerTarget)}
                </th>
              );
            })}
          </tr>
          {/* 아랫줄: 그룹 안 컬럼 라벨 */}
          <tr style={{ height: HEADER_ROW_HEIGHT }}>
            {groups
              .filter((group) => group.groupLabel !== null)
              .flatMap((group) =>
                visible.slice(group.startIndex, group.startIndex + group.span).map((column, offset) => {
                  const index = group.startIndex + offset;
                  const isFrozen = index < frozenCount;
                  return (
                    <th
                      key={column.columnId}
                      {...headerMenuProps(columnTarget(column, index))}
                      className={`${CELL_BORDER} ${frozenEdge(index)} group bg-slate-100 px-1.5 text-center font-semibold whitespace-nowrap`}
                      style={{
                        position: "sticky",
                        top: HEADER_ROW_HEIGHT,
                        left: isFrozen ? stickyLefts[index] : undefined,
                        zIndex: isFrozen ? 30 : 20,
                      }}
                    >
                      {column.label}
                      {headerMenuButton(columnTarget(column, index))}
                    </th>
                  );
                })
              )}
          </tr>
        </thead>
        <tbody>
          {paddingTop > 0 && (
            <tr aria-hidden style={{ height: paddingTop }}>
              <td colSpan={visible.length + 1} />
            </tr>
          )}
          {virtualRows.map((virtualRow) => {
            const row = rows[virtualRow.index];
            const rowIndex = virtualRow.index;
            // sticky 셀은 불투명해야 하므로 행이 아니라 셀마다 배경을 칠한다
            const background = ledgerRowColor(row.status, row.hasInquiry) ?? "#FFFFFF";
            const isSelectedRow = position?.row === rowIndex;
            const inRowSelection = selectedRowIds.has(row.rowId);
            return (
              <tr
                key={virtualRow.key}
                data-index={virtualRow.index}
                ref={virtualizer.measureElement}
                style={{ height: BODY_ROW_HEIGHT }}
              >
                <td
                  // 선택 셀이 있는 행은 엑셀 행 머리글처럼 진하게, 행 번호로 고른 행은 파랗게, 방금 [Add rows]로 만든 행은 초록
                  className={`${CELL_BORDER} ${frozenCount === 0 ? FROZEN_EDGE : ""} ${
                    inRowSelection
                      ? "bg-[#0b57d0] text-white"
                      : isSelectedRow
                        ? "bg-slate-300 text-slate-900"
                        : addedRowIds?.has(row.rowId)
                          ? "bg-emerald-200 font-semibold text-emerald-900"
                          : "bg-slate-100 text-slate-500"
                  } cursor-pointer select-none px-1 py-[5px] text-right align-top text-[11px] leading-4 tabular-nums`}
                  style={{ position: "sticky", left: 0, zIndex: 10 }}
                  onMouseDown={(e) => onRowNumberMouseDown(row, e)}
                  onContextMenu={(e) => openRowMenu(row, null, e)}
                >
                  {rowIndex + 1}
                </td>
                {visible.map((column, index) =>
                  renderCell(
                    row,
                    column,
                    index,
                    background,
                    isSelectedRow && position?.col === index,
                    inRowSelection
                  )
                )}
              </tr>
            );
          })}
          {paddingBottom > 0 && (
            <tr aria-hidden style={{ height: paddingBottom }}>
              <td colSpan={visible.length + 1} />
            </tr>
          )}
        </tbody>
      </table>
      {/* 칸 밖(표 루트)에 둬서 메뉴 클릭이 React 버블링으로 칸 onClick(메뉴 다시 열기)에 닿지 않게 */}
      {statusMenuRow && statusMenu && (
        <FactoryStatusLedgerStatusMenu
          row={statusMenuRow}
          cell={statusMenu.cell}
          onChoose={(choice) => chooseStatus(statusMenuRow, choice)}
          onClose={closeStatusMenu}
        />
      )}
      {rowMenu && (
        <FactoryStatusLedgerRowMenu
          x={rowMenu.x}
          y={rowMenu.y}
          row={rowMenu.single === null ? null : rows.find((r) => r.rowId === rowMenu.single) ?? null}
          selectedCount={rowMenu.rowIds.length}
          canEdit={canEdit}
          onAction={chooseRowAction}
          onClose={closeRowMenu}
        />
      )}
      {columnMenu && (
        <FactoryStatusLedgerColumnMenu
          x={columnMenu.x}
          y={columnMenu.y}
          target={columnMenu.target}
          onAction={chooseColumnAction}
          onClose={closeColumnMenu}
        />
      )}
      {rows.length === 0 && (
        <p className="p-6 text-sm text-slate-500">{emptyMessage}</p>
      )}
    </div>
  );
}
