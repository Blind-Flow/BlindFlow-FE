"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { kioskPrimaryButtonClassName } from "@/app/kiosk/_constants/kioskTheme";
import { getKioskWorkstations } from "@/lib/api/kioskWorkstations";
import { KioskApiError } from "@/lib/api/kioskFetcher";
import {
  getKioskDeviceCode,
  getKioskRawToken,
  getKioskWorkstationId,
  setKioskAuthCredentials,
  setKioskCredentials,
} from "@/lib/kiosk/kioskCredentials";
import type { KioskWorkstationOption } from "@/types/kioskWorkstation";

const fieldClassName = "flex flex-col gap-2";
const labelClassName = "text-base font-medium text-slate-800 md:text-lg";
const inputClassName =
  "min-h-14 rounded-lg border border-slate-300 bg-white px-4 py-3 text-lg text-slate-900 shadow-sm outline-none ring-slate-400 focus:border-slate-400 focus:ring-2 md:min-h-16 md:text-xl";
const errorClassName = "text-base text-red-700 md:text-lg";

function formatWorkstationOption(ws: KioskWorkstationOption): string {
  const name = ws.name.trim();
  return name || `Workstation #${ws.workstationId}`;
}

function pickWorkstationId(
  list: KioskWorkstationOption[],
  prev: string,
  preferred: number | null
): string {
  if (prev && list.some((w) => String(w.workstationId) === prev)) return prev;
  if (preferred != null && list.some((w) => w.workstationId === preferred)) {
    return String(preferred);
  }
  return "";
}

