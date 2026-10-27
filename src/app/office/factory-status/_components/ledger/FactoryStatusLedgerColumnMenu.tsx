"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowLeftToLine, ArrowRightToLine, EyeOff, FolderInput, ListChecks, Pencil, Type } from "lucide-react";

import type { FactoryStatusColumn } from "@/types/factoryStatusLedger";

/** 헤더 메뉴 대상 — 컬럼 하나(아랫줄·그룹 없는 칸) 또는 그룹 헤더(윗줄 병합 칸) */
export type ColumnMenuTarget =
  | { kind: "column"; column: FactoryStatusColumn; canInsertLeft: boolean; canInsertRight: boolean }
  | { kind: "group"; groupLabel: string; columnIds: number[] }; // columnIds = 화면에 병합된 컬럼

export type ColumnMenuAction =
  | { kind: "insert"; side: "left" | "right" }
  | { kind: "rename" }
  | { kind: "change-type" }
  | { kind: "edit-list" }
  | { kind: "set-group" }
  | { kind: "hide" }
  | { kind: "rename-group" };

type MenuItem = {
  key: string;
  action: ColumnMenuAction;
  label: string;
  icon: ReactNode;
  separatorBefore?: boolean;
};

const MENU_WIDTH = 192;

/**
 * 헤더 메뉴(#358 F3 작업 2) — 쓰기 권한자만. 헤더 우클릭 또는 칸 오른쪽 ▾.
 * - 컬럼: 왼쪽/오른쪽 삽입·이름 변경·그룹 지정·타입 변경·숨기기.
 *   드롭다운 컬럼은 목록 관리(Edit dropdown list…)도. 고정 컬럼(DATE·JOB# 등)은 타입 변경·숨기기 없음(이름·그룹만). 틀 고정 영역 안으로는 삽입 불가(canInsertLeft/Right).
 * - 그룹 헤더: 그룹 이름 변경.
 */
export function FactoryStatusLedgerColumnMenu({
  x,
  y,
  target,
  onAction,
  onClose,
}: {
  x: number;
  y: number;
  target: ColumnMenuTarget;
  onAction: (action: ColumnMenuAction) => void;
  onClose: (refocus: boolean) => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ top: y, left: x });
  const [highlight, setHighlight] = useState(-1);

  const items: MenuItem[] = [];
  if (target.kind === "column") {
    if (target.canInsertLeft) {
      items.push({
        key: "insert-left",
        action: { kind: "insert", side: "left" },
        label: "Insert column left",
        icon: <ArrowLeftToLine className="h-3.5 w-3.5 text-slate-500" />,
      });
    }
    if (target.canInsertRight) {
      items.push({
        key: "insert-right",
        action: { kind: "insert", side: "right" },
        label: "Insert column right",
        icon: <ArrowRightToLine className="h-3.5 w-3.5 text-slate-500" />,
      });
    }
    items.push(
      {
        key: "rename",
        action: { kind: "rename" },
        label: "Rename column",
        icon: <Pencil className="h-3.5 w-3.5 text-slate-500" />,
        separatorBefore: target.canInsertLeft || target.canInsertRight,
      },
      {
        key: "set-group",
        action: { kind: "set-group" },
        label: "Set group…",
        icon: <FolderInput className="h-3.5 w-3.5 text-slate-500" />,
      }
    );
    if (target.column.systemField === null) {
      items.push({
        key: "change-type",
        action: { kind: "change-type" },
        label: "Change type…",
        icon: <Type className="h-3.5 w-3.5 text-slate-500" />,
      });
      if (target.column.valueType === "SELECT" && target.column.optionListId !== null) {
        items.push({
          key: "edit-list",
          action: { kind: "edit-list" },
          label: "Edit dropdown list…",
          icon: <ListChecks className="h-3.5 w-3.5 text-slate-500" />,
        });
      }
      items.push({
        key: "hide",
        action: { kind: "hide" },
        label: "Hide column",
        icon: <EyeOff className="h-3.5 w-3.5 text-slate-500" />,
        separatorBefore: true,
      });
    }
  } else {
    items.push({
      key: "rename-group",
      action: { kind: "rename-group" },
      label: "Rename group",
      icon: <Pencil className="h-3.5 w-3.5 text-slate-500" />,
    });
  }

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    // 화면 오른쪽·아래로 넘치면 안쪽으로
    const height = el.offsetHeight;
    setPosition({
      top: Math.max(8, Math.min(y, window.innerHeight - height - 8)),
      left: Math.max(8, Math.min(x, window.innerWidth - MENU_WIDTH - 8)),
    });
  }, [x, y]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape" || e.key === "Tab") {
      e.preventDefault();
      onClose(true);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setHighlight(highlight < 0 ? (step > 0 ? 0 : items.length - 1) : (highlight + step + items.length) % items.length);
    } else if ((e.key === "Enter" || e.key === " ") && highlight >= 0) {
      e.preventDefault();
      onAction(items[highlight].action);
    }
  };

  const title = target.kind === "column" ? target.column.label : target.groupLabel;

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      tabIndex={-1}
      onKeyDown={onKeyDown}
      onBlur={() => onClose(false)}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed z-50 rounded-md border border-slate-300 bg-white py-1 text-xs text-slate-900 shadow-lg outline-none"
      style={{ top: position.top, left: position.left, width: MENU_WIDTH }}
    >
      <div className="truncate border-b border-slate-200 px-2 pb-1.5 pt-1 font-semibold text-slate-500">
        {target.kind === "group" ? `Group: ${title}` : title}
      </div>
      {items.map((item, index) => (
        <div key={item.key}>
          {item.separatorBefore && <div role="separator" className="my-1 border-t border-slate-200" />}
          <div
            role="menuitem"
            // 메뉴 포커스를 뺏지 않게 mousedown에서(blur로 먼저 닫히지 않게)
            onMouseDown={(e) => {
              e.preventDefault();
              if (e.button === 0) onAction(item.action);
            }}
            onMouseEnter={() => setHighlight(index)}
            className={`flex cursor-pointer items-center gap-2 px-2 py-1.5 ${
              index === highlight ? "bg-slate-100" : ""
            }`}
          >
            {item.icon}
            <span className="flex-1 font-semibold">{item.label}</span>
          </div>
        </div>
      ))}
    </div>,
    document.body
  );
}
