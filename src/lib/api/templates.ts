import { fetcher } from '../api';
import type {
  GetTemplateListResponse,
  GetTemplateDetailResponse,
  CreateTemplateRequest,
  UpdateTemplateRequest,
  TemplateDetailDto,
  DeleteTemplateResponse,
} from '@/types/template';

const BASE = '/office/templates';

export interface GetTemplateListParams {
  page?: number;
  size?: number;
}

export async function getTemplateList(
  params?: GetTemplateListParams
): Promise<GetTemplateListResponse> {
  const searchParams = new URLSearchParams();
  if (params?.page != null) searchParams.set('page', String(params.page));
  if (params?.size != null) searchParams.set('size', String(params.size));
  const query = searchParams.toString();
  const url = query ? `${BASE}?${query}` : BASE;
  return fetcher(url) as Promise<GetTemplateListResponse>;
}

export async function getTemplateDetail(
  templateId: number
): Promise<GetTemplateDetailResponse> {
  return fetcher(`${BASE}/${templateId}`) as Promise<GetTemplateDetailResponse>;
}

export async function createTemplate(
  body: CreateTemplateRequest
): Promise<TemplateDetailDto> {
  return fetcher(BASE, {
    method: 'POST',
    body: JSON.stringify(body),
  }) as Promise<TemplateDetailDto>;
}

export async function updateTemplate(
  templateId: number,
  body: UpdateTemplateRequest
): Promise<TemplateDetailDto> {
  return fetcher(`${BASE}/${templateId}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  }) as Promise<TemplateDetailDto>;
}

export async function deleteTemplate(
  templateId: number
): Promise<DeleteTemplateResponse> {
  return fetcher(`${BASE}/${templateId}`, {
    method: 'DELETE',
  }) as Promise<DeleteTemplateResponse>;
}
