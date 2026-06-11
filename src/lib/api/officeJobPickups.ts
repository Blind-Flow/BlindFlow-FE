// =============================================================================
// Office — Job 픽업 라운드 목록, ad-hoc, 인계 서명 프리사인·확정
// =============================================================================

import { officeFetcher } from "./office";
import type {
  OfficeJobPickupAdHocBody,
  OfficeJobPickupDetailResponse,
  OfficeJobPickupRoundItem,
  OfficePickupSignaturePresignDownloadBody,
  OfficePickupSignaturePresignDownloadResult,
  OfficePickupSignaturePresignUploadBody,
  OfficePickupSignaturePresignUploadResult,
  OfficePickupSignBody,
  OfficePickupSignResult,
} from "@/types/officePickupSignature";

function jobPickupsPath(jobId: number): string {
  return `/office/jobs/${encodeURIComponent(String(jobId))}/pickups`;
}

/** GET /office/jobs/{jobId}/pickups — Job별 픽업 라운드 목록 */
export function getOfficeJobPickups(
  jobId: number
): Promise<OfficeJobPickupRoundItem[]> {
  return officeFetcher<OfficeJobPickupRoundItem[]>(jobPickupsPath(jobId));
}

/** GET /office/jobs/{jobId}/pickups/{pickupId} — 라운드 상세(인계·서명 URL 포함) */
export function getOfficeJobPickupDetail(
  jobId: number,
  pickupId: number
): Promise<OfficeJobPickupDetailResponse> {
  return officeFetcher<OfficeJobPickupDetailResponse>(
    `${jobPickupsPath(jobId)}/${encodeURIComponent(String(pickupId))}`
  );
}

/** POST /office/jobs/{jobId}/pickups/ad-hoc — 조기(임시) 픽업 라운드 생성 */
export function postOfficeJobPickupAdHoc(
  jobId: number,
  body: OfficeJobPickupAdHocBody
): Promise<OfficeJobPickupRoundItem> {
  return officeFetcher<OfficeJobPickupRoundItem>(
    `${jobPickupsPath(jobId)}/ad-hoc`,
    {
      method: "POST",
      body: JSON.stringify(body),
    }
  );
}

function signaturesBase(jobId: number, pickupId: number): string {
  return `${jobPickupsPath(jobId)}/${encodeURIComponent(String(pickupId))}/signatures`;
}

/** POST .../signatures/presign — 서명 이미지 업로드용 URL 발급 */
export function postOfficeJobPickupSignaturePresignUpload(
  jobId: number,
  pickupId: number,
  body: OfficePickupSignaturePresignUploadBody
): Promise<OfficePickupSignaturePresignUploadResult> {
  return officeFetcher<OfficePickupSignaturePresignUploadResult>(
    `${signaturesBase(jobId, pickupId)}/presign`,
    {
      method: "POST",
      body: JSON.stringify(body),
    }
  );
}

/** POST .../signatures/presign-download — 서명 이미지 조회용 URL 발급 */
export function postOfficeJobPickupSignaturePresignDownload(
  jobId: number,
  pickupId: number,
  body: OfficePickupSignaturePresignDownloadBody
): Promise<OfficePickupSignaturePresignDownloadResult> {
  return officeFetcher<OfficePickupSignaturePresignDownloadResult>(
    `${signaturesBase(jobId, pickupId)}/presign-download`,
    {
      method: "POST",
      body: JSON.stringify(body),
    }
  );
}

/** POST /office/jobs/{jobId}/pickup/sign — 최종 인계 서명 확정 */
export function postOfficeJobPickupSign(
  jobId: number,
  body: OfficePickupSignBody
): Promise<OfficePickupSignResult> {
  const path = `/office/jobs/${encodeURIComponent(String(jobId))}/pickup/sign`;
  return officeFetcher<OfficePickupSignResult>(path, {
    method: "POST",
    body: JSON.stringify(body),
  });
}