export default function KioskSetupPage() {
  const router = useRouter();
  const [deviceCode, setDeviceCode] = useState("");
  const [rawToken, setRawToken] = useState("");
  const [workstationId, setWorkstationId] = useState("");
  const [workstations, setWorkstations] = useState<KioskWorkstationOption[]>(
    []
  );
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [listLoaded, setListLoaded] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    deviceCode?: string;
    rawToken?: string;
    workstationId?: string;
  }>({});
  const [saving, setSaving] = useState(false);
  /** localStorage only after mount — avoid SSR/client placeholder mismatch */
  const [hasSavedToken, setHasSavedToken] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  function resolveToken(): string {
    const fromForm = rawToken.trim();
    if (fromForm) return fromForm;
    if (hasSavedToken) return getKioskRawToken() ?? "";
    return "";
  }

  useEffect(() => {
    const existing = getKioskDeviceCode();
    if (existing) setDeviceCode(existing);
    const existingWorkstationId = getKioskWorkstationId();
    if (existingWorkstationId != null) {
      setWorkstationId(String(existingWorkstationId));
    }
    setHasSavedToken(getKioskRawToken() != null);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;

    const code = deviceCode.trim();
    const token = resolveToken();
    if (!code || !token) {
      setWorkstations([]);
      setListLoaded(false);
      setListLoading(false);
      setListError(null);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      setListLoading(true);
      setListError(null);
      setKioskAuthCredentials(code, token);
      setHasSavedToken(true);
      void getKioskWorkstations()
        .then((list) => {
          if (cancelled) return;
          setWorkstations(list);
          setListLoaded(true);
          const preferred = getKioskWorkstationId();
          setWorkstationId((prev) => pickWorkstationId(list, prev, preferred));
        })
        .catch((e) => {
          if (cancelled) return;
          setWorkstations([]);
          setListLoaded(false);
          setWorkstationId("");
          setListError(
            e instanceof KioskApiError
              ? e.message
              : e instanceof Error
                ? e.message
                : "Failed to load workstations."
          );
        })
        .finally(() => {
          if (!cancelled) setListLoading(false);
        });
    }, 400);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // resolveToken reads rawToken + hasSavedToken; intentional deps
    // eslint-disable-next-line react-hooks/exhaustive-deps -- debounce on credential fields
  }, [hydrated, deviceCode, rawToken, hasSavedToken]);

  function validate(): boolean {
    const next: {
      deviceCode?: string;
      rawToken?: string;
      workstationId?: string;
    } = {};
    if (!deviceCode.trim()) {
      next.deviceCode = "Device code is required.";
    }
    const token = resolveToken();
    if (!token) {
      next.rawToken = "Access token is required.";
    }
    const workstation = Number(workstationId);
    if (
      workstationId === "" ||
      !Number.isInteger(workstation) ||
      workstation <= 0
    ) {
      next.workstationId = "Select a workstation.";
    } else if (
      listLoaded &&
      !workstations.some((w) => w.workstationId === workstation)
    ) {
      next.workstationId = "Select a workstation from the list.";
    }
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      setKioskCredentials(deviceCode, resolveToken(), Number(workstationId));
      router.push("/kiosk");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  const workstationPlaceholder = !deviceCode.trim() || !resolveToken()
    ? "Enter device code and access token"
    : listLoading
      ? "Loading…"
      : !listLoaded
        ? "Enter device code and access token"
        : workstations.length === 0
          ? "No active workstations"
          : "Select a workstation";

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
          Kiosk setup
        </h1>
      </header>

      <form
        className="flex flex-col gap-8"
        noValidate
        onSubmit={handleSubmit}
      >
        <div className={fieldClassName}>
          <label
            className={labelClassName}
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
            className={inputClassName}
            onChange={(ev) => {
              setDeviceCode(ev.target.value);
              setWorkstationId("");
              setListLoaded(false);
              if (fieldErrors.deviceCode) {
                setFieldErrors((p) => ({ ...p, deviceCode: undefined }));
              }
            }}
          />
          {fieldErrors.deviceCode ? (
            <p
              id="kiosk-setup-device-code-err"
              className={errorClassName}
              role="alert"
            >
              {fieldErrors.deviceCode}
            </p>
          ) : null}
        </div>

        <div className={fieldClassName}>
          <label className={labelClassName} htmlFor="kiosk-setup-raw-token">
            Access token
          </label>
          <input
            id="kiosk-setup-raw-token"
            name="rawToken"
            type="password"
            autoComplete="off"
            value={rawToken}
            placeholder={
              hasSavedToken
                ? "Leave blank to keep the saved token"
                : undefined
            }
            aria-invalid={fieldErrors.rawToken ? true : undefined}
            aria-describedby={
              fieldErrors.rawToken ? "kiosk-setup-raw-token-err" : undefined
            }
            className={inputClassName}
            onChange={(ev) => {
              setRawToken(ev.target.value);
              setWorkstationId("");
              setListLoaded(false);
              if (fieldErrors.rawToken) {
                setFieldErrors((p) => ({ ...p, rawToken: undefined }));
              }
            }}
          />
          {fieldErrors.rawToken ? (
            <p
              id="kiosk-setup-raw-token-err"
              className={errorClassName}
              role="alert"
            >
              {fieldErrors.rawToken}
            </p>
          ) : null}
        </div>

        <div className={fieldClassName}>
          <label
            className={labelClassName}
            htmlFor="kiosk-setup-workstation"
          >
            Workstation
          </label>
          <select
            id="kiosk-setup-workstation"
            name="workstationId"
            value={workstationId}
            disabled={!listLoaded || listLoading || workstations.length === 0}
            aria-invalid={fieldErrors.workstationId ? true : undefined}
            aria-describedby={
              fieldErrors.workstationId
                ? "kiosk-setup-workstation-err"
                : listError
                  ? "kiosk-setup-workstation-list-err"
                  : undefined
            }
            className={`${inputClassName} disabled:bg-slate-100 disabled:text-slate-500`}
            onChange={(ev) => {
              setWorkstationId(ev.target.value);
              if (fieldErrors.workstationId) {
                setFieldErrors((p) => ({ ...p, workstationId: undefined }));
              }
            }}
          >
            <option value="">{workstationPlaceholder}</option>
            {workstations.map((ws) => (
              <option key={ws.workstationId} value={ws.workstationId}>
                {formatWorkstationOption(ws)}
              </option>
            ))}
          </select>
          {listError ? (
            <p
              id="kiosk-setup-workstation-list-err"
              className={errorClassName}
              role="alert"
            >
              {listError}
            </p>
          ) : null}
          {fieldErrors.workstationId ? (
            <p
              id="kiosk-setup-workstation-err"
              className={errorClassName}
              role="alert"
            >
              {fieldErrors.workstationId}
            </p>
          ) : null}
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
