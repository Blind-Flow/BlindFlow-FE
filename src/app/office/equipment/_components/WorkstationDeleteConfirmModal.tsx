"use client";

export function WorkstationDeleteConfirmModal({
  workstationName,
  kioskDeviceCodes,
  submitting,
  onCancel,
  onConfirm,
}: {
  workstationName: string;
  kioskDeviceCodes: string[];
  submitting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const hasKiosks = kioskDeviceCodes.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ws-delete-title"
    >
      <div className="max-h-[min(90vh,520px)] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <h2 id="ws-delete-title" className="text-lg font-semibold text-slate-900">
          Delete workstation
        </h2>

        {hasKiosks ? (
          <>
            <p className="mt-2 text-sm text-slate-600">
              Delete workstation{" "}
              <span className="font-medium text-slate-900">
                &ldquo;{workstationName}&rdquo;
              </span>{" "}
              and the following kiosk devices?
            </p>
            <ul className="mt-3 max-h-40 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800">
              {kioskDeviceCodes.map((code) => (
                <li key={code} className="font-mono text-xs leading-6">
                  · {code}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-slate-600">
              All device tokens will stop working immediately. This cannot be
              undone.
            </p>
          </>
        ) : (
          <p className="mt-2 text-sm text-slate-600">
            Delete workstation{" "}
            <span className="font-medium text-slate-900">
              &ldquo;{workstationName}&rdquo;
            </span>
            ? This cannot be undone.
          </p>
        )}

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
            {submitting ? "Deleting…" : "Delete workstation"}
          </button>
        </div>
      </div>
    </div>
  );
}
