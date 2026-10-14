import { describe, expect, it } from "vitest";
import {
  appendJobNoBeforeCaret,
  buildConversationJobOptions,
  filterConversationJobOptions,
} from "./conversationJobNo";
import type { FactoryJobStatus, FactoryStatusItemResponse } from "@/types/factoryStatus";

function row(
  id: number,
  orderNo: string,
  status: FactoryJobStatus,
  orderDate: string | null,
  jobNo: string | null = null,
  details = "Roller blinds"
): FactoryStatusItemResponse {
  return {
    id,
    orderNo,
    jobNo,
    details,
    status,
    orderDate,
    sheet: status === "PICKED_UP" ? "PICKED_UP" : "WIP",
    pickedUpDate: status === "PICKED_UP" ? "2026-10-01" : null,
    excelRowNumber: id,
  };
}

describe("buildConversationJobOptions", () => {
  it("같은 JOB#(대소문자 무시)는 하나로 합치고 상태·W#를 모은다", () => {
    const options = buildConversationJobOptions([
      row(1, "W08-85", "IN_PROGRESS", "2026-09-01", "W1"),
      row(2, "w08-85", "PICKED_UP", "2026-09-03", "W2"),
    ]);
    expect(options).toHaveLength(1);
    expect(options[0].jobNo).toBe("W08-85");
    expect(options[0].statuses).toEqual(["IN_PROGRESS", "PICKED_UP"]);
    expect(options[0].wNumbers).toEqual(["W1", "W2"]);
    expect(options[0].latestOrderDate).toBe("2026-09-03");
  });

  it("HOLD_CANCELLED·빈 JOB#는 빼고 orderDate desc 정렬", () => {
    const options = buildConversationJobOptions([
      row(1, "A-1", "READY", "2026-09-01"),
      row(2, "B-2", "HOLD_CANCELLED", "2026-09-05"),
      row(3, "  ", "READY", "2026-09-06"),
      row(4, "C-3", "IN_PROGRESS", "2026-09-04"),
      row(5, "D-4", "UNKNOWN", null),
    ]);
    expect(options.map((o) => o.jobNo)).toEqual(["C-3", "A-1", "D-4"]);
  });
});

describe("filterConversationJobOptions", () => {
  const options = buildConversationJobOptions([
    row(1, "W08-85", "READY", "2026-09-01", "12345", "Roller blinds"),
    row(2, "C08-40", "READY", "2026-09-02", null, "Curtains"),
  ]);

  it("JOB#·W#·내용으로 대소문자 무시 검색", () => {
    expect(filterConversationJobOptions(options, "w08").map((o) => o.jobNo)).toEqual(["W08-85"]);
    expect(filterConversationJobOptions(options, "1234").map((o) => o.jobNo)).toEqual(["W08-85"]);
    expect(filterConversationJobOptions(options, "curtain").map((o) => o.jobNo)).toEqual(["C08-40"]);
  });

  it("빈 검색어면 전부", () => {
    expect(filterConversationJobOptions(options, "  ")).toHaveLength(2);
  });
});

describe("appendJobNoBeforeCaret", () => {
  const known = new Set(["W08-85", "W08-86"]);

  it("빈 입력창이면 JOB# + 공백", () => {
    expect(appendJobNoBeforeCaret("", "W08-85", known)).toBe("W08-85 ");
  });

  it("바로 앞이 JOB#면 쉼표로 이어 붙임", () => {
    expect(appendJobNoBeforeCaret("W08-85 ", "W08-86", known)).toBe("W08-85, W08-86 ");
    expect(appendJobNoBeforeCaret("Hi W08-85 ", "W08-86", known)).toBe("Hi W08-85, W08-86 ");
  });

  it("앞이 일반 글자면 공백 하나 띄우고 붙임", () => {
    expect(appendJobNoBeforeCaret("Hi", "W08-85", known)).toBe("Hi W08-85 ");
    expect(appendJobNoBeforeCaret("Hi ", "W08-85", known)).toBe("Hi W08-85 ");
  });
});
