"use client";
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ChevronRight, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import {
  createFabric,
  deactivateFabric,
  findInactiveFabricByNameColourAndWidth,
  getFabrics,
  patchFabric,
} from "@/lib/api/officeFabrics";
import { OfficeApiError, isOfficeForbiddenError } from "@/lib/api/office";
import {
  fabricErrorMessage,
  isFabricConflict,
} from "@/lib/office/fabricApiErrors";
import { parsePositiveIntRollWidthMm } from "@/lib/office/fabricFormUtils";
import {
  allFabricAccordionKeys,
  fabricAccordionCollapsedKeys,
  fabricNameColourGroupKey,
  fabricNameGroupKey,
  filterFabricNameGroupsBySearch,
  groupFabricsByName,
} from "@/lib/office/groupFabricsByName";
import { OfficeEquipmentForbiddenNotice } from "@/app/office/_components/OfficeEquipmentForbiddenNotice";
import type { FabricResponse } from "@/types/fabric";
export interface ManageFabricsModalProps {
  open: boolean;
  onClose: () => void;
  onFabricsChange?: (fabrics: FabricResponse[]) => void;
}
type PendingReactivate = {
  fabricId: number;
  name: string;
  colour: string;
  rollWidthMm: number;
};
export function ManageFabricsModal({
  open,
  onClose,
  onFabricsChange,
}: ManageFabricsModalProps) {
  const [fabrics, setFabrics] = useState<FabricResponse[]>([]);
  const [showInactive, setShowInactive] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [addName, setAddName] = useState("");
  const [addColour, setAddColour] = useState("");
  const [addRollWidth, setAddRollWidth] = useState("");
  const [adding, setAdding] = useState(false);
  const [reactivating, setReactivating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [addFieldErrors, setAddFieldErrors] = useState<Record<string, string>>(
    {},
  );
  const [addConflictMessage, setAddConflictMessage] = useState<string | null>(
    null,
  );
  const [pendingReactivate, setPendingReactivate] =
    useState<PendingReactivate | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editColour, setEditColour] = useState("");
  const [editRollWidth, setEditRollWidth] = useState("");
  const [editFieldErrors, setEditFieldErrors] = useState<
    Record<string, string>
  >({});
  const [editConflictMessage, setEditConflictMessage] = useState<string | null>(
    null,
  );
  const [savingEdit, setSavingEdit] = useState(false);
  const [deactivatingId, setDeactivatingId] = useState<number | null>(null);
  const [reactivatingRowId, setReactivatingRowId] = useState<number | null>(
    null,
  );
  const [collapsedAccordionKeys, setCollapsedAccordionKeys] = useState<
    Set<string>
  >(() => new Set());
  /** True until first list load finishes after modal open — then collapse all groups. */
  const pendingCollapseInitRef = useRef(false);
  const [inlineWidthByKey, setInlineWidthByKey] = useState<
    Record<string, string>
  >({});
  const [inlineAddingKey, setInlineAddingKey] = useState<string | null>(null);
  const [inlinePendingByKey, setInlinePendingByKey] = useState<
    Record<string, PendingReactivate>
  >({});
  const [inlineConflictByKey, setInlineConflictByKey] = useState<
    Record<string, string>
  >({});
  const addNameInputRef = useRef<HTMLInputElement>(null);
  const inlineWidthInputRefs = useRef<Record<string, HTMLInputElement | null>>(
    {},
  );
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  const applyCollapseInitForList = useCallback((list: FabricResponse[]) => {
    if (!pendingCollapseInitRef.current) return;
    setCollapsedAccordionKeys(allFabricAccordionKeys(list));
    pendingCollapseInitRef.current = false;
  }, []);

  const loadList = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setForbidden(false);
    try {
      const list = await getFabrics(
        showInactive ? undefined : { active: true },
      );
      setFabrics(list);
      onFabricsChange?.(list);
      applyCollapseInitForList(list);
    } catch (err) {
      if (isOfficeForbiddenError(err)) {
        setForbidden(true);
        setFabrics([]);
        applyCollapseInitForList([]);
        return;
      }
      setLoadError(
        err instanceof Error ? err.message : "Failed to load fabrics.",
      );
      setFabrics([]);
      applyCollapseInitForList([]);
    } finally {
      setLoading(false);
    }
  }, [showInactive, onFabricsChange, applyCollapseInitForList]);
  const cancelEdit = useCallback(() => {
    setEditingId(null);
    setEditName("");
    setEditColour("");
    setEditRollWidth("");
    setEditFieldErrors({});
    setEditConflictMessage(null);
  }, []);
  const resetAddForm = useCallback(() => {
    setAddName("");
    setAddColour("");
    setAddRollWidth("");
    setAddFieldErrors({});
    setAddConflictMessage(null);
    setPendingReactivate(null);
    setActionError(null);
    setDeactivatingId(null);
    setReactivatingRowId(null);
    setReactivating(false);
    setInlineWidthByKey({});
    setInlineAddingKey(null);
    setInlinePendingByKey({});
    setInlineConflictByKey({});
    cancelEdit();
  }, [cancelEdit]);
  useEffect(() => {
    if (open) return;
    setShowInactive(false);
    setSearchQuery("");
    setLoadError(null);
    setForbidden(false);
    setFabrics([]);
    setCollapsedAccordionKeys(new Set());
    pendingCollapseInitRef.current = false;
    resetAddForm();
  }, [open, resetAddForm]);
  useEffect(() => {
    if (!open) return;
    pendingCollapseInitRef.current = true;
    void loadList();
  }, [open, loadList]);
  const expandAccordionPath = useCallback((name: string, colour: string) => {
    setCollapsedAccordionKeys((prev) => {
      const next = new Set(prev);
      next.delete(fabricNameGroupKey(name));
      next.delete(fabricNameColourGroupKey(name, colour));
      return next;
    });
  }, []);
  const parsedRollWidth = useMemo(
    () => parsePositiveIntRollWidthMm(addRollWidth),
    [addRollWidth],
  );
  const parsedEditRollWidth = useMemo(
    () => parsePositiveIntRollWidthMm(editRollWidth),
    [editRollWidth],
  );
  const isActionBusy =
    adding ||
    reactivating ||
    savingEdit ||
    deactivatingId !== null ||
    reactivatingRowId !== null ||
    inlineAddingKey !== null;
  const canSubmitAdd =
    addName.trim() !== "" &&
    addColour.trim() !== "" &&
    parsedRollWidth !== null &&
    !isActionBusy;
  const canSaveEdit =
    editingId !== null &&
    editName.trim() !== "" &&
    editColour.trim() !== "" &&
    parsedEditRollWidth !== null &&
    !isActionBusy;
  const startEdit = useCallback((f: FabricResponse) => {
    setEditingId(f.fabricId);
    setEditName(f.name);
    setEditColour(f.colour);
    setEditRollWidth(String(f.rollWidthMm));
    setEditFieldErrors({});
    setEditConflictMessage(null);
    setActionError(null);
  }, []);
  const startEditWithGroupExpand = useCallback(
    (f: FabricResponse) => {
      expandAccordionPath(f.name, f.colour);
      startEdit(f);
    },
    [expandAccordionPath, startEdit],
  );
  const toggleAccordionCollapsed = useCallback((key: string) => {
    setCollapsedAccordionKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);
  const isAccordionExpanded = useCallback(
    (key: string) => !collapsedAccordionKeys.has(key),
    [collapsedAccordionKeys],
  );
  const tryCreateFabric = useCallback(
    async (
      name: string,
      colour: string,
      rollWidthMm: number,
    ): Promise<
      | { ok: true }
      | { ok: false; fieldErrors?: Record<string, string> }
      | { ok: false; pending: PendingReactivate }
      | { ok: false; conflictMessage: string }
      | { ok: false; error: string }
    > => {
      try {
        await createFabric({ name, colour, rollWidthMm });
        return { ok: true };
      } catch (err) {
        if (err instanceof OfficeApiError && err.fieldErrors) {
          return { ok: false, fieldErrors: err.fieldErrors };
        }
        if (isFabricConflict(err)) {
          try {
            const inactive = await findInactiveFabricByNameColourAndWidth(
              name,
              colour,
              rollWidthMm,
            );
            if (inactive) {
              return {
                ok: false,
                pending: {
                  fabricId: inactive.fabricId,
                  name: inactive.name,
                  colour: inactive.colour,
                  rollWidthMm,
                },
              };
            }
          } catch {
            // fall through
          }
          return {
            ok: false,
            conflictMessage:
              "A fabric with this name, colour, and roll width already exists.",
          };
        }
        return {
          ok: false,
          error: fabricErrorMessage(err, "Failed to add fabric."),
        };
      }
    },
    [],
  );
  const handleUpdateFabric = useCallback(
    async (fabricId: number) => {
      const name = editName.trim();
      const colour = editColour.trim();
      const rollWidthMm = parsePositiveIntRollWidthMm(editRollWidth);
      if (!name || !colour || rollWidthMm === null) return;
      setSavingEdit(true);
      setActionError(null);
      setEditFieldErrors({});
      setEditConflictMessage(null);
      try {
        await patchFabric(fabricId, { name, colour, rollWidthMm });
        expandAccordionPath(name, colour);
        cancelEdit();
        await loadList();
      } catch (err) {
        if (err instanceof OfficeApiError && err.fieldErrors) {
          setEditFieldErrors(err.fieldErrors);
          return;
        }
        if (isFabricConflict(err)) {
          setEditConflictMessage(
            "A fabric with this name, colour, and roll width already exists.",
          );
          return;
        }
        setActionError(fabricErrorMessage(err, "Failed to update fabric."));
      } finally {
        setSavingEdit(false);
      }
    },
    [
      editName,
      editColour,
      editRollWidth,
      cancelEdit,
      loadList,
      expandAccordionPath,
    ],
  );
  const handleAddFabric = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const name = addName.trim();
      const colour = addColour.trim();
      const rollWidthMm = parsePositiveIntRollWidthMm(addRollWidth);
      if (!name || !colour || rollWidthMm === null) return;
      setAdding(true);
      setActionError(null);
      setAddFieldErrors({});
      setAddConflictMessage(null);
      setPendingReactivate(null);
      const result = await tryCreateFabric(name, colour, rollWidthMm);
      if (result.ok) {
        setAddColour("");
        setAddRollWidth("");
        setAddFieldErrors({});
        setAddConflictMessage(null);
        setPendingReactivate(null);
        setActionError(null);
        expandAccordionPath(name, colour);
        await loadList();
        addNameInputRef.current?.focus();
      } else if ("fieldErrors" in result && result.fieldErrors) {
        setAddFieldErrors(result.fieldErrors);
      } else if ("pending" in result && result.pending) {
        setPendingReactivate(result.pending);
      } else if ("conflictMessage" in result && result.conflictMessage) {
        setAddConflictMessage(result.conflictMessage);
      } else if ("error" in result && result.error) {
        setActionError(result.error);
      }
      setAdding(false);
    },
    [
      addName,
      addColour,
      addRollWidth,
      loadList,
      tryCreateFabric,
      expandAccordionPath,
    ],
  );
  const handleReactivatePending = useCallback(async () => {
    if (!pendingReactivate) return;
    setReactivating(true);
    setActionError(null);
    try {
      await patchFabric(pendingReactivate.fabricId, { isActive: true });
      expandAccordionPath(pendingReactivate.name, pendingReactivate.colour);
      resetAddForm();
      await loadList();
      addNameInputRef.current?.focus();
    } catch (err) {
      setActionError(fabricErrorMessage(err, "Failed to reactivate fabric."));
    } finally {
      setReactivating(false);
    }
  }, [pendingReactivate, loadList, resetAddForm, expandAccordionPath]);
  const handleInlineAdd = useCallback(
    async (
      e: React.FormEvent,
      name: string,
      colour: string,
      groupKey: string,
    ) => {
      e.preventDefault();
      const rollWidthMm = parsePositiveIntRollWidthMm(
        inlineWidthByKey[groupKey] ?? "",
      );
      if (rollWidthMm === null || inlineAddingKey !== null) return;
      setInlineAddingKey(groupKey);
      setActionError(null);
      setInlineConflictByKey((prev) => {
        const next = { ...prev };
        delete next[groupKey];
        return next;
      });
      setInlinePendingByKey((prev) => {
        const next = { ...prev };
        delete next[groupKey];
        return next;
      });
      const result = await tryCreateFabric(name, colour, rollWidthMm);
      if (result.ok) {
        setInlineWidthByKey((prev) => ({ ...prev, [groupKey]: "" }));
        expandAccordionPath(name, colour);
        await loadList();
        inlineWidthInputRefs.current[groupKey]?.focus();
      } else if ("fieldErrors" in result && result.fieldErrors?.rollWidthMm) {
        setInlineConflictByKey((prev) => ({
          ...prev,
          [groupKey]: result.fieldErrors!.rollWidthMm!,
        }));
      } else if ("pending" in result && result.pending) {
        setInlinePendingByKey((prev) => ({
          ...prev,
          [groupKey]: result.pending,
        }));
      } else if ("conflictMessage" in result && result.conflictMessage) {
        setInlineConflictByKey((prev) => ({
          ...prev,
          [groupKey]: result.conflictMessage,
        }));
      } else if ("error" in result && result.error) {
        setActionError(result.error);
      }
      setInlineAddingKey(null);
    },
    [
      inlineWidthByKey,
      inlineAddingKey,
      tryCreateFabric,
      loadList,
      expandAccordionPath,
    ],
  );
  const handleInlineReactivate = useCallback(
    async (groupKey: string, pending: PendingReactivate) => {
      setInlineAddingKey(groupKey);
      setActionError(null);
      try {
        await patchFabric(pending.fabricId, { isActive: true });
        setInlineWidthByKey((prev) => ({ ...prev, [groupKey]: "" }));
        setInlinePendingByKey((prev) => {
          const next = { ...prev };
          delete next[groupKey];
          return next;
        });
        expandAccordionPath(pending.name, pending.colour);
        await loadList();
        inlineWidthInputRefs.current[groupKey]?.focus();
      } catch (err) {
        setActionError(fabricErrorMessage(err, "Failed to reactivate fabric."));
      } finally {
        setInlineAddingKey(null);
      }
    },
    [loadList, expandAccordionPath],
  );
  const handleDeactivateFabric = useCallback(
    async (f: FabricResponse) => {
      const label = `${f.name} · ${f.colour} (${f.rollWidthMm.toLocaleString()} mm)`;
      if (!confirm(`Deactivate ${label}?`)) return;
      setDeactivatingId(f.fabricId);
      setActionError(null);
      if (editingId === f.fabricId) cancelEdit();
      try {
        await deactivateFabric(f.fabricId);
        await loadList();
      } catch (err) {
        setActionError(fabricErrorMessage(err, "Failed to deactivate fabric."));
      } finally {
        setDeactivatingId(null);
      }
    },
    [editingId, cancelEdit, loadList],
  );
  const handleReactivateRow = useCallback(
    async (fabricId: number) => {
      setReactivatingRowId(fabricId);
      setActionError(null);
      try {
        await patchFabric(fabricId, { isActive: true });
        await loadList();
      } catch (err) {
        setActionError(fabricErrorMessage(err, "Failed to reactivate fabric."));
      } finally {
        setReactivatingRowId(null);
      }
    },
    [loadList],
  );
  const prevSearchQueryRef = useRef("");
  const fabricNameGroups = useMemo(() => {
    const groups = groupFabricsByName(fabrics);
    return filterFabricNameGroupsBySearch(groups, searchQuery);
  }, [fabrics, searchQuery]);
  useEffect(() => {
    if (!open) {
      prevSearchQueryRef.current = "";
      return;
    }
    const q = searchQuery.trim();
    const prevQ = prevSearchQueryRef.current.trim();
    prevSearchQueryRef.current = searchQuery;
    if (q) {
      setCollapsedAccordionKeys(
        fabricAccordionCollapsedKeys(fabrics, fabricNameGroups),
      );
      return;
    }
    if (prevQ) {
      setCollapsedAccordionKeys(allFabricAccordionKeys(fabrics));
    }
  }, [open, searchQuery, fabrics, fabricNameGroups]);
  const renderFabricRow = (f: FabricResponse) => (
    <tr
      key={f.fabricId}
      className={`border-b border-slate-100 ${
        !f.isActive ? "bg-slate-50 text-slate-500" : ""
      } ${editingId === f.fabricId ? "bg-[#0070ba]/5" : ""}`}
    >
      {editingId === f.fabricId ? (
        <>
          <td className="py-1 pl-10 pr-2 align-top" colSpan={2}>
            <div className="flex flex-wrap gap-2">
              <div className="min-w-[6rem] flex-1">
                <span className="mb-0.5 block text-xs text-slate-500">
                  Name
                </span>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => {
                    setEditName(e.target.value);
                    setEditConflictMessage(null);
                  }}
                  maxLength={100}
                  aria-invalid={Boolean(editFieldErrors.name)}
                  className="w-full rounded-lg border-2 border-slate-200 bg-slate-50 px-1.5 py-0.5 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]/20"
                />
                {editFieldErrors.name && (
                  <p className="mt-0.5 text-xs text-red-700">
                    {editFieldErrors.name}
                  </p>
                )}
              </div>
              <div className="min-w-[5rem] flex-1">
                <span className="mb-0.5 block text-xs text-slate-500">
                  Colour
                </span>
                <input
                  type="text"
                  value={editColour}
                  onChange={(e) => {
                    setEditColour(e.target.value);
                    setEditConflictMessage(null);
                  }}
                  maxLength={100}
                  aria-invalid={Boolean(editFieldErrors.colour)}
                  className="w-full rounded-lg border-2 border-slate-200 bg-slate-50 px-1.5 py-0.5 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]/20"
                />
                {editFieldErrors.colour && (
                  <p className="mt-0.5 text-xs text-red-700">
                    {editFieldErrors.colour}
                  </p>
                )}
              </div>
            </div>
          </td>
          <td className="py-1 pr-2 align-top">
            <span className="mb-0.5 block text-xs text-slate-500">
              Roll width
            </span>
            <div className="flex items-center gap-1">
              <input
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={editRollWidth}
                onChange={(e) => {
                  setEditRollWidth(e.target.value);
                  setEditConflictMessage(null);
                }}
                aria-invalid={Boolean(
                  editFieldErrors.rollWidthMm || editConflictMessage,
                )}
                className="w-20 rounded-lg border-2 border-slate-200 bg-slate-50 px-1.5 py-0.5 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]/20"
              />
              <span className="text-xs text-slate-500">mm</span>
            </div>
            {(editFieldErrors.rollWidthMm || editConflictMessage) && (
              <p className="mt-0.5 text-xs text-red-700">
                {editFieldErrors.rollWidthMm ?? editConflictMessage}
              </p>
            )}
          </td>
          <td className="py-2 text-right align-top">
            <button
              type="button"
              onClick={() => void handleUpdateFabric(f.fabricId)}
              disabled={!canSaveEdit}
              className="mr-1 text-[#0070ba] hover:underline disabled:opacity-50"
            >
              {savingEdit ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              onClick={cancelEdit}
              disabled={savingEdit}
              className="text-slate-500 hover:underline disabled:opacity-50"
            >
              Cancel
            </button>
          </td>
        </>
      ) : (
        <>
          <td className="py-2 pl-10 pr-2" colSpan={2} />
          <td className="py-2 pr-2">
            {f.rollWidthMm.toLocaleString()} mm
            {!f.isActive && (
              <span className="ml-2 text-xs text-slate-400">Inactive</span>
            )}
          </td>
          <td className="py-2 text-right">
            {f.isActive ? (
              <>
                <button
                  type="button"
                  onClick={() => startEditWithGroupExpand(f)}
                  disabled={editingId !== null || isActionBusy}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-40"
                  title="Edit"
                  aria-label="Edit"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeactivateFabric(f)}
                  disabled={isActionBusy || editingId !== null}
                  className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                  title="Deactivate"
                  aria-label="Deactivate"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void handleReactivateRow(f.fabricId)}
                disabled={isActionBusy || editingId !== null}
                className="text-sm text-[#0070ba] hover:underline disabled:opacity-50"
              >
                {reactivatingRowId === f.fabricId
                  ? "Reactivating…"
                  : "Reactivate"}
              </button>
            )}
          </td>
        </>
      )}
    </tr>
  );
  const renderInlineAddRow = (
    name: string,
    colour: string,
    groupKey: string,
  ) => {
    const widthValue = inlineWidthByKey[groupKey] ?? "";
    const parsed = parsePositiveIntRollWidthMm(widthValue);
    const canSubmit =
      parsed !== null && inlineAddingKey === null && !isActionBusy;
    const inlinePending = inlinePendingByKey[groupKey];
    const inlineConflict = inlineConflictByKey[groupKey];
    const isAdding = inlineAddingKey === groupKey;
    return (
      <>
        {inlinePending && (
          <tr className="border-b border-amber-100 bg-amber-50/80">
            <td colSpan={4} className="py-2 pl-10 pr-2">
              <div className="flex flex-col gap-2 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between">
                <p>
                  <span className="font-medium">
                    {inlinePending.rollWidthMm.toLocaleString()} mm
                  </span>{" "}
                  exists but is inactive.
                </p>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void handleInlineReactivate(groupKey, inlinePending)
                    }
                    disabled={isActionBusy}
                    className="rounded-lg border border-[#0070ba] bg-white px-3 py-1 text-sm font-medium text-[#0070ba] hover:bg-[#0070ba]/5 disabled:opacity-50"
                  >
                    {isAdding ? "Reactivating…" : "Reactivate"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setInlinePendingByKey((prev) => {
                        const next = { ...prev };
                        delete next[groupKey];
                        return next;
                      })
                    }
                    disabled={isActionBusy}
                    className="rounded-lg px-3 py-1 text-sm text-slate-600 hover:underline disabled:opacity-50"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            </td>
          </tr>
        )}
        <tr className="border-b border-slate-100 bg-slate-50/50">
          <td colSpan={4} className="py-2 pl-10 pr-2">
            <form
              onSubmit={(e) => void handleInlineAdd(e, name, colour, groupKey)}
              className="flex flex-wrap items-center gap-2"
            >
              <label htmlFor={`inline-width-${groupKey}`} className="sr-only">
                Roll width for {name} {colour}
              </label>
              <input
                id={`inline-width-${groupKey}`}
                ref={(el) => {
                  inlineWidthInputRefs.current[groupKey] = el;
                }}
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={widthValue}
                onChange={(e) => {
                  setInlineWidthByKey((prev) => ({
                    ...prev,
                    [groupKey]: e.target.value,
                  }));
                  setInlineConflictByKey((prev) => {
                    const next = { ...prev };
                    delete next[groupKey];
                    return next;
                  });
                  setInlinePendingByKey((prev) => {
                    const next = { ...prev };
                    delete next[groupKey];
                    return next;
                  });
                }}
                placeholder="Roll width (mm)"
                disabled={isActionBusy}
                aria-invalid={Boolean(inlineConflict)}
                className="w-28 rounded-lg border-2 border-slate-200 bg-white px-2 py-1 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]/20 disabled:opacity-50"
              />
              <span className="text-sm text-slate-500">mm</span>
              <button
                type="submit"
                disabled={!canSubmit}
                className="inline-flex items-center gap-1 rounded-lg border border-[#0070ba] bg-white px-2.5 py-1 text-sm font-medium text-[#0070ba] hover:bg-[#0070ba]/5 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                {isAdding ? "Adding…" : "Add width"}
              </button>
              {inlineConflict && (
                <p className="w-full text-xs text-red-700">{inlineConflict}</p>
              )}
            </form>
          </td>
        </tr>
      </>
    );
  };
  if (!open) return null;
  const body = forbidden ? (
    <OfficeEquipmentForbiddenNotice />
  ) : (
    <>
      {loadError && (
        <p className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {loadError}
        </p>
      )}
      {actionError && (
        <p className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {actionError}
        </p>
      )}
      {pendingReactivate && (
        <div
          className="mb-3 flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between"
          role="status"
        >
          <p>
            <span className="font-medium">{pendingReactivate.name}</span>
            {" · "}
            <span className="font-medium">{pendingReactivate.colour}</span>
            {" at "}
            <span className="font-medium">
              {pendingReactivate.rollWidthMm.toLocaleString()} mm
            </span>{" "}
            exists but is inactive.
          </p>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => void handleReactivatePending()}
              disabled={isActionBusy}
              className="rounded-lg border border-[#0070ba] bg-white px-3 py-1 text-sm font-medium text-[#0070ba] hover:bg-[#0070ba]/5 disabled:opacity-50"
            >
              {reactivating ? "Reactivating…" : "Reactivate"}
            </button>
            <button
              type="button"
              onClick={() => setPendingReactivate(null)}
              disabled={isActionBusy}
              className="rounded-lg px-3 py-1 text-sm text-slate-600 hover:underline disabled:opacity-50"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
      {!loadError && (
        <>
          <form
            onSubmit={handleAddFabric}
            className="mb-4 flex flex-wrap items-end gap-2 rounded-lg border-2 border-dashed border-slate-300 bg-white p-3"
          >
            <div className="flex min-w-[7rem] flex-1 flex-col gap-1">
              <label
                htmlFor="modal-fabric-name"
                className="text-xs text-slate-600"
              >
                Name
              </label>
              <input
                ref={addNameInputRef}
                id="modal-fabric-name"
                type="text"
                value={addName}
                onChange={(e) => {
                  setAddName(e.target.value);
                  setAddConflictMessage(null);
                  setPendingReactivate(null);
                }}
                placeholder="e.g. BLACKOUT"
                maxLength={100}
                aria-invalid={Boolean(addFieldErrors.name)}
                aria-describedby={
                  addFieldErrors.name ? "modal-fabric-name-err" : undefined
                }
                className="rounded-lg border-2 border-slate-200 bg-slate-50 px-2 py-1.5 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
              />
              {addFieldErrors.name && (
                <p id="modal-fabric-name-err" className="text-xs text-red-700">
                  {addFieldErrors.name}
                </p>
              )}
            </div>
            <div className="flex min-w-[6rem] flex-1 flex-col gap-1">
              <label
                htmlFor="modal-fabric-colour"
                className="text-xs text-slate-600"
              >
                Colour
              </label>
              <input
                id="modal-fabric-colour"
                type="text"
                value={addColour}
                onChange={(e) => {
                  setAddColour(e.target.value);
                  setAddConflictMessage(null);
                  setPendingReactivate(null);
                }}
                placeholder="e.g. IVORY"
                maxLength={100}
                aria-invalid={Boolean(addFieldErrors.colour)}
                aria-describedby={
                  addFieldErrors.colour ? "modal-fabric-colour-err" : undefined
                }
                className="rounded-lg border-2 border-slate-200 bg-slate-50 px-2 py-1.5 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
              />
              {addFieldErrors.colour && (
                <p
                  id="modal-fabric-colour-err"
                  className="text-xs text-red-700"
                >
                  {addFieldErrors.colour}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-1">
              <label
                htmlFor="modal-fabric-roll-width"
                className="text-xs text-slate-600"
              >
                Roll width
              </label>
              <div className="flex items-center gap-1">
                <input
                  id="modal-fabric-roll-width"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  value={addRollWidth}
                  onChange={(e) => {
                    setAddRollWidth(e.target.value);
                    setAddConflictMessage(null);
                    setPendingReactivate(null);
                  }}
                  placeholder="2800"
                  aria-invalid={Boolean(
                    addFieldErrors.rollWidthMm || addConflictMessage,
                  )}
                  aria-describedby={
                    addFieldErrors.rollWidthMm || addConflictMessage
                      ? "modal-fabric-roll-width-err"
                      : undefined
                  }
                  className="w-24 rounded-lg border-2 border-slate-200 bg-slate-50 px-2 py-1.5 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
                />
                <span className="text-sm text-slate-500">mm</span>
              </div>
              {(addFieldErrors.rollWidthMm || addConflictMessage) && (
                <p
                  id="modal-fabric-roll-width-err"
                  className="max-w-[12rem] text-xs text-red-700"
                >
                  {addFieldErrors.rollWidthMm ?? addConflictMessage}
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={!canSubmitAdd}
              className="inline-flex items-center gap-1 rounded-lg border border-[#0070ba] bg-white px-3 py-1.5 text-sm font-medium text-[#0070ba] hover:bg-[#0070ba]/5 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {adding ? "Adding…" : "Add"}
            </button>
          </form>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative min-w-0 flex-1 sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name or colour…"
                className="w-full rounded-lg border-2 border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
                aria-label="Search fabrics by name or colour"
              />
            </div>
            <label className="flex shrink-0 cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#0070ba] focus:ring-[#0070ba]/20"
              />
              Show inactive
            </label>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[360px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600">
                  <th className="w-8 py-2 pr-2" aria-hidden />
                  <th className="py-2 pr-2" colSpan={2}>
                    Roll width
                  </th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              {loading ? (
                <tbody>
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-500">
                      Loading…
                    </td>
                  </tr>
                </tbody>
              ) : fabricNameGroups.length === 0 ? (
                <tbody>
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-500">
                      {fabrics.length === 0
                        ? "No fabrics."
                        : "No fabrics match your search."}
                    </td>
                  </tr>
                </tbody>
              ) : (
                fabricNameGroups.map((nameGroup) => {
                  const nameExpanded = isAccordionExpanded(nameGroup.key);
                  const colourLabel =
                    nameGroup.colourCount === 1
                      ? "1 colour"
                      : `${nameGroup.colourCount} colours`;
                  const widthLabel =
                    nameGroup.totalWidthCount === 1
                      ? "1 roll width"
                      : `${nameGroup.totalWidthCount} roll widths`;
                  const nameSummaryParts = [colourLabel, widthLabel];
                  if (showInactive && nameGroup.inactiveCount > 0) {
                    nameSummaryParts.push(
                      `${nameGroup.inactiveCount} inactive`,
                    );
                  }
                  return (
                    <tbody
                      key={nameGroup.key}
                      className="border-t border-slate-200"
                    >
                      <tr className="bg-slate-100/70">
                        <td colSpan={4} className="p-0">
                          <button
                            type="button"
                            onClick={() =>
                              toggleAccordionCollapsed(nameGroup.key)
                            }
                            className="flex w-full items-center gap-2 px-2 py-2.5 text-left hover:bg-slate-100"
                            aria-expanded={nameExpanded}
                          >
                            <ChevronRight
                              className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                                nameExpanded ? "rotate-90" : ""
                              }`}
                              aria-hidden
                            />
                            <span className="font-semibold text-slate-900">
                              {nameGroup.name}
                            </span>
                            <span className="text-xs text-slate-500">
                              {nameSummaryParts.join(" · ")}
                            </span>
                          </button>
                        </td>
                      </tr>
                      {nameExpanded
                        ? nameGroup.colours.map((colourGroup) => {
                            const colourExpanded = isAccordionExpanded(
                              colourGroup.key,
                            );
                            const cWidthLabel =
                              colourGroup.items.length === 1
                                ? "1 roll width"
                                : `${colourGroup.items.length} roll widths`;
                            const colourSummaryParts = [cWidthLabel];
                            if (
                              showInactive &&
                              colourGroup.inactiveCount > 0
                            ) {
                              colourSummaryParts.push(
                                `${colourGroup.inactiveCount} inactive`,
                              );
                            }
                            return (
                              <Fragment key={colourGroup.key}>
                                <tr className="bg-slate-50/80">
                                  <td colSpan={4} className="p-0">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        toggleAccordionCollapsed(
                                          colourGroup.key,
                                        )
                                      }
                                      className="flex w-full items-center gap-2 py-2 pl-6 pr-2 text-left hover:bg-slate-100/80"
                                      aria-expanded={colourExpanded}
                                    >
                                      <ChevronRight
                                        className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                                          colourExpanded ? "rotate-90" : ""
                                        }`}
                                        aria-hidden
                                      />
                                      <span className="font-medium text-slate-800">
                                        {colourGroup.colour}
                                      </span>
                                      <span className="text-xs text-slate-500">
                                        {colourSummaryParts.join(" · ")}
                                      </span>
                                    </button>
                                  </td>
                                </tr>
                                {colourExpanded ? (
                                  <>
                                    {colourGroup.items.map((f) =>
                                      renderFabricRow(f),
                                    )}
                                    {renderInlineAddRow(
                                      nameGroup.name,
                                      colourGroup.colour,
                                      colourGroup.key,
                                    )}
                                  </>
                                ) : null}
                              </Fragment>
                            );
                          })
                        : null}
                    </tbody>
                  );
                })
              )}
            </table>
          </div>
        </>
      )}
    </>
  );
  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 p-4"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="manage-fabrics-modal-title"
        className="flex h-[min(90vh,calc(100vh-2rem))] min-h-[min(90vh,calc(100vh-2rem))] w-full max-w-3xl shrink-0 flex-col overflow-hidden rounded-xl border-2 border-slate-300 bg-white shadow-xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2
            id="manage-fabrics-modal-title"
            className="text-sm font-semibold uppercase tracking-wide text-slate-600"
          >
            Fabric management
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {body}
        </div>
      </div>
    </div>
  );
}
