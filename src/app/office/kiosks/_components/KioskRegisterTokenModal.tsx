"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { Copy, CheckCircle2 } from "lucide-react";

const COPY_RESET_MS = 2200;

export function KioskRegisterTokenModal({
  deviceCode,
  rawDeviceToken,
  onConfirm,
  context = "register",
}: {
  deviceCode: string;
  rawDeviceToken: string;
  onConfirm: () => void;
  /** `rotate`: 이전 토큰 즉시 무효 안내 */
  context?: "register" | "rotate";
}) {
  const titleId = useId();
  const descId = useId();
  const [savedAck, setSavedAck] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");

  useEffect(() => {
    setSavedAck(false);
    setCopyState("idle");
  }, [rawDeviceToken]);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(rawDeviceToken);
      setCopyState("copied");
      window.setTimeout(() => setCopyState("idle"), COPY_RESET_MS);
    } catch {
      setCopyState("error");
    }
  }, [rawDeviceToken]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
    >
      <div className="max-h-[min(90vh,640px)] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <h2 id={titleId} className="text-lg font-semibold text-slate-900">
          {context === "rotate" ? "New device token" : "Save your device token"}
        </h2>
        <p id={descId} className="mt-2 text-sm text-slate-600">
          {context === "rotate" ? (
            <>
              The previous token <span className="font-medium text-slate-800">stops
              working immediately</span>. Update every kiosk or integration that was
              using the old value. This new token is shown only now and is not listed
              elsewhere.
            </>
          ) : (
            <>
              This token is shown only now. You cannot retrieve it again from the
              kiosk list. If you lose it, use{" "}
              <span className="font-medium text-slate-800">Rotate token</span> for
              this device later.
            </>
          )}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Device:{" "}
          <span className="font-mono font-medium text-slate-700">{deviceCode}</span>
        </p>

        <div className="mt-4">
          <label className="sr-only" htmlFor="kiosk-raw-token-field">
            Raw device token
          </label>
          <textarea
            id="kiosk-raw-token-field"
            readOnly
            value={rawDeviceToken}
            rows={4}
            spellCheck={false}
            className="w-full resize-none rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs leading-relaxed text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
            onFocus={(e) => e.target.select()}
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            <Copy className="h-4 w-4" aria-hidden />
            Copy token
          </button>
          {copyState === "copied" && (
            <span className="inline-flex items-center gap-1 text-sm font-medium text-emerald-700">
              <CheckCircle2 className="h-4 w-4" aria-hidden />
              Copied
            </span>
          )}
          {copyState === "error" && (
            <span className="text-sm text-amber-800">
              Clipboard blocked — select the text above and copy manually.
            </span>
          )}
        </div>

        <label className="mt-6 flex cursor-pointer items-start gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-[#0070ba] focus:ring-[#0070ba]"
            checked={savedAck}
            onChange={(e) => setSavedAck(e.target.checked)}
          />
          <span>
            I have stored this token securely. I understand it will not be shown
            again.
          </span>
        </label>

        <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={!savedAck}
            onClick={onConfirm}
            className="rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Continue to kiosk list
          </button>
        </div>
      </div>
    </div>
  );
}
