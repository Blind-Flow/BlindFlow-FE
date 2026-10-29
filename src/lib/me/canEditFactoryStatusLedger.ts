import type { MeResponse } from "@/types/me";

/**
 * Factory Status 장부 쓰기 권한 — Master 항상 + users.can_edit_factory_status 플래그(Terry) (#358).
 * 장부 화면/기존 snapshot 화면 분기에도 같은 조건을 쓴다(컷오버 전까지).
 */
export function canEditFactoryStatusLedger(
  me: Pick<MeResponse, "isMaster" | "canEditFactoryStatus"> | null | undefined
): boolean {
  return me?.isMaster === true || me?.canEditFactoryStatus === true;
}
