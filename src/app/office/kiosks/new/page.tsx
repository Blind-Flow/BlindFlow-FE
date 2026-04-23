"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createKioskDevice } from "@/lib/api/kioskDevices";
import { OfficeApiError, isOfficeForbiddenError } from "@/lib/api/office";
import { OfficeEquipmentForbiddenNotice } from "@/app/office/_components/OfficeEquipmentForbiddenNotice";
import { useWorkstationOptions } from "@/hooks/useWorkstationOptions";
import type { KioskDeviceWithRawToken } from "@/types/kioskDevice";
import { KioskRegisterTokenModal } from "@/app/office/kiosks/_components/KioskRegisterTokenModal";

const DEVICE_CODE_MAX = 50;

export default function NewKioskPage() {
  const router = useRouter();
  const { options: workstationOptions, isLoading: wsLoading, error: wsError } =
    useWorkstationOptions();

  const [deviceCode, setDeviceCode] = useState("");
  const [workstationId, setWorkstationId] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string> | null>(
    null
  );
  const [tokenPayload, setTokenPayload] = useState<KioskDeviceWithRawToken | null>(
    null
  );
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    if (workstationOptions.length === 0) return;
    setWorkstationId((prev) => {
      if (prev !== 0 && workstationOptions.some((o) => o.value === prev)) {
        return prev;
      }
      return workstationOptions[0].value;
    });
  }, [workstationOptions]);

  const workstationSelectOptions = useMemo(
    () =>
      workstationOptions.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      )),
    [workstationOptions]
  );

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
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
      if (!workstationId || workstationOptions.length === 0) {
        setError("Select an active workstation.");
        return;
      }

      setSubmitting(true);
      createKioskDevice({
        deviceCode: trimmed,
        workstationId,
      })
        .then((res) => {
          setTokenPayload(res);
        })
        .catch((err: unknown) => {
          if (isOfficeForbiddenError(err)) {
            setForbidden(true);
            return;
          }
          if (err instanceof OfficeApiError) {
            setError(err.message);
            setFieldErrors(err.fieldErrors);
            return;
          }
          setError(err instanceof Error ? err.message : "Failed to register device.");
        })
        .finally(() => {
          setSubmitting(false);
        });
    },
    [deviceCode, workstationId, workstationOptions.length]
  );

  const handleTokenConfirm = useCallback(() => {
    setTokenPayload(null);
    router.push("/office/kiosks");
  }, [router]);

  useEffect(() => {
    if (!tokenPayload) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [tokenPayload]);

  if (wsLoading) {
    return (
      <div className="flex min-h-[200px] items-center justify-center">
        <p className="text-slate-500">Loading workstations…</p>
      </div>
    );
  }

  if (forbidden) {
    return <OfficeEquipmentForbiddenNotice />;
  }

  if (wsError && isOfficeForbiddenError(wsError)) {
    return <OfficeEquipmentForbiddenNotice />;
  }

  if (wsError) {
    return (
      <div className="animate-fade-in mx-auto max-w-lg rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
        <p className="font-medium">Could not load workstations</p>
        <p className="mt-1 text-sm">{wsError.message}</p>
        <Link
          href="/office/kiosks"
          className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-red-900 underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to kiosks
        </Link>
      </div>
    );
  }

  return (
    <div className="animate-fade-in mx-auto max-w-lg">
      {tokenPayload && (
        <KioskRegisterTokenModal
          deviceCode={tokenPayload.deviceCode}
          rawDeviceToken={tokenPayload.rawDeviceToken}
          onConfirm={handleTokenConfirm}
        />
      )}

      <div className="mb-3">
        <Link
          href="/office/kiosks"
          className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to list
        </Link>
      </div>
      <h1 className="text-xl font-semibold text-slate-900">Register kiosk</h1>
      <p className="mt-1 text-sm text-slate-500">
        Link an iPad or kiosk terminal to a workstation. A device token is issued
        once after you save.
      </p>

      {workstationOptions.length === 0 ? (
        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-medium">No active workstations</p>
          <p className="mt-1 text-amber-900/90">
            Add or activate a workstation first, then return here to register a kiosk.
          </p>
          <Link
            href="/office/workstations/new"
            className="mt-3 inline-block font-medium text-[#0070ba] hover:underline"
          >
            New workstation
          </Link>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="mt-6 space-y-4 rounded-xl border border-slate-300 bg-white p-5 shadow-sm"
        >
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </div>
          )}
          <div>
            <label
              htmlFor="kiosk-device-code"
              className="block text-sm font-medium text-slate-700"
            >
              Device code <span className="text-red-500">*</span>
            </label>
            <input
              id="kiosk-device-code"
              value={deviceCode}
              onChange={(e) => setDeviceCode(e.target.value)}
              maxLength={DEVICE_CODE_MAX}
              disabled={!!tokenPayload}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba] disabled:bg-slate-50"
              placeholder="e.g. FLOOR_IPAD_1"
              autoComplete="off"
              aria-invalid={Boolean(fieldErrors?.deviceCode)}
              aria-describedby={
                fieldErrors?.deviceCode ? "kiosk-device-code-err" : undefined
              }
            />
            <p className="mt-1 text-xs text-slate-500">
              Required; cannot be blank or whitespace-only. Max {DEVICE_CODE_MAX}{" "}
              characters.
            </p>
            {fieldErrors?.deviceCode && (
              <p id="kiosk-device-code-err" className="mt-1 text-sm text-red-700">
                {fieldErrors.deviceCode}
              </p>
            )}
          </div>
          <div>
            <label
              htmlFor="kiosk-workstation"
              className="block text-sm font-medium text-slate-700"
            >
              Workstation <span className="text-red-500">*</span>
            </label>
            <select
              id="kiosk-workstation"
              value={workstationId}
              onChange={(e) => setWorkstationId(Number(e.target.value))}
              disabled={!!tokenPayload}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba] disabled:bg-slate-50"
              aria-invalid={Boolean(fieldErrors?.workstationId)}
              aria-describedby={
                fieldErrors?.workstationId ? "kiosk-workstation-err" : undefined
              }
            >
              {workstationSelectOptions}
            </select>
            {fieldErrors?.workstationId && (
              <p id="kiosk-workstation-err" className="mt-1 text-sm text-red-700">
                {fieldErrors.workstationId}
              </p>
            )}
          </div>
          <div className="flex gap-2 pt-2">
            <button
              type="submit"
              disabled={submitting || !!tokenPayload}
              className="rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
            >
              {submitting ? "Registering…" : "Register device"}
            </button>
            <Link
              href="/office/kiosks"
              className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
