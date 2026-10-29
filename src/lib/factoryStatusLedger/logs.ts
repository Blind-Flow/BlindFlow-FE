import { formatLedgerDate, toIsoDate } from "./dates";
import { LEDGER_STATUS_LABELS } from "./rowColor";
import type { FactoryStatusRowLog, FactoryStatusRowStatus } from "@/types/factoryStatusLedger";

// =============================================================================
// 장부 이력(History 탭) 표시용 (#358 F1). 값은 BE가 문자열로 저장한 그대로 오므로 화면용으로만 바꾼다.
// 날짜 = ISO, 상태 = enum 이름, 문의 표시 = "true"/"false"
// =============================================================================

export type LogKind = "created" | "imported" | "deleted" | "change";

export function logKind(log: FactoryStatusRowLog): LogKind {
  switch (log.fieldName) {
    case "created":
    case "imported":
    case "deleted":
      return log.fieldName;
    default:
      return "change";
  }
}

const DATE_FIELDS = new Set(["order_date", "picked_up_date"]);

/** 셀 변경 한 줄의 값 표시. null = 빈 칸 */
export function formatLogValue(fieldName: string, value: string | null): string | null {
  if (value === null || value === "") return null;
  if (DATE_FIELDS.has(fieldName)) return formatLedgerDate(value);
  if (fieldName === "status") {
    return LEDGER_STATUS_LABELS[value as FactoryStatusRowStatus] ?? value;
  }
  if (fieldName === "has_inquiry") return value === "true" ? "On" : "Off";
  return value;
}

/** created / imported 줄 설명 */
export function describeRowEvent(log: FactoryStatusRowLog): string {
  if (log.fieldName === "imported") {
    // new_value = 원래 엑셀 위치 "시트!행"
    const [sheet, row] = (log.newValue ?? "").split("!");
    return sheet && row ? `Imported from Excel (${sheet} row ${row})` : "Imported from Excel";
  }
  if (log.fieldName === "created") {
    // 복제로 만든 행이면 new_value = 원본 rowId
    return log.newValue ? "Row created (duplicated)" : "Row created";
  }
  return "Row deleted";
}

/** "2026-10-27T14:05:09" → "27-10-26 14:05" (BE LocalDateTime, 타임존 변환 없이 그대로) */
export function formatLogDateTime(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  return m ? `${m[3]}-${m[2]}-${m[1].slice(2)} ${m[4]}:${m[5]}` : value;
}

/** 삭제된 행 스냅샷(deleted 줄 old_value JSON)에서 보여줄 고정 필드. 동적 컬럼은 이력 정책상 보여주지 않는다. */
export interface DeletedRowSnapshotField {
  label: string;
  value: string | null;
}

const SNAPSHOT_FIELDS: { key: string; label: string }[] = [
  { key: "order_date", label: "DATE" },
  { key: "order_no", label: "JOB#" },
  { key: "job_no", label: "#" },
  { key: "details", label: "DETAILS" },
  { key: "bay_no", label: "BAY#" },
  { key: "status", label: "STATUS" },
  { key: "has_inquiry", label: "Inquiry" },
  { key: "picked_up_date", label: "PICKED UP DATE" },
];

/** JSON이 깨졌으면 null(원문을 그대로 보여준다) */
export function parseDeletedRowSnapshot(json: string | null): DeletedRowSnapshotField[] | null {
  if (!json) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const snapshot = parsed as Record<string, unknown>;
  return SNAPSHOT_FIELDS.map(({ key, label }) => {
    const raw = snapshot[key];
    const text = raw === null || raw === undefined ? null : String(raw);
    return { label, value: formatLogValue(key, text) };
  });
}

// History 기간 선택(시작일만 — 끝은 항상 지금). custom = 날짜 직접 입력
export type LogPeriod = "today" | "7d" | "30d" | "all" | "custom";

export const DEFAULT_LOG_PERIOD: LogPeriod = "7d";

export const LOG_PERIOD_LABELS: Record<LogPeriod, string> = {
  today: "Today",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  all: "All",
  custom: "Since date…",
};

function daysAgo(days: number, today: Date): string {
  return toIsoDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() - days));
}

/** 기간 선택 → 서버 from(ISO date, 오늘 포함 N일). null = 전체 */
export function logFromForPeriod(
  period: LogPeriod,
  customFrom: string,
  today: Date = new Date()
): string | null {
  switch (period) {
    case "today":
      return daysAgo(0, today);
    case "7d":
      return daysAgo(6, today);
    case "30d":
      return daysAgo(29, today);
    case "all":
      return null;
    case "custom":
      return customFrom || null;
  }
}
