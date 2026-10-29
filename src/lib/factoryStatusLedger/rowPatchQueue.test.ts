import { describe, expect, it, vi } from "vitest";
import { OfficeApiError } from "@/lib/api/office";
import { createRowPatchQueue } from "./rowPatchQueue";
import type { RowPatchQueueCallbacks } from "./rowPatchQueue";
import { applyRowChanges, effectiveChanges, inverseChanges } from "./rowChanges";
import type { FactoryStatusLedgerRow, FactoryStatusRowChanges } from "@/types/factoryStatusLedger";

function row(overrides: Partial<FactoryStatusLedgerRow> = {}): FactoryStatusLedgerRow {
  return {
    rowId: 1,
    orderDate: "2026-09-01",
    orderNo: "ABC-100",
    jobNo: "1",
    details: "ROLLER 3",
    bayNo: null,
    clientCode: "ABC",
    clientName: "Abc Blinds",
    status: "IN_PROGRESS",
    pickedUpDate: null,
    hasInquiry: false,
    note: false,
    extraValues: {},
    version: 0,
    ...overrides,
  };
}

// 요청마다 응답 시점을 테스트가 정하는 가짜 send
function manualSend() {
  const calls: {
    rowId: number;
    version: number;
    changes: FactoryStatusRowChanges;
    resolve: (r: FactoryStatusLedgerRow) => void;
    reject: (e: unknown) => void;
  }[] = [];
  const send = (rowId: number, version: number, changes: FactoryStatusRowChanges) =>
    new Promise<FactoryStatusLedgerRow>((resolve, reject) => {
      calls.push({ rowId, version, changes, resolve, reject });
    });
  return { send, calls };
}

function callbacks() {
  return {
    onRowChange: vi.fn(),
    onRowRemoved: vi.fn(),
    onConflict: vi.fn(),
    onError: vi.fn(),
  } satisfies RowPatchQueueCallbacks;
}

const flush = () => new Promise((r) => setTimeout(r, 0));

const lastShown = (cb: ReturnType<typeof callbacks>): FactoryStatusLedgerRow =>
  cb.onRowChange.mock.calls.at(-1)![0];

