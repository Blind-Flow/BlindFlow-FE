import type { FactoryStatusRowStatus } from "@/types/factoryStatusLedger";

// =============================================================================
// 장부 행 색 = status × hasInquiry (저장하지 않고 계산). 이사님 엑셀 채우기 색 그대로.
// 진행 중(무색) → 문의(하늘) → 완성(찐초록) → 픽업(찐초록 그대로)
// HOLD·CANCELLED는 문의 표시와 무관(엑셀에서도 따로 칠하지 않음)
// 메모 행(F8)은 상태와 무관하게 문의 하늘색 고정(엑셀 메모 줄 대부분이 하늘색)
// =============================================================================

export const LEDGER_ROW_COLORS = {
  sky: "#00B0F0",
  lightGreen: "#92D050",
  darkGreen: "#00B050",
  orange: "#FFC000",
  red: "#FF0000",
} as const;

/** null = 무색(흰 배경) */
export function ledgerRowColor(
  status: FactoryStatusRowStatus,
  hasInquiry: boolean,
  note = false
): string | null {
  if (note) return LEDGER_ROW_COLORS.sky;
  switch (status) {
    case "IN_PROGRESS":
      return hasInquiry ? LEDGER_ROW_COLORS.sky : null;
    case "READY_FOR_PICKUP":
    case "PICKED_UP":
      return hasInquiry ? LEDGER_ROW_COLORS.darkGreen : LEDGER_ROW_COLORS.lightGreen;
    case "HOLD":
      return LEDGER_ROW_COLORS.orange;
    case "CANCELLED":
      return LEDGER_ROW_COLORS.red;
  }
}

export const LEDGER_STATUS_LABELS: Record<FactoryStatusRowStatus, string> = {
  IN_PROGRESS: "In progress",
  READY_FOR_PICKUP: "Ready",
  PICKED_UP: "Picked up",
  HOLD: "Hold",
  CANCELLED: "Cancelled",
};
