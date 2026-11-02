"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, FileText, History, StickyNote, Trash2 } from "lucide-react";

import { LEDGER_ROW_COLORS, LEDGER_STATUS_LABELS, ledgerRowColor } from "@/lib/factoryStatusLedger/rowColor";
import type { FactoryStatusLedgerRow, FactoryStatusRowStatus } from "@/types/factoryStatusLedger";

const STATUS_ORDER: FactoryStatusRowStatus[] = [
  "IN_PROGRESS",
  "READY_FOR_PICKUP",
  "PICKED_UP",
  "HOLD",
  "CANCELLED",
];

export type RowMenuAction =
  | { kind: "status"; status: FactoryStatusRowStatus }
  | { kind: "inquiry"; on: boolean }
  | { kind: "duplicate" }
  | { kind: "add-note" }
  | { kind: "history" }
  | { kind: "pickup-docket" }
  | { kind: "delete" };

type MenuItem = {
  key: string;
  action: RowMenuAction;
  label: string;
  icon: ReactNode;
  checked?: boolean;
  danger?: boolean;
  separatorBefore?: boolean;
  /** 보이지만 누를 수 없음(이유는 hint) */
  disabled?: boolean;
  hint?: string;
};

const MENU_WIDTH = 208;

function Swatch({ color }: { color: string | null }) {
  return (
    <span
      aria-hidden
      className="h-3.5 w-5 shrink-0 rounded-sm border border-slate-400"
      style={{ background: color ?? "#FFFFFF" }}
    />
  );
}

/**
 * 행 우클릭 메뉴(#358 F2 작업 5).
 * - 행 하나: 상태(색 견본)·Inquiry·복제·Pickup docket·이력·삭제. 읽기 전용은 Pickup docket·이력만.
 * - 여러 행: 상태·Inquiry 켜기/끄기·Pickup docket·삭제(F7-2). 읽기 전용은 Pickup docket만.
 * - Pickup docket(F6): 메모 행 하나에서는 비활성, 여러 행에 섞인 메모 행은 docket 창에서 빠진다.
 * - 메모 행(F8): 상태·Inquiry·복제 없음. "Add client note"는 행 하나 메뉴에서만(WIP 탭, 그 행의 Client로) —
 *   client_code 없는 행은 비활성(어느 Client 메모인지 알 수 없음).
 * x·y = 마우스 위치(화면 밖으로 나가지 않게 보정).
 */
