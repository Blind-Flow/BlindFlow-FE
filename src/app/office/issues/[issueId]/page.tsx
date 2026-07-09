"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Pencil, Trash2 } from "lucide-react";
import { getJob, getJobSteps } from "@/lib/api/jobs";
import {
  deleteOfficeIssue,
  getOfficeIssue,
  patchOfficeIssueStatus,
} from "@/lib/api/officeIssues";
import {
  formatIssueWorkstationNames,
  isIssueCompleted,
  issueStatusActionLabel,
  issueStatusNextStatus,
} from "@/constants/officeIssue";
import { formatOfficeIssueError } from "@/lib/office/issueErrors";
import { formatIssueItemLabelsFromSnapshots } from "@/lib/issues/issueItemLabel";
import { formatIssueStepDetailLabel } from "@/lib/office/issueFormStepWorkstations";
import type { OfficeIssueDetailResponse } from "@/types/officeIssue";
import type { KioskFieldSchemaItem } from "@/types/kioskSteps";
import { IssueCommentsSection } from "@/components/issues/IssueCommentsSection";
import { IssueImagesSection } from "@/components/issues/IssueImagesSection";
import { IssueItemsSnapshotTable } from "@/components/issues/IssueItemsSnapshotTable";
import { IssuePriorityBadge } from "@/components/issues/IssuePriorityBadge";
import { IssueStatusBadge } from "@/components/issues/IssueStatusBadge";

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
    <span className="inline-flex items-baseline gap-1">
      <span className="text-slate-500">{label}</span>
      <span className="text-slate-900">{children}</span>
    </span>
  );
}

