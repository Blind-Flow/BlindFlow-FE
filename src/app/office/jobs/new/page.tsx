"use client";

import { useState, useCallback, useEffect, useMemo } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, Pencil, Trash2 } from "lucide-react";
import {
  getCategoryList,
  createCategory,
  updateCategory,
  deleteCategory,
} from "@/lib/api/categories";
import { getClients } from "@/lib/api/clients";
import type {
  CategoryResponse,
  CategoryCreateRequest,
  CategoryUpdateRequest,
} from "@/types/category";
import type { ClientResponse } from "@/types/client";
import type {
  JobCreateRequest,
  SectionCreateDto,
  TemplateDetailForGrid,
  FieldSchemaItem,
} from "@/types/job";
import { getTemplateList, getTemplateDetail } from "@/lib/api/templates";
import type { TemplateSummaryDto, TemplateDetailDto } from "@/types/template";
import { useWorkstationOptions } from "@/hooks/useWorkstationOptions";
import {
  OrderInfoGroupList,
  OrderInfoSubsection,
} from "@/app/office/_components/OrderInfoSubsection";
import { SearchableSelect } from "@/app/office/_components/SearchableSelect";

/** Step별 작업대 (템플릿 default에서 시작, Office 조정 가능) */
export interface StepWorkstationRow {
  stepId: number;
  name: string;
  order: number;
  workstationId: number | null;
}

/** 폼용 섹션 타입 (그리드 + Step별 작업대) */
interface SectionFormItem {
  templateId: number;
  sectionName: string;
  template: TemplateDetailForGrid;
  items: Record<string, unknown>[];
  stepWorkstations: StepWorkstationRow[];
}

