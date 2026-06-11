"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { computeCutMapHoverPanelPosition } from "@/lib/cuttingPlan/cuttingMapHoverPosition";

export type CuttingMapRectHoverState = {
  anchor: DOMRect;
  lines: string[];
};

export function CuttingMapRectHover({
  hover,
}: {
  hover: CuttingMapRectHoverState | null;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(
    null
  );
  const [mounted, setMounted] = useState(false);

  useLayoutEffect(() => {
    setMounted(true);
  }, []);

  useLayoutEffect(() => {
    if (!hover || !panelRef.current) {
      setPosition(null);
      return;
    }

    const panel = panelRef.current.getBoundingClientRect();
    setPosition(computeCutMapHoverPanelPosition(hover.anchor, panel));
  }, [hover]);

  if (!mounted || !hover || hover.lines.length === 0) {
    return null;
  }

  return createPortal(
    <div
      ref={panelRef}
      role="tooltip"
      className="pointer-events-none fixed z-[80] max-w-[200px] rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs leading-snug text-slate-800 shadow-md"
      style={{
        left: position?.left ?? -9999,
        top: position?.top ?? -9999,
        visibility: position ? "visible" : "hidden",
      }}
    >
      {hover.lines.map((line, index) => (
        <div
          key={`${line}-${index}`}
          className={index > 0 ? "mt-0.5 text-slate-600" : "font-medium text-slate-900"}
        >
          {line}
        </div>
      ))}
    </div>,
    document.body
  );
}
