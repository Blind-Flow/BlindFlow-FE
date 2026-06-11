"use client";

import { useEffect, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { postAuthLogin } from "@/lib/api/auth";
import { getClientAccessToken, persistClientAuthTokens } from "@/lib/auth/clientTokens";

export default function ClientLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [logoError, setLogoError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (getClientAccessToken()) {
      router.replace("/client/jobs");
    }
  }, [router]);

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
      router.replace("/client/jobs");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-in failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-dvh min-h-screen flex-col bg-[#FFFFFF] px-4 py-8 text-slate-900">
      <div className="mx-auto flex w-full max-w-[min(100%,24rem)] flex-1 flex-col justify-center">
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
          <input
            id="client-login-email"
            type="text"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            required
            autoComplete="email"
            className="min-h-[48px] w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 outline-none transition-[border-color,box-shadow] focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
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
            className="min-h-[48px] w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 outline-none transition-[border-color,box-shadow] focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            aria-label="Password"
          />

          {error ? (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="min-h-[48px] w-full rounded-full bg-[#0070ba] py-3 text-base font-medium text-white transition-colors hover:bg-[#005ea6] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:pointer-events-none disabled:opacity-60"
          >
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <p className="mt-8 text-center text-sm text-slate-500">
          <Link
            href="/login"
            className="text-[#0070ba] underline-offset-2 hover:underline"
          >
            Office sign-in
          </Link>
        </p>
      </div>
    </main>
  );
}
