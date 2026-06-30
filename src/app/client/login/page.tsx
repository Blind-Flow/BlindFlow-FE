"use client";

import { Suspense, useEffect, useState, FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { postAuthLogin } from "@/lib/api/auth";
import { parseSafeClientReturnUrl } from "@/lib/client/clientPortalUrl";
import { LOGIN_DEACTIVATED_QUERY } from "@/lib/auth/deactivatedAccount";
import { getClientAccessToken, persistClientAuthTokens } from "@/lib/auth/clientTokens";
import { LoginExitOverlay } from "@/components/auth/LoginExitOverlay";
import { LoginSplash } from "@/components/auth/LoginSplash";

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
  const [logoError, setLogoError] = useState(false);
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
      <main className="min-h-dvh min-h-screen bg-[#FFFFFF]" aria-busy="true" />
    );
  }

  if (phase === "splash") {
    return (
      <main className="min-h-dvh min-h-screen bg-[#FFFFFF] text-slate-900">
        <LoginSplash portal="client" onContinue={handleSplashContinue} />
      </main>
    );
  }

  return (
    <main className="relative flex min-h-dvh min-h-screen flex-col bg-[#FFFFFF] px-4 py-8 text-slate-900">
      {phase === "exiting" ? <LoginExitOverlay /> : null}

      <div className="animate-fade-in mx-auto flex w-full max-w-[min(100%,24rem)] flex-1 flex-col justify-center">
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <div className="flex items-center justify-center gap-3">
            <div className="flex h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-slate-200 ring-1 ring-slate-200/80">
              {logoError ? (
                <span className="flex h-full w-full items-center justify-center text-base font-semibold text-slate-500">
                  B
                </span>
              ) : (
                <img
                  src="/company-logo.png"
                  alt=""
                  className="h-full w-full object-cover"
                  onError={() => setLogoError(true)}
                />
              )}
            </div>
            <div className="text-left">
              <h1 className="text-xl font-semibold tracking-tight">BlindFlow</h1>
              <p className="text-sm text-slate-600">Client portal</p>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-4"
          autoComplete="on"
        >
          {deactivatedRedirect ? (
            <p
              className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
              role="status"
            >
              {DEACTIVATED_BANNER}
            </p>
          ) : null}

          <input
            id="client-login-email"
            type="text"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            required
            autoComplete="email"
            disabled={loading || phase === "exiting"}
            className="min-h-[48px] w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 outline-none transition-[border-color,box-shadow] focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60"
            aria-label="Email"
          />

          <input
            id="client-login-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            required
            autoComplete="current-password"
            disabled={loading || phase === "exiting"}
            className="min-h-[48px] w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 outline-none transition-[border-color,box-shadow] focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60"
            aria-label="Password"
          />

          {error ? (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={loading || phase === "exiting"}
            className="min-h-[48px] w-full rounded-full bg-[#0070ba] py-3 text-base font-medium text-white transition-colors hover:bg-[#005ea6] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:pointer-events-none disabled:opacity-60"
          >
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <div className="mt-4 text-center text-sm">
          <Link
            href={
              email.trim()
                ? `/client/login/forgot-password?email=${encodeURIComponent(email.trim())}`
                : "/client/login/forgot-password"
            }
            className="text-[#0070ba] hover:underline focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 rounded"
          >
            Forgot password?
          </Link>
        </div>

        <p className="mt-6 text-center text-[13px] whitespace-nowrap text-slate-500 sm:text-sm">
          Track your orders from registration to pickup.
        </p>
      </div>
    </main>
  );
}

export default function ClientLoginPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-dvh min-h-screen bg-[#FFFFFF]" aria-busy="true" />
      }
    >
      <ClientLoginPageContent />
    </Suspense>
  );
}
