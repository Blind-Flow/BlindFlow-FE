"use client";

import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";

import { OfficeSectionItemsWithVersions } from "./OfficeSectionItemsWithVersions";
import type { SectionDetailDto } from "@/types/job";

export function OfficeJobItemsFullscreenModal({
  open,
  onClose,
  jobNo,
  sections,
  onOpenIssueNavigate,
}: {
  open: boolean;
  onClose: () => void;
  jobNo: string;
  sections: SectionDetailDto[];
  onOpenIssueNavigate?: () => void;
}) {
  const [sectionTabId, setSectionTabId] = useState<number | null>(null);

  const totalItemCount = useMemo(
    () => sections.reduce((sum, section) => sum + section.items.length, 0),
    [sections]
  );

  const activeSection = useMemo(() => {
    if (sections.length === 0) return null;
    const resolvedId =
      sectionTabId != null && sections.some((s) => s.sectionId === sectionTabId)
        ? sectionTabId
        : sections[0].sectionId;
    return sections.find((s) => s.sectionId === resolvedId) ?? sections[0];
  }, [sectionTabId, sections]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) {
      setSectionTabId(null);
      return;
    }
    if (sections.length === 0) {
      setSectionTabId(null);
      return;
    }
    setSectionTabId((prev) =>
      prev != null && sections.some((s) => s.sectionId === prev)
        ? prev
        : sections[0].sectionId
    );
  }, [open, sections]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-white"
      role="dialog"
      aria-modal="true"
      aria-labelledby="office-job-items-fullscreen-title"
    >
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 md:px-6 md:py-4">
        <div className="min-w-0">
          <h2
            id="office-job-items-fullscreen-title"
            className="text-lg font-semibold text-slate-900 md:text-xl"
          >
            Items
          </h2>
          <p className="text-sm text-slate-600">
            {jobNo} · {totalItemCount} item{totalItemCount === 1 ? "" : "s"}
            {sections.length > 1
              ? ` · ${sections.length} sections`
              : activeSection
                ? ` · ${activeSection.sectionName?.trim() || "Section"}`
                : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          aria-label="Close items fullscreen view"
        >
          <X className="size-6" aria-hidden />
        </button>
      </header>

      {sections.length > 1 ? (
        <div
          className="flex shrink-0 flex-wrap gap-2 border-b border-slate-200 px-4 py-3 md:px-6"
          role="tablist"
          aria-label="Sections"
        >
          {sections.map((section) => {
            const selected = section.sectionId === activeSection?.sectionId;
            return (
              <button
                key={section.sectionId}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setSectionTabId(section.sectionId)}
                className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
                  selected
                    ? "border-[#0070ba] bg-[#0070ba] text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {section.sectionName?.trim() || "Section"}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-auto p-4 md:p-6">
        {activeSection ? (
          <OfficeSectionItemsWithVersions
            section={activeSection}
            scrollClassName=""
            onOpenIssueNavigate={onOpenIssueNavigate}
          />
        ) : (
          <p className="text-sm text-slate-500">No sections/items.</p>
        )}
      </div>
    </div>
  );
}
