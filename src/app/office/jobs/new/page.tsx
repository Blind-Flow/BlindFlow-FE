"use client";

import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Trash2, X } from "lucide-react";
import { getCategoryList } from "@/lib/api/categories";
import { getClients } from "@/lib/api/clients";
import { ClientNotesPin } from "@/app/office/clients/_components/ClientNotesPin";
import type { CategoryResponse } from "@/types/category";
import type { ClientResponse } from "@/types/client";
import type {
  JobCreateRequest,
  JobSummaryResponse,
  SectionCreateDto,
  TemplateDetailForGrid,
  FieldSchemaItem,
} from "@/types/job";
import { getTemplateList, getTemplateDetail } from "@/lib/api/templates";
import {
  createJob,
  getJobs,
  getNextJobNo,
  presignJobFileUpload,
  completeJobFileUpload,
} from "@/lib/api/jobs";
import { OfficeApiError } from "@/lib/api/office";
import { prepareSectionItemsForSubmit } from "@/lib/cuttingPlan/normalizeItemDataForCutting";
import { useGridRangeSelection } from "@/hooks/useGridRangeSelection";
import {
  autoCalculateCuttingPlansAfterJobSave,
  formatAutoCalculateCuttingPlanSummary,
  setJobCuttingPlanFlashMessage,
} from "@/lib/cuttingPlan/autoCalculateCuttingPlansAfterSave";
import type { TemplateSummaryDto, TemplateDetailDto } from "@/types/template";
import { JOB_PICKUP_TYPE, JOB_PRIORITY_NUMBER } from "@/constants/job";
import { orderDateInputToApiValue } from "@/lib/office/orderAtField";
import { parseJobAmountInput } from "@/lib/office/jobAmount";
import {
  isJobNoErrorCode,
  resolveJobNoErrorMessage,
} from "@/constants/officeJobList";
import { useWorkstationOptions } from "@/hooks/useWorkstationOptions";
import {
  OrderInfoGroupList,
  OrderInfoSubsection,
} from "@/app/office/_components/OrderInfoSubsection";
import { SearchableSelect } from "@/app/office/_components/SearchableSelect";
import { useOfficeCategoryModal } from "@/app/office/_components/OfficeCategoryModalContext";
import { formatJobSectionFieldHeaderLabel } from "@/app/office/jobs/[jobId]/_components/jobDetailShared";
import { JobFabricSaveErrorNotice } from "@/app/office/jobs/_components/JobFabricSaveErrorNotice";
import { JobUnregisteredFabricDialog } from "@/app/office/jobs/_components/JobUnregisteredFabricDialog";
import { handleFieldNavKeyDown } from "@/lib/keyboardNav/fieldNavigation";
import {
  formatDeleteTargetLabel,
  resolveDeleteTargetRows,
} from "@/lib/jobGrid/deleteTargetRows";
import {
  clientCodeFromOrderNo,
  findUniqueClientByCode,
} from "@/lib/clients/clientCodeFromOrderNo";
import {
  resolveJobSaveError,
  type JobFabricSaveError,
  type UnknownFabricColour,
} from "@/lib/office/jobFabricErrors";
import {
  ORDER_INFO_EDIT_CONTROL_INNER_CLASS as ORDER_FIELD_CLASS,
  ORDER_INFO_EDIT_SELECT_INNER_CLASS as ORDER_SELECT_CLASS,
  ORDER_INFO_EDIT_TEXTAREA_CLASS,
  ORDER_INFO_READONLY_BOX_CLASS,
} from "@/app/office/_components/orderInfoAppearance";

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
  isFabricCuttingTarget: boolean;
  items: Record<string, unknown>[];
  stepWorkstations: StepWorkstationRow[];
}

function validateJobCreatePayload(payload: JobCreateRequest): string | null {
  if (payload.clientId <= 0) return "Select a client.";
  if (payload.categoryId <= 0) return "Select a category.";
  if (!payload.orderNo.trim()) return "Order No. is required.";
  if (payload.priority == null) return "Select a priority.";
  if (!payload.pickupType?.trim()) return "Select a pickup type.";
  if (!payload.orderAt?.trim()) return "Order date is required.";
  for (const sec of payload.sections) {
    if (!sec.items.length) {
      return "Each section must have at least one line item.";
    }
    if (!sec.steps.length) {
      return "Each section must have at least one step with a workstation assigned.";
    }
    const names = sec.steps.map((s) => s.stepName.trim().toLowerCase());
    if (new Set(names).size !== names.length) {
      return "Duplicate step names within the same section are not allowed.";
    }
  }
  return null;
}

const CLIENT_SEARCH_SIZE = 25;
const CLIENT_SEARCH_DEBOUNCE_MS = 300;

function formatClientLabel(c: ClientResponse): string {
  return c.name?.trim() && c.code?.trim()
    ? `${c.code} — ${c.name}`
    : (c.code || c.name || "—").trim();
}

