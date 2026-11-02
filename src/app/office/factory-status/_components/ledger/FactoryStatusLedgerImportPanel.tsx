"use client";

import { useRef } from "react";
import { AlertTriangle, FileSpreadsheet, Loader2, Upload } from "lucide-react";

/**
 * 빈 장부의 가져오기 안내(F5, BE-6 #367) — 컷오버 1회용이라 툴바에 상시 두지 않고 장부가 비었을 때 여기만.
 * 파일을 고르면 바로 올린다(고르는 동작이 확인). 실패하면 아무것도 저장되지 않으므로 고쳐서 다시 고르면 된다.
 */
export function FactoryStatusLedgerImportPanel({
  importing,
  fileName,
  error,
  onSelectFile,
}: {
  importing: boolean;
  fileName: string | null;
  error: string | null;
  onSelectFile: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <FileSpreadsheet className="h-10 w-10 text-slate-400" aria-hidden />
      <h2 className="mt-3 text-base font-semibold text-slate-900">The ledger is empty</h2>
      <p className="mt-1 max-w-md text-sm text-slate-600">
        Import the current Job Update Excel (WIP and Picked up sheets) to start. This works only while the ledger is
        empty, and nothing is saved if any row has a problem.
      </p>

      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // 같은 파일을 고쳐서 다시 골라도 onChange가 오게
          if (file) onSelectFile(file);
        }}
      />
      <button
        type="button"
        disabled={importing}
        aria-busy={importing}
        onClick={() => inputRef.current?.click()}
        className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:cursor-wait disabled:opacity-60"
      >
        {importing ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Upload className="h-4 w-4" aria-hidden />}
        {importing ? "Importing…" : "Import Excel"}
      </button>
      {importing && fileName && (
        <p className="mt-2 text-xs text-slate-500">
          {fileName} — this can take a few seconds for a large file.
        </p>
      )}

      {error && !importing && (
        <div className="mt-4 flex max-w-lg items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-left text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <div>
            <p className="font-medium">Nothing was imported</p>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}
    </div>
  );
}
