"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { useOfficeCategoryModal } from "./OfficeCategoryModalContext";
import { useOfficeFabricModal } from "./OfficeFabricModalContext";

export function OfficeJobsMenu() {
  const [menuOpen, setMenuOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const { openManageCategories } = useOfficeCategoryModal();
  const { openManageFabrics } = useOfficeFabricModal();

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const el = rootRef.current;
      if (el && !el.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [menuOpen]);

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#0070ba]"
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        onClick={() => setMenuOpen((v) => !v)}
      >
        Jobs
        <ChevronDown
          className={`h-4 w-4 transition-transform ${menuOpen ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      {menuOpen && (
        <div
          className="absolute left-0 z-50 mt-1 min-w-[11rem] rounded-lg border border-slate-200 bg-white py-1 shadow-lg md:left-auto md:right-0"
          role="menu"
        >
          <Link
            href="/office/jobs"
            role="menuitem"
            className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-[#0070ba]"
            onClick={() => setMenuOpen(false)}
          >
            Active jobs
          </Link>
          <Link
            href="/office/jobs/archive"
            role="menuitem"
            className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-[#0070ba]"
            onClick={() => setMenuOpen(false)}
          >
            Archive
          </Link>
          <Link
            href="/office/jobs/new"
            role="menuitem"
            className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-[#0070ba]"
            onClick={() => setMenuOpen(false)}
          >
            New job
          </Link>
          <button
            type="button"
            role="menuitem"
            className="block w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 hover:text-[#0070ba]"
            onClick={() => {
              setMenuOpen(false);
              openManageCategories();
            }}
          >
            Manage categories
          </button>
          <button
            type="button"
            role="menuitem"
            className="block w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 hover:text-[#0070ba]"
            onClick={() => {
              setMenuOpen(false);
              openManageFabrics();
            }}
          >
            Manage fabrics
          </button>
        </div>
      )}
    </div>
  );
}
