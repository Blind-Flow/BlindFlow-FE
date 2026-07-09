"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useKioskWsReload } from "@/lib/notifications/useKioskWsReload";
import { hasKioskCredentials } from "@/lib/kiosk/kioskCredentials";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { IssueCommentsSection } from "@/components/issues/IssueCommentsSection";
import { IssueImagesSection } from "@/components/issues/IssueImagesSection";
import { IssueItemsSnapshotTable } from "@/components/issues/IssueItemsSnapshotTable";
import { IssuePriorityBadge } from "@/components/issues/IssuePriorityBadge";
import { IssueStatusBadge } from "@/components/issues/IssueStatusBadge";
import {
  formatIssueWorkstationNames,
  isIssueCompleted,
} from "@/constants/officeIssue";
import { getKioskIssue } from "@/lib/api/kioskIssues";
import { getKioskStepDetail } from "@/lib/api/kioskSteps";
import { formatIssueItemLabelsFromSnapshots } from "@/lib/issues/issueItemLabel";
import { formatIssueStepDetailLabel } from "@/lib/office/issueFormStepWorkstations";
import { formatKioskIssueError } from "@/lib/kiosk/issueErrors";
import { useKioskWorker } from "@/lib/kiosk/KioskWorkerContext";
import type { KioskIssueDetailResponse } from "@/types/kioskIssue";
import type { KioskFieldSchemaItem } from "@/types/kioskSteps";

function formatIssueDate(iso: string | null) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-AU", { dateStyle: "medium" });
  } catch {
    return iso;
  }
}

function MetaItem({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <span className="inline-flex items-baseline gap-1.5">
      <span className="text-slate-500">{label}</span>
      <span className="text-slate-900">{children}</span>
    </span>
  );
}

function MetaSeparator() {
  return (
    <span className="hidden text-slate-300 sm:inline" aria-hidden>
      ·
    </span>
  );
}

