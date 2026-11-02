// 장부 엑셀 가져오기(F5, BE-6 #367) 결과·오류 표시용

import type { FactoryStatusRowStatus } from '@/types/factoryStatusLedger';
import { LEDGER_STATUS_LABELS } from './rowColor';

const STATUS_ORDER: FactoryStatusRowStatus[] = ['IN_PROGRESS', 'READY_FOR_PICKUP', 'PICKED_UP', 'HOLD', 'CANCELLED'];

/** 상태별 건수 → "In progress 512 · Ready 230 · Hold 20" (0건 상태는 뺌, 상태 드롭다운 순서) */
export function statusBreakdown(byStatus: Partial<Record<FactoryStatusRowStatus, number>>): string {
  return STATUS_ORDER.filter((s) => (byStatus[s] ?? 0) > 0)
    .map((s) => `${LEDGER_STATUS_LABELS[s]} ${(byStatus[s] ?? 0).toLocaleString('en-AU')}`)
    .join(' · ');
}

/** 엑셀 행 번호 → 연속 구간 압축 "3–5, 9, 12" (정렬·중복 제거) */
export function compactRowNumbers(rows: number[]): string {
  const sorted = [...new Set(rows)].sort((a, b) => a - b);
  const parts: string[] = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    parts.push(j === i ? String(sorted[i]) : `${sorted[i]}–${sorted[j]}`);
    i = j + 1;
  }
  return parts.join(', ');
}

/** BE 시트 enum → 엑셀 시트 이름(결과·오류 위치 표시는 엑셀 기준) */
export function excelSheetName(sheet: 'WIP' | 'PICKED_UP'): string {
  return sheet === 'WIP' ? 'WIP' : 'Picked up';
}

/**
 * 가져오기 오류 문구. 4014(E~W 헤더)·4015(값)는 BE result가 셀 위치("WIP!D12", "Picked up!F")라 뒤에 붙인다.
 * 그 외(시트 없음·파일 못 읽음·409 장부 비어 있지 않음 등)는 BE 메시지 그대로.
 */
export function importErrorMessage(message: string, result: unknown): string {
  return typeof result === 'string' && result.trim() !== '' ? `${message} (${result})` : message;
}
