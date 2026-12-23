import { tokenStorage } from '../utils/storage';

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/$/, '');

export interface ValidationIssue {
  path: string;
  message: string;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly details?: ValidationIssue[];

  constructor(message: string, status: number, details?: ValidationIssue[]) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

let inFlightRefresh: Promise<string | null> | null = null;
let onSessionExpiredHandler: (() => void) | null = null;
let onTokenRefreshedHandler: ((newToken: string) => void) | null = null;

export function registerSessionExpiredHandler(handler: () => void): void {
  onSessionExpiredHandler = handler;
}

export function registerTokenRefreshedHandler(
  handler: (newToken: string) => void
): void {
  onTokenRefreshedHandler = handler;
}

/**
 * Single-flight refresh rotation so parallel 401 responses never replay the same refresh token.
 */
async function refreshAccessToken(): Promise<string | null> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  const refreshToken = tokenStorage.getRefreshToken();
  if (!refreshToken) {
    return null;
  }

  inFlightRefresh = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });

      if (!res.ok) {
        tokenStorage.clear();
        onSessionExpiredHandler?.();
        return null;
      }

      const json = (await res.json()) as {
        data?: { accessToken?: string; refreshToken?: string };
      };
      const newAccess = json.data?.accessToken;
      const newRefresh = json.data?.refreshToken;

      if (!newAccess || !newRefresh) {
        tokenStorage.clear();
        onSessionExpiredHandler?.();
        return null;
      }

      tokenStorage.setTokens(newAccess, newRefresh);
      onTokenRefreshedHandler?.(newAccess);
      return newAccess;
    } catch {
      return null;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipAuth?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { body, skipAuth = false, headers: customHeaders, ...rest } = options;

  const makeHeaders = (tokenOverride?: string | null): Headers => {
    const headers = new Headers(customHeaders);
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    if (!isFormData && body !== undefined && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (!skipAuth) {
      const token = tokenOverride ?? tokenStorage.getAccessToken();
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    }
    return headers;
  };

  const serializedBody =
    body === undefined
      ? undefined
      : body instanceof FormData
        ? body
        : JSON.stringify(body);

  let response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: makeHeaders(),
    body: serializedBody,
  });

  if (response.status === 401 && !skipAuth) {
    const renewedToken = await refreshAccessToken();
    if (renewedToken) {
      response = await fetch(`${API_BASE_URL}${path}`, {
        ...rest,
        headers: makeHeaders(renewedToken),
        body: serializedBody,
      });
    }
  }

  const contentType = response.headers.get('content-type') || '';
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let details: ValidationIssue[] | undefined;

    if (contentType.includes('application/json')) {
      const errJson = (await response.json()) as {
        message?: string;
        details?: ValidationIssue[];
      };
      if (errJson.message) message = errJson.message;
      if (errJson.details) details = errJson.details;
    }

    throw new ApiError(message, response.status, details);
  }

  if (contentType.includes('application/json')) {
    return (await response.json()) as T;
  }

  return (await response.blob()) as unknown as T;
}
