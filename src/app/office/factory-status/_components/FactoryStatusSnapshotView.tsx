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
import { FactoryStatusParsingRulesPopover } from "./FactoryStatusParsingRulesPopover";
import { FactoryStatusSummaryPopover } from "./FactoryStatusSummaryPopover";
import { FactoryStatusUploadConfirmModal } from "./FactoryStatusUploadConfirmModal";
import { OfficeFactoryStatusItemsTable } from "./OfficeFactoryStatusItemsTable";
import type { FactoryStatusSyncResultResponse } from "@/types/factoryStatus";

/** OS에서 끌어온 파일인지 — 페이지 안 텍스트·요소 드래그는 건드리지 않는다. */
function isFileDrag(e: { dataTransfer: DataTransfer | null }): boolean {
  return Array.from(e.dataTransfer?.types ?? []).includes("Files");
}

/**
 * 엑셀 업로드(snapshot) 화면 — #358 이전 Factory Status 페이지 그대로.
 * 장부 쓰기 권한이 없는 Office의 기본 화면이고, 쓰기 권한자는 연습 기간 동안 [Excel upload] 전환으로 들어온다.
 * 컷오버 후 제거.
 */
export function FactoryStatusSnapshotView() {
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
  // 업로드가 성공하면 올려서 아래 목록을 다시 조회하게 한다 (#356)
  const [itemsReloadKey, setItemsReloadKey] = useState(0);
  // 업로드 박스 위로 파일을 끌고 왔는지. 자식 요소를 지날 때도 enter/leave가 나서 깊이로 센다.
  const [dragging, setDragging] = useState(false);
  const dragDepthRef = useRef(0);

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

  // 박스 밖에 떨어뜨린 파일을 브라우저가 열어버리지 않게 이 페이지에서만 막는다
  useEffect(() => {
    const preventFileOpen = (e: DragEvent) => {
      if (isFileDrag(e)) e.preventDefault();
    };
    window.addEventListener("dragover", preventFileOpen);
    window.addEventListener("drop", preventFileOpen);
    return () => {
      window.removeEventListener("dragover", preventFileOpen);
      window.removeEventListener("drop", preventFileOpen);
    };
  }, []);

  const handleDragEnter = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      if (!isFileDrag(e) || submitting) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setDragging(true);
    },
    [submitting],
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = submitting ? "none" : "copy";
    },
    [submitting],
  );

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    if (!isFileDrag(e)) return;
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDragging(false);
  }, []);

  // 놓으면 파일 "선택"만 한다 — 업로드는 기존처럼 Upload 버튼 → 확인 모달 (스냅샷 전체 교체라 실수 방지)
  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      dragDepthRef.current = 0;
      setDragging(false);
      if (submitting) return;

      // accept=".xlsx"는 파일 선택 창에만 적용되므로 드롭은 직접 검사한다
      const files = Array.from(e.dataTransfer.files);
      if (files.length !== 1) {
        setError("Drop one file at a time.");
        return;
      }
      const [file] = files;
      if (!file.name.toLowerCase().endsWith(".xlsx")) {
        setError("Only .xlsx files are supported.");
        return;
      }
      // 이전에 파일 선택 창으로 고른 값이 남아 있지 않게 비운다
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setSelectedFile(file);
      setError(null);
    },
    [submitting],
  );

  const handleConfirmUpload = useCallback(async () => {
    if (!selectedFile) return;
    setSubmitting(true);
    setError(null);
    try {
      const uploaded = await uploadFactoryStatusExcel(selectedFile);
      setResult(uploaded);
      setItemsReloadKey((key) => key + 1);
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

      {/* 요약은 한 줄만 두고 상세(상태별 건수·경고·스킵 행)는 아이콘 뒤로 접는다 (#356) */}
      {result && result.uploadedAt && (
        <div className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600">
          <CheckCircle2
            className="h-4 w-4 shrink-0 text-emerald-600"
            aria-hidden
          />
          <span>
            Last synced at{" "}
            {new Date(result.uploadedAt).toLocaleString("en-AU", {
              dateStyle: "medium",
              timeStyle: "short",
              hour12: false,
            })}
          </span>
          <span className="text-slate-300" aria-hidden>
            ·
          </span>
          <span>
            WIP {result.wip.totalParsed.toLocaleString("en-AU")} · Picked up{" "}
            {result.pickedUp.totalParsed.toLocaleString("en-AU")}
          </span>
          <FactoryStatusSummaryPopover result={result} />
        </div>
      )}

      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative rounded-xl border bg-white p-4 shadow-sm transition-colors ${
          dragging
            ? "border-dashed border-[#0070ba] bg-blue-50/60 ring-2 ring-[#0070ba]/20"
            : "border-slate-300"
        }`}
      >
        {dragging && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-blue-50/80 text-sm font-medium text-[#0070ba]">
            Drop the excel file here
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Update factory status
          </h2>
          <FactoryStatusParsingRulesPopover />
        </div>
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
            <span className="text-xs text-slate-400">
              No file selected — or drag a file here
            </span>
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
      </div>

      {result && result.uploadedAt && (
        <OfficeFactoryStatusItemsTable reloadKey={itemsReloadKey} />
      )}
    </div>
  );
}
