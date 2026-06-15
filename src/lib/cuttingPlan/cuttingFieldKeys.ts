/** Backend cutting-plan / job itemData key aliases (case-insensitive match). */
export const CUTTING_WIDTH_KEY_ALIASES = ["width", "WIDTH"] as const;
export const CUTTING_HEIGHT_KEY_ALIASES = ["height", "HEIGHT"] as const;
export const CUTTING_FABRIC_NAME_KEY_ALIASES = [
  "fabric_name",
  "FABRIC NAME",
] as const;
export const CUTTING_FABRIC_COLOUR_KEY_ALIASES = [
  "fabric_colour",
  "FABRIC COLOUR",
] as const;

/** @deprecated Use CUTTING_FABRIC_NAME_KEY_ALIASES */
export const CUTTING_FABRIC_KEY_ALIASES = CUTTING_FABRIC_NAME_KEY_ALIASES;

export type CuttingFieldRole =
  | "width"
  | "height"
  | "fabric_name"
  | "fabric_colour";

const ROLE_ALIASES: Record<CuttingFieldRole, readonly string[]> = {
  width: CUTTING_WIDTH_KEY_ALIASES,
  height: CUTTING_HEIGHT_KEY_ALIASES,
  fabric_name: CUTTING_FABRIC_NAME_KEY_ALIASES,
  fabric_colour: CUTTING_FABRIC_COLOUR_KEY_ALIASES,
};

function normalizedKey(key: string): string {
  return key.trim().toLowerCase();
}

function aliasSet(aliases: readonly string[]): Set<string> {
  return new Set(aliases.map((a) => normalizedKey(a)));
}

/** True when `key` matches any alias (e.g. field name or itemData key). */
export function keyMatchesCuttingAliases(
  key: string,
  aliases: readonly string[]
): boolean {
  const keyNorm = normalizedKey(key);
  return aliasSet(aliases).has(keyNorm);
}

export function cuttingFieldRoleForKey(key: string): CuttingFieldRole | null {
  if (keyMatchesCuttingAliases(key, CUTTING_WIDTH_KEY_ALIASES)) return "width";
  if (keyMatchesCuttingAliases(key, CUTTING_HEIGHT_KEY_ALIASES)) return "height";
  if (keyMatchesCuttingAliases(key, CUTTING_FABRIC_NAME_KEY_ALIASES)) {
    return "fabric_name";
  }
  if (keyMatchesCuttingAliases(key, CUTTING_FABRIC_COLOUR_KEY_ALIASES)) {
    return "fabric_colour";
  }
  return null;
}

export function aliasesForCuttingRole(role: CuttingFieldRole): readonly string[] {
  return ROLE_ALIASES[role];
}

/** Backend itemData keys (snake_case / lowercase). */
export const CANONICAL_CUTTING_ITEM_DATA_KEYS: Record<CuttingFieldRole, string> =
  {
    width: "width",
    height: "height",
    fabric_name: "fabric_name",
    fabric_colour: "fabric_colour",
  };

export function canonicalItemDataKeyForRole(role: CuttingFieldRole): string {
  return CANONICAL_CUTTING_ITEM_DATA_KEYS[role];
}

export function findItemDataKeyForRole(
  data: Record<string, unknown>,
  role: CuttingFieldRole
): string | null {
  const aliases = aliasesForCuttingRole(role);
  for (const key of Object.keys(data)) {
    if (keyMatchesCuttingAliases(key, aliases)) return key;
  }
  return null;
}
