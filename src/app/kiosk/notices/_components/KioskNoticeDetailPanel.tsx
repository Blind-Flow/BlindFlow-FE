"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Loader2, Pin } from "lucide-react";
import { useParams } from "next/navigation";
import { getKioskNotice } from "@/lib/api/kioskNotices";
import { formatKioskNoticeError } from "@/lib/kiosk/kioskNoticeErrors";
import { hasKioskCredentials } from "@/lib/kiosk/kioskCredentials";
import { formatIsoLocalDateTime } from "@/lib/datetime/formatIsoLocal";
import type { KioskNoticeDetailResponse } from "@/types/kioskNotice";

export function KioskNoticeDetailPanel() {
  const params = useParams();
  const noticeId =
    typeof params.noticeId === "string" ? parseInt(params.noticeId, 10) : NaN;

  const [notice, setNotice] = useState<KioskNoticeDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (Number.isNaN(noticeId)) return;
    if (!hasKioskCredentials()) {
      setError("Configure device credentials in Setup to view notices.");
      setNotice(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await getKioskNotice(noticeId);
      setNotice(data);
    } catch (err) {
      setError(formatKioskNoticeError(err, "Failed to load notice."));
      setNotice(null);
    } finally {
      setLoading(false);
    }
  }, [noticeId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (Number.isNaN(noticeId)) {
    return <p className="text-base text-red-800">Invalid notice.</p>;
  }

  if (!hasKioskCredentials()) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
        <p className="max-w-lg text-lg text-slate-700 md:text-xl">
          Configure device credentials in Setup to view notices.
        </p>
        <Link
          href="/kiosk/setup"
          className="rounded-lg border border-[#0070ba] bg-white px-5 py-2.5 text-base font-semibold text-[#0070ba] hover:bg-slate-50"
        >
          Open Setup
        </Link>
      </div>
    );
  }

  if (loading && !notice) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-base text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
        Loading notice…
      </div>
    );
  }

  if (error && !notice) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-6">
        <Link
          href="/kiosk/notices"
          className="mb-4 inline-flex min-h-12 items-center text-base font-medium text-[#0070ba] md:text-lg"
        >
          ← Back
        </Link>
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-base text-red-800">
          {error}
        </div>
      </div>
    );
  }

  if (!notice) return null;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <Link
        href="/kiosk/notices"
        className="mb-4 inline-flex min-h-12 items-center text-base font-medium text-[#0070ba] md:text-lg"
      >
        ← Back
      </Link>

      <article className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <header className="border-b border-slate-200 px-4 py-4 md:px-6 md:py-5">
          {notice.isPinned ? (
            <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-sm font-medium text-amber-800 ring-1 ring-amber-200">
              <Pin className="h-4 w-4" aria-hidden />
              Pinned
            </span>
          ) : null}
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
            {notice.title?.trim() || "—"}
          </h1>
          <p className="mt-2 text-sm text-slate-500 md:text-base">
            By {notice.userName?.trim() || "—"} ·{" "}
            {formatIsoLocalDateTime(notice.createdAt) || "—"}
          </p>
        </header>
        <div className="px-4 py-4 md:px-6 md:py-5">
          <div className="whitespace-pre-wrap break-words text-base leading-relaxed text-slate-800 md:text-lg">
            {notice.content?.trim() ? notice.content : "—"}
          </div>
        </div>
      </article>
    </div>
  );
}
