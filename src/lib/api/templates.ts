import { fetcher } from '../api';
import type {
  GetTemplateListResponse,
  GetTemplateDetailResponse,
  CreateTemplateRequest,
  UpdateTemplateRequest,
  TemplateDetailDto,
  DeleteTemplateResponse,
} from '@/types/template';
import {
  mockTemplateList,
  mockTemplateDetails,
  mockDeleteResponse,
} from './mock/templateMock';

const BASE = '/office/templates';

const useMock = process.env.NEXT_PUBLIC_USE_MOCK === 'true';

export interface GetTemplateListParams {
  page?: number;
  size?: number;
}

export async function getTemplateList(
  params?: GetTemplateListParams
): Promise<GetTemplateListResponse> {
  if (useMock) {
    const page = params?.page ?? 1;
    const size = params?.size ?? 10;
    const list = mockTemplateList.templates;
    const totalCount = list.length;
    const start = (page - 1) * size;
    const templates = list.slice(start, start + size);
    return Promise.resolve({ templates, totalCount });
  }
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
  if (useMock) {
    const detail = mockTemplateDetails[templateId];
    if (!detail) return Promise.reject(new Error('Template not found.'));
    return Promise.resolve(detail);
  }
  return fetcher(`${BASE}/${templateId}`) as Promise<GetTemplateDetailResponse>;
}

export async function createTemplate(
  body: CreateTemplateRequest
): Promise<TemplateDetailDto> {
  if (useMock) {
    const now = new Date().toISOString();
    const newId = 900 + Math.floor(Math.random() * 100);
    const detail: TemplateDetailDto = {
      templateId: newId,
      name: body.name || 'Untitled',
      description: body.description,
      isActive: true,
      fields: (body.fields ?? []).map((f, j) => ({
        fieldId: newId * 100 + j,
        name: f.name || `field_${j + 1}`,
        label: f.label || `Field ${j + 1}`,
        type: f.type,
        options: f.options,
        selectOptions: f.selectOptions,
      })),
      steps: (body.steps ?? []).map((s, i) => ({
        stepId: newId * 100 + 1000 + i,
        name: s.name || `Step ${i + 1}`,
        order: i,
        description: s.description,
      })),
      createdAt: now,
      updatedAt: now,
    };
    return Promise.resolve(detail);
  }
  return fetcher(BASE, {
    method: 'POST',
    body: JSON.stringify(body),
  }) as Promise<TemplateDetailDto>;
}

export async function updateTemplate(
  templateId: number,
  body: UpdateTemplateRequest
): Promise<TemplateDetailDto> {
  if (useMock) {
    const existing = mockTemplateDetails[templateId];
    const now = new Date().toISOString();
    if (existing) {
      const merged: TemplateDetailDto = {
        ...existing,
        name: body.name ?? existing.name,
        description: body.description !== undefined ? body.description : existing.description,
        fields: (body.fields ?? existing.fields).map((f, j) => ({
          fieldId: f.fieldId ?? existing.fields[j]?.fieldId ?? templateId * 100 + j,
          name: f.name || `field_${j + 1}`,
          label: f.label || `Field ${j + 1}`,
          type: f.type,
          options: f.options,
          selectOptions: f.selectOptions,
        })),
        steps: (body.steps ?? existing.steps).map((s, i) => ({
          stepId: s.stepId ?? existing.steps[i]?.stepId ?? templateId * 100 + 1000 + i,
          name: s.name || `Step ${i + 1}`,
          order: i,
          description: s.description,
        })),
        updatedAt: now,
      };
      return Promise.resolve(merged);
    }
    const newDetail: TemplateDetailDto = {
      templateId,
      name: body.name || 'Untitled',
      description: body.description,
      isActive: true,
      fields: (body.fields ?? []).map((f, j) => ({
        fieldId: templateId * 100 + j,
        name: f.name || `field_${j + 1}`,
        label: f.label || `Field ${j + 1}`,
        type: f.type,
        options: f.options,
        selectOptions: f.selectOptions,
      })),
      steps: (body.steps ?? []).map((s, i) => ({
        stepId: templateId * 100 + 1000 + i,
        name: s.name || `Step ${i + 1}`,
        order: i,
        description: s.description,
      })),
      createdAt: now,
      updatedAt: now,
    };
    return Promise.resolve(newDetail);
  }
  return fetcher(`${BASE}/${templateId}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  }) as Promise<TemplateDetailDto>;
}

export async function deleteTemplate(
  templateId: number
): Promise<DeleteTemplateResponse> {
  if (useMock) return Promise.resolve(mockDeleteResponse);
  return fetcher(`${BASE}/${templateId}`, {
    method: 'DELETE',
  }) as Promise<DeleteTemplateResponse>;
}
