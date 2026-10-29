import type {
  FactoryStatusColumn,
  FactoryStatusLedgerRow,
  FactoryStatusRowChanges,
  FactoryStatusRowFieldKey,
  FactoryStatusRowFixedFieldKey,
  FactoryStatusRowStatus,
  FactoryStatusSystemField,
} from "@/types/factoryStatusLedger";
import { isDateColumn } from "./columns";
import { formatLedgerDate } from "./dates";

// =============================================================================
// 장부 행 PATCH changes ↔ 행 값 (#358 F2) — 낙관적 반영·되돌리기용 순수 함수
// =============================================================================

const SYSTEM_FIELD_KEYS: Record<FactoryStatusSystemField, FactoryStatusRowFixedFieldKey> = {
  ORDER_DATE: "order_date",
  ORDER_NO: "order_no",
  JOB_NO: "job_no",
  DETAILS: "details",
  BAY_NO: "bay_no",
  STATUS: "status",
  PICKED_UP_DATE: "picked_up_date",
};

/** 컬럼 → PATCH 키(= 이력 field_name) */
export function fieldKeyForColumn(column: FactoryStatusColumn): FactoryStatusRowFieldKey {
  return column.systemField ? SYSTEM_FIELD_KEYS[column.systemField] : `col:${column.columnId}`;
}

/**
 * 버려진 입력을 사람이 읽게("BAY#: 38, BY: KIM") — 409 토스트에 띄워 다시 입력할 수 있게.
 * 라벨은 지금 컬럼 정의에서, 날짜는 화면 모양, 비움은 "(empty)".
 */
export function describeChanges(changes: FactoryStatusRowChanges, columns: FactoryStatusColumn[]): string {
  return (Object.entries(changes) as [FactoryStatusRowFieldKey, string | null][])
    .map(([key, value]) => {
      const column = columns.find((c) => fieldKeyForColumn(c) === key);
      const label = column?.label ?? (key === "has_inquiry" ? "Inquiry" : key);
      const shown = value === null ? "(empty)" : column && isDateColumn(column) ? formatLedgerDate(value) : value;
      return `${label}: ${shown}`;
    })
    .join(", ");
}

/** 행의 현재 값을 PATCH 값 형식으로(되돌리기·변경 없음 판단용). 빈 값 = null */
export function rowFieldValue(row: FactoryStatusLedgerRow, key: FactoryStatusRowFieldKey): string | null {
  switch (key) {
    case "order_date":
      return row.orderDate;
    case "order_no":
      return row.orderNo;
    case "job_no":
      return row.jobNo;
    case "details":
      return row.details;
    case "bay_no":
      return row.bayNo;
    case "status":
      return row.status;
    case "picked_up_date":
      return row.pickedUpDate;
    case "has_inquiry":
      return String(row.hasInquiry);
    default:
      return row.extraValues[key.slice("col:".length)] ?? null;
  }
}

/** changes를 되돌리는 changes(각 키의 지금 값). Ctrl+Z용 */
export function inverseChanges(
  row: FactoryStatusLedgerRow,
  changes: FactoryStatusRowChanges
): FactoryStatusRowChanges {
  const inverse: FactoryStatusRowChanges = {};
  for (const key of Object.keys(changes) as FactoryStatusRowFieldKey[]) {
    inverse[key] = rowFieldValue(row, key);
  }
  return inverse;
}

/** 지금 값과 같은 키를 뺀 changes(값이 그대로면 PATCH 안 보냄). 빈 문자열은 null로 본다 */
export function effectiveChanges(
  row: FactoryStatusLedgerRow,
  changes: FactoryStatusRowChanges
): FactoryStatusRowChanges {
  const out: FactoryStatusRowChanges = {};
  for (const [key, raw] of Object.entries(changes) as [FactoryStatusRowFieldKey, string | null][]) {
    const value = raw === "" ? null : raw;
    if (rowFieldValue(row, key) !== value) out[key] = value;
  }
  return out;
}

/**
 * changes를 행에 미리 반영(낙관적 UI). BE가 하는 계산(client_code 재계산, Picked up 픽업일 자동 입력)은
 * 하지 않는다 — PATCH 응답의 행으로 바로잡힌다.
 */
export function applyRowChanges(
  row: FactoryStatusLedgerRow,
  changes: FactoryStatusRowChanges
): FactoryStatusLedgerRow {
  const next: FactoryStatusLedgerRow = { ...row, extraValues: { ...row.extraValues } };
  for (const [key, value] of Object.entries(changes) as [FactoryStatusRowFieldKey, string | null][]) {
    switch (key) {
      case "order_date":
        next.orderDate = value;
        break;
      case "order_no":
        next.orderNo = value ?? "";
        break;
      case "job_no":
        next.jobNo = value;
        break;
      case "details":
        next.details = value;
        break;
      case "bay_no":
        next.bayNo = value;
        break;
      case "status":
        if (value) next.status = value as FactoryStatusRowStatus;
        break;
      case "picked_up_date":
        next.pickedUpDate = value;
        break;
      case "has_inquiry":
        next.hasInquiry = value === "true";
        break;
      default: {
        const columnId = key.slice("col:".length);
        if (value === null) delete next.extraValues[columnId];
        else next.extraValues[columnId] = value;
      }
    }
  }
  return next;
}
