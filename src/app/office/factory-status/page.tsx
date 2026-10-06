"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Upload,
  X,
} from "lucide-react";

import {
  getFactoryStatusSummary,
  uploadFactoryStatusExcel,
} from "@/lib/api/officeFactoryStatus";
import { isOfficeForbiddenError } from "@/lib/api/office";
import { OfficeEquipmentForbiddenNotice } from "@/app/office/_components/OfficeEquipmentForbiddenNotice";
import { FactoryStatusUploadConfirmModal } from "./_components/FactoryStatusUploadConfirmModal";
import type {
  FactoryJobStatus,
  FactoryStatusSyncResultResponse,
} from "@/types/factoryStatus";

const STATUS_LABELS: Record<FactoryJobStatus, string> = {
  READY: "Ready (pickup)",
  IN_PROGRESS: "In progress",
  HOLD_CANCELLED: "Hold / Cancelled",
  UNKNOWN: "Unknown",
  PICKED_UP: "Picked up",
};

// WIP 시트 상태 4개 + Picked up 시트 (#351)
const STATUS_ORDER: FactoryJobStatus[] = [
  "READY",
  "IN_PROGRESS",
  "HOLD_CANCELLED",
  "UNKNOWN",
  "PICKED_UP",
];

/** 상태별 건수 — PICKED_UP은 Picked up 시트 요약, 나머지는 WIP 시트 요약에서 읽는다. */
function statusCount(
  result: FactoryStatusSyncResultResponse,
  status: FactoryJobStatus,
): number {
  const summary = status === "PICKED_UP" ? result.pickedUp : result.wip;
  return summary.byStatus[status] ?? 0;
}

