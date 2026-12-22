import { apiRequest } from './client';
import type {
  ApiResponse,
  Pagination,
  PaymentMethod,
  Transaction,
  TransactionType,
  TriggeredBudgetAlert,
} from '../types/api.types';

export interface TransactionFilterParams {
  type?: TransactionType;
  categoryId?: string;
  paymentMethod?: PaymentMethod;
  startDate?: string;
  endDate?: string;
  minAmount?: number;
  maxAmount?: number;
  search?: string;
  sortBy?: 'date' | 'amount' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface TransactionListResponse {
  transactions: Transaction[];
  summary: {
    totalIncome: number;
    totalExpense: number;
    netBalance: number;
    filteredCount: number;
  };
  pagination: Pagination;
}

export function buildTransactionFilterQuery(params: TransactionFilterParams): string {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== '') {
      qs.set(key, String(val));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export function fetchTransactions(params: TransactionFilterParams = {}) {
  const suffix = buildTransactionFilterQuery(params);
  return apiRequest<ApiResponse<TransactionListResponse>>(
    `/api/transactions${suffix}`
  );
}

export function createTransaction(payload: {
  type: TransactionType;
  amount: number;
  categoryId: string;
  description?: string;
  date: string;
  paymentMethod?: PaymentMethod;
  notes?: string;
  aiSuggestedCategoryId?: string;
}) {
  return apiRequest<
    ApiResponse<{
      transaction: Transaction;
      triggeredAlerts: TriggeredBudgetAlert[];
    }>
  >('/api/transactions', {
    method: 'POST',
    body: payload,
  });
}

export function updateTransaction(
  id: string,
  payload: Partial<{
    type: TransactionType;
    amount: number;
    categoryId: string;
    description: string;
    date: string;
    paymentMethod: PaymentMethod;
    notes: string;
  }>
) {
  return apiRequest<
    ApiResponse<{
      transaction: Transaction;
      triggeredAlerts: TriggeredBudgetAlert[];
    }>
  >(`/api/transactions/${id}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function deleteTransaction(id: string) {
  return apiRequest<ApiResponse<Record<string, never>>>(
    `/api/transactions/${id}`,
    { method: 'DELETE' }
  );
}

export function importTransactionsCsv(file: File) {
  const form = new FormData();
  form.append('file', file);
  return apiRequest<
    ApiResponse<{
      totalRows: number;
      importedCount: number;
      skippedCount: number;
      errors: Array<{ row: number; message: string }>;
      triggeredAlerts: TriggeredBudgetAlert[];
    }>
  >('/api/transactions/import/csv', {
    method: 'POST',
    body: form,
  });
}

export function exportTransactionsBlob(
  format: 'csv' | 'pdf',
  params: TransactionFilterParams = {}
) {
  const suffix = buildTransactionFilterQuery(params);
  return apiRequest<Blob>(`/api/transactions/export/${format}${suffix}`, {
    responseType: 'blob',
  });
}
