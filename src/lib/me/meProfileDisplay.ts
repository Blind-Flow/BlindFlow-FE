import type { MeResponse } from "@/types/me";

/** UI role label — master is isMaster, not role MASTER */
export function meRoleDisplayLabel(me: Pick<MeResponse, "role" | "isMaster">): string {
  if (me.isMaster) return "Master";
  if (me.role === "OFFICE") return "Office";
  if (me.role === "CLIENT") return "Client";
  if (me.role === "WORKER") return "Worker";
  return me.role;
}

export function buildMePatchBody(
  initial: MeResponse,
  next: { fullName: string; phone: string; address: string }
): Record<string, string> {
  const body: Record<string, string> = {};
  const trimmedName = next.fullName.trim();
  const trimmedPhone = next.phone.trim();
  const trimmedAddress = next.address.trim();

  if (trimmedName !== (initial.fullName ?? "").trim()) {
    body.fullName = trimmedName;
  }

  const initialPhone = initial.phone?.trim() ?? "";
  if (trimmedPhone !== initialPhone) {
    body.phone = trimmedPhone;
  }

  const initialAddress = initial.address?.trim() ?? "";
  if (trimmedAddress !== initialAddress) {
    body.address = trimmedAddress;
  }

  return body;
}
