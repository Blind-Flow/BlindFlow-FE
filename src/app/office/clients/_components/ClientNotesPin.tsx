"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Pin } from "lucide-react";

export function ClientNotesPin({
  remarks,
  clientId,
}: {
  remarks: string;
  clientId: number;
}) {
  const trimmed = remarks.trim();
  const popoverId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const clickOpenedRef = useRef(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open || !clickOpenedRef.current) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current?.contains(e.target as Node)) return;
      clickOpenedRef.current = false;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  if (!trimmed) return null;

  const handleClick = () => {
    const next = !open;
    clickOpenedRef.current = next;
    setOpen(next);
  };

  return (
    <div
      ref={containerRef}
      className="relative inline-flex"
      onMouseEnter={() => {
        if (!clickOpenedRef.current) setOpen(true);
      }}
      onMouseLeave={() => {
        if (!clickOpenedRef.current) setOpen(false);
      }}
    >
      <button
        type="button"
        aria-label="View client notes"
        aria-expanded={open}
        aria-controls={popoverId}
        onClick={handleClick}
        className="inline-flex items-center justify-center rounded p-0.5 text-amber-600 hover:bg-amber-50 hover:text-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
      >
        <Pin className="h-3.5 w-3.5 fill-current" aria-hidden />
      </button>
      {open ? (
        <div
          id={popoverId}
          role="tooltip"
          className="absolute left-0 top-full z-50 mt-1 w-72 max-w-[min(18rem,calc(100vw-2rem))] rounded-lg border border-amber-200 bg-white p-3 shadow-lg"
        >
          <p className="text-xs font-medium text-amber-900">Client notes</p>
          <div className="mt-1.5 max-h-40 overflow-y-auto whitespace-pre-wrap text-sm text-slate-800">
            {trimmed}
          </div>
          <Link
            href={`/office/clients/${clientId}/edit`}
            className="mt-2 inline-block text-xs font-medium text-[#0070ba] hover:underline"
          >
            Edit client notes
          </Link>
        </div>
      ) : null}
    </div>
  );
}
