"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { Plus, FileText, Pencil, ChevronRight, Search, ChevronLeft } from "lucide-react";
import { getTemplateList } from "@/lib/api/templates";
import type { TemplateSummaryDto } from "@/types/template";

const PAGE_SIZE = 10;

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

export default function TemplatesListPage() {
  const [templates, setTemplates] = useState<TemplateSummaryDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  /** 현재 페이지 데이터만 이름으로 필터 (프론트 전용) */
  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter((t) => t.name.toLowerCase().includes(q));
  }, [templates, searchQuery]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    getTemplateList({ page: page - 1, size: PAGE_SIZE })
      .then((res) => {
        if (!cancelled) {
          setTemplates(res.content ?? []);
          const te = res.totalElements ?? 0;
          setTotalCount(te);
          const tp = res.totalPages ?? 0;
          setTotalPages(te === 0 ? 1 : Math.max(1, tp));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load list.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page]);

  if (loading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <p className="text-slate-500">Loading...</p>
      </div>
    );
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
            Templates
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Total {totalCount}
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              type="search"
              placeholder="Search by name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-w-[200px] rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba] sm:w-56"
              aria-label="Search templates by name"
            />
          </div>
          <Link
          href="/office/templates/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#005ea6] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
        >
          <Plus className="h-4 w-4" />
          New template
        </Link>
        </div>
      </div>

      {templates.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-12 text-center">
          <FileText className="mx-auto h-12 w-12 text-slate-400" />
          <p className="mt-3 font-medium text-slate-700">No templates yet</p>
          <p className="mt-1 text-sm text-slate-500">Create your first template.</p>
          <Link
            href="/office/templates/new"
            className="mt-4 inline-flex items-center gap-2 text-[#0070ba] hover:underline"
          >
            <Plus className="h-4 w-4" />
            Add template
          </Link>
        </div>
      ) : filteredTemplates.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-12 text-center">
          <Search className="mx-auto h-12 w-12 text-slate-400" />
          <p className="mt-3 font-medium text-slate-700">No templates match your search</p>
          <p className="mt-1 text-sm text-slate-500">Try a different name or clear the search.</p>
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
                  <th className="w-10 px-2 py-3 text-center text-xs font-medium text-slate-500">#</th>
                  <th className="px-4 py-3 font-medium text-slate-700">Name</th>
                  <th className="px-4 py-3 font-medium text-slate-700">Status</th>
                  <th className="px-4 py-3 font-medium text-slate-700">Fabric cutting</th>
                  <th className="px-4 py-3 font-medium text-slate-700">Created</th>
                  <th className="w-0 px-4 py-3" aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {filteredTemplates.map((t, i) => (
                  <tr
                    key={t.templateId}
                    className="border-b border-slate-200 last:border-b-0 hover:bg-slate-50"
                  >
                    <td className="w-10 px-2 py-3 text-center text-xs text-slate-500">
                      {(page - 1) * PAGE_SIZE + i + 1}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {t.name}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          t.isActive
                            ? "inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800"
                            : "inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600"
                        }
                      >
                        {t.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {t.isFabricCuttingTarget === true ? (
                        <span className="inline-flex rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-800">
                          Target
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {formatDate(t.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/office/templates/${t.templateId}`}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          title="Detail"
                        >
                          <FileText className="h-4 w-4" />
                          <span className="sr-only sm:not-sr-only">Detail</span>
                        </Link>
                        <Link
                          href={`/office/templates/${t.templateId}/edit`}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#0070ba]"
                          title="Edit"
                        >
                          <Pencil className="h-4 w-4" />
                          <span className="sr-only sm:not-sr-only">Edit</span>
                        </Link>
                        <Link
                          href={`/office/templates/${t.templateId}`}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
title="Go"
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
          {(() => {
            const start = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
            const end = totalCount === 0 ? 0 : Math.min(page * PAGE_SIZE, totalCount);
            if (totalPages <= 1) return null;
            return (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/50 px-4 py-3">
                <p className="text-sm text-slate-600">
                  Showing {start}–{end} of {totalCount}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page <= 1}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-50"
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Prev
                  </button>
                  <span className="text-sm text-slate-600">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page >= totalPages}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-50"
                    aria-label="Next page"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
