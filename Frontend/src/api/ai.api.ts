import { apiRequest } from './client';
import type {
  AIConversationDetail,
  AIConversationSummary,
  ApiResponse,
  PeriodTotals,
} from '../types/api.types';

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

export interface MonthlySummaryInsightResult {
  period: string;
  verifiedMetrics: PeriodTotals;
  narrative: {
    headline: string;
    summary: string;
    highlights: string[];
    watchouts: string[];
  };
  disclaimer: string;
  model: string;
}

export interface SpendingHabitInsightsResult {
  period: string;
  verifiedMetrics: PeriodTotals;
  insights: {
    habitSummary: string;
    patterns: string[];
    actionableTips: string[];
  };
  disclaimer: string;
  model: string;
}

export interface AIUsageSummary {
  dailyRequestLimit: number;
  dailyTokenLimit: number;
  usedToday: {
    requests: number;
    totalTokens: number;
  };
}

export interface AIChatReplyResult {
  conversationId: string;
  reply: string;
  disclaimer: string;
  model: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export function fetchAIUsage() {
  return apiRequest<ApiResponse<AIUsageSummary>>('/api/ai/usage');
}

export function fetchAIConversations() {
  return apiRequest<ApiResponse<{ conversations: AIConversationSummary[] }>>(
    '/api/ai/conversations'
  );
}

export function fetchAIConversationById(id: string) {
  return apiRequest<ApiResponse<{ conversation: AIConversationDetail }>>(
    `/api/ai/conversations/${id}`
  );
}

export function deleteAIConversation(id: string) {
  return apiRequest<ApiResponse<Record<string, never>>>(
    `/api/ai/conversations/${id}`,
    {
      method: 'DELETE',
    }
  );
}

export function sendAIChatMessage(payload: {
  message: string;
  conversationId?: string;
  streamToSocket?: boolean;
}) {
  return apiRequest<ApiResponse<AIChatReplyResult>>('/api/ai/chat', {
    method: 'POST',
    body: {
      streamToSocket: true,
      ...payload,
    },
  });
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

export function fetchMonthlySummaryInsight(payload?: {
  month?: number;
  year?: number;
}) {
  return apiRequest<ApiResponse<MonthlySummaryInsightResult>>(
    '/api/ai/monthly-summary',
    {
      method: 'POST',
      body: payload || {},
    }
  );
}

export function fetchSpendingHabitInsights(payload?: {
  month?: number;
  year?: number;
}) {
  return apiRequest<ApiResponse<SpendingHabitInsightsResult>>(
    '/api/ai/insights',
    {
      method: 'POST',
      body: payload || {},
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
