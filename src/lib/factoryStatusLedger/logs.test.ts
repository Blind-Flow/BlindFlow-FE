import { describe, expect, it } from "vitest";
import {
  describeRowEvent,
  formatLogDateTime,
  formatLogValue,
  logFromForPeriod,
  logKind,
  parseDeletedRowSnapshot,
} from "./logs";
import type { FactoryStatusRowLog } from "@/types/factoryStatusLedger";

function log(overrides: Partial<FactoryStatusRowLog>): FactoryStatusRowLog {
  return {
    logId: 1,
    rowId: 10,
    orderNo: "ABC-1",
    jobNo: "1",
    fieldName: "bay_no",
    fieldLabel: "BAY#",
    oldValue: null,
    newValue: null,
    changedBy: 1,
    changedByName: "Tony",
    changedAt: "2026-10-27T09:05:30",
    ...overrides,
  };
}

describe("formatLogValue", () => {
  it("날짜·상태·문의 표시를 화면 형식으로, 나머지는 그대로", () => {
    expect(formatLogValue("picked_up_date", "2026-10-27")).toBe("27/10/2026");
    expect(formatLogValue("status", "READY_FOR_PICKUP")).toBe("Ready");
    expect(formatLogValue("has_inquiry", "true")).toBe("On");
    expect(formatLogValue("bay_no", "38")).toBe("38");
    expect(formatLogValue("bay_no", null)).toBeNull();
  });
});

describe("describeRowEvent / logKind", () => {
  it("imported는 엑셀 위치, created는 복제 여부", () => {
    expect(describeRowEvent(log({ fieldName: "imported", newValue: "Picked up!12" }))).toBe(
      "Imported from Excel (Picked up row 12)"
    );
    expect(describeRowEvent(log({ fieldName: "created", newValue: "5" }))).toBe("Row created (duplicated)");
    expect(describeRowEvent(log({ fieldName: "created" }))).toBe("Row created");
    expect(logKind(log({ fieldName: "deleted" }))).toBe("deleted");
    expect(logKind(log({ fieldName: "status" }))).toBe("change");
  });
});

describe("formatLogDateTime", () => {
  it("타임존 변환 없이 dd/MM/yyyy HH:mm", () => {
    expect(formatLogDateTime("2026-10-27T09:05:30.123")).toBe("27/10/2026 09:05");
  });
});

describe("parseDeletedRowSnapshot", () => {
  it("고정 필드만 화면 형식으로, 깨진 JSON은 null", () => {
    const fields = parseDeletedRowSnapshot(
      JSON.stringify({
        order_no: "ABC-1",
        status: "HOLD",
        order_date: "2026-09-01",
        has_inquiry: true,
        extra_values: { "12": "x" },
      })
    );
    expect(fields?.find((f) => f.label === "JOB#")?.value).toBe("ABC-1");
    expect(fields?.find((f) => f.label === "STATUS")?.value).toBe("Hold");
    expect(fields?.find((f) => f.label === "DATE")?.value).toBe("01/09/2026");
    expect(fields?.find((f) => f.label === "Inquiry")?.value).toBe("On");
    expect(fields?.find((f) => f.label === "BAY#")?.value).toBeNull();
    expect(parseDeletedRowSnapshot("{oops")).toBeNull();
  });
});

describe("logFromForPeriod", () => {
  it("오늘 포함 N일, All은 null, 직접 입력은 그대로", () => {
    const today = new Date(2026, 9, 27);
    expect(logFromForPeriod("today", "", today)).toBe("2026-10-27");
    expect(logFromForPeriod("7d", "", today)).toBe("2026-10-21");
    expect(logFromForPeriod("7d", "", new Date(2026, 10, 3))).toBe("2026-10-28");
    expect(logFromForPeriod("30d", "", today)).toBe("2026-09-28");
    expect(logFromForPeriod("all", "", today)).toBeNull();
    expect(logFromForPeriod("custom", "2026-09-01", today)).toBe("2026-09-01");
  });
});
