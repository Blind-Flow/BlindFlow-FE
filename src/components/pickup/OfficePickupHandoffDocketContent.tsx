"use client";

import {
  formatHandoffDocketBayTypeLabel,
  formatHandoffDocketDate,
  formatHandoffDocketDisplayText,
  formatHandoffDocketPickupTypeLabel,
  handoffDocketRowsShareSameClient,
  resolveHandoffDocketDeliveryDateDisplay,
} from "@/lib/office/formatHandoffDocketDisplay";
import type { BayAssignment } from "@/types/bayAssignment";
import type { OfficePickupHandoffDocketRow } from "@/types/officePickupSignature";

type DocketBodyRow = {
  row: OfficePickupHandoffDocketRow;
  assignment: BayAssignment | null;
  rowSpan: number;
  isFirstInJob: boolean;
  subRowKey: string;
};

function expandDocketRows(rows: OfficePickupHandoffDocketRow[]): DocketBodyRow[] {
  const expanded: DocketBodyRow[] = [];
  for (const row of rows) {
    const assignments = [...(row.assignments ?? [])].sort(
      (a, b) => a.assignmentId - b.assignmentId
    );
    const rowSpan = Math.max(1, assignments.length);
    if (assignments.length === 0) {
      expanded.push({
        row,
        assignment: null,
        rowSpan: 1,
        isFirstInJob: true,
        subRowKey: `${row.jobId}-${row.pickupId}-empty`,
      });
      continue;
    }
    assignments.forEach((assignment, index) => {
      expanded.push({
        row,
        assignment,
        rowSpan,
        isFirstInJob: index === 0,
        subRowKey: `${row.jobId}-${row.pickupId}-${assignment.assignmentId}`,
      });
    });
  }
  return expanded;
}

function HandoffDocketDeliveryDateCell({
  row,
}: {
  row: OfficePickupHandoffDocketRow;
}) {
  const { isConfirmed, displayDate } =
    resolveHandoffDocketDeliveryDateDisplay(row);

  return (
    <div className="min-w-[5rem]">
      {isConfirmed ? (
        <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
          Confirmed
        </span>
      ) : null}
      <span>{formatHandoffDocketDate(displayDate)}</span>
    </div>
  );
}

function HandoffDocketClientHeader({
  clientName,
}: {
  clientName: string | null;
}) {
  return (
    <dl className="mb-4 border-b border-slate-200 pb-4">
      <div>
        <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
          Customer
        </dt>
        <dd className="mt-0.5 text-sm font-medium text-slate-900">
          {formatHandoffDocketDisplayText(clientName)}
        </dd>
      </div>
    </dl>
  );
}

function HandoffDocketTable({
  rows,
  showClientColumns,
}: {
  rows: OfficePickupHandoffDocketRow[];
  showClientColumns: boolean;
}) {
  const bodyRows = expandDocketRows(rows);

  return (
    <div className="w-full overflow-x-auto rounded-lg border border-slate-200">
      <table className="w-full min-w-[56rem] divide-y divide-slate-200 text-left text-sm">
        <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-3 py-2">#</th>
            <th className="px-3 py-2">JOB N/O</th>
            {showClientColumns ? (
              <th className="px-3 py-2">Customer</th>
            ) : null}
            <th className="px-3 py-2">Order at</th>
            <th className="px-3 py-2">Type</th>
            <th className="px-3 py-2">Delivery date</th>
            <th className="px-3 py-2">Bay</th>
            <th className="px-3 py-2">Bay type</th>
            <th className="px-3 py-2">EA</th>
            <th className="px-3 py-2">Note</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white text-slate-900">
          {bodyRows.map((bodyRow) => (
            <tr key={bodyRow.subRowKey}>
              {bodyRow.isFirstInJob ? (
                <>
                  <td
                    rowSpan={bodyRow.rowSpan}
                    className="px-3 py-2 align-top font-medium"
                  >
                    {formatHandoffDocketDisplayText(bodyRow.row.jobNo)}
                  </td>
                  <td
                    rowSpan={bodyRow.rowSpan}
                    className="whitespace-nowrap px-3 py-2 align-top"
                  >
                    {formatHandoffDocketDisplayText(bodyRow.row.orderNo)}
                  </td>
                  {showClientColumns ? (
                    <td
                      rowSpan={bodyRow.rowSpan}
                      className="min-w-[10rem] px-3 py-2 align-top"
                    >
                      {formatHandoffDocketDisplayText(bodyRow.row.clientName)}
                    </td>
                  ) : null}
                  <td
                    rowSpan={bodyRow.rowSpan}
                    className="whitespace-nowrap px-3 py-2 align-top"
                  >
                    {formatHandoffDocketDate(bodyRow.row.orderAt)}
                  </td>
                  <td
                    rowSpan={bodyRow.rowSpan}
                    className="whitespace-nowrap px-3 py-2 align-top"
                  >
                    {formatHandoffDocketPickupTypeLabel(bodyRow.row.pickupType)}
                  </td>
                  <td
                    rowSpan={bodyRow.rowSpan}
                    className="whitespace-nowrap px-3 py-2 align-top"
                  >
                    <HandoffDocketDeliveryDateCell row={bodyRow.row} />
                  </td>
                </>
              ) : null}
              <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                {bodyRow.assignment != null
                  ? formatHandoffDocketDisplayText(bodyRow.assignment.bayNumber)
                  : "—"}
              </td>
              <td className="whitespace-nowrap px-3 py-2">
                {bodyRow.assignment != null
                  ? formatHandoffDocketBayTypeLabel(bodyRow.assignment.type)
                  : "—"}
              </td>
              <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                {bodyRow.assignment != null
                  ? formatHandoffDocketDisplayText(bodyRow.assignment.ea)
                  : "—"}
              </td>
              <td className="max-w-[14rem] px-3 py-2 whitespace-normal break-words">
                {bodyRow.assignment != null
                  ? formatHandoffDocketDisplayText(bodyRow.assignment.note)
                  : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export type OfficePickupHandoffDocketContentProps = {
  rows: OfficePickupHandoffDocketRow[];
  className?: string;
};

/** Handoff 모달 상단 — Pickup/Delivery Docket (단건·Batch 공통 테이블) */
export function OfficePickupHandoffDocketContent({
  rows,
  className,
}: OfficePickupHandoffDocketContentProps) {
  if (rows.length === 0) {
    return (
      <p className={`text-sm text-slate-500 ${className ?? ""}`.trim()}>
        No docket data.
      </p>
    );
  }

  const sharedClient = handoffDocketRowsShareSameClient(rows);
  const showClientHeader = sharedClient;
  const showClientColumns = !sharedClient;
  const headerRow = rows[0]!;

  const rootClassName = [
    "rounded-lg border border-slate-200 bg-slate-50/80 p-4",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section className={rootClassName} aria-label="Pickup/Delivery docket">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        Docket
      </h3>
      <div className="mt-3">
        {showClientHeader ? (
          <HandoffDocketClientHeader clientName={headerRow.clientName} />
        ) : null}
        <HandoffDocketTable
          rows={rows}
          showClientColumns={showClientColumns}
        />
      </div>
    </section>
  );
}
