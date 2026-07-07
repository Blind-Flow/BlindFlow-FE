"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { IssuePriorityBadge } from "@/components/issues/IssuePriorityBadge";
import { IssueStatusBadge } from "@/components/issues/IssueStatusBadge";
import {
  KioskIssueCreateForm,
  type KioskIssueCreateFormValues,
} from "@/components/issues/KioskIssueCreateForm";
import { getKioskIssues, postKioskIssue } from "@/lib/api/kioskIssues";
import { formatIssueItemLabelsFromItems } from "@/lib/issues/issueItemLabel";
import {
  filterKioskStepVisibleIssues,
  formatKioskIssueStepScopeLabel,
} from "@/lib/kiosk/kioskStepIssues";
import { formatKioskIssueError } from "@/lib/kiosk/issueErrors";
import type { ItemDetailDto } from "@/types/job";
import type { KioskFieldSchemaItem } from "@/types/kioskSteps";
import type { KioskIssueListItemResponse } from "@/types/kioskIssue";
import { KioskOpenIssueBadge } from "@/app/kiosk/_components/KioskOpenIssueBadge";

const ISSUES_PAGE_SIZE = 100;

function formatIssueUpdated(iso: string) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function KioskStepIssuesSection({
  jobId,
  stepId,
  openIssueCount,
  reporterUserId,
  reporterReady,
  items,
  fieldsSchema,
  onIssuesChanged,
  onIssuesLoaded,
}: {
  jobId: number;
  stepId: number;
  openIssueCount: number;
  reporterUserId: number | null;
  reporterReady: boolean;
  items: ItemDetailDto[];
  fieldsSchema?: KioskFieldSchemaItem[] | null;
  onIssuesChanged?: () => void;
  onIssuesLoaded?: (issues: KioskIssueListItemResponse[]) => void;
}) {
  const [issues, setIssues] = useState<KioskIssueListItemResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [createFormKey, setCreateFormKey] = useState(0);
  const onIssuesLoadedRef = useRef(onIssuesLoaded);
  onIssuesLoadedRef.current = onIssuesLoaded;

  const loadIssues = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getKioskIssues({
        jobId,
        page: 0,
        size: ISSUES_PAGE_SIZE,
        sortBy: "updatedAt",
      });
      const visible = filterKioskStepVisibleIssues(res.content, stepId, jobId);
      setIssues(visible);
      onIssuesLoadedRef.current?.(visible);
    } catch (err) {
      setIssues([]);
      onIssuesLoadedRef.current?.([]);
      setError(formatKioskIssueError(err, "Failed to load issues."));
    } finally {
      setLoading(false);
    }
  }, [jobId, stepId]);

  useEffect(() => {
    void loadIssues();
  }, [loadIssues]);

  const handleCreate = async (values: KioskIssueCreateFormValues) => {
    setFormError(null);
    const trimmedTitle = values.title.trim();
    if (!trimmedTitle) {
      setFormError("Title is required.");
      return;
    }
    if (reporterUserId == null) {
      setFormError("Select a worker before reporting an issue.");
      return;
    }
    setSubmitting(true);
    try {
      await postKioskIssue({
        jobId,
        stepId,
        title: trimmedTitle,
        description: values.description.trim() || null,
        priority: values.priority,
        reporterUserId,
        ...(values.itemIds.length > 0 ? { itemIds: values.itemIds } : {}),
      });
      setShowCreate(false);
      setCreateFormKey((k) => k + 1);
      await loadIssues();
      onIssuesChanged?.();
    } catch (err) {
      setFormError(formatKioskIssueError(err, "Failed to create issue."));
    } finally {
      setSubmitting(false);
    }
  };

  const isCompactEmpty =
    !loading && !error && issues.length === 0 && !showCreate;

  const reportIssueButton = (
    <button
      type="button"
      onClick={() => {
        setShowCreate((v) => !v);
        setFormError(null);
      }}
      disabled={!reporterReady}
      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 shadow-sm hover:border-slate-400 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 md:min-h-11 md:px-4 md:text-base"
    >
      <Plus className="size-4 shrink-0 text-slate-500" aria-hidden />
      Report issue
    </button>
  );

  return (
    <section
      id="kiosk-step-issues"
      className={
        isCompactEmpty
          ? "flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/80 px-4 py-3 md:px-5 md:py-3.5"
          : `rounded-xl border bg-white p-5 shadow-sm md:p-6 ${
              openIssueCount > 0
                ? "border-amber-200"
                : "border-slate-200"
            }`
      }
    >
      <div
        className={`flex flex-wrap items-start justify-between gap-3 ${
          isCompactEmpty ? "w-full" : ""
        }`}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2 md:gap-3">
          <h2
            className={
              isCompactEmpty
                ? "text-base font-semibold text-slate-800 md:text-lg"
                : "text-lg font-semibold text-slate-900 md:text-xl"
            }
          >
            Issues
          </h2>
          {isCompactEmpty ? (
            <span className="text-sm text-slate-500 md:text-base">
              No open issues
            </span>
          ) : (
            <KioskOpenIssueBadge count={openIssueCount} size="md" />
          )}
        </div>
        {reportIssueButton}
      </div>

      {!reporterReady && !isCompactEmpty ? (
        <p className="mt-3 text-sm text-slate-600 md:text-base">
          Select a worker to report an issue.
        </p>
      ) : null}

      {!reporterReady && isCompactEmpty ? (
        <p className="w-full text-sm text-slate-500 md:text-base">
          Select a worker to report an issue.
        </p>
      ) : null}

      {showCreate ? (
        <KioskIssueCreateForm
          key={createFormKey}
          submitting={submitting}
          formError={formError}
          items={items}
          fieldsSchema={fieldsSchema}
          onSubmit={handleCreate}
          onCancel={() => {
            setShowCreate(false);
            setFormError(null);
          }}
        />
      ) : null}

      {error ? (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 md:text-base">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div
          className={`flex items-center justify-center gap-2 text-base text-slate-500 md:text-lg ${
            isCompactEmpty ? "w-full py-2" : "mt-6 py-8"
          }`}
        >
          <Loader2 className="size-5 animate-spin" aria-hidden />
          Loading issues…
        </div>
      ) : issues.length === 0 && !showCreate ? null : issues.length > 0 ? (
        <ul className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200">
          {issues.map((issue) => {
            const itemLabel = formatIssueItemLabelsFromItems(
              issue.itemIds ?? [],
              items
            );
            return (
              <li
                key={issue.issueId}
                className="flex flex-col gap-2 px-4 py-4 md:flex-row md:items-center md:justify-between md:gap-4 md:px-5"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/kiosk/issues/${issue.issueId}`}
                    className="text-base font-semibold text-[#0070ba] hover:underline md:text-lg"
                  >
                    {issue.title?.trim() || "—"}
                  </Link>
                  <p className="mt-1 text-sm text-slate-600 md:text-base">
                    {formatKioskIssueStepScopeLabel(issue.stepId, issue.stepName)}
                    {itemLabel ? ` · ${itemLabel}` : ""}
                    {" · "}
                    Updated {formatIssueUpdated(issue.updatedAt)}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <IssueStatusBadge status={issue.status} />
                  <IssuePriorityBadge priority={issue.priority} />
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
