"use client";

import { useEffect, useMemo, useState } from "react";
import { getTemplateDetail } from "@/lib/api/templates";
import type { SectionDetailDto } from "@/types/job";

const EMPTY_SECTIONS: SectionDetailDto[] = [];
const templateCuttingTargetCache = new Map<number, boolean>();

export interface UseFabricCuttingSectionsResult {
  cuttingSections: SectionDetailDto[];
  hasCuttingSections: boolean;
  templatesLoading: boolean;
  templatesError: string | null;
}

function templateIdsKeyFromSections(sections: SectionDetailDto[]): string {
  if (sections.length === 0) return "";
  return [...new Set(sections.map((s) => s.templateId))]
    .sort((a, b) => a - b)
    .join(",");
}

function parseTemplateIdsKey(key: string): number[] {
  if (!key) return [];
  return key.split(",").map((id) => Number(id));
}

function mapsEqualTargetFlags(a: Map<number, boolean>, b: Map<number, boolean>): boolean {
  if (a.size !== b.size) return false;
  for (const [k, v] of a) {
    if (b.get(k) !== v) return false;
  }
  return true;
}

export function useFabricCuttingSections(
  sections: SectionDetailDto[] | undefined
): UseFabricCuttingSectionsResult {
  const sectionList = sections ?? EMPTY_SECTIONS;

  const templateIdsKey = useMemo(
    () => templateIdsKeyFromSections(sectionList),
    [sections]
  );

  const templateIds = useMemo(
    () => parseTemplateIdsKey(templateIdsKey),
    [templateIdsKey]
  );

  const [targetByTemplateId, setTargetByTemplateId] = useState<
    Map<number, boolean>
  >(() => new Map());
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [templatesError, setTemplatesError] = useState<string | null>(null);

  useEffect(() => {
    if (templateIdsKey === "") {
      setTargetByTemplateId((prev) => (prev.size === 0 ? prev : new Map()));
      setTemplatesError((prev) => (prev === null ? prev : null));
      setTemplatesLoading((prev) => (prev === false ? prev : false));
      return;
    }

    let cancelled = false;
    setTemplatesLoading((prev) => (prev ? prev : true));
    setTemplatesError((prev) => (prev === null ? prev : null));

    (async () => {
      const next = new Map<number, boolean>();
      try {
        await Promise.all(
          templateIds.map(async (templateId) => {
            if (templateCuttingTargetCache.has(templateId)) {
              next.set(
                templateId,
                templateCuttingTargetCache.get(templateId) === true
              );
              return;
            }
            const detail = await getTemplateDetail(templateId);
            const isTarget = detail.isFabricCuttingTarget === true;
            templateCuttingTargetCache.set(templateId, isTarget);
            next.set(templateId, isTarget);
          })
        );
        if (!cancelled) {
          setTargetByTemplateId((prev) =>
            mapsEqualTargetFlags(prev, next) ? prev : next
          );
        }
      } catch (err) {
        if (!cancelled) {
          setTargetByTemplateId((prev) => (prev.size === 0 ? prev : new Map()));
          setTemplatesError(
            err instanceof Error
              ? err.message
              : "Failed to load template settings."
          );
        }
      } finally {
        if (!cancelled) {
          setTemplatesLoading((prev) => (prev === false ? prev : false));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [templateIdsKey]);

  const cuttingSections = useMemo(
    () =>
      sectionList.filter(
        (s) => targetByTemplateId.get(s.templateId) === true
      ),
    [sectionList, targetByTemplateId]
  );

  return {
    cuttingSections,
    hasCuttingSections: cuttingSections.length > 0,
    templatesLoading,
    templatesError,
  };
}
