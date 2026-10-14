// =============================================================================
// Client 대화 + JOB# 보조 (순수 함수) — JOB#는 저장하지 않고 입력창에 글자로만 넣음 (#354)
// JOB# = Factory Status의 orderNo(엑셀 JOB#)
// =============================================================================

import type { FactoryJobStatus, FactoryStatusItemResponse } from "@/types/factoryStatus";

export interface ConversationJobOption {
  jobNo: string; // orderNo
  statuses: FactoryJobStatus[]; // 부분 픽업이면 여러 개(WIP + Picked up)
  wNumbers: string[]; // 행의 jobNo(W#) — 검색용, 표시용
  details: string; // 첫 행 기준
  latestOrderDate: string | null;
}

/**
 * Factory Status 행 → JOB# 후보. 같은 JOB#의 여러 행(제품군 분할, 부분 픽업)은 하나로 합침.
 * Client에게 숨기는 HOLD_CANCELLED 행은 제외. 정렬은 리스트와 같이 orderDate desc.
 */
export function buildConversationJobOptions(
  items: readonly FactoryStatusItemResponse[]
): ConversationJobOption[] {
  const byJobNo = new Map<string, ConversationJobOption>();
  for (const item of items) {
    if (item.status === "HOLD_CANCELLED") continue;
    const jobNo = item.orderNo.trim();
    if (!jobNo) continue;
    const key = jobNo.toUpperCase();
    const existing = byJobNo.get(key);
    if (!existing) {
      byJobNo.set(key, {
        jobNo,
        statuses: [item.status],
        wNumbers: item.jobNo ? [item.jobNo] : [],
        details: item.details,
        latestOrderDate: item.orderDate,
      });
      continue;
    }
    if (!existing.statuses.includes(item.status)) existing.statuses.push(item.status);
    if (item.jobNo && !existing.wNumbers.includes(item.jobNo)) existing.wNumbers.push(item.jobNo);
    if (item.orderDate && (!existing.latestOrderDate || item.orderDate > existing.latestOrderDate)) {
      existing.latestOrderDate = item.orderDate;
    }
  }
  return [...byJobNo.values()].sort((a, b) =>
    (b.latestOrderDate ?? "").localeCompare(a.latestOrderDate ?? "")
  );
}

/** JOB#·W#·내용 대소문자 무시 부분 일치 */
export function filterConversationJobOptions(
  options: readonly ConversationJobOption[],
  query: string
): ConversationJobOption[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...options];
  return options.filter(
    (o) =>
      o.jobNo.toLowerCase().includes(q) ||
      o.wNumbers.some((w) => w.toLowerCase().includes(q)) ||
      o.details.toLowerCase().includes(q)
  );
}

/**
 * 커서 앞 글자에 JOB# 붙이기.
 * - 바로 앞이 방금 넣은 JOB#("W08-85 ")면 "W08-85, W08-86 "처럼 이어 붙임
 * - 아니면 필요할 때만 공백 하나 띄우고 "W08-86 "
 */
export function appendJobNoBeforeCaret(
  before: string,
  jobNo: string,
  knownJobNos: ReadonlySet<string>
): string {
  const previous = /([^\s,]+) $/.exec(before);
  if (previous && knownJobNos.has(previous[1].toUpperCase())) {
    return `${before.slice(0, -1)}, ${jobNo} `;
  }
  const separator = before === "" || /\s$/.test(before) ? "" : " ";
  return `${before}${separator}${jobNo} `;
}
