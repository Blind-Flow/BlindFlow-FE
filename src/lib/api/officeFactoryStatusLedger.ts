// =============================================================================
// Factory Status 장부 API (#358) — BE OfficeFactoryStatusLedgerController
// 쓰기 API: 행·항목 추가 = F2, 컬럼·목록 관리 = F3
// =============================================================================

import { officeFetcher } from './office';
import type {
  FactoryStatusLedgerResponse,
  FactoryStatusLedgerRow,
  FactoryStatusLedgerTab,
  FactoryStatusLogsPage,
  FactoryStatusLogsQuery,
  FactoryStatusOptionList,
  FactoryStatusRowChanges,
  FactoryStatusRowCreateItem,
  FactoryStatusRowCreateResponse,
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

const JSON_HEADERS = { 'Content-Type': 'application/json' };

/** 행 배열 생성(붙여넣기 N행 / 복제 1행). 한 트랜잭션 — 하나라도 잘못되면 전부 저장 안 됨 */
export function createFactoryStatusRows(
  rows: FactoryStatusRowCreateItem[]
): Promise<FactoryStatusRowCreateResponse> {
  return officeFetcher<FactoryStatusRowCreateResponse>(`${BASE}/rows`, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ rows }),
  });
}

/**
 * 바뀐 필드만 PATCH. 응답 = 갱신된 행 전체(다음 PATCH에 그 version 사용).
 * version 불일치 409(result = 최신 행), 없는 행 404 — 처리는 rowPatchQueue.
 */
export function updateFactoryStatusRow(
  rowId: number,
  version: number,
  changes: FactoryStatusRowChanges
): Promise<FactoryStatusLedgerRow> {
  return officeFetcher<FactoryStatusLedgerRow>(`${BASE}/rows/${rowId}`, {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: JSON.stringify({ version, changes }),
  });
}

/** hard delete(이력에 행 전체가 남음). version은 보내지 않는다 */
export async function deleteFactoryStatusRow(rowId: number): Promise<void> {
  await officeFetcher<null>(`${BASE}/rows/${rowId}`, { method: 'DELETE' });
}

/** 드롭다운 항목 추가(숨긴 같은 이름이면 복구). 응답 = 목록 전체(알파벳순, 숨김 포함) */
export function addFactoryStatusOption(
  listId: number,
  label: string
): Promise<FactoryStatusOptionList> {
  return officeFetcher<FactoryStatusOptionList>(`${BASE}/option-lists/${listId}/options`, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ label }),
  });
}
