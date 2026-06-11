"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { getOfficeNotice, patchOfficeNotice } from "@/lib/api/officeNotices";
import {
  formatOfficeNoticeError,
  officeNoticeFieldErrors,
} from "@/lib/office/noticeErrors";
import type { OfficeNoticeDetailResponse } from "@/types/officeNotice";
import {
  OfficeNoticeForm,
  buildNoticePatchBody,
  type OfficeNoticeFormValues,
} from "../../_components/OfficeNoticeForm";

export default function OfficeNoticeEditPage() {
  const params = useParams();
  const router = useRouter();
  const noticeId =
    typeof params.noticeId === "string" ? parseInt(params.noticeId, 10) : NaN;

  const [notice, setNotice] = useState<OfficeNoticeDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string> | null>(
    null
  );

  const load = useCallback(async () => {
    if (Number.isNaN(noticeId)) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getOfficeNotice(noticeId);
      setNotice(data);
    } catch (err) {
      setError(formatOfficeNoticeError(err, "Failed to load notice."));
      setNotice(null);
    } finally {
      setLoading(false);
    }
  }, [noticeId]);

  useEffect(() => {
    void load();
  }, [load]);

  const initialValues = useMemo((): OfficeNoticeFormValues | undefined => {
    if (!notice) return undefined;
    return {
      title: notice.title?.trim() ?? "",
      content: notice.content ?? "",
      audienceType: notice.audienceType,
    };
  }, [notice]);

  const handleSubmit = async (values: OfficeNoticeFormValues) => {
    if (!notice || !initialValues) return;

    const patchFields = buildNoticePatchBody(initialValues, values);
    if (Object.keys(patchFields).length === 0) {
      router.push(`/office/notices/${noticeId}`);
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    setFieldErrors(null);
    try {
      await patchOfficeNotice(noticeId, patchFields);
      router.push(`/office/notices/${noticeId}`);
    } catch (err) {
      setFieldErrors(officeNoticeFieldErrors(err));
      setSubmitError(formatOfficeNoticeError(err, "Failed to update notice."));
    } finally {
      setSubmitting(false);
    }
  };

  if (Number.isNaN(noticeId)) {
    return <p className="text-sm text-red-800">Invalid notice ID.</p>;
  }

  if (loading && !notice) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading notice…
      </div>
    );
  }

  if (error && !notice) {
    return (
      <div className="space-y-4">
        <Link
          href="/office/notices"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0070ba] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to notices
        </Link>
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      </div>
    );
  }

  if (!notice || !initialValues) return null;

  return (
    <div className="animate-fade-in mx-auto max-w-2xl">
      <Link
        href={`/office/notices/${noticeId}`}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#0070ba] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to notice
      </Link>

      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
        Edit notice
      </h1>
      <p className="mt-1 text-sm text-slate-500">{notice.title?.trim() || "—"}</p>

      {submitError ? (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {submitError}
        </div>
      ) : null}

      <div className="mt-6">
        <OfficeNoticeForm
          key={notice.noticeId}
          mode="edit"
          initialValues={initialValues}
          submitting={submitting}
          fieldErrors={fieldErrors}
          onSubmit={(values) => void handleSubmit(values)}
          onCancel={() => router.push(`/office/notices/${noticeId}`)}
        />
      </div>
    </div>
  );
}
