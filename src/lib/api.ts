import { authFetch } from './firebase';
import type {
  TaskDTO,
  TaskPriority,
  TaskSort,
  TaskStats,
  TaskStatus,
  UserProfileDTO,
} from '../shared/validation';

export class ApiError extends Error {
  public readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function handleJson<T>(res: Response): Promise<T> {
  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok) {
    const message =
      payload && typeof payload === 'object' && 'error' in payload && typeof (payload as { error?: unknown }).error === 'string'
        ? (payload as { error: string }).error
        : `Request failed (${res.status}).`;
    throw new ApiError(message, res.status);
  }

  return payload as T;
}

export async function syncProfile(fullName?: string): Promise<UserProfileDTO> {
  const res = await authFetch('/api/auth/sync', {
    method: 'POST',
    body: JSON.stringify(fullName ? { fullName } : {}),
  });
  const data = await handleJson<{ user: UserProfileDTO }>(res);
  return data.user;
}

export async function fetchProfile(): Promise<UserProfileDTO> {
  const res = await authFetch('/api/me');
  const data = await handleJson<{ user: UserProfileDTO }>(res);
  return data.user;
}

export async function updateProfile(fullName: string): Promise<UserProfileDTO> {
  const res = await authFetch('/api/me', {
    method: 'PATCH',
    body: JSON.stringify({ fullName }),
  });
  const data = await handleJson<{ user: UserProfileDTO }>(res);
  return data.user;
}

export interface FetchTasksParams {
  search?: string;
  status?: TaskStatus | 'all';
  priority?: TaskPriority | 'all';
  dueSoon?: boolean;
  sort?: TaskSort;
}

export interface FetchTasksResponse {
  tasks: TaskDTO[];
  stats: TaskStats;
}

export async function fetchTasks(params: FetchTasksParams = {}): Promise<FetchTasksResponse> {
  const qs = new URLSearchParams();
  if (params.search && params.search.trim()) qs.set('search', params.search.trim());
  if (params.status && params.status !== 'all') qs.set('status', params.status);
  if (params.priority && params.priority !== 'all') qs.set('priority', params.priority);
  if (params.dueSoon) qs.set('dueSoon', 'true');
  if (params.sort) qs.set('sort', params.sort);

  const query = qs.toString();
  const res = await authFetch(`/api/tasks${query ? `?${query}` : ''}`);
  return handleJson<FetchTasksResponse>(res);
}

export interface CreateTaskInput {
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string | null;
}

export async function createTask(input: CreateTaskInput): Promise<TaskDTO> {
  const res = await authFetch('/api/tasks', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  const data = await handleJson<{ task: TaskDTO }>(res);
  return data.task;
}

export type UpdateTaskInput = Partial<CreateTaskInput>;

export async function updateTask(id: string, input: UpdateTaskInput): Promise<TaskDTO> {
  const res = await authFetch(`/api/tasks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  const data = await handleJson<{ task: TaskDTO }>(res);
  return data.task;
}

export async function deleteTask(id: string): Promise<string> {
  const res = await authFetch(`/api/tasks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  const data = await handleJson<{ deletedId: string }>(res);
  return data.deletedId;
}
