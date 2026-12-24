const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '';

export function getAuthToken(): string | null {
  return localStorage.getItem('krikbuzz_token');
}

export function setAuthToken(token: string | null) {
  if (token) {
    localStorage.setItem('krikbuzz_token', token);
  } else {
    localStorage.removeItem('krikbuzz_token');
  }
}

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(status: number, message: string, code?: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  const contentType = res.headers.get('content-type') ?? '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const errObj = typeof data === 'object' && data !== null ? (data as { error?: string; code?: string; details?: unknown }) : {};
    throw new ApiError(res.status, errObj.error ?? `Request failed (${res.status})`, errObj.code, errObj.details);
  }

  return data as T;
}

export function getWebSocketUrl(matchId: string, since: number): string {
  const configured = import.meta.env.VITE_WS_URL as string | undefined;
  if (configured) {
    const sep = configured.includes('?') ? '&' : '?';
    return `${configured}${sep}matchId=${encodeURIComponent(matchId)}&since=${since}`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws?matchId=${encodeURIComponent(matchId)}&since=${since}`;
}
