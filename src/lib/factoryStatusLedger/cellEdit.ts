import { cellRawValue, isDateColumn } from "./columns";
import { formatLedgerDate, isIsoDate, parseLedgerDateInput } from "./dates";
import type {
  FactoryStatusColumn,
  FactoryStatusLedgerRow,
  FactoryStatusOption,
  FactoryStatusOptionList,
} from "@/types/factoryStatusLedger";

// =============================================================================
// 장부 셀 편집 규칙 (#358 F2 작업 3) — 입력기 종류·입력값 변환·경고 표시(순수 함수)
// =============================================================================

export type CellEditorKind = "text" | "multiline" | "date" | "select";

/** 셀 입력기 종류. null = 셀 편집 대상 아님(상태 칸은 색 드롭다운 — 작업 4) */
export function cellEditorKind(column: FactoryStatusColumn): CellEditorKind | null {
  if (column.systemField === "STATUS") return null;
  if (column.systemField === "DETAILS") return "multiline";
  if (isDateColumn(column)) return "date";
  if (column.systemField === null && column.valueType === "SELECT" && column.optionListId !== null) return "select";
  return "text";
}

/** 이어서 편집(Enter·F2·더블클릭)할 때 입력칸에 넣을 글자 — 화면에 보이는 모양 그대로 */
export function cellEditText(row: FactoryStatusLedgerRow, column: FactoryStatusColumn): string {
  const raw = cellRawValue(row, column);
  if (raw === null) return "";
  return isDateColumn(column) ? formatLedgerDate(raw) : raw;
}

const REQUIRED_LABELS: Partial<Record<NonNullable<FactoryStatusColumn["systemField"]>, string>> = {
  ORDER_NO: "JOB#",
  DETAILS: "DETAILS",
};

export type CellInputResult = { ok: true; value: string | null } | { ok: false; message: string };

/**
 * 입력칸 글자 → 저장 값(PATCH 값). 빈 입력 = null(비움).
 * DETAILS는 줄바꿈·앞 공백을 살리고 끝 공백만, 나머지는 앞뒤 공백 정리.
 */
export function resolveCellInput(
  column: FactoryStatusColumn,
  text: string,
  today: Date = new Date()
): CellInputResult {
  const kind = cellEditorKind(column);
  const value = kind === "multiline" ? text.trimEnd() : text.trim();
  if (value === "") {
    const required = column.systemField ? REQUIRED_LABELS[column.systemField] : undefined;
    return required ? { ok: false, message: `${required} is required.` } : { ok: true, value: null };
  }
  if (kind === "date") {
    const iso = parseLedgerDateInput(value, today);
    return iso ? { ok: true, value: iso } : { ok: false, message: "Enter a date like 22-09-26." };
  }
  return { ok: true, value };
}

/** 보이는(숨기지 않은) 항목 중 입력 글자를 포함하는 것(대소문자 무시), 목록 순서(알파벳순) 그대로 */
export function matchingOptions(list: FactoryStatusOptionList, text: string): FactoryStatusOption[] {
  const q = text.trim().toLowerCase();
  return list.options.filter((o) => !o.hidden && o.label.toLowerCase().includes(q));
}

/** 입력 글자와 이름이 같은 항목(대소문자 무시, 숨긴 항목 포함 — 숨긴 항목을 추가하면 BE가 복구) */
export function exactOption(list: FactoryStatusOptionList, text: string): FactoryStatusOption | null {
  const q = text.trim().toLowerCase();
  if (!q) return null;
  return list.options.find((o) => o.label.toLowerCase() === q) ?? null;
}

/**
 * 지우지 않고 두는 기존 값 표시(쓰기 권한자에게만 보여 줌). 날짜 컬럼에 날짜가 아닌 원문, 드롭다운 컬럼에 목록에 없는 값.
 * 숨긴 항목 값은 "목록에 없는 값"이 아니다(예전에 고른 값).
 */
export function cellValueWarning(
  row: FactoryStatusLedgerRow,
  column: FactoryStatusColumn,
  optionLists: FactoryStatusOptionList[]
): string | null {
  const raw = cellRawValue(row, column);
  if (raw === null) return null;
  const kind = cellEditorKind(column);
  if (kind === "date" && !isIsoDate(raw)) return "Not a date";
  if (kind === "select") {
    const list = optionLists.find((l) => l.listId === column.optionListId);
    if (list && !exactOption(list, raw)) return "Not in list";
  }
  return null;
}
