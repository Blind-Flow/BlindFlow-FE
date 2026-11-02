// =============================================================================
// Factory Status 장부 API (#358) — BE OfficeFactoryStatusLedgerController
// 쓰기 API: 행·항목 추가 = F2, 컬럼·목록 관리 = F3, 일괄 수정·삭제 = F7-2
// =============================================================================

import { officeDownload, officeFetcher } from './office';
import type {
  FactoryStatusColumn,
  FactoryStatusColumnCreateRequest,
  FactoryStatusColumnOrderRequest,
  FactoryStatusColumnUpdateRequest,
  FactoryStatusImportResponse,
  FactoryStatusLedgerResponse,
  FactoryStatusLedgerRow,
  FactoryStatusLedgerTab,
  FactoryStatusLogsPage,
  FactoryStatusLogsQuery,
  FactoryStatusOptionList,
  FactoryStatusRowBulkUpdateItem,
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

/**
 * 여러 행 PATCH(#370 — 범위 지우기·덮어쓰기 붙여넣기). 한 트랜잭션: 하나라도 실패하면 아무것도 저장 안 됨.
 * 응답 = 요청한 행 전부의 최신 값(요청 순서, 안 바뀐 행 포함).
 * 404 result = 없는 rowId 목록(409보다 먼저), 409 result = 어긋난 행들의 최신 값, 400 result = 첫 오류 {rowId, field}.
 */
export function updateFactoryStatusRows(
  rows: FactoryStatusRowBulkUpdateItem[]
): Promise<FactoryStatusLedgerRow[]> {
  return officeFetcher<FactoryStatusLedgerRow[]>(`${BASE}/rows`, {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: JSON.stringify({ rows }),
  });
}

/** 여러 행 hard delete(#370, DELETE에 본문을 싣지 않으려고 POST). 한 트랜잭션, 없는 행 404(result = rowId 목록) */
export async function deleteFactoryStatusRows(rowIds: number[]): Promise<void> {
  await officeFetcher<null>(`${BASE}/rows/delete`, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ rowIds }),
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

// ----------------------------------------------------------------------------- 컬럼·목록 관리(F3)
// 컬럼 API 응답 = 컬럼 정의 전체(재번호로 다른 컬럼 version도 바뀌므로 화면은 통째로 교체).
// 409(컬럼 version 4092·순서 id 집합 4093)의 result도 최신 컬럼 정의 전체.

/** 동적 컬럼 삽입(afterColumnId 뒤, null = 맨 앞) */
export function createFactoryStatusColumn(
  request: FactoryStatusColumnCreateRequest
): Promise<FactoryStatusColumn[]> {
  return officeFetcher<FactoryStatusColumn[]>(`${BASE}/columns`, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(request),
  });
}

/** 라벨·그룹·타입·목록·숨김 변경. 고정 컬럼은 라벨·그룹만(나머지 400) */
export function updateFactoryStatusColumn(
  columnId: number,
  request: FactoryStatusColumnUpdateRequest
): Promise<FactoryStatusColumn[]> {
  return officeFetcher<FactoryStatusColumn[]>(`${BASE}/columns/${columnId}`, {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: JSON.stringify(request),
  });
}

/** 순서 일괄 변경(드래그). version은 보지 않고 id 집합만 검사 */
export function reorderFactoryStatusColumns(
  request: FactoryStatusColumnOrderRequest
): Promise<FactoryStatusColumn[]> {
  return officeFetcher<FactoryStatusColumn[]>(`${BASE}/columns/order`, {
    method: 'PUT',
    headers: JSON_HEADERS,
    body: JSON.stringify(request),
  });
}

/** 여러 컬럼의 그룹을 한 번에(상위 헤더 이름 변경·그룹 지정). null = 그룹 풀기 */
export function changeFactoryStatusColumnGroup(
  columnIds: number[],
  groupLabel: string | null
): Promise<FactoryStatusColumn[]> {
  return officeFetcher<FactoryStatusColumn[]>(`${BASE}/columns/group`, {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: JSON.stringify({ columnIds, groupLabel }),
  });
}

/** 드롭다운 목록 추가. 응답 = 만든 목록(항목 없음) */
export function createFactoryStatusOptionList(name: string): Promise<FactoryStatusOptionList> {
  return officeFetcher<FactoryStatusOptionList>(`${BASE}/option-lists`, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ name }),
  });
}

/** 목록 이름 변경(대소문자 무시 중복 409). 응답 = 목록 전체 */
export function renameFactoryStatusOptionList(
  listId: number,
  name: string
): Promise<FactoryStatusOptionList> {
  return officeFetcher<FactoryStatusOptionList>(`${BASE}/option-lists/${listId}`, {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: JSON.stringify({ name }),
  });
}

/** 항목 이름 변경·숨김(바뀐 값만). 행 값은 그대로. 응답 = 그 항목이 속한 목록 전체 */
export function updateFactoryStatusOption(
  optionId: number,
  changes: { label?: string; hidden?: boolean }
): Promise<FactoryStatusOptionList> {
  return officeFetcher<FactoryStatusOptionList>(`${BASE}/options/${optionId}`, {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: JSON.stringify(changes),
  });
}

/**
 * 장부 엑셀 내보내기(BE-5 #373) — 기존 Job Update 형식 xlsx(WIP·Picked up 두 시트, 탭·필터와 무관하게 장부 전체).
 * 읽기 전용 Office도 가능. 파일 이름은 BE가 정한다(예: NEW_JOB UPDATE List ON 02 NOV 2026.xlsx).
 */
export function exportFactoryStatusLedger(): Promise<{ blob: Blob; filename: string | null }> {
  return officeDownload(`${BASE}/export`);
}

/**
 * 기존 Job Update 엑셀 → 장부 가져오기(BE-6 #367). 컷오버 1회용 — 장부가 비어 있을 때만(아니면 409 4095).
 * 파일 전체가 한 트랜잭션: 실패하면 아무것도 저장 안 됨(400 4014/4015, result = 셀 위치 예: "WIP!D12"). 쓰기 권한자만.
 */
export function importFactoryStatusLedger(file: File): Promise<FactoryStatusImportResponse> {
  const formData = new FormData();
  formData.append('file', file);
  return officeFetcher<FactoryStatusImportResponse>(`${BASE}/import`, { method: 'POST', body: formData });
}
