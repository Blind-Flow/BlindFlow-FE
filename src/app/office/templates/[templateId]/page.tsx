"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Pencil, PowerOff } from "lucide-react";
import { getTemplateDetail, deleteTemplate } from "@/lib/api/templates";
import type { TemplateDetailDto, TemplateFieldDto } from "@/types/template";
import { useWorkstationOptions } from "@/hooks/useWorkstationOptions";

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function FieldRow({
  field,
  index,
}: {
  field: TemplateFieldDto;
  index: number;
}) {
  return (
    <div className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-slate-200 px-1 text-[11px] font-medium text-slate-700">
          {index + 1}
        </span>
        <span className="font-medium text-slate-800">{field.label}</span>
        {field.name !== field.label && (
          <span className="text-slate-500">(key: {field.name})</span>
        )}
        {field.options.placeholder && (
          <span className="text-slate-400">
            ({field.options.placeholder})
          </span>
        )}
        {field.options.required && (
          <span className="text-xs text-red-600">Required</span>
        )}
      </div>
      {field.options.defaultValue != null && (
        <p className="mt-1 text-xs text-slate-500">
          Default: {String(field.options.defaultValue)}
        </p>
      )}
    </div>
  );
}

export default function TemplateDetailPage() {
  const params = useParams();
  const router = useRouter();
  const templateId =
    typeof params.templateId === "string"
      ? parseInt(params.templateId, 10)
      : NaN;

  const [detail, setDetail] = useState<TemplateDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deactivating, setDeactivating] = useState(false);

  const {
    workstations,
    isLoading: workstationLoading,
    error: workstationError,
  } = useWorkstationOptions();

  const workstationNameById = useMemo(() => {
    const map = new Map<number, string>();
    workstations.forEach((w) => {
      map.set(w.workstationId, w.name);
    });
    return map;
  }, [workstations]);

  useEffect(() => {
    if (Number.isNaN(templateId)) {
      setError("Invalid template ID.");
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    getTemplateDetail(templateId)
      .then((data) => {
        if (!cancelled) setDetail(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load template."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [templateId]);

  const handleDeactivate = () => {
    if (Number.isNaN(templateId)) return;
    if (!confirm("Deactivate this template?")) return;
    setDeactivating(true);
    deleteTemplate(templateId)
      .then(() => {
        router.push("/office/templates");
      })
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : "Failed to deactivate."
        );
      })
      .finally(() => {
        setDeactivating(false);
      });
  };

  if (loading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <p className="text-slate-500">Loading...</p>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="space-y-4">
        <Link
          href="/office/templates"
          className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to list
        </Link>
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
          <p className="font-medium">Error</p>
          <p className="mt-1 text-sm">{error ?? "Could not load data."}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in mx-auto max-w-7xl space-y-8">
      <div className="flex items-center gap-4">
        <Link
          href="/office/templates"
          className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to list
        </Link>
      </div>

      <div className="flex flex-col gap-4 rounded-xl border border-slate-300 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              {detail.name}
            </h1>
          </div>
          <div className="flex flex-wrap justify-end gap-3 text-xs sm:text-sm text-slate-600">
            <span
              className={
                detail.isActive
                  ? "rounded-full bg-emerald-100 px-2 py-0.5 font-medium text-emerald-800"
                  : "rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-600"
              }
            >
              {detail.isActive ? "Active" : "Inactive"}
            </span>
            <span
              className={
                detail.isFabricCuttingTarget
                  ? "rounded-full bg-sky-100 px-2 py-0.5 font-medium text-sky-800"
                  : "rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-600"
              }
            >
              {detail.isFabricCuttingTarget
                ? "Fabric cutting target"
                : "Not a cutting target"}
            </span>
            <span className="text-slate-500">
              Created: {formatDate(detail.createdAt)}
            </span>
            {detail.updatedAt && (
              <span className="text-slate-500">
                Updated: {formatDate(detail.updatedAt)}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-end justify-between gap-4">
          {detail.description && (
            <p className="text-sm text-slate-600">{detail.description}</p>
          )}
          <div className="flex gap-2">
            <Link
              href={`/office/templates/${detail.templateId}/edit`}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#005ea6] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              <Pencil className="h-4 w-4" />
              Edit
            </Link>
            {detail.isActive && (
              <button
                type="button"
                onClick={handleDeactivate}
                disabled={deactivating}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <PowerOff className="h-4 w-4" />
                {deactivating ? "Deactivating…" : "Deactivate"}
              </button>
            )}
          </div>
        </div>
      </div>

      {workstationError && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          Failed to load workstations. Step default workstation names may not be shown.
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-stretch">
        <section className="flex h-full min-h-0 min-w-0 flex-col rounded-xl border-2 border-slate-300 bg-white p-4 shadow-sm">
          <h2 className="mb-3 shrink-0 text-xs font-medium uppercase tracking-wide text-slate-500">
            Required fields
          </h2>
          <div className="flex min-h-0 flex-1 flex-col">
            {!detail.fields?.length ? (
              <p className="flex flex-1 items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-3 py-8 text-center text-sm text-slate-500">
                No fields defined.
              </p>
            ) : (
              <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
                {detail.fields.map((field, index) => (
                  <li key={`${field.fieldId}-${index}-${field.name}`}>
                    <FieldRow field={field} index={index} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="flex h-full min-h-0 min-w-0 flex-col rounded-xl border-2 border-slate-300 bg-white p-4 shadow-sm">
          <h2 className="mb-3 shrink-0 text-xs font-medium uppercase tracking-wide text-slate-500">
            Steps
          </h2>
          <div className="flex min-h-0 flex-1 flex-col">
            {detail.steps.length === 0 ? (
              <p className="flex flex-1 items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-3 py-8 text-center text-sm text-slate-500">
                No steps defined.
              </p>
            ) : (
              <ul className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-0.5">
                {detail.steps.map((step, index) => {
                  const wsId = step.defaultWorkstationId ?? null;
                  const wsName =
                    wsId != null ? workstationNameById.get(wsId) ?? null : null;
                  return (
                    <li
                      key={`${step.stepId}-${index}-${step.name}`}
                      className="rounded-xl border-2 border-slate-300 bg-white p-5 shadow-sm"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-slate-400">
                          Step {index + 1}
                        </span>
                        <h3 className="font-medium text-slate-900">{step.name}</h3>
                      </div>
                      {step.description && (
                        <p className="mt-2 text-sm text-slate-600">
                          {step.description}
                        </p>
                      )}
                      <div className="mt-2 text-xs text-slate-600">
                        <span className="font-medium text-slate-700">
                          Default workstation:{" "}
                        </span>
                        {workstationLoading
                          ? "Loading..."
                          : wsName ?? "None"}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
