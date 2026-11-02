"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Download, Loader2 } from "lucide-react";

import { saveBlob } from "@/lib/download";
import { toIsoDate } from "@/lib/factoryStatusLedger/dates";
import { docketFileName, groupDocketRows } from "@/lib/factoryStatusLedger/pickupDocket";
import type { FactoryStatusLedgerRow } from "@/types/factoryStatusLedger";

import { renderPickupDocketPdf } from "./pickupDocket/renderPickupDocketPdf";

/**
 * Pickup docket 미리보기(F6) — 고른 행을 Client별로 보여 주고, 픽업 날짜(기본 오늘)를 받아 PDF 1개를 내려받는다.
 * Client 1곳 = 한 장. 상태·데이터는 바꾸지 않는다. Delivery to 주소·전화는 지금 빈칸(이사님이 펜으로).
 */
export function FactoryStatusLedgerPickupDocketModal({
  rows,
  onClose,
}: {
  rows: FactoryStatusLedgerRow[];
  onClose: () => void;
}) {
  const { groups, notesSkipped } = useMemo(() => groupDocketRows(rows), [rows]);
  const [pickupDate, setPickupDate] = useState(() => toIsoDate(new Date()));
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const jobCount = groups.reduce((sum, g) => sum + g.rows.length, 0);
  const canDownload = groups.length > 0 && pickupDate !== "" && !generating;

  const download = async () => {
    if (!canDownload) return;
    setGenerating(true);
    setError(null);
    try {
      const blob = await renderPickupDocketPdf(groups, pickupDate);
      saveBlob(blob, docketFileName(groups, pickupDate));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the PDF.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="factory-status-ledger-docket-title"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !generating) onClose();
      }}
    >
      <div className="flex max-h-full w-full max-w-lg flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 id="factory-status-ledger-docket-title" className="text-lg font-semibold text-slate-900">
            Pickup docket
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            {groups.length === 0
              ? "No jobs to print."
              : `${jobCount} job${jobCount === 1 ? "" : "s"} · one page per client${groups.length > 1 ? ` (${groups.length} pages)` : ""}`}
          </p>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-4 text-sm">
          {groups.length > 0 && (
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {groups.map((group) => (
                <li key={group.key} className="flex items-start justify-between gap-3 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">
                      {group.customer || "No client code"}
                      {group.registered && group.clientCode && (
                        <span className="ml-1.5 text-xs font-normal text-slate-500">{group.clientCode}</span>
                      )}
                    </p>
                    {!group.registered && (
                      <p className="text-xs text-amber-700">
                        {group.clientCode
                          ? "Not a registered client — the code is printed as the customer."
                          : "These rows have no client code — Customer is left blank."}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 text-slate-600">
                    {group.rows.length} job{group.rows.length === 1 ? "" : "s"}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {notesSkipped > 0 && (
            <p className="text-xs text-slate-500">
              {notesSkipped} client note{notesSkipped === 1 ? "" : "s"} skipped.
            </p>
          )}

          <div className="flex items-center gap-3">
            <label htmlFor="docket-pickup-date" className="w-28 text-slate-700">
              Pick up date
            </label>
            <input
              id="docket-pickup-date"
              type="date"
              value={pickupDate}
              onChange={(e) => setPickupDate(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-slate-900 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
            />
          </div>
          <p className="text-xs text-slate-500">
            Printed in the PICK UP DATE column of every row. Delivery address and phone are left blank to fill in by
            hand. Nothing in the ledger is changed.
          </p>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-red-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <p>{error}</p>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4">
          <button
            type="button"
            disabled={generating}
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            autoFocus
            disabled={!canDownload}
            aria-busy={generating}
            onClick={() => void download()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
          >
            {generating ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />}
            {generating ? "Creating PDF…" : "Download PDF"}
          </button>
        </div>
      </div>
    </div>
  );
}
