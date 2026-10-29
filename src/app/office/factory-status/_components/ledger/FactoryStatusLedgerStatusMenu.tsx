"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";

import { LEDGER_ROW_COLORS, LEDGER_STATUS_LABELS, ledgerRowColor } from "@/lib/factoryStatusLedger/rowColor";
import type { FactoryStatusLedgerRow, FactoryStatusRowStatus } from "@/types/factoryStatusLedger";

// 메뉴 순서 = 이사님 flow 순서(진행 중 → Ready → Picked up), 예외 상태는 뒤
const STATUS_ORDER: FactoryStatusRowStatus[] = [
  "IN_PROGRESS",
  "READY_FOR_PICKUP",
  "PICKED_UP",
  "HOLD",
  "CANCELLED",
];

// 항목 = 상태 5개 + 맨 아래 Inquiry 체크
const INQUIRY_INDEX = STATUS_ORDER.length;

export type StatusMenuChoice = { kind: "status"; status: FactoryStatusRowStatus } | { kind: "inquiry" };

/**
 * 상태 칸 색 견본 드롭다운(#358 F2 작업 4) — 엑셀 채우기 색 고르듯.
 * 견본 = 그 상태로 바꿨을 때의 행 색(지금 문의 표시 기준). 맨 아래 Inquiry 체크 = 문의 표시(하늘색 칠하기) 켜기/끄기.
 * HOLD·CANCELLED는 색이 고정이라 문의가 켜져 있어도 행 색으로는 안 보이고 여기 체크로만 보인다(엑셀과 같음).
 * cell = 기준 칸(td). 고르거나 Esc·바깥 클릭이면 닫힌다.
 */
export function FactoryStatusLedgerStatusMenu({
  row,
  cell,
  onChoose,
  onClose,
}: {
  row: FactoryStatusLedgerRow;
  cell: HTMLElement;
  onChoose: (choice: StatusMenuChoice) => void;
  onClose: (refocus: boolean) => void;
}) {
  const menuRef = useRef<HTMLUListElement>(null);
  const [highlight, setHighlight] = useState(STATUS_ORDER.indexOf(row.status));
  const [rect, setRect] = useState<DOMRect>(() => cell.getBoundingClientRect());

  useLayoutEffect(() => {
    menuRef.current?.focus({ preventScroll: true });
    const update = () => setRect(cell.getBoundingClientRect());
    // 표를 스크롤해도 칸을 따라가게
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [cell]);

  const choose = (index: number) => {
    onChoose(index === INQUIRY_INDEX ? { kind: "inquiry" } : { kind: "status", status: STATUS_ORDER[index] });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    const count = INQUIRY_INDEX + 1;
    if (e.key === "Escape" || e.key === "Tab") {
      e.preventDefault();
      onClose(true);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((highlight + (e.key === "ArrowDown" ? 1 : -1) + count) % count);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(highlight);
    }
  };

  const itemClass = (index: number) =>
    `flex cursor-pointer items-center gap-2 px-2 py-1.5 ${index === highlight ? "bg-slate-100" : ""}`;

  return createPortal(
    <ul
      ref={menuRef}
      role="menu"
      aria-label="Status"
      tabIndex={-1}
      onKeyDown={onKeyDown}
      onBlur={() => onClose(false)}
      className="fixed z-50 w-48 rounded-md border border-slate-300 bg-white py-1 text-xs text-slate-900 shadow-lg outline-none"
      style={{ top: rect.bottom + 2, left: rect.left }}
    >
      {STATUS_ORDER.map((status, index) => (
        <li
          key={status}
          role="menuitemradio"
          aria-checked={row.status === status}
          // 메뉴 포커스를 뺏지 않게 mousedown에서 고른다(blur로 먼저 닫히지 않게)
          onMouseDown={(e) => {
            e.preventDefault();
            choose(index);
          }}
          onMouseEnter={() => setHighlight(index)}
          className={itemClass(index)}
        >
          <span
            aria-hidden
            className="h-3.5 w-5 shrink-0 rounded-sm border border-slate-400"
            style={{ background: ledgerRowColor(status, row.hasInquiry) ?? "#FFFFFF" }}
          />
          <span className="flex-1 font-semibold">{LEDGER_STATUS_LABELS[status]}</span>
          {row.status === status && <Check className="h-3.5 w-3.5 text-slate-600" aria-hidden />}
        </li>
      ))}
      <li role="separator" className="my-1 border-t border-slate-200" />
      <li
        role="menuitemcheckbox"
        aria-checked={row.hasInquiry}
        onMouseDown={(e) => {
          e.preventDefault();
          choose(INQUIRY_INDEX);
        }}
        onMouseEnter={() => setHighlight(INQUIRY_INDEX)}
        className={itemClass(INQUIRY_INDEX)}
      >
        <span
          aria-hidden
          className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm border ${
            row.hasInquiry ? "border-[#0070ba] bg-[#0070ba] text-white" : "border-slate-400 bg-white"
          }`}
        >
          {row.hasInquiry && <Check className="h-3 w-3" />}
        </span>
        <span className="flex-1 font-semibold">Inquiry</span>
        <span
          aria-hidden
          className="h-3.5 w-5 shrink-0 rounded-sm border border-slate-400"
          style={{ background: LEDGER_ROW_COLORS.sky }}
        />
      </li>
    </ul>,
    document.body
  );
}
