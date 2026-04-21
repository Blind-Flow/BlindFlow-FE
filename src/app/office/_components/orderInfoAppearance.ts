/**
 * Job Detail Order info `readOnlyBox`와 동일한 겉모습 + create/edit 포커스 링.
 * 세 화면에서 톤·두께를 맞추기 위한 단일 출처.
 */

/** GET 상세 읽기 전용 값 박스 (테두리·배경·글자색) */
export const ORDER_INFO_READONLY_BOX_CLASS =
  "rounded-lg border-2 border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900";

/** 입력·선택: `w-full` + readOnlyBox 톤 + placeholder·focus */
export const ORDER_INFO_EDIT_CONTROL_CLASS =
  "w-full rounded-lg border-2 border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20";

/** `w-full` 없이 쓰는 경우(예: new job 섹션 내 `max-w-*` 조합) */
export const ORDER_INFO_EDIT_CONTROL_INNER_CLASS =
  "rounded-lg border-2 border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20";

/** select 전용 (placeholder 없음) */
export const ORDER_INFO_EDIT_SELECT_INNER_CLASS =
  "rounded-lg border-2 border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20";

export const ORDER_INFO_EDIT_TEXTAREA_CLASS =
  "min-h-[8rem] w-full flex-1 resize-y rounded-lg border-2 border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20";

export const ORDER_INFO_CLIENT_TRIGGER_CLASS =
  "flex min-h-[42px] flex-1 items-center justify-between gap-2 rounded-lg border-2 border-slate-200 bg-slate-50 px-3 py-2 text-left text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20";
