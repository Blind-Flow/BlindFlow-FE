// =============================================================================
// Job 입력 화면(jobs/new, jobs/[jobId]/edit) 키보드 칸 이동
// - Order info: 방향키 = 화면 위치 기준 가장 가까운 칸, Enter / Shift+Enter = 다음 / 이전 칸
// - 아이템 그리드: useGridRangeSelection.handleGridKeyDown이 아래 caret 판정 함수를 사용
// 계산 부분(가까운 칸 고르기, caret 판정)은 순수 함수로 두고 테스트한다.
// =============================================================================

import type { KeyboardEvent } from "react";

export type NavDirection = "up" | "down" | "left" | "right";

export interface NavRect {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

const ARROW_DIRECTIONS: Record<string, NavDirection> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

export function arrowDirection(key: string): NavDirection | null {
  return ARROW_DIRECTIONS[key] ?? null;
}

/** 배치 오차(테두리·소수점 픽셀) 허용치 */
const EDGE_TOLERANCE = 2;

/** 두 구간 [a1,a2], [b1,b2] 사이 간격. 겹치면 0 */
function gap(a1: number, a2: number, b1: number, b2: number): number {
  if (b1 > a2) return b1 - a2;
  if (a1 > b2) return a1 - b2;
  return 0;
}

/**
 * current 기준으로 dir 방향에 있는 후보 중 가장 가까운 칸의 index. 없으면 -1.
 * 점수 = 진행 방향 거리 + 교차 방향 어긋남 × 3 (같은 줄·같은 열에 있는 칸을 우선).
 * 동점이면 중심 간 거리가 짧은 칸.
 */
export function pickNearestInDirection(
  current: NavRect,
  candidates: NavRect[],
  dir: NavDirection
): number {
  const cx = (current.left + current.right) / 2;
  const cy = (current.top + current.bottom) / 2;
  let best = -1;
  let bestScore = Infinity;
  let bestCenterDist = Infinity;

  candidates.forEach((c, i) => {
    let primary: number;
    let cross: number;
    switch (dir) {
      case "down":
        if (c.top < current.bottom - EDGE_TOLERANCE) return;
        primary = Math.max(0, c.top - current.bottom);
        cross = gap(current.left, current.right, c.left, c.right);
        break;
      case "up":
        if (c.bottom > current.top + EDGE_TOLERANCE) return;
        primary = Math.max(0, current.top - c.bottom);
        cross = gap(current.left, current.right, c.left, c.right);
        break;
      case "right":
        if (c.left < current.right - EDGE_TOLERANCE) return;
        primary = Math.max(0, c.left - current.right);
        cross = gap(current.top, current.bottom, c.top, c.bottom);
        break;
      case "left":
        if (c.right > current.left + EDGE_TOLERANCE) return;
        primary = Math.max(0, current.left - c.right);
        cross = gap(current.top, current.bottom, c.top, c.bottom);
        break;
    }
    const score = primary + cross * 3;
    const centerDist = Math.hypot(
      (c.left + c.right) / 2 - cx,
      (c.top + c.bottom) / 2 - cy
    );
    if (score < bestScore || (score === bestScore && centerDist < bestCenterDist)) {
      best = i;
      bestScore = score;
      bestCenterDist = centerDist;
    }
  });
  return best;
}

/**
 * 한 줄 글자칸에서 ←/→로 옆 칸으로 나가도 되는지.
 * - ←: caret이 맨 앞(선택 없음)이거나 전체 선택 상태
 * - →: caret이 맨 끝(선택 없음)이거나 전체 선택 상태
 * 빈 칸은 둘 다 해당. selection을 못 읽는 칸(null)은 나가도 됨.
 */
export function textCaretAllowsLeave(
  dir: "left" | "right",
  value: string,
  selectionStart: number | null,
  selectionEnd: number | null
): boolean {
  if (selectionStart == null || selectionEnd == null) return true;
  const len = value.length;
  const collapsed = selectionStart === selectionEnd;
  const allSelected = selectionStart === 0 && selectionEnd === len;
  if (dir === "left") return selectionStart === 0 && (collapsed || allSelected);
  return selectionEnd === len && (collapsed || allSelected);
}

/**
 * 여러 줄 칸(textarea)에서 ↑/↓로 나가도 되는지 — 첫 줄에서 ↑, 마지막 줄에서 ↓.
 * 줄 = 줄바꿈 기준(자동 줄넘김은 고려하지 않음).
 */
export function textareaCaretAllowsLeave(
  dir: "up" | "down",
  value: string,
  selectionStart: number,
  selectionEnd: number
): boolean {
  if (dir === "up") return !value.slice(0, selectionStart).includes("\n");
  return !value.slice(selectionEnd).includes("\n");
}

// -----------------------------------------------------------------------------
// DOM: Order info 칸 이동
// -----------------------------------------------------------------------------

/** 이동 대상 칸. SearchableSelect 트리거는 aria-haspopup="listbox" 버튼 */
const FIELD_SELECTOR = [
  "input:not([type=hidden]):not([type=file]):not([type=checkbox]):not([type=radio])",
  "select",
  "textarea",
  'button[aria-haspopup="listbox"]',
].join(",");

/** 이동 대상에서 빼는 표시 (예: SearchableSelect 안의 검색칸) */
export const NAV_SKIP_ATTR = "data-field-nav-skip";

function isNavigableField(el: HTMLElement): boolean {
  if (el.closest(`[${NAV_SKIP_ATTR}]`)) return false;
  if ((el as HTMLInputElement).disabled) return false;
  if ((el as HTMLInputElement).readOnly) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

function collectFields(scope: HTMLElement): HTMLElement[] {
  return Array.from(scope.querySelectorAll<HTMLElement>(FIELD_SELECTOR)).filter(
    isNavigableField
  );
}

function focusField(el: HTMLElement) {
  el.focus();
  if (
    el instanceof HTMLInputElement &&
    el.type !== "date" &&
    el.type !== "number"
  ) {
    el.select();
  }
}

/** 이 칸에서 dir 방향키를 칸 이동으로 쓸지 (false면 칸 자체 동작) */
function arrowLeavesField(el: HTMLElement, dir: NavDirection): boolean {
  if (el instanceof HTMLTextAreaElement) {
    if (dir === "left" || dir === "right") return false;
    return textareaCaretAllowsLeave(dir, el.value, el.selectionStart, el.selectionEnd);
  }
  if (el instanceof HTMLInputElement) {
    if (el.type === "date") return dir === "up" || dir === "down";
    if (dir === "up" || dir === "down") return true;
    let start: number | null = null;
    let end: number | null = null;
    try {
      start = el.selectionStart;
      end = el.selectionEnd;
    } catch {
      // selection 미지원 type
    }
    return textCaretAllowsLeave(dir, el.value, start, end);
  }
  // select, SearchableSelect 트리거
  return true;
}

/**
 * Order info 영역 컨테이너의 onKeyDown에 연결.
 * 칸 자체가 이미 처리한 키(defaultPrevented: 열린 검색 목록 등)는 건드리지 않는다.
 */
export function handleFieldNavKeyDown(e: KeyboardEvent<HTMLElement>) {
  if (e.defaultPrevented || e.nativeEvent.isComposing) return;
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const target = e.target as HTMLElement;
  if (!target.matches?.(FIELD_SELECTOR) || !isNavigableField(target)) return;
  const scope = e.currentTarget;

  if (e.key === "Enter") {
    // 여러 줄 칸은 줄바꿈, 목록 버튼(SearchableSelect)은 목록 열기
    if (target instanceof HTMLTextAreaElement) return;
    if (target instanceof HTMLButtonElement) return;
    e.preventDefault(); // Edit 페이지 form 제출 방지
    const fields = collectFields(scope);
    const idx = fields.indexOf(target);
    const next = fields[idx + (e.shiftKey ? -1 : 1)];
    if (next) focusField(next);
    return;
  }

  if (e.shiftKey) return; // Shift+방향키 = 글자 선택
  const dir = arrowDirection(e.key);
  if (!dir || !arrowLeavesField(target, dir)) return;

  // 칸 자체 동작(드롭다운 값 변경, 날짜 증감)은 막고 이동만
  e.preventDefault();
  const fields = collectFields(scope).filter((f) => f !== target);
  const idx = pickNearestInDirection(
    target.getBoundingClientRect(),
    fields.map((f) => f.getBoundingClientRect()),
    dir
  );
  if (idx >= 0) focusField(fields[idx]);
}
