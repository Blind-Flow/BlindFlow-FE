"use client";

import { Suspense, useEffect, useState, FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { postAuthLogin } from "@/lib/api/auth";
import { parseSafeClientReturnUrl } from "@/lib/client/clientPortalUrl";
import { LOGIN_DEACTIVATED_QUERY } from "@/lib/auth/deactivatedAccount";
import { getClientAccessToken, persistClientAuthTokens } from "@/lib/auth/clientTokens";
import { LoginExitOverlay } from "@/components/auth/LoginExitOverlay";
import { LoginSplash } from "@/components/auth/LoginSplash";
import { BlindFlowBrand } from "@/components/brand/BlindFlowBrand";
import {
  blindflowCardClassName,
  blindflowCardHeaderClassName,
  blindflowInputClassName,
  blindflowPageShellClassName,
  blindflowPrimaryButtonClassName,
} from "@/lib/theme/blindflowTheme";

const CLIENT_SPLASH_KEY = "blindflow-client-login-intro-dismissed";
const EXIT_TRANSITION_MS = 650;
const DEACTIVATED_BANNER =
  "Your account has been deactivated. Contact an administrator to reactivate it.";

type LoginPhase = "splash" | "login" | "exiting";

function ClientLoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const deactivatedRedirect =
    searchParams.get("reason") === LOGIN_DEACTIVATED_QUERY;
  const returnUrl = parseSafeClientReturnUrl(searchParams.get("returnUrl"));
  const [phase, setPhase] = useState<LoginPhase | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (getClientAccessToken()) {
      router.replace(returnUrl ?? "/client/jobs");
      return;
    }
    if (deactivatedRedirect || sessionStorage.getItem(CLIENT_SPLASH_KEY)) {
      setPhase("login");
    } else {
      setPhase("splash");
    }
  }, [router, deactivatedRedirect, returnUrl]);

  const handleSplashContinue = () => {
    sessionStorage.setItem(CLIENT_SPLASH_KEY, "1");
    setPhase("login");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await postAuthLogin({
        email: email.trim(),
        password,
      });
      persistClientAuthTokens(result);
      setPhase("exiting");
      window.setTimeout(() => {
        router.replace(returnUrl ?? "/client/jobs");
      }, EXIT_TRANSITION_MS);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-in failed.");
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
    return (
      <main className={blindflowPageShellClassName}>
        <LoginSplash portal="client" onContinue={handleSplashContinue} />
      </main>
    );
  }

  return (
    <main className={`relative ${blindflowPageShellClassName}`}>
      {phase === "exiting" ? <LoginExitOverlay portal="client" /> : null}

      <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-center px-5 py-8 sm:px-6 md:max-w-2xl md:py-10">
        <div className="animate-fade-in-up flex flex-col gap-6 md:gap-8">
          <div className={blindflowCardClassName}>
            <div className={blindflowCardHeaderClassName}>
              <BlindFlowBrand subtitle="Client portal" />
              <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
                Sign in
              </h1>
              <p className="mt-1 text-base text-slate-600">
                Enter your credentials to access your client workspace.
              </p>
            </div>
          </div>

          {deactivatedRedirect ? (
            <div
              className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 md:text-base"
              role="status"
            >
              {DEACTIVATED_BANNER}
            </div>
          ) : null}

          <div className="flex flex-col gap-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:gap-6 md:p-8">
            <form
              onSubmit={handleSubmit}
              className="flex flex-col gap-4 md:gap-5"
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
                  className={blindflowInputClassName}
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
                disabled={loading || phase === "exiting"}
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
                    ? `/client/login/forgot-password?email=${encodeURIComponent(email.trim())}`
                    : "/client/login/forgot-password"
                }
                className="font-medium text-[#0070ba] underline-offset-2 hover:underline"
              >
                Forgot password?
              </Link>
            </p>
          </div>

          <p className="text-center text-xs text-slate-500 md:text-sm">
            Track your orders from registration to pickup.
          </p>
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
