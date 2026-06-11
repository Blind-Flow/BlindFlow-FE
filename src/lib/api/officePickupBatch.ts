// =============================================================================
// Office — 픽업 인계 일괄 presign · 일괄 sign
// =============================================================================

import { officeFetcher, officeFetcherWithMessage } from "./office";
import type {
  OfficePickupBatchPresignBody,
  OfficePickupBatchSignBody,
  OfficePickupBatchSignResultPayload,
  OfficePickupSignaturePresignUploadResult,
} from "@/types/officePickupSignature";

const BASE = "/office/pickups";

/** POST /office/pickups/signatures/batch/presign */
export function postOfficePickupBatchSignaturePresign(
  body: OfficePickupBatchPresignBody
): Promise<OfficePickupSignaturePresignUploadResult> {
  return officeFetcher<OfficePickupSignaturePresignUploadResult>(
    `${BASE}/signatures/batch/presign`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}

/** POST /office/pickups/sign/batch — 성공 시 서버 message + results */
export function postOfficePickupBatchSign(
  body: OfficePickupBatchSignBody
): Promise<{ result: OfficePickupBatchSignResultPayload; message: string }> {
  return officeFetcherWithMessage<OfficePickupBatchSignResultPayload>(
    `${BASE}/sign/batch`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}
