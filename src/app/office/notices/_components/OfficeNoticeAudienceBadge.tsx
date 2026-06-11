import {
  NOTICE_AUDIENCE_LABELS,
  isNoticeAudienceType,
} from "@/constants/officeNotice";
import type { NoticeAudienceType } from "@/types/officeNotice";

const AUDIENCE_BADGE_CLASS: Record<NoticeAudienceType, string> = {
  ALL: "bg-slate-100 text-slate-700 ring-slate-200",
  CLIENT: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  KIOSK: "bg-violet-50 text-violet-800 ring-violet-200",
};

export function OfficeNoticeAudienceBadge({
  audienceType,
}: {
  audienceType: string | null | undefined;
}) {
  const raw = String(audienceType ?? "").trim().toUpperCase();
  if (!isNoticeAudienceType(raw)) {
    return (
      <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
        {raw || "—"}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${AUDIENCE_BADGE_CLASS[raw]}`}
    >
      {NOTICE_AUDIENCE_LABELS[raw]}
    </span>
  );
}
