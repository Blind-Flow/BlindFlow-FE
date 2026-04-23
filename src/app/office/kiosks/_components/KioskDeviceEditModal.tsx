"use client";

import { useCallback, useEffect, useState } from "react";
import { useWorkstationOptions } from "@/hooks/useWorkstationOptions";
import { updateKioskDevice } from "@/lib/api/kioskDevices";
import { OfficeApiError, isOfficeForbiddenError } from "@/lib/api/office";
import type { KioskDeviceSummary } from "@/types/kioskDevice";

const DEVICE_CODE_MAX = 50;

export function KioskDeviceEditModal({
  device,
  onClose,
  onSyncList,
}: {
  device: KioskDeviceSummary;
  onClose: () => void;
  /** 성공/실패 모두 목록 최신화 */
  onSyncList: () => Promise<void>;
}) {
  const { options: workstationOptions, isLoading: wsLoading, error: wsError } =
    useWorkstationOptions({ includeInactive: true });

  const [deviceCode, setDeviceCode] = useState(device.deviceCode);
  const [workstationId, setWorkstationId] = useState(device.workstationId);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string> | null>(
    null
  );

  useEffect(() => {
    setDeviceCode(device.deviceCode);
    setWorkstationId(device.workstationId);
    setFormError(null);
    setFieldErrors(null);
  }, [device]);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setFormError(null);
      setFieldErrors(null);

      const trimmed = deviceCode.trim();
      const body: { deviceCode?: string; workstationId?: number } = {};
      if (trimmed !== device.deviceCode) {
        if (!trimmed) {
          setFormError("Device code cannot be empty.");
          return;
        }
        if (trimmed.length > DEVICE_CODE_MAX) {
          setFormError(`Device code must be at most ${DEVICE_CODE_MAX} characters.`);
          return;
        }
        body.deviceCode = trimmed;
      }
      if (workstationId !== device.workstationId) {
        body.workstationId = workstationId;
      }
      if (Object.keys(body).length === 0) {
        setFormError("No changes to save.");
        return;
      }

      setSubmitting(true);
      try {
        await updateKioskDevice(device.kioskDeviceId, body);
        await onSyncList();
        onClose();
      } catch (err: unknown) {
        try {
          await onSyncList();
        } catch {
          /* list reload is best-effort */
        }
        if (isOfficeForbiddenError(err)) {
          onClose();
          return;
        }
        if (err instanceof OfficeApiError) {
          setFormError(err.message);
          setFieldErrors(err.fieldErrors);
          return;
        }
        setFormError(err instanceof Error ? err.message : "Update failed.");
      } finally {
        setSubmitting(false);
      }
    },
    [device, deviceCode, workstationId, onClose, onSyncList]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, submitting]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kiosk-edit-title"
    >
      <div className="max-h-[min(90vh,560px)] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <h2 id="kiosk-edit-title" className="text-lg font-semibold text-slate-900">
          Edit kiosk device
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Device #{device.kioskDeviceId}
        </p>

        {wsLoading ? (
          <p className="mt-4 text-sm text-slate-500">Loading workstations…</p>
        ) : wsError ? (
          <p className="mt-4 text-sm text-red-700">{wsError.message}</p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {formError && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {formError}
              </div>
            )}
            <div>
              <label
                htmlFor="kiosk-edit-code"
                className="block text-sm font-medium text-slate-700"
              >
                Device code <span className="text-red-500">*</span>
              </label>
              <input
                id="kiosk-edit-code"
                value={deviceCode}
                onChange={(e) => setDeviceCode(e.target.value)}
                maxLength={DEVICE_CODE_MAX}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                autoComplete="off"
              />
              {fieldErrors?.deviceCode && (
                <p className="mt-1 text-sm text-red-700">{fieldErrors.deviceCode}</p>
              )}
            </div>
            <div>
              <label
                htmlFor="kiosk-edit-ws"
                className="block text-sm font-medium text-slate-700"
              >
                Workstation <span className="text-red-500">*</span>
              </label>
              <select
                id="kiosk-edit-ws"
                value={workstationId}
                onChange={(e) => setWorkstationId(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
              >
                {workstationOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              {fieldErrors?.workstationId && (
                <p className="mt-1 text-sm text-red-700">
                  {fieldErrors.workstationId}
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || workstationOptions.length === 0}
                className="rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
              >
                {submitting ? "Saving…" : "Save changes"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
