import type {
  FactoryStatusColumn,
  FactoryStatusLedgerRow,
  FactoryStatusSystemField,
  FactoryStatusValueType,
} from "@/types/factoryStatusLedger";

// =============================================================================
// 장부 표 컬럼 계산 (#358 F1) — 화면 표시용 순수 함수
// =============================================================================

/** 화면에 그릴 컬럼 = 숨김 제외, sortOrder 순 */
export function visibleColumns(columns: FactoryStatusColumn[]): FactoryStatusColumn[] {
  return columns
    .filter((c) => !c.hidden)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

// BE에 폭 정보가 없어 FE 기본값으로 고정(틀 고정 sticky left 계산용). 폭 조절은 후순위.
// JOB#·#·DETAILS는 가장 많이 읽는 칸이라 넓게, 동적 컬럼은 줄이지 않고 가로 스크롤로 본다.
const SYSTEM_FIELD_WIDTHS: Record<FactoryStatusSystemField, number> = {
  ORDER_DATE: 88,
  ORDER_NO: 240, // 샘플 실측 95%가 28자 이하. 더 긴 JOB#(메모가 붙은 행)은 줄바꿈
  JOB_NO: 92,
  DETAILS: 600,
  BAY_NO: 72,
  STATUS: 112,
  PICKED_UP_DATE: 88,
};

const VALUE_TYPE_WIDTHS: Record<FactoryStatusValueType, number> = {
  DATE: 88,
  SELECT: 88,
  TEXT: 112,
};

export function columnWidth(column: FactoryStatusColumn): number {
  if (column.systemField) return SYSTEM_FIELD_WIDTHS[column.systemField];
  return VALUE_TYPE_WIDTHS[column.valueType ?? "TEXT"];
}

/**
 * 틀 고정할 컬럼 수(왼쪽부터). BAY# 위치까지 고정하고,
 * 상태 칸이 BAY# 바로 뒤에 있으면(기본 배치) 상태 칸까지 포함한다.
 * BAY#를 숨겼으면 고정하지 않는다.
 */
export function frozenColumnCount(visible: FactoryStatusColumn[]): number {
  const bayIndex = visible.findIndex((c) => c.systemField === "BAY_NO");
  if (bayIndex < 0) return 0;
  const next = visible[bayIndex + 1];
  return next?.systemField === "STATUS" ? bayIndex + 2 : bayIndex + 1;
}

/** 2단 헤더 윗줄 한 칸. groupLabel이 null이면 그 컬럼 라벨이 두 줄을 차지한다. */
export interface HeaderGroup {
  groupLabel: string | null;
  startIndex: number; // visible 배열 기준
  span: number;
}

/** 연속된 같은 groupLabel끼리 병합. 떨어져 있으면 같은 이름이라도 별개 헤더(엑셀 병합 셀과 같음). */
export function headerGroups(visible: FactoryStatusColumn[]): HeaderGroup[] {
  const groups: HeaderGroup[] = [];
  visible.forEach((column, index) => {
    const label = column.groupLabel || null;
    const last = groups[groups.length - 1];
    if (label !== null && last && last.groupLabel === label) {
      last.span += 1;
    } else {
      groups.push({ groupLabel: label, startIndex: index, span: 1 });
    }
  });
  return groups;
}

/** 셀 원본 값(문자열). 고정 컬럼은 행 필드, 동적 컬럼은 extraValues[columnId]. */
export function cellRawValue(
  row: FactoryStatusLedgerRow,
  column: FactoryStatusColumn
): string | null {
  switch (column.systemField) {
    case "ORDER_DATE":
      return row.orderDate;
    case "ORDER_NO":
      return row.orderNo;
    case "JOB_NO":
      return row.jobNo;
    case "DETAILS":
      return row.details;
    case "BAY_NO":
      return row.bayNo;
    case "STATUS":
      return row.status;
    case "PICKED_UP_DATE":
      return row.pickedUpDate;
    default:
      return row.extraValues[String(column.columnId)] ?? null;
  }
}

/** 날짜로 그릴 컬럼인지(고정 날짜 필드 + DATE 타입 동적 컬럼) */
export function isDateColumn(column: FactoryStatusColumn): boolean {
  return (
    column.systemField === "ORDER_DATE" ||
    column.systemField === "PICKED_UP_DATE" ||
    (column.systemField === null && column.valueType === "DATE")
  );
}
