import { describe, expect, it } from "vitest";
import { clientCodeFromOrderNo, findUniqueClientByCode } from "./clientCodeFromOrderNo";

describe("clientCodeFromOrderNo", () => {
  it("첫 '-' 앞 토큰", () => {
    expect(clientCodeFromOrderNo("ABC-1234")).toBe("ABC");
    expect(clientCodeFromOrderNo("  abc-12 ")).toBe("abc");
    expect(clientCodeFromOrderNo("WC-JB-001")).toBe("WC");
  });

  it("'-'가 없거나 맨 앞이면 null", () => {
    expect(clientCodeFromOrderNo("ABC1234")).toBeNull();
    expect(clientCodeFromOrderNo("-123")).toBeNull();
    expect(clientCodeFromOrderNo("")).toBeNull();
    expect(clientCodeFromOrderNo(" -1")).toBeNull();
  });
});

describe("findUniqueClientByCode", () => {
  const clients = [
    { clientId: 1, code: "ABC" },
    { clientId: 2, code: "ABCD" },
    { clientId: 3, code: "xy" },
  ];

  it("대소문자 무시 정확히 일치(부분 일치 제외)", () => {
    expect(findUniqueClientByCode(clients, "abc")?.clientId).toBe(1);
    expect(findUniqueClientByCode(clients, "XY")?.clientId).toBe(3);
  });

  it("없거나 여러 개면 null", () => {
    expect(findUniqueClientByCode(clients, "AB")).toBeNull();
    expect(
      findUniqueClientByCode([...clients, { clientId: 4, code: "abc" }], "ABC")
    ).toBeNull();
  });
});
