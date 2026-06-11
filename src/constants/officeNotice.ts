import type { NoticeAudienceType } from "@/types/officeNotice";

export const NOTICE_AUDIENCE_TYPE = {
  ALL: "ALL",
  CLIENT: "CLIENT",
  KIOSK: "KIOSK",
} as const satisfies Record<string, NoticeAudienceType>;

export const NOTICE_AUDIENCE_LABELS: Record<NoticeAudienceType, string> = {
  ALL: "All",
  CLIENT: "Client portal",
  KIOSK: "Kiosk",
};

export const NOTICE_TITLE_MAX_LENGTH = 200;

export const NOTICE_ERROR_CODE = {
  NOT_FOUND: "NOTICE404",
  FORBIDDEN: "NOTICE403",
} as const;

export function isNoticeAudienceType(value: string): value is NoticeAudienceType {
  return (
    value === NOTICE_AUDIENCE_TYPE.ALL ||
    value === NOTICE_AUDIENCE_TYPE.CLIENT ||
    value === NOTICE_AUDIENCE_TYPE.KIOSK
  );
}

export function noticeAudienceLabel(value: string | null | undefined): string {
  const v = String(value ?? "").trim().toUpperCase();
  if (isNoticeAudienceType(v)) return NOTICE_AUDIENCE_LABELS[v];
  return v || "—";
}
