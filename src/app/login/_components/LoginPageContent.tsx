"use client";

import { useState, FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { login } from "@/lib/api/auth";
import { LOGIN_DEACTIVATED_QUERY } from "@/lib/auth/deactivatedAccount";
import { persistAuthTokens } from "@/lib/auth/tokens";
import { LoginExitOverlay } from "@/components/auth/LoginExitOverlay";
import { BlindFlowBrand } from "@/components/brand/BlindFlowBrand";
import {
  blindflowCardClassName,
  blindflowCardHeaderClassName,
  blindflowInputClassName,
  blindflowPageShellClassName,
  blindflowPrimaryButtonClassName,
} from "@/lib/theme/blindflowTheme";

const EXIT_TRANSITION_MS = 650;
const DEACTIVATED_BANNER =
  "Your account has been deactivated. Contact an administrator to reactivate it.";
const RESET_BANNER = "Your password has been reset. Sign in with your new password.";

export function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const deactivatedNotice =
    searchParams.get("reason") === LOGIN_DEACTIVATED_QUERY ? DEACTIVATED_BANNER : null;
  // Set by ForgotPasswordFlow after a password reset — show a banner and prefill the email.
  const resetNotice = searchParams.get("reset") === "1" ? RESET_BANNER : null;
  const [email, setEmail] = useState(() => searchParams.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exiting, setExiting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await login({ email: email.trim(), password });
      persistAuthTokens(result);
      setExiting(true);
      window.setTimeout(() => {
        // 장부(#358) 운영 기간 Office 첫 화면 = Factory Status(Jobs 메뉴 숨김, 2026-10-29)
        router.push("/office/factory-status");
      }, EXIT_TRANSITION_MS);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-in failed.");
      setLoading(false);
    }
  };

  return (
    <main className={`relative ${blindflowPageShellClassName}`}>
      {exiting ? <LoginExitOverlay /> : null}

      <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-center px-5 py-8 sm:px-6 md:max-w-2xl md:py-10">
        <div className="animate-fade-in-up flex flex-col gap-6 md:gap-8">
          <div className={blindflowCardClassName}>
            <div className={blindflowCardHeaderClassName}>
              <BlindFlowBrand subtitle="Office portal" />
              <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
                Sign in
              </h1>
              <p className="mt-1 text-base text-slate-600">
                Enter your credentials to access the office workspace.
              </p>
            </div>
          </div>

          {deactivatedNotice ? (
            <div
              className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 md:text-base"
              role="status"
            >
              {deactivatedNotice}
            </div>
          ) : null}

          {resetNotice ? (
            <div
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 md:text-base"
              role="status"
            >
              {resetNotice}
            </div>
          ) : null}

          <div className="flex flex-col gap-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:gap-6 md:p-8">
            <form
              onSubmit={handleSubmit}
              className="flex flex-col gap-4 md:gap-5"
            >
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="email"
                  className="text-sm font-semibold text-slate-700"
                >
                  Email
                </label>
                <input
                  id="email"
                  type="text"
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  required
                  autoComplete="email"
                  disabled={loading || exiting}
                  className={blindflowInputClassName}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="password"
                  className="text-sm font-semibold text-slate-700"
                >
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  autoComplete="current-password"
                  disabled={loading || exiting}
                  className={blindflowInputClassName}
                />
              </div>

              {error ? (
                <p
                  className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 md:text-base"
                  role="alert"
                >
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={loading || exiting}
                className={`${blindflowPrimaryButtonClassName} min-h-12 w-full gap-2 px-6 text-base md:min-h-14 md:text-lg`}
              >
                {loading ? (
                  <>
                    <Loader2 className="size-5 animate-spin" aria-hidden />
                    Signing in…
                  </>
                ) : (
                  "Sign in"
                )}
              </button>
            </form>

            <p className="text-center text-sm text-slate-600">
              <Link
                href={
                  email.trim()
                    ? `/login/forgot-password?email=${encodeURIComponent(email.trim())}`
                    : "/login/forgot-password"
                }
                className="font-medium text-[#0070ba] underline-offset-2 hover:underline"
              >
                Forgot password?
              </Link>
            </p>
          </div>

          <p className="text-center text-xs text-slate-500 md:text-sm">
            Digital manufacturing management for World Blinds
          </p>
        </div>
      </div>
    </main>
  );
}
