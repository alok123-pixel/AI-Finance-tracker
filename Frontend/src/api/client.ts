import axios, {
  AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
  type Method,
} from 'axios';
import {
  adminTokenStorage,
  tokenStorage,
  type TokenStorage,
} from '../utils/storage';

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

export interface RequestOptions {
  method?: Method | string;
  body?: unknown;
  headers?: Record<string, string>;
  skipAuth?: boolean;
  responseType?: 'json' | 'blob';
  signal?: AbortSignal;
}

interface RetriableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  skipAuth?: boolean;
}

const refreshClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15_000,
});

async function toApiError(err: unknown): Promise<ApiError> {
  if (err instanceof ApiError) return err;

  if (axios.isAxiosError(err)) {
    const status = err.response?.status ?? 0;
    let message =
      err.message || (status ? `Request failed (${status})` : 'Network error');
    let details: ValidationIssue[] | undefined;

    const payload = err.response?.data;
    if (payload instanceof Blob) {
      try {
        const text = await payload.text();
        const parsed = JSON.parse(text) as {
          message?: string;
          details?: ValidationIssue[];
        };
        if (parsed.message) message = parsed.message;
        if (parsed.details) details = parsed.details;
      } catch {
        // Keep fallback message when error blob isn't JSON
      }
    } else if (payload && typeof payload === 'object') {
      const parsed = payload as {
        message?: string;
        details?: ValidationIssue[];
      };
      if (parsed.message) message = parsed.message;
      if (parsed.details) details = parsed.details;
    }

    return new ApiError(message, status, details);
  }

  return new ApiError(
    err instanceof Error ? err.message : 'Unexpected request error',
    0
  );
}

function createPortalHttpClient(storage: TokenStorage): {
  client: AxiosInstance;
  request: <T>(path: string, options?: RequestOptions) => Promise<T>;
  registerSessionExpiredHandler: (handler: () => void) => void;
  registerTokenRefreshedHandler: (handler: (newToken: string) => void) => void;
} {
  let inFlightRefresh: Promise<string | null> | null = null;
  let onSessionExpiredHandler: (() => void) | null = null;
  let onTokenRefreshedHandler: ((newToken: string) => void) | null = null;

  const client = axios.create({
    baseURL: API_BASE_URL,
    timeout: 30_000,
  });

  /**
   * Single-flight refresh rotation so parallel 401 responses never replay the same refresh token.
   */
  async function refreshAccessToken(): Promise<string | null> {
    if (inFlightRefresh) {
      return inFlightRefresh;
    }

    const refreshToken = storage.getRefreshToken();
    if (!refreshToken) {
      return null;
    }

    inFlightRefresh = (async () => {
      try {
        const res = await refreshClient.post<{
          data?: { accessToken?: string; refreshToken?: string };
        }>('/api/auth/refresh', { refreshToken });

        const newAccess = res.data?.data?.accessToken;
        const newRefresh = res.data?.data?.refreshToken;

        if (!newAccess || !newRefresh) {
          storage.clear();
          onSessionExpiredHandler?.();
          return null;
        }

        storage.setTokens(newAccess, newRefresh);
        onTokenRefreshedHandler?.(newAccess);
        return newAccess;
      } catch {
        storage.clear();
        onSessionExpiredHandler?.();
        return null;
      } finally {
        inFlightRefresh = null;
      }
    })();

    return inFlightRefresh;
  }

  client.interceptors.request.use((config: RetriableRequestConfig) => {
    if (!config.skipAuth) {
      const token = storage.getAccessToken();
      if (token) {
        config.headers.set('Authorization', `Bearer ${token}`);
      }
    }
    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
      const originalConfig = error.config as RetriableRequestConfig | undefined;
      if (
        error.response?.status === 401 &&
        originalConfig &&
        !originalConfig.skipAuth &&
        !originalConfig._retry
      ) {
        originalConfig._retry = true;
        const renewedToken = await refreshAccessToken();
        if (renewedToken) {
          originalConfig.headers.set('Authorization', `Bearer ${renewedToken}`);
          return client.request(originalConfig);
        }
      }
      return Promise.reject(error);
    }
  );

  async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const {
      method = 'GET',
      body,
      headers: customHeaders = {},
      skipAuth = false,
      responseType = 'json',
      signal,
    } = options;

    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    const headers: Record<string, string> = { ...customHeaders };
    if (!isFormData && body !== undefined && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    const config: AxiosRequestConfig & { skipAuth?: boolean } = {
      url: path,
      method: method as Method,
      data: body,
      headers,
      responseType,
      signal,
      skipAuth,
    };

    try {
      const response = await client.request<T>(config);
      return response.data;
    } catch (err) {
      throw await toApiError(err);
    }
  }

  return {
    client,
    request,
    registerSessionExpiredHandler: (handler) => {
      onSessionExpiredHandler = handler;
    },
    registerTokenRefreshedHandler: (handler) => {
      onTokenRefreshedHandler = handler;
    },
  };
}

const userPortal = createPortalHttpClient(tokenStorage);
const adminPortal = createPortalHttpClient(adminTokenStorage);

// User Portal exports
export const apiClient = userPortal.client;
export const apiRequest = userPortal.request;
export const registerSessionExpiredHandler =
  userPortal.registerSessionExpiredHandler;
export const registerTokenRefreshedHandler =
  userPortal.registerTokenRefreshedHandler;

// Isolated Admin Portal exports
export const adminApiClient = adminPortal.client;
export const adminApiRequest = adminPortal.request;
export const registerAdminSessionExpiredHandler =
  adminPortal.registerSessionExpiredHandler;
export const registerAdminTokenRefreshedHandler =
  adminPortal.registerTokenRefreshedHandler;
