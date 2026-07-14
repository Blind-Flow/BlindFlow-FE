"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";

import { SectionVersionCompareModal } from "@/components/sectionVersion/SectionVersionCompareModal";
import { SectionVersionSelect } from "@/components/sectionVersion/SectionVersionSelect";
import { SectionVersionSnapshotTable } from "@/components/sectionVersion/SectionVersionSnapshotTable";
import {
  getKioskSectionVersionDiff,
  getKioskSectionVersionSnapshot,
  getKioskSectionVersions,
} from "@/lib/api/kioskSteps";
import { KioskApiError } from "@/lib/api/kioskFetcher";
import type {
  SectionVersionListItem,
  SectionVersionSnapshotResponse,
} from "@/types/sectionVersion";

/**
 * Section Version controls for kiosk Item specifications.
 * - Current (or no versions): keep live work table (ack-diff + work-list columns).
 * - Past version: swap to read-only snapshot.
 * - Compare…: modal diff only (separate from baseline/ack banner).
 */
export function KioskItemSpecWithVersions({
  sectionId,
  sectionName,
  liveTable,
  resetToCurrentToken = 0,
}: {
  sectionId: number;
  sectionName: string | null | undefined;
  liveTable: ReactNode;
  /** Bump to force selection back to the current (live) version */
  resetToCurrentToken?: number;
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
      const res = await getKioskSectionVersions(sectionId);
      const list = [...(res.versions ?? [])].sort(
        (a, b) => a.versionNumber - b.versionNumber
      );
      setVersions(list);
      const current =
        list.find((v) => v.isCurrent) ?? list[list.length - 1] ?? null;
      setSelectedVersionId(current?.sectionVersionId ?? null);
      if (list.length === 0) setSnapshot(null);
    } catch (e) {
      setVersions([]);
      setSelectedVersionId(null);
      setSnapshot(null);
      setVersionsError(
        e instanceof KioskApiError
          ? e.message || "Failed to load versions."
          : e instanceof Error
            ? e.message
            : "Failed to load versions."
      );
    } finally {
      setVersionsLoading(false);
    }
  }, [sectionId]);

  useEffect(() => {
    void loadVersions();
  }, [loadVersions]);

  useEffect(() => {
    if (resetToCurrentToken <= 0 || versions.length === 0) return;
    const current =
      versions.find((v) => v.isCurrent) ?? versions[versions.length - 1] ?? null;
    setSelectedVersionId(current?.sectionVersionId ?? null);
  }, [resetToCurrentToken, versions]);

  const selected = versions.find(
    (v) => v.sectionVersionId === selectedVersionId
  );
  const viewingPastSnapshot = selected != null && !selected.isCurrent;

  useEffect(() => {
    if (!viewingPastSnapshot || selectedVersionId == null) {
      setSnapshot(null);
      setSnapshotError(null);
      setSnapshotLoading(false);
      return;
    }

    let cancelled = false;
    setSnapshotLoading(true);
    setSnapshotError(null);
    void getKioskSectionVersionSnapshot(sectionId, selectedVersionId)
      .then((res) => {
        if (!cancelled) setSnapshot(res);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setSnapshot(null);
        setSnapshotError(
          e instanceof KioskApiError
            ? e.message || "Failed to load version snapshot."
            : e instanceof Error
              ? e.message
              : "Failed to load version snapshot."
        );
      })
      .finally(() => {
        if (!cancelled) setSnapshotLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sectionId, selectedVersionId, viewingPastSnapshot]);

  const fetchDiff = useCallback(
    (args: { fromVersionId: number; toVersionId: number }) =>
      getKioskSectionVersionDiff({
        sectionId,
        fromVersionId: args.fromVersionId,
        toVersionId: args.toVersionId,
      }),
    [sectionId]
  );

  const initialFromVersionId = useMemo(() => {
    if (selectedVersionId == null || versions.length < 2) return null;
    const idx = versions.findIndex(
      (v) => v.sectionVersionId === selectedVersionId
    );
    if (idx > 0) return versions[idx - 1].sectionVersionId;
    return versions[0]?.sectionVersionId ?? null;
  }, [selectedVersionId, versions]);

  return (
    <div className="space-y-3">
      <div className="relative z-20 flex flex-wrap items-end justify-between gap-2">
        <SectionVersionSelect
          versions={versions}
          selectedVersionId={selectedVersionId}
          onSelectVersion={setSelectedVersionId}
          onCompare={() => setCompareOpen(true)}
          loading={versionsLoading}
          disabled={Boolean(versionsError)}
          density="kiosk"
        />
        {selected ? (
          <p className="pb-1.5 text-xs text-slate-500 md:text-sm">
            {selected.isCurrent
              ? "Current = live work view (last saved on server)"
              : `Viewing saved v${selected.versionNumber}`}
          </p>
        ) : !versionsLoading && versions.length === 0 && !versionsError ? (
          <p className="pb-1.5 text-xs text-slate-500 md:text-sm">
            No saved versions yet — showing live items
          </p>
        ) : null}
      </div>

      {versionsError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {versionsError}
        </div>
      ) : null}
      {snapshotError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {snapshotError}
        </div>
      ) : null}

      <div className="relative z-0">
        {versionsLoading || (viewingPastSnapshot && snapshotLoading) ? (
          <div className="flex items-center gap-2 py-4 text-sm text-slate-500 md:text-base">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            {versionsLoading ? "Loading versions…" : "Loading snapshot…"}
          </div>
        ) : viewingPastSnapshot && snapshot ? (
          <div className="rounded-lg border border-slate-200">
            <div className="border-b border-slate-200 bg-amber-50 px-3 py-2 text-xs text-amber-950 md:text-sm">
              Read-only saved snapshot — work list columns and live change
              highlights are hidden.
            </div>
            <SectionVersionSnapshotTable
              snapshot={snapshot}
              density="kiosk"
              scrollClassName="max-h-[min(65vh,800px)] overflow-auto"
            />
          </div>
        ) : (
          liveTable
        )}
      </div>

      <SectionVersionCompareModal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        sectionName={sectionName}
        versions={versions}
        initialFromVersionId={initialFromVersionId}
        initialToVersionId={selectedVersionId}
        fetchDiff={fetchDiff}
        density="kiosk"
      />
    </div>
  );
}
