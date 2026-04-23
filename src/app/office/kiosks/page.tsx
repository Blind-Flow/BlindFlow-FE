"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Pencil, Plus, RefreshCw, Search, Tablet } from "lucide-react";
import {
  activateKioskDevice,
  deactivateKioskDevice,
  getKioskDevices,
  rotateKioskDeviceToken,
} from "@/lib/api/kioskDevices";
import { isOfficeForbiddenError } from "@/lib/api/office";
import type { KioskDeviceSummary } from "@/types/kioskDevice";
import { OfficeEquipmentForbiddenNotice } from "@/app/office/_components/OfficeEquipmentForbiddenNotice";
import { KioskRegisterTokenModal } from "@/app/office/kiosks/_components/KioskRegisterTokenModal";
import { KioskRotateTokenConfirmModal } from "@/app/office/kiosks/_components/KioskRotateTokenConfirmModal";
import { KioskDeviceEditModal } from "@/app/office/kiosks/_components/KioskDeviceEditModal";

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function KiosksListPage() {
  const [rows, setRows] = useState<KioskDeviceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [listBanner, setListBanner] = useState<string | null>(null);

  const [editDevice, setEditDevice] = useState<KioskDeviceSummary | null>(null);
  const [rotateConfirmDevice, setRotateConfirmDevice] =
    useState<KioskDeviceSummary | null>(null);
  const [rotateSubmitting, setRotateSubmitting] = useState(false);
  const [tokenReveal, setTokenReveal] = useState<{
    deviceCode: string;
    rawDeviceToken: string;
  } | null>(null);

  const [rowBusyId, setRowBusyId] = useState<number | null>(null);

  const reload = useCallback(async () => {
    try {
      const data = await getKioskDevices();
      setRows(data ?? []);
      setForbidden(false);
    } catch (e) {
      if (isOfficeForbiddenError(e)) {
        setForbidden(true);
        setEditDevice(null);
        setRotateConfirmDevice(null);
        setTokenReveal(null);
        return;
      }
      throw e;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setForbidden(false);
    getKioskDevices()
      .then((data) => {
        if (!cancelled) setRows(data ?? []);
      })
      .catch((err) => {
        if (!cancelled) {
          if (isOfficeForbiddenError(err)) {
            setForbidden(true);
            return;
          }
          setError(
            err instanceof Error ? err.message : "Failed to load kiosk devices."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => {
      const idStr = String(row.workstationId);
      return (
        row.deviceCode.toLowerCase().includes(q) ||
        row.workstationName.toLowerCase().includes(q) ||
        idStr.includes(q)
      );
    });
  }, [rows, searchQuery]);

  const handleToggleActive = useCallback(
    async (row: KioskDeviceSummary) => {
      setListBanner(null);
      setRowBusyId(row.kioskDeviceId);
      try {
        if (row.isActive) {
          await deactivateKioskDevice(row.kioskDeviceId);
        } else {
          await activateKioskDevice(row.kioskDeviceId);
        }
        await reload();
      } catch (err) {
        if (isOfficeForbiddenError(err)) {
          setForbidden(true);
          setEditDevice(null);
          setRotateConfirmDevice(null);
          setTokenReveal(null);
          return;
        }
        try {
          await reload();
        } catch {
          /* reload may rethrow non-403 */
        }
        setListBanner(
          err instanceof Error ? err.message : "Could not update device status."
        );
      } finally {
        setRowBusyId(null);
      }
    },
    [reload]
  );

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
        err instanceof Error ? err.message : "Could not rotate device token."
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
          err instanceof Error ? err.message : "Reload failed after saving token."
        );
      }
    }
  }, [reload]);

  useEffect(() => {
    if (!tokenReveal) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [tokenReveal]);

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
      {editDevice && (
        <KioskDeviceEditModal
          device={editDevice}
          onClose={() => setEditDevice(null)}
          onSyncList={reload}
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
          context="rotate"
          deviceCode={tokenReveal.deviceCode}
          rawDeviceToken={tokenReveal.rawDeviceToken}
          onConfirm={handleTokenModalConfirm}
        />
      )}

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Kiosks
          </h1>
          <p className="mt-1 text-sm text-slate-500">Total {rows.length}</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative">
            <Search
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <input
              type="search"
              placeholder="Search by device code or workstation..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-w-[200px] rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba] sm:w-72"
              aria-label="Search kiosk devices"
            />
          </div>
          <Link
            href="/office/kiosks/new"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#005ea6] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            <Plus className="h-4 w-4" />
            Register kiosk
          </Link>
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
        Device tokens are only returned when you register a device or use{" "}
        <span className="font-medium text-slate-700">Rotate token</span> — not in
        this table.
      </p>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-12 text-center">
          <Tablet className="mx-auto h-12 w-12 text-slate-400" aria-hidden />
          <p className="mt-3 font-medium text-slate-700">No kiosk devices</p>
          <p className="mt-1 text-sm text-slate-500">
            Register a device and link it to a workstation.
          </p>
          <Link
            href="/office/kiosks/new"
            className="mt-4 inline-flex items-center gap-2 text-[#0070ba] hover:underline"
          >
            <Plus className="h-4 w-4" />
            Register kiosk
          </Link>
        </div>
      ) : filtered.length === 0 ? (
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
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-slate-50/80">
                <tr className="border-b border-slate-300">
                  <th className="px-4 py-3 font-medium text-slate-700">
                    Device code
                  </th>
                  <th className="px-4 py-3 font-medium text-slate-700">
                    Workstation
                  </th>
                  <th className="px-4 py-3 font-medium text-slate-700">Status</th>
                  <th className="px-4 py-3 font-medium text-slate-700">Created</th>
                  <th className="px-4 py-3 font-medium text-slate-700">Updated</th>
                  <th className="px-4 py-3 font-medium text-slate-700">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => {
                  const busy = rowBusyId === row.kioskDeviceId;
                  const actionsLocked =
                    busy ||
                    !!editDevice ||
                    !!rotateConfirmDevice ||
                    !!tokenReveal;
                  return (
                    <tr
                      key={row.kioskDeviceId}
                      className="border-b border-slate-200 last:border-b-0 hover:bg-slate-50"
                    >
                      <td className="px-4 py-3 font-mono text-xs text-slate-800">
                        {row.deviceCode}
                      </td>
                      <td className="px-4 py-3 text-slate-900">
                        <span className="font-medium">{row.workstationName}</span>
                        <span className="ml-1 text-xs font-normal text-slate-500">
                          (#{row.workstationId})
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            row.isActive
                              ? "inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800"
                              : "inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600"
                          }
                        >
                          {row.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {formatDate(row.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {formatDate(row.updatedAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1">
                          <button
                            type="button"
                            disabled={actionsLocked}
                            onClick={() => setEditDevice(row)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#0070ba] disabled:opacity-40"
                            title="Edit"
                          >
                            <Pencil className="h-4 w-4" aria-hidden />
                            <span className="sr-only sm:not-sr-only">Edit</span>
                          </button>
                          <button
                            type="button"
                            disabled={actionsLocked}
                            onClick={() => setRotateConfirmDevice(row)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-amber-700 disabled:opacity-40"
                            title="Rotate token"
                          >
                            <RefreshCw className="h-4 w-4" aria-hidden />
                            <span className="sr-only sm:not-sr-only">Rotate</span>
                          </button>
                          {row.isActive ? (
                            <button
                              type="button"
                              disabled={actionsLocked}
                              onClick={() => handleToggleActive(row)}
                              className="rounded-md px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                            >
                              {busy ? "…" : "Deactivate"}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={actionsLocked}
                              onClick={() => handleToggleActive(row)}
                              className="rounded-md px-2 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-40"
                            >
                              {busy ? "…" : "Activate"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
