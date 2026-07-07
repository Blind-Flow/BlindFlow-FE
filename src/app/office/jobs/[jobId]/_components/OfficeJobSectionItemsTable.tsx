"use client";

import { officeItemTableSticky } from "@/app/office/jobs/_constants/officeItemTableSticky";
import { JobItemOpenIssueFlag } from "@/components/issues/JobItemOpenIssueFlag";
import {
  formatJobItemCellText,
  formatJobSectionFieldHeaderLabel,
  getJobSectionFieldKeys,
  getJobSectionFieldSchemaByKey,
} from "./jobDetailShared";
import type { SectionDetailDto } from "@/types/job";

export function OfficeJobSectionItemsTable({
  section,
  scrollClassName = "max-h-[min(65vh,800px)] overflow-auto",
  onOpenIssueNavigate,
}: {
  section: SectionDetailDto;
  /** Omit or pass empty string when the parent already scrolls (e.g. fullscreen modal). */
  scrollClassName?: string;
  /** Optional — e.g. switch to job Issues tab when flag is clicked. */
  onOpenIssueNavigate?: () => void;
}) {
  const fieldKeys = getJobSectionFieldKeys(section);
  const fieldsSchemaByKey = getJobSectionFieldSchemaByKey(section);

  const table = (
    <table className="w-full min-w-[480px] border-2 border-slate-300 text-left text-xs border-collapse">
      <thead className="bg-slate-200">
        <tr>
          <th
            className={`border-b-2 border-r-2 border-slate-300 px-2 py-1.5 font-medium text-slate-700 ${officeItemTableSticky.rowIndexHeader}`}
          >
            #
          </th>
          {fieldKeys.map((key) => (
            <th
              key={key}
              className={`border-b-2 border-r-2 border-slate-300 px-2 py-1.5 font-medium text-slate-700 ${officeItemTableSticky.headerCell}`}
            >
              {formatJobSectionFieldHeaderLabel(fieldsSchemaByKey.get(key), key)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {section.items.map((item, index) => (
          <tr key={item.itemId}>
            <td
              className={`border-b border-r-2 border-slate-300 px-2 py-1 text-[11px] text-slate-700 ${officeItemTableSticky.rowIndexCell}`}
            >
              <div className="flex items-center gap-1">
                <span className="tabular-nums">{index + 1}</span>
                {item.hasOpenIssue ? (
                  <JobItemOpenIssueFlag
                    itemOrdinal={index + 1}
                    onNavigate={onOpenIssueNavigate}
                  />
                ) : null}
              </div>
            </td>
            {fieldKeys.map((key) => (
              <td
                key={key}
                className="border-b border-r-2 border-slate-300 px-2 py-1 text-[11px] text-slate-900"
              >
                {formatJobItemCellText(item, key)}
              </td>
            ))}
          </tr>
        ))}
        {section.items.length === 0 && (
          <tr>
            <td
              colSpan={Math.max(1, 1 + fieldKeys.length)}
              className="border-b border-slate-200 px-2 py-2 text-[11px] text-slate-400"
            >
              No items.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );

  if (scrollClassName) {
    return <div className={scrollClassName}>{table}</div>;
  }

  return table;
}
