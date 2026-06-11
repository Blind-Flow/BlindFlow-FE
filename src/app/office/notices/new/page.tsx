"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { postOfficeNotice } from "@/lib/api/officeNotices";
import {
  formatOfficeNoticeError,
  officeNoticeFieldErrors,
} from "@/lib/office/noticeErrors";
import {
  OfficeNoticeForm,
  type OfficeNoticeFormValues,
} from "../_components/OfficeNoticeForm";

export default function OfficeNoticeNewPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string> | null>(
    null
  );

  const handleSubmit = async (values: OfficeNoticeFormValues) => {
    setSubmitting(true);
    setError(null);
    setFieldErrors(null);
    try {
      const res = await postOfficeNotice({
        title: values.title,
        content: values.content,
        audienceType: values.audienceType,
      });
      router.push(`/office/notices/${res.noticeId}`);
    } catch (err) {
      setFieldErrors(officeNoticeFieldErrors(err));
      setError(formatOfficeNoticeError(err, "Failed to create notice."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="animate-fade-in mx-auto max-w-2xl">
      <Link
        href="/office/notices"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#0070ba] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to notices
      </Link>

      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
        New notice
      </h1>
      <p className="mt-1 text-sm text-slate-500">
        Create an announcement for the client portal or kiosk.
      </p>

      {error ? (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      <div className="mt-6">
        <OfficeNoticeForm
          mode="create"
          submitting={submitting}
          fieldErrors={fieldErrors}
          onSubmit={(values) => void handleSubmit(values)}
          onCancel={() => router.push("/office/notices")}
        />
      </div>
    </div>
  );
}
