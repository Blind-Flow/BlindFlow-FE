"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Loader2, Pin } from "lucide-react";
import { useParams } from "next/navigation";
import { getClientNotice } from "@/lib/api/clientNotices";
import { formatClientNoticeError } from "@/lib/client/clientNoticeErrors";
import { formatIsoLocalDateTime } from "@/lib/datetime/formatIsoLocal";
import type { ClientNoticeDetailResponse } from "@/types/clientNotice";

export function ClientNoticeDetailPanel() {
  const params = useParams();
  const noticeId =
    typeof params.noticeId === "string" ? parseInt(params.noticeId, 10) : NaN;

  const [notice, setNotice] = useState<ClientNoticeDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (Number.isNaN(noticeId)) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getClientNotice(noticeId);
      setNotice(data);
    } catch (err) {
      setError(formatClientNoticeError(err, "Failed to load notice."));
      setNotice(null);
    } finally {
      setLoading(false);
    }
  }, [noticeId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (Number.isNaN(noticeId)) {
    return (
      <div className="mx-auto max-w-lg px-4 py-8">
        <p className="text-sm text-red-800">Invalid notice.</p>
      </div>
    );
  }

  if (loading && !notice) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        Loading notice…
      </div>
    );
  }

  if (error && !notice) {
    return (
      <div className="mx-auto w-full max-w-lg px-4 py-4">
        <Link
          href="/client/notices"
          className="mb-4 inline-flex min-h-[44px] items-center text-sm font-medium text-[#0070ba]"
        >
          ← Back
        </Link>
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      </div>
    );
  }

  if (!notice) return null;

  return (
    <div className="mx-auto w-full max-w-lg flex-1 px-4 py-4">
      <Link
        href="/client/notices"
        className="mb-4 inline-flex min-h-[44px] items-center text-sm font-medium text-[#0070ba]"
      >
        ← Back
      </Link>

      <article className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <header className="border-b border-slate-200 px-4 py-4">
          {notice.isPinned ? (
            <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
              <Pin className="h-3 w-3" aria-hidden />
              Pinned
            </span>
          ) : null}
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            {notice.title?.trim() || "—"}
          </h1>
          <p className="mt-2 text-xs text-slate-500">
            By {notice.userName?.trim() || "—"} ·{" "}
            {formatIsoLocalDateTime(notice.createdAt) || "—"}
          </p>
        </header>
        <div className="px-4 py-4">
          <div className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-800">
            {notice.content?.trim() ? notice.content : "—"}
          </div>
        </div>
      </article>
    </div>
  );
}
