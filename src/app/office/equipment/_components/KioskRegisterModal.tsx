"use client";

import { useCallback, useEffect, useState } from "react";
import { createKioskDevice } from "@/lib/api/kioskDevices";
import { OfficeApiError, isOfficeForbiddenError } from "@/lib/api/office";
import type { WorkstationResponse } from "@/types/workstation";
import type { KioskDeviceWithRawToken } from "@/types/kioskDevice";

const DEVICE_CODE_MAX = 50;

export function KioskRegisterModal({
  workstation,
  onClose,
  onRegistered,
  onForbidden,
}: {
  workstation: WorkstationResponse;
  onClose: () => void;
  onRegistered: (payload: KioskDeviceWithRawToken) => void;
  onForbidden: () => void;
}) {
  const [deviceCode, setDeviceCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string> | null>(
    null,
  );

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setError(null);
      setFieldErrors(null);

      const trimmed = deviceCode.trim();
      if (!trimmed) {
        setError("Device code is required.");
        return;
      }
      if (trimmed.length > DEVICE_CODE_MAX) {
        setError(`Device code must be at most ${DEVICE_CODE_MAX} characters.`);
        return;
      }

      setSubmitting(true);
      try {
        const res = await createKioskDevice({
          deviceCode: trimmed,
          workstationId: workstation.workstationId,
        });
        onRegistered(res);
        onClose();
      } catch (err: unknown) {
        if (isOfficeForbiddenError(err)) {
          onForbidden();
          onClose();
          return;
        }
        if (err instanceof OfficeApiError) {
          setError(err.message);
          setFieldErrors(err.fieldErrors);
          return;
        }
        setError(
          err instanceof Error ? err.message : "Failed to register device.",
        );
      } finally {
        setSubmitting(false);
      }
    },
    [deviceCode, workstation.workstationId, onClose, onRegistered, onForbidden],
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
      aria-labelledby="kiosk-register-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <h2 id="kiosk-register-title" className="text-lg font-semibold text-slate-900">
          Register kiosk
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Add a kiosk to{" "}
          <span className="font-medium text-slate-700">{workstation.name}</span>{" "}
          (<span className="font-mono text-xs">{workstation.code}</span>). A device
          token is issued once after you save.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </div>
          )}
          <div>
            <label
              htmlFor="kiosk-register-code"
              className="block text-sm font-medium text-slate-700"
            >
              Device code <span className="text-red-500">*</span>
            </label>
            <input
              id="kiosk-register-code"
              value={deviceCode}
              onChange={(e) => setDeviceCode(e.target.value)}
              maxLength={DEVICE_CODE_MAX}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
              placeholder="e.g. FLOOR_IPAD_1"
              autoComplete="off"
            />
            {fieldErrors?.deviceCode && (
              <p className="mt-1 text-sm text-red-700">{fieldErrors.deviceCode}</p>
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
              disabled={submitting}
              className="rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
            >
              {submitting ? "Registering…" : "Register device"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
