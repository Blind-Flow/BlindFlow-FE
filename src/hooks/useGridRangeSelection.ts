import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent } from "react";
import { textCaretAllowsLeave } from "@/lib/keyboardNav/fieldNavigation";

/**
 * Excel-style rectangular cell range selection for the Job item grids
 * (jobs/new, jobs/[jobId]/edit).
 *
 * - 셀 하나 안에서의 드래그는 브라우저 기본(글자 선택) 그대로 두고,
 *   드래그가 다른 셀로 넘어가는 순간부터 범위 선택으로 전환한다.
 * - Shift+클릭: 마지막으로 포커스/클릭한 셀부터 클릭한 셀까지 범위 지정.
 * - 선택 상태만 관리한다. 값 지우기/되돌리기는 데이터 구조가 다른 각 페이지가 처리.
 * - 셀 입력칸 키보드 이동: ↑↓·Enter(아래)·Shift+Enter(위)는 항상 행 이동,
 *   ←→는 caret이 글자 끝에 있거나 전체 선택일 때만 옆 칸. 옮긴 칸은 전체 선택(바로 치면 덮어쓰기).
 *   셀 input에 getCellInputProps(row, col)를 붙여야 동작한다.
 */

export type GridCell = { row: number; col: number };

export type GridRangeRect = {
  top: number;
  bottom: number;
  left: number;
  right: number;
};

type GridKey = string | number;

type RangeState<K extends GridKey> = {
  key: K;
  anchor: GridCell;
  focus: GridCell;
};

/** 그리드 컨테이너 표시용 data 속성 (바깥 클릭 판정, 포커스 이동에 사용) */
const CONTAINER_ATTR = "data-grid-range-container";
/** 이 표시가 붙은 요소(예: Delete selected 버튼)를 눌러도 범위를 해제하지 않음 */
const RANGE_KEEP_ATTR = "data-grid-range-keep";

function isSameCell(a: GridCell, b: GridCell): boolean {
  return a.row === b.row && a.col === b.col;
}

function toRect(anchor: GridCell, focus: GridCell): GridRangeRect {
  return {
    top: Math.min(anchor.row, focus.row),
    bottom: Math.max(anchor.row, focus.row),
    left: Math.min(anchor.col, focus.col),
    right: Math.max(anchor.col, focus.col),
  };
}

function focusContainerOf(el: Element | null) {
  const container = el?.closest<HTMLElement>(`[${CONTAINER_ATTR}]`);
  container?.focus({ preventScroll: true });
}

const CELL_ROW_ATTR = "data-grid-row";
const CELL_COL_ATTR = "data-grid-col";

/** 셀 input에 붙일 위치 표시 (키보드 이동 대상 찾기) */
function getCellInputProps(row: number, col: number) {
  return { [CELL_ROW_ATTR]: row, [CELL_COL_ATTR]: col } as const;
}

/** 셀 input에서 이동 키면 다음 셀로 포커스하고 true. 그 외 false(입력칸 기본 동작). */
function navigateCellInput(e: KeyboardEvent<HTMLElement>): boolean {
  const target = e.target;
  if (!(target instanceof HTMLInputElement)) return false;
  const rowAttr = target.getAttribute(CELL_ROW_ATTR);
  const colAttr = target.getAttribute(CELL_COL_ATTR);
  if (rowAttr == null || colAttr == null) return false;
  if (e.nativeEvent.isComposing || e.altKey || e.ctrlKey || e.metaKey) {
    return false;
  }

  let dRow = 0;
  let dCol = 0;
  if (e.key === "Enter") {
    dRow = e.shiftKey ? -1 : 1;
  } else if (e.shiftKey) {
    return false; // Shift+방향키 = 글자 선택
  } else if (e.key === "ArrowUp") {
    dRow = -1;
  } else if (e.key === "ArrowDown") {
    dRow = 1;
  } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    const dir = e.key === "ArrowLeft" ? "left" : "right";
    if (
      !textCaretAllowsLeave(
        dir,
        target.value,
        target.selectionStart,
        target.selectionEnd
      )
    ) {
      return false;
    }
    dCol = dir === "left" ? -1 : 1;
  } else {
    return false;
  }

  // 가장자리에서도 기본 동작(Edit 페이지 form 제출 등)은 막는다
  e.preventDefault();
  const row = Number(rowAttr) + dRow;
  const col = Number(colAttr) + dCol;
  const next = e.currentTarget.querySelector<HTMLInputElement>(
    `input[${CELL_ROW_ATTR}="${row}"][${CELL_COL_ATTR}="${col}"]`
  );
  if (next && !next.disabled) {
    next.focus();
    next.select();
  }
  return true;
}

function isTextEditingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

export interface GridKeyDownHandlers {
  /** 셀 범위가 잡혀 있을 때 Delete/Backspace */
  onClearRange: (rect: GridRangeRect) => void;
  /** 셀 범위 없이 행 선택만 있을 때 Delete/Backspace. 처리했으면 true */
  onClearSelectedRows?: () => boolean;
  /** Ctrl/Cmd+Z. 되돌렸으면 true (false면 브라우저 기본 동작) */
  onUndo?: () => boolean;
}

export interface UseGridRangeSelectionOptions<K extends GridKey> {
  /** 드래그/Shift+클릭으로 셀 범위가 새로 잡힐 때 (예: 행 선택 해제) */
  onRangeStart?: (key: K) => void;
}

