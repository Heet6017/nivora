import type { AiNarrative, AirSnapshot, Plan } from '../../shared/plan';
import type { HealthTip } from '../../shared/personal';
import type { Category } from '../../shared/aqi';
import type { ChatMessage, Household } from '../../shared/schemas';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly setup = false,
  ) {
    super(message);
  }
}

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    ...init,
    headers: init.body ? { 'Content-Type': 'application/json', ...init.headers } : init.headers,
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string; setup?: boolean };
    throw new ApiError(body.error ?? `Request failed (${res.status}).`, res.status, body.setup);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

export interface Me {
  user: { name: string; email: string; google: boolean };
  hasProfile: boolean;
}

export interface Place {
  name: string;
  region: string;
  latitude: number;
  longitude: number;
}

export interface Notice {
  id: number;
  day: string;
  kind: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface Dashboard {
  name: string;
  household: Household;
  day: string;
  air: AirSnapshot;
  plan: Plan;
  narrative: AiNarrative | null;
  /** True when the AI summary is still being written; fetch it from narrative(). */
  narrativePending?: boolean;
  aiAvailable: boolean;
  healthTips: HealthTip[];
  checks: string[];
  notifications: Notice[];
}

export interface PublicAir {
  air: AirSnapshot;
  aqi: number;
  category: Category;
  dominant: 'PM2.5' | 'PM10';
}

export const api = {
  me: () => request<Me>('/api/auth/me'),
  health: () => request<{ ai: boolean; google: boolean }>('/api/health'),
  signup: (body: { name: string; email: string; password: string }) =>
    request<{ hasProfile: boolean }>('/api/auth/signup', json('POST', body)),
  login: (body: { email: string; password: string }) =>
    request<{ hasProfile: boolean }>('/api/auth/login', json('POST', body)),
  logout: () => request<undefined>('/api/auth/logout', json('POST')),
  deleteAccount: () => request<undefined>('/api/account', json('DELETE')),
  profile: () => request<{ name: string; household: Household | null }>('/api/profile'),
  saveProfile: (household: Household, name?: string) =>
    request<{ household: Household }>('/api/profile', json('PUT', { household, name })),
  dashboard: () => request<Dashboard>('/api/dashboard'),
  narrative: () => request<{ narrative: AiNarrative | null }>('/api/dashboard/narrative'),
  setCheck: (day: string, actionId: string, done: boolean) =>
    request<{ checks: string[] }>('/api/plan/checks', json('PUT', { day, actionId, done })),
  notifications: () => request<{ notifications: Notice[] }>('/api/notifications'),
  markRead: () => request<undefined>('/api/notifications/read', json('POST')),
  support: (topic: string, message: string) =>
    request<{ id: number }>('/api/support', json('POST', { topic, message })),
  chatHistory: () => request<{ messages: ChatMessage[]; aiAvailable: boolean }>('/api/chat'),
  clearChat: () => request<undefined>('/api/chat', json('DELETE')),
  places: (q: string) =>
    request<{ places: Place[] }>(`/api/places?${new URLSearchParams({ q })}`).then((r) => r.places),
  air: (lat: number, lon: number, name: string) =>
    request<PublicAir>(
      `/api/air?${new URLSearchParams({ lat: String(lat), lon: String(lon), name })}`,
    ),
};

/** Streams the assistant's reply, calling onText with the full text so far. */
export async function streamChat(
  text: string,
  onText: (sofar: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
    signal,
  });
  if (!res.ok || !res.body) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(body.error ?? 'The assistant is unavailable.', res.status);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let sofar = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    sofar += decoder.decode(value, { stream: true });
    onText(sofar);
  }
  return sofar;
}
