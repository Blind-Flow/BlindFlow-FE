// =============================================================================
// Factory Status 장부 API (#358) — BE OfficeFactoryStatusLedgerController
// 쓰기 API(행·컬럼·목록)는 F2/F3에서 추가
// =============================================================================

import { officeFetcher } from './office';
import type {
  FactoryStatusLedgerResponse,
  FactoryStatusLedgerTab,
  FactoryStatusLogsPage,
  FactoryStatusLogsQuery,
  FactoryStatusRowLog,
} from '@/types/factoryStatusLedger';

const BASE = '/office/factory-status';

/**
 * 탭 하나의 행 전체 + 컬럼 정의 + 드롭다운 목록. 필터·검색은 FE에서.
 * from(Picked up 기간 하한)은 탭과 무관하게 counts.pickedUp에도 적용되므로 WIP 탭에서도 현재 기간을 보낸다.
 * from 생략 = 전체.
 */
export function getFactoryStatusLedger(
  tab: FactoryStatusLedgerTab,
  from?: string | null
): Promise<FactoryStatusLedgerResponse> {
  const q = new URLSearchParams({ tab });
  if (from) q.set('from', from);
  return officeFetcher<FactoryStatusLedgerResponse>(`${BASE}/ledger?${q}`);
}

/** Spring Slice 응답 중 쓰는 필드만 (hasNext는 직렬화되지 않아 last로 판단) */
type SliceLike<T> = {
  content: T[];
  number: number;
  last: boolean;
};

/** 장부 이력 타임라인(최신순). 동적 컬럼 줄은 BE가 제외해서 내려준다. */
export async function getFactoryStatusLogs(
  query: FactoryStatusLogsQuery = {}
): Promise<FactoryStatusLogsPage> {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    q.set(key, String(value));
  }
  const qs = q.toString();
  const slice = await officeFetcher<SliceLike<FactoryStatusRowLog>>(
    `${BASE}/logs${qs ? `?${qs}` : ''}`
  );
  return {
    content: slice.content ?? [],
    page: slice.number ?? 0,
    hasNext: slice.last === false,
  };
}
