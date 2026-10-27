// =============================================================================
// 장부 표 셀 이동 (#358 F2) — 엑셀식 키보드 이동 계산(순수 함수)
// 위치는 화면 표시 순서 기준 인덱스(row = 필터 후 행 순서, col = 보이는 컬럼 순서)
// =============================================================================

export interface CellPosition {
  row: number;
  col: number;
}

export interface GridBounds {
  rowCount: number;
  colCount: number;
  /** PageUp/PageDown 한 번에 움직일 행 수(화면에 보이는 행 수 정도) */
  pageRows: number;
}

export interface NavigationKey {
  key: string;
  shiftKey: boolean;
  ctrlKey: boolean; // Mac은 metaKey도 여기로
}

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max);

/**
 * 키 하나로 옮겨 갈 셀. 이동 키가 아니면 null(브라우저 기본 동작 그대로).
 * - 방향키: 한 칸 / Ctrl+방향키: 그 방향 끝
 * - Tab / Shift+Tab: 오른쪽 / 왼쪽(행 끝에서 멈춤 — 다음 행으로 넘어가지 않음)
 * - Home / End: 행 처음 / 끝, Ctrl+Home / Ctrl+End: 표 처음 / 마지막 셀
 * - PageUp / PageDown: 한 화면만큼
 * Enter는 편집 시작(작업 3)이라 여기서 다루지 않는다.
 */
export function nextCellPosition(
  current: CellPosition,
  input: NavigationKey,
  bounds: GridBounds
): CellPosition | null {
  const lastRow = bounds.rowCount - 1;
  const lastCol = bounds.colCount - 1;
  if (lastRow < 0 || lastCol < 0) return null;
  const { row, col } = current;
  const page = Math.max(1, bounds.pageRows);

  let next: CellPosition;
  switch (input.key) {
    case "ArrowUp":
      next = { row: input.ctrlKey ? 0 : row - 1, col };
      break;
    case "ArrowDown":
      next = { row: input.ctrlKey ? lastRow : row + 1, col };
      break;
    case "ArrowLeft":
      next = { row, col: input.ctrlKey ? 0 : col - 1 };
      break;
    case "ArrowRight":
      next = { row, col: input.ctrlKey ? lastCol : col + 1 };
      break;
    case "Tab":
      next = { row, col: input.shiftKey ? col - 1 : col + 1 };
      break;
    case "Home":
      next = input.ctrlKey ? { row: 0, col: 0 } : { row, col: 0 };
      break;
    case "End":
      next = input.ctrlKey ? { row: lastRow, col: lastCol } : { row, col: lastCol };
      break;
    case "PageUp":
      next = { row: row - page, col };
      break;
    case "PageDown":
      next = { row: row + page, col };
      break;
    default:
      return null;
  }
  return { row: clamp(next.row, lastRow), col: clamp(next.col, lastCol) };
}

/**
 * 셀을 스크롤 영역 안에 보이게 할 스크롤 값(한 축). 이미 보이면 그대로 돌려준다.
 * start/end = 콘텐츠 기준 셀 위치, scroll = 지금 스크롤 값, viewport = 보이는 길이,
 * stickyBefore = 앞쪽을 가리는 고정 영역 길이(세로 = 헤더 2줄, 가로 = 행 번호 + 틀 고정 컬럼).
 */
export function scrollToReveal(
  start: number,
  end: number,
  scroll: number,
  viewport: number,
  stickyBefore: number
): number {
  if (start - stickyBefore < scroll) return Math.max(0, start - stickyBefore);
  if (end > scroll + viewport) return end - viewport;
  return scroll;
}
