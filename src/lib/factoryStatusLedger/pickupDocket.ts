// Pickup docket(F6) — 선택한 장부 행을 Client별 docket으로 묶고, 날짜·파일 이름을 만든다.
// 양식 = 이사님 "Delivery/PICK UP Docket"(2026-11-02 샘플). PDF 그리기는 PickupDocketDocument.

import type { FactoryStatusLedgerRow } from '@/types/factoryStatusLedger';

/** docket 한 장(Client 1곳). 여러 Client를 고르면 Client마다 한 장씩 한 PDF로 */
export interface PickupDocketGroup {
  /** 묶음 키 — client_code, 없으면 NO_CLIENT_KEY */
  key: string;
  clientCode: string | null;
  /** Customer 칸 — 등록된 Client 이름, 미등록이면 client_code, 그것도 없으면 빈칸 */
  customer: string;
  /** 등록된 Client인지(미등록 = 이름 대신 코드가 찍힘 → 미리보기 안내) */
  registered: boolean;
  /** 장부 순서 그대로 */
  rows: FactoryStatusLedgerRow[];
}

export const NO_CLIENT_KEY = '__no_client__';

/**
 * 메모 행(F8)은 Job이 아니라 뺀다. Client 순서 = 장부에서 처음 나온 순서, 행 순서 = 장부 순서.
 * client_code가 없는 행(JOB#에 '-' 없음)은 한 장으로 모은다.
 */
export function groupDocketRows(rows: FactoryStatusLedgerRow[]): {
  groups: PickupDocketGroup[];
  notesSkipped: number;
} {
  const groups = new Map<string, PickupDocketGroup>();
  let notesSkipped = 0;
  for (const row of rows) {
    if (row.note) {
      notesSkipped++;
      continue;
    }
    const key = row.clientCode ?? NO_CLIENT_KEY;
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        clientCode: row.clientCode,
        customer: row.clientName ?? row.clientCode ?? '',
        registered: row.clientName !== null,
        rows: [],
      };
      groups.set(key, group);
    }
    group.rows.push(row);
  }
  return { groups: [...groups.values()], notesSkipped };
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** docket 표 날짜 — 샘플과 같은 dd/MM/yy(30/09/26). ISO가 아닌 원문은 그대로, null은 빈칸 */
export function formatDocketDate(value: string | null): string {
  if (!value) return '';
  const m = ISO_DATE.exec(value);
  return m ? `${m[3]}/${m[2]}/${m[1].slice(2)}` : value;
}

/** 파일 이름 날짜 — 엑셀 내보내기와 같은 dd MMM yyyy(02 NOV 2026) */
function fileDate(iso: string): string {
  const m = ISO_DATE.exec(iso);
  return m ? `${m[3]} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : iso;
}

/**
 * `Pickup docket (IBAS) 21 OCT 2026.pdf` — Client 2~3곳은 쉼표, 4곳 이상은 `(IBAS +3)`.
 * 날짜 = 미리보기에서 입력한 픽업 날짜. client_code 없는 묶음은 `NO CODE`.
 */
export function docketFileName(groups: PickupDocketGroup[], pickupDate: string): string {
  const codes = groups.map((g) => g.clientCode ?? 'NO CODE');
  const label = codes.length <= 3 ? codes.join(', ') : `${codes[0]} +${codes.length - 1}`;
  return `Pickup docket (${label}) ${fileDate(pickupDate)}.pdf`;
}
