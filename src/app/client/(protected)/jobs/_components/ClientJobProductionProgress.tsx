"use client";

export function clampClientProductionProgressPercent(raw: number): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return 0;
  return Math.min(100, Math.max(0, Math.round(raw)));
}

type ClientJobProductionProgressBarProps = {
  percent: number;
  /** 목록 행 등 컴팩트 UI */
  compact?: boolean;
  /** 목록 2줄 행 — 라벨 없이 얇은 바 + % */
  inline?: boolean;
  className?: string;
};

export function ClientJobProductionProgressBar({
  percent,
  compact = false,
  inline = false,
  className = "",
}: ClientJobProductionProgressBarProps) {
  const p = clampClientProductionProgressPercent(percent);

  if (inline) {
    return (
      <div
        className={`flex w-full items-center justify-between gap-1 ${className}`}
      >
        <div
          className="h-1 w-12 shrink-0 overflow-hidden rounded-full bg-slate-100"
          role="progressbar"
          aria-valuenow={p}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Production progress ${p} percent`}
        >
          <div
            className={`h-full rounded-full bg-[#0070ba] transition-[width] duration-300 ease-out ${p === 0 ? "min-w-0" : ""}`}
            style={{ width: `${p}%` }}
          />
        </div>
        <span className="w-9 shrink-0 text-right text-xs font-semibold tabular-nums text-slate-700">
          {p}%
        </span>
      </div>
    );
  }

  const barH = compact ? "h-1.5" : "h-2";
  const labelCls = compact
    ? "text-[11px] font-medium text-slate-500"
    : "text-xs font-medium text-slate-500";
  const pctCls = compact
    ? "text-xs font-semibold tabular-nums text-slate-900"
    : "text-sm font-semibold tabular-nums text-slate-900";

  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-2">
        <span className={labelCls}>Production progress</span>
        <span className={pctCls}>{p}%</span>
      </div>
      <div
        className={`mt-1.5 w-full overflow-hidden rounded-full bg-slate-100 ${barH}`}
        role="progressbar"
        aria-valuenow={p}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Production progress ${p} percent`}
      >
        <div
          className={`h-full rounded-full bg-[#0070ba] transition-[width] duration-300 ease-out ${p === 0 ? "min-w-0" : ""}`}
          style={{ width: `${p}%` }}
        />
      </div>
    </div>
  );
}
