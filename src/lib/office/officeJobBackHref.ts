import { normalizeOfficeJobStatus } from "@/constants/job";
import {
  parseOfficeJobsArchiveTabKey,
  type OfficeJobsArchiveTabKey,
} from "@/constants/officeJobsArchive";
import { isOfficeTerminalJobStatus } from "@/lib/office/officeTerminalJob";

export const OFFICE_JOB_NAV_FROM_ARCHIVE = "archive" as const;

export type OfficeJobNavFrom = typeof OFFICE_JOB_NAV_FROM_ARCHIVE;

export type OfficeJobNavContext = {
  from?: OfficeJobNavFrom;
  tab?: OfficeJobsArchiveTabKey;
};

type OfficeJobBackInput = {
  from?: string | null;
  tab?: string | null;
  jobStatus?: string | null;
  /** 마지막으로 본 active 목록 URL (queue·page·필터 포함). 없으면 `/office/jobs`. */
  listHref?: string | null;
};

const OFFICE_JOBS_LIST_PATH = "/office/jobs";
const OFFICE_JOBS_LIST_HREF_STORAGE_KEY = "blindflow.office.jobsListHref";
/** 목록 복원 시 다시 열리면 안 되는 1회성/패널 파라미터 */
const OFFICE_JOBS_LIST_TRANSIENT_PARAMS = [
  "jobDeleted",
  "pickupJobId",
  "pickupRequestId",
];

/** Active 목록 URL을 기억 — 상세/편집의 Back to list가 같은 queue·목차로 돌아가도록. */
export function rememberOfficeJobsListHref(search: string): void {
  const params = new URLSearchParams(search);
  for (const key of OFFICE_JOBS_LIST_TRANSIENT_PARAMS) params.delete(key);
  const qs = params.toString();
  try {
    window.sessionStorage.setItem(
      OFFICE_JOBS_LIST_HREF_STORAGE_KEY,
      qs ? `${OFFICE_JOBS_LIST_PATH}?${qs}` : OFFICE_JOBS_LIST_PATH
    );
  } catch {
    /* storage unavailable — fall back to plain list */
  }
}

export function readOfficeJobsListHref(): string | null {
  try {
    const href = window.sessionStorage.getItem(OFFICE_JOBS_LIST_HREF_STORAGE_KEY);
    if (
      href === OFFICE_JOBS_LIST_PATH ||
      href?.startsWith(`${OFFICE_JOBS_LIST_PATH}?`)
    ) {
      return href;
    }
  } catch {
    /* ignore */
  }
  return null;
}

function parseOfficeJobNavFrom(
  value: string | null | undefined
): OfficeJobNavFrom | undefined {
  if (value === OFFICE_JOB_NAV_FROM_ARCHIVE) {
    return OFFICE_JOB_NAV_FROM_ARCHIVE;
  }
  return undefined;
}

export function parseOfficeJobNavContext(
  searchParams: Pick<URLSearchParams, "get">
): OfficeJobNavContext {
  const from = parseOfficeJobNavFrom(searchParams.get("from"));
  if (!from) return {};
  return {
    from,
    tab: parseOfficeJobsArchiveTabKey(searchParams.get("tab")),
  };
}

function archiveHref(tab: OfficeJobsArchiveTabKey): string {
  return `/office/jobs/archive?tab=${encodeURIComponent(tab)}`;
}

function archiveTabFromJobStatus(
  status: string | null | undefined
): OfficeJobsArchiveTabKey {
  const normalized = normalizeOfficeJobStatus(status);
  if (normalized === "shipped") return "shipped";
  if (normalized === "cancelled") return "cancelled";
  return "all";
}

export function resolveOfficeJobBackHref(input: OfficeJobBackInput): string {
  const from = parseOfficeJobNavFrom(input.from);
  if (from === OFFICE_JOB_NAV_FROM_ARCHIVE) {
    return archiveHref(parseOfficeJobsArchiveTabKey(input.tab));
  }
  if (isOfficeTerminalJobStatus(input.jobStatus)) {
    return archiveHref(archiveTabFromJobStatus(input.jobStatus));
  }
  return input.listHref || OFFICE_JOBS_LIST_PATH;
}

export function resolveOfficeJobBackLabel(input: OfficeJobBackInput): string {
  const href = resolveOfficeJobBackHref(input);
  if (href.startsWith(`${OFFICE_JOBS_LIST_PATH}/archive`)) {
    return "Back to archive";
  }
  return "Back to list";
}

function appendOfficeJobNavQuery(
  path: string,
  ctx: OfficeJobNavContext
): string {
  if (!ctx.from) return path;
  const params = new URLSearchParams();
  params.set("from", ctx.from);
  params.set("tab", ctx.tab ?? "all");
  return `${path}?${params.toString()}`;
}

export function officeJobDetailHref(
  jobId: number,
  ctx: OfficeJobNavContext = {}
): string {
  return appendOfficeJobNavQuery(`/office/jobs/${jobId}`, ctx);
}

export function officeJobEditHref(
  jobId: number,
  ctx: OfficeJobNavContext = {}
): string {
  return appendOfficeJobNavQuery(`/office/jobs/${jobId}/edit`, ctx);
}
