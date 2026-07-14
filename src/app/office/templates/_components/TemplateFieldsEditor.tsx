"use client";

import {
  useCallback,
  useRef,
  useState,
  type DragEvent,
} from "react";
import { ChevronLeft, ChevronRight, GripVertical, Trash2 } from "lucide-react";
import type { SelectOption } from "@/types/template";
import { ORDER_INFO_EDIT_CONTROL_INNER_CLASS as FIELD_INPUT_CLASS } from "@/app/office/_components/orderInfoAppearance";

export type TemplateFieldEditorItem = {
  fieldId?: number;
  label: string;
  type?: string;
  selectOptions?: SelectOption[];
};

type TemplateFieldsEditorProps = {
  fields: TemplateFieldEditorItem[];
  onRemoveField: (fieldIndex: number) => void;
  onReorderFields: (fromIndex: number, toIndex: number) => void;
  onUpdateLabel: (fieldIndex: number, label: string) => void;
  onUpdateSelectOptions?: (fieldIndex: number, options: SelectOption[]) => void;
};

export function TemplateFieldsEditor({
  fields,
  onRemoveField,
  onReorderFields,
  onUpdateLabel,
  onUpdateSelectOptions,
}: TemplateFieldsEditorProps) {
  const showSelectOptionsRow =
    onUpdateSelectOptions != null &&
    fields.some((f) => f.type === "SELECT" || f.type === "RADIO");

  const scrollRef = useRef<HTMLDivElement>(null);
  const dragFromRef = useRef<number | null>(null);
  const [dragFromIndex, setDragFromIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const clearDragState = useCallback(() => {
    dragFromRef.current = null;
    setDragFromIndex(null);
    setDragOverIndex(null);
  }, []);

  const autoScrollWhileDragging = useCallback((clientX: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const edge = 48;
    if (clientX < rect.left + edge) {
      el.scrollLeft -= 18;
    } else if (clientX > rect.right - edge) {
      el.scrollLeft += 18;
    }
  }, []);

  const handleDragStart = useCallback(
    (fieldIndex: number, e: DragEvent<HTMLButtonElement>) => {
      dragFromRef.current = fieldIndex;
      setDragFromIndex(fieldIndex);
      setDragOverIndex(fieldIndex);
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", String(fieldIndex));
    },
    []
  );

  const handleColumnDragOver = useCallback(
    (fieldIndex: number, e: DragEvent<HTMLTableCellElement>) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      if (dragFromRef.current == null) return;
      setDragOverIndex(fieldIndex);
      autoScrollWhileDragging(e.clientX);
    },
    [autoScrollWhileDragging]
  );

  const handleDrop = useCallback(
    (toIndex: number, e: DragEvent<HTMLTableCellElement>) => {
      e.preventDefault();
      const fromIndex = dragFromRef.current;
      clearDragState();
      if (fromIndex == null || fromIndex === toIndex) return;
      onReorderFields(fromIndex, toIndex);
    },
    [clearDragState, onReorderFields]
  );

  return (
    <div ref={scrollRef} className="overflow-x-auto">
      <table className="w-full min-w-[400px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50">
            {fields.map((field, fieldIndex) => {
              const isDragging = dragFromIndex === fieldIndex;
              const isDropTarget =
                dragOverIndex === fieldIndex &&
                dragFromIndex != null &&
                dragFromIndex !== fieldIndex;

              return (
                <th
                  key={field.fieldId ?? `field-${fieldIndex}`}
                  className={`min-w-[120px] align-top py-1.5 pr-2 font-normal transition-colors ${
                    isDragging ? "opacity-50" : ""
                  } ${isDropTarget ? "bg-sky-50 ring-1 ring-inset ring-sky-300" : ""}`}
                  onDragOver={(e) => handleColumnDragOver(fieldIndex, e)}
                  onDrop={(e) => handleDrop(fieldIndex, e)}
                  onDragLeave={() => {
                    if (dragOverIndex === fieldIndex) {
                      setDragOverIndex(null);
                    }
                  }}
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        draggable
                        onDragStart={(e) => handleDragStart(fieldIndex, e)}
                        onDragEnd={clearDragState}
                        className="cursor-grab rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 active:cursor-grabbing"
                        aria-label={`Drag to reorder field ${fieldIndex + 1}`}
                        title="Drag to reorder"
                      >
                        <GripVertical className="h-3.5 w-3.5" aria-hidden />
                      </button>
                      <span className="text-xs font-medium text-slate-500">
                        {fieldIndex + 1}
                      </span>
                    </div>
                    <input
                      type="text"
                      value={field.label}
                      onChange={(e) =>
                        onUpdateLabel(fieldIndex, e.target.value)
                      }
                      placeholder="Label"
                      className={`w-full min-w-[100px] py-1 ${FIELD_INPUT_CLASS}`}
                    />
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          onReorderFields(fieldIndex, fieldIndex - 1)
                        }
                        disabled={fieldIndex === 0}
                        className="rounded p-1 text-slate-400 hover:text-slate-600 disabled:opacity-40"
                        aria-label="Move field left"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onReorderFields(fieldIndex, fieldIndex + 1)
                        }
                        disabled={fieldIndex === fields.length - 1}
                        className="rounded p-1 text-slate-400 hover:text-slate-600 disabled:opacity-40"
                        aria-label="Move field right"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveField(fieldIndex)}
                        className="rounded p-1 text-slate-400 hover:text-red-600"
                        aria-label="Remove field"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </th>
              );
            })}
          </tr>
        </thead>
        {showSelectOptionsRow ? (
          <tbody>
            <tr className="border-b border-slate-100 bg-white">
              {fields.map((field, fieldIndex) => (
                <td
                  key={`opts-${field.fieldId ?? fieldIndex}`}
                  className={`min-w-[120px] align-top py-2 pr-2 transition-colors ${
                    dragFromIndex === fieldIndex ? "opacity-50" : ""
                  } ${
                    dragOverIndex === fieldIndex &&
                    dragFromIndex != null &&
                    dragFromIndex !== fieldIndex
                      ? "bg-sky-50"
                      : ""
                  }`}
                  onDragOver={(e) => handleColumnDragOver(fieldIndex, e)}
                  onDrop={(e) => handleDrop(fieldIndex, e)}
                >
                  {(field.type === "SELECT" || field.type === "RADIO") &&
                  onUpdateSelectOptions ? (
                    <SelectOptionsEditor
                      options={field.selectOptions ?? []}
                      onChange={(opts) =>
                        onUpdateSelectOptions(fieldIndex, opts)
                      }
                    />
                  ) : null}
                </td>
              ))}
            </tr>
          </tbody>
        ) : null}
      </table>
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
    onChange(options.map((o, i) => (i === index ? { ...o, ...patch } : o)));
  };

  return (
    <div>
      <span className="text-xs text-slate-500">Options</span>
      <ul className="mt-1 space-y-1">
        {options.map((opt, i) => (
          <li key={i} className="flex flex-col gap-1">
            <input
              type="text"
              value={opt.value}
              onChange={(e) => update(i, { value: e.target.value })}
              placeholder="value"
              className={`w-full py-1 text-xs ${FIELD_INPUT_CLASS}`}
            />
            <input
              type="text"
              value={opt.label}
              onChange={(e) => update(i, { label: e.target.value })}
              placeholder="label"
              className={`w-full py-1 text-xs ${FIELD_INPUT_CLASS}`}
            />
            <button
              type="button"
              onClick={() => remove(i)}
              className="self-start rounded p-1 text-slate-400 hover:text-red-600"
              aria-label="Remove option"
            >
              <Trash2 className="h-3 w-3" />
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
