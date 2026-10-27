import { OfficeApiError } from "@/lib/api/office";
import type {
  FactoryStatusColumn,
  FactoryStatusOptionList,
  FactoryStatusValueType,
} from "@/types/factoryStatusLedger";

// 컬럼·목록 관리(#358 F3) 응답 처리. 화면 연결은 useLedgerColumnActions.

function isColumn(value: unknown): value is FactoryStatusColumn {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as FactoryStatusColumn).columnId === "number" &&
    typeof (value as FactoryStatusColumn).sortOrder === "number"
  );
}

/**
 * 컬럼 409(version 4092·순서 id 집합 4093)의 result = 최신 컬럼 정의 전체.
 * 컬럼 배열이 아니면(다른 409 — 이름 중복 4094 등) null.
 */
export function latestColumnsFromConflict(error: unknown): FactoryStatusColumn[] | null {
  if (!(error instanceof OfficeApiError) || error.httpStatus !== 409) return null;
  const result = error.result;
  if (!Array.isArray(result) || result.length === 0 || !result.every(isColumn)) return null;
  return result;
}

/** 목록 응답으로 교체, 없으면(새 목록) 뒤에 추가 */
export function upsertOptionList(
  lists: FactoryStatusOptionList[],
  list: FactoryStatusOptionList
): FactoryStatusOptionList[] {
  return lists.some((l) => l.listId === list.listId)
    ? lists.map((l) => (l.listId === list.listId ? list : l))
    : [...lists, list];
}

export type InsertSide = "left" | "right";

/**
 * 컬럼 삽입 위치(#358 F3 작업 3). visibleIndex = 메뉴를 누른 컬럼의 화면 위치.
 * 틀 고정 영역(frozenCount칸) 안에는 새 컬럼이 들어가지 않는다 — 고정 칸의 왼쪽 삽입은 불가,
 * 오른쪽 삽입은 고정 영역 마지막 칸에서만(새 컬럼은 고정선 바로 오른쪽).
 */
export function canInsertColumn(visibleIndex: number, frozenCount: number, side: InsertSide): boolean {
  return side === "left" ? visibleIndex >= frozenCount : visibleIndex + 1 >= frozenCount;
}

/**
 * POST /columns의 afterColumnId·groupLabel.
 * - 오른쪽 = 누른 컬럼 뒤. 왼쪽 = 전체 순서(숨김 포함)에서 누른 컬럼 바로 앞 컬럼 뒤(맨 앞이면 null).
 * - 그룹 = 누른 컬럼의 그룹. 그룹 안쪽이면 그 그룹이고, 경계면 "메뉴를 누른 컬럼을 따라감"(설계)이라 결과가 같다.
 */
export function columnInsertPlacement(
  columns: FactoryStatusColumn[],
  column: FactoryStatusColumn,
  side: InsertSide
): { afterColumnId: number | null; groupLabel: string | null } {
  const groupLabel = column.groupLabel || null;
  if (side === "right") return { afterColumnId: column.columnId, groupLabel };
  const ordered = [...columns].sort((a, b) => a.sortOrder - b.sortOrder);
  const index = ordered.findIndex((c) => c.columnId === column.columnId);
  return { afterColumnId: index > 0 ? ordered[index - 1].columnId : null, groupLabel };
}

/**
 * 타입 변경 PATCH 본문(version 제외). 바뀐 게 없으면 null.
 * - SELECT로 = valueType + optionListId, SELECT 안에서 목록만 = optionListId만,
 * - SELECT에서 벗어남 = valueType만(목록은 BE가 비움, 같이 보내면 4012).
 */
export function columnTypeChange(
  column: FactoryStatusColumn,
  valueType: FactoryStatusValueType,
  optionListId: number | null
): { valueType?: FactoryStatusValueType; optionListId?: number } | null {
  if (valueType === "SELECT") {
    if (optionListId === null) return null;
    if (column.valueType !== "SELECT") return { valueType, optionListId };
    return column.optionListId === optionListId ? null : { optionListId };
  }
  return column.valueType === valueType ? null : { valueType };
}
