"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ClipboardEvent, CSSProperties, KeyboardEvent, MouseEvent, RefObject, SetStateAction } from "react";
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
import {
  cellCopyText,
  isInAnyRect,
  isInRect,
  isMultiCellRect,
  isRangeExtendKey,
  isRowInRects,
  rangeRect,
  rangeToTsv,
  removeRowFromRanges,
  resolveRange,
  resolveRects,
  rowIdsInRects,
  singleCellRange,
} from "@/lib/factoryStatusLedger/cellRange";
import type { CellIds, CellRangeIds, RangeRect } from "@/lib/factoryStatusLedger/cellRange";
import { changesByRow, planRangeClear, planRangePaste } from "@/lib/factoryStatusLedger/rangeWrite";
import type { RangeWritePlan } from "@/lib/factoryStatusLedger/rangeWrite";
import { parseClipboardTable } from "@/lib/factoryStatusLedger/pasteRows";
import { canInsertColumn } from "@/lib/factoryStatusLedger/columnManagement";
import type { CellPosition } from "@/lib/factoryStatusLedger/cellNavigation";
import { formatLedgerDate } from "@/lib/factoryStatusLedger/dates";
import { LEDGER_STATUS_LABELS, ledgerRowColor } from "@/lib/factoryStatusLedger/rowColor";
import { isNoteLockedCell, NOTE_LOCKED_MESSAGE, startsClientGroup } from "@/lib/factoryStatusLedger/noteRows";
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

// 글자 15px(엑셀 Aptos Narrow 11pt ≈ 15px, 2026-10-29 12px에서 키움 — 보고 조정). 행 높이 = 줄 높이 20 + 위아래 4
const HEADER_ROW_HEIGHT = 30;
const BODY_ROW_HEIGHT = 28;
// 맨 왼쪽 행 번호 칸(엑셀 행 머리글처럼 항상 고정). 화면 표시 순서 기준 1..N — 저장 값 아님
const ROW_NUMBER_WIDTH = 44;
// 화면 밖 위·아래로 미리 그려 둘 행 수(빠른 스크롤 때 빈 칸 방지)
const OVERSCAN_ROWS = 20;
// 표 아래 여백 — 컨테이너 높이 = 창 높이 - 표 시작 위치 - 이 값
const BOTTOM_GAP = 16;

// border-separate라야 sticky 셀에도 격자선이 남는다(collapse면 스크롤 중 선이 사라짐)
// 칸 테두리 = 엑셀처럼 검정(thin), 그룹 경계·틀 고정 경계 = 2px(엑셀 medium)
const CELL_BORDER = "border-b border-r border-black";
// Client 경계 띠(엑셀 WIP의 노란 빈 행 대신) — 높이는 행 하나와 같게(2026-10-29), 행 번호·선택 계산을 건드리지 않게
// 진짜 행이 아니라 그룹 첫 행 칸의 위쪽(padding)에 배경으로 칠한다(띠를 클릭하면 그 아래 행 칸이 선택됨).
// 위 테두리로 그리면 세로 테두리와 모서리가 대각선으로 맞물려 띠 구간 세로선이 흐려지므로 배경 + 아래 검은 선 1px로.
// 칸 세로선은 칸 테두리가 그대로 위까지 이어지고, 띠 위쪽 선은 윗 행의 아래 테두리.
const CLIENT_BAND_COLOR = "#FFFF00";
const CLIENT_BAND_LAYERS =
  `linear-gradient(#000, #000) 0 ${BODY_ROW_HEIGHT - 1}px / 100% 1px no-repeat, ` +
  `linear-gradient(${CLIENT_BAND_COLOR}, ${CLIENT_BAND_COLOR}) 0 0 / 100% ${BODY_ROW_HEIGHT - 1}px no-repeat`;
// 띠 아래 칸 내용의 위 여백 = 띠 높이 + 기본 여백(py-[4px])
const CLIENT_BAND_PADDING_TOP = BODY_ROW_HEIGHT + 4;
// 틀 고정 경계선 — 엑셀의 고정선처럼 굵게
const FROZEN_EDGE = "border-r-2 border-r-black";
const GROUP_EDGE = "border-r-2 border-r-black";
// 선택 셀(범위 시작 셀) 표시 — 배경(행 색)을 덮지 않게 안쪽 굵은 테두리로
const SELECTED_CELL_SHADOW = "inset 0 0 0 2px #0b57d0";
// 범위 표시 — 엑셀처럼 옅은 파란 덧칠(행 색 비침, 시작 셀 제외) + 범위 바깥 테두리
// 0.16 → 0.26(2026-11-03, 사용자 — 행 색 위에서 옅어 잘 안 보임)
const RANGE_TINT = "linear-gradient(rgba(11, 87, 208, 0.26), rgba(11, 87, 208, 0.26))";
const RANGE_EDGE = "#0b57d0";

type EditingCell = CellIds & { initialText: string; mode: CellEditMode };

const MOVE_KEYS: Record<CellMove, string> = {
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
};

// 지우지 않고 둔 기존 값(날짜 아님·목록에 없음) 표시 — 엑셀 오류 표시처럼 칸 왼쪽 위 작은 삼각형
const WARNING_MARK =
  "pointer-events-none absolute left-0 top-0 h-0 w-0 border-r-[7px] border-t-[7px] border-r-transparent border-t-orange-500";

