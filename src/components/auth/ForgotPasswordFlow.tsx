"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { forgotPassword, resetPassword } from "@/lib/api/publicAuth";
import {
  formatPasswordResetError,
  isOtpAttemptsExceeded,
  passwordResetCodeFieldError,
  passwordResetFieldErrors,
} from "@/lib/auth/passwordResetErrors";
import { PASSWORD_RULE_HINT, validateNewPassword } from "@/lib/auth/passwordRules";

const OTP_VALID_SECONDS = 10 * 60;
/** Must match the BE request cooldown (PasswordResetService.REQUEST_COOLDOWN). Requests inside it are silently ignored. */
const RESEND_COOLDOWN_SECONDS = 2 * 60;
const FORGOT_SUCCESS_MSG =
  "If an account exists, a verification code was sent to your email.";
const RESEND_COOLDOWN_NOTE =
  "You can request a new code every 2 minutes. If you do not receive an email, check your spam folder.";

type Mode = "reset" | "activate";

const COPY: Record<
  Mode,
  {
    requestTitle: string;
    requestDescription: string;
    submitLabel: string;
    submittingLabel: string;
    submitFallbackError: string;
    /** Query flag added to loginHref on success so the login page can show a banner. */
    successQuery: string;
  }
> = {
  reset: {
    requestTitle: "Reset your password",
    requestDescription: "Enter your email and we will send you a verification code.",
    submitLabel: "Reset password",
    submittingLabel: "Updating…",
    submitFallbackError: "Could not reset password.",
    successQuery: "reset",
  },
  activate: {
    requestTitle: "Activate your account",
    requestDescription:
      "Enter the email registered by World Blinds and we will send you a verification code.",
    submitLabel: "Set password & activate",
    submittingLabel: "Activating…",
    submitFallbackError: "Could not activate your account.",
    successQuery: "activated",
  },
};

type Props = {
  loginHref: string;
  initialEmail?: string;
  mode?: Mode;
};

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 outline-none transition-[border-color,box-shadow] focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60";

const buttonClass =
  "w-full rounded-full bg-[#0070ba] py-3 text-base font-medium text-white transition-colors hover:bg-[#005ea6] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:pointer-events-none disabled:opacity-60";

