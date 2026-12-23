import { apiRequest } from './client';
import type { ApiResponse } from '../types/api.types';

export interface CategorySuggestionResult {
  suggestion: {
    categoryId: string;
    categoryName: string;
    confidence: number;
    reason: string;
    requiresUserConfirmation: boolean;
  };
  model: string;
}

export interface BudgetSuggestionsResult {
  targetPeriod: string;
  rationale: string;
  suggestions: Array<{
    categoryId: string;
    categoryName: string;
    suggestedLimit: number;
    reason: string;
  }>;
  disclaimer: string;
  model: string;
}

export interface SpendingAnomaliesResult {
  period: string;
  detectedMetrics: {
    currency: string;
    period: string;
    totalExpensesEvaluated: number;
    transactionOutliers: Array<{
      transactionId: string;
      date: string;
      categoryName: string;
      amount: number;
      categoryAverage: number;
      multiplier: number;
      description: string;
    }>;
    categorySpikes: Array<{
      categoryName: string;
      currentMonthTotal: number;
      trailingMonthlyAverage: number;
      multiplier: number;
    }>;
  };
  analysis: {
    summary: string;
    findings: Array<{
      title: string;
      severity: 'low' | 'medium' | 'high';
      explanation: string;
    }>;
  };
  disclaimer: string;
  model: string | null;
}

export function suggestExpenseCategory(payload: {
  description: string;
  amount?: number;
}) {
  return apiRequest<ApiResponse<CategorySuggestionResult>>(
    '/api/ai/suggest-category',
    {
      method: 'POST',
      body: payload,
    }
  );
}

export function suggestBudgetsFromHistory(payload?: {
  month?: number;
  year?: number;
  lookbackMonths?: number;
}) {
  return apiRequest<ApiResponse<BudgetSuggestionsResult>>(
    '/api/ai/budget-suggestions',
    {
      method: 'POST',
      body: payload || {},
    }
  );
}

export function detectSpendingAnomalies(payload?: {
  month?: number;
  year?: number;
}) {
  return apiRequest<ApiResponse<SpendingAnomaliesResult>>(
    '/api/ai/anomalies',
    {
      method: 'POST',
      body: payload || {},
    }
  );
}
