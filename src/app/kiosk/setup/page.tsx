"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { kioskPrimaryButtonClassName } from "@/app/kiosk/_constants/kioskTheme";
import {
  getKioskDeviceCode,
  getKioskWorkstationId,
  setKioskCredentials,
} from "@/lib/kiosk/kioskCredentials";

export default function KioskSetupPage() {
  const router = useRouter();
  const [deviceCode, setDeviceCode] = useState("");
  const [rawToken, setRawToken] = useState("");
  const [workstationId, setWorkstationId] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    deviceCode?: string;
    rawToken?: string;
    workstationId?: string;
  }>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const existing = getKioskDeviceCode();
    if (existing) setDeviceCode(existing);
    const existingWorkstationId = getKioskWorkstationId();
    if (existingWorkstationId != null) {
      setWorkstationId(String(existingWorkstationId));
    }
  }, []);

  function validate(): boolean {
    const next: {
      deviceCode?: string;
      rawToken?: string;
      workstationId?: string;
    } = {};
    if (!deviceCode.trim()) {
      next.deviceCode = "Device code is required.";
    }
    if (!rawToken.trim()) {
      next.rawToken = "Access token is required.";
    }
    const workstation = Number(workstationId.trim());
    if (
      workstationId.trim() === "" ||
      !Number.isInteger(workstation) ||
      workstation <= 0
    ) {
      next.workstationId = "Workstation ID must be a positive integer.";
    }
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      setKioskCredentials(deviceCode, rawToken, Number(workstationId.trim()));
      router.push("/kiosk");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
          Kiosk setup
        </h1>
        <p className="mt-3 text-slate-600">
          Enter the device code and access token from your office admin. Empty
          fields are not allowed.
        </p>
      </header>

      <form
        className="flex flex-col gap-8"
        noValidate
        onSubmit={handleSubmit}
      >
        <div className="flex flex-col gap-2">
          <label
            className="text-base font-medium text-slate-800 md:text-lg"
            htmlFor="kiosk-setup-device-code"
          >
            Device code
          </label>
          <input
            id="kiosk-setup-device-code"
            name="deviceCode"
            type="text"
            autoComplete="off"
            spellCheck={false}
            value={deviceCode}
            aria-invalid={fieldErrors.deviceCode ? true : undefined}
            aria-describedby={
              fieldErrors.deviceCode ? "kiosk-setup-device-code-err" : undefined
            }
            className="min-h-14 rounded-lg border border-slate-300 bg-white px-4 py-3 text-lg text-slate-900 shadow-sm outline-none ring-slate-400 focus:border-slate-400 focus:ring-2 md:min-h-16 md:text-xl"
            onChange={(ev) => {
              setDeviceCode(ev.target.value);
              if (fieldErrors.deviceCode) {
                setFieldErrors((p) => ({ ...p, deviceCode: undefined }));
              }
            }}
          />
          {fieldErrors.deviceCode ? (
            <p
              id="kiosk-setup-device-code-err"
              className="text-base text-red-700 md:text-lg"
              role="alert"
            >
              {fieldErrors.deviceCode}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <label
            className="text-base font-medium text-slate-800 md:text-lg"
            htmlFor="kiosk-setup-workstation-id"
          >
            Workstation ID
          </label>
          <input
            id="kiosk-setup-workstation-id"
            name="workstationId"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={workstationId}
            aria-invalid={fieldErrors.workstationId ? true : undefined}
            aria-describedby={
              fieldErrors.workstationId
                ? "kiosk-setup-workstation-id-err"
                : undefined
            }
            className="min-h-14 rounded-lg border border-slate-300 bg-white px-4 py-3 text-lg text-slate-900 shadow-sm outline-none ring-slate-400 focus:border-slate-400 focus:ring-2 md:min-h-16 md:text-xl"
            onChange={(ev) => {
              setWorkstationId(ev.target.value);
              if (fieldErrors.workstationId) {
                setFieldErrors((p) => ({ ...p, workstationId: undefined }));
              }
            }}
          />
          {fieldErrors.workstationId ? (
            <p
              id="kiosk-setup-workstation-id-err"
              className="text-base text-red-700 md:text-lg"
              role="alert"
            >
              {fieldErrors.workstationId}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <label
            className="text-base font-medium text-slate-800 md:text-lg"
            htmlFor="kiosk-setup-raw-token"
          >
            Access token
          </label>
          <input
            id="kiosk-setup-raw-token"
            name="rawToken"
            type="password"
            autoComplete="off"
            value={rawToken}
            aria-invalid={fieldErrors.rawToken ? true : undefined}
            aria-describedby={
              fieldErrors.rawToken ? "kiosk-setup-raw-token-err" : undefined
            }
            className="min-h-14 rounded-lg border border-slate-300 bg-white px-4 py-3 text-lg text-slate-900 shadow-sm outline-none ring-slate-400 focus:border-slate-400 focus:ring-2 md:min-h-16 md:text-xl"
            onChange={(ev) => {
              setRawToken(ev.target.value);
              if (fieldErrors.rawToken) {
                setFieldErrors((p) => ({ ...p, rawToken: undefined }));
              }
            }}
          />
          {fieldErrors.rawToken ? (
            <p
              id="kiosk-setup-raw-token-err"
              className="text-base text-red-700 md:text-lg"
              role="alert"
            >
              {fieldErrors.rawToken}
            </p>
          ) : null}
          <p className="text-base text-slate-500 md:text-lg">
            Stored without the word &quot;Bearer&quot;; the app adds it when
            calling the server.
          </p>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <Link
            href="/kiosk"
            className="order-2 inline-flex min-h-14 items-center justify-center rounded-lg border border-slate-300 bg-white px-6 text-center text-lg font-medium text-slate-800 hover:bg-slate-50 sm:order-1 sm:min-h-16 md:text-xl"
          >
            Back to tasks
          </Link>
          <button
            type="submit"
            disabled={saving}
            className={`${kioskPrimaryButtonClassName} order-1 min-h-14 px-8 text-lg disabled:opacity-60 sm:order-2 sm:min-h-16 md:text-xl`}
          >
            {saving ? "Saving…" : "Save and continue"}
          </button>
        </div>
      </form>
    </div>
  );
}
