/**
 * Order number에서 Client 코드 뽑기 — 장부 규칙(BE FactoryStatusClientCodes.fromOrderNo)과 같음.
 * 첫 '-' 앞 토큰. '-'가 없거나 맨 앞이면 null.
 */
export function clientCodeFromOrderNo(orderNo: string): string | null {
  const trimmed = orderNo.trim();
  const dashIndex = trimmed.indexOf("-");
  if (dashIndex <= 0) return null;
  const code = trimmed.slice(0, dashIndex).trim();
  return code || null;
}

/** 검색 결과 중 코드가 정확히 같은(대소문자 무시) Client가 하나일 때만 그 Client */
export function findUniqueClientByCode<T extends { code?: string | null }>(
  clients: T[],
  code: string
): T | null {
  const target = code.trim().toLowerCase();
  const matches = clients.filter(
    (c) => (c.code ?? "").trim().toLowerCase() === target
  );
  return matches.length === 1 ? matches[0] : null;
}