export default function JobNewPage() {
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [clients, setClients] = useState<ClientResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [originalFilePreviewUrl, setOriginalFilePreviewUrl] = useState<string | null>(null);

  // Job 등록 폼 (기본 정보) — 확정 시각은 등록 시 입력하지 않음(확정 시 설정)
  const [jobForm, setJobForm] = useState<{
    clientId: number;
    categoryId: number;
    jobNo: string;
    orderNo: string;
    remarks: string;
    priority: 1 | 2 | 3 | "";
    pickupType: "" | "Pick Up" | "Delivery";
    orderAt: string;
    estimateDelivery: string;
  }>({
    clientId: 0,
    categoryId: 0,
    jobNo: "",
    orderNo: "",
    remarks: "",
    priority: "",
    pickupType: "",
    orderAt: "",
    estimateDelivery: "",
  });
  const [sections, setSections] = useState<SectionFormItem[]>([]);
  const [sectionTemplateId, setSectionTemplateId] = useState<string>("");
  const [templateList, setTemplateList] = useState<TemplateSummaryDto[]>([]);
  const [addingSection, setAddingSection] = useState(false);

  const { options: workstationOptions, isLoading: workstationLoading } = useWorkstationOptions();

  const clientSelectOptions = useMemo(
    () =>
      clients.map((c) => ({
        value: c.clientId,
        label: c.name || c.code,
      })),
    [clients]
  );

  // Category 추가 폼
  const [addForm, setAddForm] = useState<CategoryCreateRequest>({
    code: "",
    name: "",
    sortOrder: 0,
  });
  const [adding, setAdding] = useState(false);

  // Category 수정 대상 (inline)
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<CategoryUpdateRequest>({});

  /** 대분류 드롭다운에서 "카테고리 관리" 선택 시에만 관리창 표시 */
  const [showCategoryManage, setShowCategoryManage] = useState(false);

  const loadCategories = useCallback(async () => {
    setError(null);
    try {
      const list = await getCategoryList();
      setCategories(list);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load categories."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const loadClients = useCallback(async () => {
    try {
      const res = await getClients({ page: 0, size: 100 });
      setClients(res.content ?? []);
    } catch {
      setClients([]);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  useEffect(() => {
    getTemplateList({ page: 0, size: 500 })
      .then((res) => setTemplateList(res.content ?? []))
      .catch(() => setTemplateList([]));
  }, []);

  useEffect(() => {
    return () => {
      if (originalFilePreviewUrl) {
        URL.revokeObjectURL(originalFilePreviewUrl);
      }
    };
  }, [originalFilePreviewUrl]);

  const activeCategories = useMemo(
    () => categories.filter((c) => c.isActive),
    [categories]
  );

  // 활성 카테고리 첫 번째로 categoryId 초기화 (한 번만)
  useEffect(() => {
    if (activeCategories.length > 0 && jobForm.categoryId === 0) {
      setJobForm((prev) => ({
        ...prev,
        categoryId: activeCategories[0].categoryId,
      }));
    }
  }, [activeCategories, jobForm.categoryId]);

  useEffect(() => {
    if (clients.length > 0 && jobForm.clientId === 0) {
      setJobForm((prev) => ({
        ...prev,
        clientId: clients[0].clientId,
      }));
    }
  }, [clients, jobForm.clientId]);

  const handleAddCategory = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!addForm.code.trim() || !addForm.name.trim()) return;
      setAdding(true);
      setError(null);
      try {
        const created = await createCategory({
          code: addForm.code.trim(),
          name: addForm.name.trim(),
          sortOrder: addForm.sortOrder,
        });
        setCategories((prev) => [...prev, created]);
        setAddForm({ code: "", name: "", sortOrder: 0 });
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to add category."
        );
      } finally {
        setAdding(false);
      }
    },
    [addForm]
  );

  const startEdit = useCallback((c: CategoryResponse) => {
    setEditingId(c.categoryId);
    setEditForm({ code: c.code, name: c.name, sortOrder: c.sortOrder });
  }, []);

  const cancelEdit = useCallback(() => {
    setEditingId(null);
    setEditForm({});
  }, []);

  const handleUpdateCategory = useCallback(
    async (categoryId: number) => {
      setError(null);
      try {
        const updated = await updateCategory(categoryId, editForm);
        setCategories((prev) =>
          prev.map((c) => (c.categoryId === categoryId ? updated : c))
        );
        setEditingId(null);
        setEditForm({});
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to update category."
        );
      }
    },
    [editForm]
  );

  const handleDeleteCategory = useCallback(
    async (categoryId: number) => {
      if (!confirm("Disable this category?")) return;
      setError(null);
      try {
        await deleteCategory(categoryId);
        setCategories((prev) =>
          prev.map((c) =>
            c.categoryId === categoryId ? { ...c, isActive: false } : c
          )
        );
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to delete category."
        );
      }
    },
    []
  );

  // --- 섹션(그리드) 핸들러 ---
  const createEmptyRow = useCallback(
    (template: TemplateDetailForGrid): Record<string, unknown> =>
      template.fieldsSchema.reduce<Record<string, unknown>>(
        (acc, f) => ({ ...acc, [f.field_id]: "" }),
        {}
      ),
    []
  );

  /** TemplateDetailDto → TemplateDetailForGrid (필드 스키마만) */
  const detailToGridTemplate = useCallback(
    (d: TemplateDetailDto): TemplateDetailForGrid => ({
      templateId: d.templateId,
      name: d.name,
      fieldsSchema: (d.fields ?? []).map(
        (f): FieldSchemaItem => ({
          field_id: f.name,
          type: f.type ?? "TEXT",
          required: f.options?.required ?? false,
          options: [],
        })
      ),
    }),
    []
  );

  const addSection = useCallback(
    async (templateId: number) => {
      setAddingSection(true);
      setError(null);
      try {
        const detail = await getTemplateDetail(templateId);
        const template = detailToGridTemplate(detail);
        const stepWorkstations: StepWorkstationRow[] = (detail.steps ?? [])
          .sort((a, b) => a.order - b.order)
          .map((s) => ({
            stepId: s.stepId,
            name: s.name,
            order: s.order,
            workstationId: s.defaultWorkstationId ?? null,
          }));
        setSections((prev) => [
          ...prev,
          {
            templateId,
            sectionName: "",
            template,
            items: [createEmptyRow(template)],
            stepWorkstations,
          },
        ]);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load template."
        );
      } finally {
        setAddingSection(false);
      }
    },
    [createEmptyRow, detailToGridTemplate]
  );

  const updateSectionStepWorkstation = useCallback(
    (sectionIndex: number, stepIndex: number, workstationId: number | null) => {
      setSections((prev) =>
        prev.map((s, i) => {
          if (i !== sectionIndex) return s;
          const next = [...s.stepWorkstations];
          next[stepIndex] = { ...next[stepIndex], workstationId };
          return { ...s, stepWorkstations: next };
        })
      );
    },
    []
  );

  const updateSectionName = useCallback(
    (sectionIndex: number, sectionName: string) => {
      setSections((prev) =>
        prev.map((s, i) =>
          i === sectionIndex ? { ...s, sectionName } : s
        )
      );
    },
    []
  );

  const updateSectionItemCell = useCallback(
    (
      sectionIndex: number,
      rowIndex: number,
      fieldId: string,
      value: unknown
    ) => {
      setSections((prev) =>
        prev.map((s, i) => {
          if (i !== sectionIndex) return s;
          const nextItems = [...s.items];
          nextItems[rowIndex] = {
            ...nextItems[rowIndex],
            [fieldId]: value,
          };
          return { ...s, items: nextItems };
        })
      );
    },
    []
  );

  const addSectionRow = useCallback(
    (sectionIndex: number) => {
      setSections((prev) =>
        prev.map((s, i) =>
          i === sectionIndex
            ? {
                ...s,
                items: [...s.items, createEmptyRow(s.template)],
              }
            : s
        )
      );
    },
    [createEmptyRow]
  );

  const removeSectionRow = useCallback(
    (sectionIndex: number, rowIndex: number) => {
      setSections((prev) =>
        prev.map((s, i) => {
          if (i !== sectionIndex) return s;
          if (s.items.length <= 1) return s;
          return {
            ...s,
            items: s.items.filter((_, ri) => ri !== rowIndex),
          };
        })
      );
    },
    []
  );

  const removeSection = useCallback((sectionIndex: number) => {
    setSections((prev) => prev.filter((_, i) => i !== sectionIndex));
  }, []);

  /** 엑셀/텍스트 붙여넣기: 탭·줄바꿈 파싱 후 행·열 수만 맞으면 위치대로 셀 채움 (타입 검증 없음) */
  const handleGridPaste = useCallback(
    (sectionIndex: number, e: React.ClipboardEvent) => {
      e.preventDefault();
      const text = e.clipboardData.getData("text/plain");
      if (!text.trim()) return;
      const pastedRows = text
        .split(/\r?\n/)
        .filter((line) => line.trim() !== "")
        .map((line) => line.split("\t"));
      if (pastedRows.length === 0) return;

      setSections((prev) => {
        const sec = prev[sectionIndex];
        if (!sec) return prev;
        const fieldIds = sec.template.fieldsSchema.map((f) => f.field_id);
        const colCount = fieldIds.length;
        const newItems: Record<string, unknown>[] = pastedRows.map((row) => {
          const obj: Record<string, unknown> = {};
          for (let j = 0; j < colCount; j++) {
            obj[fieldIds[j]] = (row[j] ?? "").toString().trim();
          }
          return obj;
        });
        return prev.map((s, i) =>
          i === sectionIndex ? { ...s, items: newItems } : s
        );
      });
    },
    []
  );

  /** 제출 시 JobCreateRequest 조립 (BE 연동 시 stepWorkstations 사용) */
  const buildSubmitPayload = useCallback((): JobCreateRequest => {
    const sectionsDto: SectionCreateDto[] = sections.map((s) => ({
      templateId: s.templateId,
      sectionName: s.sectionName.trim() || undefined,
      items: s.items.map((row) => ({ itemData: { ...row } })),
      stepWorkstations: s.stepWorkstations.map((sw) => ({
        stepId: sw.stepId,
        workstationId: sw.workstationId,
      })),
    }));
    return {
      clientId: jobForm.clientId,
      categoryId: jobForm.categoryId,
      jobNo: jobForm.jobNo.trim(),
      orderNo: jobForm.orderNo.trim() || undefined,
      remarks: jobForm.remarks.trim() || undefined,
      priority:
        jobForm.priority === "" ? undefined : (jobForm.priority as 1 | 2 | 3),
      pickupType: jobForm.pickupType || undefined,
      orderAt: jobForm.orderAt || undefined,
      estimateDelivery: jobForm.estimateDelivery || undefined,
      sections: sectionsDto,
    };
  }, [jobForm, sections]);

  const handleSubmit = useCallback(() => {
    if (sections.length < 1) return;
    const payload = buildSubmitPayload();
    console.log("JobCreateRequest:", payload);
    alert(
      "Submit payload logged to console. (POST will be called here when API is connected)"
    );
  }, [sections.length, buildSubmitPayload]);

  if (loading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <p className="text-slate-500">Loading...</p>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="mb-6">
        <div>
          <Link
            href="/office/jobs"
            className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-[#0070ba]"
          >
            <ArrowLeft className="h-4 w-4" />
            List
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            New Job
          </h1>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="mt-6">
          <section className="rounded-xl border-2 border-slate-300 bg-white p-3 shadow-sm">
            <h2 className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Order info
            </h2>
            <OrderInfoGroupList>
              <OrderInfoSubsection title="Identification">
                <div className="grid grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="flex flex-col gap-0.5">
                    <label
                      htmlFor="job-clientId"
                      className="text-xs text-slate-600"
                    >
                      Client <span className="text-red-500">*</span>
                    </label>
                    <SearchableSelect
                      id="job-clientId"
                      options={clientSelectOptions}
                      value={jobForm.clientId}
                      onChange={(clientId) =>
                        setJobForm((prev) => ({ ...prev, clientId }))
                      }
                      searchPlaceholder="Search client…"
                      emptyMessage="No clients match"
                    />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <label htmlFor="job-jobNo" className="text-xs text-slate-600">
                      Job number <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="job-jobNo"
                      type="text"
                      value={jobForm.jobNo}
                      onChange={(e) =>
                        setJobForm((prev) => ({ ...prev, jobNo: e.target.value }))
                      }
                      placeholder="e.g. JOB-2025-001"
                      maxLength={50}
                      required
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
                    />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <label htmlFor="job-orderNo" className="text-xs text-slate-600">
                      Order number
                    </label>
                    <input
                      id="job-orderNo"
                      type="text"
                      value={jobForm.orderNo}
                      onChange={(e) =>
                        setJobForm((prev) => ({ ...prev, orderNo: e.target.value }))
                      }
                      placeholder="e.g. ORD-12345"
                      maxLength={50}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
                    />
                  </div>
                </div>
              </OrderInfoSubsection>

              <OrderInfoSubsection title="Product & handling">
                <div className="grid grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="flex flex-col gap-0.5">
                    <label
                      htmlFor="job-categoryId"
                      className="text-xs text-slate-600"
                    >
                      Category <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="job-categoryId"
                      value={
                        showCategoryManage ? "__manage__" : String(jobForm.categoryId || "")
                      }
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v === "__manage__") {
                          setShowCategoryManage(true);
                        } else {
                          setShowCategoryManage(false);
                          setJobForm((prev) => ({
                            ...prev,
                            categoryId: v === "" ? 0 : parseInt(v, 10),
                          }));
                        }
                      }}
                      required={!showCategoryManage}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
                    >
                      <option value="">Select</option>
                      {activeCategories.map((c) => (
                        <option key={c.categoryId} value={c.categoryId}>
                          {c.name} ({c.code})
                        </option>
                      ))}
                      <option value="__manage__">Manage categories...</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <label htmlFor="job-priority" className="text-xs text-slate-600">
                      Priority
                    </label>
                    <select
                      id="job-priority"
                      value={jobForm.priority}
                      onChange={(e) =>
                        setJobForm((prev) => ({
                          ...prev,
                          priority: e.target.value
                            ? (parseInt(e.target.value, 10) as 1 | 2 | 3)
                            : "",
                        }))
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
                    >
                      <option value="">Select</option>
                      <option value="1">1</option>
                      <option value="2">2</option>
                      <option value="3">3</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <label
                      htmlFor="job-pickupType"
                      className="text-xs text-slate-600"
                    >
                      Pickup type
                    </label>
                    <select
                      id="job-pickupType"
                      value={jobForm.pickupType}
                      onChange={(e) =>
                        setJobForm((prev) => ({
                          ...prev,
                          pickupType: e.target.value as "" | "Pick Up" | "Delivery",
                        }))
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
                    >
                      <option value="">Select</option>
                      <option value="Pick Up">Pick Up</option>
                      <option value="Delivery">Delivery</option>
                    </select>
                  </div>
                </div>
              </OrderInfoSubsection>

              <OrderInfoSubsection title="Schedule">
                <div className="grid grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="flex flex-col gap-0.5">
                    <label
                      htmlFor="job-orderAt"
                      className="text-xs text-slate-600"
                    >
                      Order date & time
                    </label>
                    <input
                      id="job-orderAt"
                      type="datetime-local"
                      value={
                        jobForm.orderAt
                          ? new Date(jobForm.orderAt).toISOString().slice(0, 16)
                          : ""
                      }
                      onChange={(e) =>
                        setJobForm((prev) => ({
                          ...prev,
                          orderAt: e.target.value
                            ? new Date(e.target.value).toISOString()
                            : "",
                        }))
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
                    />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <label
                      htmlFor="job-estimateDelivery"
                      className="text-xs text-slate-600"
                    >
                      Est. delivery
                    </label>
                    <input
                      id="job-estimateDelivery"
                      type="date"
                      value={
                        jobForm.estimateDelivery
                          ? jobForm.estimateDelivery.slice(0, 10)
                          : ""
                      }
                      onChange={(e) =>
                        setJobForm((prev) => ({
                          ...prev,
                          estimateDelivery: e.target.value || "",
                        }))
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
                    />
                  </div>
                </div>
              </OrderInfoSubsection>

              <OrderInfoSubsection title="Remarks">
                <div className="grid grid-cols-1 gap-x-3 gap-y-4 md:grid-cols-2">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <label htmlFor="job-remarks" className="text-xs text-slate-600">
                      Remarks
                    </label>
                    <input
                      id="job-remarks"
                      type="text"
                      value={jobForm.remarks}
                      onChange={(e) =>
                        setJobForm((prev) => ({ ...prev, remarks: e.target.value }))
                      }
                      placeholder="Optional"
                      maxLength={5000}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
                    />
                  </div>
                  <div className="flex min-w-0 flex-col gap-2">
                    <p className="text-xs text-slate-600">Original document (PDF)</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        id="job-originalFile"
                        type="file"
                        accept="application/pdf"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0] ?? null;
                          if (originalFilePreviewUrl) {
                            URL.revokeObjectURL(originalFilePreviewUrl);
                          }
                          if (file) {
                            setOriginalFile(file);
                            setOriginalFilePreviewUrl(URL.createObjectURL(file));
                          } else {
                            setOriginalFile(null);
                            setOriginalFilePreviewUrl(null);
                          }
                        }}
                      />
                      <label
                        htmlFor="job-originalFile"
                        className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                      >
                        {originalFile ? "Replace file" : "Upload file"}
                      </label>
                      <button
                        type="button"
                        disabled={!originalFilePreviewUrl}
                        onClick={() => {
                          if (originalFilePreviewUrl) {
                            window.open(
                              originalFilePreviewUrl,
                              "_blank",
                              "noopener,noreferrer"
                            );
                          }
                        }}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        View file
                      </button>
                    </div>
                    <p className="truncate text-xs text-slate-500" title={originalFile?.name}>
                      {originalFile?.name ?? "No file selected"}
                    </p>
                  </div>
                </div>
              </OrderInfoSubsection>
            </OrderInfoGroupList>

            {/* 대분류 선택 옵션 중 "카테고리 관리" 선택 시에만 표시 */}
            {showCategoryManage && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-medium text-slate-700">
                    Category management
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowCategoryManage(false)}
                    className="text-sm text-slate-500 hover:text-slate-700 underline"
                  >
                    Close
                  </button>
                </div>
                <form
                  onSubmit={handleAddCategory}
                  className="mb-4 flex flex-wrap items-end gap-2 rounded-lg border border-dashed border-slate-300 bg-white p-3"
                >
                  <div className="flex flex-col gap-1">
                    <label htmlFor="cat-code" className="text-xs text-slate-600">
                      Code
                    </label>
                    <input
                      id="cat-code"
                      type="text"
                      value={addForm.code}
                      onChange={(e) =>
                        setAddForm((prev) => ({ ...prev, code: e.target.value }))
                      }
                      placeholder="e.g. G"
                      maxLength={10}
                      className="w-24 rounded border border-slate-300 px-2 py-1.5 text-sm"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="cat-name" className="text-xs text-slate-600">
                      Name
                    </label>
                    <input
                      id="cat-name"
                      type="text"
                      value={addForm.name}
                      onChange={(e) =>
                        setAddForm((prev) => ({ ...prev, name: e.target.value }))
                      }
                      placeholder="e.g. Blinds"
                      maxLength={50}
                      className="w-32 rounded border border-slate-300 px-2 py-1.5 text-sm"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="cat-sort" className="text-xs text-slate-600">
                      Sort order
                    </label>
                    <input
                      id="cat-sort"
                      type="number"
                      value={addForm.sortOrder ?? ""}
                      onChange={(e) =>
                        setAddForm((prev) => ({
                          ...prev,
                          sortOrder:
                            e.target.value === ""
                              ? 0
                              : parseInt(e.target.value, 10),
                        }))
                      }
                      className="w-16 rounded border border-slate-300 px-2 py-1.5 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={
                      adding || !addForm.code.trim() || !addForm.name.trim()
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#0070ba] bg-white px-3 py-1.5 text-sm font-medium text-[#0070ba] hover:bg-[#0070ba]/5 disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" />
                    Add
                  </button>
                </form>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[320px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-600">
                        <th className="py-2 pr-2">ID</th>
                        <th className="py-2 pr-2">Code</th>
                        <th className="py-2 pr-2">Name</th>
                        <th className="py-2 pr-2">Sort</th>
                        <th className="py-2 pr-2">Status</th>
                        <th className="py-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {categories.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="py-6 text-center text-slate-500"
                          >
                            No categories.
                          </td>
                        </tr>
                      ) : (
                        categories.map((c) => (
                          <tr
                            key={c.categoryId}
                            className={`border-b border-slate-100 ${
                              !c.isActive ? "bg-slate-50 text-slate-500" : ""
                            }`}
                          >
                            <td className="py-2 pr-2">{c.categoryId}</td>
                            {editingId === c.categoryId ? (
                              <>
                                <td className="py-1 pr-2">
                                  <input
                                    type="text"
                                    value={editForm.code ?? ""}
                                    onChange={(e) =>
                                      setEditForm((prev) => ({
                                        ...prev,
                                        code: e.target.value,
                                      }))
                                    }
                                    maxLength={10}
                                    className="w-20 rounded border border-slate-300 px-1.5 py-0.5 text-sm"
                                  />
                                </td>
                                <td className="py-1 pr-2">
                                  <input
                                    type="text"
                                    value={editForm.name ?? ""}
                                    onChange={(e) =>
                                      setEditForm((prev) => ({
                                        ...prev,
                                        name: e.target.value,
                                      }))
                                    }
                                    maxLength={50}
                                    className="w-28 rounded border border-slate-300 px-1.5 py-0.5 text-sm"
                                  />
                                </td>
                                <td className="py-1 pr-2">
                                  <input
                                    type="number"
                                    value={editForm.sortOrder ?? ""}
                                    onChange={(e) =>
                                      setEditForm((prev) => ({
                                        ...prev,
                                        sortOrder:
                                          e.target.value === ""
                                            ? undefined
                                            : parseInt(e.target.value, 10),
                                      }))
                                    }
                                    className="w-14 rounded border border-slate-300 px-1.5 py-0.5 text-sm"
                                  />
                                </td>
                                <td className="py-2 pr-2">—</td>
                                <td className="py-2 text-right">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateCategory(c.categoryId)
                                    }
                                    className="mr-1 text-[#0070ba] hover:underline"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={cancelEdit}
                                    className="text-slate-500 hover:underline"
                                  >
                                    Cancel
                                  </button>
                                </td>
                              </>
                            ) : (
                              <>
                                <td className="py-2 pr-2">{c.code}</td>
                                <td className="py-2 pr-2">{c.name}</td>
                                <td className="py-2 pr-2">{c.sortOrder}</td>
                                <td className="py-2 pr-2">
                                  {c.isActive ? (
                                    <span className="text-green-600">
                                      Active
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">
                                      Inactive
                                    </span>
                                  )}
                                </td>
                                <td className="py-2 text-right">
                                  <button
                                    type="button"
                                    onClick={() => startEdit(c)}
                                    disabled={!c.isActive}
                                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-40"
                                    title="Edit"
                                    aria-label="Edit"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeleteCategory(c.categoryId)
                                    }
                                    disabled={!c.isActive}
                                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                                    title="Disable"
                                    aria-label="Disable"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </td>
                              </>
                            )}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

          {/* 섹션 (메인) — 템플릿 선택 후 섹션 추가 */}
          <div className="mt-6 border-t border-slate-200 pt-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-medium text-slate-700">Sections</h2>
              <div className="flex items-center gap-2">
                <select
                  id="add-section-template"
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
                  value={sectionTemplateId}
                  onChange={(e) => {
                    const v = e.target.value;
                    setSectionTemplateId(v === "" ? "" : v);
                  }}
                  disabled={addingSection}
                >
                  <option value="">Select template</option>
                  {templateList.map((t) => (
                    <option key={t.templateId} value={String(t.templateId)}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!sectionTemplateId || addingSection}
                  onClick={() => {
                    const id = parseInt(sectionTemplateId, 10);
                    if (!Number.isNaN(id)) {
                      addSection(id);
                      setSectionTemplateId("");
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#0070ba] bg-white px-3 py-1.5 text-sm font-medium text-[#0070ba] hover:bg-[#0070ba]/5 disabled:opacity-50"
                >
                  {addingSection ? "Loading…" : null}
                  <Plus className="h-4 w-4" />
                  Add section
                </button>
              </div>
            </div>

            {sections.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/50 py-8 text-center text-sm text-slate-500">
                Select a template from the dropdown above and click &quot;Add section&quot;, or choose a template to add.
              </div>
            ) : (
              <ul className="space-y-6">
                {sections.map((sec, sectionIndex) => (
                  <li
                    key={`${sec.templateId}-${sectionIndex}`}
                    className="rounded-xl border border-slate-300 bg-slate-50/50 p-4"
                  >
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div className="flex flex-1 items-center gap-2">
                        <span className="text-xs font-medium text-slate-500">
                          Section {sectionIndex + 1}
                        </span>
                        <span className="text-sm text-slate-600">
                          {sec.template.name}
                        </span>
                        <input
                          type="text"
                          value={sec.sectionName}
                          onChange={(e) =>
                            updateSectionName(sectionIndex, e.target.value)
                          }
                          placeholder="Section name (optional)"
                          maxLength={100}
                          className="max-w-[200px] rounded border border-slate-300 px-2 py-1 text-sm"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => removeSection(sectionIndex)}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Remove section"
                        aria-label="Remove section"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div
                      className="overflow-x-auto"
                      onPaste={(e) => handleGridPaste(sectionIndex, e)}
                      tabIndex={0}
                      role="application"
                      aria-label="Grid (paste from Excel supported)"
                    >
                      <p className="mb-1 text-xs text-slate-500">
                        Paste (Ctrl+V) from Excel and data will fill by row/column position.
                      </p>
                      <table className="w-full min-w-[400px] border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 bg-white">
                            <th className="w-8 py-1.5 pr-2 text-slate-500">
                              #
                            </th>
                            {sec.template.fieldsSchema.map((f) => (
                              <th
                                key={f.field_id}
                                className="py-1.5 pr-2 font-medium text-slate-600"
                              >
                                {f.field_id}
                                {f.required && (
                                  <span className="ml-0.5 text-red-500">*</span>
                                )}
                              </th>
                            ))}
                            <th className="w-12 py-1.5 text-right text-slate-500">
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {sec.items.map((row, rowIndex) => (
                            <tr
                              key={rowIndex}
                              className="border-b border-slate-100 bg-white"
                            >
                              <td className="py-1 pr-2 text-slate-400">
                                {rowIndex + 1}
                              </td>
                              {sec.template.fieldsSchema.map((f) => (
                                <td key={f.field_id} className="py-1 pr-2">
                                  <input
                                    type="text"
                                    value={String(row[f.field_id] ?? "")}
                                    onChange={(e) =>
                                      updateSectionItemCell(
                                        sectionIndex,
                                        rowIndex,
                                        f.field_id,
                                        e.target.value
                                      )
                                    }
                                    className="w-full min-w-[80px] rounded border border-slate-300 px-2 py-1 text-slate-900 focus:border-[#0070ba] focus:ring-1 focus:ring-[#0070ba]/20"
                                    />
                                  </td>
                                ))}
                              <td className="py-1 text-right">
                                <button
                                  type="button"
                                  onClick={() =>
                                    removeSectionRow(sectionIndex, rowIndex)
                                  }
                                  disabled={sec.items.length <= 1}
                                  className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                                  title="Remove row"
                                  aria-label="Remove row"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="mt-2">
                      <button
                        type="button"
                        onClick={() => addSectionRow(sectionIndex)}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
                      >
                        <Plus className="h-3 w-3" />
                        Add row
                      </button>
                    </div>

                    {sec.stepWorkstations.length > 0 && (
                      <div className="mt-4 rounded-lg border border-slate-200 bg-white p-3">
                        <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
                          Steps &amp; Workstations
                        </h3>
                        <p className="mb-3 text-xs text-slate-600">
                          Default workstations from template. Adjust if needed for this job.
                        </p>
                        <ul className="space-y-2">
                          {sec.stepWorkstations.map((step, stepIndex) => (
                            <li
                              key={step.stepId}
                              className="flex flex-wrap items-center gap-2 rounded border border-slate-100 bg-slate-50/50 px-2 py-1.5"
                            >
                              <span className="min-w-[80px] text-xs font-medium text-slate-700">
                                Step {stepIndex + 1}: {step.name}
                              </span>
                              <select
                                value={
                                  step.workstationId != null
                                    ? String(step.workstationId)
                                    : ""
                                }
                                onChange={(e) => {
                                  const v = e.target.value.trim();
                                  updateSectionStepWorkstation(
                                    sectionIndex,
                                    stepIndex,
                                    v === "" ? null : Number(v)
                                  );
                                }}
                                disabled={workstationLoading}
                                className="min-w-[140px] rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:border-[#0070ba] focus:ring-1 focus:ring-[#0070ba]/20 disabled:bg-slate-100 disabled:text-slate-400"
                              >
                                <option value="">
                                  {workstationLoading
                                    ? "Loading..."
                                    : "No workstation"}
                                </option>
                                {workstationOptions.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-4 flex gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              disabled={
                sections.length < 1 ||
                showCategoryManage ||
                !jobForm.categoryId
              }
              onClick={handleSubmit}
              title={
                showCategoryManage
                  ? "Close category management and select a category."
                  : !jobForm.categoryId
                    ? "Select a category."
                    : sections.length < 1
                      ? "Add at least one section to submit."
                      : undefined
              }
              className="rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Submit
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