describe("rowPatchQueue", () => {
  it("같은 행은 앞 응답의 version으로 순서대로 보낸다", async () => {
    const { send, calls } = manualSend();
    const cb = callbacks();
    const queue = createRowPatchQueue(send, cb);
    const base = row({ version: 3 });

    const first = queue.enqueue(base, { bay_no: "38" });
    const second = queue.enqueue(base, { "col:12": "KIM" });
    expect(calls).toHaveLength(1);
    expect(calls[0].version).toBe(3);
    // 두 입력 모두 바로 화면에
    expect(lastShown(cb).bayNo).toBe("38");
    expect(lastShown(cb).extraValues["12"]).toBe("KIM");

    calls[0].resolve(row({ version: 4, bayNo: "38" }));
    await flush();
    expect(calls).toHaveLength(2);
    expect(calls[1].version).toBe(4);
    // 첫 응답이 와도 두 번째 입력은 화면에 남아 있음
    expect(lastShown(cb).extraValues["12"]).toBe("KIM");

    calls[1].resolve(row({ version: 5, bayNo: "38", extraValues: { "12": "KIM" } }));
    expect(await first).toBe("saved");
    expect(await second).toBe("saved");
    expect(queue.hasPending()).toBe(false);
  });

  it("다른 행끼리는 기다리지 않는다", () => {
    const { send, calls } = manualSend();
    const queue = createRowPatchQueue(send, callbacks());
    void queue.enqueue(row({ rowId: 1 }), { bay_no: "1" });
    void queue.enqueue(row({ rowId: 2 }), { bay_no: "2" });
    expect(calls.map((c) => c.rowId)).toEqual([1, 2]);
  });

  it("400이면 그 입력만 빠지고 뒤 입력은 계속 보낸다", async () => {
    const { send, calls } = manualSend();
    const cb = callbacks();
    const queue = createRowPatchQueue(send, cb);
    const base = row({ version: 3, details: "ROLLER 3" });

    const bad = queue.enqueue(base, { details: null });
    void queue.enqueue(base, { bay_no: "38" });
    calls[0].reject(new OfficeApiError("FACTORYSTATUS4006", "required", { httpStatus: 400 }));
    expect(await bad).toBe("failed");
    expect(cb.onError).toHaveBeenCalledWith(1, expect.any(OfficeApiError), { details: null });
    // DETAILS는 원래 값, BAY#는 대기 중이라 그대로
    expect(lastShown(cb).details).toBe("ROLLER 3");
    expect(lastShown(cb).bayNo).toBe("38");
    expect(calls[1].version).toBe(3);
  });

  it("409면 최신 행으로 바꾸고 대기 중 입력을 모두 버린다", async () => {
    const { send, calls } = manualSend();
    const cb = callbacks();
    const queue = createRowPatchQueue(send, cb);
    const base = row({ version: 3 });
    const latest = row({ version: 7, bayNo: "99" });

    const first = queue.enqueue(base, { bay_no: "38" });
    const second = queue.enqueue(base, { job_no: "2" });
    calls[0].reject(new OfficeApiError("FACTORYSTATUS4091", "conflict", { httpStatus: 409, result: latest }));
    expect(await first).toBe("conflict");
    expect(await second).toBe("conflict");
    expect(calls).toHaveLength(1);
    expect(lastShown(cb)).toEqual(latest);
    expect(cb.onConflict).toHaveBeenCalledWith(1, latest, [{ bay_no: "38" }, { job_no: "2" }]);
    expect(queue.hasPending()).toBe(false);
  });

  it("409 응답에 행이 없으면 latest=null, 화면은 확정 행", async () => {
    const { send, calls } = manualSend();
    const cb = callbacks();
    const queue = createRowPatchQueue(send, cb);
    const base = row({ version: 3 });
    const done = queue.enqueue(base, { bay_no: "38" });
    calls[0].reject(new OfficeApiError("JOB4091", "conflict", { httpStatus: 409 }));
    await done;
    expect(lastShown(cb)).toEqual(base);
    expect(cb.onConflict).toHaveBeenCalledWith(1, null, [{ bay_no: "38" }]);
  });

  it("404면 행 제거를 알리고 대기 중 입력을 버린다", async () => {
    const { send, calls } = manualSend();
    const cb = callbacks();
    const queue = createRowPatchQueue(send, cb);
    const first = queue.enqueue(row(), { bay_no: "38" });
    const second = queue.enqueue(row(), { job_no: "2" });
    calls[0].reject(new OfficeApiError("FACTORYSTATUS4041", "not found", { httpStatus: 404 }));
    expect(await first).toBe("not-found");
    expect(await second).toBe("not-found");
    expect(cb.onRowRemoved).toHaveBeenCalledWith(1);
    expect(calls).toHaveLength(1);
  });

  it("끝난 행을 다시 고치면 새로 받은 행의 version을 쓴다", async () => {
    const { send, calls } = manualSend();
    const queue = createRowPatchQueue(send, callbacks());
    const done = queue.enqueue(row({ version: 3 }), { bay_no: "38" });
    calls[0].resolve(row({ version: 4, bayNo: "38" }));
    await done;
    void queue.enqueue(row({ version: 4, bayNo: "38" }), { bay_no: "40" });
    expect(calls[1].version).toBe(4);
  });

  it("whenIdle: 응답 안 온 PATCH가 모두 끝나야 resolve(실패로 끝나도)", async () => {
    const { send, calls } = manualSend();
    const queue = createRowPatchQueue(send, callbacks());
    await queue.whenIdle(); // 비어 있으면 바로
    void queue.enqueue(row({ rowId: 1 }), { bay_no: "38" });
    void queue.enqueue(row({ rowId: 2 }), { bay_no: "40" });
    let idle = false;
    void queue.whenIdle().then(() => (idle = true));
    calls[0].resolve(row({ rowId: 1, version: 1, bayNo: "38" }));
    await flush();
    expect(idle).toBe(false);
    calls[1].reject(new OfficeApiError("FACTORYSTATUS4091", "conflict", { httpStatus: 409 }));
    await flush();
    expect(idle).toBe(true);
  });
});

describe("rowChanges", () => {
  it("applyRowChanges: 고정 필드·문의·동적 컬럼(null = 키 삭제)", () => {
    const next = applyRowChanges(row({ extraValues: { "5": "A", "6": "B" } }), {
      status: "READY_FOR_PICKUP",
      has_inquiry: "true",
      "col:5": null,
      "col:7": "KIM",
    });
    expect(next.status).toBe("READY_FOR_PICKUP");
    expect(next.hasInquiry).toBe(true);
    expect(next.extraValues).toEqual({ "6": "B", "7": "KIM" });
  });

  it("effectiveChanges: 값이 그대로인 키는 빼고 빈 문자열은 null", () => {
    const r = row({ bayNo: "38", extraValues: { "5": "A" } });
    expect(effectiveChanges(r, { bay_no: "38", "col:5": "A" })).toEqual({});
    expect(effectiveChanges(r, { bay_no: "", has_inquiry: "false" })).toEqual({ bay_no: null });
  });

  it("inverseChanges: 지금 값으로 되돌리는 changes", () => {
    const r = row({ bayNo: null, status: "HOLD", extraValues: { "5": "A" } });
    expect(inverseChanges(r, { bay_no: "38", status: "CANCELLED", "col:5": null })).toEqual({
      bay_no: null,
      status: "HOLD",
      "col:5": "A",
    });
  });
});
