import { adminApiRequest } from './client';
import type {
  ApiResponse,
  Category,
  Pagination,
  TransactionType,
  User,
  UserRole,
  UserStatus,
} from '../types/api.types';

export function loginAdminPortal(payload: { email: string; password: string }) {
  return adminApiRequest<
    ApiResponse<{ user: User; accessToken: string; refreshToken: string }>
  >('/api/auth/admin/login', {
    method: 'POST',
    body: payload,
    skipAuth: true,
  });
}

export interface PlatformAnalyticsData {
  users: {
    totalUsers: number;
    verifiedUsers: number;
    newUsersLast7Days: number;
    byStatus: Record<string, number>;
  };
  activity: {
    totalTransactionsCount: number;
    transactionsLast24h: number;
    activeBudgetsCount: number;
    activeRecurringRulesCount: number;
  };
  aiUsageToday: {
    requests: number;
    totalTokens: number;
  };
  emails: Record<string, number>;
  liveSessions: {
    activeUsersCount: number;
    activeSocketsCount: number;
  };
}

export interface LivePlatformActivityData {
  liveSessions: {
    activeUsersCount: number;
    activeSocketsCount: number;
  };
  lastHourActionCounts: Array<{
    action: string;
    count: number;
  }>;
  lastHourFailedEmails: number;
  timestamp: string;
}

export interface AdminUserItem {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  isEmailVerified: boolean;
  currency: string;
  lastLoginAt?: string;
  createdAt: string;
}

export interface SystemConfigData {
  _id: string;
  key: string;
  allowRegistrations: boolean;
  maintenanceMode: boolean;
  aiEnabled: boolean;
  defaultBudgetThresholds: number[];
  aiDailyRequestLimit: number;
  aiDailyTokenLimit: number;
  updatedAt?: string;
}

export interface AuditLogItem {
  _id: string;
  actorId?: {
    _id: string;
    name: string;
    email: string;
    role: string;
  } | null;
  actorRole: 'user' | 'admin' | 'system';
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
  ip?: string;
  createdAt: string;
}

export interface EmailLogItem {
  _id: string;
  to: string;
  subject: string;
  templateName: string;
  status: 'pending' | 'sent' | 'failed';
  errorMessage?: string;
  sentAt?: string;
  createdAt: string;
}

export function fetchPlatformAnalytics() {
  return adminApiRequest<ApiResponse<PlatformAnalyticsData>>('/api/admin/analytics');
}

export function fetchLivePlatformActivity() {
  return adminApiRequest<ApiResponse<LivePlatformActivityData>>(
    '/api/admin/live-activity'
  );
}

export function fetchAdminUsers(params?: {
  role?: UserRole;
  status?: UserStatus;
  isEmailVerified?: 'true' | 'false';
  search?: string;
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.role) qs.set('role', params.role);
  if (params?.status) qs.set('status', params.status);
  if (params?.isEmailVerified) qs.set('isEmailVerified', params.isEmailVerified);
  if (params?.search) qs.set('search', params.search);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return adminApiRequest<
    ApiResponse<{ users: AdminUserItem[]; pagination: Pagination }>
  >(`/api/admin/users${suffix}`);
}

export function updateAdminUserStatus(
  id: string,
  payload: { status: UserStatus; reason?: string }
) {
  return adminApiRequest<ApiResponse<{ user: AdminUserItem }>>(
    `/api/admin/users/${id}/status`,
    {
      method: 'PATCH',
      body: payload,
    }
  );
}

export function fetchSystemCategories() {
  return adminApiRequest<ApiResponse<{ categories: Category[] }>>(
    '/api/admin/categories'
  );
}

export function createSystemCategory(payload: {
  name: string;
  type: TransactionType;
  icon?: string;
  color?: string;
}) {
  return adminApiRequest<ApiResponse<{ category: Category }>>(
    '/api/admin/categories',
    {
      method: 'POST',
      body: payload,
    }
  );
}

export function updateSystemCategory(
  id: string,
  payload: {
    name?: string;
    icon?: string;
    color?: string;
    isActive?: boolean;
  }
) {
  return adminApiRequest<ApiResponse<{ category: Category }>>(
    `/api/admin/categories/${id}`,
    {
      method: 'PATCH',
      body: payload,
    }
  );
}

export function deleteSystemCategory(id: string) {
  return adminApiRequest<ApiResponse<Record<string, never>>>(
    `/api/admin/categories/${id}`,
    {
      method: 'DELETE',
    }
  );
}

export function fetchSystemConfig() {
  return adminApiRequest<ApiResponse<{ config: SystemConfigData }>>(
    '/api/admin/config'
  );
}

export function updateSystemConfig(
  payload: Partial<{
    allowRegistrations: boolean;
    maintenanceMode: boolean;
    aiEnabled: boolean;
    defaultBudgetThresholds: number[];
    aiDailyRequestLimit: number;
    aiDailyTokenLimit: number;
  }>
) {
  return adminApiRequest<ApiResponse<{ config: SystemConfigData }>>(
    '/api/admin/config',
    {
      method: 'PATCH',
      body: payload,
    }
  );
}

export function fetchAuditLogs(params?: {
  action?: string;
  actorRole?: 'user' | 'admin' | 'system';
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.action) qs.set('action', params.action);
  if (params?.actorRole) qs.set('actorRole', params.actorRole);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return adminApiRequest<
    ApiResponse<{ logs: AuditLogItem[]; pagination: Pagination }>
  >(`/api/admin/audit-logs${suffix}`);
}

export function fetchEmailLogs(params?: {
  status?: 'pending' | 'sent' | 'failed';
  to?: string;
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.status) qs.set('status', params.status);
  if (params?.to) qs.set('to', params.to);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return adminApiRequest<
    ApiResponse<{ logs: EmailLogItem[]; pagination: Pagination }>
  >(`/api/admin/email-logs${suffix}`);
}

export function sendPlatformAnnouncement(payload: {
  title: string;
  message: string;
  sendEmail: boolean;
  sendRealtime: boolean;
  targetRole: 'all' | 'user' | 'admin';
}) {
  return adminApiRequest<
    ApiResponse<{
      title: string;
      targetRole: string;
      realtimeBroadcasted: boolean;
      emails: {
        recipientCount: number;
        sentCount: number;
        failedCount: number;
      };
    }>
  >('/api/admin/announcements', {
    method: 'POST',
    body: payload,
  });
}
