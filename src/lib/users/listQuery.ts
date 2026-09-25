export const USERS_PAGE_SIZE = 20;

export const USERS_SORT_FIELDS = ["fullName", "clientName", "role"] as const;

export type UsersSortField = (typeof USERS_SORT_FIELDS)[number];

export type UsersSortDir = "asc" | "desc";

export const DEFAULT_USERS_SORT_FIELD: UsersSortField = "fullName";

export const DEFAULT_USERS_SORT_DIR: UsersSortDir = "asc";

export function buildUsersSortParam(
  field: UsersSortField,
  dir: UsersSortDir
): string {
  return `${field},${dir}`;
}

export function clampUsersPageSize(size: number): number {
  return Math.min(20, Math.max(1, Math.floor(size)));
}

export function isUsersSortField(value: string): value is UsersSortField {
  return (USERS_SORT_FIELDS as readonly string[]).includes(value);
}

export function parseUsersSortParam(sort?: string): {
  field: UsersSortField;
  dir: UsersSortDir;
} {
  if (!sort?.trim()) {
    return {
      field: DEFAULT_USERS_SORT_FIELD,
      dir: DEFAULT_USERS_SORT_DIR,
    };
  }
  const [rawField, rawDir] = sort.split(",");
  let field: UsersSortField = DEFAULT_USERS_SORT_FIELD;
  if (rawField && isUsersSortField(rawField)) {
    field = rawField;
  }
  const dir: UsersSortDir = rawDir === "desc" ? "desc" : "asc";
  return { field, dir };
}

export interface NormalizedGetUsersParams {
  page: number;
  size: number;
  sort: string;
  role?: "OFFICE" | "WORKER" | "CLIENT";
  fullName?: string;
  clientName?: string;
  clientId?: number;
  isActive?: boolean;
}

/** FE validation before GET /office/users (avoids COMMON402 for size/sort). */
export function normalizeGetUsersParams(
  params?: {
    page?: number;
    size?: number;
    sort?: string;
    role?: "OFFICE" | "WORKER" | "CLIENT";
    fullName?: string;
    clientName?: string;
    clientId?: number;
    isActive?: boolean;
  }
): NormalizedGetUsersParams {
  const { field, dir } = parseUsersSortParam(params?.sort);
  const fullNameTrim = params?.fullName?.trim() ?? "";
  const clientNameTrim = params?.clientName?.trim() ?? "";

  return {
    page: params?.page != null && params.page >= 0 ? params.page : 0,
    size: clampUsersPageSize(params?.size ?? USERS_PAGE_SIZE),
    sort: buildUsersSortParam(field, dir),
    ...(params?.role != null ? { role: params.role } : {}),
    ...(fullNameTrim !== "" ? { fullName: fullNameTrim } : {}),
    ...(clientNameTrim !== "" ? { clientName: clientNameTrim } : {}),
    ...(params?.clientId != null ? { clientId: params.clientId } : {}),
    ...(params?.isActive != null ? { isActive: params.isActive } : {}),
  };
}
