import { parseLedgerDateInput } from "./dates";
import type { FactoryStatusRowCreateItem } from "@/types/factoryStatusLedger";

// =============================================================================
// 붙여넣기 등록 (#358 F4 작업 1) — 클립보드 TSV 파싱·[Add rows] 모달 행 채우기·검증(순수 함수)
// =============================================================================

/** 모달 한 행 = 입력칸 글자 그대로(DATE도 보이는 글자). 저장할 때 변환한다 */
export interface DraftRow {
  date: string;
  orderNo: string;
  jobNo: string;
  details: string;
}

/** 모달 칸 순서 = 이사님 장부 A~D(DATE·JOB#·#·DETAILS) */
export const DRAFT_FIELDS = ["date", "orderNo", "jobNo", "details"] as const;
export type DraftField = (typeof DRAFT_FIELDS)[number];

/** POST /rows 한 번에 보낼 수 있는 행 수(BE 제한) */
export const DRAFT_MAX_ROWS = 1000;

// BE FactoryStatusRow 길이 제한과 같게 — BE는 앞뒤 공백을 지운 뒤 필수·길이를 본다
const MAX_LENGTH: Record<Exclude<DraftField, "date">, number> = { orderNo: 255, jobNo: 50, details: 1000 };

export function emptyDraftRow(): DraftRow {
  return { date: "", orderNo: "", jobNo: "", details: "" };
}

export function isBlankDraftRow(row: DraftRow): boolean {
  return DRAFT_FIELDS.every((f) => row[f].trim() === "");
}

// ---------------------------------------------------------------------------
// 클립보드 파싱
// ---------------------------------------------------------------------------

function isCellEnd(text: string, i: number): boolean {
  return i >= text.length || text[i] === "\t" || text[i] === "\n" || text[i] === "\r";
}

/** "..."로 감싼 칸. 닫는 따옴표 뒤가 칸 끝이 아니면 감싼 칸이 아님(null) */
function readQuotedCell(text: string, start: number): { value: string; end: number } | null {
  let value = "";
  let i = start + 1;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '"') {
      if (text[i + 1] === '"') {
        value += '"';
        i += 2;
        continue;
      }
      return isCellEnd(text, i + 1) ? { value, end: i + 1 } : null;
    }
    if (ch === "\r" && text[i + 1] === "\n") {
      value += "\n";
      i += 2;
      continue;
    }
    value += ch;
    i++;
  }
  return null; // 닫는 따옴표 없음
}

function readCell(text: string, start: number): { value: string; end: number } {
  if (text[start] === '"') {
    const quoted = readQuotedCell(text, start);
    if (quoted) return quoted;
  }
  let end = start;
  while (!isCellEnd(text, end)) end++;
  return { value: text.slice(start, end), end };
}

/**
 * 엑셀·구글 시트에서 복사한 텍스트 → 행·칸. 칸 = 탭, 행 = 줄바꿈(\r\n·\n·\r).
 * 칸 안 줄바꿈(Alt+Enter)이 있으면 엑셀이 그 칸을 "..."로 감싸고 안의 "는 ""로 바꾼다.
 * 따옴표로 시작해도 닫는 따옴표 뒤가 탭·줄바꿈·끝이 아니면(예: `"A" 5`) 감싼 게 아니라 글자 그대로.
 * 끝 줄바꿈은 버린다. 칸이 전부 빈 행도 버리는데, keepBlankRows면 남긴다(덮어쓰기 붙여넣기 — 빈 행도 자리를 차지, F7-2).
 */
export function parseClipboardTable(text: string, { keepBlankRows = false }: { keepBlankRows?: boolean } = {}): string[][] {
  const rows: string[][] = [];
  let cells: string[] = [];
  let i = 0;
  while (true) {
    const cell = readCell(text, i);
    cells.push(cell.value);
    i = cell.end;
    if (i >= text.length) break;
    if (text[i] === "\t") {
      i++;
      continue;
    }
    i += text[i] === "\r" && text[i + 1] === "\n" ? 2 : 1;
    rows.push(cells);
    cells = [];
    if (i >= text.length) break;
  }
  if (cells.length > 0) rows.push(cells);
  return keepBlankRows ? rows : rows.filter((r) => r.some((c) => c.trim() !== ""));
}

/** 장부 제목 줄(DATE / JOB#)을 같이 복사했는지 */
function isHeaderCells(cells: string[]): boolean {
  return cells[0]?.trim().toUpperCase() === "DATE" || cells[1]?.trim().toUpperCase() === "JOB#";
}

/** 클립보드 텍스트 → 행·칸, 첫 줄이 제목 줄이면 건너뜀 */
export function clipboardDataRows(text: string): string[][] {
  const table = parseClipboardTable(text);
  if (table.length > 0 && isHeaderCells(table[0])) table.shift();
  return table;
}

