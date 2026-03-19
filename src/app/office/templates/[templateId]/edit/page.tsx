"use client";

import { useState, useCallback, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  ArrowLeft,
} from "lucide-react";
import { getTemplateDetail, updateTemplate } from "@/lib/api/templates";
import { useWorkstationOptions } from "@/hooks/useWorkstationOptions";
import type {
  TemplateDetailDto,
  UpdateTemplateRequest,
  UpdateTemplateStepRequest,
  UpdateTemplateFieldRequest,
  TemplateFieldType,
  TemplateFieldOption,
  SelectOption,
} from "@/types/template";

const FIELD_TYPES: { value: TemplateFieldType; label: string }[] = [
  { value: "TEXT", label: "Text" },
  { value: "TEXTAREA", label: "Textarea" },
  { value: "NUMBER", label: "Number" },
  { value: "DATE", label: "Date" },
  { value: "SELECT", label: "Select" },
  { value: "CHECKBOX", label: "Checkbox" },
  { value: "RADIO", label: "Radio" },
];

function defaultFieldOption(order: number): TemplateFieldOption {
  return {
    required: false,
    order,
    placeholder: undefined,
    defaultValue: undefined,
  };
}

function defaultField(
  fieldOrder: number
): UpdateTemplateFieldRequest {
  return {
    name: "",
    label: "",
    type: "TEXT",
    options: defaultFieldOption(fieldOrder),
    selectOptions: [],
  };
}

function defaultStep(order: number): UpdateTemplateStepRequest {
  return { name: "", order, description: "", defaultWorkstationId: null };
}

function detailToFormState(detail: TemplateDetailDto): {
  name: string;
  description: string;
  fields: UpdateTemplateFieldRequest[];
  steps: UpdateTemplateStepRequest[];
} {
  return {
    name: detail.name,
    description: detail.description ?? "",
    fields: (detail.fields ?? []).map((f, j) => ({
      fieldId: f.fieldId,
      name: f.name,
      label: f.label,
      type: f.type,
      options: { ...f.options, order: j },
      selectOptions: f.selectOptions ?? [],
    })),
    steps: detail.steps.map((s, i) => ({
      stepId: s.stepId,
      name: s.name,
      order: i,
      description: s.description ?? "",
      defaultWorkstationId: s.defaultWorkstationId ?? null,
    })),
  };
}

function buildUpdatePayload(
  name: string,
  description: string,
  fields: UpdateTemplateFieldRequest[],
  steps: UpdateTemplateStepRequest[]
): UpdateTemplateRequest {
  return {
    name: name.trim() || "Untitled",
    description: description.trim() || undefined,
    fields: fields.map((f, j) => ({
      ...f,
      fieldId: f.fieldId,
      name: f.name.trim() || `field_${j + 1}`,
      label: f.label.trim() || `Field ${j + 1}`,
      options: { ...f.options, order: j },
      selectOptions:
        (f.type === "SELECT" || f.type === "RADIO") && f.selectOptions?.length
          ? f.selectOptions
          : undefined,
    })),
    steps: steps.map((s, i) => ({
      ...s,
      stepId: s.stepId,
      order: i,
      name: s.name.trim() || `Step ${i + 1}`,
      description: s.description?.trim() || undefined,
    })),
  };
}