export function FactoryStatusLedgerRowMenu({
  x,
  y,
  row,
  selectedCount,
  canEdit,
  canAddNote = false,
  onAction,
  onClose,
}: {
  x: number;
  y: number;
  row: FactoryStatusLedgerRow | null; // null = 여러 행
  selectedCount: number;
  canEdit: boolean;
  /** WIP 탭에서만 — 메모 행은 WIP 전용 */
  canAddNote?: boolean;
  onAction: (action: RowMenuAction) => void;
  onClose: (refocus: boolean) => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ top: y, left: x });

  const items: MenuItem[] = [];
  const isNote = row?.note ?? false;
  if (canEdit && !isNote) {
    STATUS_ORDER.forEach((status) =>
      items.push({
        key: status,
        action: { kind: "status", status },
        label: LEDGER_STATUS_LABELS[status],
        icon: <Swatch color={ledgerRowColor(status, row?.hasInquiry ?? false)} />,
        checked: row?.status === status,
      })
    );
    if (row) {
      items.push({
        key: "inquiry",
        action: { kind: "inquiry", on: !row.hasInquiry },
        label: "Inquiry",
        icon: <Swatch color={LEDGER_ROW_COLORS.sky} />,
        checked: row.hasInquiry,
        separatorBefore: true,
      });
    } else {
      items.push(
        {
          key: "inquiry-on",
          action: { kind: "inquiry", on: true },
          label: "Inquiry on",
          icon: <Swatch color={LEDGER_ROW_COLORS.sky} />,
          separatorBefore: true,
        },
        {
          key: "inquiry-off",
          action: { kind: "inquiry", on: false },
          label: "Inquiry off",
          icon: <Swatch color={null} />,
        }
      );
    }
  }
  if (row) {
    if (canEdit && !isNote) {
      items.push({
        key: "duplicate",
        action: { kind: "duplicate" },
        label: "Duplicate row",
        icon: <Copy className="h-3.5 w-3.5 text-slate-500" />,
        separatorBefore: true,
      });
    }
    if (canEdit && canAddNote) {
      const noClient = row.clientCode === null;
      items.push({
        key: "add-note",
        action: { kind: "add-note" },
        label: "Add client note",
        icon: <StickyNote className="h-3.5 w-3.5 text-slate-500" />,
        separatorBefore: isNote,
        disabled: noClient,
        hint: noClient ? "This row has no client code." : `Note for ${row.clientCode}`,
      });
    }
    // Pickup docket(F6) — 데이터를 바꾸지 않으니 읽기 전용도. 메모 행만 고르면 뽑을 Job이 없음
    items.push({
      key: "pickup-docket",
      action: { kind: "pickup-docket" },
      label: "Pickup docket",
      icon: <FileText className="h-3.5 w-3.5 text-slate-500" />,
      separatorBefore: canEdit,
      disabled: isNote,
      hint: isNote ? "Client notes are not printed." : undefined,
    });
    items.push({
      key: "history",
      action: { kind: "history" },
      label: "View history",
      icon: <History className="h-3.5 w-3.5 text-slate-500" />,
    });
    if (canEdit) {
      items.push({
        key: "delete",
        action: { kind: "delete" },
        label: "Delete row",
        icon: <Trash2 className="h-3.5 w-3.5" />,
        danger: true,
        separatorBefore: true,
      });
    }
  } else {
    // 여러 행 docket(F6) — Client마다 한 장씩 한 PDF. 읽기 전용도
    items.push({
      key: "pickup-docket",
      action: { kind: "pickup-docket" },
      label: "Pickup docket",
      icon: <FileText className="h-3.5 w-3.5 text-slate-500" />,
      separatorBefore: canEdit,
    });
  }
  if (!row && canEdit) {
    // 여러 행 삭제(F7-2) — 확인 창 → 일괄 DELETE 1번
    items.push({
      key: "delete",
      action: { kind: "delete" },
      label: `Delete ${selectedCount} rows`,
      icon: <Trash2 className="h-3.5 w-3.5" />,
      danger: true,
      separatorBefore: true,
    });
  }

  const [highlight, setHighlight] = useState(-1);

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
    } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && items.length > 0) {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setHighlight(highlight < 0 ? (step > 0 ? 0 : items.length - 1) : (highlight + step + items.length) % items.length);
    } else if ((e.key === "Enter" || e.key === " ") && highlight >= 0) {
      e.preventDefault();
      if (!items[highlight].disabled) onAction(items[highlight].action);
    }
  };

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
      {!row && (
        <div className="border-b border-slate-200 px-2 pb-1.5 pt-1 font-semibold text-slate-500">
          {selectedCount} rows selected
        </div>
      )}
      {!canEdit && !row && (
        <div className="px-2 py-1.5 text-slate-500">Read only — you can't change rows.</div>
      )}
      {items.map((item, index) => (
        <div key={item.key}>
          {item.separatorBefore && <div role="separator" className="my-1 border-t border-slate-200" />}
          <div
            role="menuitem"
            aria-checked={item.checked}
            aria-disabled={item.disabled}
            title={item.hint}
            // 메뉴 포커스를 뺏지 않게 mousedown에서(blur로 먼저 닫히지 않게)
            onMouseDown={(e) => {
              e.preventDefault();
              if (e.button === 0 && !item.disabled) onAction(item.action);
            }}
            onMouseEnter={() => setHighlight(index)}
            className={`flex items-center gap-2 px-2 py-1.5 ${item.disabled ? "cursor-default text-slate-400" : "cursor-pointer"} ${
              index === highlight ? "bg-slate-100" : ""
            } ${item.danger ? "text-red-700" : ""}`}
          >
            {item.icon}
            <span className="flex-1 font-semibold">
              {item.label}
              {item.hint && <span className="block text-[11px] font-normal text-slate-500">{item.hint}</span>}
            </span>
            {item.checked && <Check className="h-3.5 w-3.5 text-slate-600" aria-hidden />}
          </div>
        </div>
      ))}
    </div>,
    document.body
  );
}