export default function KioskIssueDetailPage() {
  const params = useParams();
  const { sessionWorkerUserId } = useKioskWorker();
  const issueId =
    typeof params.issueId === "string" ? parseInt(params.issueId, 10) : NaN;

  const [issue, setIssue] = useState<KioskIssueDetailResponse | null>(null);
  const [fieldsSchema, setFieldsSchema] = useState<KioskFieldSchemaItem[] | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [commentsRefresh, setCommentsRefresh] = useState(0);

  const load = useCallback(async () => {
    if (Number.isNaN(issueId)) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getKioskIssue(issueId);
      setIssue(data);

      if (data.stepId != null && data.items.length > 0) {
        try {
          const step = await getKioskStepDetail(data.stepId);
          setFieldsSchema(step.fieldsSchema ?? null);
        } catch {
          setFieldsSchema(null);
        }
      } else {
        setFieldsSchema(null);
      }
    } catch (err) {
      setError(formatKioskIssueError(err, "Failed to load issue."));
      setIssue(null);
      setFieldsSchema(null);
    } finally {
      setLoading(false);
    }
  }, [issueId]);

  useEffect(() => {
    void load();
  }, [load]);

  useKioskWsReload(
    useCallback(() => {
      void load();
    }, [load]),
    hasKioskCredentials()
  );

  const itemsLabel = useMemo(
    () => formatIssueItemLabelsFromSnapshots(issue?.items ?? []),
    [issue?.items]
  );

  if (Number.isNaN(issueId)) {
    return <p className="text-base text-red-800 md:text-lg">Invalid issue ID.</p>;
  }

  if (loading && !issue) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-base text-slate-500 md:text-lg">
        <Loader2 className="size-6 animate-spin" aria-hidden />
        Loading issue…
      </div>
    );
  }

  if (error && !issue) {
    return (
      <div className="space-y-4">
        <Link
          href="/kiosk/issues"
          className="inline-flex items-center gap-2 text-base text-slate-600 hover:text-[#0070ba] md:text-lg"
        >
          <ArrowLeft className="size-5" aria-hidden />
          Back to issues
        </Link>
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-base text-red-800 md:text-lg">
          {error}
        </div>
      </div>
    );
  }

  if (!issue) return null;

  const completed = isIssueCompleted(issue.status);
  const stepLabel = formatIssueStepDetailLabel(issue.stepId, issue.stepName);

  return (
    <div className="space-y-6">
      <Link
        href="/kiosk/issues"
        className="inline-flex items-center gap-2 text-base text-slate-600 hover:text-[#0070ba] md:text-lg"
      >
        <ArrowLeft className="size-5" aria-hidden />
        Back to issues
      </Link>

      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
          {issue.title?.trim() || "Issue"}
        </h1>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <IssueStatusBadge status={issue.status} />
          <IssuePriorityBadge priority={issue.priority} />
        </div>
        <p className="mt-3 text-base text-slate-600 md:text-lg">
          Job{" "}
          {issue.stepId != null ? (
            <Link
              href={`/kiosk/steps/${issue.stepId}`}
              className="font-semibold text-[#0070ba] hover:underline"
            >
              {issue.jobNo?.trim() || `#${issue.jobId}`}
            </Link>
          ) : (
            <span className="font-semibold text-slate-900">
              {issue.jobNo?.trim() || `#${issue.jobId}`}
            </span>
          )}
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 md:p-6">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1.5 text-base md:text-lg">
          <MetaItem label="Workstations">
            {formatIssueWorkstationNames(issue.workstations)}
          </MetaItem>
          <MetaSeparator />
          <MetaItem label="Step">
            {issue.stepId != null ? (
              <Link
                href={`/kiosk/steps/${issue.stepId}`}
                className="text-[#0070ba] hover:underline"
              >
                {stepLabel}
              </Link>
            ) : (
              stepLabel
            )}
          </MetaItem>
          {itemsLabel ? (
            <>
              <MetaSeparator />
              <MetaItem label="Items">{itemsLabel}</MetaItem>
            </>
          ) : null}
          {issue.sectionVersionNumber != null ? (
            <>
              <MetaSeparator />
              <MetaItem label="Section">v{issue.sectionVersionNumber}</MetaItem>
            </>
          ) : null}
        </div>

        <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-slate-600 md:text-base">
          <span>
            <span className="text-slate-500">Created</span>{" "}
            {formatIssueDate(issue.createdAt)}
          </span>
          {completed && issue.completedAt ? (
            <>
              <span className="text-slate-300" aria-hidden>
                ·
              </span>
              <span>
                <span className="text-slate-500">Completed</span>{" "}
                {formatIssueDate(issue.completedAt)}
              </span>
            </>
          ) : null}
          <span className="text-slate-300" aria-hidden>
            ·
          </span>
          <span>
            <span className="text-slate-500">Reported by</span>{" "}
            {issue.createdByName?.trim() || `#${issue.createdByUserId}`}
          </span>
        </p>

        {issue.description?.trim() ? (
          <div className="mt-4 border-t border-slate-100 pt-4">
            <p className="text-sm font-medium text-slate-500 md:text-base">
              Description
            </p>
            <p className="mt-2 whitespace-pre-wrap text-base text-slate-900 md:text-lg">
              {issue.description}
            </p>
          </div>
        ) : null}

        {issue.items.length > 0 ? (
          <div className="mt-4 border-t border-slate-100 pt-4">
            <p className="mb-3 text-sm font-medium text-slate-500 md:text-base">
              Linked items
            </p>
            <IssueItemsSnapshotTable
              items={issue.items}
              fieldsSchema={fieldsSchema}
              density="kiosk"
            />
          </div>
        ) : null}

        {completed ? (
          <p className="mt-4 text-sm text-slate-500 md:text-base">
            Completed issues cannot be edited on kiosk. Comments are still allowed.
          </p>
        ) : null}
      </section>

      <IssueImagesSection
        variant="kiosk"
        issueId={issueId}
        images={issue.images}
        createdByUserId={issue.createdByUserId}
        deleteUserId={sessionWorkerUserId}
        mutable={!completed}
        onChanged={() => void load()}
      />

      <IssueCommentsSection
        variant="kiosk"
        issueId={issueId}
        authorUserId={sessionWorkerUserId}
        refreshKey={commentsRefresh}
        onChanged={() => {
          setCommentsRefresh((k) => k + 1);
          void load();
        }}
      />
    </div>
  );
}
