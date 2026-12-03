import type { AdminInterview, AdminStats, AdminUsage, AdminUser, Answer, Dashboard, Evaluation, Interview, InterviewDetail, Report, User } from '@/types';

// Same-origin: Next.js rewrites /api/* to the Express server (see next.config.mjs).
const BASE = '/api';

export class ApiError extends Error {
  constructor(public status: number, message: string, public details?: Record<string, string[]>) {
    super(message);
  }
}

async function request<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: options.method ?? 'GET',
    headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
    credentials: 'include', // send the httpOnly auth cookie
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const first = data.details && Object.values<string[]>(data.details)[0]?.[0];
    throw new ApiError(res.status, first ? `${data.error}: ${first}` : data.error ?? 'Something went wrong', data.details);
  }
  return data as T;
}

export const authApi = {
  register: (b: { name: string; email: string; password: string }) => request<{ user: User }>('/auth/register', { method: 'POST', body: b }),
  login: (b: { email: string; password: string }) => request<{ user: User }>('/auth/login', { method: 'POST', body: b }),
  logout: () => request<{ message: string }>('/auth/logout', { method: 'POST' }),
  me: () => request<{ user: User }>('/auth/me'),
  updateProfile: (b: { name: string; targetRole: string; experienceLevel: string; skills: string[] }) =>
    request<{ user: User }>('/auth/me', { method: 'PUT', body: b }),
};

export const interviewApi = {
  list: () => request<{ interviews: Interview[] }>('/interviews'),
  create: (b: unknown) => request<{ interview: Interview }>('/interviews', { method: 'POST', body: b }),
  get: (id: string) => request<InterviewDetail>(`/interviews/${id}`),
  start: (id: string) => request<InterviewDetail>(`/interviews/${id}/start`, { method: 'POST' }),
  answer: (id: string, b: { questionId: string; answerText: string; answerMode: 'text' | 'voice'; duration: number; skipped: boolean }) =>
    request<{ answer: Answer; evaluation: Evaluation | null }>(`/interviews/${id}/answer`, { method: 'POST', body: b }),
  next: (id: string, followUp: boolean) =>
    request<InterviewDetail & { done: boolean }>(`/interviews/${id}/next`, { method: 'POST', body: { followUp } }),
  /** End mode: every answer goes in ONE request; the server saves, evaluates and returns the report. */
  submitAll: (id: string, answers: { questionId: string; answerText: string; answerMode: 'text' | 'voice'; duration: number; skipped: boolean }[]) =>
    request<{ report: Report }>(`/interviews/${id}/submit-all`, { method: 'POST', body: { answers } }),
  complete: (id: string) => request<{ report: Report }>(`/interviews/${id}/complete`, { method: 'POST' }),
  report: (id: string) => request<{ report: Report }>(`/interviews/${id}/report`),
};

export const analyticsApi = {
  dashboard: () => request<Dashboard>('/analytics/dashboard'),
};

export const adminApi = {
  stats: () => request<AdminStats>('/admin/stats'),
  users: (search = '') => request<{ users: AdminUser[] }>(`/admin/users${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  updateUser: (id: string, b: { role?: 'user' | 'admin'; isActive?: boolean }) => request<{ user: AdminUser }>(`/admin/users/${id}`, { method: 'PATCH', body: b }),
  interviews: () => request<{ interviews: AdminInterview[] }>('/admin/interviews'),
  usage: () => request<AdminUsage>('/admin/usage'),
};