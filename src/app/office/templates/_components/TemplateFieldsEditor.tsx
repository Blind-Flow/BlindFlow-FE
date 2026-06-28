"use client";

import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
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
  onMoveField: (fieldIndex: number, direction: "left" | "right") => void;
  onUpdateLabel: (fieldIndex: number, label: string) => void;
  onUpdateSelectOptions?: (fieldIndex: number, options: SelectOption[]) => void;
};

export function TemplateFieldsEditor({
  fields,
  onRemoveField,
  onMoveField,
  onUpdateLabel,
  onUpdateSelectOptions,
}: TemplateFieldsEditorProps) {
  const showSelectOptionsRow =
    onUpdateSelectOptions != null &&
    fields.some((f) => f.type === "SELECT" || f.type === "RADIO");

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[400px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50">
            {fields.map((field, fieldIndex) => (
              <th
                key={field.fieldId ?? `field-${fieldIndex}`}
                className="min-w-[120px] align-top py-1.5 pr-2 font-normal"
              >
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-slate-500">
                    {fieldIndex + 1}
                  </span>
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
                      onClick={() => onMoveField(fieldIndex, "left")}
                      disabled={fieldIndex === 0}
                      className="rounded p-1 text-slate-400 hover:text-slate-600 disabled:opacity-40"
                      aria-label="Move field left"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveField(fieldIndex, "right")}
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
            ))}
          </tr>
        </thead>
        {showSelectOptionsRow ? (
          <tbody>
            <tr className="border-b border-slate-100 bg-white">
              {fields.map((field, fieldIndex) => (
                <td
                  key={`opts-${field.fieldId ?? fieldIndex}`}
                  className="min-w-[120px] align-top py-2 pr-2"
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
