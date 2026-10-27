"use client";

import { useId, useState } from "react";

// BE 라벨·이름 제한(4013)과 같게 — 넘으면 서버 왕복 전에 막는다
const MAX_LENGTH = 100;

/**
 * 이름 하나 입력 창(#358 F3) — 컬럼·그룹 이름 변경, 그룹 지정.
 * onSubmit은 성공 여부를 돌려주고, 실패하면 창을 그대로 둔다(토스트는 호출부).
 * allowEmpty = 빈 값도 제출(그룹 지정에서 "그룹 없음").
 */
export function FactoryStatusLedgerTextPromptModal({
  title,
  label,
  initialValue,
  hint,
  submitLabel = "Save",
  allowEmpty = false,
  suggestions = [],
  onCancel,
  onSubmit,
}: {
  title: string;
  label: string;
  initialValue: string;
  hint?: string;
  submitLabel?: string;
  allowEmpty?: boolean;
  suggestions?: string[];
  onCancel: () => void;
  onSubmit: (value: string) => Promise<boolean>;
}) {
  const id = useId();
  const [value, setValue] = useState(initialValue);
  const [submitting, setSubmitting] = useState(false);
  const trimmed = value.trim();
  const invalid = (!allowEmpty && trimmed === "") || trimmed.length > MAX_LENGTH;

  const submit = async () => {
    if (invalid || submitting) return;
    // 바뀐 게 없으면 서버 호출 없이 닫기
    if (trimmed === initialValue.trim()) {
      onCancel();
      return;
    }
    setSubmitting(true);
    const ok = await onSubmit(trimmed);
    if (!ok) setSubmitting(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !submitting) onCancel();
      }}
    >
      <form
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <h2 id={`${id}-title`} className="text-lg font-semibold text-slate-900">
          {title}
        </h2>
        <label htmlFor={`${id}-input`} className="mt-4 block text-sm font-medium text-slate-700">
          {label}
        </label>
        <input
          id={`${id}-input`}
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onFocus={(e) => e.target.select()}
          list={suggestions.length > 0 ? `${id}-suggestions` : undefined}
          disabled={submitting}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#0070ba] focus:ring-1 focus:ring-[#0070ba] disabled:bg-slate-50"
        />
        {suggestions.length > 0 && (
          <datalist id={`${id}-suggestions`}>
            {suggestions.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        )}
        {trimmed.length > MAX_LENGTH ? (
          <p className="mt-1 text-xs text-red-600">Up to {MAX_LENGTH} characters.</p>
        ) : (
          hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={invalid || submitting}
            className="rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
          >
            {submitting ? "Saving…" : submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
