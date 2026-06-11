import { validateCuttingTemplateFields } from "./validateCuttingTemplateFields";

/** Field label becomes storage `name` (itemData key). */
export function resolveTemplateFieldNameAndLabel(
  label: string,
  fieldIndex: number
): { name: string; label: string } {
  const resolvedLabel = label.trim() || `Field ${fieldIndex + 1}`;
  return {
    label: resolvedLabel,
    name: resolvedLabel,
  };
}

export type TemplateFieldLabelInput = {
  label: string;
};

export function mapTemplateFieldsForSave<T extends TemplateFieldLabelInput>(
  fields: T[]
): Array<T & { name: string; label: string }> {
  return fields.map((f, j) => {
    const { name, label } = resolveTemplateFieldNameAndLabel(f.label, j);
    return { ...f, name, label };
  });
}

export function validateTemplateFieldsBeforeSave(
  fields: Array<{ name: string; label?: string }>,
  isFabricCuttingTarget: boolean
): string | null {
  const result = validateCuttingTemplateFields(fields, isFabricCuttingTarget);
  if (result.ok === false) return result.message;
  return null;
}
