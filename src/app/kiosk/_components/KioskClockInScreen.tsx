"use client";

import { AlertTriangle, Loader2, MapPin } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { KioskBrand } from "@/app/kiosk/_components/KioskBrand";
import { KioskRefreshIconButton } from "@/app/kiosk/_components/KioskRefreshIconButton";
import { kioskPrimaryButtonClassName } from "@/app/kiosk/_constants/kioskTheme";
import { getKioskMe } from "@/lib/api/kioskMe";
import {
  getKioskWorkstationId,
  hasKioskCredentials,
} from "@/lib/kiosk/kioskCredentials";
import { useKioskWorker } from "@/lib/kiosk/KioskWorkerContext";
import { useKioskResumeRefetch } from "@/lib/kiosk/useKioskResumeRefetch";
import type { KioskWorker } from "@/types/kioskSteps";

function isWorkingAtAnotherWorkstation(
  worker: { clockedInWorkstationId: number | null },
  currentWorkstationId: number | null
): boolean {
  if (worker.clockedInWorkstationId == null) return false;
  if (currentWorkstationId == null) return true;
  return worker.clockedInWorkstationId !== currentWorkstationId;
}

function workerMatchesNameQuery(worker: KioskWorker, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;

  const name = worker.fullName.toLowerCase();
  if (name.includes(q)) return true;

  const parts = worker.fullName.split(/\s+/).filter(Boolean);
  if (parts.some((part) => part.toLowerCase().startsWith(q))) return true;

  const initials = parts
    .map((part) => part[0]?.toLowerCase() ?? "")
    .join("");
  return initials.includes(q);
}

function WorkerTile({
  worker,
  selected,
  disabled,
  currentWorkstationId,
  onSelect,
}: {
  worker: KioskWorker;
  selected: boolean;
  disabled: boolean;
  currentWorkstationId: number | null;
  onSelect: () => void;
}) {
  const atOther = isWorkingAtAnotherWorkstation(worker, currentWorkstationId);
  const initials = worker.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex min-h-[3.25rem] flex-col items-start justify-center gap-0.5 rounded-lg border-2 px-3 py-2 text-left transition md:min-h-[3.5rem] md:px-3.5 md:py-2.5 ${
        selected
          ? "border-[#0070ba] bg-[#0070ba]/5 shadow-sm ring-2 ring-[#0070ba]/20"
          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
      } disabled:cursor-not-allowed disabled:opacity-50`}
    >
      <div className="flex w-full items-center gap-2.5">
        <span
          className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold md:size-9 md:text-sm ${
            selected
              ? "bg-[#0070ba] text-white"
              : "bg-slate-100 text-slate-700"
          }`}
          aria-hidden
        >
          {initials || "?"}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900 md:text-base">
          {worker.fullName}
        </span>
      </div>
      {atOther ? (
        <span className="flex items-center gap-1 pl-[2.625rem] text-[0.6875rem] font-medium text-amber-800 md:pl-[2.875rem] md:text-xs">
          <AlertTriangle className="size-3 shrink-0" aria-hidden />
          At another workstation
        </span>
      ) : null}
    </button>
  );
}

