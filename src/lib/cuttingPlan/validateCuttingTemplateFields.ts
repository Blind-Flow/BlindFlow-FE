import {
  CUTTING_FABRIC_COLOUR_KEY_ALIASES,
  CUTTING_FABRIC_NAME_KEY_ALIASES,
  CUTTING_HEIGHT_KEY_ALIASES,
  CUTTING_WIDTH_KEY_ALIASES,
  keyMatchesCuttingAliases,
} from "./cuttingFieldKeys";

export interface TemplateFieldForCuttingValidation {
  name: string;
  label?: string;
}

export type CuttingTemplateValidationResult =
  | { ok: true }
  | { ok: false; message: string };

const CUTTING_TEMPLATE_REQUIRED_MESSAGE =
  "Fabric cutting templates must include fields named WIDTH, HEIGHT, fabric_name, and fabric_colour (field name matches label). Legacy FABRIC NAME / FABRIC COLOUR also work. Order and extra fields are allowed.";

function fieldsIncludeRole(
  fields: TemplateFieldForCuttingValidation[],
  aliases: readonly string[]
): boolean {
  return fields.some((f) => keyMatchesCuttingAliases(f.name, aliases));
}

/** When `isFabricCuttingTarget`, require width/height/fabric name/colour field names. */
export function validateCuttingTemplateFields(
  fields: TemplateFieldForCuttingValidation[],
  isFabricCuttingTarget: boolean
): CuttingTemplateValidationResult {
  if (!isFabricCuttingTarget) return { ok: true };

  const hasWidth = fieldsIncludeRole(fields, CUTTING_WIDTH_KEY_ALIASES);
  const hasHeight = fieldsIncludeRole(fields, CUTTING_HEIGHT_KEY_ALIASES);
  const hasFabricName = fieldsIncludeRole(fields, CUTTING_FABRIC_NAME_KEY_ALIASES);
  const hasFabricColour = fieldsIncludeRole(
    fields,
    CUTTING_FABRIC_COLOUR_KEY_ALIASES
  );

  if (hasWidth && hasHeight && hasFabricName && hasFabricColour) {
    return { ok: true };
  }

  const missing: string[] = [];
  if (!hasWidth) missing.push("WIDTH");
  if (!hasHeight) missing.push("HEIGHT");
  if (!hasFabricName) missing.push("fabric_name");
  if (!hasFabricColour) missing.push("fabric_colour");

  return {
    ok: false,
    message: `${CUTTING_TEMPLATE_REQUIRED_MESSAGE} Missing: ${missing.join(", ")}.`,
  };
}
