import type { FactoryStatusColumn, FactoryStatusLedgerRow } from "@/types/factoryStatusLedger";

// =============================================================================
// 메모 행(Client note, #358 F8 · BE #369) — 이사님 엑셀의 Client 단위 메모 줄.
// 칸 구조는 일반 행과 같고 글자는 JOB# 칸 하나뿐(나머지 칸은 비어 있고 편집 X), 행 색은 문의 하늘색 고정.
// BE는 메모 행의 JOB# 외 키를 값이 같아도 400(4017)으로 막으므로 FE가 보내기 전에 건너뛴다.
// =============================================================================

export const NOTE_LOCKED_MESSAGE = "Client notes only have JOB#.";

/** 메모 행의 JOB# 외 칸 — 편집·범위 쓰기 대상이 아님 */
export function isNoteLockedCell(row: FactoryStatusLedgerRow, column: FactoryStatusColumn): boolean {
  return row.note && column.systemField !== "ORDER_NO";
}

/** Job 행 수(메모 제외) — BE 탭 건수(counts.wip)와 같은 기준 */
export function countJobRows(rows: readonly FactoryStatusLedgerRow[]): number {
  let count = 0;
  for (const row of rows) if (!row.note) count++;
  return count;
}

/**
 * 새 메모 행 자리 = 같은 Client 그룹의 맨 위, 이미 있는 메모들 바로 아래(BE 정렬: Client → 메모 먼저(만든 순서) → 주문일).
 * 새로고침해도 같은 자리라 튀지 않는다. 그 Client 행이 화면에 없으면 우클릭한 행 바로 아래.
 */
export function insertNoteRow(
  rows: readonly FactoryStatusLedgerRow[],
  note: FactoryStatusLedgerRow,
  sourceRowId: number
): FactoryStatusLedgerRow[] {
  let index = rows.findIndex((r) => r.clientCode === note.clientCode);
  if (index < 0) {
    const source = rows.findIndex((r) => r.rowId === sourceRowId);
    index = source < 0 ? 0 : source + 1;
  } else {
    while (index < rows.length && rows[index].note && rows[index].clientCode === note.clientCode) index++;
  }
  return [...rows.slice(0, index), note, ...rows.slice(index)];
}

/**
 * Client 경계 노란 띠(F8 작업 5) — 엑셀 WIP의 Client 사이 노란 빈 행 대신, 화면에서 Client가 바뀌는 행 위에 얇은 띠를 그린다.
 * 저장하지 않음(행 순서를 저장하지 않으므로 빈 행을 자유 위치에 둘 수 없음). 첫 행 위에는 그리지 않는다.
 */
export function startsClientGroup(rows: readonly FactoryStatusLedgerRow[], index: number): boolean {
  return index > 0 && rows[index - 1].clientCode !== rows[index].clientCode;
}
