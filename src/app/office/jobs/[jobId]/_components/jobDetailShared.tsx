"use client";

import { Loader2, CheckCircle2, Circle, Pause } from "lucide-react";
import type {
  FieldSchemaItem,
  ItemDetailDto,
  SectionDetailDto,
  StepDetailDto,
  JobStepsSectionDto,
} from "@/types/job";
import {
  formatFieldHeaderLabelUppercase,
  isItemDataKeyCoveredBySchemaFieldKeys,
  itemDataValueForFieldKey,
} from "@/lib/cuttingPlan/itemDataFieldAccess";

/** Section 스텝 카드·타임라인용 상태 표시 (StepDetailDto.status 대문자) */
export function officeSectionStepStatusStyle(status: string) {
  const u = status.toUpperCase();
  if (u === "COMPLETED") {
    return {
      label: "Completed",
      className: "bg-emerald-50 border-emerald-200 text-emerald-800",
      Icon: CheckCircle2,
    };
  }
  if (u === "IN_PROGRESS") {
    return {
      label: "In progress",
      className: "bg-amber-50 border-amber-200 text-amber-800",
      Icon: Loader2,
    };
  }
  if (u === "HOLD") {
    return {
      label: "Hold",
      className: "bg-violet-50 border-violet-200 text-violet-900",
      Icon: Pause,
    };
  }
  if (u === "PENDING") {
    return {
      label: "Pending",
      className: "bg-slate-50 border-slate-200 text-slate-600",
      Icon: Circle,
    };
  }
  return {
    label: status?.trim() || "Unknown",
    className: "bg-slate-50 border-slate-200 text-slate-600",
    Icon: Circle,
  };
}

/** Section Steps 안에서 섹션이 2개 이상일 때만 표시 */
export function JobStepsSectionTabBar({
  sections,
  selectedSectionId,
  onSelect,
}: {
  sections: JobStepsSectionDto[];
  selectedSectionId: number | null;
  onSelect: (sectionId: number) => void;
}) {
  if (sections.length <= 1) return null;
  return (
    <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Sections">
      {sections.map((s) => {
        const selected = s.sectionId === selectedSectionId;
        return (
          <button
            key={s.sectionId}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onSelect(s.sectionId)}
            className={`rounded-lg border-2 px-3 py-1.5 text-xs font-medium transition-colors ${
              selected
                ? "border-[#0070ba] bg-[#0070ba] text-white"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {s.sectionName?.trim() ? s.sectionName.trim() : "Section"}
          </button>
        );
      })}
    </div>
  );
}

export function StepsTimeline({
  steps,
  formatDateTime,
  workstationNameById,
}: {
  steps: StepDetailDto[];
  formatDateTime: (iso: string | null) => string;
  /** 없으면 `workstationId` 숫자만 표시 */
  workstationNameById?: ReadonlyMap<number, string>;
}) {
  return (
    <ul className="relative grid grid-cols-1 gap-3 md:grid-cols-2">
      {steps.map((step) => {
        const { label, className, Icon } = officeSectionStepStatusStyle(step.status);
        return (
          <li
            key={step.stepId}
            className={`relative flex gap-3 rounded-lg border-2 p-3 ${className}`}
          >
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center"
              aria-hidden
            >
              {step.status.toUpperCase() === "IN_PROGRESS" ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Icon className="h-5 w-5" />
              )}
            </span>
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-medium">
                {step.stepName?.trim() ? step.stepName.trim() : step.status}
              </p>
              <div className="mt-1 grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs">
                <span className="text-slate-500">Status</span>
                <span>{label}</span>
                <span className="text-slate-500">Workstation</span>
                <span>
                  {workstationNameById?.get(step.workstationId) ??
                    (step.workstationId != null ? String(step.workstationId) : "—")}
                </span>
                <span className="text-slate-500">User</span>
                <span>{formatStepUserLabel(step)}</span>
                <span className="text-slate-500">Started</span>
                <span>{formatDateTime(step.startedAt)}</span>
                <span className="text-slate-500">Completed</span>
                <span>{formatDateTime(step.completedAt)}</span>
                <span className="text-slate-500">Items</span>
                <span>{formatStepItemsProgress(step)}</span>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function formatStepItemsProgress(step: StepDetailDto): string {
  if (step.itemsTotal <= 0) return "—";
  return `${step.itemsDone}/${step.itemsTotal}`;
}

export function formatStepUserLabel(step: StepDetailDto): string {
  const name =
    step.userName?.trim() ||
    step.user_name?.trim() ||
    (step.userId != null ? String(step.userId) : "");
  return name || "—";
}

export function normalizeFieldSchemaName(schema: FieldSchemaItem): string | null {
  return schema.name ?? schema.field_id ?? null;
}

/** UI column header — template label/name, uppercased (e.g. FABRIC NAME). */
export function formatJobSectionFieldHeaderLabel(
  schema: FieldSchemaItem | undefined,
  key: string
): string {
  return formatFieldHeaderLabelUppercase(
    schema?.label?.trim() || schema?.name?.trim(),
    key
  );
}

export function getJobSectionFieldKeys(section: SectionDetailDto): string[] {
  const discoveredFieldKeys = Array.from(
    new Set(
      section.items.flatMap((item) => Object.keys(item.itemData ?? {}))
    )
  ).filter((key) => key !== "workstationId");
  const fieldsSchema = section.fieldsSchema ?? [];
  const schemaOrderedKeys = fieldsSchema
    .map((schema) => ({
      key: normalizeFieldSchemaName(schema),
      order: schema.options?.order ?? Number.MAX_SAFE_INTEGER,
    }))
    .filter((entry): entry is { key: string; order: number } => entry.key !== null)
    .sort((a, b) => a.order - b.order)
    .map((entry) => entry.key);
  const extraKeys = discoveredFieldKeys.filter(
    (key) =>
      !schemaOrderedKeys.includes(key) &&
      !isItemDataKeyCoveredBySchemaFieldKeys(key, schemaOrderedKeys)
  );
  return [...schemaOrderedKeys, ...extraKeys];
}

export function getJobSectionFieldSchemaByKey(
  section: SectionDetailDto
): Map<string, FieldSchemaItem> {
  const fieldsSchema = section.fieldsSchema ?? [];
  return new Map(
    fieldsSchema
      .map((schema) => {
        const key = normalizeFieldSchemaName(schema);
        return key ? ([key, schema] as const) : null;
      })
      .filter((entry): entry is [string, FieldSchemaItem] => entry !== null)
  );
}

export function formatJobItemCellText(item: ItemDetailDto, key: string): string {
  const data = item.itemData ?? {};
  const value = itemDataValueForFieldKey(data, key);
  if (value == null || value === "") return "—";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}