// 드래그가 표 가장자리 밖으로 나가면 자동 스크롤 — 벗어난 거리에 비례(프레임당 px)
const autoScrollStep = (distance: number) => Math.min(40, Math.max(4, distance / 3));
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

// 드래그 중 상태(window 이벤트에서 읽음). lastKey = 마지막으로 반영한 끝 셀, moved = 시작 셀 밖으로 나간 적 있음
type DragState = {
  mode: "cell" | "row";
  anchor: CellIds;
  pointer: { x: number; y: number } | null;
  lastKey: string;
  moved: boolean;
};
/** View → 표 조작(F7-2 작업 5) */
export interface LedgerTableHandle {
  /** 표로 키보드 포커스(창·메뉴를 닫은 뒤 방향키가 바로 먹게) */
  focus: () => void;
  /** 선택 범위의 맨 아래 행 id — [Add rows] 새 행을 그 아래에 넣는다. 선택 없음 = null */
  selectionBottomRowId: () => number | null;
}

const cellKey = (cell: CellIds) => `${cell.rowId}-${cell.columnId}`;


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
 * 셀 범위(F7-1, 엑셀식): 드래그(가장자리 밖이면 자동 스크롤)·Shift+클릭·Shift+방향키·Ctrl+A,
 * 행 번호 칸 클릭·드래그(Shift = 여러 행) = 행 전체. 읽기 전용도.
 * 우클릭 = 범위가 걸친 행 수 기준(1행 = 행 하나 메뉴, 2행 이상 = 여러 행 메뉴) → onRowAction.
 * 범위에서 타이핑·Enter·F2·클릭 = 시작 셀 하나로 줄이고 그 셀만. 범위 Ctrl+C = TSV(엑셀에 붙음).
 * 셀 하나 단위: Ctrl+C = 보이는 값 복사(읽기 전용도), 쓰기 권한자 Delete = 비우기·Backspace = 비우고 편집·Ctrl+V = 값 하나 붙이기.
 * 범위 Delete·Backspace = 일괄 비우기, 여러 칸·범위 Ctrl+V = 덮어쓰기 미리보기(F7-2, 필수·상태 칸 건너뜀). Ctrl+Z는 View(저장 기록을 들고 있음).
 * 메모 행(F8)은 하늘색, JOB# 칸만 편집 — 나머지 칸 편집 시도(타이핑·Enter·F2·더블클릭·Delete·Backspace·값 붙이기·상태 메뉴)는 토스트.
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
  onRangeChanges,
  onRowAction,
  onDuplicateRow,
  onColumnAction,
  onPastePreview,
  addedRowIds,
  handleRef,
  canAddNote = false,
  clientBands = false,
  draftNoteRowId,
  onDraftNoteSubmit,
  onDraftNoteCancel,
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
  /** 범위 쓰기(F7-2) — 행별 changes를 한 번에(일괄 PATCH, 전부 되거나 전부 안 됨) */
  onRangeChanges: (byRow: Map<number, FactoryStatusRowChanges>) => void;
  /** 행 메뉴(복제 제외). rowIds = 행 하나 또는 선택한 여러 행. 확인 창은 받는 쪽 */
  onRowAction: (action: RowMenuAction, rowIds: number[]) => void;
  /** 행 복제 → 새 행 id(실패 = null). 새 행을 선택해 둔다 */
  onDuplicateRow: (rowId: number) => Promise<number | null>;
  /** 헤더 메뉴(F3). 입력 창·저장은 받는 쪽 */
  onColumnAction?: (action: ColumnMenuAction, target: ColumnMenuTarget) => void;
  /** 덮어쓰기 붙여넣기(F7-2) — 여러 칸 클립보드 또는 값 하나를 범위에. 미리보기 창·저장은 받는 쪽 */
  onPastePreview: (plan: RangeWritePlan) => void;
  /** 방금 [Add rows]로 만든 행 — 행 번호 칸 표시, 바뀌면 첫 행으로 스크롤·선택 */
  addedRowIds?: ReadonlySet<number>;
  /** View가 표를 조작할 때(창 닫은 뒤 포커스 복귀, [Add rows] 넣을 자리) */
  handleRef?: RefObject<LedgerTableHandle | null>;
  /** 행 메뉴 "Add client note"(F8) — WIP 탭만 */
  canAddNote?: boolean;
  /** Client가 바뀌는 행 위에 노란 띠(F8) — WIP 탭만(Picked up은 픽업일 순이라 Client가 섞임) */
  clientBands?: boolean;
  /** 저장 전 빈 메모 행(F8, 음수 id) — 나타나면 그 JOB# 칸 입력을 바로 연다 */
  draftNoteRowId?: number;
  /** 빈 메모 행 글자 확정 → 저장 성공 여부(실패 = 입력칸 유지) */
  onDraftNoteSubmit?: (text: string) => Promise<boolean>;
  /** 빈 메모 행을 비운 채 나가기·Esc */
  onDraftNoteCancel?: () => void;
}) {
  const { pushToast } = useToast();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  // 선택 = 셀 범위(셀 하나도 범위). 화면 위치가 아니라 id로 기억한다(필터·저장 응답으로 순서가 바뀌어도 같은 셀).
  // range = 현재 범위(시작 셀·Shift 확장·편집 기준), extraRanges = Ctrl+클릭/드래그로 잡아 둔 나머지 범위(F7-3, 추가한 순서)
  const [range, setCurrentRange] = useState<CellRangeIds | null>(null);
  const [extraRanges, setExtraRanges] = useState<CellRangeIds[]>([]);
  // 일반 선택 변경(클릭·이동·Ctrl+A·필터 등) = 범위 하나로 — 나머지 범위는 버린다
  const setRange = (next: SetStateAction<CellRangeIds | null>) => {
    setCurrentRange(next);
    setExtraRanges([]);
  };
  // Ctrl+클릭/드래그 = 지금 범위를 나머지로 넘기고 새 범위가 현재 범위
  const addRange = (next: CellRangeIds) => {
    if (range) setExtraRanges((prev) => [...prev, range]);
    setCurrentRange(next);
  };
  const [editing, setEditing] = useState<EditingCell | null>(null);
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

  // 검색·필터가 바뀌면 맨 위로 + 범위는 시작 셀 하나로(F7-1 결정 3)
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    setRange((prev) => (prev ? singleCellRange(prev.anchor) : prev));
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
  const frozenEdge = (index: number) => (index === frozenCount - 1 ? FROZEN_EDGE : groupEdge(index));
  // 엑셀 Job Update처럼 컬럼 그룹(FABRIC…·HEADBOX… 등) 앞뒤를 굵게 — 다음 컬럼과 그룹이 다르고 둘 중 하나라도 그룹이 있으면
  const groupEdge = (index: number) => {
    const next = visible[index + 1];
    const current = visible[index];
    if (!next || !current) return "";
    return current.groupLabel !== next.groupLabel && (current.groupLabel !== null || next.groupLabel !== null) ? GROUP_EDGE : "";
  };

  // 범위의 지금 화면 위치. 시작 셀이 필터로 빠졌거나 컬럼이 숨겨졌으면 null, 반대쪽 끝만 빠지면 시작 셀 하나로
  const rowIds = rows.map((r) => r.rowId);
  const resolved = resolveRange(
    range,
    rowIds,
    visible.map((c) => c.columnId)
  );
  // position = 시작 셀(편집·이동·붙여넣기 기준), rect = 범위 사각형
  const position: CellPosition | null = resolved?.anchor ?? null;
  const rect = resolved ? rangeRect(resolved) : null;
  const multiRect = rect && isMultiCellRect(rect) ? rect : null;
  // 떨어진 다중 선택(F7-3): 나머지 범위의 지금 화면 사각형(시작 셀이 빠진 범위는 버림)
  const extraRects = resolveRects(
    extraRanges,
    rowIds,
    visible.map((c) => c.columnId)
  );
  const hasExtraRanges = extraRects.length > 0;
  // 선택 사각형 전부(나머지 + 현재, 셀 하나여도) — 우클릭 메뉴 대상 판정
  const selectionRects = rect ? [...extraRects, rect] : extraRects;
  // 덧칠할 사각형 = 나머지 범위 전부(셀 하나도) + 현재 범위(셀 하나보다 클 때)
  const tintRects = multiRect ? [...extraRects, multiRect] : extraRects;
  if (handleRef) {
    handleRef.current = {
      focus: () => scrollRef.current?.focus({ preventScroll: true }),
      selectionBottomRowId: () => (rect ? rows[rect.bottom]?.rowId ?? null : null),
    };
  }
  const isFullRow = (r: RangeRect) => r.left === 0 && r.right === visible.length - 1;
  const fullRowRects = tintRects.filter(isFullRow);

  const cellIdsAt = (target: CellPosition): CellIds => ({
    rowId: rows[target.row].rowId,
    columnId: visible[target.col].columnId,
  });

  const selectCell = (cell: CellIds) => setRange(singleCellRange(cell));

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
    selectCell(cellIdsAt(target));
    reveal(target);
  };

  // 범위 늘리기·줄이기 — 시작 셀은 그대로, 반대쪽 끝만 target으로(선택이 없으면 셀 하나). 나머지 범위는 유지(F7-3)
  const extendTo = (target: CellPosition) => {
    const focus = cellIdsAt(target);
    setCurrentRange(position ? { anchor: cellIdsAt(position), focus } : singleCellRange(focus));
    reveal(target);
  };

  // 행 전체(행 번호 칸) — fromRowId 행부터 toRowId 행까지, 컬럼은 처음부터 끝까지.
  // replace = 범위 하나로, extend = 현재 범위만 바꿈(Shift, 나머지 유지), add = 새 범위 추가(Ctrl, F7-3)
  const selectRows = (fromRowId: number, toRowId: number, mode: "replace" | "extend" | "add" = "replace") => {
    if (visible.length === 0) return;
    const next = {
      anchor: { rowId: fromRowId, columnId: visible[0].columnId },
      focus: { rowId: toRowId, columnId: visible[visible.length - 1].columnId },
    };
    if (mode === "add") addRange(next);
    else if (mode === "extend") setCurrentRange(next);
    else setRange(next);
  };

  /*
   * 드래그 범위 선택(F7-1 작업 3). 시작 = 셀·행 번호 mousedown, 이동·끝 = window 이벤트.
   * 끝 셀은 포인터 아래 칸(data-cell / data-row-id)으로 판정 — 가상 스크롤이라 index 대신 그려진 칸을 본다.
   * 포인터가 표 본문 밖(헤더 위·아래·틀 고정 왼쪽·오른쪽)이면 매 프레임 자동 스크롤하고, 끝 셀은 가장자리 칸으로.
   */
  const dragRef = useRef<DragState | null>(null);
  const [dragging, setDragging] = useState(false);
  // window 이벤트에서 최신 컬럼 배치를 읽기 위한 사본
  const layoutRef = useRef({ lastColumnId: 0, frozenRight: ROW_NUMBER_WIDTH });
  layoutRef.current = {
    lastColumnId: visible[visible.length - 1]?.columnId ?? 0,
    frozenRight: ROW_NUMBER_WIDTH + widths.slice(0, frozenCount).reduce((sum, w) => sum + w, 0),
  };

  const startDrag = (mode: DragState["mode"], anchor: CellIds, focus: CellIds) => {
    dragRef.current = { mode, anchor, pointer: null, lastKey: cellKey(focus), moved: false };
    setDragging(true);
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (!dragging || !el) return;
    let frame = 0;

    // 포인터 위치의 끝 셀. 본문 밖이면 가장자리 칸으로 당겨서 찾는다. 그려지지 않은 자리(spacer)면 null
    const targetAt = (drag: DragState, x: number, y: number): CellIds | null => {
      const box = el.getBoundingClientRect();
      const cy = clamp(y, box.top + HEADER_ROW_HEIGHT * 2 + 1, box.top + el.clientHeight - 1);
      if (drag.mode === "row") {
        const hit = document.elementFromPoint(box.left + ROW_NUMBER_WIDTH / 2, cy)?.closest<HTMLElement>("[data-row-id]");
        if (!hit || !el.contains(hit)) return null;
        return { rowId: Number(hit.dataset.rowId), columnId: layoutRef.current.lastColumnId };
      }
      const cx = clamp(x, box.left + ROW_NUMBER_WIDTH + 1, box.left + el.clientWidth - 1);
      const hit = document.elementFromPoint(cx, cy)?.closest<HTMLElement>("[data-cell]");
      if (!hit || !el.contains(hit) || !hit.dataset.cell) return null;
      const [rowId, columnId] = hit.dataset.cell.split("-").map(Number);
      return { rowId, columnId };
    };

    const tick = () => {
      const drag = dragRef.current;
      if (drag?.pointer) {
        const { x, y } = drag.pointer;
        const box = el.getBoundingClientRect();
        const bodyTop = box.top + HEADER_ROW_HEIGHT * 2;
        const bottom = box.top + el.clientHeight;
        if (y < bodyTop) el.scrollTop -= autoScrollStep(bodyTop - y);
        else if (y > bottom) el.scrollTop += autoScrollStep(y - bottom);
        if (drag.mode === "cell") {
          const frozenRight = box.left + layoutRef.current.frozenRight;
          const right = box.left + el.clientWidth;
          if (x < frozenRight && el.scrollLeft > 0) el.scrollLeft -= autoScrollStep(frozenRight - x);
          else if (x > right) el.scrollLeft += autoScrollStep(x - right);
        }
        const target = targetAt(drag, x, y);
        if (target && cellKey(target) !== drag.lastKey) {
          drag.lastKey = cellKey(target);
          drag.moved = true;
          // 현재 범위만 — Ctrl+드래그 중 나머지 범위는 그대로
          setCurrentRange({ anchor: drag.anchor, focus: target });
          window.getSelection()?.removeAllRanges();
        }
      }
      frame = requestAnimationFrame(tick);
    };

    const onMove = (e: globalThis.MouseEvent) => {
      if (dragRef.current) dragRef.current.pointer = { x: e.clientX, y: e.clientY };
    };
    const onUp = () => setDragging(false);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    window.addEventListener("blur", onUp);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("blur", onUp);
    };
  }, [dragging]);

  // 빈 메모 행(F8)이 생기면 그 JOB# 칸을 선택·스크롤하고 바로 입력(엑셀에서 행을 끼우고 적듯)
  useEffect(() => {
    if (draftNoteRowId === undefined) return;
    const row = rows.findIndex((r) => r.rowId === draftNoteRowId);
    const col = visible.findIndex((c) => c.systemField === "ORDER_NO");
    if (row < 0 || col < 0) return;
    selectAt({ row, col });
    setEditing({ rowId: draftNoteRowId, columnId: visible[col].columnId, mode: "replace", initialText: "" });
    // 새 빈 행이 생길 때만
  }, [draftNoteRowId]);

  // [Add rows] 저장 직후 — 새 행 덩어리의 첫 행을 선택하고 보이게
  useEffect(() => {
    if (!addedRowIds || addedRowIds.size === 0 || visible.length === 0) return;
    const first = rows.findIndex((r) => addedRowIds.has(r.rowId));
    if (first < 0) return;
    selectAt({ row: first, col: 0 });
    scrollRef.current?.focus({ preventScroll: true });
    // 새 등록 때만(행·컬럼 변경마다 다시 선택하지 않음)
  }, [addedRowIds]);

  const pageRows = () => {
    const el = scrollRef.current;
    return el ? Math.floor((el.clientHeight - HEADER_ROW_HEIGHT * 2) / BODY_ROW_HEIGHT) : 20;
  };

  // 메모 행 JOB# 외 칸 편집 시도 = 알림(조용히 무시하면 고장처럼 보임). 연타로 토스트가 쌓이지 않게 2초에 한 번
  const noteLockedToastAtRef = useRef(0);
  const rejectNoteLocked = (row: FactoryStatusLedgerRow, column: FactoryStatusColumn): boolean => {
    if (!isNoteLockedCell(row, column)) return false;
    const now = Date.now();
    if (now - noteLockedToastAtRef.current > 2000) {
      noteLockedToastAtRef.current = now;
      pushToast({ title: "Not editable", body: NOTE_LOCKED_MESSAGE, durationMs: 3000 });
    }
    return true;
  };

  const openStatusMenu = (row: FactoryStatusLedgerRow, column: FactoryStatusColumn, cell?: HTMLElement | null) => {
    if (!canEdit || rejectNoteLocked(row, column)) return;
    const target =
      cell ?? scrollRef.current?.querySelector<HTMLElement>(`[data-cell="${row.rowId}-${column.columnId}"]`);
    if (!target) return;
    // 범위가 잡혀 있어도 그 칸 하나로 — 여러 행 일괄 변경은 우클릭으로만
    selectCell({ rowId: row.rowId, columnId: column.columnId });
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

  // 범위가 걸친 행인지(화면 위치 기준)
  const rowInRect = (rowIndex: number) => rect !== null && rowIndex >= rect.top && rowIndex <= rect.bottom;

  // 행 번호 칸: 클릭 = 그 행 전체, Shift+클릭 = 시작 셀의 행부터 그 행까지 행 전체, 드래그 = 행 여러 개,
  // Ctrl+클릭/드래그 = 지금 선택에 행 범위 추가, 이미 선택된 행 Ctrl+클릭 = 그 행만 해제(F7-3).
  // 우클릭은 범위가 걸친 행이면 범위 유지(메뉴용), 아니면 그 행 전체를 선택한 뒤 메뉴
  const onRowNumberMouseDown = (row: FactoryStatusLedgerRow, rowIndex: number, e: MouseEvent) => {
    if (e.button === 2) {
      if (!isRowInRects(selectionRects, rowIndex)) selectRows(row.rowId, row.rowId);
      return;
    }
    if (e.button !== 0 || visible.length === 0) return;
    e.preventDefault(); // 글자 범위 선택 방지 — 대신 표로 포커스
    scrollRef.current?.focus({ preventScroll: true });
    const additive = (e.ctrlKey || e.metaKey) && !e.shiftKey;
    // Ctrl+클릭한 행이 이미 선택돼 보이면(덧칠된 범위가 걸침) = 그 행만 모든 범위에서 뺀다(F7-3, 드래그 시작 X).
    // 현재 범위가 셀 하나뿐인 행은 선택으로 안 침 — 그 행 셀을 클릭한 뒤 Ctrl+행 번호 = 행 추가
    if (additive && isRowInRects(tintRects, rowIndex)) {
      const remaining = removeRowFromRanges(
        range ? [...extraRanges, range] : extraRanges,
        row.rowId,
        rowIds,
        visible.map((c) => c.columnId)
      );
      const current = remaining.pop();
      if (!current) {
        // 다 빠지면 그 행 첫 칸 하나(선택이 0개일 수는 없음 — 엑셀과 같음)
        selectCell({ rowId: row.rowId, columnId: visible[0].columnId });
        return;
      }
      setExtraRanges(remaining);
      setCurrentRange(current);
      return;
    }
    const fromRowId = e.shiftKey && position ? rows[position.row].rowId : row.rowId;
    selectRows(fromRowId, row.rowId, additive ? "add" : e.shiftKey && position ? "extend" : "replace");
    startDrag(
      "row",
      { rowId: fromRowId, columnId: visible[0].columnId },
      { rowId: row.rowId, columnId: visible[visible.length - 1].columnId }
    );
  };

  // 우클릭: 어느 범위든 걸친 행이고 범위들이 걸친 행이 합쳐 2개 이상이면 여러 행 메뉴(대상 = 합집합, 장부 순서 — F7-3),
  // 아니면 그 행 하나. 범위 밖이면 mousedown에서 선택을 그 셀로 옮겼다(이 렌더의 사각형은 옮기기 전이라 밖으로 판정됨)
  const openRowMenu = (row: FactoryStatusLedgerRow, rowIndex: number, e: MouseEvent) => {
    e.preventDefault();
    if (editing) return;
    setStatusMenu(null);
    if (isRowInRects(selectionRects, rowIndex)) {
      const targetRowIds = rowIdsInRects(selectionRects, rowIds);
      if (targetRowIds.length > 1) {
        setRowMenu({ x: e.clientX, y: e.clientY, rowIds: targetRowIds, single: null });
        return;
      }
    }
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
      const columnId = range?.anchor.columnId ?? visible[0]?.columnId;
      void onDuplicateRow(menu.single).then((newRowId) => {
        if (newRowId !== null && columnId !== undefined) selectCell({ rowId: newRowId, columnId });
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

  // 셀 하나 = 보이는 값, 범위 = TSV(cellRange). 브라우저 기본 복사가 textarea 선택 글자를 가져간다
  const copyText = (text: string) => {
    const clip = clipboardRef.current;
    if (!clip) return;
    clip.value = text;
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
    if (rejectNoteLocked(row, column)) return;
    const result = resolveCellInput(column, "");
    if (result.ok === false) {
      pushToast({ title: "Not cleared", body: result.message, durationMs: 5000 });
      return;
    }
    onCellCommit(row.rowId, column, null);
  };

  // 범위 Delete(F7-2) — 확인 없이 바로(Ctrl+Z 1번). JOB#·DETAILS·상태 칸은 건너뛰고 알림
  const clearRange = (rect: RangeRect) => {
    const plan = planRangeClear(rect, rows, visible);
    if (plan.writes.length > 0) onRangeChanges(changesByRow(plan.writes));
    if (plan.skipped > 0) {
      pushToast({
        title: `${plan.skipped} ${plan.skipped === 1 ? "cell" : "cells"} skipped`,
        body: "JOB#, DETAILS and status can't be cleared.",
        durationMs: 5000,
      });
    }
  };

  // 여러 칸 클립보드·값 하나를 범위에 = 범위 왼쪽 위부터 덮어쓰기 → 미리보기 창(F7-2, 새 행은 [Add rows] 버튼으로만).
  // 값 하나를 셀 하나에 = 바로 붙이기(편집 중이 아닐 때). 드롭다운 칸은 목록에 없는 값도 그대로 저장(목록에 추가하지 않음 — 경고 표시)
  const onClipboardPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    e.preventDefault();
    scrollRef.current?.focus({ preventScroll: true });
    if (!canEdit) return;
    if (!position || !rect) {
      pushToast({ title: "Not pasted", body: "Select a cell to paste into.", durationMs: 5000 });
      return;
    }
    const raw = e.clipboardData.getData("text/plain");
    // 엑셀에서 셀 하나를 복사하면 끝에 줄바꿈이 붙는다
    const text = raw.replace(/\r?\n$/, "");
    if (/[\t\r\n]/.test(text) || multiRect) {
      const plan = planRangePaste(parseClipboardTable(raw, { keepBlankRows: true }), rect, rows, visible, optionLists);
      if (plan.writes.length === 0 && plan.errors.length === 0) {
        pushToast({
          title: "Nothing to change",
          body: plan.skipped > 0 ? `${plan.skipped} skipped (status, or empty JOB#/DETAILS).` : "The cells already have these values.",
          durationMs: 5000,
        });
        return;
      }
      onPastePreview(plan);
      return;
    }
    const row = rows[position.row];
    const column = visible[position.col];
    if (rejectNoteLocked(row, column)) return;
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

  // 범위가 잡혀 있어도 그 셀 하나로 줄이고 편집(F7-1 결정 1)
  const startEdit = (row: FactoryStatusLedgerRow, column: FactoryStatusColumn, mode: CellEditMode, typed?: string) => {
    if (!canEdit || !cellEditorKind(column) || rejectNoteLocked(row, column)) return;
    selectCell({ rowId: row.rowId, columnId: column.columnId });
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

  // 빈 메모 행 저장 중(Enter 뒤 blur가 한 번 더 저장하지 않게)·저장 끝난 빈 행 id
  const draftSavingRef = useRef(false);
  const draftDoneRef = useRef<number | null>(null);

  /** 빈 메모 행(F8) 확정 — 비었으면 없던 일, 글자가 있으면 저장될 때까지 입력칸을 열어 둔다(실패 = 그대로 고치기) */
  const commitDraftNote = (row: FactoryStatusLedgerRow, column: FactoryStatusColumn, text: string, fromBlur: boolean) => {
    if (draftDoneRef.current === row.rowId || draftSavingRef.current) return false;
    if (text.trim() === "") {
      draftDoneRef.current = row.rowId;
      setEditing(null);
      if (!fromBlur) scrollRef.current?.focus({ preventScroll: true });
      onDraftNoteCancel?.();
      return true;
    }
    const result = resolveCellInput(column, text);
    if (result.ok === false) {
      pushToast({ title: "Not saved", body: result.message, durationMs: 5000 });
      return false;
    }
    draftSavingRef.current = true;
    void (onDraftNoteSubmit?.(result.value ?? "") ?? Promise.resolve(false)).then((ok) => {
      draftSavingRef.current = false;
      if (!ok) return;
      draftDoneRef.current = row.rowId;
      setEditing(null);
      scrollRef.current?.focus({ preventScroll: true });
    });
    return false;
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
    if (row.rowId === draftNoteRowId) return commitDraftNote(row, column, text, fromBlur);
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
    // 떨어진 선택(F7-3)에서는 범위 쓰기·복사 X — 엑셀도 떨어진 범위 복사·붙여넣기는 오류
    const blocksMultiSelection =
      (ctrlKey && !e.shiftKey && (e.code === "KeyV" || e.code === "KeyC")) ||
      (canEdit && !ctrlKey && (e.key === "Delete" || e.key === "Backspace"));
    if (hasExtraRanges && blocksMultiSelection) {
      e.preventDefault();
      pushToast({
        title: "Not available with multiple selections",
        body: "Copy, paste and clear work on one range. Press Esc to keep only the current range.",
        durationMs: 4000,
      });
      return;
    }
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
    // Esc = 범위(떨어진 범위 포함)를 시작 셀 하나로
    if (e.key === "Escape" && (multiRect || hasExtraRanges) && range) {
      e.preventDefault();
      selectCell(range.anchor);
      return;
    }

    // Ctrl+A = 표 전체(보이는 행·컬럼). 시작 셀은 맨 왼쪽 위, 스크롤은 그대로
    if (ctrlKey && !e.shiftKey && e.code === "KeyA") {
      e.preventDefault();
      setRange({
        anchor: cellIdsAt({ row: 0, col: 0 }),
        focus: cellIdsAt({ row: rows.length - 1, col: visible.length - 1 }),
      });
      return;
    }

    // Ctrl+C도 e.code(한글 상태면 e.key가 "ㅊ"), 브라우저 기본 복사를 쓰므로 preventDefault 하지 않음
    if (ctrlKey && !e.shiftKey && e.code === "KeyC" && position) {
      copyText(
        multiRect
          ? rangeToTsv(multiRect, rows, visible)
          : cellCopyText(rows[position.row], visible[position.col])
      );
      return;
    }

    // Shift+방향키(Ctrl 포함)·Home/End·PageUp/Down = 범위의 반대쪽 끝을 옮김
    if (e.shiftKey && isRangeExtendKey(e.key) && resolved) {
      const next = nextCellPosition(
        resolved.focus,
        { key: e.key, shiftKey: false, ctrlKey },
        { rowCount: rows.length, colCount: visible.length, pageRows: pageRows() }
      );
      if (next) {
        e.preventDefault();
        extendTo(next);
      }
      return;
    }

    // 범위면 Backspace도 지우기(구글 시트처럼, Mac의 delete 키). 셀 하나면 아래대로 비우고 편집
    if (canEdit && (e.key === "Delete" || e.key === "Backspace") && multiRect) {
      e.preventDefault();
      clearRange(multiRect);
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

  // 범위 표시: 시작 셀 = 굵은 테두리(덧칠 없음), 범위 안 = 덧칠, 범위 가장자리 칸 = 그쪽 변에 파란 선.
  // 떨어진 나머지 범위(F7-3)도 같은 덧칠·파란 선(사용자 2026-11-03 — 덧칠만으론 구분이 안 됨). 굵은 시작 셀은 현재 범위만
  const cellDecoration = (rowIndex: number, colIndex: number, background: string) => {
    const isAnchor = position?.row === rowIndex && position.col === colIndex;
    // 시작 셀 굵은 테두리는 현재 범위가 셀 하나일 때만. 여러 칸 범위 안에서는 엑셀처럼 덧칠만 빠진 흰 칸(2026-11-03 —
    // 범위 테두리와 같은 2px라 상자가 겹쳐 보였음)
    const shadows: string[] = isAnchor && !multiRect ? [SELECTED_CELL_SHADOW] : [];
    for (const r of tintRects) {
      if (!isInRect(r, rowIndex, colIndex)) continue;
      if (rowIndex === r.top) shadows.push(`inset 0 2px 0 ${RANGE_EDGE}`);
      if (rowIndex === r.bottom) shadows.push(`inset 0 -2px 0 ${RANGE_EDGE}`);
      if (colIndex === r.left) shadows.push(`inset 2px 0 0 ${RANGE_EDGE}`);
      if (colIndex === r.right) shadows.push(`inset -2px 0 0 ${RANGE_EDGE}`);
    }
    if (!isAnchor && isInAnyRect(tintRects, rowIndex, colIndex)) background = `${RANGE_TINT}, ${background}`;
    return { background, boxShadow: shadows.length > 0 ? shadows.join(", ") : undefined };
  };

  const renderCell = (
    row: FactoryStatusLedgerRow,
    column: FactoryStatusColumn,
    index: number,
    rowIndex: number,
    rowBackground: string,
    bandTop: boolean
  ) => {
    const raw = cellRawValue(row, column);
    const isFrozen = index < frozenCount;
    // td height는 최소 높이로 동작 — 줄바꿈된 DETAILS가 있으면 그 행만 높아진다
    // 데이터 칸은 전부 굵게(이사님 장부 기본 서식). 행 번호 칸은 엑셀 머리글처럼 보통 굵기
    // 틀 고정 칸은 sticky라 그대로 경고 삼각형의 기준이 되고, 나머지는 relative
    const base = `${CELL_BORDER} ${frozenEdge(index)} ${isFrozen ? "" : "relative"} h-[28px] px-1.5 py-[4px] align-top font-bold leading-5`;
    const singleLine = `${base} overflow-hidden whitespace-nowrap text-ellipsis`;
    // 날짜(길이 고정)·상태(라벨 고정)만 한 줄, 나머지는 칸 안 줄바꿈
    const wrapping = !isDateColumn(column) && column.systemField !== "STATUS";
    const style: CSSProperties = { ...frozenStyle(index), ...cellDecoration(rowIndex, index, rowBackground) };
    if (bandTop) {
      style.background = `${CLIENT_BAND_LAYERS}, ${style.background}`;
      style.paddingTop = CLIENT_BAND_PADDING_TOP;
    }
    if (isFrozen) style.zIndex = 10;
    // 클릭 = 그 셀 하나, Shift+클릭 = 시작 셀부터 범위(나머지 범위 유지), Ctrl+클릭 = 범위 추가(F7-3),
    // 이어서 드래그 = 범위, 범위 안 우클릭 = 범위 유지(메뉴용). 포커스는 가장 가까운 focusable 조상(표 컨테이너)으로
    const onMouseDown = (e: MouseEvent) => {
      // 우클릭 선택 유지: 범위 안 칸(현재 범위가 셀 하나여도 — 마지막 Ctrl+클릭 칸). 떨어진 선택이면 선택된 행의 아무 칸이나
      // (메뉴 대상이 행이라 — 칸 하나만 Ctrl로 찍은 행도 그 행 어디서 우클릭하든 유지, 2026-11-03)
      if (e.button === 2) {
        if (isInAnyRect(selectionRects, rowIndex, index)) return;
        if (hasExtraRanges && isRowInRects(selectionRects, rowIndex)) return;
      }
      const cell = { rowId: row.rowId, columnId: column.columnId };
      if (e.button === 0 && (e.ctrlKey || e.metaKey) && !e.shiftKey) {
        e.preventDefault();
        scrollRef.current?.focus({ preventScroll: true });
        addRange(singleCellRange(cell));
        startDrag("cell", cell, cell);
        return;
      }
      if (e.button === 0 && e.shiftKey && position) {
        e.preventDefault(); // 글자 범위 선택 방지 — 대신 표로 포커스
        scrollRef.current?.focus({ preventScroll: true });
        const anchor = cellIdsAt(position);
        setCurrentRange({ anchor, focus: cell });
        startDrag("cell", anchor, cell);
        return;
      }
      selectCell(cell);
      if (e.button === 0) startDrag("cell", cell, cell);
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
            onCancel={() => {
              finishEdit(null, true);
              if (row.rowId === draftNoteRowId) onDraftNoteCancel?.();
            }}
            onEditList={
              onColumnAction &&
              (() => onColumnAction({ kind: "edit-list" }, columnTarget(column, visible.indexOf(column))))
            }
          />
        </td>
      );
    }

    const warning = canEdit ? cellValueWarning(row, column, optionLists) : null;
    // data-cell = 드래그 끝 셀 판정·상태 메뉴 위치 찾기용
    const handlers = {
      "data-cell": `${row.rowId}-${column.columnId}`,
      onMouseDown,
      onDoubleClick,
      onContextMenu: (e: MouseEvent) => openRowMenu(row, rowIndex, e),
    };

    if (column.systemField === "STATUS") {
      return (
        <td
          key={column.columnId}
          data-cell={`${row.rowId}-${column.columnId}`}
          className={`${singleLine} ${canEdit && !row.note ? "cursor-pointer" : ""}`}
          style={style}
          onMouseDown={onMouseDown}
          onContextMenu={handlers.onContextMenu}
          // 쓰기 권한자는 클릭 한 번으로 색 드롭다운(엑셀 채우기 색 고르듯). Shift·Ctrl+클릭·드래그(돌아와 놓아도)는 범위만.
          // 메모 행은 상태가 없는 빈 칸으로 보이므로 클릭은 선택만(알림 X)
          onClick={(e) => {
            const modified = e.shiftKey || e.ctrlKey || e.metaKey;
            if (!row.note && !modified && !dragRef.current?.moved) openStatusMenu(row, column, e.currentTarget);
          }}
        >
          {row.note ? null : LEDGER_STATUS_LABELS[row.status]}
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
      className={`relative z-0 overflow-auto rounded-md border border-slate-300 bg-white outline-none ${
        dragging ? "select-none" : ""
      }`}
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
        className="border-separate border-spacing-0 text-[15px] text-slate-900"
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
                  className={`${CELL_BORDER} ${frozenEdge(lastIndex)} ${group.groupLabel === null ? "border-b-2" : ""} group bg-slate-100 px-1.5 text-center font-semibold whitespace-nowrap`}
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
                      className={`${CELL_BORDER} ${frozenEdge(index)} border-b-2 group bg-slate-100 px-1.5 text-center font-semibold whitespace-nowrap`}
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
            const background = ledgerRowColor(row.status, row.hasInquiry, row.note) ?? "#FFFFFF";
            const inRange = rowInRect(rowIndex) || isRowInRects(extraRects, rowIndex);
            const inFullRowRange = isRowInRects(fullRowRects, rowIndex);
            const bandTop = clientBands && startsClientGroup(rows, rowIndex);
            return (
              <tr
                key={virtualRow.key}
                data-index={virtualRow.index}
                ref={virtualizer.measureElement}
                style={{ height: BODY_ROW_HEIGHT }}
              >
                <td
                  // 방금 [Add rows]로 만든 행은 선택 여부와 무관하게 초록(선택 색과 섞이면 헷갈림, 2026-10-29),
                  // 그 외 범위가 걸친 행은 엑셀 행 머리글처럼 진하게(행 전체 범위면 파랗게)
                  className={`${CELL_BORDER} ${frozenCount === 0 ? FROZEN_EDGE : ""} ${
                    addedRowIds?.has(row.rowId)
                      ? "bg-emerald-200 font-semibold text-emerald-900"
                      : inFullRowRange
                        ? "bg-[#0b57d0] text-white"
                        : inRange
                          ? "bg-slate-300 text-slate-900"
                          : "bg-slate-100 text-slate-500"
                  } cursor-pointer select-none px-1 py-[4px] text-right align-top text-[13px] leading-5 tabular-nums`}
                  style={{
                    position: "sticky",
                    left: 0,
                    zIndex: 10,
                    // 행 번호 칸 배경색은 class라 배경 이미지만 덧칠
                    ...(bandTop && {
                      backgroundImage: `linear-gradient(#000, #000), linear-gradient(${CLIENT_BAND_COLOR}, ${CLIENT_BAND_COLOR})`,
                      backgroundSize: `100% 1px, 100% ${BODY_ROW_HEIGHT - 1}px`,
                      backgroundPosition: `0 ${BODY_ROW_HEIGHT - 1}px, 0 0`,
                      backgroundRepeat: "no-repeat",
                      paddingTop: CLIENT_BAND_PADDING_TOP,
                    }),
                  }}
                  data-row-id={row.rowId}
                  onMouseDown={(e) => onRowNumberMouseDown(row, rowIndex, e)}
                  onContextMenu={(e) => openRowMenu(row, rowIndex, e)}
                >
                  {rowIndex + 1}
                </td>
                {visible.map((column, index) => renderCell(row, column, index, rowIndex, background, bandTop))}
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
          canAddNote={canAddNote}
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