export default function EditTemplatePage() {
  const params = useParams();
  const router = useRouter();
  const templateId =
    typeof params.templateId === "string"
      ? parseInt(params.templateId, 10)
      : NaN;

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [fields, setFields] = useState<UpdateTemplateFieldRequest[]>([]);
  const [steps, setSteps] = useState<UpdateTemplateStepRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    options: workstationOptions,
    isLoading: workstationLoading,
    error: workstationError,
  } = useWorkstationOptions();

  useEffect(() => {
    if (Number.isNaN(templateId)) {
      setError("Invalid template ID.");
      setLoading(false);
      return;
    }
    let cancelled = false;
    getTemplateDetail(templateId)
      .then((detail) => {
        if (!cancelled) {
          const { name: n, description: d, fields: f, steps: s } = detailToFormState(detail);
          setName(n);
          setDescription(d);
          setFields(f);
          setSteps(s);
        }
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

  const addField = useCallback(() => {
    setFields((prev) => [...prev, defaultField(prev.length)]);
  }, []);

  const removeField = useCallback((fieldIndex: number) => {
    setFields((prev) => prev.filter((_, i) => i !== fieldIndex));
  }, []);

  const moveField = useCallback((fieldIndex: number, direction: "up" | "down") => {
    setFields((prev) => {
      const next = [...prev];
      const target = direction === "up" ? fieldIndex - 1 : fieldIndex + 1;
      if (target < 0 || target >= next.length) return prev;
      [next[fieldIndex], next[target]] = [next[target], next[fieldIndex]];
      return next;
    });
  }, []);

  const updateField = useCallback(
    (fieldIndex: number, patch: Partial<UpdateTemplateFieldRequest>) => {
      setFields((prev) =>
        prev.map((f, i) => (i === fieldIndex ? { ...f, ...patch } : f))
      );
    },
    []
  );

  const updateFieldOptions = useCallback(
    (fieldIndex: number, patch: Partial<TemplateFieldOption>) => {
      setFields((prev) =>
        prev.map((f, i) =>
          i === fieldIndex ? { ...f, options: { ...f.options, ...patch } } : f
        )
      );
    },
    []
  );

  const updateSelectOptions = useCallback(
    (fieldIndex: number, options: SelectOption[]) => {
      setFields((prev) =>
        prev.map((f, i) =>
          i === fieldIndex ? { ...f, selectOptions: options } : f
        )
      );
    },
    []
  );

  const addStep = useCallback(() => {
    setSteps((prev) => [...prev, defaultStep(prev.length)]);
  }, []);

  const removeStep = useCallback((index: number) => {
    setSteps((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const moveStep = useCallback((index: number, direction: "up" | "down") => {
    setSteps((prev) => {
      const next = [...prev];
      const target = direction === "up" ? index - 1 : index + 1;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }, []);

  const updateStep = useCallback(
    (index: number, patch: Partial<UpdateTemplateStepRequest>) => {
      setSteps((prev) =>
        prev.map((s, i) => (i === index ? { ...s, ...patch } : s))
      );
    },
    []
  );

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (Number.isNaN(templateId)) return;
      setError(null);
      setSubmitting(true);
      const payload = buildUpdatePayload(name, description, fields, steps);
      updateTemplate(templateId, payload)
        .then(() => {
          router.push(`/office/templates/${templateId}`);
        })
        .catch((err) => {
          setError(
            err instanceof Error ? err.message : "Failed to save."
          );
        })
        .finally(() => {
          setSubmitting(false);
        });
    },
    [templateId, name, description, fields, steps, router]
  );

  if (loading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <p className="text-slate-500">Loading...</p>
      </div>
    );
  }

  if (error && steps.length === 0 && !name) {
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
          <p className="mt-1 text-sm">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in mx-auto max-w-3xl">
      <div className="mb-6 flex items-center gap-4">
        <Link
          href={`/office/templates/${templateId}`}
          className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          Detail
        </Link>
      </div>

      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
        Edit template
      </h1>

      <form onSubmit={handleSubmit} className="mt-6 space-y-8">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {error}
          </div>
        )}

        <section className="rounded-xl border border-slate-300 bg-white p-4 shadow-sm">
          <h2 className="mb-4 text-sm font-medium text-slate-700">
            Basic info
          </h2>
          <div className="space-y-3">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <label
                htmlFor="template-name"
                className="text-sm text-slate-600 sm:w-40"
              >
                Template name <span className="text-red-500">*</span>
              </label>
              <input
                id="template-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Default job template"
                required
                className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
              />
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <label
                htmlFor="template-desc"
                className="text-sm text-slate-600 sm:w-40"
              >
                Description
              </label>
              <textarea
                id="template-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional"
                rows={2}
                className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
              />
            </div>
          </div>
        </section>

        {/* 필수 필드 (템플릿 레벨) */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-medium text-slate-700">Required fields</h2>
            <button
              type="button"
              onClick={addField}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#0070ba] bg-white px-3 py-1.5 text-sm font-medium text-[#0070ba] hover:bg-[#0070ba]/5"
            >
              <Plus className="h-4 w-4" />
              Add field
            </button>
          </div>

          {fields.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/50 py-10 text-center text-sm text-slate-500">
              Add fields to define inputs for this template.
            </div>
          ) : (
            <ul className="max-h-[480px] space-y-3 overflow-y-auto pr-1">
              {fields.map((field, fieldIndex) => (
                <li
                  key={field.fieldId ?? `new-${fieldIndex}`}
                  className="rounded-xl border border-slate-300 bg-white p-4 shadow-sm"
                >
                  <div className="mb-3 flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => moveField(fieldIndex, "up")}
                      disabled={fieldIndex === 0}
                      className="rounded p-1 text-slate-400 hover:text-slate-600 disabled:opacity-40"
                      aria-label="Move field up"
                    >
                      <ChevronUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveField(fieldIndex, "down")}
                      disabled={fieldIndex === fields.length - 1}
                      className="rounded p-1 text-slate-400 hover:text-slate-600 disabled:opacity-40"
                      aria-label="Move field down"
                    >
                      <ChevronDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeField(fieldIndex)}
                      className="rounded p-1 text-slate-400 hover:text-red-600"
                      aria-label="Remove field"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-3">
                    <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-slate-200 px-1 text-[11px] font-medium text-slate-700 md:self-start">
                      {fieldIndex + 1}
                    </span>
                    <input
                      type="text"
                      value={field.label}
                      onChange={(e) =>
                        updateField(fieldIndex, { label: e.target.value })
                      }
                      placeholder="Label"
                      className="w-full rounded border border-slate-300 px-2 py-1.5 text-sm md:w-40"
                    />
                    <select
                      value={field.type ?? "TEXT"}
                      onChange={(e) =>
                        updateField(fieldIndex, {
                          type: e.target.value as TemplateFieldType,
                        })
                      }
                      className="w-full rounded border border-slate-300 px-2 py-1.5 text-sm md:w-36"
                    >
                      {FIELD_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                    <label className="flex items-center gap-1.5 text-sm text-slate-600 md:w-28">
                      <input
                        type="checkbox"
                        checked={field.options.required}
                        onChange={(e) =>
                          updateFieldOptions(fieldIndex, {
                            required: e.target.checked,
                          })
                        }
                        className="rounded border-slate-300"
                      />
                      Required
                    </label>
                    <input
                      type="text"
                      value={field.options.placeholder ?? ""}
                      onChange={(e) =>
                        updateFieldOptions(fieldIndex, {
                          placeholder: e.target.value || undefined,
                        })
                      }
                      placeholder="placeholder"
                      className="w-full rounded border border-slate-300 px-2 py-1.5 text-sm md:w-40"
                    />
                  </div>
                  {(field.type === "SELECT" || field.type === "RADIO") && (
                    <SelectOptionsEditor
                      options={field.selectOptions ?? []}
                      onChange={(opts) =>
                        updateSelectOptions(fieldIndex, opts)
                      }
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 공정 (필드 없음) */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-medium text-slate-700">Steps</h2>
            <button
              type="button"
              onClick={addStep}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#0070ba] bg-white px-3 py-1.5 text-sm font-medium text-[#0070ba] hover:bg-[#0070ba]/5"
            >
              <Plus className="h-4 w-4" />
              Add step
            </button>
          </div>

          {workstationError && (
            <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              Failed to load workstations. You can still edit steps, or retry later.
            </div>
          )}

          {steps.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/50 py-10 text-center text-sm text-slate-500">
              Add steps to define the process list for this template.
            </div>
          ) : (
            <ul className="space-y-4">
              {steps.map((step, stepIndex) => (
                <li
                  key={step.stepId ?? `new-${stepIndex}`}
                  className="rounded-xl border border-slate-300 bg-white p-4 shadow-sm"
                >
                  <div className="mb-4 flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-400">
                      Step {stepIndex + 1}
                    </span>
                    <div className="ml-auto flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveStep(stepIndex, "up")}
                        disabled={stepIndex === 0}
                        className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-40"
                        title="Move up"
                        aria-label="Move up"
                      >
                        <ChevronUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveStep(stepIndex, "down")}
                        disabled={stepIndex === steps.length - 1}
                        className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-40"
                        title="Move down"
                        aria-label="Move down"
                      >
                        <ChevronDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeStep(stepIndex)}
                        className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Remove"
                        aria-label="Remove step"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={step.name}
                      onChange={(e) =>
                        updateStep(stepIndex, { name: e.target.value })
                      }
                      placeholder="Step name"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
                    />
                    <input
                      type="text"
                      value={step.description ?? ""}
                      onChange={(e) =>
                        updateStep(stepIndex, { description: e.target.value })
                      }
                      placeholder="Description (optional)"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
                    />
                    <div className="flex flex-col gap-1 text-sm">
                      <label className="text-xs text-slate-600">
                        Default workstation
                      </label>
                      <select
                        value={
                          step.defaultWorkstationId != null
                            ? String(step.defaultWorkstationId)
                            : ""
                        }
                        onChange={(e) => {
                          const v = e.target.value.trim();
                          updateStep(stepIndex, {
                            defaultWorkstationId: v === "" ? null : Number(v),
                          });
                        }}
                        disabled={workstationLoading}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20 disabled:bg-slate-50 disabled:text-slate-400"
                      >
                        <option value="">
                          {workstationLoading
                            ? "Loading workstations..."
                            : "No default (optional)"}
                        </option>
                        {workstationOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="flex gap-3 border-t border-slate-200 pt-6">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
          >
            {submitting ? "Saving…" : "Save"}
          </button>
          <Link
            href={`/office/templates/${templateId}`}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}

function SelectOptionsEditor({
  options,
  onChange,
}: {
  options: SelectOption[];
  onChange: (options: SelectOption[]) => void;
}) {
  const add = () => {
    onChange([...options, { value: "", label: "" }]);
  };
  const remove = (index: number) => {
    onChange(options.filter((_, i) => i !== index));
  };
  const update = (index: number, patch: Partial<SelectOption>) => {
    onChange(
      options.map((o, i) => (i === index ? { ...o, ...patch } : o))
    );
  };

  return (
    <div className="mt-3">
      <span className="text-xs text-slate-500">Options</span>
      <ul className="mt-1 space-y-1">
        {options.map((opt, i) => (
          <li key={i} className="flex items-center gap-2">
            <input
              type="text"
              value={opt.value}
              onChange={(e) => update(i, { value: e.target.value })}
              placeholder="value"
              className="flex-1 rounded border border-slate-300 px-2 py-1 text-sm"
            />
            <input
              type="text"
              value={opt.label}
              onChange={(e) => update(i, { label: e.target.value })}
              placeholder="label"
              className="flex-1 rounded border border-slate-300 px-2 py-1 text-sm"
            />
            <button
              type="button"
              onClick={() => remove(i)}
              className="rounded p-1 text-slate-400 hover:text-red-600"
              aria-label="Remove"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={add}
        className="mt-1 text-xs text-[#0070ba] hover:underline"
      >
        + Add option
      </button>
    </div>
  );
}
