"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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

function formatDateTime(iso: string | null) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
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
        <h2 className="mb-4 text-lg font-semibold text-slate-900 md:text-xl">
          Details
        </h2>
        <dl className="grid grid-cols-1 gap-4 text-base md:grid-cols-2 md:text-lg">
          <div>
            <dt className="text-sm font-medium text-slate-500 md:text-base">
              Workstations
            </dt>
            <dd className="mt-1 text-slate-900">
              {formatIssueWorkstationNames(issue.workstations)}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-slate-500 md:text-base">
              Step
            </dt>
            <dd className="mt-1 text-slate-900">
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
            </dd>
          </div>
          {itemsLabel ? (
            <div>
              <dt className="text-sm font-medium text-slate-500 md:text-base">
                Items
              </dt>
              <dd className="mt-1 text-slate-900">{itemsLabel}</dd>
            </div>
          ) : null}
          {issue.sectionVersionId != null ? (
            <div>
              <dt className="text-sm font-medium text-slate-500 md:text-base">
                Section version
              </dt>
              <dd className="mt-1 text-slate-900">#{issue.sectionVersionId}</dd>
            </div>
          ) : null}
          <div>
            <dt className="text-sm font-medium text-slate-500 md:text-base">
              Reported by
            </dt>
            <dd className="mt-1 text-slate-900">
              {issue.createdByName?.trim() || `#${issue.createdByUserId}`}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-slate-500 md:text-base">
              Created
            </dt>
            <dd className="mt-1 text-slate-900">{formatDateTime(issue.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-slate-500 md:text-base">
              Updated
            </dt>
            <dd className="mt-1 text-slate-900">{formatDateTime(issue.updatedAt)}</dd>
          </div>
          {completed && issue.completedAt ? (
            <div>
              <dt className="text-sm font-medium text-slate-500 md:text-base">
                Completed
              </dt>
              <dd className="mt-1 text-slate-900">
                {formatDateTime(issue.completedAt)}
              </dd>
            </div>
          ) : null}
        </dl>
        <div className="mt-5">
          <dt className="text-sm font-medium text-slate-500 md:text-base">
            Description
          </dt>
          <dd className="mt-2 whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-900 md:text-lg">
            {issue.description?.trim() ? issue.description : "—"}
          </dd>
        </div>
        {issue.items.length > 0 ? (
          <div className="mt-5">
            <dt className="mb-2 text-sm font-medium text-slate-500 md:text-base">
              Linked items (snapshot)
            </dt>
            <dd>
              <IssueItemsSnapshotTable
                items={issue.items}
                fieldsSchema={fieldsSchema}
                density="kiosk"
              />
            </dd>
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
