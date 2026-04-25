"use client";

import {
  AlertCircle,
  ArrowLeft,
  ClipboardList,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { getKioskPriorityDisplay } from "@/app/kiosk/_constants/kioskPriority";
import { KioskStepStatusBadge } from "@/app/kiosk/_components/KioskStepStatusBadge";
import { getKioskStepDetail } from "@/lib/api/kioskSteps";
import {
  KIOSK_CLIENT_CODE_NO_CREDENTIALS,
  KioskApiError,
} from "@/lib/api/kioskFetcher";
import { hasKioskCredentials } from "@/lib/kiosk/kioskCredentials";
import { useKioskResumeRefetch } from "@/lib/kiosk/useKioskResumeRefetch";
import type {
  KioskFieldSchemaItem,
  KioskStepDetail,
  KioskStepSection,
} from "@/types/kioskSteps";

function isKioskApiError(e: unknown): e is KioskApiError {
  return e instanceof KioskApiError;
}

function isStepNotFoundError(e: KioskApiError): boolean {
  if (e.httpStatus === 404) return true;
  return e.code.toUpperCase().includes("NOT_FOUND");
}

function formatDash(value: string | null | undefined): string {
  if (value == null || String(value).trim() === "") return "—";
  return String(value);
}

function formatDateTime(value: string | null): string {
  if (value == null || value.trim() === "") return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatItemDataValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  try {
    return JSON.stringify(value);
  } catch {
    return "—";
  }
}

function normalizeItemData(
  raw: unknown
): Record<string, unknown> {
  if (
    raw != null &&
    typeof raw === "object" &&
    !Array.isArray(raw)
  ) {
    return raw as Record<string, unknown>;
  }
  return {};
}

function normalizeFieldSchemaName(schema: KioskFieldSchemaItem): string | null {
  return schema.name ?? schema.field_id ?? null;
}

const HIDDEN_COLUMNS_STORAGE_KEY = "kiosk-step-detail-hidden-columns:v1";

export function KioskStepDetailPanel({
  stepIdParam,
}: {
  stepIdParam: string;
}) {
  const stepId = useMemo(() => {
    const n = Number.parseInt(stepIdParam.trim(), 10);
    return Number.isFinite(n) && n > 0 ? n : NaN;
  }, [stepIdParam]);

  const [detail, setDetail] = useState<KioskStepDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [authSetup, setAuthSetup] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [itemSectionTabId, setItemSectionTabId] = useState<number | null>(null);
  const [hiddenColumnsBySection, setHiddenColumnsBySection] = useState<
    Record<number, string[]>
  >({});

  const load = useCallback(async () => {
    if (!Number.isFinite(stepId) || stepId <= 0) {
      setDetail(null);
      setLoading(false);
      setNotFound(false);
      setAuthSetup(false);
      setError(null);
      return;
    }
    if (!hasKioskCredentials()) {
      setDetail(null);
      setLoading(false);
      setNotFound(false);
      setError(null);
      setAuthSetup(true);
      return;
    }
    setLoading(true);
    setNotFound(false);
    setAuthSetup(false);
    setError(null);
    try {
      const res = await getKioskStepDetail(stepId);
      setDetail(res);
    } catch (e) {
      setDetail(null);
      if (isKioskApiError(e)) {
        if (
          e.code === KIOSK_CLIENT_CODE_NO_CREDENTIALS ||
          e.httpStatus === 401
        ) {
          setAuthSetup(true);
          return;
        }
        if (isStepNotFoundError(e)) {
          setNotFound(true);
          return;
        }
        setError(e.message || "Something went wrong.");
        return;
      }
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [stepId]);

  const loadRef = useRef(load);
  loadRef.current = load;

  const onDetailResume = useCallback(() => {
    if (!hasKioskCredentials()) return;
    if (!Number.isFinite(stepId) || stepId <= 0) return;
    void loadRef.current();
  }, [stepId]);

  useKioskResumeRefetch(onDetailResume, true);

  useEffect(() => {
    void load();
  }, [load]);

  const invalidId = !Number.isFinite(stepId) || stepId <= 0;

  const files = detail?.originalFiles;
  const fileList = Array.isArray(files) ? files : [];
  const priorityDisplay = detail
    ? getKioskPriorityDisplay(detail.priority)
    : null;
  const itemSections = useMemo<KioskStepSection[]>(() => {
    if (!detail) return [];
    if (Array.isArray(detail.sections) && detail.sections.length > 0) {
      return detail.sections;
    }
    return [
      {
        sectionId: detail.sectionId,
        sectionName: null,
        fieldsSchema: null,
        items:
          detail.itemId != null
            ? [{ itemId: detail.itemId, itemData: normalizeItemData(detail.itemData) }]
            : [{ itemId: 1, itemData: normalizeItemData(detail.itemData) }],
      },
    ];
  }, [detail]);

  useEffect(() => {
    if (itemSections.length === 0) {
      setItemSectionTabId(null);
      return;
    }
    setItemSectionTabId((prev) =>
      prev != null && itemSections.some((s) => s.sectionId === prev)
        ? prev
        : itemSections[0].sectionId
    );
  }, [itemSections]);

  const activeItemSection = useMemo(() => {
    if (itemSections.length === 0) return null;
    if (itemSectionTabId != null) {
      return (
        itemSections.find((section) => section.sectionId === itemSectionTabId) ??
        itemSections[0]
      );
    }
    return itemSections[0];
  }, [itemSectionTabId, itemSections]);

  const activeItemFieldKeys = useMemo(() => {
    if (!activeItemSection) return [];
    const discoveredFieldKeys = Array.from(
      new Set(
        activeItemSection.items.flatMap((item) =>
          Object.keys(normalizeItemData(item.itemData))
        )
      )
    );
    const fieldsSchema = activeItemSection.fieldsSchema ?? [];
    const schemaOrderedKeys = fieldsSchema
      .map((schema) => ({
        key: normalizeFieldSchemaName(schema),
        order: schema.options?.order ?? Number.MAX_SAFE_INTEGER,
      }))
      .filter(
        (entry): entry is { key: string; order: number } => entry.key !== null
      )
      .sort((a, b) => a.order - b.order)
      .map((entry) => entry.key);
    const extraKeys = discoveredFieldKeys.filter(
      (key) => !schemaOrderedKeys.includes(key)
    );
    return [...schemaOrderedKeys, ...extraKeys];
  }, [activeItemSection]);

  const visibleItemFieldKeys = useMemo(() => {
    if (!activeItemSection) return [];
    const hidden = new Set(hiddenColumnsBySection[activeItemSection.sectionId] ?? []);
    return activeItemFieldKeys.filter((key) => !hidden.has(key));
  }, [activeItemFieldKeys, activeItemSection, hiddenColumnsBySection]);

  const activeFieldSchemaByKey = useMemo(() => {
    const map = new Map<string, KioskFieldSchemaItem>();
    const fieldsSchema = activeItemSection?.fieldsSchema ?? [];
    fieldsSchema.forEach((schema) => {
      const key = normalizeFieldSchemaName(schema);
      if (key) map.set(key, schema);
    });
    return map;
  }, [activeItemSection]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(HIDDEN_COLUMNS_STORAGE_KEY);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const normalized: Record<number, string[]> = {};
        Object.entries(parsed).forEach(([sectionId, keys]) => {
          const id = Number(sectionId);
          if (!Number.isFinite(id) || !Array.isArray(keys)) return;
          const safeKeys = keys.filter(
            (k): k is string => typeof k === "string" && k.trim() !== ""
          );
          normalized[id] = Array.from(new Set(safeKeys));
        });
        setHiddenColumnsBySection(normalized);
      }
    } catch {
      setHiddenColumnsBySection({});
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        HIDDEN_COLUMNS_STORAGE_KEY,
        JSON.stringify(hiddenColumnsBySection)
      );
    } catch {
      // Ignore storage failures (quota or restricted mode).
    }
  }, [hiddenColumnsBySection]);

  useEffect(() => {
    if (itemSections.length === 0) return;
    setHiddenColumnsBySection((prev) => {
      let changed = false;
      const next: Record<number, string[]> = { ...prev };
      itemSections.forEach((section) => {
        const allowed = new Set(
          Array.from(
            new Set(
              section.items.flatMap((item) =>
                Object.keys(normalizeItemData(item.itemData))
              )
            )
          ).concat(
            (section.fieldsSchema ?? [])
              .map((schema) => normalizeFieldSchemaName(schema))
              .filter((key): key is string => key != null)
          )
        );
        const current = prev[section.sectionId] ?? [];
        const filtered = current.filter((key) => allowed.has(key));
        if (filtered.length !== current.length) {
          changed = true;
          next[section.sectionId] = filtered;
        }
      });
      return changed ? next : prev;
    });
  }, [itemSections]);

  const hideColumn = useCallback((sectionId: number, key: string) => {
    setHiddenColumnsBySection((prev) => {
      const current = prev[sectionId] ?? [];
      if (current.includes(key)) return prev;
      return { ...prev, [sectionId]: [...current, key] };
    });
  }, []);

  const resetHiddenColumns = useCallback((sectionId: number) => {
    setHiddenColumnsBySection((prev) => {
      if (!(sectionId in prev) || prev[sectionId].length === 0) return prev;
      return { ...prev, [sectionId]: [] };
    });
  }, []);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link
          href="/kiosk"
          className="inline-flex w-fit min-h-12 items-center gap-2 text-lg font-semibold text-slate-800 hover:text-slate-950 md:min-h-14 md:text-xl"
        >
          <ArrowLeft className="size-6 shrink-0 md:size-7" aria-hidden />
          Back to tasks
        </Link>
        <div>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 md:text-base"
          >
            <RefreshCw className="size-4 md:size-5" aria-hidden />
            Refresh
          </button>
        </div>
      </div>

      {invalidId ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50/90 px-5 py-8 text-center md:px-8">
          <p className="text-lg text-amber-950 md:text-xl">
            This link is not valid. Open a task from the list.
          </p>
          <Link
            href="/kiosk"
            className="mt-6 inline-flex min-h-14 items-center justify-center rounded-lg bg-slate-900 px-8 text-lg font-semibold text-white hover:bg-slate-800"
          >
            Back to tasks
          </Link>
        </div>
      ) : null}

      {authSetup && !invalidId ? (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-slate-200 bg-white px-6 py-10 text-center shadow-sm">
          <AlertCircle
            className="size-14 text-amber-600 md:size-16"
            strokeWidth={1.75}
            aria-hidden
          />
          <p className="max-w-md text-lg text-slate-700 md:text-xl">
            Sign-in failed or the kiosk is not set up. Open setup and enter your
            device code and access token again.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              href="/kiosk/setup"
              className="inline-flex min-h-14 items-center justify-center rounded-lg bg-slate-900 px-8 text-lg font-semibold text-white hover:bg-slate-800"
            >
              Open kiosk setup
            </Link>
            <Link
              href="/kiosk"
              className="inline-flex min-h-14 items-center justify-center rounded-lg border border-slate-300 bg-white px-8 text-lg font-semibold text-slate-800 hover:bg-slate-50"
            >
              Back to tasks
            </Link>
          </div>
        </div>
      ) : null}

      {notFound && !invalidId && !authSetup ? (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
          <ClipboardList
            className="size-16 text-slate-400 md:size-20"
            strokeWidth={1.5}
            aria-hidden
          />
          <p className="max-w-lg text-xl font-medium text-slate-800 md:text-2xl">
            Task not available
          </p>
          <p className="max-w-md text-lg text-slate-600 md:text-xl">
            This task may have moved to another station or is already finished.
            Return to the list and pick a task from there.
          </p>
          <Link
            href="/kiosk"
            className="inline-flex min-h-14 min-w-[12rem] items-center justify-center rounded-lg bg-slate-900 px-8 text-lg font-semibold text-white hover:bg-slate-800 md:min-h-16 md:text-xl"
          >
            Back to tasks
          </Link>
        </div>
      ) : null}

      {error && !invalidId && !authSetup && !notFound ? (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-red-200 bg-red-50/80 px-6 py-10 text-center">
          <AlertCircle
            className="size-12 text-red-700 md:size-14"
            aria-hidden
          />
          <p className="max-w-lg text-lg text-red-900 md:text-xl">{error}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex min-h-14 items-center justify-center gap-2 rounded-lg bg-slate-900 px-8 text-lg font-semibold text-white hover:bg-slate-800"
          >
            <RefreshCw className="size-5 md:size-6" aria-hidden />
            Try again
          </button>
          <Link
            href="/kiosk"
            className="text-lg font-medium text-slate-700 underline decoration-slate-400 underline-offset-4 hover:text-slate-900"
          >
            Back to tasks
          </Link>
        </div>
      ) : null}

      {loading && !invalidId && !authSetup ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16">
          <RefreshCw
            className="size-14 animate-spin text-slate-500 md:size-16"
            aria-hidden
          />
          <p className="text-lg text-slate-600 md:text-xl">Loading…</p>
        </div>
      ) : null}

      {detail && !loading && !invalidId && !authSetup && !notFound ? (
        <div className="flex flex-col gap-8">
          <header className="flex flex-col gap-3 border-b border-slate-200 pb-6">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
                {detail.jobNo}
              </h1>
              <KioskStepStatusBadge status={detail.stepStatus} />
            </div>
            <p className="text-xl text-slate-800 md:text-2xl">{detail.stepName}</p>
          </header>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
            <h2 className="text-lg font-semibold text-slate-900 md:text-xl">
              Summary
            </h2>
            <dl className="mt-4 grid gap-4 text-base md:grid-cols-2 md:text-lg">
              <div>
                <dt className="font-medium text-slate-500">Job number</dt>
                <dd className="mt-1 text-slate-900">{detail.jobNo}</dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Order number</dt>
                <dd className="mt-1 text-slate-900">
                  {formatDash(detail.orderNo)}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Priority</dt>
                <dd
                  className={`mt-1 text-slate-900 ${
                    priorityDisplay?.className ?? ""
                  }`}
                >
                  {priorityDisplay?.label ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Due date</dt>
                <dd className="mt-1 text-slate-900">
                  {formatDash(detail.estimateDelivery)}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Started</dt>
                <dd className="mt-1 text-slate-900">
                  {formatDateTime(detail.startedAt)}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Completed</dt>
                <dd className="mt-1 text-slate-900">
                  {formatDateTime(detail.completedAt)}
                </dd>
              </div>
              <div className="md:col-span-2">
                <dt className="font-medium text-slate-500">Remarks</dt>
                <dd className="mt-1 whitespace-pre-wrap text-slate-900">
                  {formatDash(detail.remarks)}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
            <h2 className="text-lg font-semibold text-slate-900 md:text-xl">
              Item data
            </h2>
            {itemSections.length === 0 || !activeItemSection ? (
              <p className="mt-4 text-lg text-slate-600 md:text-xl">
                No extra fields for this task.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {itemSections.length > 1 ? (
                  <div className="flex flex-wrap gap-2" role="tablist" aria-label="Sections">
                    {itemSections.map((section) => {
                      const selected = section.sectionId === activeItemSection.sectionId;
                      const sectionName = section.sectionName?.trim()
                        ? section.sectionName.trim()
                        : "Section";
                      return (
                        <button
                          key={section.sectionId}
                          type="button"
                          role="tab"
                          aria-selected={selected}
                          onClick={() => setItemSectionTabId(section.sectionId)}
                          className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
                            selected
                              ? "border-slate-900 bg-slate-900 text-white"
                              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {sectionName} (#{section.sectionId})
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-2">
                    <p className="text-sm text-slate-600">
                      {activeItemSection.sectionName?.trim()
                        ? activeItemSection.sectionName.trim()
                        : "Section"}{" "}
                      (#{activeItemSection.sectionId})
                    </p>
                    <button
                      type="button"
                      onClick={() => resetHiddenColumns(activeItemSection.sectionId)}
                      className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                      disabled={
                        (hiddenColumnsBySection[activeItemSection.sectionId] ?? [])
                          .length === 0
                      }
                    >
                      Reset hidden columns
                    </button>
                  </div>
                  <table className="w-full min-w-[480px] border-collapse text-left text-sm">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="border-b border-r border-slate-200 px-3 py-2 font-semibold text-slate-700">
                          #
                        </th>
                        {visibleItemFieldKeys.map((key) => (
                          <th
                            key={key}
                            className="border-b border-r border-slate-200 px-3 py-2 font-semibold text-slate-700 last:border-r-0"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate">
                                {activeFieldSchemaByKey.get(key)?.label ?? key}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  hideColumn(activeItemSection.sectionId, key)
                                }
                                className="shrink-0 rounded border border-slate-300 bg-white px-1 py-0 text-[10px] font-semibold leading-4 text-slate-600 hover:bg-slate-100"
                                aria-label={`Hide column ${key}`}
                                title="Hide this column"
                              >
                                X
                              </button>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {activeItemSection.items.map((item, index) => {
                        const rowData = normalizeItemData(item.itemData);
                        return (
                          <tr key={`${item.itemId}-${index}`}>
                            <td className="border-b border-r border-slate-200 px-3 py-2 text-slate-700">
                              {index + 1}
                            </td>
                            {visibleItemFieldKeys.map((key) => (
                              <td
                                key={key}
                                className="border-b border-r border-slate-200 px-3 py-2 text-slate-900 last:border-r-0"
                              >
                                {formatItemDataValue(rowData[key])}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                      {activeItemSection.items.length === 0 ? (
                        <tr>
                          <td
                            colSpan={Math.max(1, 1 + visibleItemFieldKeys.length)}
                            className="px-3 py-3 text-slate-500"
                          >
                            No items.
                          </td>
                        </tr>
                      ) : null}
                      {activeItemSection.items.length > 0 &&
                      visibleItemFieldKeys.length === 0 ? (
                        <tr>
                          <td className="px-3 py-3 text-slate-500" colSpan={1}>
                            All columns are hidden for this section. Use "Reset hidden columns"
                            to show them again.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
            <h2 className="text-lg font-semibold text-slate-900 md:text-xl">
              Attachments
            </h2>
            {fileList.length === 0 ? (
              <p className="mt-4 text-lg text-slate-600 md:text-xl">
                No attachments for this task.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {fileList.map((f) => (
                  <li key={f.fileId}>
                    {f.url ? (
                      <a
                        href={f.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-lg font-medium text-sky-800 underline decoration-sky-300 underline-offset-4 hover:text-sky-950 md:text-xl"
                      >
                        {f.name || `File #${f.fileId}`}
                      </a>
                    ) : (
                      <span className="text-lg text-slate-800 md:text-xl">
                        {f.name || `File #${f.fileId}`}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
