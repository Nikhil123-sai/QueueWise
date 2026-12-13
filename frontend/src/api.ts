import { getAccessToken, getRefreshToken, saveTokens, clearTokens } from './utils/tabSession';
export { getAccessToken, getRefreshToken, saveTokens, clearTokens } from './utils/tabSession';
import { PaginatedResponse } from './types';

const ENV_BASE = import.meta.env.VITE_API_BASE_URL as string | undefined;

/**
 * Uses VITE_API_BASE_URL when configured (e.g., http://localhost:8000 for Django),
 * or falls back to the local Django development server.
 */
export const API_BASE_URL = (ENV_BASE ?? 'http://127.0.0.1:8000').replace(/\/+$/, '');


export type FieldErrors = Record<string, string[]>;

export class ApiError extends Error {
  status: number;
  detail: string;
  fieldErrors: FieldErrors;
  isNetworkError: boolean;
  data: unknown;

  constructor(
    status: number,
    detail: string,
    fieldErrors: FieldErrors = {},
    data: unknown = null,
    isNetworkError = false
  ) {
    super(detail);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
    this.fieldErrors = fieldErrors;
    this.data = data;
    this.isNetworkError = isNetworkError;
  }
}

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalized}`;
}

interface ApiFetchOptions extends Omit<RequestInit, 'body'> {
  binary?: boolean;
  body?: unknown;
  skipAuth?: boolean;
  _retried?: boolean;
}

function extractFieldErrors(payload: unknown): { detail: string; fieldErrors: FieldErrors } {
  if (!payload || typeof payload !== 'object') {
    return { detail: 'An unexpected server error occurred.', fieldErrors: {} };
  }

  const record = payload as Record<string, unknown>;
  const fieldErrors: FieldErrors = {};

  for (const [key, val] of Object.entries(record)) {
    if (key === 'detail' || key === 'message' || key === 'error') continue;
    if (Array.isArray(val)) {
      fieldErrors[key] = val.map((item) => String(item));
    } else if (typeof val === 'string') {
      fieldErrors[key] = [val];
    }
  }

  let detail = '';
  if (typeof record.detail === 'string' && record.detail.trim()) {
    detail = record.detail;
  } else if (typeof record.message === 'string' && record.message.trim()) {
    detail = record.message;
  } else if (Array.isArray(record.non_field_errors) && record.non_field_errors.length > 0) {
    detail = String(record.non_field_errors[0]);
  } else {
    const firstField = Object.values(fieldErrors)[0];
    if (firstField && firstField.length > 0) {
      detail = firstField[0];
    }
  }

  return {
    detail: detail || 'Request failed. Please check your input and try again.',
    fieldErrors,
  };
}

let refreshPromise: Promise<string | null> | null = null;

async function attemptTokenRefresh(): Promise<string | null> {
  const refresh = getRefreshToken();
  if (!refresh) return null;

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(apiUrl('/api/auth/refresh/'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh }),
        });
        if (getRefreshToken() !== refresh) return null;
        if (!res.ok) {
          clearTokens();
          return null;
        }
        const data = (await res.json()) as { access?: string; refresh?: string };
        if (getRefreshToken() !== refresh) return null;
        if (data.access) {
          saveTokens(data.access, data.refresh);
          return data.access;
        }
        clearTokens();
        return null;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  return refreshPromise;
}

export async function apiFetch<T = unknown>(
  path: string,
  options: ApiFetchOptions = {}
): Promise<T> {
  const { binary, body, headers: customHeaders, skipAuth = false, _retried = false, ...rest } = options;

  const headers = new Headers(customHeaders);
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  if (!isFormData && body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (!skipAuth) {
    const token = getAccessToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const requestInit: RequestInit = {
    ...rest,
    headers,
    body:
      body === undefined
        ? undefined
        : isFormData
          ? (body as FormData)
          : typeof body === 'string'
            ? body
            : JSON.stringify(body),
  };

  let response: Response;
  try {
    response = await fetch(apiUrl(path), requestInit);
  } catch {
    throw new ApiError(
      0,
      'Unable to connect to the QueueWise server. Please check your connection and try again.',
      {},
      null,
      true
    );
  }

  // Handle expired access token transparently
  const isAuthEndpoint =
    path.includes('/auth/login') || path.includes('/auth/refresh') || path.includes('/auth/register');
  if (response.status === 401 && !skipAuth && !_retried && !isAuthEndpoint && getRefreshToken()) {
    const newAccess = await attemptTokenRefresh();
    if (newAccess) {
      return apiFetch<T>(path, { ...options, _retried: true });
    }
  }

  // Handle 204 No Content and 205 Reset Content without parsing JSON
  if (response.status === 204 || response.status === 205) {
    return undefined as T;
  }

  if(binary && response.ok) return (await response.blob()) as T;
  const contentType = response.headers.get('content-type') || '';
  const text = await response.text();
  let parsed: unknown = null;

  if (text && contentType.includes('application/json')) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  } else if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { detail: text };
    }
  }

  if (!response.ok) {
    const { detail, fieldErrors } = extractFieldErrors(parsed);
    throw new ApiError(response.status, detail, fieldErrors, parsed, false);
  }

  return parsed as T;
}

export function unwrapResults<T>(payload: PaginatedResponse<T> | T[]): {
  items: T[];
  count: number;
  next: string | null;
  previous: string | null;
} {
  if (Array.isArray(payload)) {
    return {
      items: payload,
      count: payload.length,
      next: null,
      previous: null,
    };
  }
  return {
    items: Array.isArray(payload?.results) ? payload.results : [],
    count: typeof payload?.count === 'number' ? payload.count : 0,
    next: payload?.next ?? null,
    previous: payload?.previous ?? null,
  };
}
