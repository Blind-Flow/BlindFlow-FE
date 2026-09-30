"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ChevronRight,
  Cpu,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import {
  deactivateKioskDevice,
  getKioskDevices,
  rotateKioskDeviceToken,
} from "@/lib/api/kioskDevices";
import { deleteWorkstation, getWorkstations } from "@/lib/api/workstations";
import { isOfficeForbiddenError } from "@/lib/api/office";
import {
  allEquipmentAccordionKeys,
  filterActiveKioskDevices,
  filterEquipmentGroupsBySearch,
  groupEquipmentByWorkstation,
  UNASSIGNED_GROUP_KEY,
} from "@/lib/office/groupEquipmentByWorkstation";
import { OfficeEquipmentForbiddenNotice } from "@/app/office/_components/OfficeEquipmentForbiddenNotice";
import { KioskDeviceEditModal } from "@/app/office/kiosks/_components/KioskDeviceEditModal";
import { KioskRegisterTokenModal } from "@/app/office/kiosks/_components/KioskRegisterTokenModal";
import { KioskRotateTokenConfirmModal } from "@/app/office/kiosks/_components/KioskRotateTokenConfirmModal";
import { KioskDeleteConfirmModal } from "@/app/office/equipment/_components/KioskDeleteConfirmModal";
import { KioskRegisterModal } from "@/app/office/equipment/_components/KioskRegisterModal";
import { WorkstationDeleteConfirmModal } from "@/app/office/equipment/_components/WorkstationDeleteConfirmModal";
import { WorkstationFormModal } from "@/app/office/equipment/_components/WorkstationFormModal";
import type { KioskDeviceSummary } from "@/types/kioskDevice";
import type { WorkstationResponse } from "@/types/workstation";

