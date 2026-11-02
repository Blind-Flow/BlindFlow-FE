// =============================================================================
// Factory Status 장부 DTO (#358) — 엑셀 업로드(snapshot, factoryStatus.ts)와 별개 도메인
// 컷오버 후 snapshot 쪽 타입을 통째로 지우기 쉽게 파일을 나눈다.
// =============================================================================

// WIP 탭 = PICKED_UP 외 전부(HOLD·CANCELLED 포함), Picked up 탭 = PICKED_UP
export type FactoryStatusLedgerTab = 'WIP' | 'PICKED_UP';

export type FactoryStatusRowStatus =
  | 'IN_PROGRESS'
  | 'READY_FOR_PICKUP'
  | 'PICKED_UP'
  | 'HOLD'
  | 'CANCELLED';

// 고정 컬럼(존재만 고정 — 라벨·그룹·위치는 바뀔 수 있음). 값은 행의 고정 필드에서 읽는다.
export type FactoryStatusSystemField =
  | 'ORDER_DATE'
  | 'ORDER_NO'
  | 'JOB_NO'
  | 'DETAILS'
  | 'BAY_NO'
  | 'STATUS'
  | 'PICKED_UP_DATE';

// 동적 컬럼 입력기 종류. 값은 타입과 무관하게 항상 문자열(형식 안 맞는 기존 값 보존)
export type FactoryStatusValueType = 'TEXT' | 'DATE' | 'SELECT';

export interface FactoryStatusColumn {
  columnId: number;
  systemField: FactoryStatusSystemField | null; // null = 동적 컬럼(값은 row.extraValues[columnId])
  label: string;
  groupLabel: string | null; // 2단 헤더 윗줄. 연속된 같은 값끼리 병합
  valueType: FactoryStatusValueType | null; // 동적 컬럼만, 고정 컬럼은 null
  optionListId: number | null; // SELECT 컬럼만
  sortOrder: number;
  hidden: boolean;
  version: number;
}

export interface FactoryStatusOption {
  optionId: number;
  label: string;
  hidden: boolean;
}

// options는 BE가 대소문자 무시 알파벳순으로 내려줌 — 배열 순서 그대로 쓴다
export interface FactoryStatusOptionList {
  listId: number;
  name: string;
  options: FactoryStatusOption[];
}

export interface FactoryStatusLedgerRow {
  rowId: number;
  orderDate: string | null; // ISO date (yyyy-MM-dd)
  orderNo: string; // JOB#
  jobNo: string | null; // #
  details: string | null;
  bayNo: string | null;
  clientCode: string | null; // 일반 행 = JOB# 첫 '-' 앞 토큰('-'가 없으면 null), 메모 행 = 만들 때 정한 Client
  clientName: string | null; // null = 미매칭(경고 배지)
  status: FactoryStatusRowStatus;
  pickedUpDate: string | null; // ISO date
  hasInquiry: boolean; // 문의 표시(행 색 계산용)
  extraValues: Record<string, string>; // 키 = columnId(문자열)
  version: number; // PATCH에 그대로 보냄
  note: boolean; // 메모 행(Client note, BE #369) — JOB# 글자 하나, 하늘색 고정, Client 화면·건수 제외
}

export interface FactoryStatusLedgerTabCounts {
  wip: number;
  pickedUp: number; // from 기간 기준(픽업일 없는 PICKED_UP 행 포함)
}

// GET /office/factory-status/ledger?tab=&from=
export interface FactoryStatusLedgerResponse {
  tab: FactoryStatusLedgerTab;
  from: string | null; // Picked up 기간 하한(ISO date), null = 전체
  counts: FactoryStatusLedgerTabCounts;
  columns: FactoryStatusColumn[]; // 숨김 포함, sortOrder 순
  optionLists: FactoryStatusOptionList[]; // 숨김 항목 포함
  rows: FactoryStatusLedgerRow[]; // 해당 탭 행, BE 정렬 순
}

// GET /office/factory-status/logs 한 줄
export interface FactoryStatusRowLog {
  logId: number;
  rowId: number; // 삭제된 행이면 더 이상 없을 수 있음
  orderNo: string | null; // 기록 시점 JOB#
  jobNo: string | null;
  fieldName: string; // created / imported / deleted / has_inquiry / 고정 필드명(bay_no, status …)
  fieldLabel: string; // BE가 정한 표시 이름(고정 필드는 현재 컬럼 라벨)
  oldValue: string | null; // deleted면 삭제 직전 행 전체 JSON
  newValue: string | null; // created(복제)면 원본 rowId, imported면 "시트!행"
  changedBy: number | null;
  changedByName: string | null; // 사용자를 못 찾으면 null
  changedAt: string; // ISO datetime
}

export interface FactoryStatusLogsQuery {
  from?: string; // ISO date, 변경 날짜 하한(포함)
  to?: string; // ISO date, 그날 끝까지 포함
  clientCode?: string;
  orderNo?: string; // JOB# 부분 일치
  changedBy?: string; // 수정자 이름 부분 일치
  rowId?: number; // 행 하나의 이력(사이드 패널)
  page?: number;
  size?: number; // 기본 50, 최대 200
}

export interface FactoryStatusLogsPage {
  content: FactoryStatusRowLog[];
  page: number;
  hasNext: boolean;
}

// =============================================================================
// 쓰기 API (#358 F2)
// =============================================================================

