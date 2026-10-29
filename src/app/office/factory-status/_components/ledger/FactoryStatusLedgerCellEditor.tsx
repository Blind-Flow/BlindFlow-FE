"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, RefObject } from "react";
import { createPortal } from "react-dom";

import { exactOption, matchingOptions } from "@/lib/factoryStatusLedger/cellEdit";
import type { CellEditorKind } from "@/lib/factoryStatusLedger/cellEdit";
import type { FactoryStatusOptionList } from "@/types/factoryStatusLedger";

// 확정 후 선택 셀이 움직일 방향(엑셀: Enter = 아래, Shift+Enter = 위, Tab = 오른쪽)
export type CellMove = "up" | "down" | "left" | "right";

// replace = 바로 타이핑해서 시작(방향키 = 확정 후 이동), edit = Enter·F2·더블클릭(방향키 = 글자 사이 이동)
export type CellEditMode = "replace" | "edit";

const ARROW_MOVES: Record<string, CellMove> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

// 칸 안에 그대로 들어가는 입력칸 — 셀 글자와 같은 크기·굵기로 보이게
const INPUT_CLASS =
  "block w-full resize-none border-0 bg-transparent p-0 font-bold leading-5 text-slate-900 outline-none placeholder:font-normal placeholder:text-slate-400";

/**
 * 장부 셀 입력기(#358 F2 작업 3). 셀 안에 그려지고, 값 확인·저장은 표(onSubmit)가 한다.
 * onSubmit이 false면 잘못된 값(필수 비움·날짜 아님) → 입력칸을 열어 둔다.
 * 다른 곳을 클릭해 포커스가 빠지면 onBlurCommit(표가 확정하거나, 잘못된 값이면 취소).
 */
export function FactoryStatusLedgerCellEditor({
  kind,
  initialText,
  mode,
  optionList,
  onSubmit,
  onBlurCommit,
  onCancel,
  onEditList,
}: {
  kind: CellEditorKind;
  initialText: string;
  mode: CellEditMode;
  optionList: FactoryStatusOptionList | null;
  /** addOption = 드롭다운에서 "Add 'X'"를 직접 고름(값이 기존과 같아도 목록에 추가) */
  onSubmit: (text: string, move: CellMove | null, addOption?: boolean) => boolean;
  onBlurCommit: (text: string) => void;
  onCancel: () => void;
  /** 드롭다운 맨 아래 "Edit list…"(F3) — 입력을 취소하고 목록 관리 창으로 */
  onEditList?: () => void;
}) {
  const [text, setText] = useState(initialText);
  const inputRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  // Enter·Esc로 끝낸 뒤 언마운트 중 blur가 한 번 더 확정하지 않게
  const doneRef = useRef(false);

  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);

  // DETAILS 입력칸은 글자에 맞게 높아진다(행 높이는 표가 다시 잰다)
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (kind !== "multiline" || !el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [kind, text]);

  const submit = (value: string, move: CellMove | null, addOption?: boolean) => {
    if (onSubmit(value, move, addOption)) doneRef.current = true;
  };

  const cancel = () => {
    doneRef.current = true;
    onCancel();
  };

  const onBlur = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onBlurCommit(text);
  };

  if (kind === "select" && optionList) {
    return (
      <SelectEditor
        inputRef={inputRef}
        text={text}
        mode={mode}
        optionList={optionList}
        onTextChange={setText}
        onSubmit={submit}
        onCancel={cancel}
        onBlur={onBlur}
        onEditList={
          onEditList &&
          (() => {
            cancel();
            onEditList();
          })
        }
      />
    );
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      cancel();
      return;
    }
    if (e.key === "Enter" && e.altKey && kind === "multiline") {
      // 엑셀처럼 Alt+Enter = 칸 안 줄바꿈
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart ?? text.length;
      const end = el.selectionEnd ?? text.length;
      const next = `${text.slice(0, start)}\n${text.slice(end)}`;
      setText(next);
      requestAnimationFrame(() => el.setSelectionRange(start + 1, start + 1));
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      submit(text, e.shiftKey ? "up" : "down");
      return;
    }
    if (e.key === "Tab") {
      e.preventDefault();
      submit(text, e.shiftKey ? "left" : "right");
      return;
    }
    const arrow = ARROW_MOVES[e.key];
    if (arrow && mode === "replace") {
      e.preventDefault();
      submit(text, arrow);
    }
  };

  if (kind === "multiline") {
    return (
      <textarea
        ref={inputRef}
        rows={1}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={onBlur}
        className={`${INPUT_CLASS} overflow-hidden whitespace-pre-wrap break-words`}
      />
    );
  }

  return (
    <input
      ref={inputRef}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
      placeholder={kind === "date" ? "dd-mm-yy" : undefined}
      className={`${INPUT_CLASS} h-4`}
    />
  );
}

type SelectItem = { kind: "option"; label: string } | { kind: "add"; label: string };

/**
 * 드롭다운 입력기(노션식). 글자를 치면 항목이 좁혀지고, 목록에 없는 글자면 "Add 'KIM'"(목록에 추가 후 입력).
 * 방향키 = 항목 이동, Enter·Tab = 고르기, 빈 글자로 Enter = 칸 비우기(방향키로 항목을 고른 경우 제외).
 * 포커스가 빠질 때는 이름이 정확히 같은 항목이 있거나 빈 글자일 때만 확정 — 실수로 항목이 추가되지 않게.
 */
