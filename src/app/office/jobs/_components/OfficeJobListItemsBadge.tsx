/**
 * Review Queue용: bay에 배치된 아이템 개수 vs job 전체 아이템 개수.
 * 일치하면 초록, 불일치하면 호박색 경고 — 승인 자체를 막지는 않고 시각적 확인용.
 */
export function OfficeJobListItemsBadge({
  itemsPlaced,
  itemsTotal,
}: {
  itemsPlaced: number | undefined;
  itemsTotal: number | undefined;
}) {
  const total = itemsTotal ?? 0;
  const placed = itemsPlaced ?? 0;

  if (!Number.isFinite(total) || total <= 0) {
    return (
      <span
        className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium tabular-nums text-slate-400"
        title="Item count unavailable"
      >
        N/A
      </span>
    );
  }

  const isComplete = placed === total;
  const colorClass = isComplete
    ? "bg-emerald-100 text-emerald-900"
    : "bg-amber-100 text-amber-900";
  const label = isComplete
    ? `All ${total} items placed in bay`
    : `${placed} of ${total} items placed in bay`;

  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums ${colorClass}`}
      title={label}
      aria-label={label}
    >
      {placed} / {total}
    </span>
  );
}
