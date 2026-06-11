export type OfficePickupQueueHrefParams = {
  pickupJobId?: number;
  pickupRequestId?: number;
};

/** Build `/office/jobs?queue=pickup` href with optional panel deep-link params. */
export function buildOfficePickupQueueHref(
  params?: OfficePickupQueueHrefParams
): string {
  const searchParams = new URLSearchParams();
  searchParams.set("queue", "pickup");
  if (params?.pickupJobId != null && params.pickupJobId > 0) {
    searchParams.set("pickupJobId", String(params.pickupJobId));
  }
  if (params?.pickupRequestId != null && params.pickupRequestId > 0) {
    searchParams.set("pickupRequestId", String(params.pickupRequestId));
  }
  return `/office/jobs?${searchParams.toString()}`;
}

export function parseOfficePickupQueuePanelParams(
  searchParams: URLSearchParams
): {
  pickupJobId: number | null;
  pickupRequestId: number | null;
} {
  const rawJobId = searchParams.get("pickupJobId");
  const rawRequestId = searchParams.get("pickupRequestId");

  let pickupJobId: number | null = null;
  if (rawJobId != null && rawJobId.trim() !== "") {
    const n = Number.parseInt(rawJobId.trim(), 10);
    if (Number.isInteger(n) && n > 0) pickupJobId = n;
  }

  let pickupRequestId: number | null = null;
  if (rawRequestId != null && rawRequestId.trim() !== "") {
    const n = Number.parseInt(rawRequestId.trim(), 10);
    if (Number.isInteger(n) && n > 0) pickupRequestId = n;
  }

  return { pickupJobId, pickupRequestId };
}
