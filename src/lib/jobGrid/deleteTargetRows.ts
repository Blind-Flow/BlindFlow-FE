// =============================================================================
// Job 아이템 그리드(jobs/new, jobs/[jobId]/edit) "Delete selected" 대상 행
// 우선순위: 행 번호로 고른 행 → 드래그한 셀 범위에 걸친 행 → 마지막으로 커서가 있던 칸의 행
// =============================================================================

export interface DeleteTargetInput {
  /** 행 번호(# 열)로 고른 행 index */
  selectedRows: number[];
  /** 드래그로 잡은 셀 범위(행 범위만 사용) */
  rangeRect: { top: number; bottom: number } | null;
  /** 마지막으로 커서가 있던 칸의 행 index (없으면 null) */
  activeRow: number | null;
  rowCount: number;
}

export function resolveDeleteTargetRows({
  selectedRows,
  rangeRect,
  activeRow,
  rowCount,
}: DeleteTargetInput): number[] {
  const valid = (i: number) => i >= 0 && i < rowCount;
  if (selectedRows.length > 0) {
    return [...new Set(selectedRows.filter(valid))].sort((a, b) => a - b);
  }
  if (rangeRect) {
    const rows: number[] = [];
    for (let r = rangeRect.top; r <= rangeRect.bottom; r++) {
      if (valid(r)) rows.push(r);
    }
    return rows;
  }
  if (activeRow != null && valid(activeRow)) return [activeRow];
  return [];
}

/** 버튼 표시용: "row 3" / "rows 2–5" / "3 rows" (화면 행 번호 = index + 1) */
export function formatDeleteTargetLabel(rows: number[]): string | null {
  if (rows.length === 0) return null;
  if (rows.length === 1) return `row ${rows[0] + 1}`;
  const sorted = [...rows].sort((a, b) => a - b);
  const contiguous = sorted.every((r, i) => i === 0 || r === sorted[i - 1] + 1);
  return contiguous
    ? `rows ${sorted[0] + 1}–${sorted[sorted.length - 1] + 1}`
    : `${sorted.length} rows`;
}
