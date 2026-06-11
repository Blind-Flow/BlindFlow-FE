"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Loader2,
  Pin,
  PinOff,
  Pencil,
  Trash2,
} from "lucide-react";
import {
  deleteOfficeNotice,
  getOfficeNotice,
  patchOfficeNoticePin,
} from "@/lib/api/officeNotices";
import { formatOfficeNoticeError } from "@/lib/office/noticeErrors";
import { formatIsoLocalDateTime } from "@/lib/datetime/formatIsoLocal";
import type { OfficeNoticeDetailResponse } from "@/types/officeNotice";
import { OfficeNoticeAudienceBadge } from "../_components/OfficeNoticeAudienceBadge";

export default function OfficeNoticeDetailPage() {
  const params = useParams();
  const router = useRouter();
  const noticeId =
    typeof params.noticeId === "string" ? parseInt(params.noticeId, 10) : NaN;

  const [notice, setNotice] = useState<OfficeNoticeDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pinPending, setPinPending] = useState(false);
  const [deletePending, setDeletePending] = useState(false);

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

  const handlePinToggle = async () => {
    if (!notice) return;
    setPinPending(true);
    try {
      const updated = await patchOfficeNoticePin(noticeId, {
        isPinned: !notice.isPinned,
      });
      setNotice(updated);
    } catch (err) {
      window.alert(formatOfficeNoticeError(err, "Failed to update pin."));
    } finally {
      setPinPending(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Delete this notice? This cannot be undone.")) return;
    setDeletePending(true);
    try {
      await deleteOfficeNotice(noticeId);
      router.push("/office/notices");
    } catch (err) {
      window.alert(formatOfficeNoticeError(err, "Failed to delete notice."));
    } finally {
      setDeletePending(false);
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

  if (!notice) return null;

  return (
    <div className="animate-fade-in">
      <Link
        href="/office/notices"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#0070ba] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to notices
      </Link>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/office/notices/${noticeId}/edit`}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Pencil className="h-4 w-4" aria-hidden />
            Edit
          </Link>
          <button
            type="button"
            disabled={pinPending}
            onClick={() => void handlePinToggle()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            {notice.isPinned ? (
              <>
                <PinOff className="h-4 w-4" aria-hidden />
                {pinPending ? "Updating…" : "Unpin"}
              </>
            ) : (
              <>
                <Pin className="h-4 w-4" aria-hidden />
                {pinPending ? "Updating…" : "Pin to top"}
              </>
            )}
          </button>
          <button
            type="button"
            disabled={deletePending}
            onClick={() => void handleDelete()}
            className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
            {deletePending ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>

      <article className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <header className="border-b border-slate-200 px-6 py-5">
          <div className="flex flex-wrap items-start gap-3">
            {notice.isPinned ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
                <Pin className="h-3.5 w-3.5" aria-hidden />
                Pinned
              </span>
            ) : null}
            <OfficeNoticeAudienceBadge audienceType={notice.audienceType} />
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
            {notice.title?.trim() || "—"}
          </h1>
          <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
            <div>
              <dt className="sr-only">Created</dt>
              <dd>
                Created{" "}
                <time dateTime={notice.createdAt}>
                  {formatIsoLocalDateTime(notice.createdAt) || "—"}
                </time>
              </dd>
            </div>
            <div>
              <dt className="sr-only">Views</dt>
              <dd>
                <span className="tabular-nums">{notice.viewCount}</span> views
              </dd>
            </div>
            <div>
              <dt className="sr-only">Author</dt>
              <dd>{notice.userName?.trim() || "—"}</dd>
            </div>
          </dl>
        </header>

        <div className="px-6 py-5">
          <div className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-800">
            {notice.content?.trim() ? notice.content : "—"}
          </div>
        </div>
      </article>
    </div>
  );
}
