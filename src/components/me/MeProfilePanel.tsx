"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  buildMePatchBody,
  meRoleDisplayLabel,
} from "@/lib/me/meProfileDisplay";
import type { ChangePasswordRequest } from "@/lib/api/auth";
import { formatMeError, meFieldErrors } from "@/lib/me/meErrors";
import type { MeResponse, MeUpdateRequest } from "@/types/me";
import { MeChangePasswordModal } from "./MeChangePasswordModal";

type Props = {
  variant: "office" | "client";
  loadMe: () => Promise<MeResponse>;
  saveMe: (body: MeUpdateRequest) => Promise<MeResponse>;
  changePassword: (body: ChangePasswordRequest) => Promise<void>;
};

const inputClass =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba] disabled:bg-slate-50 disabled:text-slate-500";

const readOnlyClass =
  "w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700";

export function MeProfilePanel({ variant, loadMe, saveMe, changePassword }: Props) {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string> | null>(
    null
  );
  const [saved, setSaved] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [passwordChanged, setPasswordChanged] = useState(false);

  const applyMe = useCallback((data: MeResponse) => {
    setMe(data);
    setFullName(data.fullName ?? "");
    setPhone(data.phone ?? "");
    setAddress(data.address ?? "");
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await loadMe();
      applyMe(data);
    } catch (err) {
      setError(formatMeError(err, "Failed to load account."));
      setMe(null);
    } finally {
      setLoading(false);
    }
  }, [applyMe, loadMe]);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!me) return;

    const trimmedName = fullName.trim();
    if (!trimmedName) {
      setFieldErrors({ fullName: "Full name is required." });
      setError(null);
      return;
    }

    const patchFields = buildMePatchBody(me, {
      fullName,
      phone,
      address,
    });

    if (Object.keys(patchFields).length === 0) {
      setSaved(true);
      setError(null);
      setFieldErrors(null);
      return;
    }

    setSubmitting(true);
    setError(null);
    setFieldErrors(null);
    setSaved(false);
    try {
      const updated = await saveMe(patchFields);
      applyMe(updated);
      setSaved(true);
    } catch (err) {
      setFieldErrors(meFieldErrors(err));
      setError(formatMeError(err, "Failed to save changes."));
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    if (!me) return;
    applyMe(me);
    setError(null);
    setFieldErrors(null);
    setSaved(false);
  }

  const isClient = variant === "client";
  const titleClass = isClient
    ? "text-xl font-semibold tracking-tight text-slate-900"
    : "text-2xl font-semibold tracking-tight text-slate-900";
  const descClass = isClient ? "mt-1 text-sm text-slate-500" : "mt-1 text-sm text-slate-500";

  if (loading && !me) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        Loading account…
      </div>
    );
  }

  if (error && !me) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        {error}
        <button
          type="button"
          onClick={() => void reload()}
          className="mt-3 block rounded-lg border border-red-300 bg-white px-3 py-1.5 text-sm font-medium text-red-800 hover:bg-red-50"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!me) return null;

  const showRole = variant === "office";

  return (
    <div className={isClient ? "mx-auto w-full max-w-lg flex-1 px-4 py-4" : "mx-auto max-w-xl"}>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className={titleClass}>Account</h1>
          <p className={descClass}>View and update your profile.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setPasswordChanged(false);
            setPasswordModalOpen(true);
          }}
          className="shrink-0 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Change password
        </button>
      </div>

      {error ? (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      {saved ? (
        <p
          className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800"
          role="status"
        >
          Changes saved.
        </p>
      ) : null}

      {passwordChanged ? (
        <p
          className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800"
          role="status"
        >
          Password updated.
        </p>
      ) : null}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:p-6"
      >
        <div>
          <label htmlFor="me-email" className="mb-1 block text-sm font-medium text-slate-700">
            Email
          </label>
          <div id="me-email" className={readOnlyClass}>
            {me.email}
          </div>
        </div>

        <div>
          <label htmlFor="me-clientName" className="mb-1 block text-sm font-medium text-slate-700">
            Company
          </label>
          <div id="me-clientName" className={readOnlyClass}>
            {me.clientName?.trim() || "—"}
          </div>
        </div>

        {showRole ? (
          <div>
            <span className="mb-1 block text-sm font-medium text-slate-700">Role</span>
            <div className={readOnlyClass}>{meRoleDisplayLabel(me)}</div>
          </div>
        ) : null}

        <div>
          <label htmlFor="me-fullName" className="mb-1 block text-sm font-medium text-slate-700">
            Full name
          </label>
          <input
            id="me-fullName"
            type="text"
            required
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              setSaved(false);
            }}
            disabled={submitting}
            className={inputClass}
            autoComplete="name"
          />
          {fieldErrors?.fullName ? (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.fullName}</p>
          ) : null}
        </div>

        <div>
          <label htmlFor="me-phone" className="mb-1 block text-sm font-medium text-slate-700">
            Phone
          </label>
          <input
            id="me-phone"
            type="tel"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              setSaved(false);
            }}
            disabled={submitting}
            className={inputClass}
            autoComplete="tel"
          />
          <p className="mt-1 text-xs text-slate-500">
            Clear the field and save to remove your phone number.
          </p>
          {fieldErrors?.phone ? (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.phone}</p>
          ) : null}
        </div>

        <div>
          <label htmlFor="me-address" className="mb-1 block text-sm font-medium text-slate-700">
            Address
          </label>
          <textarea
            id="me-address"
            rows={3}
            value={address}
            onChange={(e) => {
              setAddress(e.target.value);
              setSaved(false);
            }}
            disabled={submitting}
            className={`${inputClass} resize-y`}
            autoComplete="street-address"
          />
          <p className="mt-1 text-xs text-slate-500">
            Clear the field and save to remove your address.
          </p>
          {fieldErrors?.address ? (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.address}</p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Saving…
              </>
            ) : (
              "Save changes"
            )}
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={submitting}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            Reset
          </button>
        </div>
      </form>

      <MeChangePasswordModal
        open={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        onSuccess={() => setPasswordChanged(true)}
        changePassword={changePassword}
      />
    </div>
  );
}
