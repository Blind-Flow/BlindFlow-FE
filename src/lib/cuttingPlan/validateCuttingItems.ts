import type { ItemDetailDto } from "@/types/job";
import {
  CUTTING_FABRIC_COLOUR_KEY_ALIASES,
  CUTTING_FABRIC_NAME_KEY_ALIASES,
  CUTTING_HEIGHT_KEY_ALIASES,
  CUTTING_WIDTH_KEY_ALIASES,
  findItemDataKeyForRole,
} from "./cuttingFieldKeys";
import { parseFabricText, parsePositiveMm } from "./parseCuttingValues";

export interface CuttingItemValidationIssue {
  itemId: number;
  message: string;
}

function readPositiveMmFromData(
  data: Record<string, unknown>,
  role: "width" | "height"
): number | null {
  const key = findItemDataKeyForRole(data, role);
  if (key == null) return null;
  return parsePositiveMm(data[key]);
}

function readFabricTextFromData(
  data: Record<string, unknown>,
  role: "fabric_name" | "fabric_colour"
): string | null {
  const key = findItemDataKeyForRole(data, role);
  if (key == null) return null;
  return parseFabricText(data[key]);
}

/** Soft checks before POST calculate / job save (matches backend field names). */
export function validateSectionItemsForCutting(
  items: ItemDetailDto[]
): CuttingItemValidationIssue[] {
  if (items.length === 0) {
    return [{ itemId: 0, message: "At least one item is required." }];
  }

  const issues: CuttingItemValidationIssue[] = [];

  for (const item of items) {
    const data = item.itemData ?? {};

    if (readPositiveMmFromData(data, "width") == null) {
      issues.push({
        itemId: item.itemId,
        message: `Missing positive width (${CUTTING_WIDTH_KEY_ALIASES.join(" / ")}).`,
      });
    }
    if (readPositiveMmFromData(data, "height") == null) {
      issues.push({
        itemId: item.itemId,
        message: `Missing positive height (${CUTTING_HEIGHT_KEY_ALIASES.join(" / ")}).`,
      });
    }
    if (readFabricTextFromData(data, "fabric_name") == null) {
      issues.push({
        itemId: item.itemId,
        message: `Missing fabric name (${CUTTING_FABRIC_NAME_KEY_ALIASES.join(" / ")}).`,
      });
    }
    if (readFabricTextFromData(data, "fabric_colour") == null) {
      issues.push({
        itemId: item.itemId,
        message: `Missing fabric colour (${CUTTING_FABRIC_COLOUR_KEY_ALIASES.join(" / ")}).`,
      });
    }
  }

  return issues;
}

export function sectionItemsReadyForCutting(items: ItemDetailDto[]): boolean {
  return validateSectionItemsForCutting(items).length === 0;
}
