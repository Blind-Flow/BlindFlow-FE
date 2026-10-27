"use client";

import { useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";

import type { FactoryStatusOptionList } from "@/types/factoryStatusLedger";

// BE 이름 제한(4013)과 같게
const MAX_LENGTH = 100;

/**
 * 드롭다운 목록 관리 창(#358 F3 작업 6) — 헤더 메뉴 "Edit dropdown list…" 또는 셀 드롭다운 맨 아래 "Edit list…".
 * 목록 이름 변경, 항목 추가·이름 변경·숨기기. 항목은 BE가 알파벳순으로 내려준 순서 그대로.
 * 숨긴 항목은 이 창에도 안 보인다 — 같은 이름으로 다시 추가하면 BE가 숨김을 풀어 준다(2026-10-28).
 * 이름을 바꾸거나 숨겨도 이미 셀에 들어간 값은 그대로(텍스트 저장).
 * 각 동작은 성공 여부만 받는다 — 실패 토스트는 호출부.
 */
export function FactoryStatusLedgerOptionListDialog({
  list,
  usedBy,
  onRenameList,
  onAddOption,
  onUpdateOption,
  onClose,
}: {
  list: FactoryStatusOptionList;
  usedBy: string[]; // 이 목록을 쓰는 컬럼 라벨(안내용)
  onRenameList: (name: string) => Promise<boolean>;
  onAddOption: (label: string) => Promise<boolean>;
  onUpdateOption: (optionId: number, changes: { label?: string; hidden?: boolean }) => Promise<boolean>;
  onClose: () => void;
}) {
  const id = useId();
  const [listName, setListName] = useState(list.name);
  const [newOption, setNewOption] = useState("");
  // 이름을 고치는 중인 항목
  const [renaming, setRenaming] = useState<{ optionId: number; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const visibleOptions = list.options.filter((o) => !o.hidden);
  // 저장 중 입력칸이 disabled되며 blur가 한 번 더 저장을 부르지 않게(상태는 다음 렌더에야 보임)
  const busyRef = useRef(false);

  const run = async (call: () => Promise<boolean>) => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    const ok = await call();
    busyRef.current = false;
    setBusy(false);
    return ok;
  };

  const tooLong = (value: string) => value.trim().length > MAX_LENGTH;

  const saveListName = async () => {
    if (busyRef.current) return;
    const name = listName.trim();
    if (!name || tooLong(name) || name === list.name) {
      setListName(list.name);
      return;
    }
    if (!(await run(() => onRenameList(name)))) setListName(list.name);
  };

  const addOption = async () => {
    const label = newOption.trim();
    if (!label || tooLong(label)) return;
    if (await run(() => onAddOption(label))) setNewOption("");
  };

  const saveRename = async () => {
    if (!renaming || busyRef.current) return;
    const label = renaming.text.trim();
    const current = list.options.find((o) => o.optionId === renaming.optionId);
    if (!label || tooLong(label) || label === current?.label) {
      setRenaming(null);
      return;
    }
    if (await run(() => onUpdateOption(renaming.optionId, { label }))) setRenaming(null);
  };

  // Esc: 항목 이름 편집 중이면 그것만 취소, 아니면 창 닫기
  const onDialogKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Escape" || busy) return;
    e.preventDefault();
    if (renaming) setRenaming(null);
    else onClose();
  };

  const inputClass =
    "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#0070ba] focus:ring-1 focus:ring-[#0070ba] disabled:bg-slate-50";
  const smallButton =
    "rounded-md border border-slate-300 px-2 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      onKeyDown={onDialogKeyDown}
    >
      <div className="flex max-h-full w-full max-w-md flex-col rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <h2 id={`${id}-title`} className="text-lg font-semibold text-slate-900">
          Edit dropdown list
        </h2>
        {usedBy.length > 0 && (
          <p className="mt-1 text-xs text-slate-500">Used by: {usedBy.join(", ")}</p>
        )}

        <label htmlFor={`${id}-name`} className="mt-4 block text-sm font-medium text-slate-700">
          List name
        </label>
        <input
          id={`${id}-name`}
          value={listName}
          onChange={(e) => setListName(e.target.value)}
          onBlur={() => void saveListName()}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
          disabled={busy}
          className={`mt-1 ${inputClass}`}
        />

        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void addOption();
          }}
        >
          <input
            autoFocus
            aria-label="New option"
            placeholder="New option (e.g. KIM)"
            value={newOption}
            onChange={(e) => setNewOption(e.target.value)}
            disabled={busy}
            className={inputClass}
          />
          <button
            type="submit"
            disabled={busy || !newOption.trim() || tooLong(newOption)}
            className="shrink-0 rounded-lg bg-[#0070ba] px-3 py-2 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
          >
            Add
          </button>
        </form>

        {/* 항목이 많아도 창은 그대로, 목록만 스크롤 */}
        <ul className="mt-3 max-h-72 overflow-y-auto rounded-lg border border-slate-200 text-sm">
          {visibleOptions.length === 0 && <li className="px-3 py-2 text-slate-400">No options yet.</li>}
          {visibleOptions.map((option) => (
            <li
              key={option.optionId}
              className="flex items-center gap-2 border-b border-slate-100 px-3 py-1.5 last:border-b-0"
            >
              {renaming?.optionId === option.optionId ? (
                <input
                  autoFocus
                  aria-label={`Rename ${option.label}`}
                  value={renaming.text}
                  onChange={(e) => setRenaming({ optionId: option.optionId, text: e.target.value })}
                  onFocus={(e) => e.target.select()}
                  onBlur={() => void saveRename()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void saveRename();
                    }
                  }}
                  disabled={busy}
                  className="min-w-0 flex-1 rounded border border-slate-300 px-2 py-0.5 text-sm outline-none focus:border-[#0070ba]"
                />
              ) : (
                <span className="min-w-0 flex-1 truncate font-medium">{option.label}</span>
              )}
              {renaming?.optionId !== option.optionId && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setRenaming({ optionId: option.optionId, text: option.label })}
                    className={smallButton}
                  >
                    Rename
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void run(() => onUpdateOption(option.optionId, { hidden: true }))}
                    className={smallButton}
                  >
                    Hide
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-slate-500">
          Renaming or hiding an option doesn&apos;t change values already in cells. To bring back a hidden option,
          add it again with the same name.
        </p>

        <div className="mt-4 flex justify-end border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
