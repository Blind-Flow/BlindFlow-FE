"use client";

import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import type { ChangePasswordRequest } from "@/lib/api/auth";
import { formatMeError, meFieldErrors } from "@/lib/me/meErrors";
import { PASSWORD_RULE_HINT, validateNewPassword } from "@/lib/auth/passwordRules";

type Props = {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  changePassword: (body: ChangePasswordRequest) => Promise<void>;
};

const inputClass =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba] disabled:bg-slate-50 disabled:text-slate-500";

export function MeChangePasswordModal({
  open,
  onClose,
  onSuccess,
  changePassword,
}: Props) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string> | null>(
    null
  );

  function resetForm() {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError(null);
    setFieldErrors(null);
    setSubmitting(false);
  }

  function handleClose() {
    if (submitting) return;
    resetForm();
    onClose();
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) handleClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, submitting]);

  useEffect(() => {
    if (!open) resetForm();
  }, [open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const trimmedCurrent = currentPassword.trim();
    const trimmedNew = newPassword.trim();
    const trimmedConfirm = confirmPassword.trim();

    const localErrors: Record<string, string> = {};
    if (!trimmedCurrent) {
      localErrors.currentPassword = "Current password is required.";
    }
    const newPasswordError = validateNewPassword(trimmedNew);
    if (newPasswordError) {
      localErrors.newPassword = newPasswordError;
    }
    if (!trimmedConfirm) {
      localErrors.confirmPassword = "Please confirm your new password.";
    } else if (trimmedNew && trimmedNew !== trimmedConfirm) {
      localErrors.confirmPassword = "Passwords do not match.";
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      setError(null);
      return;
    }

    setSubmitting(true);
    setError(null);
    setFieldErrors(null);

    try {
      await changePassword({
        currentPassword: trimmedCurrent,
        newPassword: trimmedNew,
      });
      resetForm();
      onSuccess?.();
      onClose();
    } catch (err) {
      setFieldErrors(meFieldErrors(err));
      setError(formatMeError(err, "Failed to change password."));
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="me-change-password-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/40"
        aria-label="Close dialog"
        onClick={handleClose}
        disabled={submitting}
      />

      <div className="relative z-10 max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <div>
            <h2
              id="me-change-password-title"
              className="text-lg font-semibold text-slate-900"
            >
              Change password
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Enter your current password and choose a new one.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-60"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 px-4 py-4">
          {error ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </div>
          ) : null}

          <div>
            <label
              htmlFor="me-currentPassword"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Current password
            </label>
            <input
              id="me-currentPassword"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              disabled={submitting}
              className={inputClass}
              autoComplete="current-password"
            />
            {fieldErrors?.currentPassword ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.currentPassword}</p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="me-newPassword"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              New password
            </label>
            <input
              id="me-newPassword"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              disabled={submitting}
              className={inputClass}
              autoComplete="new-password"
            />
            {fieldErrors?.newPassword ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.newPassword}</p>
            ) : (
              <p className="mt-1 text-xs text-slate-500">{PASSWORD_RULE_HINT}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="me-confirmPassword"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Confirm new password
            </label>
            <input
              id="me-confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={submitting}
              className={inputClass}
              autoComplete="new-password"
            />
            {fieldErrors?.confirmPassword ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.confirmPassword}</p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  Updating…
                </>
              ) : (
                "Update password"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
