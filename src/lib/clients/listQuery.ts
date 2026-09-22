export const CLIENTS_PAGE_SIZE = 20;

export const CLIENTS_SORT_FIELDS = ["createdAt", "code", "name"] as const;

export type ClientsSortField = (typeof CLIENTS_SORT_FIELDS)[number];

export type ClientsSortDir = "asc" | "desc";

export const DEFAULT_CLIENTS_SORT_FIELD: ClientsSortField = "createdAt";

export const DEFAULT_CLIENTS_SORT_DIR: ClientsSortDir = "desc";

export function buildClientsSortParam(
  field: ClientsSortField,
  dir: ClientsSortDir
): string {
  return `${field},${dir}`;
}

export function clampClientsPageSize(size: number): number {
  return Math.min(100, Math.max(1, Math.floor(size)));
}

export function isClientsSortField(value: string): value is ClientsSortField {
  return (CLIENTS_SORT_FIELDS as readonly string[]).includes(value);
}

export function parseClientsSortParam(sort?: string): {
  field: ClientsSortField;
  dir: ClientsSortDir;
} {
  if (!sort?.trim()) {
    return {
      field: DEFAULT_CLIENTS_SORT_FIELD,
      dir: DEFAULT_CLIENTS_SORT_DIR,
    };
  }
  const [rawField, rawDir] = sort.split(",");
  let field: ClientsSortField = DEFAULT_CLIENTS_SORT_FIELD;
  if (rawField && isClientsSortField(rawField)) {
    field = rawField;
  }
  const dir: ClientsSortDir = rawDir === "asc" ? "asc" : "desc";
  return { field, dir };
}

export interface NormalizedGetClientsParams {
  page: number;
  size: number;
  sort: string;
  keyword?: string;
  code?: string;
  name?: string;
  isActive?: boolean;
}

/** FE validation before GET /office/clients list calls. */
export function normalizeGetClientsParams(
  params?: {
    page?: number;
    size?: number;
    sort?: string;
    keyword?: string;
    code?: string;
    name?: string;
    isActive?: boolean;
  }
): NormalizedGetClientsParams {
  const { field, dir } = parseClientsSortParam(params?.sort);
  const keywordTrim = params?.keyword?.trim() ?? "";
  const isActivePart = params?.isActive != null ? { isActive: params.isActive } : {};

  if (keywordTrim !== "") {
    return {
      page: params?.page != null && params.page >= 0 ? params.page : 0,
      size: clampClientsPageSize(params?.size ?? CLIENTS_PAGE_SIZE),
      sort: buildClientsSortParam(field, dir),
      keyword: keywordTrim,
      ...isActivePart,
    };
  }

  const codeTrim = params?.code?.trim() ?? "";
  const nameTrim = params?.name?.trim() ?? "";

  return {
    page: params?.page != null && params.page >= 0 ? params.page : 0,
    size: clampClientsPageSize(params?.size ?? CLIENTS_PAGE_SIZE),
    sort: buildClientsSortParam(field, dir),
    ...(codeTrim !== "" ? { code: codeTrim } : {}),
    ...(nameTrim !== "" ? { name: nameTrim } : {}),
    ...isActivePart,
  };
}
