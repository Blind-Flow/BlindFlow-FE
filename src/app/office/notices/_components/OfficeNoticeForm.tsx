"use client";

import { Loader2 } from "lucide-react";
import {
  NOTICE_AUDIENCE_LABELS,
  NOTICE_AUDIENCE_TYPE,
  NOTICE_TITLE_MAX_LENGTH,
} from "@/constants/officeNotice";
import type { NoticeAudienceType } from "@/types/officeNotice";

export type OfficeNoticeFormValues = {
  title: string;
  content: string;
  audienceType: NoticeAudienceType;
};

const AUDIENCE_OPTIONS: NoticeAudienceType[] = [
  NOTICE_AUDIENCE_TYPE.ALL,
  NOTICE_AUDIENCE_TYPE.CLIENT,
  NOTICE_AUDIENCE_TYPE.KIOSK,
];

type Props = {
  mode: "create" | "edit";
  initialValues?: OfficeNoticeFormValues;
  submitting: boolean;
  fieldErrors?: Record<string, string> | null;
  onSubmit: (values: OfficeNoticeFormValues) => void;
  onCancel: () => void;
};

export function OfficeNoticeForm({
  mode,
  initialValues,
  submitting,
  fieldErrors,
  onSubmit,
  onCancel,
}: Props) {
  const titleId = "office-notice-form-title";
  const audienceId = "office-notice-form-audience";
  const contentId = "office-notice-form-content";

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const title = (form.elements.namedItem("title") as HTMLInputElement).value;
    const content = (form.elements.namedItem("content") as HTMLTextAreaElement)
      .value;
    const audienceType = (form.elements.namedItem("audienceType") as HTMLSelectElement)
      .value as NoticeAudienceType;
    onSubmit({ title: title.trim(), content, audienceType });
  }

  const defaultTitle = initialValues?.title ?? "";
  const defaultContent = initialValues?.content ?? "";
  const defaultAudience =
    initialValues?.audienceType ?? NOTICE_AUDIENCE_TYPE.ALL;

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <div>
        <label
          htmlFor={titleId}
          className="mb-1 block text-sm font-medium text-slate-700"
        >
          Title
        </label>
        <input
          id={titleId}
          name="title"
          type="text"
          required
          maxLength={NOTICE_TITLE_MAX_LENGTH}
          defaultValue={defaultTitle}
          disabled={submitting}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba] disabled:opacity-60"
          placeholder="Notice title"
        />
        <p className="mt-1 text-xs text-slate-500">
          Max {NOTICE_TITLE_MAX_LENGTH} characters.
        </p>
        {fieldErrors?.title ? (
          <p className="mt-1 text-xs text-red-600">{fieldErrors.title}</p>
        ) : null}
      </div>

      <div>
        <label
          htmlFor={audienceId}
          className="mb-1 block text-sm font-medium text-slate-700"
        >
          Audience
        </label>
        <select
          id={audienceId}
          name="audienceType"
          required
          defaultValue={defaultAudience}
          disabled={submitting}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba] disabled:opacity-60"
        >
          {AUDIENCE_OPTIONS.map((value) => (
            <option key={value} value={value}>
              {NOTICE_AUDIENCE_LABELS[value]}
            </option>
          ))}
        </select>
        {fieldErrors?.audienceType ? (
          <p className="mt-1 text-xs text-red-600">{fieldErrors.audienceType}</p>
        ) : null}
      </div>

      <div>
        <label
          htmlFor={contentId}
          className="mb-1 block text-sm font-medium text-slate-700"
        >
          Content
        </label>
        <textarea
          id={contentId}
          name="content"
          required
          rows={12}
          defaultValue={defaultContent}
          disabled={submitting}
          className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba] disabled:opacity-60"
          placeholder="Plain text announcement…"
        />
        <p className="mt-1 text-xs text-slate-500">
          Plain text only. Line breaks are preserved.
        </p>
        {fieldErrors?.content ? (
          <p className="mt-1 text-xs text-red-600">{fieldErrors.content}</p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Saving…
            </>
          ) : mode === "create" ? (
            "Create notice"
          ) : (
            "Save changes"
          )}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function buildNoticePatchBody(
  initial: OfficeNoticeFormValues,
  next: OfficeNoticeFormValues
): Record<string, string> {
  const body: Record<string, string> = {};
  if (next.title !== initial.title.trim()) {
    body.title = next.title;
  }
  if (next.content !== initial.content) {
    body.content = next.content;
  }
  if (next.audienceType !== initial.audienceType) {
    body.audienceType = next.audienceType;
  }
  return body;
}

export { buildNoticePatchBody };
