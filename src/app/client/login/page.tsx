"use client";

import { Suspense, useEffect, useState, FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { postAuthLogin } from "@/lib/api/auth";
import { PublicAuthApiError } from "@/lib/api/publicAuth";
import { parseSafeClientReturnUrl } from "@/lib/client/clientPortalUrl";
import { LOGIN_DEACTIVATED_QUERY } from "@/lib/auth/deactivatedAccount";
import { getClientAccessToken, persistClientAuthTokens } from "@/lib/auth/clientTokens";
import { LoginExitOverlay } from "@/components/auth/LoginExitOverlay";
import { LoginSplash } from "@/components/auth/LoginSplash";
import { BlindFlowBrand } from "@/components/brand/BlindFlowBrand";
import { ClientSupportEmailLink } from "../_components/ClientSupportContact";
import {
  blindflowInputClassName,
  blindflowPageShellClassName,
  blindflowPrimaryButtonClassName,
} from "@/lib/theme/blindflowTheme";

/** localStorage: the splash is shown once per device, not once per browser session. */
const CLIENT_SPLASH_KEY = "blindflow-client-login-intro-dismissed";
const EXIT_TRANSITION_MS = 650;
/** Deactivated / client-disabled copy is followed by the support email link. */
const DEACTIVATED_BANNER = "Your account has been deactivated. To reactivate it, contact";
const ACTIVATED_BANNER = "Your account has been activated. Sign in with your new password.";
const RESET_BANNER = "Your password has been reset. Sign in with your new password.";
const NOT_ACTIVATED_NOTICE =
  "This account has not been activated yet. Set your password to activate it.";
const CLIENT_DISABLED_NOTICE = "Your company's account is disabled. Please contact";

/** BE login error codes that get a guidance box instead of the red error (#325). */
const ACCOUNT_NOT_ACTIVATED_CODE = "AUTH424";
const CLIENT_DISABLED_CODE = "AUTH425";

type LoginNotice = "notActivated" | "clientDisabled";

function activateHref(email: string): string {
  const trimmed = email.trim();
  return trimmed ? `/client/activate?email=${encodeURIComponent(trimmed)}` : "/client/activate";
}

type LoginPhase = "splash" | "login" | "exiting";

function ClientLoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const deactivatedRedirect =
    searchParams.get("reason") === LOGIN_DEACTIVATED_QUERY;
  // Set by ForgotPasswordFlow after activation / password reset — show a banner and prefill the email.
  const successBanner =
    searchParams.get("activated") === "1"
      ? ACTIVATED_BANNER
      : searchParams.get("reset") === "1"
        ? RESET_BANNER
        : null;
  const returnUrl = parseSafeClientReturnUrl(searchParams.get("returnUrl"));
  const [phase, setPhase] = useState<LoginPhase | null>(null);
  const [email, setEmail] = useState(() => searchParams.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<LoginNotice | null>(null);

  useEffect(() => {
    if (getClientAccessToken()) {
      router.replace(returnUrl ?? "/client/factory-status");
      return;
    }
    if (deactivatedRedirect || successBanner || localStorage.getItem(CLIENT_SPLASH_KEY)) {
      setPhase("login");
    } else {
      setPhase("splash");
    }
  }, [router, deactivatedRedirect, successBanner, returnUrl]);

  const handleSplashContinue = () => {
    localStorage.setItem(CLIENT_SPLASH_KEY, "1");
    setPhase("login");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const result = await postAuthLogin({
        email: email.trim(),
        password,
      });
      persistClientAuthTokens(result);
      setPhase("exiting");
      window.setTimeout(() => {
        router.replace(returnUrl ?? "/client/factory-status");
      }, EXIT_TRANSITION_MS);
    } catch (e) {
      if (e instanceof PublicAuthApiError && e.code === ACCOUNT_NOT_ACTIVATED_CODE) {
        setNotice("notActivated");
      } else if (e instanceof PublicAuthApiError && e.code === CLIENT_DISABLED_CODE) {
        setNotice("clientDisabled");
      } else {
        setError(e instanceof Error ? e.message : "Sign-in failed.");
      }
      setLoading(false);
    }
  };

  if (phase === null) {
    return (
      <main
        className={`min-h-dvh ${blindflowPageShellClassName}`}
        aria-busy="true"
      />
    );
  }

  if (phase === "splash") {
    return <LoginSplash portal="client" onContinue={handleSplashContinue} />;
  }

  return (
    <main className={`relative ${blindflowPageShellClassName}`}>
      {phase === "exiting" ? <LoginExitOverlay portal="client" /> : null}

      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
        <div className="animate-fade-in-up flex w-full flex-col gap-6">
          <BlindFlowBrand subtitle="Client portal" />

          {deactivatedRedirect ? (
            <div
              className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
              role="status"
            >
              {DEACTIVATED_BANNER} <ClientSupportEmailLink />.
            </div>
          ) : null}

          {successBanner ? (
            <div
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
              role="status"
            >
              {successBanner}
            </div>
          ) : null}

          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-4"
            autoComplete="on"
          >
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="client-login-email"
                className="text-sm font-semibold text-slate-700"
              >
                Email
              </label>
              <input
                id="client-login-email"
                type="text"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                required
                autoComplete="email"
                disabled={loading || phase === "exiting"}
                className={`${blindflowInputClassName} min-h-11`}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="client-login-password"
                className="text-sm font-semibold text-slate-700"
              >
                Password
              </label>
              <input
                id="client-login-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                autoComplete="current-password"
                disabled={loading || phase === "exiting"}
                className={`${blindflowInputClassName} min-h-11`}
              />
              <Link
                href={
                  email.trim()
                    ? `/client/login/forgot-password?email=${encodeURIComponent(email.trim())}`
                    : "/client/login/forgot-password"
                }
                className="self-end text-sm font-medium text-[#0070ba] underline-offset-2 hover:underline"
              >
                Forgot password?
              </Link>
            </div>

            {error ? (
              <p
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                role="alert"
              >
                {error}
              </p>
            ) : null}

            {notice === "notActivated" ? (
              <div
                className="flex flex-col items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                role="alert"
              >
                <p>{NOT_ACTIVATED_NOTICE}</p>
                <Link
                  href={activateHref(email)}
                  className="font-medium text-[#0070ba] underline-offset-2 hover:underline"
                >
                  Activate account
                </Link>
              </div>
            ) : null}

            {notice === "clientDisabled" ? (
              <p
                className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                role="alert"
              >
                {CLIENT_DISABLED_NOTICE} <ClientSupportEmailLink />.
              </p>
            ) : null}


            <button
              type="submit"
              disabled={loading || phase === "exiting"}
              className={`${blindflowPrimaryButtonClassName} mt-1 min-h-12 w-full gap-2 px-6 text-base`}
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

            <p className="text-center text-sm text-slate-600">
              First time here?{" "}
              <Link
                href={activateHref(email)}
                className="font-medium text-[#0070ba] underline-offset-2 hover:underline"
              >
                Activate your account
              </Link>
            </p>
          </form>

        </div>
      </div>
    </main>
  );
}

export default function ClientLoginPage() {
  return (
    <Suspense
      fallback={
        <main
          className="min-h-dvh bg-gradient-to-b from-slate-50 to-slate-100"
          aria-busy="true"
        />
      }
    >
      <ClientLoginPageContent />
    </Suspense>
  );
}
