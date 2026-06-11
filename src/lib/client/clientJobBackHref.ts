import {
  buildClientJobsActiveListQuery,
  parseClientJobActivePhaseInput,
  parseClientJobsActiveTabKey,
  parseClientJobsArchiveTabKey,
  resolveClientJobsActiveListPhase,
  type ClientJobsActiveTabKey,
  type ClientJobsArchiveTabKey,
} from "@/constants/clientJobList";
import type { ClientJobPhase } from "@/constants/clientJobPhase";

export const CLIENT_JOB_NAV_FROM_ARCHIVE = "archive" as const;

export type ClientJobNavFrom = typeof CLIENT_JOB_NAV_FROM_ARCHIVE;

export type ClientJobNavContext = {
  from?: ClientJobNavFrom;
  tab?: ClientJobsArchiveTabKey;
  activeTab?: ClientJobsActiveTabKey;
  keyword?: string;
  phase?: ClientJobPhase;
};

type ClientJobBackInput = {
  from?: string | null;
  tab?: string | null;
  activeTab?: string | null;
  keyword?: string | null;
  phase?: string | null;
  clientPhase?: ClientJobPhase | null;
};

function parseClientJobNavFrom(
  value: string | null | undefined
): ClientJobNavFrom | undefined {
  if (value === CLIENT_JOB_NAV_FROM_ARCHIVE) {
    return CLIENT_JOB_NAV_FROM_ARCHIVE;
  }
  return undefined;
}

export function parseClientJobNavContext(
  searchParams: Pick<URLSearchParams, "get">
): ClientJobNavContext {
  const from = parseClientJobNavFrom(searchParams.get("from"));
  const keywordRaw = searchParams.get("keyword")?.trim();
  const keyword = keywordRaw ? keywordRaw : undefined;

  if (from === CLIENT_JOB_NAV_FROM_ARCHIVE) {
    return {
      from,
      tab: parseClientJobsArchiveTabKey(searchParams.get("tab")),
      keyword,
    };
  }

  const activeTab = parseClientJobsActiveTabKey(searchParams.get("tab"));
  const subPhase = parseClientJobActivePhaseInput(searchParams.get("phase"));
  const phase = resolveClientJobsActiveListPhase(activeTab, subPhase);

  if (activeTab !== "all" || phase) {
    return {
      activeTab: activeTab !== "all" ? activeTab : undefined,
      phase,
    };
  }

  return {};
}

function archiveListHref(
  tab: ClientJobsArchiveTabKey,
  keyword?: string | null
): string {
  const params = new URLSearchParams();
  params.set("tab", tab);
  const keywordTrim = keyword?.trim();
  if (keywordTrim) {
    params.set("keyword", keywordTrim);
  }
  return `/client/jobs/archive?${params.toString()}`;
}

function archiveTabFromClientPhase(
  phase: ClientJobPhase | null | undefined
): ClientJobsArchiveTabKey {
  if (phase === "shipped") return "shipped";
  if (phase === "cancelled") return "cancelled";
  return "all";
}

export function resolveClientJobBackHref(input: ClientJobBackInput): string {
  const from = parseClientJobNavFrom(input.from);
  if (from === CLIENT_JOB_NAV_FROM_ARCHIVE) {
    return archiveListHref(
      parseClientJobsArchiveTabKey(input.tab),
      input.keyword
    );
  }

  const activeTab = parseClientJobsActiveTabKey(
    input.activeTab ?? input.tab ?? undefined
  );
  const subPhase = parseClientJobActivePhaseInput(input.phase ?? undefined);
  const phase = resolveClientJobsActiveListPhase(activeTab, subPhase);

  if (activeTab !== "all" || phase) {
    return `/client/jobs${buildClientJobsActiveListQuery({
      tab: activeTab,
      phase: phase ?? undefined,
    })}`;
  }

  if (
    input.clientPhase === "shipped" ||
    input.clientPhase === "cancelled"
  ) {
    return archiveListHref(archiveTabFromClientPhase(input.clientPhase));
  }

  return "/client/jobs";
}

export function resolveClientJobBackLabel(input: ClientJobBackInput): string {
  const href = resolveClientJobBackHref(input);
  if (href.startsWith("/client/jobs/archive")) {
    return "Back to archive";
  }
  return "Back to jobs";
}

function appendClientJobNavQuery(
  path: string,
  ctx: ClientJobNavContext
): string {
  if (ctx.from === CLIENT_JOB_NAV_FROM_ARCHIVE) {
    const params = new URLSearchParams();
    params.set("from", ctx.from);
    params.set("tab", ctx.tab ?? "all");
    if (ctx.keyword?.trim()) {
      params.set("keyword", ctx.keyword.trim());
    }
    const qs = params.toString();
    return qs ? `${path}?${qs}` : path;
  }

  const tab = ctx.activeTab ?? "all";
  const qs = buildClientJobsActiveListQuery({
    tab,
    phase: ctx.phase,
  });
  return `${path}${qs}`;
}

export function clientJobDetailHref(
  jobId: number,
  ctx: ClientJobNavContext = {}
): string {
  return appendClientJobNavQuery(`/client/jobs/${jobId}`, ctx);
}

export function clientJobsActiveListHref(input: {
  tab?: ClientJobsActiveTabKey;
  phase?: ClientJobPhase;
  page?: number;
} = {}): string {
  return `/client/jobs${buildClientJobsActiveListQuery(input)}`;
}

export function clientJobsArchiveListHref(
  ctx: Pick<ClientJobNavContext, "tab" | "keyword"> = {}
): string {
  return archiveListHref(ctx.tab ?? "all", ctx.keyword);
}

export function clientJobNavContextFromArchiveList(input: {
  tab: ClientJobsArchiveTabKey;
  keyword?: string;
}): ClientJobNavContext {
  return {
    from: CLIENT_JOB_NAV_FROM_ARCHIVE,
    tab: input.tab,
    keyword: input.keyword?.trim() || undefined,
  };
}

export function clientJobNavContextFromActiveList(input: {
  activeTab: ClientJobsActiveTabKey;
  phase?: ClientJobPhase;
}): ClientJobNavContext {
  return {
    activeTab: input.activeTab !== "all" ? input.activeTab : undefined,
    phase: input.phase,
  };
}
