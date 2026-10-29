"use client";

import { useId, useState } from "react";

import type {
  FactoryStatusColumn,
  FactoryStatusOptionList,
  FactoryStatusValueType,
} from "@/types/factoryStatusLedger";

// BE 라벨·이름 제한(4013)과 같게
const MAX_LENGTH = 100;
const NEW_LIST = "new";

const TYPE_LABELS: Record<FactoryStatusValueType, string> = {
  TEXT: "Text",
  DATE: "Date",
  SELECT: "Dropdown",
};

export type ColumnDialogMode =
  | { kind: "insert"; side: "left" | "right"; anchor: FactoryStatusColumn; groupLabel: string | null }
  | { kind: "type"; column: FactoryStatusColumn };

export type ColumnDialogValues = {
  label: string; // 타입 변경에서는 무시
  valueType: FactoryStatusValueType;
  optionListId: number | null; // SELECT + 기존 목록
  newListName: string | null; // SELECT + 새 목록(먼저 만들고 그 목록으로)
};

/**
 * 컬럼 삽입·타입 변경 창(#358 F3 작업 3). 저장(목록 만들기 → 컬럼 저장)은 onSubmit — 실패하면 창 유지.
 * 타입을 바꿔도 기존 값은 변환하지 않는다(맞지 않는 값은 칸에 주황 삼각형).
 */
export function FactoryStatusLedgerColumnDialog({
  mode,
  optionLists,
  onCancel,
  onSubmit,
}: {
  mode: ColumnDialogMode;
  optionLists: FactoryStatusOptionList[];
  onCancel: () => void;
  onSubmit: (values: ColumnDialogValues) => Promise<boolean>;
}) {
  const id = useId();
  const initialType: FactoryStatusValueType = mode.kind === "type" ? mode.column.valueType ?? "TEXT" : "TEXT";
  const initialList = mode.kind === "type" ? mode.column.optionListId : null;
  const [label, setLabel] = useState("");
  const [valueType, setValueType] = useState<FactoryStatusValueType>(initialType);
  // 목록 선택: listId 문자열 / NEW_LIST(목록이 하나도 없으면 기본)
  const [listChoice, setListChoice] = useState<string>(
    initialList !== null ? String(initialList) : optionLists[0] ? String(optionLists[0].listId) : NEW_LIST
  );
  const [newListName, setNewListName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const trimmedLabel = label.trim();
  const trimmedListName = newListName.trim();
  const isSelect = valueType === "SELECT";
  const isNewList = isSelect && listChoice === NEW_LIST;
  const labelError = mode.kind === "insert" && (trimmedLabel === "" || trimmedLabel.length > MAX_LENGTH);
  const listError = isNewList && (trimmedListName === "" || trimmedListName.length > MAX_LENGTH);
  const invalid = labelError || listError;

  const submit = async () => {
    if (invalid || submitting) return;
    setSubmitting(true);
    const ok = await onSubmit({
      label: trimmedLabel,
      valueType,
      optionListId: isSelect && !isNewList ? Number(listChoice) : null,
      newListName: isNewList ? trimmedListName : null,
    });
    if (!ok) setSubmitting(false);
  };

  const title =
    mode.kind === "insert"
      ? `Insert column ${mode.side} of '${mode.anchor.label}'`
      : `Change type — ${mode.column.label}`;
  const inputClass =
    "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#0070ba] focus:ring-1 focus:ring-[#0070ba] disabled:bg-slate-50";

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

        {mode.kind === "insert" && (
          <>
            <label htmlFor={`${id}-label`} className="mt-4 block text-sm font-medium text-slate-700">
              Column name
            </label>
            <input
              id={`${id}-label`}
              autoFocus
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              disabled={submitting}
              className={inputClass}
            />
            {trimmedLabel.length > MAX_LENGTH && (
              <p className="mt-1 text-xs text-red-600">Up to {MAX_LENGTH} characters.</p>
            )}
            <p className="mt-1 text-xs text-slate-500">
              Group: {mode.groupLabel ?? "none"} (same as &apos;{mode.anchor.label}&apos;). Change it later with
              Set group or by dragging.
            </p>
          </>
        )}

        <label htmlFor={`${id}-type`} className="mt-4 block text-sm font-medium text-slate-700">
          Type
        </label>
        <select
          id={`${id}-type`}
          autoFocus={mode.kind === "type"}
          value={valueType}
          onChange={(e) => setValueType(e.target.value as FactoryStatusValueType)}
          disabled={submitting}
          className={inputClass}
        >
          {(Object.keys(TYPE_LABELS) as FactoryStatusValueType[]).map((type) => (
            <option key={type} value={type}>
              {TYPE_LABELS[type]}
            </option>
          ))}
        </select>

        {isSelect && (
          <>
            <label htmlFor={`${id}-list`} className="mt-4 block text-sm font-medium text-slate-700">
              Dropdown list
            </label>
            <select
              id={`${id}-list`}
              value={listChoice}
              onChange={(e) => setListChoice(e.target.value)}
              disabled={submitting}
              className={inputClass}
            >
              {optionLists.map((list) => (
                <option key={list.listId} value={String(list.listId)}>
                  {list.name} ({list.options.filter((o) => !o.hidden).length})
                </option>
              ))}
              <option value={NEW_LIST}>+ New list…</option>
            </select>
            {isNewList && (
              <input
                aria-label="New list name"
                placeholder="New list name (e.g. Workers)"
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                disabled={submitting}
                className={inputClass}
              />
            )}
            <p className="mt-1 text-xs text-slate-500">
              Lists are shared — several columns can use the same list.
            </p>
          </>
        )}

        {mode.kind === "type" && (
          <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Existing values are kept as they are. Values that don&apos;t fit the new type show an orange mark.
          </p>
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
            {submitting ? "Saving…" : mode.kind === "insert" ? "Insert" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
