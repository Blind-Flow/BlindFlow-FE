"use client";

import { ChevronDown, FileText, RefreshCw } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import {
  getKioskJobFilePresignErrorMessage,
  getKioskJobFilesErrorMessage,
  loadKioskJobFiles,
  openKioskJobFileInNewTab,
} from "@/lib/kiosk/kioskJobFileActions";
import type { KioskJobFileListItem } from "@/types/kioskJobFiles";

const POPUP_BLOCKED_MESSAGE =
  "The browser blocked the download window. Allow popups for this page or try again.";

export function KioskWorkListJobFilesButton({ jobId }: { jobId: number }) {
  const [files, setFiles] = useState<KioskJobFileListItem[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [openingId, setOpeningId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const triggerId = `${panelId}-trigger`;

  useEffect(() => {
    let cancelled = false;
    setFiles(null);
    setListError(null);
    setMenuOpen(false);
    setActionError(null);

    void (async () => {
      try {
        const list = await loadKioskJobFiles(jobId);
        if (!cancelled) setFiles(list);
      } catch (e) {
        if (!cancelled) {
          setListError(getKioskJobFilesErrorMessage(e));
          setFiles([]);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [jobId]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDocMouseDown = (e: MouseEvent) => {
      if (rootRef.current?.contains(e.target as Node)) return;
      setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      e.preventDefault();
      setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [menuOpen]);

  const openFile = async (file: KioskJobFileListItem) => {
    setActionError(null);
    setOpeningId(file.fileId);
    try {
      const opened = await openKioskJobFileInNewTab(jobId, file.fileId);
      if (!opened) setActionError(POPUP_BLOCKED_MESSAGE);
      else setMenuOpen(false);
    } catch (e) {
      setActionError(getKioskJobFilePresignErrorMessage(e));
    } finally {
      setOpeningId(null);
    }
  };

  const handleTriggerClick = () => {
    setActionError(null);
    if (listError) {
      setMenuOpen((v) => !v);
      return;
    }
    if (files == null || files.length === 0) return;
    if (files.length === 1) {
      void openFile(files[0]);
      return;
    }
    setMenuOpen((v) => !v);
  };

  if (files === null) return null;

  if (!listError && files.length === 0) return null;

  const multi = !listError && files.length > 1;
  const busy = openingId != null;

  return (
    <div className="relative inline-block shrink-0" ref={rootRef}>
      <button
        type="button"
        id={triggerId}
        aria-expanded={multi || listError ? menuOpen : undefined}
        aria-haspopup={multi || listError ? "true" : undefined}
        aria-controls={multi || listError ? panelId : undefined}
        onClick={handleTriggerClick}
        disabled={busy}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
      >
        {busy ? (
          <RefreshCw className="size-4 animate-spin" aria-hidden />
        ) : (
          <FileText className="size-4" aria-hidden />
        )}
        View job file
        {multi ? (
          <ChevronDown
            className={`size-4 transition-transform ${menuOpen ? "rotate-180" : ""}`}
            aria-hidden
          />
        ) : null}
      </button>

      {menuOpen && (listError || multi) ? (
        <div
          id={panelId}
          role="region"
          aria-labelledby={triggerId}
          className="absolute right-0 top-full z-20 mt-1 w-72 max-w-[min(18rem,calc(100vw-2rem))] overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg"
        >
          <div className="max-h-[min(22rem,50vh)] overflow-y-auto p-2">
            {listError ? (
              <p className="px-2 py-1.5 text-sm text-red-800">{listError}</p>
            ) : (
              <ul className="space-y-1">
                {files.map((file) => (
                  <li key={file.fileId}>
                    <button
                      type="button"
                      onClick={() => void openFile(file)}
                      disabled={busy}
                      className="flex w-full min-w-0 items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-2 text-left text-sm text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                    >
                      {openingId === file.fileId ? (
                        <RefreshCw
                          className="size-3.5 shrink-0 animate-spin"
                          aria-hidden
                        />
                      ) : (
                        <FileText className="size-3.5 shrink-0" aria-hidden />
                      )}
                      <span className="min-w-0 flex-1 truncate" title={file.name}>
                        {file.name}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {actionError ? (
              <p className="mt-2 px-2 py-1.5 text-xs text-red-800" role="alert">
                {actionError}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {!menuOpen && actionError ? (
        <p
          className="absolute right-0 top-full z-20 mt-1 w-72 rounded-md border border-red-200 bg-red-50 px-2.5 py-2 text-xs text-red-900 shadow-sm"
          role="alert"
        >
          {actionError}
        </p>
      ) : null}
    </div>
  );
}
