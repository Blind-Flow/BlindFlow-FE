"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { ClipboardEvent, KeyboardEvent } from "react";
import { Plus, X } from "lucide-react";
import { useGridRangeSelection } from "@/hooks/useGridRangeSelection";
import type { GridRangeRect } from "@/hooks/useGridRangeSelection";
import {
  DRAFT_FIELDS,
  DRAFT_MAX_ROWS,
  canSaveDraftRows,
  clipboardDataRows,
  draftRowsToCreateItems,
  emptyDraftRow,
  isBlankDraftRow,
  pasteIntoDraftRows,
  validateDraftRows,
} from "@/lib/factoryStatusLedger/pasteRows";
import type { DraftField, DraftRow } from "@/lib/factoryStatusLedger/pasteRows";
import type { FactoryStatusRowCreateItem } from "@/types/factoryStatusLedger";

// 빈 모달로 열 때(툴바 [Add rows]) 처음 보이는 빈 행 수
const INITIAL_EMPTY_ROWS = 5;
// Ctrl+Z로 되돌릴 수 있는 동작 수(장부와 같게)
const UNDO_LIMIT = 50;
// 범위 선택 훅의 그리드 키 — 이 창엔 그리드가 하나뿐
const GRID_KEY = "add-rows";

const FIELD_HEADERS: Record<DraftField, { label: string; className: string; placeholder?: string }> = {
  date: { label: "DATE", className: "w-28", placeholder: "22-09-26" },
  orderNo: { label: "JOB#", className: "w-44" },
  jobNo: { label: "#", className: "w-20" },
  details: { label: "DETAILS", className: "" },
};

/**
 * 붙여넣기 등록 창(#358 F4 작업 2) — 장부에서 복사한 DATE·JOB#·#·DETAILS를 붙이거나 직접 입력해 새 행으로 저장.
 * 칸은 입력 글자 그대로 들고 있고 저장할 때 변환(pasteRows). 오류 칸이 하나라도 있으면 저장 불가 —
 * BE는 몇 번째 행이 틀렸는지 알려주지 않고 전체를 롤백하므로 여기서 먼저 막는다.
 * 빈 행은 저장 때 빠진다. onSubmit은 성공 여부를 돌려주고, 실패하면 창·입력을 그대로 둔다(토스트는 호출부).
 *
 * 편집: 칸 드래그(Shift+클릭) 범위 선택 + Delete = 값 지우기(Job 수정 화면과 같은 useGridRangeSelection).
 * Ctrl+Z = 창 안 동작 되돌리기(칸 입력은 칸 단위 — 엑셀처럼, 붙여넣기·범위 지우기·행 삭제는 한 번에).
 */
