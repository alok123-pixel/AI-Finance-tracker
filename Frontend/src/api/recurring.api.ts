import { apiRequest } from './client';
import type {
  ApiResponse,
  PaymentMethod,
  RecurringFrequency,
  RecurringRule,
  TransactionType,
} from '../types/api.types';

export function fetchRecurringRules(params?: {
  isActive?: boolean;
  frequency?: RecurringFrequency;
  type?: TransactionType;
}) {
  const qs = new URLSearchParams();
  if (params?.isActive !== undefined) qs.set('isActive', String(params.isActive));
  if (params?.frequency) qs.set('frequency', params.frequency);
  if (params?.type) qs.set('type', params.type);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<ApiResponse<{ rules: RecurringRule[] }>>(
    `/api/recurring${suffix}`
  );
}

export function createRecurringRule(payload: {
  type: TransactionType;
  amount: number;
  categoryId: string;
  description?: string;
  paymentMethod?: PaymentMethod;
  notes?: string;
  frequency: RecurringFrequency;
  startDate: string;
  endDate?: string | null;
  isActive?: boolean;
}) {
  return apiRequest<ApiResponse<{ rule: RecurringRule }>>('/api/recurring', {
    method: 'POST',
    body: payload,
  });
}

export function updateRecurringRule(
  id: string,
  payload: Partial<{
    type: TransactionType;
    amount: number;
    categoryId: string;
    description: string;
    paymentMethod: PaymentMethod;
    notes: string;
    frequency: RecurringFrequency;
    nextRunDate: string;
    endDate: string | null;
    isActive: boolean;
  }>
) {
  return apiRequest<ApiResponse<{ rule: RecurringRule }>>(`/api/recurring/${id}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function deleteRecurringRule(id: string) {
  return apiRequest<ApiResponse<Record<string, never>>>(`/api/recurring/${id}`, {
    method: 'DELETE',
  });
}

export function runDueRecurringRules() {
  return apiRequest<
    ApiResponse<{
      processedRules: number;
      createdTransactions: number;
      deduplicatedSkips: number;
    }>
  >('/api/recurring/run-due', {
    method: 'POST',
  });
}
