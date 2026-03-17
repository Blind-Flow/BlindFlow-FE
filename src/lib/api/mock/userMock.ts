import type {
  UserListResponse,
  RegisterUserRequest,
  UserUpdateRequest,
  RegisterUserResponse,
} from '@/types/user';
import type { PageResponse } from '@/types/api';

const initialUsers: UserListResponse[] = [
  { userId: 1, email: 'master@office.com', fullName: 'Master Admin', role: 'OFFICE', clientId: 1, isMaster: true, isActive: true, phone: '010-1111-1111' },
  { userId: 2, email: 'worker@office.com', fullName: 'Factory Manager', role: 'WORKER', clientId: 1, isMaster: false, isActive: true, phone: '010-2222-2222' },
  { userId: 3, email: 'client@partner.com', fullName: 'Partner Contact', role: 'CLIENT', clientId: 2, isMaster: false, isActive: true },
];

let mockUsers = [...initialUsers];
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

export function getMockUsers(params?: { page?: number; size?: number; sort?: string; role?: 'OFFICE' | 'WORKER' | 'CLIENT' }): Promise<PageResponse<UserListResponse>> {
  const page = params?.page ?? 0;
  const size = params?.size ?? 20;
  const roleFilter = params?.role;
  let list = roleFilter ? mockUsers.filter((u) => u.role === roleFilter) : [...mockUsers];
  const [sortBy, dir] = (params?.sort ?? 'role,asc').split(',');
  const asc = dir !== 'desc';
  const sorted = list.sort((a, b) => {
    let cmp = 0;
    if (sortBy === 'fullName') cmp = a.fullName.localeCompare(b.fullName);
    else if (sortBy === 'email') cmp = a.email.localeCompare(b.email);
    else cmp = a.role.localeCompare(b.role);
    return asc ? cmp : -cmp;
  });
  return Promise.resolve(toPage(sorted, page, size));
}

export function getMockUser(userId: number): Promise<UserListResponse | null> {
  const found = mockUsers.find((u) => u.userId === userId);
  return Promise.resolve(found ?? null);
}

export function registerMockUser(body: RegisterUserRequest): Promise<RegisterUserResponse> {
  const newUser: UserListResponse = {
    userId: nextId++,
    email: body.email,
    fullName: body.fullName,
    role: body.role,
    clientId: body.clientId,
    isMaster: body.isMaster ?? false,
    isActive: true,
    phone: body.phone,
    address: body.address,
  };
  mockUsers = [...mockUsers, newUser];
  return Promise.resolve({ userId: newUser.userId, email: newUser.email, fullName: newUser.fullName });
}

export function updateMockUser(userId: number, body: UserUpdateRequest): Promise<RegisterUserResponse | null> {
  const idx = mockUsers.findIndex((u) => u.userId === userId);
  if (idx === -1) return Promise.resolve(null);
  const updated = { ...mockUsers[idx], ...body };
  mockUsers = mockUsers.map((u) => (u.userId === userId ? updated : u));
  return Promise.resolve({ userId: updated.userId, email: updated.email, fullName: updated.fullName });
}

export function deleteMockUser(userId: number): Promise<void> {
  mockUsers = mockUsers.filter((u) => u.userId !== userId);
  return Promise.resolve();
}

export function resetMockPassword(userId: number): Promise<void> {
  const exists = mockUsers.some((u) => u.userId === userId);
  if (!exists) return Promise.reject(new Error('User not found'));
  return Promise.resolve();
}
