import type { Task, StatusResponse, AFKProgress, GeneratedTask } from './types';

const API_BASE = '/api';

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

async function fetchApi<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  const json = (await response.json()) as ApiResponse<T>;

  if (!json.success) {
    throw new Error(json.error || 'Request failed');
  }

  return json.data as T;
}

export const api = {
  // Status
  getStatus: () => fetchApi<StatusResponse>('/status'),

  // Tasks
  getTasks: () => fetchApi<Task[]>('/tasks'),

  createTask: (task: { title: string; description?: string; acceptanceCriteria?: string[] }) =>
    fetchApi<Task>('/tasks', {
      method: 'POST',
      body: JSON.stringify(task),
    }),

  updateTask: (id: string, updates: Partial<Task>) =>
    fetchApi<Task>(`/tasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    }),

  deleteTask: (id: string) =>
    fetchApi<void>(`/tasks/${id}`, {
      method: 'DELETE',
    }),

  reorderTasks: (taskIds: string[]) =>
    fetchApi<void>('/tasks/reorder', {
      method: 'POST',
      body: JSON.stringify({ taskIds }),
    }),

  generateTasks: (description: string) =>
    fetchApi<GeneratedTask[]>('/tasks/generate', {
      method: 'POST',
      body: JSON.stringify({ description }),
    }),

  // Execution
  startRun: (options: { count?: number; all?: boolean; stopOnFailure?: boolean }) =>
    fetchApi<AFKProgress>('/run', {
      method: 'POST',
      body: JSON.stringify(options),
    }),

  runSpecificTask: (taskId: string) =>
    fetchApi<AFKProgress>(`/run/task/${taskId}`, {
      method: 'POST',
    }),

  stopRun: () =>
    fetchApi<void>('/run/stop', {
      method: 'POST',
    }),

  getRunStatus: () => fetchApi<AFKProgress>('/run/status'),

  // Logs
  getLogs: () => fetchApi<string[]>('/logs'),

  getLog: (filename: string) =>
    fetchApi<{ filename: string; content: string }>(`/logs/${filename}`),

  getTaskLogs: (taskId: string) =>
    fetchApi<string[]>(`/tasks/${taskId}/logs`),

  getTaskLatestLog: (taskId: string) =>
    fetchApi<{ filename: string; content: string } | null>(`/tasks/${taskId}/logs/latest`),
};
