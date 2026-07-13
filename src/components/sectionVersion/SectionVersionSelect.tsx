"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, GitCompareArrows } from "lucide-react";

import { formatSectionVersionOptionLabel } from "@/lib/office/sectionVersionLabel";
import type { SectionVersionListItem } from "@/types/sectionVersion";

export function SectionVersionSelect({
  versions,
  selectedVersionId,
  onSelectVersion,
  onCompare,
  disabled,
  loading,
  density = "office",
}: {
  versions: SectionVersionListItem[];
  selectedVersionId: number | null;
  onSelectVersion: (sectionVersionId: number) => void;
  onCompare: () => void;
  disabled?: boolean;
  loading?: boolean;
  density?: "office" | "kiosk";
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const isKiosk = density === "kiosk";

  const selected =
    versions.find((v) => v.sectionVersionId === selectedVersionId) ?? null;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const empty = versions.length === 0;
  const canOpen = !disabled && !loading && !empty;

  return (
    <div ref={rootRef} className="relative min-w-0">
      <label
        className={`mb-1 block font-medium uppercase tracking-wide text-slate-500 ${
          isKiosk ? "text-xs md:text-sm" : "text-[10px]"
        }`}
      >
        Section Version
      </label>
      <button
        type="button"
        disabled={!canOpen}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex w-full max-w-full items-center justify-between gap-2 rounded-lg border-2 border-slate-300 bg-white text-left font-medium text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 ${
          isKiosk
            ? "min-h-12 min-w-[14rem] px-3 py-2 text-sm md:text-base"
            : "min-w-[12rem] px-2.5 py-1.5 text-xs"
        }`}
      >
        <span className="min-w-0 truncate">
          {loading
            ? "Loading versions…"
            : empty
              ? "No saved versions"
              : selected
                ? (
                    <>
                      {formatSectionVersionOptionLabel(selected)}
                      {selected.isCurrent ? (
                        <span
                          className={`ml-1.5 inline-flex rounded bg-[#0070ba]/15 font-semibold uppercase tracking-wide text-[#0070ba] ${
                            isKiosk
                              ? "px-1.5 py-0.5 text-xs"
                              : "px-1 py-0.5 text-[10px]"
                          }`}
                        >
                          Current
                        </span>
                      ) : null}
                    </>
                  )
                : "Select version"}
        </span>
        <ChevronDown
          className={`shrink-0 text-slate-500 ${isKiosk ? "h-4 w-4" : "h-3.5 w-3.5"}`}
          aria-hidden
        />
      </button>

      {open && canOpen ? (
        <div
          id={listId}
          role="listbox"
          aria-label="Section versions"
          className="absolute left-0 z-40 mt-1 w-full min-w-[16rem] overflow-hidden rounded-lg border-2 border-slate-300 bg-white shadow-lg"
        >
          <ul className="max-h-60 overflow-auto py-1">
            {versions.map((version) => {
              const active = version.sectionVersionId === selectedVersionId;
              return (
                <li
                  key={version.sectionVersionId}
                  role="option"
                  aria-selected={active}
                >
                  <button
                    type="button"
                    className={`flex w-full items-center justify-between gap-2 px-3 text-left hover:bg-slate-50 ${
                      isKiosk ? "py-2.5 text-sm md:text-base" : "py-2 text-xs"
                    } ${
                      active
                        ? "bg-slate-100 font-semibold text-slate-900"
                        : "text-slate-700"
                    }`}
                    onClick={() => {
                      onSelectVersion(version.sectionVersionId);
                      setOpen(false);
                    }}
                  >
                    <span className="min-w-0 truncate">
                      {formatSectionVersionOptionLabel(version)}
                    </span>
                    {version.isCurrent ? (
                      <span
                        className={`shrink-0 rounded bg-[#0070ba]/15 font-semibold uppercase tracking-wide text-[#0070ba] ${
                          isKiosk
                            ? "px-1.5 py-0.5 text-xs"
                            : "px-1 py-0.5 text-[10px]"
                        }`}
                      >
                        Current
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="border-t-2 border-slate-200">
            <button
              type="button"
              className={`flex w-full items-center gap-2 px-3 text-left font-medium text-[#0070ba] hover:bg-slate-50 ${
                isKiosk ? "py-3 text-sm md:text-base" : "py-2.5 text-xs"
              }`}
              onClick={() => {
                setOpen(false);
                onCompare();
              }}
            >
              <GitCompareArrows
                className={`shrink-0 ${isKiosk ? "h-4 w-4" : "h-3.5 w-3.5"}`}
                aria-hidden
              />
              Compare…
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
