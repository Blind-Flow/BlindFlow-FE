/** GET /client/jobs/{jobId}/production-steps — `ClientJobProductionStepItemResponse.status` 표시용 */
export const CLIENT_PRODUCTION_STEP_STATUS_LABEL: Record<string, string> = {
  PENDING: "Pending",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  HOLD: "On hold",
};

export function clientProductionStepStatusLabel(status: string): string {
  return CLIENT_PRODUCTION_STEP_STATUS_LABEL[status] ?? status;
}