// PATCH changes 키 = 이력 field_name. 동적 컬럼은 `col:<columnId>`
export type FactoryStatusRowFixedFieldKey =
  | 'order_date'
  | 'order_no'
  | 'job_no'
  | 'details'
  | 'bay_no'
  | 'status'
  | 'picked_up_date'
  | 'has_inquiry';

export type FactoryStatusRowFieldKey = FactoryStatusRowFixedFieldKey | `col:${number}`;

// 키 없음 = 변경 없음, null = 비움. 값은 전부 문자열(날짜 ISO, 상태 enum 이름, 문의 true/false)
export type FactoryStatusRowChanges = Partial<Record<FactoryStatusRowFieldKey, string | null>>;

// PATCH /office/factory-status/rows/{rowId}
export interface FactoryStatusRowUpdateRequest {
  version: number;
  changes: FactoryStatusRowChanges;
}

// PATCH /office/factory-status/rows 한 행(#370 일괄 수정 — 한 트랜잭션, 하나라도 실패면 전부 저장 안 됨)
export interface FactoryStatusRowBulkUpdateItem {
  rowId: number;
  version: number;
  changes: FactoryStatusRowChanges;
}

// 일괄 수정 400의 result — 첫 오류 하나. field = PATCH 키 형식(order_date, col:12)
export interface FactoryStatusRowFieldError {
  rowId: number;
  field: FactoryStatusRowFieldKey;
}

// POST /office/factory-status/rows 한 행. 붙여넣기 = DATE·JOB#·#·DETAILS만, 복제 = 원본 값 전체 + sourceRowId
// 메모 행 = orderNo(메모 글자) + note: true + clientCode만(나머지 null·생략 — 값이 있으면 BE 400 4017)
export interface FactoryStatusRowCreateItem {
  orderDate: string | null;
  orderNo: string;
  jobNo: string | null;
  details: string | null; // 일반 행은 필수
  bayNo?: string | null;
  status?: FactoryStatusRowStatus; // 생략 = IN_PROGRESS
  pickedUpDate?: string | null;
  hasInquiry?: boolean; // 생략 = false
  extraValues?: Record<string, string>;
  sourceRowId?: number | null;
  note?: boolean; // 생략 = 일반 행
  clientCode?: string | null; // 메모 행 전용 — 우클릭한 행의 clientCode(JOB#와 무관하게 고정)
}

export interface FactoryStatusRowCreateResponse {
  rows: FactoryStatusLedgerRow[]; // 요청 순서
  unmatchedClientCodes: string[];
}

// =============================================================================
// 컬럼·목록 관리 API (#358 F3, BE #365) — 컬럼 API 응답은 모두 컬럼 정의 전체(숨김 포함, sortOrder 순)
// =============================================================================

// POST /office/factory-status/columns — 동적 컬럼만 만들 수 있음
export interface FactoryStatusColumnCreateRequest {
  afterColumnId: number | null; // 이 컬럼 바로 뒤(숨긴 컬럼도 가능), null = 맨 앞
  label: string;
  groupLabel: string | null; // null = 그룹 없음
  valueType: FactoryStatusValueType;
  optionListId?: number | null; // SELECT만, 다른 타입이면 보내지 않음
}

// PATCH /office/factory-status/columns/{columnId} — 바뀐 값만(키 없음 = 변경 없음)
export interface FactoryStatusColumnUpdateRequest {
  version: number;
  label?: string;
  groupLabel?: string; // "" = 그룹에서 빠짐(null은 변경 없음으로 처리됨)
  valueType?: FactoryStatusValueType; // SELECT가 아니게 바꾸면 목록은 BE가 비움
  optionListId?: number;
  hidden?: boolean;
}

// PUT /office/factory-status/columns/order
export interface FactoryStatusColumnOrderRequest {
  columnIds: number[]; // 새 순서의 전체 id(숨김 포함)
  moved?: { columnId: number; groupLabel: string | null }; // 옮긴 컬럼의 이동 후 그룹
}

// POST /office/factory-status/import (BE-6 #367) — 컷오버 1회용, 장부가 비어 있을 때만. 행 자체는 담지 않음(GET /ledger로)
export interface FactoryStatusImportSheetResult {
  imported: number; // 가져온 행(메모 행 제외)
  byStatus: Partial<Record<FactoryStatusRowStatus, number>>;
  notes: number; // 메모 행으로 가져온 수(WIP만)
  skippedRows: number[]; // 건너뛴 엑셀 행 번호(DETAILS 빈 행 등, 구분용 빈 행 제외)
}

export interface FactoryStatusImportReviewRow {
  sheet: 'WIP' | 'PICKED_UP';
  excelRowNumber: number;
  orderNo: string;
  jobNo: string | null;
  status: FactoryStatusRowStatus; // 가져온 상태
  rawColorHex: string | null; // A~D 셀 색(쉼표 구분), null = 무색
}

export interface FactoryStatusImportResponse {
  wip: FactoryStatusImportSheetResult;
  pickedUp: FactoryStatusImportSheetResult;
  needsReview: FactoryStatusImportReviewRow[]; // 색으로 상태를 확정하지 못한 행
  unmatchedClientCodes: string[];
  notesWithoutClient: { excelRowNumber: number; text: string }[]; // JOB#에 Client 코드가 없는 메모(예: cash)
}
