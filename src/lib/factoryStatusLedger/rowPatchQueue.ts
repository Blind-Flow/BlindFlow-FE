import { OfficeApiError } from "@/lib/api/office";
import { applyRowChanges } from "./rowChanges";
import type { FactoryStatusLedgerRow, FactoryStatusRowChanges } from "@/types/factoryStatusLedger";

// =============================================================================
// 행별 순차 PATCH 큐 (#358 F2, 설계 "셀 저장 규칙")
// - version이 행 단위라 같은 행을 연달아 고치면 두 번째 PATCH가 옛 version으로 나가 자기 자신과 409가 난다
//   → 같은 행은 한 번에 하나씩, 앞 응답의 version으로 다음 요청. 다른 행끼리는 병렬.
// - 화면 행 = 서버 확정 행 + 아직 응답 안 온 changes(낙관적 UI). 응답·실패 때마다 다시 계산해 onRowChange로 알린다.
//   실패한 changes만 빠지므로 "원래 값으로 되돌림"이 따로 필요 없고, 뒤에 쌓인 다른 칸 입력은 유지된다.
// - 409: 서버 최신 행으로 바꾸고 그 행의 대기 중 changes를 모두 버림(버린 값은 onConflict로 — 토스트에 표시).
// - 404: 행이 삭제됨 → onRowRemoved, 대기 중 changes도 버림.
// =============================================================================

export type RowPatchOutcome = "saved" | "failed" | "conflict" | "not-found";

export type RowPatchSend = (
  rowId: number,
  version: number,
  changes: FactoryStatusRowChanges
) => Promise<FactoryStatusLedgerRow>;

export interface RowPatchQueueCallbacks {
  /** 화면에 그릴 행이 바뀜(낙관적 반영·응답·실패·409 모두) */
  onRowChange: (row: FactoryStatusLedgerRow) => void;
  /** 404 — 다른 사람이 지운 행 */
  onRowRemoved: (rowId: number) => void;
  /** 409 — latest = 서버 최신 행(응답에 없으면 null, 이때 화면은 옛 확정 행), discarded = 버린 입력 */
  onConflict: (rowId: number, latest: FactoryStatusLedgerRow | null, discarded: FactoryStatusRowChanges[]) => void;
  /** 그 외 실패(400 검증·네트워크) — 그 changes만 빠지고 화면은 원래 값 */
  onError: (rowId: number, error: unknown, changes: FactoryStatusRowChanges) => void;
}

interface PendingPatch {
  changes: FactoryStatusRowChanges;
  resolve: (outcome: RowPatchOutcome) => void;
}

interface RowEntry {
  confirmed: FactoryStatusLedgerRow; // 서버가 마지막으로 돌려준(또는 큐에 처음 들어올 때의) 행
  pending: PendingPatch[]; // [0] = 보내는 중
}

function isLedgerRow(value: unknown): value is FactoryStatusLedgerRow {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as FactoryStatusLedgerRow).rowId === "number" &&
    typeof (value as FactoryStatusLedgerRow).version === "number"
  );
}

export interface RowPatchQueue {
  /**
   * 행 하나에 changes를 저장. row = 지금 화면의 행(그 행이 큐에 없을 때만 확정 행으로 쓴다).
   * 화면은 바로 바뀌고(onRowChange), 결과는 Promise로(Ctrl+Z 기록 여부 판단 등).
   */
  enqueue: (row: FactoryStatusLedgerRow, changes: FactoryStatusRowChanges) => Promise<RowPatchOutcome>;
  /** 응답 안 온 PATCH가 있는지(페이지 이탈 경고) */
  hasPending: () => boolean;
  /** 응답 안 온 PATCH가 전부 끝나면 resolve(일괄 PATCH 전에 — 자기 자신과 409 방지, F7-2) */
  whenIdle: () => Promise<void>;
}

export function createRowPatchQueue(send: RowPatchSend, callbacks: RowPatchQueueCallbacks): RowPatchQueue {
  const entries = new Map<number, RowEntry>();
  const idleWaiters: (() => void)[] = [];

  const removeEntry = (rowId: number) => {
    entries.delete(rowId);
    if (entries.size === 0) idleWaiters.splice(0).forEach((resolve) => resolve());
  };

  const displayRow = (entry: RowEntry) =>
    entry.pending.reduce((row, patch) => applyRowChanges(row, patch.changes), entry.confirmed);

  const finish = (rowId: number, entry: RowEntry) => {
    if (entry.pending.length === 0) removeEntry(rowId);
    else void sendHead(rowId, entry);
  };

  const sendHead = async (rowId: number, entry: RowEntry) => {
    const head = entry.pending[0];
    try {
      const saved = await send(rowId, entry.confirmed.version, head.changes);
      entry.confirmed = saved;
      entry.pending.shift();
      callbacks.onRowChange(displayRow(entry));
      head.resolve("saved");
      finish(rowId, entry);
    } catch (error) {
      const httpStatus = error instanceof OfficeApiError ? error.httpStatus : 0;
      if (httpStatus === 409) {
        const latest = error instanceof OfficeApiError && isLedgerRow(error.result) ? error.result : null;
        const dropped = entry.pending.splice(0);
        removeEntry(rowId);
        callbacks.onRowChange(latest ?? entry.confirmed);
        callbacks.onConflict(rowId, latest, dropped.map((p) => p.changes));
        dropped.forEach((p) => p.resolve("conflict"));
        return;
      }
      if (httpStatus === 404) {
        const dropped = entry.pending.splice(0);
        removeEntry(rowId);
        callbacks.onRowRemoved(rowId);
        dropped.forEach((p) => p.resolve("not-found"));
        return;
      }
      entry.pending.shift();
      callbacks.onRowChange(displayRow(entry));
      callbacks.onError(rowId, error, head.changes);
      head.resolve("failed");
      finish(rowId, entry);
    }
  };

  return {
    enqueue(row, changes) {
      return new Promise<RowPatchOutcome>((resolve) => {
        let entry = entries.get(row.rowId);
        const idle = !entry;
        if (!entry) {
          entry = { confirmed: row, pending: [] };
          entries.set(row.rowId, entry);
        }
        entry.pending.push({ changes, resolve });
        callbacks.onRowChange(displayRow(entry));
        if (idle) void sendHead(row.rowId, entry);
      });
    },
    hasPending: () => entries.size > 0,
    whenIdle: () => (entries.size === 0 ? Promise.resolve() : new Promise<void>((resolve) => idleWaiters.push(resolve))),
  };
}
