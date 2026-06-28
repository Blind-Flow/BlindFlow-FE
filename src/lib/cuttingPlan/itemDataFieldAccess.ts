import {
  cuttingFieldRoleForKey,
  findItemDataKeyForRole,
} from "./cuttingFieldKeys";

/** UI column header — uppercased (e.g. FABRIC NAME). */
export function formatFieldHeaderLabelUppercase(
  label: string | null | undefined,
  fallbackKey: string
): string {
  const raw = label?.trim() || fallbackKey.trim() || fallbackKey;
  return raw.toLocaleUpperCase("en-US");
}

/** True when `dataKey` is the same cutting field as a template/schema column. */
export function isItemDataKeyCoveredBySchemaFieldKeys(
  dataKey: string,
  schemaKeys: readonly string[]
): boolean {
  if (schemaKeys.includes(dataKey)) return true;
  const role = cuttingFieldRoleForKey(dataKey);
  if (role == null) return false;
  return schemaKeys.some((schemaKey) => cuttingFieldRoleForKey(schemaKey) === role);
}

/** Read itemData using template key; falls back to canonical/legacy alias keys. */
export function itemDataValueForFieldKey(
  data: Record<string, unknown>,
  fieldKey: string
): unknown {
  if (Object.prototype.hasOwnProperty.call(data, fieldKey)) {
    return data[fieldKey];
  }

  const role = cuttingFieldRoleForKey(fieldKey);
  if (role == null) return undefined;

  const aliasKey = findItemDataKeyForRole(data, role);
  if (aliasKey == null) return undefined;
  return data[aliasKey];
}

/**
 * Write under the template/schema key and drop other alias keys for the same role.
 * Cleared cells are sent as "" so the API can remove stored values (omit = no change).
 * Keeps UI state on template keys; submit layer canonicalizes for the API.
 */
export function applyItemDataFieldKeyUpdate(
  data: Record<string, unknown>,
  fieldKey: string,
  nextValue: string
): Record<string, unknown> {
  const result = { ...data };
  const role = cuttingFieldRoleForKey(fieldKey);

  if (role != null) {
    for (const key of Object.keys(result)) {
      if (cuttingFieldRoleForKey(key) === role) {
        // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
        delete result[key];
      }
    }
  } else if (Object.prototype.hasOwnProperty.call(result, fieldKey)) {
    // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
    delete result[fieldKey];
  }

  const trimmed = nextValue.trim();
  result[fieldKey] = trimmed === "" ? "" : nextValue;

  return result;
}
