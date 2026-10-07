"use client";

import { useEffect, useRef, useState } from "react";
import { HelpCircle } from "lucide-react";

// BE FactoryStatusExcelParser / ExcelRowColorClassifier 규칙을 Office용으로 요약한 것.
// 규칙이 바뀌면 이 날짜와 내용을 같이 갱신한다 (근거: BE docs/factory-status-check-client-view.md)
const RULES_UPDATED_AT = "3 Oct 2026";

const COLOR_RULES: { label: string; swatches: string[]; note: string }[] = [
  {
    label: "Ready (pickup)",
    swatches: ["#92D050", "#00B050", "#F2AA84"],
    note: "Light green, green, peach",
  },
  {
    label: "In progress",
    swatches: ["#FFFFFF", "#00B0F0"],
    note: "No colour, or light blue only",
  },
  {
    label: "Hold / Cancelled",
    swatches: ["#FF0000", "#FFC000", "#C04F15"],
    note: "Red, orange, brown",
  },
  {
    label: "Unknown",
    swatches: [],
    note: "Any other colour, or cells mixing different statuses",
  },
];

export function FactoryStatusParsingRulesPopover() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handle = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handle);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handle);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Show excel parsing rules"
        aria-expanded={open}
        className="rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        <HelpCircle className="h-4 w-4" aria-hidden />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Excel parsing rules"
          className="absolute left-0 top-full z-20 mt-2 w-[24rem] max-w-[calc(100vw-2rem)] rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-600 shadow-lg"
        >
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-sm font-semibold text-slate-900">
              Excel parsing rules
            </p>
            <p className="shrink-0 text-[11px] text-slate-400">
              Updated {RULES_UPDATED_AT}
            </p>
          </div>

          <section className="mt-3">
            <p className="font-medium text-slate-800">Required</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              <li>Both WIP and Picked up sheets.</li>
              <li>
                Row 3, columns A–D: DATE / JOB# / # / DETAILS (both sheets).
              </li>
              <li>Picked up sheet: column T must be PICKED UP &gt; DATE.</li>
            </ul>
          </section>

          <section className="mt-3">
            <p className="font-medium text-slate-800">
              WIP status — cell colour in columns A–D
            </p>
            <ul className="mt-1 space-y-1">
              {COLOR_RULES.map((rule) => (
                <li key={rule.label} className="flex items-center gap-2">
                  <span className="flex w-14 shrink-0 gap-0.5">
                    {rule.swatches.map((hex) => (
                      <span
                        key={hex}
                        className="h-3 w-3 rounded-sm ring-1 ring-slate-300"
                        style={{ backgroundColor: hex }}
                        aria-hidden
                      />
                    ))}
                  </span>
                  <span className="w-28 shrink-0 font-medium text-slate-700">
                    {rule.label}
                  </span>
                  <span>{rule.note}</span>
                </li>
              ))}
            </ul>
            <p className="mt-1.5 text-slate-500">
              Light blue mixed with another colour is ignored. Close shades
              (e.g. dark red) count as the nearest colour above.
            </p>
          </section>

          <section className="mt-3">
            <p className="font-medium text-slate-800">Skipped rows</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              <li>Both sheets: JOB# or DETAILS is empty.</li>
              <li>WIP: # and DATE are both empty (memo / cash rows).</li>
              <li>
                Picked up: DATE is empty, or the pickup date (column T) is
                empty or not a date.
              </li>
            </ul>
          </section>

          <p className="mt-3 text-slate-400">
            Rows in the Picked up sheet are always shown as Picked up,
            regardless of colour.
          </p>
        </div>
      )}
    </div>
  );
}
