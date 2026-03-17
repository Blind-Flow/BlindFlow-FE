import type { ClientResponse, ClientCreateRequest, ClientUpdateRequest } from '@/types/client';
import type { PageResponse } from '@/types/api';

const initialClients: ClientResponse[] = [
  { clientId: 1, code: 'CLI-001', name: 'Internal Production', type: 'INTERNAL', isActive: true, createdAt: '2025-01-10T09:00:00.000Z' },
  { clientId: 2, code: 'CLI-002', name: 'External Partner A', type: 'EXTERNAL', isActive: true, createdAt: '2025-02-01T10:00:00.000Z' },
  { clientId: 3, code: 'CLI-003', name: 'External Partner B', type: 'EXTERNAL', isActive: false, createdAt: '2025-02-15T11:00:00.000Z' },
];

let mockClients = [...initialClients];
let nextId = 10;

function toPage<T>(items: T[], page: number, size: number): PageResponse<T> {
  const start = page * size;
  const content = items.slice(start, start + size);
  const totalElements = items.length;
  const totalPages = Math.max(1, Math.ceil(totalElements / size));
  return {
    content,
    totalElements,
    totalPages,
    size,
    number: page,
    first: page === 0,
    last: page >= totalPages - 1,
    numberOfElements: content.length,
    empty: content.length === 0,
  };
}

export function getMockClients(params?: {
  page?: number;
  size?: number;
  sort?: string;
  /** Filter by code (contains, case-insensitive). With name, combined as OR. */
  code?: string;
  /** Filter by name (contains, case-insensitive). With code, combined as OR. */
  name?: string;
}): Promise<PageResponse<ClientResponse>> {
  const page = params?.page ?? 0;
  const size = params?.size ?? 20;
  const codeQ = (params?.code ?? '').trim().toLowerCase();
  const nameQ = (params?.name ?? '').trim().toLowerCase();
  const filtered =
    codeQ || nameQ
      ? mockClients.filter(
          (c) =>
            (codeQ && c.code.toLowerCase().includes(codeQ)) ||
            (nameQ && c.name.toLowerCase().includes(nameQ))
        )
      : [...mockClients];
  const [sortBy, dir] = (params?.sort ?? 'createdAt,desc').split(',');
  const asc = dir !== 'desc';
  const sorted = [...filtered].sort((a, b) => {
    let cmp = 0;
    if (sortBy === 'code') cmp = a.code.localeCompare(b.code);
    else if (sortBy === 'name') cmp = a.name.localeCompare(b.name);
    else cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    return asc ? cmp : -cmp;
  });
  return Promise.resolve(toPage(sorted, page, size));
}

export function getMockClient(clientId: number): Promise<ClientResponse | null> {
  const found = mockClients.find((c) => c.clientId === clientId);
  return Promise.resolve(found ?? null);
}

export function createMockClient(body: ClientCreateRequest): Promise<ClientResponse> {
  const newClient: ClientResponse = {
    clientId: nextId++,
    code: body.code,
    name: body.name,
    type: body.type,
    isActive: true,
    createdAt: new Date().toISOString(),
  };
  mockClients = [...mockClients, newClient];
  return Promise.resolve(newClient);
}

export function updateMockClient(clientId: number, body: ClientUpdateRequest): Promise<ClientResponse | null> {
  const idx = mockClients.findIndex((c) => c.clientId === clientId);
  if (idx === -1) return Promise.resolve(null);
  const updated = { ...mockClients[idx], ...body };
  mockClients = mockClients.map((c) => (c.clientId === clientId ? updated : c));
  return Promise.resolve(updated);
}

export function deleteMockClient(clientId: number): Promise<void> {
  mockClients = mockClients.filter((c) => c.clientId !== clientId);
  return Promise.resolve();
}
