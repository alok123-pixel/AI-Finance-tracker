import { apiRequest } from './client';
import type { ApiResponse, Category, TransactionType } from '../types/api.types';

export function fetchCategories(params?: {
  type?: TransactionType;
  includeInactive?: boolean;
}) {
  const qs = new URLSearchParams();
  if (params?.type) qs.set('type', params.type);
  if (params?.includeInactive !== undefined) {
    qs.set('includeInactive', String(params.includeInactive));
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<ApiResponse<{ categories: Category[] }>>(
    `/api/categories${suffix}`
  );
}

export function createCategory(payload: {
  name: string;
  type: TransactionType;
  icon?: string;
  color?: string;
}) {
  return apiRequest<ApiResponse<{ category: Category }>>('/api/categories', {
    method: 'POST',
    body: payload,
  });
}

export function updateCategory(
  id: string,
  payload: {
    name?: string;
    icon?: string;
    color?: string;
    isActive?: boolean;
  }
) {
  return apiRequest<ApiResponse<{ category: Category }>>(`/api/categories/${id}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function deleteCategory(id: string) {
  return apiRequest<ApiResponse<Record<string, never>>>(`/api/categories/${id}`, {
    method: 'DELETE',
  });
}
