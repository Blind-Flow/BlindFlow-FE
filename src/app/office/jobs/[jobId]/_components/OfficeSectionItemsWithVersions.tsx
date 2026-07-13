"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

import { OfficeJobSectionItemsTable } from "./OfficeJobSectionItemsTable";
import { SectionVersionCompareModal } from "@/components/sectionVersion/SectionVersionCompareModal";
import { SectionVersionSelect } from "@/components/sectionVersion/SectionVersionSelect";
import { SectionVersionSnapshotTable } from "@/components/sectionVersion/SectionVersionSnapshotTable";
import {
  getOfficeSectionVersionDiff,
  getOfficeSectionVersionSnapshot,
  getOfficeSectionVersions,
} from "@/lib/api/officeSectionVersions";
import { OfficeApiError } from "@/lib/api/office";
import type { SectionDetailDto } from "@/types/job";
import type {
  SectionVersionListItem,
  SectionVersionSnapshotResponse,
} from "@/types/sectionVersion";

export function OfficeSectionItemsWithVersions({
  section,
  scrollClassName,
  onOpenIssueNavigate,
}: {
  section: SectionDetailDto;
  scrollClassName?: string;
  onOpenIssueNavigate?: () => void;
}) {
  const [versions, setVersions] = useState<SectionVersionListItem[]>([]);
  const [versionsLoading, setVersionsLoading] = useState(true);
  const [versionsError, setVersionsError] = useState<string | null>(null);

  const [selectedVersionId, setSelectedVersionId] = useState<number | null>(
    null
  );
  const [snapshot, setSnapshot] =
    useState<SectionVersionSnapshotResponse | null>(null);
  const [snapshotLoading, setSnapshotLoading] = useState(false);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);

  const [compareOpen, setCompareOpen] = useState(false);

  const loadVersions = useCallback(async () => {
    setVersionsLoading(true);
    setVersionsError(null);
    try {
      const res = await getOfficeSectionVersions(section.sectionId);
      const list = [...(res.versions ?? [])].sort(
        (a, b) => a.versionNumber - b.versionNumber
      );
      setVersions(list);
      const current =
        list.find((v) => v.isCurrent) ?? list[list.length - 1] ?? null;
      setSelectedVersionId(current?.sectionVersionId ?? null);
      if (list.length === 0) {
        setSnapshot(null);
      }
    } catch (e) {
      setVersions([]);
      setSelectedVersionId(null);
      setSnapshot(null);
      if (e instanceof OfficeApiError) {
        setVersionsError(e.message || "Failed to load versions.");
      } else {
        setVersionsError(
          e instanceof Error ? e.message : "Failed to load versions."
        );
      }
    } finally {
      setVersionsLoading(false);
    }
  }, [section.sectionId]);

  useEffect(() => {
    void loadVersions();
  }, [loadVersions]);

  useEffect(() => {
    if (selectedVersionId == null) {
      setSnapshot(null);
      setSnapshotError(null);
      setSnapshotLoading(false);
      return;
    }

    let cancelled = false;
    setSnapshotLoading(true);
    setSnapshotError(null);
    void getOfficeSectionVersionSnapshot(section.sectionId, selectedVersionId)
      .then((res) => {
        if (cancelled) return;
        setSnapshot(res);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setSnapshot(null);
        if (e instanceof OfficeApiError) {
          setSnapshotError(e.message || "Failed to load version snapshot.");
          return;
        }
        setSnapshotError(
          e instanceof Error ? e.message : "Failed to load version snapshot."
        );
      })
      .finally(() => {
        if (!cancelled) setSnapshotLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [section.sectionId, selectedVersionId]);

  const fetchDiff = useCallback(
    (args: { fromVersionId: number; toVersionId: number }) =>
      getOfficeSectionVersionDiff({
        sectionId: section.sectionId,
        fromVersionId: args.fromVersionId,
        toVersionId: args.toVersionId,
      }),
    [section.sectionId]
  );

  const selected = versions.find(
    (v) => v.sectionVersionId === selectedVersionId
  );
  const hasVersions = versions.length > 0;
  const showLiveFallback = !versionsLoading && !hasVersions && !versionsError;

  return (
    <div className="space-y-2">
      <div className="relative z-30 flex flex-wrap items-end justify-between gap-2">
        <SectionVersionSelect
          versions={versions}
          selectedVersionId={selectedVersionId}
          onSelectVersion={setSelectedVersionId}
          onCompare={() => setCompareOpen(true)}
          loading={versionsLoading}
          disabled={Boolean(versionsError)}
        />
        {selected ? (
          <p className="pb-1.5 text-[10px] text-slate-500">
            {selected.isCurrent
              ? "Last saved snapshot (not unsaved edits)"
              : `Viewing saved v${selected.versionNumber}`}
          </p>
        ) : showLiveFallback ? (
          <p className="pb-1.5 text-[10px] text-slate-500">
            No saved versions yet — showing live items
          </p>
        ) : null}
      </div>

      <div className="relative z-0">
        {versionsError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {versionsError}
          </div>
        ) : null}
        {snapshotError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {snapshotError}
          </div>
        ) : null}

        {versionsLoading || snapshotLoading ? (
          <div className="flex items-center gap-2 py-4 text-xs text-slate-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            {versionsLoading ? "Loading versions…" : "Loading snapshot…"}
          </div>
        ) : snapshot ? (
          <SectionVersionSnapshotTable
            snapshot={snapshot}
            scrollClassName={scrollClassName}
          />
        ) : showLiveFallback ? (
          <OfficeJobSectionItemsTable
            section={section}
            scrollClassName={scrollClassName}
            onOpenIssueNavigate={onOpenIssueNavigate}
          />
        ) : null}
      </div>

      <SectionVersionCompareModal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        sectionName={section.sectionName}
        versions={versions}
        initialFromVersionId={
          selectedVersionId != null && versions.length >= 2
            ? (() => {
                const idx = versions.findIndex(
                  (v) => v.sectionVersionId === selectedVersionId
                );
                if (idx > 0) return versions[idx - 1].sectionVersionId;
                return versions[0]?.sectionVersionId ?? null;
              })()
            : null
        }
        initialToVersionId={selectedVersionId}
        fetchDiff={fetchDiff}
      />
    </div>
  );
}
