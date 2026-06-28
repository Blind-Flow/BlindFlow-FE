"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Pencil, Trash2, X } from "lucide-react";
import {
  getCategoryList,
  createCategory,
  updateCategory,
  deleteCategory,
} from "@/lib/api/categories";
import type {
  CategoryResponse,
  CategoryCreateRequest,
  CategoryUpdateRequest,
} from "@/types/category";

export interface ManageCategoryModalProps {
  open: boolean;
  onClose: () => void;
  /** Full list after load or any successful mutation */
  onCategoriesChange?: (categories: CategoryResponse[]) => void;
}

export function ManageCategoryModal({
  open,
  onClose,
  onCategoriesChange,
}: ManageCategoryModalProps) {
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [addForm, setAddForm] = useState<CategoryCreateRequest>({
    code: "",
    name: "",
    sortOrder: 0,
  });
  const [adding, setAdding] = useState(false);
  const [reactivatingId, setReactivatingId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<CategoryUpdateRequest>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    setLoadError(null);
    setActionError(null);
    setEditingId(null);
    setEditForm({});
    getCategoryList()
      .then((list) => {
        setCategories(list);
        onCategoriesChange?.(list);
      })
      .catch((err) => {
        setLoadError(
          err instanceof Error ? err.message : "Failed to load categories."
        );
      });
  }, [open, onCategoriesChange]);

  const handleAddCategory = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!addForm.code.trim() || !addForm.name.trim()) return;
      setAdding(true);
      setActionError(null);
      try {
        const created = await createCategory({
          code: addForm.code.trim(),
          name: addForm.name.trim(),
          sortOrder: addForm.sortOrder,
        });
        let nextList: CategoryResponse[] = [];
        setCategories((prev) => {
          nextList = [...prev, created];
          return nextList;
        });
        onCategoriesChange?.(nextList);
        setAddForm({ code: "", name: "", sortOrder: 0 });
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : "Failed to add category."
        );
      } finally {
        setAdding(false);
      }
    },
    [addForm, onCategoriesChange]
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
      setActionError(null);
      try {
        const updated = await updateCategory(categoryId, editForm);
        let nextList: CategoryResponse[] = [];
        setCategories((prev) => {
          nextList = prev.map((c) =>
            c.categoryId === categoryId ? updated : c
          );
          return nextList;
        });
        onCategoriesChange?.(nextList);
        setEditingId(null);
        setEditForm({});
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : "Failed to update category."
        );
      }
    },
    [editForm, onCategoriesChange]
  );

  const handleDeleteCategory = useCallback(
    async (categoryId: number) => {
      if (!confirm("Disable this category?")) return;
      setActionError(null);
      try {
        await deleteCategory(categoryId);
        let nextList: CategoryResponse[] = [];
        setCategories((prev) => {
          nextList = prev.map((c) =>
            c.categoryId === categoryId ? { ...c, isActive: false } : c
          );
          return nextList;
        });
        onCategoriesChange?.(nextList);
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : "Failed to delete category."
        );
      }
    },
    [onCategoriesChange]
  );

  const handleReactivateCategory = useCallback(
    async (categoryId: number) => {
      setReactivatingId(categoryId);
      setActionError(null);
      try {
        const updated = await updateCategory(categoryId, { isActive: true });
        let nextList: CategoryResponse[] = [];
        setCategories((prev) => {
          nextList = prev.map((c) =>
            c.categoryId === categoryId ? updated : c
          );
          return nextList;
        });
        onCategoriesChange?.(nextList);
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : "Failed to reactivate category."
        );
      } finally {
        setReactivatingId(null);
      }
    },
    [onCategoriesChange]
  );

  if (!open) return null;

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
        aria-labelledby="manage-category-modal-title"
        className="max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-xl border-2 border-slate-300 bg-white shadow-xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2
            id="manage-category-modal-title"
            className="text-sm font-semibold uppercase tracking-wide text-slate-600"
          >
            Category management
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

        <div className="max-h-[calc(90vh-3.5rem)] overflow-y-auto p-4">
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

          {!loadError && (
            <>
              <form
                onSubmit={handleAddCategory}
                className="mb-4 flex flex-wrap items-end gap-2 rounded-lg border-2 border-dashed border-slate-300 bg-white p-3"
              >
                <div className="flex flex-col gap-1">
                  <label htmlFor="modal-cat-code" className="text-xs text-slate-600">
                    Code
                  </label>
                  <input
                    id="modal-cat-code"
                    type="text"
                    value={addForm.code}
                    onChange={(e) =>
                      setAddForm((prev) => ({ ...prev, code: e.target.value }))
                    }
                    placeholder="e.g. G"
                    maxLength={10}
                    className="w-24 rounded-lg border-2 border-slate-200 bg-slate-50 px-2 py-1.5 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="modal-cat-name" className="text-xs text-slate-600">
                    Name
                  </label>
                  <input
                    id="modal-cat-name"
                    type="text"
                    value={addForm.name}
                    onChange={(e) =>
                      setAddForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder="e.g. Blinds"
                    maxLength={50}
                    className="w-32 rounded-lg border-2 border-slate-200 bg-slate-50 px-2 py-1.5 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="modal-cat-sort" className="text-xs text-slate-600">
                    Sort order
                  </label>
                  <input
                    id="modal-cat-sort"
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
                    className="w-16 rounded-lg border-2 border-slate-200 bg-slate-50 px-2 py-1.5 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
                  />
                </div>
                <button
                  type="submit"
                  disabled={adding || !addForm.code.trim() || !addForm.name.trim()}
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
                    {sortedCategories.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-6 text-center text-slate-500"
                        >
                          No categories.
                        </td>
                      </tr>
                    ) : (
                      sortedCategories.map((c) => (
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
                                  className="w-20 rounded-lg border-2 border-slate-200 bg-slate-50 px-1.5 py-0.5 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]/20"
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
                                  className="w-28 rounded-lg border-2 border-slate-200 bg-slate-50 px-1.5 py-0.5 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]/20"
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
                                  className="w-14 rounded-lg border-2 border-slate-200 bg-slate-50 px-1.5 py-0.5 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]/20"
                                />
                              </td>
                              <td className="py-2 pr-2">—</td>
                              <td className="py-2 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateCategory(c.categoryId)}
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
                                  <span className="text-green-600">Active</span>
                                ) : (
                                  <span className="text-slate-400">Inactive</span>
                                )}
                              </td>
                              <td className="py-2 text-right">
                                {c.isActive ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => startEdit(c)}
                                      disabled={editingId !== null || reactivatingId !== null}
                                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-40"
                                      title="Edit"
                                      aria-label="Edit"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteCategory(c.categoryId)}
                                      disabled={editingId !== null || reactivatingId !== null}
                                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                                      title="Disable"
                                      aria-label="Disable"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleReactivateCategory(c.categoryId)}
                                    disabled={reactivatingId === c.categoryId || editingId !== null}
                                    className="text-sm text-[#0070ba] hover:underline disabled:opacity-50"
                                  >
                                    {reactivatingId === c.categoryId
                                      ? "Reactivating…"
                                      : "Reactivate"}
                                  </button>
                                )}
                              </td>
                            </>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
