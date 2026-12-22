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
