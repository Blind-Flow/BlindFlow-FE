"use client";

import type { ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";
import {
  compactRowNumbers,
  excelSheetName,
  statusBreakdown,
} from "@/lib/factoryStatusLedger/importResult";
import { LEDGER_STATUS_LABELS } from "@/lib/factoryStatusLedger/rowColor";
import type { FactoryStatusImportResponse, FactoryStatusImportSheetResult } from "@/types/factoryStatusLedger";

/**
 * 가져오기 결과(F5, BE-6 #367). 확인할 것(색 판정 못 한 행·등록 안 된 Client·Client 없는 메모·건너뛴 행)이 있으면
 * 섹션으로 보여 준다. 닫으면 장부를 다시 읽는다.
 */
export function FactoryStatusLedgerImportResultModal({
  result,
  onClose,
}: {
  result: FactoryStatusImportResponse;
  onClose: () => void;
}) {
  const { wip, pickedUp, needsReview, unmatchedClientCodes, notesWithoutClient } = result;
  const hasSkipped = wip.skippedRows.length > 0 || pickedUp.skippedRows.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="factory-status-ledger-import-title"
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div className="flex max-h-full w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center gap-2 border-b border-slate-100 px-6 py-4">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden />
          <h2 id="factory-status-ledger-import-title" className="text-lg font-semibold text-slate-900">
            Import complete
          </h2>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-4 text-sm">
          <table className="w-full text-left">
            <tbody className="divide-y divide-slate-100">
              <SheetLine name="WIP" sheet={wip} notes />
              <SheetLine name="Picked up" sheet={pickedUp} />
            </tbody>
          </table>

          {needsReview.length > 0 && (
            <Section
              title={`Check the status of ${needsReview.length} row${needsReview.length === 1 ? "" : "s"}`}
              hint="Their cell colour did not clearly match a status. Fix the status in the ledger if it is wrong."
            >
              <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-3 py-1.5 font-medium">Excel row</th>
                      <th className="px-3 py-1.5 font-medium">JOB#</th>
                      <th className="px-3 py-1.5 font-medium">#</th>
                      <th className="px-3 py-1.5 font-medium">Imported as</th>
                      <th className="px-3 py-1.5 font-medium">Colour</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {needsReview.map((row) => (
                      <tr key={`${row.sheet}-${row.excelRowNumber}`}>
                        <td className="whitespace-nowrap px-3 py-1.5 text-slate-500">
                          {excelSheetName(row.sheet)}!{row.excelRowNumber}
                        </td>
                        <td className="px-3 py-1.5 text-slate-900">{row.orderNo}</td>
                        <td className="whitespace-nowrap px-3 py-1.5 text-slate-700">{row.jobNo ?? ""}</td>
                        <td className="whitespace-nowrap px-3 py-1.5 text-slate-700">{LEDGER_STATUS_LABELS[row.status]}</td>
                        <td className="px-3 py-1.5">
                          <ColourSwatches hex={row.rawColorHex} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>
          )}

          {unmatchedClientCodes.length > 0 && (
            <Section
              title={`${unmatchedClientCodes.length} client code${unmatchedClientCodes.length === 1 ? "" : "s"} not registered`}
              hint="These rows were imported but are not linked to a client yet."
            >
              <div className="flex flex-wrap gap-1.5">
                {unmatchedClientCodes.map((code) => (
                  <span key={code} className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                    {code}
                  </span>
                ))}
              </div>
            </Section>
          )}

          {notesWithoutClient.length > 0 && (
            <Section
              title={`${notesWithoutClient.length} client note${notesWithoutClient.length === 1 ? "" : "s"} without a client`}
              hint="Their JOB# has no client code, so they are at the bottom of WIP. Add them again from the right client's row if needed."
            >
              <ul className="space-y-0.5 text-xs text-slate-700">
                {notesWithoutClient.map((note) => (
                  <li key={note.excelRowNumber}>
                    <span className="text-slate-500">WIP!{note.excelRowNumber}</span> — {note.text}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {hasSkipped && (
            <Section title="Skipped Excel rows" hint="Not imported (for example, DETAILS is empty).">
              <ul className="space-y-0.5 text-xs text-slate-700">
                {wip.skippedRows.length > 0 && (
                  <li>
                    <span className="text-slate-500">WIP:</span> {compactRowNumbers(wip.skippedRows)}
                  </li>
                )}
                {pickedUp.skippedRows.length > 0 && (
                  <li>
                    <span className="text-slate-500">Picked up:</span> {compactRowNumbers(pickedUp.skippedRows)}
                  </li>
                )}
              </ul>
            </Section>
          )}
        </div>

        <div className="flex justify-end border-t border-slate-100 px-6 py-4">
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#005ea6]"
          >
            Open ledger
          </button>
        </div>
      </div>
    </div>
  );
}

function SheetLine({ name, sheet, notes = false }: { name: string; sheet: FactoryStatusImportSheetResult; notes?: boolean }) {
  const breakdown = statusBreakdown(sheet.byStatus);
  return (
    <tr>
      <th scope="row" className="w-28 py-2 pr-3 align-top font-medium text-slate-900">
        {name}
      </th>
      <td className="py-2 text-slate-700">
        <span className="font-semibold text-slate-900">{sheet.imported.toLocaleString("en-AU")}</span> rows
        {breakdown && <span className="text-slate-500"> ({breakdown})</span>}
        {notes && sheet.notes > 0 && (
          <span className="text-slate-500"> · {sheet.notes.toLocaleString("en-AU")} client notes</span>
        )}
      </td>
    </tr>
  );
}

function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="font-medium text-slate-900">{title}</h3>
      <p className="mb-2 text-xs text-slate-500">{hint}</p>
      {children}
    </section>
  );
}

/** A~D 셀 색(쉼표 구분) 견본. null = 무색 */
function ColourSwatches({ hex }: { hex: string | null }) {
  if (!hex) return <span className="text-slate-400">No colour</span>;
  return (
    <span className="inline-flex items-center gap-1">
      {hex.split(",").map((h) => (
        <span
          key={h}
          title={`#${h}`}
          className="inline-block h-3.5 w-5 rounded-sm border border-slate-300"
          style={{ backgroundColor: `#${h}` }}
        />
      ))}
    </span>
  );
}
