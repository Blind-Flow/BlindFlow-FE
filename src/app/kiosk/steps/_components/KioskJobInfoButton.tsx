"use client";

import { Info, Layers, Scissors, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import type { ItemDetailDto } from "@/types/job";
import { KioskStepJobFilesSection } from "./KioskStepJobFilesSection";
import { useKioskCuttingMap } from "./useKioskCuttingMap";

function formatDash(value: string | null | undefined): string {
  if (value == null || String(value).trim() === "") return "—";
  return String(value);
}

function formatDateTime(value: string | null): string {
  if (value == null || value.trim() === "") return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/**
 * Kiosk step 헤더의 ⓘ 버튼.
 * 예전 "Job details" 영역(Order/Started/Completed/Remarks/Job files)과
 * "Cutting map" 줄을 화면에서 빼고 이 모달 하나로 모은다.
 * Remarks가 있으면 아이콘에 빨간 점을 띄운다.
 */
export function KioskJobInfoButton({
  jobId,
  jobNo,
  stepName,
  orderNo,
  startedAt,
  completedAt,
  remarks,
  showCuttingMap,
  sectionId,
  sectionName,
  sectionItems,
}: {
  jobId: number;
  jobNo: string;
  stepName?: string | null;
  orderNo: string | null | undefined;
  startedAt: string | null;
  completedAt: string | null;
  remarks: string | null | undefined;
  showCuttingMap: boolean;
  sectionId: number;
  sectionName?: string | null;
  sectionItems: ItemDetailDto[];
}) {
  const [open, setOpen] = useState(false);
  // 버튼이 backdrop-blur 걸린 sticky 헤더 안에 있어서, fixed 모달이 헤더 기준으로 잡힌다.
  // 모달들은 body로 portal해서 화면 기준 정중앙에 띄운다.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const hasRemarks = Boolean(remarks?.trim());

  const cuttingMap = useKioskCuttingMap({
    sectionId,
    sectionName,
    sectionItems,
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  // 모달 위에 모달을 겹치지 않도록, Job info를 닫고 지도/요약을 연다.
  const handleOpenMap = () => {
    setOpen(false);
    void cuttingMap.openMap();
  };
  const handleOpenSummary = () => {
    setOpen(false);
    cuttingMap.openSummary();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 shadow-sm hover:border-slate-400 hover:bg-slate-50 md:min-h-12 md:min-w-12"
        aria-label={hasRemarks ? "Job info (has remarks)" : "Job info"}
        title="Job info"
      >
        <Info className="size-5 md:size-6" aria-hidden />
        {hasRemarks ? (
          <span
            className="absolute -right-1 -top-1 size-3 rounded-full bg-red-500 ring-2 ring-white"
            aria-hidden
          />
        ) : null}
      </button>

      {mounted && open ? createPortal(
        <div
          className="fixed inset-0 z-[150] flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kiosk-job-info-title"
          onClick={() => setOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <h2
                id="kiosk-job-info-title"
                className="text-lg font-semibold text-slate-900 md:text-xl"
              >
                Job info · {jobNo}
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                aria-label="Close job info"
              >
                <X className="size-5" aria-hidden />
              </button>
            </header>

            <div className="overflow-y-auto px-5 pb-5 pt-4">
              {hasRemarks ? (
                <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
                  <p className="text-sm font-semibold text-amber-900 md:text-base">
                    Remarks
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-base text-slate-900 md:text-lg">
                    {remarks}
                  </p>
                </div>
              ) : null}

              <dl className="grid gap-4 text-base md:grid-cols-3 md:gap-x-6 md:text-lg">
                <div>
                  <dt className="font-medium text-slate-500">Order number</dt>
                  <dd className="mt-1 text-slate-900">{formatDash(orderNo)}</dd>
                </div>
                <div>
                  <dt className="font-medium text-slate-500">Started</dt>
                  <dd className="mt-1 text-slate-900">
                    {formatDateTime(startedAt)}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-slate-500">Completed</dt>
                  <dd className="mt-1 text-slate-900">
                    {formatDateTime(completedAt)}
                  </dd>
                </div>
                {/* 헤더에서 뺀 Step · Section 이름 (헤더 번잡함 정리) */}
                <div>
                  <dt className="font-medium text-slate-500">Step</dt>
                  <dd className="mt-1 text-slate-900">{formatDash(stepName)}</dd>
                </div>
                <div>
                  <dt className="font-medium text-slate-500">Section</dt>
                  <dd className="mt-1 text-slate-900">
                    {formatDash(sectionName?.trim())}
                  </dd>
                </div>
              </dl>

              {showCuttingMap ? (
                <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4">
                  <button
                    type="button"
                    onClick={handleOpenMap}
                    disabled={cuttingMap.loading}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-base font-semibold text-slate-800 shadow-sm hover:border-slate-400 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <Layers className="size-5 shrink-0 text-slate-500" aria-hidden />
                    Open cutting map
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenSummary}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-base font-semibold text-slate-800 shadow-sm hover:border-slate-400 hover:bg-slate-50"
                  >
                    <Scissors className="size-5 shrink-0 text-slate-500" aria-hidden />
                    Cutting plan summary
                  </button>
                </div>
              ) : null}

              <KioskStepJobFilesSection key={jobId} jobId={jobId} defaultOpen />
            </div>
          </div>
        </div>,
        document.body
      ) : null}

      {mounted ? createPortal(cuttingMap.modals, document.body) : null}
    </>
  );
}
