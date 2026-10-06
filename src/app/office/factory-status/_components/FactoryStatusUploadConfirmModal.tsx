"use client";

export function FactoryStatusUploadConfirmModal({
  fileName,
  submitting,
  onCancel,
  onConfirm,
}: {
  fileName: string;
  submitting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="factory-status-upload-title"
    >
      <div className="max-h-[min(90vh,520px)] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <h2
          id="factory-status-upload-title"
          className="text-lg font-semibold text-slate-900"
        >
          Upload Factory Status excel
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Uploading{" "}
          <span className="font-medium text-slate-900">
            &ldquo;{fileName}&rdquo;
          </span>{" "}
          will replace all existing Factory Status data (both WIP and Picked
          up sheets). This cannot be undone.
        </p>

        <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={onConfirm}
            className="rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
          >
            {submitting ? "Uploading…" : "Upload & replace"}
          </button>
        </div>
      </div>
    </div>
  );
}