export interface ClipboardDraft {
  rows: DraftRow[];
  /** 4칸(DATE~DETAILS)보다 많이 복사해 뒤 칸을 버렸는지 — 안내용 */
  extraColumnsIgnored: boolean;
}

/**
 * 클립보드 텍스트 → 모달 행. 첫 줄이 제목 줄이면 건너뜀.
 * 4칸보다 많으면 앞 4칸만, 적으면 있는 만큼만 채우고 나머지는 빈 칸(모달에서 직접 입력).
 */
export function draftRowsFromClipboard(text: string): ClipboardDraft {
  const table = clipboardDataRows(text);
  return {
    rows: table.map(toDraftRow),
    extraColumnsIgnored: table.some((cells) => cells.length > DRAFT_FIELDS.length),
  };
}

function toDraftRow(cells: string[]): DraftRow {
  const row = emptyDraftRow();
  DRAFT_FIELDS.forEach((f, col) => {
    row[f] = cells[col] ?? "";
  });
  return row;
}

/**
 * 모달 안 Ctrl+V — 선택 칸(rowIndex·fieldIndex)부터 오른쪽·아래로 채움(엑셀처럼).
 * DETAILS 오른쪽으로 넘치는 칸은 버리고, 행이 모자라면 추가한다. 원래 배열은 바꾸지 않음.
 */
export function pasteIntoDraftRows(
  rows: DraftRow[],
  rowIndex: number,
  fieldIndex: number,
  table: string[][]
): { rows: DraftRow[]; extraColumnsIgnored: boolean } {
  const next = rows.map((r) => ({ ...r }));
  let extraColumnsIgnored = false;
  table.forEach((cells, r) => {
    const target = rowIndex + r;
    while (next.length <= target) next.push(emptyDraftRow());
    cells.forEach((value, c) => {
      const field = DRAFT_FIELDS[fieldIndex + c];
      if (field) next[target][field] = value;
      else extraColumnsIgnored = true;
    });
  });
  return { rows: next, extraColumnsIgnored };
}

// ---------------------------------------------------------------------------
// 검증·변환
// ---------------------------------------------------------------------------

export type DraftRowErrors = Partial<Record<DraftField, string>>;

/** 칸별 오류(없으면 빈 객체). 빈 행은 저장 때 빠지므로 오류 없음 */
export function draftRowErrors(row: DraftRow, today: Date = new Date()): DraftRowErrors {
  if (isBlankDraftRow(row)) return {};
  const errors: DraftRowErrors = {};
  const date = row.date.trim();
  if (date && !parseLedgerDateInput(date, today)) errors.date = "Enter a date like 22-09-26.";
  if (!row.orderNo.trim()) errors.orderNo = "JOB# is required.";
  if (!row.details.trim()) errors.details = "DETAILS is required.";
  for (const field of ["orderNo", "jobNo", "details"] as const) {
    if (row[field].trim().length > MAX_LENGTH[field]) {
      errors[field] = `Up to ${MAX_LENGTH[field]} characters.`;
    }
  }
  return errors;
}

export interface DraftValidation {
  /** 행 index → 칸별 오류(오류 있는 행만) */
  rowErrors: Map<number, DraftRowErrors>;
  /** 오류 칸 수 */
  errorCount: number;
  /** 저장할 행 수(빈 행 제외) */
  rowCount: number;
  tooManyRows: boolean;
}

export function validateDraftRows(rows: DraftRow[], today: Date = new Date()): DraftValidation {
  const rowErrors = new Map<number, DraftRowErrors>();
  let errorCount = 0;
  let rowCount = 0;
  rows.forEach((row, index) => {
    if (isBlankDraftRow(row)) return;
    rowCount++;
    const errors = draftRowErrors(row, today);
    const count = Object.keys(errors).length;
    if (count > 0) {
      rowErrors.set(index, errors);
      errorCount += count;
    }
  });
  return { rowErrors, errorCount, rowCount, tooManyRows: rowCount > DRAFT_MAX_ROWS };
}

export function canSaveDraftRows(validation: DraftValidation): boolean {
  return validation.rowCount > 0 && validation.errorCount === 0 && !validation.tooManyRows;
}

/** 저장 요청 행(빈 행 제외, 모달 순서). 검증을 통과한 행만 넘긴다는 전제 */
export function draftRowsToCreateItems(rows: DraftRow[], today: Date = new Date()): FactoryStatusRowCreateItem[] {
  return rows
    .filter((row) => !isBlankDraftRow(row))
    .map((row) => {
      const date = row.date.trim();
      return {
        orderDate: date ? parseLedgerDateInput(date, today) : null,
        orderNo: row.orderNo.trim(),
        jobNo: row.jobNo.trim() || null,
        details: row.details.trim(),
      };
    });
}
