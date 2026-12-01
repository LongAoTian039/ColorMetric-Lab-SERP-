import { shallowRef } from 'vue';

interface Session {
  token: string;
  name: string;
  tenantId: number | string;
}

interface ApiResult<T> {
  success: boolean;
  code: number;
  message?: string;
  result: T;
}

const storageKey = 'ndfx.session';
const apiBase = (import.meta.env.VITE_API_BASE || '/api').replace(/\/$/, '');

function readSession(): Session | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(storageKey) || 'null') as Session | null;
    return typeof value?.token === 'string' && value.token ? value : null;
  } catch {
    return null;
  }
}

export const session = shallowRef(readSession());

export function setSession(value: Session | null) {
  if (value) sessionStorage.setItem(storageKey, JSON.stringify(value));
  else sessionStorage.removeItem(storageKey);
  session.value = value;
}

export async function request(path: string, options: RequestInit = {}, authenticated = true) {
  const current = authenticated ? session.value : null;
  const headers = new Headers(options.headers);
  headers.set('X-Version', 'v3');
  if (current) {
    headers.set('X-Access-Token', current.token);
    headers.set('X-Tenant-Id', String(current.tenantId));
  }
  const timeout = AbortSignal.timeout(60_000);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  const response = await fetch(apiBase + path, { ...options, headers, signal });
  if (response.status === 401 && current && session.value === current) setSession(null);
  return response;
}

export async function json<T>(path: string, options?: RequestInit, authenticated = true): Promise<ApiResult<T>> {
  const current = authenticated ? session.value : null;
  const response = await request(path, options, authenticated);
  const data = (await response.json().catch(() => null)) as ApiResult<T> | null;
  if (data?.code === 401 && current && session.value === current) setSession(null);
  if (!response.ok || !data?.success || data.code === 401) {
    throw new Error(data?.message || `请求失败（${response.status}）`);
  }
  return data;
}

export function postJson(value: unknown): RequestInit {
  return { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) };
}

export function errorText(error: unknown) {
  if (error instanceof DOMException && error.name === 'TimeoutError') return '请求超时，请重试。';
  return error instanceof Error && !(error instanceof TypeError) ? error.message : '请求失败，请检查网络后重试。';
}