export default function EquipmentPage() {
  const [workstations, setWorkstations] = useState<WorkstationResponse[]>([]);
  const [kiosks, setKiosks] = useState<KioskDeviceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [listBanner, setListBanner] = useState<string | null>(null);

  const [collapsedAccordionKeys, setCollapsedAccordionKeys] = useState<
    Set<string>
  >(() => new Set());
  const pendingCollapseInitRef = useRef(false);

  const [wsFormMode, setWsFormMode] = useState<"create" | "edit" | null>(null);
  const [editWorkstation, setEditWorkstation] =
    useState<WorkstationResponse | null>(null);
  const [registerWorkstation, setRegisterWorkstation] =
    useState<WorkstationResponse | null>(null);
  const [editDevice, setEditDevice] = useState<KioskDeviceSummary | null>(null);
  const [deleteKioskTarget, setDeleteKioskTarget] =
    useState<KioskDeviceSummary | null>(null);
  const [deleteKioskSubmitting, setDeleteKioskSubmitting] = useState(false);
  const [deleteWorkstationTarget, setDeleteWorkstationTarget] = useState<{
    workstation: WorkstationResponse;
    kioskDeviceCodes: string[];
  } | null>(null);
  const [deleteWorkstationSubmitting, setDeleteWorkstationSubmitting] =
    useState(false);
  const [rotateConfirmDevice, setRotateConfirmDevice] =
    useState<KioskDeviceSummary | null>(null);
  const [rotateSubmitting, setRotateSubmitting] = useState(false);
  const [tokenReveal, setTokenReveal] = useState<{
    deviceCode: string;
    rawDeviceToken: string;
    context: "register" | "rotate";
  } | null>(null);

  const activeKiosks = useMemo(
    () => filterActiveKioskDevices(kiosks),
    [kiosks],
  );

  const reload = useCallback(async () => {
    const [wsData, kioskData] = await Promise.all([
      getWorkstations(),
      getKioskDevices(),
    ]);
    const activeOnly = filterActiveKioskDevices(kioskData ?? []);
    setWorkstations(wsData ?? []);
    setKiosks(kioskData ?? []);
    setForbidden(false);

    if (pendingCollapseInitRef.current) {
      const groups = groupEquipmentByWorkstation(wsData ?? [], activeOnly);
      setCollapsedAccordionKeys(allEquipmentAccordionKeys(groups));
      pendingCollapseInitRef.current = false;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    pendingCollapseInitRef.current = true;
    setLoading(true);
    setError(null);
    setForbidden(false);

    Promise.all([getWorkstations(), getKioskDevices()])
      .then(([wsData, kioskData]) => {
        if (cancelled) return;
        const activeOnly = filterActiveKioskDevices(kioskData ?? []);
        setWorkstations(wsData ?? []);
        setKiosks(kioskData ?? []);
        const groups = groupEquipmentByWorkstation(wsData ?? [], activeOnly);
        setCollapsedAccordionKeys(allEquipmentAccordionKeys(groups));
        pendingCollapseInitRef.current = false;
      })
      .catch((err) => {
        if (cancelled) return;
        if (isOfficeForbiddenError(err)) {
          setForbidden(true);
          return;
        }
        setError(
          err instanceof Error ? err.message : "Failed to load equipment.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const groups = useMemo(
    () => groupEquipmentByWorkstation(workstations, activeKiosks),
    [workstations, activeKiosks],
  );

  const filteredGroups = useMemo(
    () => filterEquipmentGroupsBySearch(groups, searchQuery),
    [groups, searchQuery],
  );

  const searchActive = searchQuery.trim().length > 0;

  const toggleAccordionCollapsed = useCallback((key: string) => {
    setCollapsedAccordionKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const isAccordionExpanded = useCallback(
    (key: string) => {
      if (searchActive) return true;
      return !collapsedAccordionKeys.has(key);
    },
    [collapsedAccordionKeys, searchActive],
  );

  const handleDeleteKioskConfirmed = useCallback(async () => {
    if (!deleteKioskTarget) return;
    setDeleteKioskSubmitting(true);
    setListBanner(null);
    try {
      await deactivateKioskDevice(deleteKioskTarget.kioskDeviceId);
      setDeleteKioskTarget(null);
      await reload();
    } catch (err) {
      if (isOfficeForbiddenError(err)) {
        setForbidden(true);
        setDeleteKioskTarget(null);
        return;
      }
      try {
        await reload();
      } catch {
        /* best-effort */
      }
      setDeleteKioskTarget(null);
      setListBanner(
        err instanceof Error ? err.message : "Failed to delete kiosk.",
      );
    } finally {
      setDeleteKioskSubmitting(false);
    }
  }, [deleteKioskTarget, reload]);

  const handleRotateConfirmed = useCallback(async () => {
    if (!rotateConfirmDevice) return;
    setRotateSubmitting(true);
    setListBanner(null);
    try {
      const res = await rotateKioskDeviceToken(rotateConfirmDevice.kioskDeviceId);
      setRotateConfirmDevice(null);
      setTokenReveal({
        deviceCode: res.deviceCode,
        rawDeviceToken: res.rawDeviceToken,
        context: "rotate",
      });
    } catch (err) {
      if (isOfficeForbiddenError(err)) {
        setForbidden(true);
        setRotateConfirmDevice(null);
        setTokenReveal(null);
        return;
      }
      try {
        await reload();
      } catch {
        /* ignore */
      }
      setRotateConfirmDevice(null);
      setListBanner(
        err instanceof Error ? err.message : "Could not rotate device token.",
      );
    } finally {
      setRotateSubmitting(false);
    }
  }, [rotateConfirmDevice, reload]);

  const handleTokenModalConfirm = useCallback(async () => {
    setTokenReveal(null);
    try {
      await reload();
    } catch (err) {
      if (!isOfficeForbiddenError(err)) {
        setListBanner(
          err instanceof Error ? err.message : "Reload failed after saving token.",
        );
      }
    }
  }, [reload]);

  const handleDeleteWorkstationConfirmed = useCallback(async () => {
    if (!deleteWorkstationTarget) return;
    setDeleteWorkstationSubmitting(true);
    setListBanner(null);
    try {
      await deleteWorkstation(deleteWorkstationTarget.workstation.workstationId);
      setDeleteWorkstationTarget(null);
      await reload();
    } catch (err) {
      if (isOfficeForbiddenError(err)) {
        setForbidden(true);
        setDeleteWorkstationTarget(null);
        return;
      }
      setDeleteWorkstationTarget(null);
      setListBanner(
        err instanceof Error ? err.message : "Failed to delete workstation.",
      );
    } finally {
      setDeleteWorkstationSubmitting(false);
    }
  }, [deleteWorkstationTarget, reload]);

  const handleKioskRegistered = useCallback(
    (payload: { deviceCode: string; rawDeviceToken: string }) => {
      setTokenReveal({
        deviceCode: payload.deviceCode,
        rawDeviceToken: payload.rawDeviceToken,
        context: "register",
      });
    },
    [],
  );

  const handleForbidden = useCallback(() => {
    setForbidden(true);
    setWsFormMode(null);
    setEditWorkstation(null);
    setRegisterWorkstation(null);
    setEditDevice(null);
    setDeleteKioskTarget(null);
    setDeleteWorkstationTarget(null);
    setRotateConfirmDevice(null);
    setTokenReveal(null);
  }, []);

  useEffect(() => {
    if (!tokenReveal) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [tokenReveal]);

  const modalOpen =
    wsFormMode !== null ||
    !!registerWorkstation ||
    !!editDevice ||
    !!deleteKioskTarget ||
    !!deleteWorkstationTarget ||
    !!rotateConfirmDevice ||
    !!tokenReveal;

  if (loading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <p className="text-slate-500">Loading...</p>
      </div>
    );
  }

  if (forbidden) {
    return <OfficeEquipmentForbiddenNotice />;
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
        <p className="font-medium">Error</p>
        <p className="mt-1 text-sm">{error}</p>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      {wsFormMode && (
        <WorkstationFormModal
          mode={wsFormMode}
          workstation={wsFormMode === "edit" ? editWorkstation ?? undefined : undefined}
          onClose={() => {
            setWsFormMode(null);
            setEditWorkstation(null);
          }}
          onSaved={reload}
          onForbidden={handleForbidden}
        />
      )}
      {registerWorkstation && (
        <KioskRegisterModal
          workstation={registerWorkstation}
          onClose={() => setRegisterWorkstation(null)}
          onRegistered={handleKioskRegistered}
          onForbidden={handleForbidden}
        />
      )}
      {editDevice && (
        <KioskDeviceEditModal
          device={editDevice}
          onClose={() => setEditDevice(null)}
          onSyncList={reload}
        />
      )}
      {deleteKioskTarget && (
        <KioskDeleteConfirmModal
          deviceCode={deleteKioskTarget.deviceCode}
          submitting={deleteKioskSubmitting}
          onCancel={() => !deleteKioskSubmitting && setDeleteKioskTarget(null)}
          onConfirm={handleDeleteKioskConfirmed}
        />
      )}
      {deleteWorkstationTarget && (
        <WorkstationDeleteConfirmModal
          workstationName={deleteWorkstationTarget.workstation.name}
          kioskDeviceCodes={deleteWorkstationTarget.kioskDeviceCodes}
          submitting={deleteWorkstationSubmitting}
          onCancel={() =>
            !deleteWorkstationSubmitting && setDeleteWorkstationTarget(null)
          }
          onConfirm={handleDeleteWorkstationConfirmed}
        />
      )}
      {rotateConfirmDevice && (
        <KioskRotateTokenConfirmModal
          deviceCode={rotateConfirmDevice.deviceCode}
          submitting={rotateSubmitting}
          onCancel={() => !rotateSubmitting && setRotateConfirmDevice(null)}
          onConfirm={handleRotateConfirmed}
        />
      )}
      {tokenReveal && (
        <KioskRegisterTokenModal
          context={tokenReveal.context}
          deviceCode={tokenReveal.deviceCode}
          rawDeviceToken={tokenReveal.rawDeviceToken}
          onConfirm={handleTokenModalConfirm}
        />
      )}

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Equipment
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {workstations.length} workstation
            {workstations.length === 1 ? "" : "s"} · {activeKiosks.length} kiosk
            {activeKiosks.length === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative">
            <Search
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <input
              type="search"
              placeholder="Search workstation or kiosk..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-w-[200px] rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba] sm:w-72"
              aria-label="Search equipment"
            />
          </div>
          <button
            type="button"
            disabled={modalOpen}
            onClick={() => {
              setEditWorkstation(null);
              setWsFormMode("create");
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#005ea6] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            New workstation
          </button>
        </div>
      </div>

      {listBanner && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          <span>{listBanner}</span>
          <button
            type="button"
            className="ml-2 font-medium text-[#0070ba] hover:underline"
            onClick={() => setListBanner(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      <p className="mb-4 text-sm text-slate-500">
        Workstations group kiosk devices on the shop floor. Device tokens are only
        returned when you register a device or use{" "}
        <span className="font-medium text-slate-700">Rotate token</span>.
      </p>

      {workstations.length === 0 && activeKiosks.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-12 text-center">
          <Cpu className="mx-auto h-12 w-12 text-slate-400" aria-hidden />
          <p className="mt-3 font-medium text-slate-700">No equipment yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Add a workstation first, then register kiosks under it.
          </p>
          <button
            type="button"
            onClick={() => setWsFormMode("create")}
            className="mt-4 inline-flex items-center gap-2 text-[#0070ba] hover:underline"
          >
            <Plus className="h-4 w-4" />
            Add workstation
          </button>
        </div>
      ) : filteredGroups.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-12 text-center">
          <Search className="mx-auto h-12 w-12 text-slate-400" aria-hidden />
          <p className="mt-3 font-medium text-slate-700">No matches</p>
          <p className="mt-1 text-sm text-slate-500">Try another search.</p>
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="mt-4 text-sm font-medium text-[#0070ba] hover:underline"
          >
            Clear search
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-300 bg-white shadow-sm">
          <ul className="divide-y divide-slate-200">
            {filteredGroups.map((group) => {
              const ws = group.workstation;
              const expanded = isAccordionExpanded(group.key);
              const isUnassigned =
                group.isUnassigned ?? group.key === UNASSIGNED_GROUP_KEY;
              const kioskLabel =
                group.kioskCount === 1 ? "1 kiosk" : `${group.kioskCount} kiosks`;

              return (
                <li key={group.key}>
                  <div className="flex flex-col gap-2 bg-slate-50/80 px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
                    <button
                      type="button"
                      onClick={() => toggleAccordionCollapsed(group.key)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      aria-expanded={expanded}
                    >
                      <ChevronRight
                        className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${expanded ? "rotate-90" : ""}`}
                        aria-hidden
                      />
                      <span className="min-w-0 truncate font-medium text-slate-900">
                        {ws.name}
                      </span>
                      <span className="shrink-0 text-xs text-slate-500">
                        {kioskLabel}
                      </span>
                      {ws.usesCuttingPlan && (
                        <span className="inline-flex shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-800">
                          Cutting plan
                        </span>
                      )}
                    </button>

                    {!isUnassigned && (
                      <div className="flex flex-wrap items-center gap-1 pl-6 sm:pl-0">
                        <button
                          type="button"
                          disabled={modalOpen || deleteWorkstationSubmitting}
                          onClick={() => setRegisterWorkstation(ws)}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-[#0070ba] hover:bg-blue-50 disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden />
                          Add kiosk
                        </button>
                        <button
                          type="button"
                          disabled={modalOpen || deleteWorkstationSubmitting}
                          onClick={() => {
                            setEditWorkstation(ws);
                            setWsFormMode("edit");
                          }}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#0070ba] disabled:opacity-40"
                          title="Edit workstation"
                        >
                          <Pencil className="h-4 w-4" aria-hidden />
                          <span className="sr-only sm:not-sr-only">Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={modalOpen || deleteWorkstationSubmitting}
                          onClick={() =>
                            setDeleteWorkstationTarget({
                              workstation: ws,
                              kioskDeviceCodes: group.kiosks.map((k) => k.deviceCode),
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-red-700 hover:bg-red-50 disabled:opacity-40"
                          title="Delete workstation"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                          <span className="sr-only sm:not-sr-only">
                            Delete workstation
                          </span>
                        </button>
                      </div>
                    )}
                  </div>

                  {expanded && (
                    <div className="border-t border-slate-100">
                      {group.kiosks.length === 0 ? (
                        <div className="px-4 py-6 text-center text-sm text-slate-500">
                          <p>No kiosks on this workstation yet.</p>
                          {!isUnassigned && (
                            <button
                              type="button"
                              disabled={modalOpen}
                              onClick={() => setRegisterWorkstation(ws)}
                              className="mt-2 inline-flex items-center gap-1 font-medium text-[#0070ba] hover:underline disabled:opacity-40"
                            >
                              <Plus className="h-4 w-4" />
                              Register first kiosk
                            </button>
                          )}
                        </div>
                      ) : (
                        <ul className="divide-y divide-slate-100">
                          {group.kiosks.map((row) => {
                            const actionsLocked =
                              modalOpen ||
                              deleteKioskSubmitting ||
                              deleteWorkstationSubmitting;

                            return (
                              <li
                                key={row.kioskDeviceId}
                                className="flex flex-col gap-2 px-4 py-3 pl-10 sm:flex-row sm:items-center sm:justify-between"
                              >
                                <span className="font-mono text-xs text-slate-800">
                                  {row.deviceCode}
                                </span>
                                <div className="flex flex-wrap items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={actionsLocked}
                                    onClick={() => setEditDevice(row)}
                                    className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#0070ba] disabled:opacity-40"
                                    title="Edit"
                                  >
                                    <Pencil className="h-4 w-4" aria-hidden />
                                    <span className="sr-only sm:not-sr-only">
                                      Edit
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={actionsLocked}
                                    onClick={() => setRotateConfirmDevice(row)}
                                    className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-amber-700 disabled:opacity-40"
                                    title="Rotate token"
                                  >
                                    <RefreshCw className="h-4 w-4" aria-hidden />
                                    <span className="sr-only sm:not-sr-only">
                                      Rotate
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={actionsLocked}
                                    onClick={() => setDeleteKioskTarget(row)}
                                    className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-red-700 hover:bg-red-50 disabled:opacity-40"
                                    title="Delete kiosk"
                                  >
                                    <Trash2 className="h-4 w-4" aria-hidden />
                                    <span className="sr-only sm:not-sr-only">
                                      Delete kiosk
                                    </span>
                                  </button>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