export default function FactoryStatusPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<FactoryStatusSyncResultResponse | null>(
    null,
  );
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getFactoryStatusSummary()
      .then((summary) => {
        if (cancelled) return;
        setResult(summary);
      })
      .catch((err) => {
        if (cancelled) return;
        if (isOfficeForbiddenError(err)) {
          setForbidden(true);
          return;
        }
        setError(
          err instanceof Error ? err.message : "Failed to load current status.",
        );
      })
      .finally(() => {
        if (!cancelled) setSummaryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const resetFileInput = useCallback(() => {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0] ?? null;
      setSelectedFile(file);
      setError(null);
    },
    [],
  );

  const handleConfirmUpload = useCallback(async () => {
    if (!selectedFile) return;
    setSubmitting(true);
    setError(null);
    try {
      const uploaded = await uploadFactoryStatusExcel(selectedFile);
      setResult(uploaded);
      setConfirmOpen(false);
      resetFileInput();
    } catch (err) {
      if (isOfficeForbiddenError(err)) {
        setForbidden(true);
        setConfirmOpen(false);
        return;
      }
      setError(
        err instanceof Error ? err.message : "Failed to upload the file.",
      );
      setConfirmOpen(false);
    } finally {
      setSubmitting(false);
    }
  }, [selectedFile, resetFileInput]);

  if (forbidden) {
    return <OfficeEquipmentForbiddenNotice />;
  }

  return (
    <div className="animate-fade-in">
      {confirmOpen && selectedFile && (
        <FactoryStatusUploadConfirmModal
          fileName={selectedFile.name}
          submitting={submitting}
          onCancel={() => !submitting && setConfirmOpen(false)}
          onConfirm={handleConfirmUpload}
        />
      )}

      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Factory Status
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Upload the Factory work status excel (WIP and Picked up sheets) so
          clients can check whether their job is ready for pickup and see
          jobs already picked up. The file itself is never stored — it is
          parsed and discarded immediately.
        </p>
      </div>

      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <div>
            <p className="font-medium">Error</p>
            <p className="mt-1 text-sm">{error}</p>
          </div>
        </div>
      )}

      {summaryLoading && !result ? (
        <p className="mb-4 text-sm text-slate-500">Loading current status…</p>
      ) : result && !result.uploadedAt ? (
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-500">
          No factory status has been uploaded yet.
        </div>
      ) : null}

      {result && result.uploadedAt && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-6">
          <div className="flex items-start gap-2">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
              aria-hidden
            />
            <div>
              <p className="font-medium text-emerald-900">
                WIP {result.wip.totalParsed} job
                {result.wip.totalParsed === 1 ? "" : "s"} · Picked up{" "}
                {result.pickedUp.totalParsed} job
                {result.pickedUp.totalParsed === 1 ? "" : "s"} reflected
              </p>
              <p className="mt-1 text-xs text-emerald-700">
                Last synced at{" "}
                {new Date(result.uploadedAt).toLocaleString("en-AU", {
                  dateStyle: "medium",
                  timeStyle: "short",
                  hour12: false,
                })}
              </p>
            </div>
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {STATUS_ORDER.map((status) => (
              <div
                key={status}
                className="rounded-lg border border-emerald-100 bg-white px-3 py-2"
              >
                <dt className="text-xs text-slate-500">
                  {STATUS_LABELS[status]}
                </dt>
                <dd className="mt-0.5 text-lg font-semibold text-slate-900">
                  {statusCount(result, status)}
                </dd>
              </div>
            ))}
          </dl>

          {result.wip.unknownRows.length > 0 && (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-medium">
                {result.wip.unknownRows.length} WIP row
                {result.wip.unknownRows.length === 1 ? "" : "s"} could not be
                classified — please check these excel row numbers:
              </p>
              <p className="mt-1 font-mono text-xs">
                {result.wip.unknownRows.join(", ")}
              </p>
            </div>
          )}

          {/* skippedRows는 업로드 직후 응답에만 있고, 페이지 진입 시 GET 요약에서는 null (#351) */}
          {result.wip.skippedRows && result.wip.skippedRows.length > 0 && (
            <SkippedRowsNotice
              tone="neutral"
              rows={result.wip.skippedRows}
              description="in WIP were skipped (memo / cash rows, or missing DETAILS)"
            />
          )}
          {result.pickedUp.skippedRows &&
            result.pickedUp.skippedRows.length > 0 && (
              <SkippedRowsNotice
                tone="warning"
                rows={result.pickedUp.skippedRows}
                description="in Picked up were skipped (missing DATE, DETAILS or pickup date) — please check these excel row numbers"
              />
            )}
        </div>
      )}

      <div className="rounded-xl border border-slate-300 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-900">
          Update factory status
        </h2>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50">
            <FileSpreadsheet className="h-4 w-4 text-slate-400" aria-hidden />
            Choose file
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx"
              className="sr-only"
              onChange={handleFileChange}
            />
          </label>

          {selectedFile ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-medium text-[#0070ba] ring-1 ring-blue-100">
              <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="max-w-[12rem] truncate">
                {selectedFile.name}
              </span>
              <button
                type="button"
                onClick={resetFileInput}
                aria-label="Remove selected file"
                className="ml-0.5 shrink-0 rounded-full p-0.5 hover:bg-blue-100"
              >
                <X className="h-3 w-3" aria-hidden />
              </button>
            </span>
          ) : (
            <span className="text-xs text-slate-400">No file selected</span>
          )}

          <button
            type="button"
            disabled={!selectedFile || submitting}
            onClick={() => setConfirmOpen(true)}
            className="ml-auto inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#0070ba] px-4 text-sm font-medium text-white transition-colors hover:bg-[#005ea6] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50"
          >
            <Upload className="h-4 w-4" aria-hidden />
            Upload
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-400">
          Both WIP and Picked up sheets are required. Header must be DATE /
          JOB# / # / DETAILS, and the Picked up sheet needs PICKED UP &gt; DATE
          in column T.
        </p>
      </div>
    </div>
  );
}

function SkippedRowsNotice({
  tone,
  rows,
  description,
}: {
  tone: "neutral" | "warning";
  rows: number[];
  description: string;
}) {
  const title = `${rows.length} row${rows.length === 1 ? "" : "s"} ${description}`;
  if (tone === "neutral") {
    // WIP 스킵은 매번 나오는 메모/현금 행이라 기본은 접어둔다
    return (
      <details className="mt-4 rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700">
        <summary className="cursor-pointer font-medium">{title}</summary>
        <p className="mt-1 font-mono text-xs">{rows.join(", ")}</p>
      </details>
    );
  }
  return (
    <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
      <p className="font-medium">{title}:</p>
      <p className="mt-1 font-mono text-xs">{rows.join(", ")}</p>
    </div>
  );
}
