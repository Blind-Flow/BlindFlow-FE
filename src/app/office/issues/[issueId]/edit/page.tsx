"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { getOfficeIssue, patchOfficeIssue } from "@/lib/api/officeIssues";
import { isIssueCompleted } from "@/constants/officeIssue";
import { formatOfficeIssueError, officeIssueFieldErrors } from "@/lib/office/issueErrors";
import type { OfficeIssueDetailResponse, OfficeIssuePatchRequest } from "@/types/officeIssue";
import { IssueEditForm } from "../../_components/IssueEditForm";

export default function OfficeIssueEditPage() {
  const params = useParams();
  const router = useRouter();
  const issueId =
    typeof params.issueId === "string" ? parseInt(params.issueId, 10) : NaN;

  const [issue, setIssue] = useState<OfficeIssueDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string> | null>(null);

  const load = useCallback(async () => {
    if (Number.isNaN(issueId)) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getOfficeIssue(issueId);
      setIssue(data);
    } catch (err) {
      setError(formatOfficeIssueError(err, "Failed to load issue."));
    } finally {
      setLoading(false);
    }
  }, [issueId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (Number.isNaN(issueId)) {
    return <p className="text-sm text-red-800">Invalid issue ID.</p>;
  }

  if (loading && !issue) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading…
      </div>
    );
  }

  if (error && !issue) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        {error}
      </div>
    );
  }

  if (!issue) return null;

  if (isIssueCompleted(issue.status)) {
    return (
      <div className="space-y-4">
        <Link
          href={`/office/issues/${issueId}`}
          className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to issue
        </Link>
        <p className="text-sm text-slate-600">Completed issues cannot be edited.</p>
      </div>
    );
  }

  const handleSubmit = async (body: Record<string, unknown>) => {
    if (Object.keys(body).length === 0) {
      router.push(`/office/issues/${issueId}`);
      return;
    }
    setSubmitting(true);
    setError(null);
    setFieldErrors(null);
    try {
      await patchOfficeIssue(issueId, body as OfficeIssuePatchRequest);
      router.push(`/office/issues/${issueId}`);
    } catch (err) {
      setFieldErrors(officeIssueFieldErrors(err));
      setError(formatOfficeIssueError(err, "Failed to save issue."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="animate-fade-in mx-auto max-w-4xl space-y-4">
      <Link
        href={`/office/issues/${issueId}`}
        className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-[#0070ba]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to issue
      </Link>

      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
        Edit issue
      </h1>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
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

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <IssueEditForm
          issue={issue}
          submitting={submitting}
          onSubmit={(body) => void handleSubmit(body)}
        />
      </div>
    </div>
  );
}