export default function JobNewPage() {
  const router = useRouter();
  const { openManageCategories } = useOfficeCategoryModal();
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  // Client 선택: 서버 검색(keyword) 결과 + 선택된 레코드는 따로 보관(검색어가 바뀌어도 라벨·remarks 유지)
  const [clientQuery, setClientQuery] = useState("");
  const [clientResults, setClientResults] = useState<ClientResponse[]>([]);
  const [clientSearchLoading, setClientSearchLoading] = useState(false);
  const [selectedClientRecord, setSelectedClientRecord] =
    useState<ClientResponse | null>(null);
  /** Order number 앞부분(Client 코드)으로 찾은 Client가 이미 고른 Client와 다를 때 안내 */
  const [orderNoClientHint, setOrderNoClientHint] =
    useState<ClientResponse | null>(null);
  const orderNoLookupSeqRef = useRef(0);
  const selectedClientIdRef = useRef(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [jobFabricSaveError, setJobFabricSaveError] =
    useState<JobFabricSaveError | null>(null);
  const [unregisteredFabricDialogOpen, setUnregisteredFabricDialogOpen] =
    useState(false);
  const [unregisteredFabricColours, setUnregisteredFabricColours] = useState<
    UnknownFabricColour[]
  >([]);
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [originalFilePreviewUrl, setOriginalFilePreviewUrl] = useState<string | null>(null);

  // Job 등록 폼 (기본 정보) — 확정 시각은 등록 시 입력하지 않음(확정 시 설정)
  const [jobForm, setJobForm] = useState<{
    clientId: number;
    categoryId: number;
    jobNo: string;
    orderNo: string;
    remarks: string;
    amount: string;
    priority: 0 | 1 | 2 | 3 | "";
    pickupType: "" | "Pick Up" | "Delivery";
    orderAt: string;
  }>({
    clientId: 0,
    categoryId: 0,
    jobNo: "",
    orderNo: "",
    remarks: "",
    amount: "",
    priority: JOB_PRIORITY_NUMBER.NORMAL,
    pickupType: "Pick Up",
    orderAt: "",
  });
  const [sections, setSections] = useState<SectionFormItem[]>([]);
  const [activeCell, setActiveCell] = useState<{
    sectionIndex: number;
    rowIndex: number;
    colIndex: number;
  } | null>(null);
  const [sectionRowSelections, setSectionRowSelections] = useState<
    Record<number, number[]>
  >({});
  const [rowDragState, setRowDragState] = useState<{
    sectionIndex: number;
    startRow: number;
    currentRow: number;
    dragging: boolean;
  } | null>(null);
  /** 직전 범위 지우기 1회 되돌리기용 스냅샷 (다른 편집이 일어나면 폐기) */
  const rangeClearUndoRef = useRef<{
    sectionIndex: number;
    prevItems: Record<string, unknown>[];
  } | null>(null);
  const clearRowSelectionOnRangeStart = useCallback((sectionIndex: number) => {
    setSectionRowSelections((prev) => {
      if (!(sectionIndex in prev)) return prev;
      const next = { ...prev };
      // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
      delete next[sectionIndex];
      return next;
    });
  }, []);
  const {
    getCellHandlers,
    getCellInputProps,
    getRangeRect,
    isCellInRange,
    isRangeDragging,
    clearRange: clearGridRange,
    containerProps: gridContainerProps,
    rangeKeepProps: gridRangeKeepProps,
    handleGridKeyDown,
    focusContainerOf,
  } = useGridRangeSelection<number>({
    onRangeStart: clearRowSelectionOnRangeStart,
  });
  const [sectionTemplateId, setSectionTemplateId] = useState<string>("");
  const [templateList, setTemplateList] = useState<TemplateSummaryDto[]>([]);
  const [addingSection, setAddingSection] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingOriginalFile, setUploadingOriginalFile] = useState(false);
  const [jobNoPreview, setJobNoPreview] = useState<string | null>(null);
  const [jobNoPreviewLoading, setJobNoPreviewLoading] = useState(false);
  const [jobNoFieldError, setJobNoFieldError] = useState<string | null>(null);

  /** 참조 Job (표시용 jobNo + 제출 시 jobId 배열) */
  const [referencedJobs, setReferencedJobs] = useState<
    { jobId: number; jobNo: string }[]
  >([]);
  const [refJobKeyword, setRefJobKeyword] = useState("");
  const [refJobResults, setRefJobResults] = useState<JobSummaryResponse[]>([]);
  const [refJobSearchLoading, setRefJobSearchLoading] = useState(false);

  const { options: workstationOptions, isLoading: workstationLoading } = useWorkstationOptions();

  const clientSelectOptions = useMemo(
    () =>
      clientResults.map((c) => ({
        value: c.clientId,
        label: formatClientLabel(c),
      })),
    [clientResults]
  );

  useEffect(() => {
    selectedClientIdRef.current = jobForm.clientId;
  }, [jobForm.clientId]);

  /**
   * Order number 칸을 벗어날 때: 첫 '-' 앞(장부와 같은 규칙)을 Client 코드로 보고,
   * 코드가 정확히 같은(대소문자 무시) 활성 Client가 하나면 Client 칸이 비었을 때만 채운다.
   * 이미 다른 Client가 골라져 있으면 덮어쓰지 않고 안내만.
   */
  const suggestClientFromOrderNo = useCallback(async (orderNo: string) => {
    const seq = ++orderNoLookupSeqRef.current;
    setOrderNoClientHint(null);
    const code = clientCodeFromOrderNo(orderNo);
    if (!code) return;
    try {
      const res = await getClients({
        page: 0,
        size: CLIENT_SEARCH_SIZE,
        isActive: true,
        code,
      });
      if (seq !== orderNoLookupSeqRef.current) return;
      const match = findUniqueClientByCode(res.content ?? [], code);
      if (!match) return;
      const currentClientId = selectedClientIdRef.current;
      if (currentClientId > 0) {
        if (currentClientId !== match.clientId) setOrderNoClientHint(match);
        return;
      }
      setJobForm((prev) => ({ ...prev, clientId: match.clientId }));
      setSelectedClientRecord(match);
    } catch {
      // 제안 기능이라 실패해도 조용히 넘어간다
    }
  }, []);

  const loadCategories = useCallback(async () => {
    setError(null);
    try {
      const list = await getCategoryList({ active: true });
      setCategories(list);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load categories."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // 입력 debounce 후 서버 keyword 검색 (활성 Client만). 응답 역전 방지용 cancelled 플래그.
  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => {
      const q = clientQuery.trim();
      setClientSearchLoading(true);
      getClients({
        page: 0,
        size: CLIENT_SEARCH_SIZE,
        isActive: true,
        ...(q ? { keyword: q } : {}),
      })
        .then((res) => {
          if (!cancelled) setClientResults(res.content ?? []);
        })
        .catch(() => {
          if (!cancelled) setClientResults([]);
        })
        .finally(() => {
          if (!cancelled) setClientSearchLoading(false);
        });
    }, CLIENT_SEARCH_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [clientQuery]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    getTemplateList({ page: 0, size: 500 })
      .then((res) => setTemplateList(res.content ?? []))
      .catch(() => setTemplateList([]));
  }, []);

  useEffect(() => {
    if (jobForm.categoryId <= 0) {
      setJobNoPreview(null);
      setJobNoPreviewLoading(false);
      return;
    }
    let cancelled = false;
    const t = setTimeout(() => {
      setJobNoPreviewLoading(true);
      getNextJobNo(jobForm.categoryId)
        .then((res) => {
          if (!cancelled) setJobNoPreview(res.jobNo?.trim() || null);
        })
        .catch(() => {
          if (!cancelled) setJobNoPreview(null);
        })
        .finally(() => {
          if (!cancelled) setJobNoPreviewLoading(false);
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [jobForm.categoryId]);

  useEffect(() => {
    const q = refJobKeyword.trim();
    if (!q) {
      setRefJobResults([]);
      setRefJobSearchLoading(false);
      return;
    }
    setRefJobSearchLoading(true);
    setRefJobResults([]);
    let cancelled = false;
    const t = window.setTimeout(() => {
      getJobs({ keyword: q, page: 0, size: 15 })
        .then((res) => {
          if (!cancelled) setRefJobResults(res.content ?? []);
        })
        .catch(() => {
          if (!cancelled) setRefJobResults([]);
        })
        .finally(() => {
          if (!cancelled) setRefJobSearchLoading(false);
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [refJobKeyword]);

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
    if (jobForm.categoryId === 0 || activeCategories.length === 0) return;
    const still = activeCategories.some(
      (c) => c.categoryId === jobForm.categoryId
    );
    if (!still) {
      setJobForm((prev) => ({
        ...prev,
        categoryId: activeCategories[0].categoryId,
      }));
    }
  }, [activeCategories, jobForm.categoryId]);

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
          label: f.label,
          type: f.type ?? "TEXT",
          required: f.options?.required ?? false,
          options: {},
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
            isFabricCuttingTarget: detail.isFabricCuttingTarget === true,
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
      rangeClearUndoRef.current = null;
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
      rangeClearUndoRef.current = null;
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
      rangeClearUndoRef.current = null;
      clearGridRange();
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
    [clearGridRange]
  );

  const removeSection = useCallback((sectionIndex: number) => {
    rangeClearUndoRef.current = null;
    clearGridRange();
    setSections((prev) => prev.filter((_, i) => i !== sectionIndex));
  }, [clearGridRange]);

  const clearSectionSelection = useCallback((sectionIndex: number) => {
    setSectionRowSelections((prev) => {
      const next = { ...prev };
      // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
      delete next[sectionIndex];
      return next;
    });
  }, []);

  const handleRowHeaderMouseDown = useCallback(
    (sectionIndex: number, rowIndex: number) => {
      const current = sectionRowSelections[sectionIndex] ?? [];
      // 이미 선택된 행을 다시 클릭하면 해당 섹션 선택 해제
      if (current.length > 0 && current.includes(rowIndex)) {
        clearSectionSelection(sectionIndex);
        setRowDragState(null);
        return;
      }
      setRowDragState({
        sectionIndex,
        startRow: rowIndex,
        currentRow: rowIndex,
        dragging: true,
      });
      setSectionRowSelections((prev) => ({
        ...prev,
        [sectionIndex]: [rowIndex],
      }));
    },
    [sectionRowSelections, clearSectionSelection]
  );

  const handleRowHeaderMouseEnter = useCallback(
    (sectionIndex: number, rowIndex: number) => {
      setRowDragState((prev) => {
        if (!prev || !prev.dragging) return prev;
        if (prev.sectionIndex !== sectionIndex) return prev;
        const start = prev.startRow;
        const end = rowIndex;
        const from = Math.min(start, end);
        const to = Math.max(start, end);
        const range: number[] = [];
        for (let i = from; i <= to; i++) range.push(i);
        setSectionRowSelections((selPrev) => ({
          ...selPrev,
          [sectionIndex]: range,
        }));
        return { ...prev, currentRow: rowIndex };
      });
    },
    []
  );

  const handleRowDragEnd = useCallback(() => {
    setRowDragState((prev) =>
      prev && prev.dragging ? { ...prev, dragging: false } : prev
    );
  }, []);

  useEffect(() => {
    if (!rowDragState?.dragging) return;
    const handleUp = () => {
      handleRowDragEnd();
    };
    window.addEventListener("mouseup", handleUp);
    return () => window.removeEventListener("mouseup", handleUp);
  }, [rowDragState, handleRowDragEnd]);

  const getSectionSelectedRows = useCallback(
    (sectionIndex: number): number[] => sectionRowSelections[sectionIndex] ?? [],
    [sectionRowSelections]
  );

  /** Delete selected 대상: 행 번호로 고른 행 → 드래그 셀 범위의 행 → 마지막 커서 칸의 행 */
  const getSectionDeleteTargetRows = useCallback(
    (sectionIndex: number): number[] =>
      resolveDeleteTargetRows({
        selectedRows: sectionRowSelections[sectionIndex] ?? [],
        rangeRect: getRangeRect(sectionIndex),
        activeRow:
          activeCell && activeCell.sectionIndex === sectionIndex
            ? activeCell.rowIndex
            : null,
        rowCount: sections[sectionIndex]?.items.length ?? 0,
      }),
    [sectionRowSelections, getRangeRect, activeCell, sections]
  );

  const handleDeleteSelectedRows = useCallback(
    (sectionIndex: number) => {
      const targets = getSectionDeleteTargetRows(sectionIndex);
      if (targets.length === 0) return;
      rangeClearUndoRef.current = null;
      clearGridRange();
      setSections((prev) =>
        prev.map((s, i) => {
          if (i !== sectionIndex) return s;
          const selected = new Set(targets);
          const remaining = s.items.filter((_, idx) => !selected.has(idx));
          if (remaining.length === 0) {
            return {
              ...s,
              items: [createEmptyRow(s.template)],
            };
          }
          return { ...s, items: remaining };
        })
      );
      clearSectionSelection(sectionIndex);
      // 행이 지워지면 index가 밀리므로 마지막 칸 기억도 비운다
      setActiveCell((prev) =>
        prev && prev.sectionIndex === sectionIndex ? null : prev
      );
    },
    [
      getSectionDeleteTargetRows,
      clearSectionSelection,
      createEmptyRow,
      clearGridRange,
    ]
  );

  /** 지정한 행들의 [left..right] 칸 값을 비움 (행은 유지). 되돌리기 스냅샷 저장 */
  const clearSectionCells = useCallback(
    (sectionIndex: number, rows: number[], left: number, right: number) => {
      const sec = sections[sectionIndex];
      if (!sec) return;
      const fieldIds = sec.template.fieldsSchema.map((f) => f.field_id);
      const rowSet = new Set(rows);
      rangeClearUndoRef.current = { sectionIndex, prevItems: sec.items };
      setSections((prev) =>
        prev.map((s, i) => {
          if (i !== sectionIndex) return s;
          return {
            ...s,
            items: s.items.map((row, ri) => {
              if (!rowSet.has(ri)) return row;
              const next = { ...row };
              for (let c = left; c <= right; c++) {
                const fieldId = fieldIds[c];
                if (fieldId) next[fieldId] = "";
              }
              return next;
            }),
          };
        })
      );
    },
    [sections]
  );

  const undoSectionCellsClear = useCallback((sectionIndex: number): boolean => {
    const snapshot = rangeClearUndoRef.current;
    if (!snapshot || snapshot.sectionIndex !== sectionIndex) return false;
    rangeClearUndoRef.current = null;
    setSections((prev) =>
      prev.map((s, i) =>
        i === sectionIndex ? { ...s, items: snapshot.prevItems } : s
      )
    );
    return true;
  }, []);

  /** 그리드 키 처리: Delete/Backspace = 범위(또는 선택 행) 값 지우기, Ctrl+Z = 직전 지우기 되돌리기 */
  const handleSectionGridKeyDown = useCallback(
    (sectionIndex: number, e: React.KeyboardEvent<HTMLElement>) => {
      handleGridKeyDown(sectionIndex, e, {
        onClearRange: (rect) => {
          const rows: number[] = [];
          for (let r = rect.top; r <= rect.bottom; r++) rows.push(r);
          clearSectionCells(sectionIndex, rows, rect.left, rect.right);
        },
        onClearSelectedRows: () => {
          const rows = sectionRowSelections[sectionIndex] ?? [];
          const colCount =
            sections[sectionIndex]?.template.fieldsSchema.length ?? 0;
          if (rows.length === 0 || colCount === 0) return false;
          clearSectionCells(sectionIndex, rows, 0, colCount - 1);
          return true;
        },
        onUndo: () => undoSectionCellsClear(sectionIndex),
      });
    },
    [
      handleGridKeyDown,
      clearSectionCells,
      undoSectionCellsClear,
      sectionRowSelections,
      sections,
    ]
  );

  /** 엑셀/텍스트 붙여넣기: 포커스 셀(row,col) 기준 2D 앵커 붙여넣기 (타입 검증 없음) */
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

      // 셀 범위가 잡혀 있으면 범위의 왼쪽 위 칸이 기준점
      const rangeRect = getRangeRect(sectionIndex);
      rangeClearUndoRef.current = null;
      clearGridRange();

      setSections((prev) => {
        const sec = prev[sectionIndex];
        if (!sec) return prev;
        const fieldIds = sec.template.fieldsSchema.map((f) => f.field_id);
        const colCount = fieldIds.length;
        const start = rangeRect
          ? { sectionIndex, rowIndex: rangeRect.top, colIndex: rangeRect.left }
          : activeCell && activeCell.sectionIndex === sectionIndex
            ? activeCell
            : { sectionIndex, rowIndex: 0, colIndex: 0 };

        const nextSections = [...prev];
        const targetSection = { ...sec, items: [...sec.items] };

        // ensure enough rows
        const requiredRows = start.rowIndex + pastedRows.length;
        while (targetSection.items.length < requiredRows) {
          targetSection.items.push(createEmptyRow(targetSection.template));
        }

        // apply pasted values
        pastedRows.forEach((cols, r) => {
          const rowIndex = start.rowIndex + r;
          const existingRow =
            targetSection.items[rowIndex] ?? createEmptyRow(targetSection.template);
          const updatedRow: Record<string, unknown> = { ...existingRow };
          cols.forEach((value, c) => {
            const colIndex = start.colIndex + c;
            if (colIndex < 0 || colIndex >= colCount) return;
            const fieldId = fieldIds[colIndex];
            updatedRow[fieldId] = value.toString().trim();
          });
          targetSection.items[rowIndex] = updatedRow;
        });

        nextSections[sectionIndex] = targetSection;
        return nextSections;
      });
    },
    [activeCell, createEmptyRow, getRangeRect, clearGridRange]
  );

  /** 제출 시 JobCreateRequest 조립 — 섹션 steps + itemData */
  const buildSubmitPayload = useCallback((): {
    payload: JobCreateRequest;
    error: string | null;
  } => {
    const sectionsDto: SectionCreateDto[] = [];
    for (const s of sections) {
      const sectionLabel = s.sectionName.trim() || s.template.name;
      const prepared = prepareSectionItemsForSubmit(
        s.items,
        s.isFabricCuttingTarget,
        sectionLabel
      );
      if (prepared.error) {
        return { payload: {} as JobCreateRequest, error: prepared.error };
      }
      const sectionSteps = s.stepWorkstations
        .filter((sw) => sw.workstationId != null)
        .map((sw) => ({
          stepName: sw.name.trim() || `Step ${sw.stepId}`,
          workstationId: sw.workstationId!,
        }));
      sectionsDto.push({
        templateId: s.templateId,
        sectionName: s.sectionName.trim() || s.template.name,
        steps: sectionSteps,
        items: prepared.items.map((itemData) => ({ itemData })),
      });
    }
    const amountParsed = parseJobAmountInput(jobForm.amount);
    if (amountParsed.ok === false) {
      return { payload: {} as JobCreateRequest, error: amountParsed.message };
    }

    return {
      payload: {
        clientId: jobForm.clientId,
        categoryId: jobForm.categoryId,
        ...(jobForm.jobNo.trim() ? { jobNo: jobForm.jobNo.trim() } : {}),
        orderNo: jobForm.orderNo.trim(),
        remarks: jobForm.remarks.trim() || undefined,
        ...(amountParsed.value != null ? { amount: amountParsed.value } : {}),
        priority:
          jobForm.priority === ""
            ? undefined
            : (jobForm.priority as 0 | 1 | 2 | 3),
        pickupType:
          jobForm.pickupType === "Pick Up"
            ? JOB_PICKUP_TYPE.PICK_UP
            : jobForm.pickupType === "Delivery"
              ? JOB_PICKUP_TYPE.DELIVER
              : undefined,
        orderAt: jobForm.orderAt
          ? orderDateInputToApiValue(jobForm.orderAt) ?? undefined
          : undefined,
        referencedJobIds:
          referencedJobs.length > 0
            ? referencedJobs.map((r) => r.jobId)
            : undefined,
        sections: sectionsDto,
      },
      error: null,
    };
  }, [jobForm, sections, referencedJobs]);

  const handleSubmit = useCallback(async () => {
    if (sections.length < 1) return;
    setError(null);
    setJobNoFieldError(null);
    setJobFabricSaveError(null);
    setUnregisteredFabricDialogOpen(false);
    const { payload, error: cuttingItemsError } = buildSubmitPayload();
    if (cuttingItemsError) {
      setError(cuttingItemsError);
      return;
    }
    const validationError = validateJobCreatePayload(payload);
    if (validationError) {
      setError(validationError);
      return;
    }
    setSubmitting(true);
    try {
      const res = await createJob(payload);
      if (originalFile) {
        try {
          setUploadingOriginalFile(true);
          const presigned = await presignJobFileUpload(res.jobId, {
            originalFilename: originalFile.name,
            contentType: originalFile.type || undefined,
          });
          const putRes = await fetch(presigned.uploadUrl, {
            method: "PUT",
            headers: originalFile.type
              ? { "Content-Type": originalFile.type }
              : undefined,
            body: originalFile,
          });
          if (!putRes.ok) {
            throw new Error(`S3 upload failed (${putRes.status}).`);
          }
          await completeJobFileUpload(res.jobId, {
            objectKey: presigned.objectKey,
            fileName: originalFile.name,
          });
        } catch (uploadErr) {
          window.alert(
            uploadErr instanceof Error
              ? `Job was created, but file upload failed: ${uploadErr.message}`
              : "Job was created, but file upload failed."
          );
        } finally {
          setUploadingOriginalFile(false);
        }
      }
      try {
        const cuttingResults = await autoCalculateCuttingPlansAfterJobSave(
          res.jobId
        );
        const cuttingSummary = formatAutoCalculateCuttingPlanSummary(
          cuttingResults
        );
        if (cuttingSummary) {
          setJobCuttingPlanFlashMessage(res.jobId, cuttingSummary);
        }
      } catch {
        setJobCuttingPlanFlashMessage(
          res.jobId,
          "Cutting plan could not be generated — failed to refresh job data."
        );
      }
      router.push(`/office/jobs/${res.jobId}`);
    } catch (err) {
      if (err instanceof OfficeApiError && isJobNoErrorCode(err.code)) {
        const jobNoMessage =
          resolveJobNoErrorMessage(err.code) ??
          err.message?.trim() ??
          "Invalid job number.";
        setJobNoFieldError(jobNoMessage);
        setError(null);
        setJobFabricSaveError(null);
        return;
      }
      const resolved = resolveJobSaveError(err, "Failed to create job.");
      if (resolved.fabricError?.kind === "unknown") {
        setUnregisteredFabricColours(
          resolved.fabricError.unknownFabricColours
        );
        setUnregisteredFabricDialogOpen(true);
        setError(null);
        setJobFabricSaveError(null);
      } else {
        setError(resolved.message);
        setJobFabricSaveError(resolved.fabricError);
      }
    } finally {
      setSubmitting(false);
    }
  }, [sections.length, buildSubmitPayload, router, originalFile]);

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
        <div className="mb-4">
          <JobFabricSaveErrorNotice
            message={error}
            fabricError={jobFabricSaveError}
          />
        </div>
      )}

      <JobUnregisteredFabricDialog
        open={unregisteredFabricDialogOpen}
        onClose={() => setUnregisteredFabricDialogOpen(false)}
        unknownFabricColours={unregisteredFabricColours}
      />

      <div className="mt-6 space-y-6">
          <section className="w-full rounded-xl border-2 border-slate-300 bg-white p-3 shadow-sm">
            <h2 className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Order info
            </h2>
            <OrderInfoGroupList framed>
              <div
                className="grid min-h-0 grid-cols-1 items-stretch gap-1.5 md:grid-cols-2 xl:grid-cols-4"
                onKeyDown={handleFieldNavKeyDown}
              >
              <OrderInfoSubsection title="Identification">
                <div className="flex min-h-0 flex-1 flex-col gap-1.5">
                  <div className="flex min-h-0 flex-1 flex-col gap-1.5">
                  <div className="grid shrink-0 grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2">
                  <div className="flex flex-col gap-0.5">
                    <p
                      id="orderinfo-jobno-caption"
                      className="text-xs text-slate-600"
                    >
                      Job number
                      {jobForm.categoryId > 0 ? (
                        <span
                          id="job-jobNo-preview"
                          className="font-normal text-slate-500"
                        >
                          {jobNoPreviewLoading
                            ? " (…)"
                            : jobNoPreview
                              ? ` (${jobNoPreview})`
                              : null}
                        </span>
                      ) : null}
                    </p>
                    <input
                      id="job-jobNo"
                      type="text"
                      aria-labelledby="orderinfo-jobno-caption"
                      aria-describedby="job-jobNo-preview job-jobNo-error"
                      aria-invalid={jobNoFieldError ? true : undefined}
                      value={jobForm.jobNo}
                      onChange={(e) => {
                        setJobNoFieldError(null);
                        setJobForm((prev) => ({ ...prev, jobNo: e.target.value }));
                      }}
                      maxLength={50}
                      className={`w-full ${ORDER_FIELD_CLASS}${jobNoFieldError ? " border-red-400 focus:border-red-500 focus:ring-red-500" : ""}`}
                    />
                    {jobNoFieldError ? (
                      <p
                        id="job-jobNo-error"
                        className="text-xs text-red-600"
                        role="alert"
                      >
                        {jobNoFieldError}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <p
                      id="orderinfo-orderno-caption"
                      className="text-xs text-slate-600"
                    >
                      Order number <span className="text-red-500">*</span>
                    </p>
                    <input
                      id="job-orderNo"
                      type="text"
                      aria-labelledby="orderinfo-orderno-caption"
                      value={jobForm.orderNo}
                      onChange={(e) =>
                        setJobForm((prev) => ({ ...prev, orderNo: e.target.value }))
                      }
                      onBlur={(e) => void suggestClientFromOrderNo(e.target.value)}
                      placeholder="e.g. ORD-12345"
                      maxLength={50}
                      className={`w-full ${ORDER_FIELD_CLASS}`}
                    />
                  </div>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-1.5">
                      <p
                        id="orderinfo-client-caption"
                        className="text-xs text-slate-600"
                      >
                        Client <span className="text-red-500">*</span>
                      </p>
                      {selectedClientRecord?.remarks?.trim() ? (
                        <ClientNotesPin
                          remarks={selectedClientRecord.remarks}
                          clientId={selectedClientRecord.clientId}
                        />
                      ) : null}
                    </div>
                    <SearchableSelect
                      id="job-clientId"
                      aria-labelledby="orderinfo-client-caption"
                      options={clientSelectOptions}
                      value={jobForm.clientId}
                      onChange={(clientId) => {
                        setOrderNoClientHint(null);
                        setJobForm((prev) => ({ ...prev, clientId }));
                        setSelectedClientRecord(
                          clientResults.find((c) => c.clientId === clientId) ??
                            null
                        );
                      }}
                      onQueryChange={setClientQuery}
                      selectedLabel={
                        selectedClientRecord
                          ? formatClientLabel(selectedClientRecord)
                          : undefined
                      }
                      loading={clientSearchLoading}
                      searchPlaceholder="Search client code or name…"
                      emptyMessage="No clients match"
                    />
                    {orderNoClientHint ? (
                      <p className="text-xs text-amber-700" role="status">
                        Order number matches{" "}
                        <span className="font-medium">
                          {formatClientLabel(orderNoClientHint)}
                        </span>
                      </p>
                    ) : null}
                  </div>
                  </div>
                  <div className="mt-auto flex shrink-0 flex-col gap-0.5">
                    <p
                      id="orderinfo-ref-jobs-caption"
                      className="text-xs text-slate-600"
                    >
                      Referenced jobs
                    </p>
                    {referencedJobs.length > 0 && (
                      <div className="mb-0.5 flex flex-wrap gap-1">
                        {referencedJobs.map((r) => (
                          <span
                            key={r.jobId}
                            className="inline-flex max-w-full items-center gap-0.5 rounded-md border border-slate-200 bg-slate-50 py-0.5 pl-1.5 pr-0.5 text-xs text-slate-800"
                          >
                            <span
                              className="max-w-[min(12rem,100%)] truncate"
                              title={r.jobNo || String(r.jobId)}
                            >
                              {r.jobNo?.trim() ? r.jobNo : `#${r.jobId}`}
                            </span>
                            <button
                              type="button"
                              aria-label="Remove referenced job"
                              className="shrink-0 rounded p-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                              onClick={() =>
                                setReferencedJobs((prev) =>
                                  prev.filter((x) => x.jobId !== r.jobId)
                                )
                              }
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="relative">
                      <input
                        id="job-ref-jobs-search"
                        type="search"
                        autoComplete="off"
                        aria-labelledby="orderinfo-ref-jobs-caption"
                        value={refJobKeyword}
                        onChange={(e) => setRefJobKeyword(e.target.value)}
                        placeholder="Search job no…"
                        className={`w-full ${ORDER_FIELD_CLASS}`}
                      />
                      {refJobKeyword.trim().length > 0 && (
                          <ul
                            className="absolute left-0 right-0 top-full z-20 mt-0.5 max-h-48 overflow-auto rounded-lg border border-slate-200 bg-white py-0.5 text-sm shadow-md"
                            role="listbox"
                          >
                            {refJobSearchLoading && (
                              <li className="px-2.5 py-2 text-slate-500">
                                Searching…
                              </li>
                            )}
                            {!refJobSearchLoading &&
                              refJobResults.map((row) => {
                                const already = referencedJobs.some(
                                  (x) => x.jobId === row.jobId
                                );
                                return (
                                  <li key={row.jobId} className="border-b border-slate-50 last:border-0">
                                    <button
                                      type="button"
                                      role="option"
                                      disabled={already}
                                      className="flex w-full flex-col items-start gap-0 px-2.5 py-2 text-left hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                                      onMouseDown={(e) => e.preventDefault()}
                                      onClick={() => {
                                        if (already) return;
                                        setReferencedJobs((prev) => [
                                          ...prev,
                                          {
                                            jobId: row.jobId,
                                            jobNo: row.jobNo?.trim()
                                              ? row.jobNo
                                              : `#${row.jobId}`,
                                          },
                                        ]);
                                        setRefJobKeyword("");
                                        setRefJobResults([]);
                                      }}
                                    >
                                      <span className="font-medium text-slate-900">
                                        {row.jobNo?.trim()
                                          ? row.jobNo
                                          : `Job #${row.jobId}`}
                                      </span>
                                      <span className="text-xs text-slate-500">
                                        {row.clientName}
                                        {row.orderNo?.trim()
                                          ? ` · ${row.orderNo}`
                                          : ""}
                                      </span>
                                      {already && (
                                        <span className="text-xs text-slate-400">
                                          Already added
                                        </span>
                                      )}
                                    </button>
                                  </li>
                                );
                              })}
                            {!refJobSearchLoading &&
                              refJobResults.length === 0 && (
                                <li className="px-2.5 py-2 text-slate-500">
                                  No jobs match
                                </li>
                              )}
                          </ul>
                        )}
                    </div>
                  </div>
                </div>
              </OrderInfoSubsection>

              <OrderInfoSubsection title="Product & handling">
                <div className="flex min-h-0 flex-1 flex-col gap-1.5">
                <div className="grid min-h-0 flex-1 grid-cols-1 content-start gap-x-3 gap-y-1.5 sm:grid-cols-2">
                  <div className="flex flex-col gap-0.5">
                    <p
                      id="orderinfo-category-caption"
                      className="text-xs text-slate-600"
                    >
                      Category <span className="text-red-500">*</span>
                    </p>
                    <select
                      id="job-categoryId"
                      aria-labelledby="orderinfo-category-caption"
                      value={String(jobForm.categoryId || "")}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v === "__manage__") {
                          openManageCategories((list) => setCategories(list));
                          return;
                        }
                        setJobForm((prev) => ({
                          ...prev,
                          categoryId: v === "" ? 0 : parseInt(v, 10),
                        }));
                      }}
                      required
                      className={`w-full ${ORDER_SELECT_CLASS}`}
                    >
                      <option value="">Select</option>
                      {activeCategories.map((c) => (
                        <option key={c.categoryId} value={c.categoryId}>
                          {c.code} — {c.name}
                        </option>
                      ))}
                      <option value="__manage__">Manage categories...</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <p
                      id="orderinfo-priority-caption"
                      className="text-xs text-slate-600"
                    >
                      Priority <span className="text-red-500">*</span>
                    </p>
                    <select
                      id="job-priority"
                      aria-labelledby="orderinfo-priority-caption"
                      value={jobForm.priority}
                      onChange={(e) =>
                        setJobForm((prev) => ({
                          ...prev,
                          priority: e.target.value
                            ? (parseInt(e.target.value, 10) as 0 | 1 | 2 | 3)
                            : "",
                        }))
                      }
                      required
                      className={`w-full ${ORDER_SELECT_CLASS}`}
                    >
                      <option value="">Select</option>
                      <option value="0">Super Urgent</option>
                      <option value="1">Urgent</option>
                      <option value="2">Normal</option>
                      <option value="3">Low</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-0.5 sm:col-span-2">
                    <p
                      id="orderinfo-pickup-caption"
                      className="text-xs text-slate-600"
                    >
                      Pickup type <span className="text-red-500">*</span>
                    </p>
                    <select
                      id="job-pickupType"
                      aria-labelledby="orderinfo-pickup-caption"
                      value={jobForm.pickupType}
                      onChange={(e) =>
                        setJobForm((prev) => ({
                          ...prev,
                          pickupType: e.target.value as "" | "Pick Up" | "Delivery",
                        }))
                      }
                      required
                      className={`w-full ${ORDER_SELECT_CLASS}`}
                    >
                      <option value="">Select</option>
                      <option value="Pick Up">Pick Up</option>
                      <option value="Delivery">Delivery</option>
                    </select>
                  </div>
                </div>
                <div className="mt-auto grid min-w-0 shrink-0 grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <p className="text-xs text-slate-600">Original document</p>
                    <div
                      className={`${ORDER_INFO_READONLY_BOX_CLASS} flex min-w-0 flex-nowrap items-center gap-2`}
                    >
                      <input
                        id="job-originalFile"
                        type="file"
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
                        className="inline-flex shrink-0 cursor-pointer items-center rounded-md border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        {originalFile ? "Replace" : "Upload file"}
                      </label>
                      {originalFilePreviewUrl && originalFile ? (
                        <button
                          type="button"
                          onClick={() => {
                            window.open(
                              originalFilePreviewUrl,
                              "_blank",
                              "noopener,noreferrer"
                            );
                          }}
                          className="min-w-0 flex-1 truncate text-left text-sm text-[#0070ba] hover:underline"
                          title={`${originalFile.name} — click to view`}
                        >
                          {originalFile.name}
                        </button>
                      ) : (
                        <span className="min-w-0 flex-1 truncate text-sm text-slate-500">
                          No file selected
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <p
                      id="orderinfo-amount-caption"
                      className="text-xs text-slate-600"
                    >
                      Amount (AUD)
                    </p>
                    <input
                      id="job-amount"
                      type="text"
                      inputMode="decimal"
                      aria-labelledby="orderinfo-amount-caption"
                      value={jobForm.amount}
                      onChange={(e) =>
                        setJobForm((prev) => ({
                          ...prev,
                          amount: e.target.value,
                        }))
                      }
                      placeholder="Optional"
                      className={`w-full ${ORDER_FIELD_CLASS}`}
                    />
                  </div>
                </div>
                </div>
              </OrderInfoSubsection>

              <OrderInfoSubsection title="Schedule">
                <div className="grid grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2">
                  <div className="flex flex-col gap-0.5 sm:col-span-2">
                    <p
                      id="orderinfo-orderat-caption"
                      className="text-xs text-slate-600"
                    >
                      Order date <span className="text-red-500">*</span>
                    </p>
                    <input
                      id="job-orderAt"
                      type="date"
                      aria-labelledby="orderinfo-orderat-caption"
                      value={jobForm.orderAt}
                      onChange={(e) =>
                        setJobForm((prev) => ({
                          ...prev,
                          orderAt: e.target.value,
                        }))
                      }
                      required
                      className={`w-full ${ORDER_FIELD_CLASS}`}
                    />
                  </div>
                  <div className="flex flex-col gap-0.5 sm:col-span-2">
                    <p className="text-xs text-slate-600">Created</p>
                    <div className={ORDER_INFO_READONLY_BOX_CLASS}>—</div>
                  </div>
                </div>
              </OrderInfoSubsection>

              <OrderInfoSubsection title="Comments">
                <div className="flex min-h-0 flex-1 flex-col gap-0.5">
                  <p
                    id="orderinfo-remarks-caption"
                    className="shrink-0 text-xs text-slate-600"
                  >
                    Comments
                  </p>
                  <textarea
                    id="job-remarks"
                    aria-labelledby="orderinfo-remarks-caption"
                    value={jobForm.remarks}
                    onChange={(e) =>
                      setJobForm((prev) => ({ ...prev, remarks: e.target.value }))
                    }
                    placeholder="Optional"
                    maxLength={5000}
                    rows={1}
                    className={ORDER_INFO_EDIT_TEXTAREA_CLASS}
                  />
                </div>
              </OrderInfoSubsection>
              </div>
            </OrderInfoGroupList>
          </section>

          {/* 섹션 (메인) — 템플릿 선택 후 섹션 추가 */}
          <section className="w-full rounded-xl border-2 border-slate-300 bg-white p-3 shadow-sm">
            <h2 className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Sections
            </h2>
            <div className="mt-2.5">
            <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
                <select
                  id="add-section-template"
                  className={`${ORDER_SELECT_CLASS} min-w-[10rem]`}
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

            {sections.length === 0 ? (
              <div className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 py-8 text-center text-sm text-slate-500">
                Select a template from the dropdown above and click &quot;Add section&quot;, or choose a template to add.
              </div>
            ) : (
              <ul className="space-y-6">
                {sections.map((sec, sectionIndex) => (
                  <li
                    key={`${sec.templateId}-${sectionIndex}`}
                    className="rounded-md border-2 border-slate-300 bg-white p-4 shadow-sm"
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
                          className={`max-w-[200px] ${ORDER_FIELD_CLASS} py-1`}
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
                      onKeyDown={(e) => handleSectionGridKeyDown(sectionIndex, e)}
                      {...gridContainerProps}
                      role="application"
                      aria-label="Grid (paste from Excel supported)"
                    >
                      <p className="mb-1 text-xs text-slate-500">
                        Paste (Ctrl+V) from Excel. Data will fill from the focused cell by row/column, and extra rows will be added automatically.
                        {" "}Drag across cells to select · Delete to clear · Ctrl+Z to undo.
                      </p>
                      <table
                        className={`w-full min-w-[400px] border-collapse text-left text-sm ${
                          isRangeDragging(sectionIndex) ? "select-none" : ""
                        }`}
                      >
                        <thead>
                          <tr className="border-b border-slate-200 bg-white">
                            <th className="w-8 py-1.5 pr-2 text-slate-500">
                              #
                            </th>
                            {sec.template.fieldsSchema.map((f) => {
                              const headerLabel = formatJobSectionFieldHeaderLabel(
                                f,
                                f.field_id ?? ""
                              );
                              return (
                              <th
                                key={f.field_id}
                                className="py-1.5 pr-2 font-medium text-slate-600"
                                title={
                                  f.label?.trim() && f.field_id
                                    ? f.field_id
                                    : undefined
                                }
                              >
                                {headerLabel}
                                {f.required && (
                                  <span className="ml-0.5 text-red-500">*</span>
                                )}
                              </th>
                            );
                            })}
                            <th className="w-12 py-1.5 text-right text-slate-500">
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {sec.items.map((row, rowIndex) => {
                            const selectedRows = getSectionSelectedRows(sectionIndex);
                            const isSelected = selectedRows.includes(rowIndex);
                            return (
                              <tr
                                key={rowIndex}
                                className={`border-b border-slate-100 bg-white ${
                                  isSelected ? "bg-slate-300" : ""
                                }`}
                              >
                                <td
                                  className="cursor-default py-1 pr-2 text-slate-400 select-none"
                                  onMouseDown={(e) => {
                                    clearGridRange();
                                    focusContainerOf(e.currentTarget);
                                    handleRowHeaderMouseDown(sectionIndex, rowIndex);
                                  }}
                                  onMouseEnter={() =>
                                    handleRowHeaderMouseEnter(sectionIndex, rowIndex)
                                  }
                                  title="Click and drag to select rows"
                                  aria-label={`Row ${rowIndex + 1} selector`}
                                >
                                  {rowIndex + 1}
                                </td>
                                {sec.template.fieldsSchema.map((f, colIndex) => {
                                  const inRange = isCellInRange(
                                    sectionIndex,
                                    rowIndex,
                                    colIndex
                                  );
                                  return (
                                  <td
                                    key={f.field_id}
                                    className="py-1 pr-2"
                                    {...getCellHandlers(sectionIndex, rowIndex, colIndex)}
                                  >
                                    <input
                                      type="text"
                                      {...getCellInputProps(rowIndex, colIndex)}
                                      value={String(row[f.field_id] ?? "")}
                                      onChange={(e) =>
                                        updateSectionItemCell(
                                          sectionIndex,
                                          rowIndex,
                                          f.field_id,
                                          e.target.value
                                        )
                                      }
                                      onFocus={() =>
                                        setActiveCell({
                                          sectionIndex,
                                          rowIndex,
                                          colIndex,
                                        })
                                      }
                                      className={`w-full min-w-[80px] py-1 ${ORDER_FIELD_CLASS} ${
                                        inRange
                                          ? "border-[#0070ba]/50! bg-[#0070ba]/15!"
                                          : isSelected
                                            ? "bg-slate-200"
                                            : ""
                                      }`}
                                    />
                                  </td>
                                  );
                                })}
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
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => addSectionRow(sectionIndex)}
                        className="inline-flex items-center gap-1 rounded-lg border-2 border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 hover:bg-slate-100"
                      >
                        <Plus className="h-3 w-3" />
                        Add row
                      </button>
                      <button
                        type="button"
                        {...gridRangeKeepProps}
                        onClick={() => handleDeleteSelectedRows(sectionIndex)}
                        disabled={getSectionDeleteTargetRows(sectionIndex).length === 0}
                        className="inline-flex items-center gap-1 rounded-lg border-2 border-red-200 bg-white px-2 py-1 text-xs text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                        title="Delete selected rows"
                        aria-label="Delete selected rows"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete selected
                        {(() => {
                          const label = formatDeleteTargetLabel(
                            getSectionDeleteTargetRows(sectionIndex)
                          );
                          return label ? ` (${label})` : null;
                        })()}
                      </button>
                    </div>

                    {sec.stepWorkstations.length > 0 && (
                      <div className="mt-4 rounded-lg border-2 border-slate-200 bg-slate-50 p-3">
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
                              className="flex flex-wrap items-center gap-2 rounded-lg border-2 border-slate-200 bg-white px-2 py-1.5"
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
                                className={`min-w-[140px] py-1 text-xs text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 ${ORDER_SELECT_CLASS}`}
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
                submitting ||
                uploadingOriginalFile ||
                sections.length < 1 ||
                !jobForm.clientId ||
                !jobForm.categoryId ||
                jobForm.priority === "" ||
                jobForm.pickupType === "" ||
                !jobForm.orderAt.trim()
              }
              onClick={handleSubmit}
              title={
                !jobForm.clientId
                  ? "Select a client."
                  : !jobForm.categoryId
                    ? "Select a category."
                    : jobForm.priority === ""
                      ? "Select a priority."
                      : jobForm.pickupType === ""
                        ? "Select a pickup type."
                        : !jobForm.orderAt.trim()
                          ? "Enter order date."
                          : sections.length < 1
                            ? "Add at least one section to submit."
                            : undefined
              }
              className="rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? "Submitting…"
                : uploadingOriginalFile
                  ? "Uploading file…"
                  : "Submit"}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
