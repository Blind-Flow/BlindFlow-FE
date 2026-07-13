import { BAY_ASSIGNMENT_TYPE_LABEL } from "@/constants/jobBayAssignment";
import { isDeliverPickupType } from "@/lib/office/officePickupHandoffStep";
import type { BayAssignmentType } from "@/types/bayAssignment";
import type { OfficePickupHandoffDocketRow } from "@/types/officePickupSignature";

const EM_DASH = "—";

/** Handoff Docket — null·빈 문자열·비유한 number → "—" */
export function formatHandoffDocketDisplayText(
  value: string | number | null | undefined
): string {
  if (value == null) return EM_DASH;
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : EM_DASH;
  }
  const trimmed = value.trim();
  return trimmed || EM_DASH;
}

/** assignments.type → 화면 라벨 */
export function formatHandoffDocketBayTypeLabel(
  type: BayAssignmentType | null | undefined
): string {
  if (type == null) return EM_DASH;
  return BAY_ASSIGNMENT_TYPE_LABEL[type] ?? EM_DASH;
}

/** pickups.pickup_type → 화면 라벨 */
export function formatHandoffDocketPickupTypeLabel(
  pickupType: string | null | undefined
): string {
  const raw = (pickupType ?? "").trim();
  if (!raw) return EM_DASH;
  if (isDeliverPickupType(raw)) return "Delivery";
  const normalized = raw.toUpperCase().replace(/\s+/g, " ");
  if (normalized === "PICK UP" || normalized === "PICKUP") return "Pick up";
  return raw;
}

/** ISO datetime 또는 YYYY-MM-DD → DD/MM/YY (시간 없음) */
export function formatHandoffDocketDate(
  value: string | null | undefined
): string {
  if (value == null || value.trim() === "") return EM_DASH;
  const trimmed = value.trim();
  const d = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? `${trimmed}T00:00:00` : trimmed
  );
  if (Number.isNaN(d.getTime())) return EM_DASH;
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = String(d.getFullYear()).slice(-2);
  return `${day}/${month}/${year}`;
}

export function resolveHandoffDocketDeliveryDateDisplay(row: {
  deliveryDate: string | null;
  scheduledAt: string | null;
}): { isConfirmed: boolean; displayDate: string | null } {
  const deliveryDate = row.deliveryDate?.trim() || null;
  const scheduledAt = row.scheduledAt?.trim() || null;
  return {
    isConfirmed: deliveryDate != null,
    displayDate: deliveryDate ?? scheduledAt,
  };
}

function clientIdentityKey(row: OfficePickupHandoffDocketRow): string {
  return `${(row.clientName ?? "").trim()}\0${(row.clientAddress ?? "").trim()}`;
}

/** Docket 행들이 동일 Customer(및 주소)인지 (단건·동일 거래처 Batch) */
export function handoffDocketRowsShareSameClient(
  rows: readonly OfficePickupHandoffDocketRow[]
): boolean {
  if (rows.length === 0) return false;
  const key = clientIdentityKey(rows[0]!);
  return rows.every((row) => clientIdentityKey(row) === key);
}
