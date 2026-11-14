"use client";

import { ArrowUpDown } from "lucide-react";

import type { FactoryStatusSortKey } from "@/lib/factoryStatus/sort";

const LABEL: Record<FactoryStatusSortKey, string> = {
  ORDERED: "Order date",
  PICKED_UP: "Pickup date",
};

/**
 * Factory Status 정렬 텍스트 버튼 — 지금 정렬을 보여주고, 누르면 Order date ↔ Pickup date로 바뀐다(둘 다 최신순).
 * 헤더가 없는 Client 카드 리스트용. Office 표는 같은 정렬을 헤더 클릭(▼)으로 바꾼다 (lib/factoryStatus/sort).
 */
export function FactoryStatusSortToggle({
  value,
  onChange,
}: {
  value: FactoryStatusSortKey;
  onChange: (next: FactoryStatusSortKey) => void;
}) {
  const next: FactoryStatusSortKey = value === "ORDERED" ? "PICKED_UP" : "ORDERED";
  return (
    <button
      type="button"
      onClick={() => onChange(next)}
      aria-label={`Sorted by ${LABEL[value].toLowerCase()}, newest first. Sort by ${LABEL[next].toLowerCase()} instead`}
      className="-mr-1 inline-flex items-center gap-1 rounded px-1 py-0.5 text-xs text-slate-500 hover:text-slate-700"
    >
      <ArrowUpDown className="h-3.5 w-3.5" aria-hidden />
      {LABEL[value]}
    </button>
  );
}
