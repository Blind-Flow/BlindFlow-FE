import { ClientPortalApiError } from "@/lib/api/clientFetcher";
import { CLIENT_PICKUP_REQUEST_ERROR_CODES } from "@/constants/clientPickupRequest";

/** 픽업 제안 API 오류 → 사용자용 메시지 (거래처 포털 영어 UI와 맞춤) */
export function formatPickupRequestApiError(error: unknown): string {
  if (error instanceof ClientPortalApiError) {
    switch (error.code) {
      case CLIENT_PICKUP_REQUEST_ERROR_CODES.DUPLICATE:
        return "A pickup proposal is already pending for this job. Edit or withdraw the existing one.";
      case CLIENT_PICKUP_REQUEST_ERROR_CODES.JOB_STATE:
        return "Pickup proposals are only available once the job is invoiced and not cancelled.";
      case CLIENT_PICKUP_REQUEST_ERROR_CODES.SCHEDULE_STATE:
        return "This proposal can’t be changed in its current status.";
      case CLIENT_PICKUP_REQUEST_ERROR_CODES.SCHEDULE_VERSION:
        return "This proposal was updated elsewhere. The list was refreshed—review and try again.";
      case CLIENT_PICKUP_REQUEST_ERROR_CODES.FORBIDDEN:
        return "You don’t have access to this job.";
      case CLIENT_PICKUP_REQUEST_ERROR_CODES.JOB_NOT_FOUND:
        return "Job not found.";
      default:
        return error.message;
    }
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}
