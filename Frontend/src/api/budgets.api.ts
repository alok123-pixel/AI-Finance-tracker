import { apiRequest } from './client';
import type {
  ApiResponse,
  Budget,
  BudgetAlertLogItem,
  TriggeredBudgetAlert,
} from '../types/api.types';

export function fetchBudgets(params?: {
  month?: number;
  year?: number;
  isActive?: boolean;
}) {
  const qs = new URLSearchParams();
  if (params?.month) qs.set('month', String(params.month));
  if (params?.year) qs.set('year', String(params.year));
  if (params?.isActive !== undefined) qs.set('isActive', String(params.isActive));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<ApiResponse<{ budgets: Budget[] }>>(`/api/budgets${suffix}`);
}

export function fetchBudgetAlerts(params?: {
  month?: number;
  year?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.month) qs.set('month', String(params.month));
  if (params?.year) qs.set('year', String(params.year));
  if (params?.limit) qs.set('limit', String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<ApiResponse<{ alerts: BudgetAlertLogItem[] }>>(
    `/api/budgets/alerts${suffix}`
  );
}

export function createBudget(payload: {
  categoryId: string | null;
  month: number;
  year: number;
  limitAmount: number;
  alertThresholds?: number[];
  isActive?: boolean;
}) {
  return apiRequest<
    ApiResponse<{ budget: Budget; triggeredAlerts: TriggeredBudgetAlert[] }>
  >('/api/budgets', {
    method: 'POST',
    body: payload,
  });
}

export function updateBudget(
  id: string,
  payload: {
    limitAmount?: number;
    alertThresholds?: number[];
    isActive?: boolean;
  }
) {
  return apiRequest<
    ApiResponse<{ budget: Budget; triggeredAlerts: TriggeredBudgetAlert[] }>
  >(`/api/budgets/${id}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function deleteBudget(id: string) {
  return apiRequest<ApiResponse<Record<string, never>>>(`/api/budgets/${id}`, {
    method: 'DELETE',
  });
}