export default function OfficeIssueDetailPage() {
  const params = useParams();
  const router = useRouter();
  const issueId =
    typeof params.issueId === "string" ? parseInt(params.issueId, 10) : NaN;

  const [issue, setIssue] = useState<OfficeIssueDetailResponse | null>(null);
  const [fieldsSchema, setFieldsSchema] = useState<KioskFieldSchemaItem[] | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusPending, setStatusPending] = useState(false);
  const [deletePending, setDeletePending] = useState(false);
  const [commentsRefresh, setCommentsRefresh] = useState(0);

  const load = useCallback(async () => {
    if (Number.isNaN(issueId)) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getOfficeIssue(issueId);
      setIssue(data);

      if (data.stepId != null && data.items.length > 0) {
        try {
          const [stepsRes, job] = await Promise.all([
            getJobSteps(data.jobId),
            getJob(data.jobId),
          ]);
          const step = stepsRes.sections
            .flatMap((s) => s.steps)
            .find((s) => s.stepId === data.stepId);
          const section = job.sections?.find(
            (s) => s.sectionId === step?.sectionId
          );
          setFieldsSchema(
            (section?.fieldsSchema as KioskFieldSchemaItem[] | undefined) ??
              null
          );
        } catch {
          setFieldsSchema(null);
        }
      } else {
        setFieldsSchema(null);
      }
    } catch (err) {
      setError(formatOfficeIssueError(err, "Failed to load issue."));
      setIssue(null);
      setFieldsSchema(null);
    } finally {
      setLoading(false);
    }
  }, [issueId]);

  useEffect(() => {
    void load();
  }, [load]);

  const itemsLabel = useMemo(
    () => formatIssueItemLabelsFromSnapshots(issue?.items ?? []),
    [issue?.items]
  );

  const handleStatus = async () => {
    if (!issue) return;
    const next = issueStatusNextStatus(issue.status);
    const label = issueStatusActionLabel(issue.status);
    if (!next || !label) return;
    if (!confirm(`${label}?`)) return;
    setStatusPending(true);
    try {
      await patchOfficeIssueStatus(issueId, { status: next });
      await load();
    } catch (err) {
      window.alert(formatOfficeIssueError(err, "Failed to update status."));
    } finally {
      setStatusPending(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Delete this issue?")) return;
    setDeletePending(true);
    try {
      await deleteOfficeIssue(issueId);
      router.push("/office/issues");
    } catch (err) {
      window.alert(formatOfficeIssueError(err, "Failed to delete issue."));
    } finally {
      setDeletePending(false);
    }
  };

  if (Number.isNaN(issueId)) {
    return (
      <p className="text-sm text-red-800">Invalid issue ID.</p>
    );
  }

  if (loading && !issue) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading issue…
      </div>
    );
  }

  if (error && !issue) {
    return (
      <div className="space-y-4">
        <Link
          href="/office/issues"
          className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to issues
        </Link>
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      </div>
    );
  }

  if (!issue) return null;

  const completed = isIssueCompleted(issue.status);
  const statusAction = issueStatusActionLabel(issue.status);
  const stepLabel = formatIssueStepDetailLabel(issue.stepId, issue.stepName);

  return (
    <div className="animate-fade-in space-y-6">
      <Link
        href="/office/issues"
        className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-[#0070ba]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to issues
      </Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {issue.title?.trim() || "Issue"}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <IssueStatusBadge status={issue.status} />
            <IssuePriorityBadge priority={issue.priority} />
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Job{" "}
            <Link
              href={`/office/jobs/${issue.jobId}`}
              className="font-medium text-[#0070ba] hover:underline"
            >
              {issue.jobNo?.trim() || `#${issue.jobId}`}
            </Link>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {statusAction ? (
            <button
              type="button"
              disabled={statusPending}
              onClick={() => void handleStatus()}
              className="rounded-lg bg-[#0070ba] px-4 py-2 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
            >
              {statusPending ? "Updating…" : statusAction}
            </button>
          ) : null}
          {!completed ? (
            <Link
              href={`/office/issues/${issueId}/edit`}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Pencil className="h-4 w-4" />
              Edit
            </Link>
          ) : null}
          {!completed ? (
            <button
              type="button"
              disabled={deletePending}
              onClick={() => void handleDelete()}
              className="inline-flex items-center gap-2 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          ) : null}
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white px-4 py-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
          <MetaItem label="Workstations">
            {formatIssueWorkstationNames(issue.workstations)}
          </MetaItem>
          <span className="hidden text-slate-300 sm:inline" aria-hidden>
            ·
          </span>
          <MetaItem label="Step">{stepLabel}</MetaItem>
          {itemsLabel ? (
            <>
              <span className="hidden text-slate-300 sm:inline" aria-hidden>
                ·
              </span>
              <MetaItem label="Items">{itemsLabel}</MetaItem>
            </>
          ) : null}
          {issue.sectionVersionNumber != null ? (
            <>
              <span className="hidden text-slate-300 sm:inline" aria-hidden>
                ·
              </span>
              <MetaItem label="Section">v{issue.sectionVersionNumber}</MetaItem>
            </>
          ) : null}
        </div>

        <p className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-xs text-slate-600">
          <span>
            <span className="text-slate-500">Created</span>{" "}
            {formatIssueDate(issue.createdAt)}
          </span>
          <span className="text-slate-300" aria-hidden>
            ·
          </span>
          <span>
            <span className="text-slate-500">Updated</span>{" "}
            {formatIssueDate(issue.updatedAt)}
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
            <span className="text-slate-500">By</span>{" "}
            {issue.createdByName?.trim() || `#${issue.createdByUserId}`}
          </span>
        </p>

        {issue.description?.trim() ? (
          <div className="mt-3 border-t border-slate-100 pt-3">
            <p className="mb-1 text-xs text-slate-500">Description</p>
            <p className="whitespace-pre-wrap text-sm text-slate-900">
              {issue.description}
            </p>
          </div>
        ) : null}

        {issue.items.length > 0 ? (
          <div className="mt-3 border-t border-slate-100 pt-3">
            <IssueItemsSnapshotTable
              items={issue.items}
              fieldsSchema={fieldsSchema}
            />
          </div>
        ) : null}

        {completed ? (
          <p className="mt-3 text-xs text-slate-500">
            Completed issues cannot be edited. Comments are still allowed.
          </p>
        ) : null}
      </section>

      <IssueImagesSection
        issueId={issueId}
        images={issue.images}
        createdByUserId={issue.createdByUserId}
        mutable={!completed}
        onChanged={() => void load()}
      />

      <IssueCommentsSection
        issueId={issueId}
        refreshKey={commentsRefresh}
        onChanged={() => {
          setCommentsRefresh((k) => k + 1);
          void load();
        }}
      />
    </div>
  );
}