export function ForgotPasswordFlow({
  loginHref,
  initialEmail = "",
  mode = "reset",
}: Props) {
  const copy = COPY[mode];
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string> | null>(
    null
  );
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(OTP_VALID_SECONDS);
  const [cooldownLeft, setCooldownLeft] = useState(0);

  const startTimer = useCallback(() => {
    setSecondsLeft(OTP_VALID_SECONDS);
    setCooldownLeft(RESEND_COOLDOWN_SECONDS);
  }, []);

  useEffect(() => {
    if (cooldownLeft <= 0) return;
    const id = window.setInterval(() => {
      setCooldownLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldownLeft]);

  useEffect(() => {
    if (step !== 2 || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [step, secondsLeft]);

  async function handleForgotSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors(null);
    setInfoMessage(null);
    setLoading(true);

    const trimmedEmail = email.trim();
    try {
      await forgotPassword({ email: trimmedEmail });
      setEmail(trimmedEmail);
      setInfoMessage(FORGOT_SUCCESS_MSG);
      setStep(2);
      setCode("");
      setNewPassword("");
      setConfirmPassword("");
      startTimer();
    } catch (err) {
      setError(formatPasswordResetError(err, "Could not send verification code."));
      setFieldErrors(passwordResetFieldErrors(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setError(null);
    setFieldErrors(null);
    setResendLoading(true);
    try {
      await forgotPassword({ email: email.trim() });
      setInfoMessage(FORGOT_SUCCESS_MSG);
      startTimer();
    } catch (err) {
      setError(formatPasswordResetError(err, "Could not resend verification code."));
    } finally {
      setResendLoading(false);
    }
  }

  async function handleResetSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors(null);
    setInfoMessage(null);

    const trimmedEmail = email.trim();
    const trimmedNew = newPassword.trim();
    const trimmedConfirm = confirmPassword.trim();
    const localErrors: Record<string, string> = {};

    if (!/^\d{6}$/.test(code)) {
      localErrors.code = "Enter the 6-digit code from your email.";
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
      return;
    }

    setLoading(true);
    try {
      await resetPassword({
        email: trimmedEmail,
        code,
        newPassword: trimmedNew,
      });
      const params = new URLSearchParams({ [copy.successQuery]: "1", email: trimmedEmail });
      router.replace(`${loginHref}?${params.toString()}`);
    } catch (err) {
      // AUTH426: the code was invalidated — go back to the email step so the user requests a new one.
      if (isOtpAttemptsExceeded(err)) {
        setStep(1);
        setCode("");
        setNewPassword("");
        setConfirmPassword("");
        setFieldErrors(null);
        setError(formatPasswordResetError(err, copy.submitFallbackError));
        return;
      }
      const codeError = passwordResetCodeFieldError(err);
      if (codeError) {
        setFieldErrors({ code: codeError });
        setError(null);
      } else {
        setFieldErrors(passwordResetFieldErrors(err));
        setError(formatPasswordResetError(err, copy.submitFallbackError));
      }
    } finally {
      setLoading(false);
    }
  }

  const title = step === 1 ? copy.requestTitle : "Enter verification code";
  const cooldownActive = cooldownLeft > 0;

  return (
    <div className="animate-fade-in flex w-full max-w-[min(100%,24rem)] flex-col">
      <div className="mb-6 text-center">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          {title}
        </h1>
        {step === 1 ? (
          <p className="mt-1 text-sm text-slate-600">{copy.requestDescription}</p>
        ) : null}
      </div>

      {step === 1 ? (
        <form onSubmit={(e) => void handleForgotSubmit(e)} className="flex flex-col gap-4">
          <div>
            <label htmlFor="forgot-email" className="sr-only">
              Email
            </label>
            <input
              id="forgot-email"
              type="text"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              required
              autoComplete="email"
              disabled={loading}
              className={inputClass}
              aria-label="Email"
              aria-invalid={Boolean(fieldErrors?.email)}
            />
            {fieldErrors?.email ? (
              <p className="mt-1 text-sm text-red-600">{fieldErrors.email}</p>
            ) : null}
          </div>

          {error ? (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          ) : null}

          {/* BE ignores requests inside the cooldown, so block sending until it ends (e.g. after AUTH426). */}
          <button type="submit" disabled={loading || cooldownActive} className={buttonClass}>
            {loading
              ? "Sending…"
              : cooldownActive
                ? `Send verification code (${formatTimer(cooldownLeft)})`
                : "Send verification code"}
          </button>
        </form>
      ) : (
        <form onSubmit={(e) => void handleResetSubmit(e)} className="flex flex-col gap-4">
          {infoMessage ? (
            <p
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900"
              role="status"
            >
              {infoMessage}
            </p>
          ) : null}

          <div>
            <label
              htmlFor="reset-email"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Email
            </label>
            <input
              id="reset-email"
              type="text"
              value={email}
              readOnly
              className={`${inputClass} bg-slate-50 text-slate-600`}
              aria-readonly="true"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label
                htmlFor="reset-code"
                className="text-sm font-medium text-slate-700"
              >
                Verification code
              </label>
              <span
                className={`text-xs tabular-nums ${
                  secondsLeft > 0 ? "text-slate-500" : "text-amber-700"
                }`}
                aria-live="polite"
              >
                {secondsLeft > 0
                  ? `Expires in ${formatTimer(secondsLeft)}`
                  : "Code may have expired"}
              </span>
            </div>
            <input
              id="reset-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) =>
                setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="6-digit code"
              required
              maxLength={6}
              disabled={loading}
              className={inputClass}
              aria-label="Verification code"
              aria-invalid={Boolean(fieldErrors?.code)}
            />
            {fieldErrors?.code ? (
              <p className="mt-1 text-sm text-red-600">{fieldErrors.code}</p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="reset-new-password"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              New password
            </label>
            <input
              id="reset-new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              disabled={loading}
              className={inputClass}
              aria-invalid={Boolean(fieldErrors?.newPassword)}
            />
            {fieldErrors?.newPassword ? (
              <p className="mt-1 text-sm text-red-600">{fieldErrors.newPassword}</p>
            ) : (
              <p className="mt-1 text-xs text-slate-500">{PASSWORD_RULE_HINT}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="reset-confirm-password"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Confirm new password
            </label>
            <input
              id="reset-confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              disabled={loading}
              className={inputClass}
              aria-invalid={Boolean(fieldErrors?.confirmPassword)}
            />
            {fieldErrors?.confirmPassword ? (
              <p className="mt-1 text-sm text-red-600">
                {fieldErrors.confirmPassword}
              </p>
            ) : null}
          </div>

          {error ? (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          ) : null}

          <button type="submit" disabled={loading} className={buttonClass}>
            {loading ? copy.submittingLabel : copy.submitLabel}
          </button>

          <div className="space-y-2 text-center text-sm">
            <button
              type="button"
              onClick={() => void handleResend()}
              disabled={loading || resendLoading || cooldownActive}
              className="text-[#0070ba] hover:underline disabled:opacity-60 disabled:no-underline"
            >
              {resendLoading
                ? "Resending…"
                : cooldownActive
                  ? `Resend code (${formatTimer(cooldownLeft)})`
                  : "Resend code"}
            </button>
            <p className="text-xs text-slate-500">{RESEND_COOLDOWN_NOTE}</p>
          </div>
        </form>
      )}

      <p className="mt-6 text-center text-sm">
        <Link
          href={loginHref}
          className="text-[#0070ba] hover:underline focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 rounded"
        >
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
