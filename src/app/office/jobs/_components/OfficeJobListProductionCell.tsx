function clampOfficeListProgressPercent(raw: number): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return 0;
  return Math.min(100, Math.max(0, Math.round(raw)));
}

/**
 * 오피스 Job 목록 테이블용: 세로 공간을 거의 늘리지 않고 % + 얇은 바만 표시.
 */
export function OfficeJobListProductionCell({
  percent,
}: {
  percent: number | undefined;
}) {
  const p = clampOfficeListProgressPercent(percent ?? 0);
  return (
    <div className="w-[4.25rem] shrink-0">
      <div className="text-right text-xs font-semibold tabular-nums text-slate-700">
        {p}%
      </div>
      <div
        className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-valuenow={p}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Production ${p}%`}
      >
        <div
          className="h-full rounded-full bg-[#0070ba]"
          style={{ width: `${p}%` }}
        />
      </div>
    </div>
  );
}
