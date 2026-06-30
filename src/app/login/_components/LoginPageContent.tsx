"use client";

import { useState, FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Bell, MessageCircle, CheckCircle2 } from "lucide-react";
import { login } from "@/lib/api/auth";
import { LOGIN_DEACTIVATED_QUERY } from "@/lib/auth/deactivatedAccount";
import { persistAuthTokens } from "@/lib/auth/tokens";
import { LoginExitOverlay } from "@/components/auth/LoginExitOverlay";

const EXIT_TRANSITION_MS = 650;
const DEACTIVATED_BANNER =
  "Your account has been deactivated. Contact an administrator to reactivate it.";

export function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const deactivatedNotice =
    searchParams.get("reason") === LOGIN_DEACTIVATED_QUERY ? DEACTIVATED_BANNER : null;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [logoError, setLogoError] = useState(false);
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
        router.push("/office/jobs");
      }, EXIT_TRANSITION_MS);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-in failed.");
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen bg-[#FFFFFF] text-slate-900">
      {exiting ? <LoginExitOverlay /> : null}

      {/* Split screen: flex 50:50, stack on mobile */}
      <div className="flex min-h-screen flex-col md:flex-row">
        {/* Left section — Login area (50%) */}
        <section className="flex min-h-[50vh] w-full flex-col bg-[#FFFFFF] px-6 py-10 md:min-h-screen md:w-1/2">
          {/* Centered wrapper: takes remaining space and centers content */}
          <div className="flex flex-1 flex-col items-center justify-center">
            <div className="animate-fade-in flex w-full max-w-[360px] flex-col items-center justify-center">
            {/* Logo — company image + BlindFlow (GitHub profile style) */}
            <div className="mb-8 flex items-center justify-center gap-3">
              <div className="flex h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-slate-200 ring-1 ring-slate-200/80">
                {logoError ? (
                  <span className="flex h-full w-full items-center justify-center text-sm font-semibold text-slate-500">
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
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                BlindFlow
              </h1>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex w-full flex-col items-stretch gap-4"
            >
              {deactivatedNotice ? (
                <p
                  className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
                  role="status"
                >
                  {deactivatedNotice}
                </p>
              ) : null}

              {/* Email or mobile number input — blue focus ring */}
              <input
                id="email"
                type="text"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Type your Email"
                required
                autoComplete="email"
                disabled={loading || exiting}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 outline-none transition-[border-color,box-shadow] focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                aria-label="Email or mobile number"
              />

              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                required
                autoComplete="current-password"
                disabled={loading || exiting}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 outline-none transition-[border-color,box-shadow] focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                aria-label="Password"
              />

              {error ? (
                <p className="text-sm text-red-600" role="alert">
                  {error}
                </p>
              ) : null}

              {/* Main button — Next (rounded blue) */}
              <button
                type="submit"
                disabled={loading || exiting}
                className="w-full rounded-full bg-[#0070ba] py-3 text-base font-medium text-white transition-colors hover:bg-[#005ea6] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:pointer-events-none disabled:opacity-60"
              >
                {loading ? "Signing in…" : "Next"}
              </button>
            </form>

            {/* Link — Forgot password? */}
            <div className="mt-4 flex flex-wrap items-center justify-center text-sm">
              <Link
                href={
                  email.trim()
                    ? `/login/forgot-password?email=${encodeURIComponent(email.trim())}`
                    : "/login/forgot-password"
                }
                className="text-[#0070ba] hover:underline focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 rounded"
              >
                Forgot password?
              </Link>
            </div>
            </div>
          </div>

          {/* Footer — Help, Contact, Privacy, Terms (small text) */}
          <footer className="flex shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-6 text-xs text-slate-500">
            <a href="#" className="hover:text-slate-700 hover:underline">
              Help
            </a>
            <a href="#" className="hover:text-slate-700 hover:underline">
              Contact
            </a>
            <a href="#" className="hover:text-slate-700 hover:underline">
              Privacy
            </a>
            <a href="#" className="hover:text-slate-700 hover:underline">
              Terms
            </a>
          </footer>
        </section>

        {/* Right section — System value and visualization (50%) */}
        <section className="flex min-h-[50vh] flex-1 items-center justify-center bg-slate-100 px-6 py-10 sm:px-10 lg:px-12 md:min-h-screen md:flex-[1_1_50%]">
          <div className="flex h-full w-full max-w-xl flex-col justify-between gap-10">
            <div className="relative mt-2 flex flex-1 items-center justify-center">
              <div className="pointer-events-none absolute inset-x-4 -top-8 bottom-0 rounded-3xl bg-gradient-to-b from-[#0070ba]/10 via-[#0070ba]/5 to-transparent blur-3xl" />
              <div className="relative w-full max-w-md space-y-12">
                <div className="animate-fade-in-up relative -translate-x-10 max-md:translate-x-0 rounded-2xl border border-blue-200 bg-white p-4 shadow-lg shadow-blue-900/5">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <div className="inline-flex items-center gap-2 rounded-full bg-[#0070ba]/10 px-2.5 py-1 text-[11px] font-medium text-[#0070ba]">
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#0070ba] text-[9px] text-white">
                        <Bell className="h-2.5 w-2.5" />
                      </span>
                      Office Manager notification
                    </div>
                    <span className="text-[10px] text-slate-500">Just now · Live</span>
                  </div>
                  <p className="text-sm font-medium text-slate-700">
                    New Job{" "}
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-[#0070ba] ring-1 ring-[#0070ba]/30">
                      WB-2026
                    </span>{" "}
                    has been registered to Factory.
                  </p>
                </div>
                <div className="animate-fade-in-up-delay-1 relative translate-x-12 max-md:translate-x-0 rounded-2xl border border-blue-200 bg-white p-4 shadow-lg shadow-blue-900/5">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <div className="inline-flex items-center gap-2 rounded-full bg-[#0070ba]/10 px-2.5 py-1 text-[11px] font-medium text-[#0070ba]">
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#0070ba]/90 text-[9px] text-white">
                        <MessageCircle className="h-2.5 w-2.5" />
                      </span>
                      Factory Worker status
                    </div>
                    <span className="text-[10px] text-slate-500">Process in progress</span>
                  </div>
                  <p className="text-sm font-medium text-slate-700">
                    Fabric process work has started.{" "}
                    <span className="font-normal text-[#0070ba]">(Assignee signed off)</span>
                  </p>
                </div>
                <div className="animate-fade-in-up-delay-2 relative -translate-x-8 max-md:translate-x-0 rounded-2xl border border-blue-200 bg-white p-4 shadow-lg shadow-blue-900/5">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <div className="inline-flex items-center gap-2 rounded-full bg-[#0070ba]/10 px-2.5 py-1 text-[11px] font-medium text-[#0070ba]">
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#0070ba] text-[9px] text-white">
                        <CheckCircle2 className="h-2.5 w-2.5" />
                      </span>
                      System notification · Status change
                    </div>
                    <span className="text-[10px] text-slate-500">Completed</span>
                  </div>
                  <p className="text-sm font-semibold text-[#0070ba]">
                    Job completed and added to Ready List.
                  </p>
                </div>
              </div>
            </div>
            <div className="animate-fade-in-up-delay-3 mt-4 border-t border-slate-200 pt-5 text-sm leading-relaxed text-slate-600">
              <p className="max-w-lg font-medium text-slate-700">
                A digital manufacturing management platform.
              </p>
              <p className="mt-1 max-w-lg text-[13px] text-slate-500">
                Beyond email and paper—improving{" "}
                <span className="font-medium text-[#0070ba]">
                  efficiency, visibility, and traceability
                </span>
                .
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
