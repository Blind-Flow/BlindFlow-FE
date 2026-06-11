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
};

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
  return "/office/jobs";
}

export function resolveOfficeJobBackLabel(input: OfficeJobBackInput): string {
  const href = resolveOfficeJobBackHref(input);
  if (href.startsWith("/office/jobs/archive")) {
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
