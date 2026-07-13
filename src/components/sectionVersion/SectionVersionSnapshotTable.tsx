"use client";

import { officeItemTableSticky } from "@/app/office/jobs/_constants/officeItemTableSticky";
import { kioskItemTableSticky } from "@/app/kiosk/steps/_constants/kioskItemTableSticky";
import {
  formatJobSectionFieldHeaderLabel,
  getJobSectionFieldKeys,
  getJobSectionFieldSchemaByKey,
} from "@/app/office/jobs/[jobId]/_components/jobDetailShared";
import {
  formatItemWorkListCellValue,
  getFieldLabelForWorkList,
  getItemCellValueForWorkList,
  buildFieldSchemaByKey,
  discoverItemFieldKeys,
} from "@/lib/kiosk/itemWorkList";
import type { ItemDetailDto, SectionDetailDto } from "@/types/job";
import type { KioskFieldSchemaItem } from "@/types/kioskSteps";
import type {
  SectionVersionSnapshotItem,
  SectionVersionSnapshotResponse,
} from "@/types/sectionVersion";

function toPseudoItem(
  item: SectionVersionSnapshotItem,
  sectionId: number
): ItemDetailDto {
  return {
    itemId: item.itemId,
    sectionId,
    itemData: item.itemData ?? {},
    itemDisplayData: item.itemDisplayData,
    createdAt: "",
    updatedAt: "",
  };
}

function toPseudoSection(
  snapshot: SectionVersionSnapshotResponse
): SectionDetailDto {
  return {
    sectionId: snapshot.sectionId,
    jobId: 0,
    templateId: 0,
    sectionName: "",
    fieldsSchema: snapshot.fieldsSchema,
    createdAt: "",
    updatedAt: "",
    items: snapshot.items.map((item) => toPseudoItem(item, snapshot.sectionId)),
  };
}

export function SectionVersionSnapshotTable({
  snapshot,
  scrollClassName = "max-h-[min(65vh,800px)] overflow-auto",
  density = "office",
}: {
  snapshot: SectionVersionSnapshotResponse;
  scrollClassName?: string;
  density?: "office" | "kiosk";
}) {
  const isKiosk = density === "kiosk";
  const items = [...snapshot.items].sort((a, b) => a.itemId - b.itemId);

  let fieldKeys: string[];
  let headerLabel: (key: string) => string;

  if (isKiosk) {
    const schema = (snapshot.fieldsSchema ?? null) as
      | KioskFieldSchemaItem[]
      | null;
    const pseudoItems = items.map((item) =>
      toPseudoItem(item, snapshot.sectionId)
    );
    fieldKeys = discoverItemFieldKeys({
      items: pseudoItems,
      fieldsSchema: schema,
    });
    const schemaByKey = buildFieldSchemaByKey(schema);
    headerLabel = (key) => getFieldLabelForWorkList(key, schemaByKey);
  } else {
    const section = toPseudoSection(snapshot);
    fieldKeys = getJobSectionFieldKeys(section);
    const fieldsSchemaByKey = getJobSectionFieldSchemaByKey(section);
    headerLabel = (key) =>
      formatJobSectionFieldHeaderLabel(fieldsSchemaByKey.get(key), key);
  }

  const sticky = isKiosk ? kioskItemTableSticky : officeItemTableSticky;
  const textClass = isKiosk ? "text-sm" : "text-xs";
  const thPad = isKiosk ? "px-3 py-2" : "px-2 py-1.5";
  const tdPad = isKiosk ? "px-3 py-2" : "px-2 py-1 text-[11px]";
  const border = isKiosk
    ? "border-b border-r border-slate-200"
    : "border-b-2 border-r-2 border-slate-300";
  const theadBg = isKiosk ? "bg-slate-50" : "bg-slate-200";
  const tableBorder = isKiosk ? "" : "border-2 border-slate-300";

  const table = (
    <table
      className={`w-full min-w-[480px] border-collapse text-left ${textClass} ${tableBorder}`}
    >
      <thead className={theadBg}>
        <tr>
          <th
            className={`${border} ${thPad} font-semibold text-slate-700 ${sticky.rowIndexHeader}`}
          >
            #
          </th>
          {fieldKeys.map((key) => (
            <th
              key={key}
              className={`${border} ${thPad} font-semibold text-slate-700 last:border-r-0 ${sticky.headerCell}`}
            >
              {headerLabel(key)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {items.map((item, index) => {
          const pseudo = toPseudoItem(item, snapshot.sectionId);
          return (
            <tr key={item.itemId}>
              <td
                className={`${border} ${tdPad} tabular-nums text-slate-700 ${sticky.rowIndexCell}`}
              >
                {index + 1}
              </td>
              {fieldKeys.map((key) => (
                <td
                  key={key}
                  className={`${border} ${tdPad} text-slate-900 last:border-r-0`}
                >
                  {formatItemWorkListCellValue(
                    getItemCellValueForWorkList(pseudo, key)
                  )}
                </td>
              ))}
            </tr>
          );
        })}
        {items.length === 0 ? (
          <tr>
            <td
              colSpan={Math.max(1, 1 + fieldKeys.length)}
              className="border-b border-slate-200 px-3 py-3 text-slate-500"
            >
              No items in this version.
            </td>
          </tr>
        ) : null}
      </tbody>
    </table>
  );

  if (scrollClassName) {
    return <div className={scrollClassName}>{table}</div>;
  }

  return table;
}
