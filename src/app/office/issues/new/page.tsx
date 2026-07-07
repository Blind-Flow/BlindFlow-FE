"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { getJob } from "@/lib/api/jobs";
import { postOfficeIssue } from "@/lib/api/officeIssues";
import { formatOfficeIssueError, officeIssueFieldErrors } from "@/lib/office/issueErrors";
import { IssueCreateForm, type IssueCreateFormValues } from "../_components/IssueCreateForm";

function OfficeIssueNewPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const jobIdParam = searchParams.get("jobId");
  const stepIdParam = searchParams.get("stepId");

  const jobId = jobIdParam ? parseInt(jobIdParam, 10) : NaN;
  const initialStepId = stepIdParam ? parseInt(stepIdParam, 10) : null;

  const [jobNo, setJobNo] = useState<string | null>(null);
  const [loadingJob, setLoadingJob] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string> | null>(null);

  const backHref = useMemo(() => {
    if (!Number.isNaN(jobId)) return `/office/jobs/${jobId}`;
    return "/office/issues";
  }, [jobId]);

  useEffect(() => {
    if (Number.isNaN(jobId)) {
      setLoadingJob(false);
      return;
    }
    let cancelled = false;
    setLoadingJob(true);
    getJob(jobId)
      .then((job) => {
        if (!cancelled) setJobNo(job.jobNo?.trim() || `#${job.jobId}`);
      })
      .catch(() => {
        if (!cancelled) setJobNo(`#${jobId}`);
      })
      .finally(() => {
        if (!cancelled) setLoadingJob(false);
      });
    return () => {
      cancelled = true;
    };
  }, [jobId]);

  if (Number.isNaN(jobId)) {
    return (
      <div className="space-y-4">
        <Link
          href="/office/issues"
          className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to issues
        </Link>
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          A job is required to create an issue. Open a job and use the Issues tab.
        </div>
      </div>
    );
  }

  const handleSubmit = async (values: IssueCreateFormValues) => {
    setSubmitting(true);
    setError(null);
    setFieldErrors(null);
    try {
      const res = await postOfficeIssue({
        jobId,
        workstationIds: values.workstationIds,
        title: values.title,
        priority: values.priority,
        description: values.description || undefined,
        ...(values.stepId != null ? { stepId: values.stepId } : {}),
        ...(values.itemIds.length > 0 ? { itemIds: values.itemIds } : {}),
      });
      router.push(`/office/issues/${res.issueId}`);
    } catch (err) {
      setFieldErrors(officeIssueFieldErrors(err));
      setError(formatOfficeIssueError(err, "Failed to create issue."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="animate-fade-in mx-auto max-w-4xl">
      <Link
        href={backHref}
        className="mb-4 inline-flex items-center gap-1 text-sm text-slate-600 hover:text-[#0070ba]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to job
      </Link>

      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
        New issue
      </h1>
      <p className="mt-1 text-sm text-slate-500">
        Job {loadingJob ? "…" : jobNo ?? `#${jobId}`}
      </p>

      {error ? (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
          {fieldErrors ? (
            <ul className="mt-2 list-inside list-disc">
              {Object.entries(fieldErrors).map(([k, v]) => (
                <li key={k}>
                  {k}: {v}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <IssueCreateForm
          jobId={jobId}
          jobNo={jobNo ?? undefined}
          initialStepId={initialStepId}
          submitting={submitting}
          onSubmit={(v) => void handleSubmit(v)}
        />
      </div>
    </div>
  );
}

export default function OfficeIssueNewPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading…
        </div>
      }
    >
      <OfficeIssueNewPageContent />
    </Suspense>
  );
}