export function FactoryStatusLedgerAddRowsModal({
  initialRows,
  initialExtraColumnsIgnored = false,
  onCancel,
  onSubmit,
}: {
  initialRows: DraftRow[];
  initialExtraColumnsIgnored?: boolean;
  onCancel: () => void;
  onSubmit: (items: FactoryStatusRowCreateItem[]) => Promise<boolean>;
}) {
  const id = useId();
  const [rows, setRows] = useState<DraftRow[]>(() =>
    initialRows.length > 0 ? initialRows : Array.from({ length: INITIAL_EMPTY_ROWS }, emptyDraftRow)
  );
  const [extraColumnsIgnored, setExtraColumnsIgnored] = useState(initialExtraColumnsIgnored);
  const [submitting, setSubmitting] = useState(false);
  const validation = useMemo(() => validateDraftRows(rows), [rows]);
  const dirty = rows.some((r) => !isBlankDraftRow(r));

  const { getCellHandlers, getRangeRect, isCellInRange, isRangeDragging, clearRange, containerProps, handleGridKeyDown } =
    useGridRangeSelection<string>();

  // 되돌리기 = 바뀌기 전 rows 통째(스냅샷). 칸 입력은 그 칸에서 처음 바뀔 때 한 번만 쌓는다
  const undoStackRef = useRef<DraftRow[][]>([]);
  const typingCellRef = useRef<string | null>(null);
  const pushUndo = (snapshot: DraftRow[]) => {
    undoStackRef.current = [...undoStackRef.current.slice(-(UNDO_LIMIT - 1)), snapshot];
  };
  const undo = () => {
    const prev = undoStackRef.current.pop();
    if (!prev) return;
    typingCellRef.current = null;
    clearRange();
    setRows(prev);
  };

  const cellRefs = useRef(new Map<string, HTMLInputElement | HTMLTextAreaElement>());
  // 행을 추가한 뒤 포커스할 칸 — 렌더가 끝나야 칸이 생긴다
  const [pendingFocus, setPendingFocus] = useState<{ row: number; field: number } | null>(
    initialRows.length > 0 ? null : { row: 0, field: 0 }
  );
  useEffect(() => {
    if (!pendingFocus) return;
    cellRefs.current.get(`${pendingFocus.row}:${pendingFocus.field}`)?.focus();
    setPendingFocus(null);
  }, [pendingFocus]);

  // 입력한 행이 있으면 새로고침·닫기 전에 브라우저 경고
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const typeField = (rowIndex: number, fieldIndex: number, value: string) => {
    const key = `${rowIndex}:${fieldIndex}`;
    if (typingCellRef.current !== key) {
      pushUndo(rows);
      typingCellRef.current = key;
    }
    const field = DRAFT_FIELDS[fieldIndex];
    setRows((prev) => prev.map((r, i) => (i === rowIndex ? { ...r, [field]: value } : r)));
  };

  // 붙여넣기·지우기·행 삭제 — 한 번에 되돌리는 동작
  const applyEdit = (next: DraftRow[]) => {
    pushUndo(rows);
    typingCellRef.current = null;
    setRows(next);
  };

  const moveTo = (rowIndex: number, fieldIndex: number) => {
    if (rowIndex < 0) return;
    if (rowIndex >= rows.length) setRows((prev) => [...prev, emptyDraftRow()]);
    setPendingFocus({ row: rowIndex, field: fieldIndex });
  };

  const addRow = () => moveTo(rows.length, 0);

  const deleteRow = (rowIndex: number) => {
    const next = rows.filter((_, i) => i !== rowIndex);
    clearRange();
    applyEdit(next.length > 0 ? next : [emptyDraftRow()]);
  };

  const clearCells = (rect: GridRangeRect) => {
    const next = rows.map((r, rowIndex) => {
      if (rowIndex < rect.top || rowIndex > rect.bottom) return r;
      const cleared = { ...r };
      for (let col = rect.left; col <= rect.right; col++) cleared[DRAFT_FIELDS[col]] = "";
      return cleared;
    });
    applyEdit(next);
  };

  // 여러 칸·여러 행이면 선택 칸부터 오른쪽·아래로 채움. 값 하나는 브라우저 기본(커서 위치에 삽입)
  const onCellPaste = (e: ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>, rowIndex: number, fieldIndex: number) => {
    const text = e.clipboardData.getData("text/plain");
    // 엑셀에서 셀 하나를 복사하면 끝에 줄바꿈이 붙는다
    if (!/[\t\r\n]/.test(text.replace(/\r?\n$/, ""))) return;
    e.preventDefault();
    const table = clipboardDataRows(text);
    if (table.length === 0) return;
    // 칸 안 줄바꿈이 있는 셀 하나(엑셀이 "..."로 감쌈) = 그 칸 값을 통째로 바꿈
    if (table.length === 1 && table[0].length === 1) {
      const field = DRAFT_FIELDS[fieldIndex];
      applyEdit(rows.map((r, i) => (i === rowIndex ? { ...r, [field]: table[0][0] } : r)));
      return;
    }
    const result = pasteIntoDraftRows(rows, rowIndex, fieldIndex, table);
    applyEdit(result.rows);
    if (result.extraColumnsIgnored) setExtraColumnsIgnored(true);
  };

  // Enter = 아래 칸(마지막 행이면 행 추가), DETAILS는 Alt+Enter·Shift+Enter 줄바꿈, 위/아래 방향키 = 위/아래 행(한 줄 칸만)
  const onCellKeyDown = (
    e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
    rowIndex: number,
    fieldIndex: number
  ) => {
    if (e.nativeEvent.isComposing) return;
    const isDetails = DRAFT_FIELDS[fieldIndex] === "details";
    if (e.key === "Enter") {
      if (isDetails && e.shiftKey) return;
      if (isDetails && e.altKey) {
        e.preventDefault();
        const el = e.currentTarget;
        const { selectionStart, selectionEnd, value } = el;
        const start = selectionStart ?? value.length;
        typeField(rowIndex, fieldIndex, `${value.slice(0, start)}\n${value.slice(selectionEnd ?? value.length)}`);
        requestAnimationFrame(() => el.setSelectionRange(start + 1, start + 1));
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      e.preventDefault();
      moveTo(rowIndex + 1, fieldIndex);
      return;
    }
    if (isDetails || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key === "ArrowDown" && rowIndex + 1 < rows.length) {
      e.preventDefault();
      moveTo(rowIndex + 1, fieldIndex);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      moveTo(rowIndex - 1, fieldIndex);
    }
  };

  const requestClose = () => {
    if (submitting) return;
    if (dirty && !window.confirm("Discard the rows you entered?")) return;
    onCancel();
  };

  const canSave = canSaveDraftRows(validation);
  const submit = async () => {
    if (!canSave || submitting) return;
    setSubmitting(true);
    const ok = await onSubmit(draftRowsToCreateItems(rows));
    if (!ok) setSubmitting(false);
  };

  let status: { text: string; tone: "error" | "ok" | "muted" };
  if (validation.tooManyRows) {
    status = { text: `Up to ${DRAFT_MAX_ROWS} rows at a time (${validation.rowCount} entered).`, tone: "error" };
  } else if (validation.errorCount > 0) {
    status = {
      text: `${validation.errorCount} ${validation.errorCount === 1 ? "cell" : "cells"} to fix — hover a red cell to see why.`,
      tone: "error",
    };
  } else if (validation.rowCount === 0) {
    status = { text: "Paste rows or type them in. Empty rows are skipped.", tone: "muted" };
  } else {
    status = { text: `${validation.rowCount} ${validation.rowCount === 1 ? "row" : "rows"} ready.`, tone: "ok" };
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          if (getRangeRect(GRID_KEY)) clearRange();
          else requestClose();
          return;
        }
        // 칸 안에서도 브라우저 글자 되돌리기 대신 창의 되돌리기(칸 단위)
        if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.code === "KeyZ") {
          e.preventDefault();
          if (!submitting) undo();
        }
      }}
    >
      <div className="flex max-h-full w-full max-w-5xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="border-b border-slate-100 px-6 pb-4 pt-6">
          <h2 id={`${id}-title`} className="text-lg font-semibold text-slate-900">
            Add rows
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Copy DATE · JOB# · # · DETAILS from your ledger and paste (Ctrl+V) into a cell. New rows start as In
            progress.
          </p>
          {extraColumnsIgnored && (
            <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Only DATE, JOB#, # and DETAILS were used — columns after DETAILS were ignored.
            </p>
          )}
        </div>

        <div
          className="min-h-0 flex-1 overflow-auto px-6 py-3 outline-none"
          {...containerProps}
          onKeyDown={(e) => handleGridKeyDown(GRID_KEY, e, { onClearRange: clearCells })}
        >
          <table
            className={`w-full border-collapse text-sm ${isRangeDragging(GRID_KEY) ? "select-none" : ""}`}
          >
            <thead className="sticky top-0 z-10">
              <tr>
                <th className="w-10 border border-slate-300 bg-slate-100 px-2 py-1" />
                {DRAFT_FIELDS.map((field) => (
                  <th
                    key={field}
                    className={`border border-slate-300 bg-slate-100 px-2 py-1 text-left text-xs font-semibold text-slate-600 ${FIELD_HEADERS[field].className}`}
                  >
                    {FIELD_HEADERS[field].label}
                    {(field === "orderNo" || field === "details") && <span className="text-red-500"> *</span>}
                  </th>
                ))}
                <th className="w-8 border-0 bg-white" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => {
                const errors = validation.rowErrors.get(rowIndex);
                return (
                  <tr key={rowIndex} className="align-top">
                    <td className="border border-slate-300 bg-slate-50 px-2 py-1 text-right text-xs tabular-nums text-slate-400">
                      {rowIndex + 1}
                    </td>
                    {DRAFT_FIELDS.map((field, fieldIndex) => {
                      const error = errors?.[field];
                      const inRange = isCellInRange(GRID_KEY, rowIndex, fieldIndex);
                      const common = {
                        ref: (el: HTMLInputElement | HTMLTextAreaElement | null) => {
                          const key = `${rowIndex}:${fieldIndex}`;
                          if (el) cellRefs.current.set(key, el);
                          else cellRefs.current.delete(key);
                        },
                        value: row[field],
                        disabled: submitting,
                        title: error,
                        "aria-invalid": error ? true : undefined,
                        "aria-label": `Row ${rowIndex + 1} ${FIELD_HEADERS[field].label}`,
                        placeholder: FIELD_HEADERS[field].placeholder,
                        className: `block w-full bg-transparent px-2 py-1 text-sm text-slate-900 outline-none placeholder:text-slate-300 focus:ring-2 focus:ring-inset focus:ring-[#0070ba] disabled:text-slate-500 ${
                          error ? "ring-1 ring-inset ring-red-400" : ""
                        }`,
                        onFocus: () => {
                          typingCellRef.current = null;
                        },
                        onPaste: (e: ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>) =>
                          onCellPaste(e, rowIndex, fieldIndex),
                        onKeyDown: (e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) =>
                          onCellKeyDown(e, rowIndex, fieldIndex),
                      };
                      return (
                        <td
                          key={field}
                          className={`border border-slate-300 p-0 ${
                            inRange ? "bg-[#0070ba]/15" : error ? "bg-red-50" : "bg-white"
                          }`}
                          {...getCellHandlers(GRID_KEY, rowIndex, fieldIndex)}
                        >
                          {field === "details" ? (
                            <textarea
                              {...common}
                              rows={Math.min(4, row.details.split("\n").length)}
                              onChange={(e) => typeField(rowIndex, fieldIndex, e.target.value)}
                              className={`${common.className} resize-none leading-snug`}
                            />
                          ) : (
                            <input {...common} onChange={(e) => typeField(rowIndex, fieldIndex, e.target.value)} />
                          )}
                        </td>
                      );
                    })}
                    <td className="border-0 py-0.5 pl-1">
                      <button
                        type="button"
                        onClick={() => deleteRow(rowIndex)}
                        disabled={submitting}
                        tabIndex={-1}
                        aria-label={`Remove row ${rowIndex + 1}`}
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
                      >
                        <X className="h-4 w-4" aria-hidden />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <button
            type="button"
            onClick={addRow}
            disabled={submitting}
            className="mt-2 inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-[#0070ba] hover:bg-sky-50 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden />
            Add row
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 px-6 py-4">
          <p
            className={`mr-auto text-sm ${
              status.tone === "error" ? "text-red-600" : status.tone === "ok" ? "text-slate-700" : "text-slate-500"
            }`}
          >
            {status.text}
          </p>
          <button
            type="button"
            disabled={submitting}
            onClick={requestClose}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canSave || submitting}
            onClick={() => void submit()}
            className="rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
          >
            {submitting
              ? "Saving…"
              : `Save ${validation.rowCount > 0 ? `${validation.rowCount} ` : ""}${validation.rowCount === 1 ? "row" : "rows"}`}
          </button>
        </div>
      </div>
    </div>
  );
}
