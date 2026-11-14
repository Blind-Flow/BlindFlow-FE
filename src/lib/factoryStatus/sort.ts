// Factory Status 목록 정렬 — Office "Visible to clients" 표와 Client Job Status 화면이 같은 규칙을 쓴다.
// Office 직원이 Client에게 "Picked up으로 정렬해 보세요"라고 안내했을 때 두 화면 순서가 같아야 하므로 한 곳에 둔다.

export type FactoryStatusSortKey = 'ORDERED' | 'PICKED_UP';

/** 정렬 토글을 보여주는 칩 — 픽업일이 의미 있는 All, Picked up만. 다른 칩은 주문일순 고정. */
export function canSortByPickedUp(statusFilter: string): boolean {
  return statusFilter === 'ALL' || statusFilter === 'PICKED_UP';
}

/** 지금 칩에서 실제로 적용할 정렬. 토글이 숨겨진 칩에서는 선택값과 무관하게 주문일순. */
export function effectiveSortKey(statusFilter: string, selected: FactoryStatusSortKey): FactoryStatusSortKey {
  return canSortByPickedUp(statusFilter) ? selected : 'ORDERED';
}

type Sortable = { orderDate: string | null; pickedUpDate: string | null };

/** ISO 날짜(yyyy-MM-dd) 내림차순, null은 맨 뒤. 문자열 비교로 충분하다. */
function compareDateDescNullsLast(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? 1 : -1;
}

/**
 * ORDERED: BE가 이미 orderDate desc로 내려주므로 순서를 그대로 둔다.
 * PICKED_UP: 픽업일 최신순, 픽업일 없는 행(WIP)은 맨 아래, 같은 날은 주문일 최신순.
 * 그래도 같으면 원래(BE) 순서 유지 — Array.prototype.sort는 안정 정렬.
 */
export function sortFactoryStatusItems<T extends Sortable>(items: T[], key: FactoryStatusSortKey): T[] {
  if (key === 'ORDERED') return items;
  return [...items].sort(
    (a, b) =>
      compareDateDescNullsLast(a.pickedUpDate, b.pickedUpDate) ||
      compareDateDescNullsLast(a.orderDate, b.orderDate)
  );
}
