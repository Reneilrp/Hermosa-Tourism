import { onSessionReset } from './swrCache';
import { clearOfflinePasses } from './offlineSync';

export const API_ORIGIN = (
  process.env.NEXT_PUBLIC_API_URL?.trim() || 'http://localhost:4000'
).replace(/\/+$/, '');

export const API_BASE = `${API_ORIGIN}/api/v1`;

const TOKEN_KEY = 'vintago_token_v1';
const USER_KEY = 'vintago_user_v1';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  nationality?: string;
  role: 'tourist' | 'merchant' | 'guide' | 'admin';
  persona?: 'halal_tourist' | 'christian_pilgrim' | 'foreign_tourist';
  locale?: 'en' | 'ms' | 'ar';
  currency?: 'PHP' | 'MYR' | 'USD';
  themePreference?: 'light' | 'dark' | 'system';
  ownedPois?: Array<{ id: string; customId: string; name: string; tier: string }>;
  tourGuideProfile?: { id: string; accreditationNumber: string; status: string } | null;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  body?: unknown;

  constructor(message: string, status: number, code?: string, body?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function setAuthSession(token: string, user: AuthUser): void {
  if (typeof window === 'undefined') return;
  try {
    const prev = getStoredUser();
    if (prev && prev.id !== user.id) {
      onSessionReset();
      clearOfflinePasses();
    }
    window.localStorage.setItem(TOKEN_KEY, token);
    window.localStorage.setItem(USER_KEY, JSON.stringify(user));
    window.dispatchEvent(new Event('vg-auth-change'));
  } catch {
    // Ignore storage quota error
  }
}

export function clearAuthSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(USER_KEY);
    onSessionReset();
    clearOfflinePasses();
    window.dispatchEvent(new Event('vg-auth-change'));
  } catch {
    // Ignore
  }
}

export async function apiFetch<T = unknown>(
  path: string,
  init: RequestInit & { guestToken?: string } = {}
): Promise<T> {
  const token = getToken();
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (init.body && typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (init.guestToken) {
    headers.set('x-guest-token', init.guestToken);
  }

  const url = path.startsWith('http')
    ? path
    : path.startsWith('/api/')
      ? `${API_ORIGIN}${path}`
      : `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;

  const res = await fetch(url, { ...init, headers });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      json = { message: text };
    }
  }

  if (!res.ok) {
    if (res.status === 401 && token && !path.includes('/auth/login')) {
      clearAuthSession();
    }
    throw new ApiError(
      String(json.message || `Request failed (${res.status})`),
      res.status,
      typeof json.error === 'string' ? json.error : undefined,
      json
    );
  }

  return json as T;
}

export function resolveAssetUrl(url: string | null | undefined): string {
  if (!url) return '/images/fort-pilar.jpg';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/api/')) return `${API_ORIGIN}${url}`;
  if (url.startsWith('/images/')) return url;
  if (url.startsWith('/')) return `/images${url}`;
  return url;
}
