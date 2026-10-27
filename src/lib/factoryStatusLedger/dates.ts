/** 로컬 날짜를 ISO(yyyy-MM-dd)로 — toISOString은 UTC라 호주 오전에 하루 밀린다 */
export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * 장부 날짜 표시 — 이사님 Job Update 엑셀과 같은 dd-MM-yy(2026-10-27 변경, 처음엔 dd/MM/yyyy).
 * ISO 형식이 아닌 값(가져오기 때 날짜가 아니던 원문, 예: "TBA")은 그대로 돌려준다.
 */
export function formatLedgerDate(value: string): string {
  const m = ISO_DATE.exec(value);
  return m ? `${m[3]}-${m[2]}-${m[1].slice(2)}` : value;
}

/** ISO 날짜(yyyy-MM-dd) 형식인지 — 동적 DATE 컬럼의 "형식 안 맞음" 표시용 */
export function isIsoDate(value: string): boolean {
  return ISO_DATE.test(value);
}

const YMD_INPUT = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/;
const DMY_INPUT = /^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{2}|\d{4}))?$/;

function isoIfValid(y: number, m: number, d: number): string | null {
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return toIsoDate(date);
}

/**
 * 셀 날짜 입력 → ISO. 4자리 연도로 시작하면 연-월-일, 나머지는 일-월-연(호주식).
 * 22-09-26 · 22/09/26 · 22-09-2026 · 2026-09-22 · 22/9(올해). 구분자는 - / . 모두.
 * 날짜가 아니거나 없는 날짜(31-02-26)면 null. 빈 입력은 호출하는 쪽에서 "비움"으로 처리.
 */
export function parseLedgerDateInput(input: string, today: Date = new Date()): string | null {
  const text = input.trim();
  const ymd = YMD_INPUT.exec(text);
  if (ymd) return isoIfValid(Number(ymd[1]), Number(ymd[2]), Number(ymd[3]));
  const dmy = DMY_INPUT.exec(text);
  if (!dmy) return null;
  const year = dmy[3] === undefined
    ? today.getFullYear()
    : dmy[3].length === 2 ? 2000 + Number(dmy[3]) : Number(dmy[3]);
  return isoIfValid(year, Number(dmy[2]), Number(dmy[1]));
}

function monthsAgo(months: number, today: Date): string {
  return toIsoDate(new Date(today.getFullYear(), today.getMonth() - months, today.getDate()));
}

/** Picked up 탭 기본 기간 하한 = 오늘로부터 2개월 전(지금 엑셀 Picked up 시트가 유지하는 범위) */
export function defaultPickedUpFrom(today: Date = new Date()): string {
  return monthsAgo(2, today);
}

// Picked up 탭 기간 선택. custom = 날짜 직접 입력
export type PickedUpPeriod = "2m" | "6m" | "12m" | "all" | "custom";

export const PICKED_UP_PERIOD_LABELS: Record<PickedUpPeriod, string> = {
  "2m": "Last 2 months",
  "6m": "Last 6 months",
  "12m": "Last 12 months",
  all: "All",
  custom: "Since date…",
};

/** 기간 선택 → 서버 from(ISO date). null = 전체 */
export function pickedUpFromForPeriod(
  period: PickedUpPeriod,
  customFrom: string,
  today: Date = new Date()
): string | null {
  switch (period) {
    case "2m":
      return monthsAgo(2, today);
    case "6m":
      return monthsAgo(6, today);
    case "12m":
      return monthsAgo(12, today);
    case "all":
      return null;
    case "custom":
      return customFrom;
  }
}
