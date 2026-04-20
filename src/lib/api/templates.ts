import { officeFetcher } from './office';
import type { PageResponse } from '@/types/api';
import type {
  TemplateDocumentApi,
  CreateTemplateRequest,
  UpdateTemplateRequest,
  TemplateDetailDto,
  TemplateFieldDto,
  TemplateFieldOption,
  TemplateFieldType,
  TemplateStepDto,
  SelectOption,
} from '@/types/template';

const BASE = '/office/templates';

export interface GetTemplateListParams {
  /** Spring page index (0-based) */
  page?: number;
  size?: number;
  sort?: string | string[];
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

const FIELD_TYPES: readonly TemplateFieldType[] = [
  'TEXT',
  'TEXTAREA',
  'NUMBER',
  'DATE',
  'SELECT',
  'CHECKBOX',
  'RADIO',
];

function asFieldType(v: unknown): TemplateFieldType | undefined {
  if (typeof v !== 'string') return undefined;
  return (FIELD_TYPES as readonly string[]).includes(v)
    ? (v as TemplateFieldType)
    : undefined;
}

function parseNumberId(v: unknown, fallback: number): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return fallback;
}

function parseTemplateField(raw: unknown, index: number): TemplateFieldDto {
  if (!isRecord(raw)) {
    return {
      fieldId: index,
      name: `field_${index + 1}`,
      label: `Field ${index + 1}`,
      type: 'TEXT',
      options: { required: false, order: index },
    };
  }
  const fieldId = parseNumberId(raw.fieldId, index);
  const name =
    typeof raw.name === 'string' && raw.name.trim() !== ''
      ? raw.name
      : `field_${index + 1}`;
  const label =
    typeof raw.label === 'string' && raw.label.trim() !== '' ? raw.label : name;
  const type = asFieldType(raw.type);
  const optSrc = isRecord(raw.options) ? raw.options : {};
  const options: TemplateFieldOption = {
    required:
      typeof optSrc.required === 'boolean' ? optSrc.required : false,
    order: typeof optSrc.order === 'number' ? optSrc.order : index,
    placeholder:
      typeof optSrc.placeholder === 'string' ? optSrc.placeholder : undefined,
    defaultValue:
      optSrc.defaultValue === undefined
        ? undefined
        : (optSrc.defaultValue as string | number | boolean | null),
  };
  let selectOptions: SelectOption[] | undefined;
  if (Array.isArray(raw.selectOptions)) {
    const parsed = raw.selectOptions
      .map((o): SelectOption | null => {
        if (!isRecord(o)) return null;
        const value = typeof o.value === 'string' ? o.value : '';
        const lab = typeof o.label === 'string' ? o.label : value;
        return { value, label: lab };
      })
      .filter((x): x is SelectOption => x !== null);
    selectOptions = parsed.length ? parsed : undefined;
  }
  return { fieldId, name, label, type, options, selectOptions };
}

function parseTemplateStep(raw: unknown, index: number): TemplateStepDto {
  if (!isRecord(raw)) {
    return {
      stepId: index,
      name: `Step ${index + 1}`,
      order: index,
      description: undefined,
      defaultWorkstationId: null,
    };
  }
  const stepId = parseNumberId(raw.stepId, index);
  const name =
    typeof raw.name === 'string' && raw.name.trim() !== ''
      ? raw.name
      : `Step ${index + 1}`;
  const order = typeof raw.order === 'number' ? raw.order : index;
  const description =
    typeof raw.description === 'string' && raw.description.trim() !== ''
      ? raw.description
      : undefined;
  let defaultWorkstationId: number | null = null;
  if (raw.defaultWorkstationId === null) {
    defaultWorkstationId = null;
  } else if (typeof raw.defaultWorkstationId === 'number') {
    defaultWorkstationId = raw.defaultWorkstationId;
  } else if (raw.defaultWorkstationId !== undefined) {
    const n = parseNumberId(raw.defaultWorkstationId, NaN);
    defaultWorkstationId = Number.isNaN(n) ? null : n;
  }
  return { stepId, name, order, description, defaultWorkstationId };
}

function mapApiDocumentToDetail(api: TemplateDocumentApi): TemplateDetailDto {
  const fields = (api.fieldsSchema ?? []).map(parseTemplateField);
  const steps = (api.stepsSchema ?? [])
    .map(parseTemplateStep)
    .sort((a, b) => a.order - b.order);
  return {
    templateId: api.templateId,
    name: api.name,
    isActive: api.isActive,
    createdAt: api.createdAt,
    fields,
    steps,
  };
}

function toCreateApiBody(
  body: CreateTemplateRequest
): Pick<TemplateDocumentApi, 'name'> & {
  fieldsSchema: unknown[];
  stepsSchema: unknown[];
} {
  return {
    name: body.name.trim() || 'Untitled',
    fieldsSchema: body.fields as unknown[],
    stepsSchema: body.steps as unknown[],
  };
}

function toUpdateApiBody(body: UpdateTemplateRequest): {
  name: string;
  fieldsSchema: unknown[];
  stepsSchema: unknown[];
} {
  return {
    name: (body.name ?? '').trim() || 'Untitled',
    fieldsSchema: (body.fields ?? []) as unknown[],
    stepsSchema: (body.steps ?? []) as unknown[],
  };
}

export async function getTemplateList(
  params?: GetTemplateListParams
): Promise<PageResponse<TemplateDocumentApi>> {
  const searchParams = new URLSearchParams();
  if (params?.page != null) searchParams.set('page', String(params.page));
  if (params?.size != null) searchParams.set('size', String(params.size));
  if (params?.sort != null) {
    const sorts = Array.isArray(params.sort) ? params.sort : [params.sort];
    for (const s of sorts) {
      if (s) searchParams.append('sort', s);
    }
  }
  const query = searchParams.toString();
  const url = query ? `${BASE}?${query}` : BASE;
  return officeFetcher<PageResponse<TemplateDocumentApi>>(url);
}

export async function getTemplateDetail(
  templateId: number
): Promise<TemplateDetailDto> {
  const raw = await officeFetcher<TemplateDocumentApi>(`${BASE}/${templateId}`);
  return mapApiDocumentToDetail(raw);
}

export async function createTemplate(
  body: CreateTemplateRequest
): Promise<TemplateDetailDto> {
  const raw = await officeFetcher<TemplateDocumentApi>(BASE, {
    method: 'POST',
    body: JSON.stringify(toCreateApiBody(body)),
  });
  return mapApiDocumentToDetail(raw);
}

export async function updateTemplate(
  templateId: number,
  body: UpdateTemplateRequest
): Promise<TemplateDetailDto> {
  const raw = await officeFetcher<TemplateDocumentApi>(`${BASE}/${templateId}`, {
    method: 'PATCH',
    body: JSON.stringify(toUpdateApiBody(body)),
  });
  return mapApiDocumentToDetail(raw);
}

export async function deleteTemplate(templateId: number): Promise<string> {
  return officeFetcher<string>(`${BASE}/${templateId}`, { method: 'DELETE' });
}
