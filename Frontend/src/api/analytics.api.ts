import { apiRequest } from './client';
import type {
  AnalyticsOverview,
  ApiResponse,
  CategoryDistributionItem,
  MonthlyTrendItem,
  TransactionType,
} from '../types/api.types';

export function fetchAnalyticsOverview(params?: { month?: number; year?: number }) {
  const qs = new URLSearchParams();
  if (params?.month) qs.set('month', String(params.month));
  if (params?.year) qs.set('year', String(params.year));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<ApiResponse<AnalyticsOverview>>(
    `/api/analytics/overview${suffix}`
  );
}

export function fetchCategoryDistribution(params?: {
  type?: TransactionType;
  month?: number;
  year?: number;
  startDate?: string;
  endDate?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.type) qs.set('type', params.type);
  if (params?.month) qs.set('month', String(params.month));
  if (params?.year) qs.set('year', String(params.year));
  if (params?.startDate) qs.set('startDate', params.startDate);
  if (params?.endDate) qs.set('endDate', params.endDate);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<
    ApiResponse<{
      startDate: string;
      endDate: string;
      type: TransactionType;
      grandTotal: number;
      items: CategoryDistributionItem[];
    }>
  >(`/api/analytics/distribution${suffix}`);
}

export function fetchMonthlyTrends(params?: { months?: number; year?: number }) {
  const qs = new URLSearchParams();
  if (params?.months) qs.set('months', String(params.months));
  if (params?.year) qs.set('year', String(params.year));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<ApiResponse<{ trends: MonthlyTrendItem[] }>>(
    `/api/analytics/trends${suffix}`
  );
}

export function sendMonthlySummaryEmailNow(payload?: {
  month?: number;
  year?: number;
}) {
  return apiRequest<
    ApiResponse<{
      emailSent: boolean;
      period: { month: number; year: number; label: string };
    }>
  >('/api/analytics/send-monthly-summary', {
    method: 'POST',
    body: payload || {},
  });
}
