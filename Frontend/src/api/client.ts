import axios, {
  AxiosError,
  AxiosHeaders,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios';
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

interface CustomAxiosConfig extends InternalAxiosRequestConfig {
  skipAuth?: boolean;
  _retry?: boolean;
}

let inFlightRefresh: Promise<string | null> | null = null;
let onSessionExpiredHandler: (() => void) | null = null;
let onTokenRefreshedHandler: ((newAccessToken: string) => void) | null = null;

export function registerSessionExpiredHandler(handler: () => void): void {
  onSessionExpiredHandler = handler;
}

export function registerTokenRefreshedHandler(
  handler: (newAccessToken: string) => void
): void {
  onTokenRefreshedHandler = handler;
}

function setAuthHeader(
  headers: InternalAxiosRequestConfig['headers'],
  token: string
): void {
  if (headers instanceof AxiosHeaders) {
    headers.set('Authorization', `Bearer ${token}`);
    return;
  }
  const normalized = AxiosHeaders.from(headers || {});
  normalized.set('Authorization', `Bearer ${token}`);
  Object.assign(headers || {}, normalized);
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
    tokenStorage.clear();
    onSessionExpiredHandler?.();
    return null;
  }

  inFlightRefresh = (async () => {
    try {
      const res = await axios.post<{
        data?: { accessToken?: string; refreshToken?: string };
      }>(
        `${API_BASE_URL}/api/auth/refresh`,
        { refreshToken },
        { timeout: 15_000 }
      );

      const newAccess = res.data?.data?.accessToken;
      const newRefresh = res.data?.data?.refreshToken;

      if (!newAccess || !newRefresh) {
        tokenStorage.clear();
        onSessionExpiredHandler?.();
        return null;
      }

      tokenStorage.setTokens(newAccess, newRefresh);
      onTokenRefreshedHandler?.(newAccess);
      return newAccess;
    } catch (err) {
      // Clear session when server rejects refresh token (avoid wiping session on transient offline error)
      if (axios.isAxiosError(err) && err.response) {
        tokenStorage.clear();
        onSessionExpiredHandler?.();
      }
      return null;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30_000,
});

apiClient.interceptors.request.use((config: CustomAxiosConfig) => {
  if (!config.skipAuth) {
    const token = tokenStorage.getAccessToken();
    if (token) {
      setAuthHeader(config.headers, token);
    }
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as CustomAxiosConfig | undefined;

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest.skipAuth &&
      !originalRequest._retry
    ) {
      originalRequest._retry = true;
      const renewedToken = await refreshAccessToken();
      if (renewedToken) {
        setAuthHeader(originalRequest.headers, renewedToken);
        return apiClient(originalRequest);
      }
    }

    return Promise.reject(error);
  }
);

async function toApiError(err: unknown): Promise<ApiError> {
  if (err instanceof ApiError) return err;

  if (axios.isAxiosError(err)) {
    const status = err.response?.status ?? 0;
    let data = err.response?.data as
      | { message?: string; details?: ValidationIssue[] }
      | Blob
      | undefined;

    if (data instanceof Blob && data.type.includes('application/json')) {
      try {
        data = JSON.parse(await data.text()) as {
          message?: string;
          details?: ValidationIssue[];
        };
      } catch {
        data = undefined;
      }
    }

    if (data && !(data instanceof Blob)) {
      return new ApiError(
        data.message || `Request failed (${status})`,
        status,
        data.details
      );
    }

    return new ApiError(
      err.message || `Request failed (${status || 'network error'})`,
      status
    );
  }

  return new ApiError(
    err instanceof Error ? err.message : 'Unexpected network error',
    0
  );
}

export interface RequestOptions {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  skipAuth?: boolean;
  responseType?: AxiosRequestConfig['responseType'];
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { body, skipAuth = false, headers, method = 'GET', responseType } = options;

  try {
    const config: AxiosRequestConfig & { skipAuth?: boolean } = {
      url: path,
      method,
      data: body,
      headers,
      skipAuth,
      responseType,
    };

    const response = await apiClient.request<T>(config);
    return response.data;
  } catch (err) {
    throw await toApiError(err);
  }
}