export function KioskClockInScreen() {
  const currentWorkstationId = getKioskWorkstationId();
  const [workstationName, setWorkstationName] = useState<string | null>(null);
  const [nameQuery, setNameQuery] = useState("");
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

  const loadWorkstationName = useCallback(async () => {
    if (!hasKioskCredentials()) {
      setWorkstationName(null);
      return;
    }
    try {
      const me = await getKioskMe();
      setWorkstationName(me.workstationName?.trim() || null);
    } catch {
      setWorkstationName(null);
    }
  }, []);

  useEffect(() => {
    void loadWorkstationName();
  }, [loadWorkstationName]);

  useKioskResumeRefetch(loadWorkstationName, hasKioskCredentials());

  const selectedWorker =
    pendingWorkerUserId != null
      ? workers.find((w) => w.userId === pendingWorkerUserId)
      : undefined;

  const showTransferWarning =
    selectedWorker != null &&
    isWorkingAtAnotherWorkstation(selectedWorker, currentWorkstationId);

  const filteredWorkers = useMemo(
    () => workers.filter((w) => workerMatchesNameQuery(w, nameQuery)),
    [workers, nameQuery]
  );

  const nameQueryTrimmed = nameQuery.trim();

  if (!hasKioskCredentials()) {
    return (
      <div className="animate-fade-in-up flex flex-1 flex-col items-center justify-center gap-4 rounded-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
        <KioskBrand subtitle="Setup required" />
        <p className="max-w-lg text-lg text-slate-700 md:text-xl">
          Device credentials are not set. Open setup to enter your device code
          and access token.
        </p>
        <Link
          href="/kiosk/setup"
          className={`${kioskPrimaryButtonClassName} min-h-14 px-8 text-lg`}
        >
          Open kiosk setup
        </Link>
      </div>
    );
  }

  return (
    <div className="animate-fade-in-up mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 py-6 md:gap-8 md:py-8">
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-gradient-to-r from-[#0070ba]/10 via-[#0070ba]/5 to-transparent px-6 py-5 md:px-8 md:py-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <KioskBrand subtitle={workstationName ?? "Kiosk"} />
            {workstationName ? (
              <div className="flex items-center gap-2 text-sm text-slate-600 md:text-base">
                <MapPin className="size-4 shrink-0 text-[#0070ba]" aria-hidden />
                <span className="font-medium text-slate-800">{workstationName}</span>
              </div>
            ) : null}
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
            Clock in
          </h1>
          <p className="mt-1 text-base text-slate-600 md:text-lg">
            Tap your name to select, then clock in to start working.
          </p>
        </div>
      </div>

      {sessionExpiredMessage ? (
        <div
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-base text-amber-900 md:text-lg"
          role="status"
        >
          {sessionExpiredMessage}
        </div>
      ) : null}

      <div className="flex min-h-0 flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:gap-5 md:p-8">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-700 md:text-base">
            Who&apos;s working today?
          </h2>
          <KioskRefreshIconButton
            onClick={() => void reloadWorkers()}
            disabled={workersLoading || isClockingIn}
            loading={workersLoading}
            label="Refresh list"
          />
        </div>

        {workers.length > 0 ? (
          <div className="flex flex-nowrap items-center gap-2">
            <input
              type="search"
              aria-label="Search workers by name"
              value={nameQuery}
              onChange={(e) => setNameQuery(e.target.value)}
              placeholder="Search your name"
              className="min-h-11 min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-base text-slate-900 outline-none ring-slate-900/10 placeholder:text-slate-400 focus:ring-4 md:min-h-12 md:text-lg"
            />
            {nameQueryTrimmed !== "" ? (
              <button
                type="button"
                onClick={() => setNameQuery("")}
                className="inline-flex h-11 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 md:h-12 md:px-4 md:text-base"
              >
                Clear
              </button>
            ) : null}
          </div>
        ) : null}

        {workersLoading && workers.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-12">
            <Loader2
              className="size-10 animate-spin text-[#0070ba] md:size-12"
              aria-hidden
            />
            <p className="text-base text-slate-600 md:text-lg">Loading workers…</p>
          </div>
        ) : workers.length === 0 ? (
          <p className="py-8 text-center text-base text-slate-600 md:text-lg">
            No workers available. Try refreshing the list.
          </p>
        ) : filteredWorkers.length === 0 ? (
          <p className="py-8 text-center text-base text-slate-600 md:text-lg">
            No workers match &ldquo;{nameQueryTrimmed}&rdquo;. Try a different
            search or clear the filter.
          </p>
        ) : (
          <div
            className="-mx-1 max-h-[min(20rem,45dvh)] overflow-y-auto px-1 md:max-h-[min(22rem,50dvh)]"
            role="region"
            aria-label="Worker list"
          >
            <div
              className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3"
              role="group"
              aria-label="Select worker"
            >
              {filteredWorkers.map((w) => (
                <WorkerTile
                  key={w.userId}
                  worker={w}
                  selected={pendingWorkerUserId === w.userId}
                  disabled={workersLoading || isClockingIn}
                  currentWorkstationId={currentWorkstationId}
                  onSelect={() => {
                    setPendingWorkerUserId(w.userId);
                    clearSessionExpiredMessage();
                  }}
                />
              ))}
            </div>
          </div>
        )}

        {showTransferWarning ? (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900 md:text-base">
            Working at another workstation — clocking in here will transfer you
            to this kiosk.
          </p>
        ) : null}

        {workersError ? (
          <p className="text-sm text-red-700 md:text-base">{workersError}</p>
        ) : null}

        {clockInError ? (
          <p className="text-sm text-red-700 md:text-base">{clockInError}</p>
        ) : null}

        <button
          type="button"
          disabled={
            isClockingIn ||
            workersLoading ||
            pendingWorkerUserId == null ||
            workers.length === 0
          }
          onClick={() => void clockIn()}
          className={`${kioskPrimaryButtonClassName} min-h-14 w-full gap-2 px-6 text-lg md:min-h-16 md:text-xl`}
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

      <p className="text-center text-sm text-slate-500 md:text-base">
        <Link
          href="/kiosk/setup"
          className="font-medium text-[#0070ba] underline-offset-2 hover:underline"
        >
          Device setup
        </Link>
      </p>
    </div>
  );
}