function SelectEditor({
  inputRef,
  text,
  mode,
  optionList,
  onTextChange,
  onSubmit,
  onCancel,
  onBlur,
  onEditList,
}: {
  inputRef: RefObject<(HTMLInputElement & HTMLTextAreaElement) | null>;
  text: string;
  mode: CellEditMode;
  optionList: FactoryStatusOptionList;
  onTextChange: (text: string) => void;
  onSubmit: (text: string, move: CellMove | null, addOption?: boolean) => void;
  onCancel: () => void;
  onBlur: () => void;
  onEditList?: () => void;
}) {
  // edit 모드(기존 값으로 시작)는 목록을 좁히지 않고 전체를 보여 주고 지금 값에 커서를 둔다
  const [filtering, setFiltering] = useState(mode === "replace");
  const query = filtering ? text : "";
  const matches = matchingOptions(optionList, query);
  // 숨긴 항목은 없는 것처럼 — 같은 이름을 치면 "Add 'X'"가 나오고, 고르면 BE가 숨김을 풀어 준다(2026-10-28)
  const found = exactOption(optionList, text);
  const exact = found && !found.hidden ? found : null;
  const items: SelectItem[] = matches.map((o) => ({ kind: "option", label: o.label }));
  if (text.trim() && !exact) items.push({ kind: "add", label: text.trim() });

  const exactIndex = exact ? items.findIndex((i) => i.kind === "option" && i.label === exact.label) : -1;
  // 타이핑으로 시작하면 첫 항목, 기존 값으로 시작하면 그 값(목록에 없는 값이면 아무것도 고르지 않음)
  const [highlight, setHighlight] = useState(mode === "replace" ? 0 : exactIndex);
  const [navigated, setNavigated] = useState(false);
  const activeIndex = highlight < 0 ? -1 : Math.min(highlight, items.length - 1);

  const [rect, setRect] = useState<DOMRect | null>(null);
  useEffect(() => {
    const update = () => {
      const cell = inputRef.current?.closest("td");
      if (cell) setRect(cell.getBoundingClientRect());
    };
    update();
    // 표를 스크롤해도 목록이 칸을 따라가게
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [inputRef]);

  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const choose = (move: CellMove | null) => {
    const item = activeIndex >= 0 ? items[activeIndex] : undefined;
    // 기존 값으로 열고 아무것도 안 고쳤으면 그 값 그대로(표가 "변경 없음"으로 처리)
    if (!filtering && !navigated) {
      onSubmit(text, move);
      return;
    }
    if (!text.trim() && !navigated) {
      onSubmit("", move);
      return;
    }
    onSubmit(item ? item.label : text, move, item?.kind === "add");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onCancel();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (items.length === 0) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      if (activeIndex < 0) setHighlight(step > 0 ? 0 : items.length - 1);
      else setHighlight((activeIndex + step + items.length) % items.length);
      setNavigated(true);
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(e.shiftKey ? "up" : "down");
    } else if (e.key === "Tab") {
      e.preventDefault();
      choose(e.shiftKey ? "left" : "right");
    }
  };

  const onBlurSelect = () => {
    if (text.trim() && !exact) {
      onCancel();
      return;
    }
    onBlur();
  };

  return (
    <>
      <input
        ref={inputRef}
        value={text}
        onChange={(e) => {
          onTextChange(e.target.value);
          setFiltering(true);
          setHighlight(0);
          setNavigated(false);
        }}
        onKeyDown={onKeyDown}
        onBlur={onBlurSelect}
        className={`${INPUT_CLASS} h-4`}
      />
      {rect &&
        createPortal(
          <ul
            ref={listRef}
            role="listbox"
            className="fixed z-50 max-h-60 min-w-40 overflow-auto rounded-md border border-slate-300 bg-white py-1 text-xs shadow-lg"
            style={{ top: rect.bottom + 2, left: rect.left, width: Math.max(rect.width, 160) }}
          >
            {items.length === 0 && <li className="px-2 py-1 text-slate-400">No options</li>}
            {items.map((item, index) => (
              <li
                key={`${item.kind}-${item.label}`}
                data-index={index}
                role="option"
                aria-selected={index === activeIndex}
                // 입력칸 포커스를 뺏지 않게 mousedown에서 고른다
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSubmit(item.label, null, item.kind === "add");
                }}
                onMouseEnter={() => setHighlight(index)}
                className={`cursor-pointer px-2 py-1 ${
                  index === activeIndex ? "bg-[#0070ba] text-white" : "text-slate-800"
                } ${item.kind === "add" ? "border-t border-slate-200 font-medium" : "font-bold"}`}
              >
                {item.kind === "add" ? `Add '${item.label}'` : item.label}
              </li>
            ))}
            {onEditList && (
              <li
                role="option"
                aria-selected={false}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onEditList();
                }}
                className="cursor-pointer border-t border-slate-200 px-2 py-1 text-slate-500 hover:bg-slate-100"
              >
                Edit list…
              </li>
            )}
          </ul>,
          document.body
        )}
    </>
  );
}
