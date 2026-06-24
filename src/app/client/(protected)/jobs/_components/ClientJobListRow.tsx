"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { ClientJobListItem } from "@/types/clientJob";
import { ClientJobProductionProgressBar } from "./ClientJobProductionProgress";

function formatListDateTimeLabel(iso: string | null | undefined): string {
  if (iso == null || iso === "") return "—";
  return iso.replace("T", " ").replace(/\.\d{3}Z?$/, "").slice(0, 16);
}

export function ClientJobListRow({
  job,
  href,
  phaseLabel,
  phaseBadgeClassName = "bg-slate-100 text-slate-700",
  showRemakeBadge = false,
  secondLine,
  secondLineRight,
  secondLineRightClassName = "w-[5.5rem] shrink-0",
  bulkSelect,
}: {
  job: ClientJobListItem;
  href: string;
  phaseLabel: string;
  phaseBadgeClassName?: string;
  showRemakeBadge?: boolean;
  /** 기본 2줄(Ordered + right) 대신 전체 2줄 영역을 대체 */
  secondLine?: ReactNode;
  secondLineRight?: ReactNode;
  secondLineRightClassName?: string;
  bulkSelect?: {
    checked: boolean;
    disabled: boolean;
    disabledTitle?: string;
    onToggle: () => void;
  };
}) {
  const cardClass = `block min-h-[56px] rounded-xl bg-white px-3 py-2.5 shadow-sm ring-1 ring-slate-100 transition-shadow active:bg-slate-50 ${
    bulkSelect?.checked ? "ring-2 ring-[#0070ba]" : ""
  }`;

  const inner = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-sm font-semibold text-slate-900">
          <span>{job.jobNo}</span>
          <span className="font-normal text-slate-400"> · </span>
          <span className="font-medium text-slate-600">{job.orderNo}</span>
        </p>
        <div className="flex shrink-0 items-center gap-1">
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${phaseBadgeClassName}`}
          >
            {phaseLabel}
          </span>
          {showRemakeBadge ? (
            <span className="inline-flex rounded-full bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-violet-800">
              Remake
            </span>
          ) : null}
        </div>
      </div>
      {secondLine != null ? (
        <div className="mt-1.5">{secondLine}</div>
      ) : (
        <div className="mt-1.5 grid grid-cols-[1fr_auto] items-center gap-2">
          <p className="min-w-0 truncate text-xs text-slate-500">
            <span className="text-slate-400">Ordered </span>
            {formatListDateTimeLabel(job.orderAt)}
          </p>
          {secondLineRight != null ? (
            <div className={secondLineRightClassName}>{secondLineRight}</div>
          ) : null}
        </div>
      )}
    </>
  );

  if (bulkSelect) {
    return (
      <div className="flex items-stretch gap-1">
        <div className="flex items-center pl-1">
          <input
            type="checkbox"
            checked={bulkSelect.checked}
            disabled={bulkSelect.disabled}
            title={bulkSelect.disabled ? bulkSelect.disabledTitle : undefined}
            onChange={(e) => {
              e.stopPropagation();
              bulkSelect.onToggle();
            }}
            onClick={(e) => e.stopPropagation()}
            className="h-4 w-4 rounded border-slate-300 text-[#0070ba] focus:ring-[#0070ba] disabled:opacity-40"
            aria-label={`Select ${job.jobNo} for bulk pickup proposal`}
          />
        </div>
        <Link href={href} className={`min-w-0 flex-1 ${cardClass}`}>
          {inner}
        </Link>
      </div>
    );
  }

  return (
    <Link href={href} className={cardClass}>
      {inner}
    </Link>
  );
}

export function ClientJobListRowProgress({
  percent,
}: {
  percent: number;
}) {
  return (
    <ClientJobProductionProgressBar percent={percent} inline />
  );
}
