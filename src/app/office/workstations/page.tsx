"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Pencil, Search, ChevronRight, Cpu } from "lucide-react";
import { getWorkstations } from "@/lib/api/workstations";
import { isOfficeForbiddenError } from "@/lib/api/office";
import { OfficeEquipmentForbiddenNotice } from "@/app/office/_components/OfficeEquipmentForbiddenNotice";
import type { WorkstationResponse } from "@/types/workstation";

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

export default function WorkstationsListPage() {
  const [rows, setRows] = useState<WorkstationResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (w) =>
        w.name.toLowerCase().includes(q) ||
        w.code.toLowerCase().includes(q)
    );
  }, [rows, searchQuery]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setForbidden(false);
    getWorkstations()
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
            err instanceof Error ? err.message : "Failed to load workstations."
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
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Workstations
          </h1>
          <p className="mt-1 text-sm text-slate-500">Total {rows.length}</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              type="search"
              placeholder="Search by code or name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-w-[200px] rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba] sm:w-56"
              aria-label="Search workstations"
            />
          </div>
          <Link
            href="/office/workstations/new"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#005ea6] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            <Plus className="h-4 w-4" />
            New workstation
          </Link>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-12 text-center">
          <Cpu className="mx-auto h-12 w-12 text-slate-400" />
          <p className="mt-3 font-medium text-slate-700">No workstations</p>
          <p className="mt-1 text-sm text-slate-500">Add a workstation to get started.</p>
          <Link
            href="/office/workstations/new"
            className="mt-4 inline-flex items-center gap-2 text-[#0070ba] hover:underline"
          >
            <Plus className="h-4 w-4" />
            Add workstation
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-12 text-center">
          <Search className="mx-auto h-12 w-12 text-slate-400" />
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
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="bg-slate-50/80">
                <tr className="border-b border-slate-300">
                  <th className="px-4 py-3 font-medium text-slate-700">Code</th>
                  <th className="px-4 py-3 font-medium text-slate-700">Name</th>
                  <th className="px-4 py-3 font-medium text-slate-700">Status</th>
                  <th className="px-4 py-3 font-medium text-slate-700">Created</th>
                  <th className="w-0 px-4 py-3" aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((w) => (
                  <tr
                    key={w.workstationId}
                    className="border-b border-slate-200 last:border-b-0 hover:bg-slate-50"
                  >
                    <td className="px-4 py-3 font-mono text-xs text-slate-800">
                      {w.code}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{w.name}</td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          w.isActive
                            ? "inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800"
                            : "inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600"
                        }
                      >
                        {w.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {formatDate(w.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/office/workstations/${w.workstationId}`}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          title="Detail"
                        >
                          <Cpu className="h-4 w-4" />
                          <span className="sr-only sm:not-sr-only">Detail</span>
                        </Link>
                        <Link
                          href={`/office/workstations/${w.workstationId}/edit`}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#0070ba]"
                          title="Edit"
                        >
                          <Pencil className="h-4 w-4" />
                          <span className="sr-only sm:not-sr-only">Edit</span>
                        </Link>
                        <Link
                          href={`/office/workstations/${w.workstationId}`}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          title="View detail"
                          aria-label="View detail"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
