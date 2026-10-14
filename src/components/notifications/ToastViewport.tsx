"use client";

import { X } from "lucide-react";

import { useToast } from "@/lib/notifications/toast/useToast";

function ToastText({ title, body }: { title: string; body: string }) {
  return (
    <>
      <p className="text-sm font-semibold text-slate-900">{title}</p>
      {body.trim() !== "" ? (
        <p className="mt-1 text-sm leading-snug text-slate-600">{body}</p>
      ) : null}
    </>
  );
}

export function ToastViewport() {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-2 sm:max-w-md"
      aria-live="polite"
      aria-relevant="additions removals"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="pointer-events-auto flex gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-lg ring-1 ring-slate-900/5"
        >
          {toast.onClick ? (
            <button
              type="button"
              onClick={() => {
                toast.onClick?.();
                dismissToast(toast.id);
              }}
              className="min-w-0 flex-1 text-left"
            >
              <ToastText title={toast.title} body={toast.body} />
            </button>
          ) : (
            <div className="min-w-0 flex-1">
              <ToastText title={toast.title} body={toast.body} />
            </div>
          )}
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="shrink-0 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      ))}
    </div>
  );
}
