"use client";

export function KioskDeleteConfirmModal({
  deviceCode,
  submitting,
  onCancel,
  onConfirm,
}: {
  deviceCode: string;
  submitting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kiosk-delete-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <h2 id="kiosk-delete-title" className="text-lg font-semibold text-slate-900">
          Delete kiosk
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Delete kiosk{" "}
          <span className="font-mono font-medium text-slate-900">{deviceCode}</span>
          ? The device token will stop working immediately. This cannot be undone.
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
            className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
          >
            {submitting ? "Deleting…" : "Delete kiosk"}
          </button>
        </div>
      </div>
    </div>
  );
}