export function useGridRangeSelection<K extends GridKey>(
  options?: UseGridRangeSelectionOptions<K>
) {
  const onRangeStart = options?.onRangeStart;
  const [range, setRangeState] = useState<RangeState<K> | null>(null);
  const [dragging, setDragging] = useState(false);
  // 이벤트 핸들러에서 최신 범위를 동기적으로 읽기 위한 사본
  const rangeRef = useRef<RangeState<K> | null>(null);
  const dragRef = useRef<{ key: K; anchor: GridCell } | null>(null);
  const lastCellRef = useRef<{ key: K; cell: GridCell } | null>(null);

  const setRange = useCallback((next: RangeState<K> | null) => {
    rangeRef.current = next;
    setRangeState(next);
  }, []);

  const clearRange = useCallback(() => {
    setRange(null);
  }, [setRange]);

  // 드래그 종료
  useEffect(() => {
    if (!dragging) return;
    const handleUp = () => {
      dragRef.current = null;
      setDragging(false);
    };
    window.addEventListener("mouseup", handleUp);
    return () => window.removeEventListener("mouseup", handleUp);
  }, [dragging]);

  // 그리드 바깥 클릭 시 범위 해제
  useEffect(() => {
    if (!range) return;
    const handleDown = (e: globalThis.MouseEvent) => {
      const target = e.target as Element | null;
      if (target?.closest?.(`[${CONTAINER_ATTR}]`)) return;
      if (target?.closest?.(`[${RANGE_KEEP_ATTR}]`)) return;
      setRange(null);
    };
    document.addEventListener("mousedown", handleDown);
    return () => document.removeEventListener("mousedown", handleDown);
  }, [range, setRange]);

  const getCellHandlers = useCallback(
    (key: K, row: number, col: number) => ({
      onMouseDown: (e: MouseEvent<HTMLElement>) => {
        if (e.button !== 0) return;
        const cell = { row, col };
        const last = lastCellRef.current;
        if (e.shiftKey && last && last.key === key) {
          // 입력칸 포커스/글자 선택을 막고 범위만 지정
          e.preventDefault();
          if (!isSameCell(last.cell, cell)) {
            setRange({ key, anchor: last.cell, focus: cell });
            onRangeStart?.(key);
            if (document.activeElement instanceof HTMLElement) {
              document.activeElement.blur();
            }
            focusContainerOf(e.currentTarget);
          }
          return;
        }
        dragRef.current = { key, anchor: cell };
        lastCellRef.current = { key, cell };
        setDragging(true);
        setRange(null);
      },
      onMouseEnter: (e: MouseEvent<HTMLElement>) => {
        const drag = dragRef.current;
        if (!drag || drag.key !== key) return;
        const cell = { row, col };
        const prev = rangeRef.current;
        // 드래그가 시작 셀 밖으로 나가야 범위 선택으로 전환
        if (!prev && isSameCell(drag.anchor, cell)) return;
        if (!prev) {
          onRangeStart?.(key);
          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
          }
          focusContainerOf(e.currentTarget);
        }
        setRange({ key, anchor: drag.anchor, focus: cell });
        window.getSelection()?.removeAllRanges();
      },
      onFocusCapture: () => {
        lastCellRef.current = { key, cell: { row, col } };
      },
    }),
    [onRangeStart, setRange]
  );

  const getRangeRect = useCallback(
    (key: K): GridRangeRect | null => {
      if (!range || range.key !== key) return null;
      if (isSameCell(range.anchor, range.focus)) return null;
      return toRect(range.anchor, range.focus);
    },
    [range]
  );

  const isCellInRange = useCallback(
    (key: K, row: number, col: number): boolean => {
      const rect = getRangeRect(key);
      if (!rect) return false;
      return (
        row >= rect.top &&
        row <= rect.bottom &&
        col >= rect.left &&
        col <= rect.right
      );
    },
    [getRangeRect]
  );

  /** 범위 드래그 중인 그리드인지 (테이블에 select-none 적용용) */
  const isRangeDragging = useCallback(
    (key: K): boolean => dragging && range?.key === key,
    [dragging, range]
  );

  /** 그리드 컨테이너에 붙일 속성 */
  const containerProps = { [CONTAINER_ATTR]: "", tabIndex: 0 } as const;
  /** 그리드 밖 버튼 중 범위를 읽어야 하는 버튼에 붙일 속성 */
  const rangeKeepProps = { [RANGE_KEEP_ATTR]: "" } as const;

  const handleGridKeyDown = useCallback(
    (key: K, e: KeyboardEvent<HTMLElement>, handlers: GridKeyDownHandlers) => {
      if (navigateCellInput(e)) return;
      if (isTextEditingTarget(e.target)) return;

      if (e.key === "Delete" || e.key === "Backspace") {
        const rect = getRangeRect(key);
        if (rect) {
          e.preventDefault();
          handlers.onClearRange(rect);
          return;
        }
        if (handlers.onClearSelectedRows?.()) {
          e.preventDefault();
        }
        return;
      }

      if (
        (e.ctrlKey || e.metaKey) &&
        !e.shiftKey &&
        e.key.toLowerCase() === "z"
      ) {
        if (handlers.onUndo?.()) {
          e.preventDefault();
        }
      }
    },
    [getRangeRect]
  );

  return {
    getCellHandlers,
    getCellInputProps,
    getRangeRect,
    isCellInRange,
    isRangeDragging,
    clearRange,
    containerProps,
    rangeKeepProps,
    handleGridKeyDown,
    /** 행 헤더 클릭 등에서 그리드 컨테이너로 포커스를 옮길 때 사용 */
    focusContainerOf,
  };
}
