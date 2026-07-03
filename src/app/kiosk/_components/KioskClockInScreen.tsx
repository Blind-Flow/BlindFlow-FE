"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";

import { KioskRefreshIconButton } from "@/app/kiosk/_components/KioskRefreshIconButton";

import {
  getKioskWorkstationId,
  hasKioskCredentials,
} from "@/lib/kiosk/kioskCredentials";
import { useKioskWorker } from "@/lib/kiosk/KioskWorkerContext";

function isWorkingAtAnotherWorkstation(
  worker: { clockedInWorkstationId: number | null },
  currentWorkstationId: number | null
): boolean {
  if (worker.clockedInWorkstationId == null) return false;
  if (currentWorkstationId == null) return true;
  return worker.clockedInWorkstationId !== currentWorkstationId;
}

export function KioskClockInScreen() {
  const currentWorkstationId = getKioskWorkstationId();
  const {
    workers,
    workersLoading,
    workersError,
    pendingWorkerUserId,
    setPendingWorkerUserId,
    sessionExpiredMessage,
    clearSessionExpiredMessage,
    clockInError,
    isClockingIn,
    clockIn,
    reloadWorkers,
  } = useKioskWorker();

  if (!hasKioskCredentials()) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
        <p className="max-w-lg text-lg text-slate-700 md:text-xl">
          Device credentials are not set. Open setup to enter your device code
          and access token.
        </p>
        <Link
          href="/kiosk/setup"
          className="inline-flex min-h-14 items-center justify-center rounded-lg bg-slate-900 px-8 text-lg font-semibold text-white hover:bg-slate-800"
        >
          Open kiosk setup
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-8 py-8">
      <div className="text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
          Clock in
        </h1>
        <p className="mt-2 text-base text-slate-600 md:text-lg">
          Select your name and clock in to start working on this kiosk.
        </p>
      </div>

      {sessionExpiredMessage ? (
        <div
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-base text-amber-900 md:text-lg"
          role="status"
        >
          {sessionExpiredMessage}
        </div>
      ) : null}

      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
        <div className="flex items-center justify-between gap-3">
          <label
            htmlFor="kiosk-clock-in-worker"
            className="text-sm font-semibold text-slate-700 md:text-base"
          >
            Worker
          </label>
          <KioskRefreshIconButton
            onClick={() => void reloadWorkers()}
            disabled={workersLoading || isClockingIn}
            loading={workersLoading}
            label="Refresh list"
          />
        </div>
        <select
          id="kiosk-clock-in-worker"
          aria-label="Select worker"
          value={pendingWorkerUserId != null ? String(pendingWorkerUserId) : ""}
          onChange={(e) => {
            const n = Number.parseInt(e.target.value, 10);
            setPendingWorkerUserId(Number.isFinite(n) ? n : null);
            clearSessionExpiredMessage();
          }}
          disabled={workersLoading || workers.length === 0 || isClockingIn}
          className="min-h-14 w-full rounded-lg border border-slate-300 bg-white px-4 text-base font-medium text-slate-900 shadow-sm outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 md:text-lg"
        >
          <option value="">
            {workersLoading ? "Loading workers…" : "Select a worker"}
          </option>
          {workers.map((w) => (
            <option key={w.userId} value={w.userId}>
              {w.fullName}
              {isWorkingAtAnotherWorkstation(w, currentWorkstationId)
                ? " — Working at another workstation"
                : ""}
            </option>
          ))}
        </select>

        {pendingWorkerUserId != null
          ? (() => {
              const selected = workers.find(
                (w) => w.userId === pendingWorkerUserId
              );
              if (
                selected &&
                isWorkingAtAnotherWorkstation(selected, currentWorkstationId)
              ) {
                return (
                  <p className="text-sm font-medium text-amber-800 md:text-base">
                    Working at another workstation — clocking in here will
                    transfer you to this kiosk.
                  </p>
                );
              }
              return null;
            })()
          : null}

        {workersError ? (
          <p className="text-sm text-red-700 md:text-base">{workersError}</p>
        ) : null}

        {clockInError ? (
          <p className="text-sm text-red-700 md:text-base">{clockInError}</p>
        ) : null}

        <div className="flex flex-col gap-3">
          <button
            type="button"
            disabled={
              isClockingIn ||
              workersLoading ||
              pendingWorkerUserId == null ||
              workers.length === 0
            }
            onClick={() => void clockIn()}
            className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-6 text-lg font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isClockingIn ? (
              <>
                <Loader2 className="size-5 animate-spin" aria-hidden />
                Clocking in…
              </>
            ) : (
              "Clock in"
            )}
          </button>
        </div>
      </div>

      <p className="text-center text-sm text-slate-500 md:text-base">
        <Link
          href="/kiosk/setup"
          className="font-medium text-slate-700 underline-offset-2 hover:underline"
        >
          Device setup
        </Link>
      </p>
    </div>
  );
}
