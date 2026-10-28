"use client";

import { AlertTriangle } from "lucide-react";

import { columnWidth, headerGroups, isDateColumn } from "@/lib/factoryStatusLedger/columns";
import { formatLedgerDate } from "@/lib/factoryStatusLedger/dates";
import type { PlannedCell, RangeWritePlan } from "@/lib/factoryStatusLedger/rangeWrite";
import type { FactoryStatusColumn } from "@/types/factoryStatusLedger";


function shownValue(column: FactoryStatusColumn, value: string | null): string {
  if (value === null) return "";
  return isDateColumn(column) ? formatLedgerDate(value) : value;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function PreviewCell({ cell }: { cell: PlannedCell | undefined }) {
  if (!cell) return <td className="border border-slate-200 bg-slate-50" />;
  const base = "border border-slate-200 px-1.5 py-1 align-top whitespace-pre-wrap break-words";
  switch (cell.kind) {
    case "change":
      return (
        <td className={`${base} bg-amber-50`}>
          <div className="font-semibold text-slate-900">{shownValue(cell.column, cell.after) || "(empty)"}</div>
          <div className="text-xs text-slate-400 line-through">{shownValue(cell.column, cell.before) || "(empty)"}</div>
        </td>
      );
    case "error":
      return (
        <td className={`${base} bg-red-50 text-red-700`}>
          <div className="flex items-start gap-1 font-semibold">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            {cell.text}
          </div>
          <div className="text-xs">{cell.message}</div>
        </td>
      );
    case "skip":
      return (
        <td className={`${base} bg-slate-50 text-slate-400`}>
          <div>{shownValue(cell.column, cell.current)}</div>
          <div className="text-xs italic">skipped</div>
        </td>
      );
    default:
      return <td className={`${base} text-slate-400`}>{shownValue(cell.column, cell.current)}</td>;
  }
}

/**
 * 덮어쓰기 붙여넣기 미리보기(#358 F7-2) — 우리 표(Client→날짜 순)와 원본 순서가 달라 엉뚱한 Job에 덮어쓰는 걸 막으려고.
 * 장부와 같은 격자: 행 = 붙일 행, 컬럼 = 붙일 컬럼(행 이름 칸 없음 — 사용자 결정 2026-10-29). 바뀌는 칸 = 노랑(새 값 + 이전 값 취소선),
 * 같은 값 = 흐리게, 건너뜀(상태·필수 칸 비우기) = 회색, 오류(날짜·길이) = 빨강 — 하나라도 있으면 Paste를 막는다(원본을 고쳐 다시 붙임).
 */
export function FactoryStatusLedgerPastePreviewModal({
  plan,
  submitting,
  onCancel,
  onConfirm,
}: {
  plan: RangeWritePlan;
  submitting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  // 칸은 화면 순서(행 → 컬럼)로 와 있다
  const gridRowIds = [...new Set(plan.cells.map((c) => c.rowId))];
  const gridColumns = [...new Map(plan.cells.map((c) => [c.column.columnId, c.column])).values()].sort(
    (a, b) => a.sortOrder - b.sortOrder
  );
  // 장부와 같은 칸 폭·2단 헤더(그룹은 이어진 컬럼끼리 한 번만). table-layout fixed는 표 너비를 정해야 col 폭이 먹는다
  const widths = gridColumns.map(columnWidth);
  const tableWidth = widths.reduce((sum, w) => sum + w, 0);
  const groups = headerGroups(gridColumns);
  const hasGroups = groups.some((g) => g.groupLabel !== null);
  const cellAt = new Map(plan.cells.map((c) => [`${c.rowId}-${c.column.columnId}`, c]));
  const hasErrors = plan.errors.length > 0;
  const counts = [
    `${plural(plan.writes.length, "cell")} will change`,
    plan.unchanged > 0 ? `${plan.unchanged} unchanged` : null,
    plan.skipped > 0 ? `${plan.skipped} skipped (status, or empty JOB#/DETAILS)` : null,
  ].filter(Boolean);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="factory-status-ledger-paste-title"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !submitting) onCancel();
      }}
    >
      <div className="flex max-h-[85vh] w-full max-w-6xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="border-b border-slate-100 px-6 pb-4 pt-6">
          <h2 id="factory-status-ledger-paste-title" className="text-lg font-semibold text-slate-900">
            Paste into {plural(gridRowIds.length, "row")}
          </h2>
          <p className="mt-1 text-sm text-slate-600">{counts.join(" · ")}</p>
          {(plan.rowsNotFit > 0 || plan.columnsNotFit > 0) && (
            <p className="mt-2 flex items-start gap-1.5 text-sm text-amber-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              {[
                plan.rowsNotFit > 0 ? `${plural(plan.rowsNotFit, "row")} didn't fit below the last row` : null,
                plan.columnsNotFit > 0 ? `${plural(plan.columnsNotFit, "column")} didn't fit on the right` : null,
              ]
                .filter(Boolean)
                .join(", ")}{" "}
              — not pasted.
            </p>
          )}
          {hasErrors && (
            <p className="mt-2 flex items-start gap-1.5 text-sm text-red-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              {plural(plan.errors.length, "cell")} can&apos;t be pasted. Fix them in the copied cells and paste again.
            </p>
          )}
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <span className="inline-block h-3 w-3 border border-slate-300 bg-amber-50" /> changes (old value crossed out)
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block h-3 w-3 border border-slate-300 bg-white" /> already the same
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block h-3 w-3 border border-slate-300 bg-slate-50" /> skipped
            </span>
          </p>
        </div>

        <div className="min-h-0 flex-1 overflow-auto px-6 py-3">
          <table className="border-collapse text-sm" style={{ tableLayout: "fixed", width: tableWidth }}>
            <colgroup>
              {gridColumns.map((c, i) => (
                <col key={c.columnId} style={{ width: widths[i] }} />
              ))}
            </colgroup>
            <thead className="sticky top-0 z-10 bg-slate-100 text-xs font-semibold text-slate-700">
              {/* 윗줄: 그룹 헤더. 그룹 없는 컬럼은 라벨이 두 줄을 차지(그룹이 하나도 없으면 한 줄) */}
              <tr>
                {groups.map((group) => {
                  const column = gridColumns[group.startIndex];
                  return (
                    <th
                      key={`${group.startIndex}-${group.groupLabel ?? column.columnId}`}
                      colSpan={group.span}
                      rowSpan={group.groupLabel === null && hasGroups ? 2 : 1}
                      className="border border-slate-200 px-1.5 py-1 text-center whitespace-nowrap"
                    >
                      {group.groupLabel ?? column.label}
                    </th>
                  );
                })}
              </tr>
              {hasGroups && (
                <tr>
                  {gridColumns
                    .filter((c) => c.groupLabel)
                    .map((c) => (
                      <th key={c.columnId} className="border border-slate-200 px-1.5 py-1 text-center whitespace-nowrap">
                        {c.label}
                      </th>
                    ))}
                </tr>
              )}
            </thead>
            <tbody>
              {gridRowIds.map((rowId) => (
                <tr key={rowId}>
                  {gridColumns.map((c) => (
                    <PreviewCell key={c.columnId} cell={cellAt.get(`${rowId}-${c.columnId}`)} />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 px-6 py-4">
          <button
            type="button"
            autoFocus={hasErrors}
            disabled={submitting}
            onClick={onCancel}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            autoFocus={!hasErrors}
            disabled={submitting || hasErrors}
            onClick={onConfirm}
            className="rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
          >
            {submitting ? "Pasting…" : `Paste ${plural(plan.writes.length, "cell")}`}
          </button>
        </div>
      </div>
    </div>
  );
}
