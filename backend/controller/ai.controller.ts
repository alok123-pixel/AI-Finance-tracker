import type { Request, Response } from 'express';
import type { Types } from 'mongoose';
import AIConversation from '../models/AIConversation.model.js';
import {
  chatWithFinanceAssistant,
  detectAndExplainAnomalies,
  generateMonthlySummaryInsight,
  generateSpendingInsights,
  getUserUsageSummary,
  suggestBudgetsFromHistory,
  suggestExpenseCategory,
} from '../services/ai/ai.service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import type {
  AIChatInput,
  BudgetSuggestionsInput,
  PeriodInput,
  SuggestCategoryInput,
} from '../validators/ai.validator.js';

function resolvePeriod(body?: PeriodInput): { month: number; year: number } {
  const now = new Date();
  return {
    month: body?.month ?? now.getUTCMonth() + 1,
    year: body?.year ?? now.getUTCFullYear(),
  };
}

export const suggestCategory = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!._id as Types.ObjectId;
  const { description, amount } = req.body as SuggestCategoryInput;

  const result = await suggestExpenseCategory({ userId, description, amount });

  res.status(200).json({
    success: true,
    data: result,
  });
});

export const getMonthlySummaryInsight = asyncHandler(
  async (req: Request, res: Response) => {
    const user = req.user!;
    const { month, year } = resolvePeriod(req.body as PeriodInput);

    const result = await generateMonthlySummaryInsight({
      userId: user._id as Types.ObjectId,
      month,
      year,
      currency: user.currency || 'USD',
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  }
);

export const getBudgetSuggestions = asyncHandler(
  async (req: Request, res: Response) => {
    const user = req.user!;
    const body = (req.body || {}) as BudgetSuggestionsInput;
    const { month, year } = resolvePeriod(body);

    const result = await suggestBudgetsFromHistory({
      userId: user._id as Types.ObjectId,
      month,
      year,
      currency: user.currency || 'USD',
      lookbackMonths: body.lookbackMonths ?? 3,
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  }
);

export const getSpendingAnomalies = asyncHandler(
  async (req: Request, res: Response) => {
    const user = req.user!;
    const { month, year } = resolvePeriod(req.body as PeriodInput);

    const result = await detectAndExplainAnomalies({
      userId: user._id as Types.ObjectId,
      month,
      year,
      currency: user.currency || 'USD',
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  }
);

export const getSpendingHabitInsights = asyncHandler(
  async (req: Request, res: Response) => {
    const user = req.user!;
    const { month, year } = resolvePeriod(req.body as PeriodInput);

    const result = await generateSpendingInsights({
      userId: user._id as Types.ObjectId,
      month,
      year,
      currency: user.currency || 'USD',
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  }
);

export const postAIChat = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const { message, conversationId, streamToSocket } = req.body as AIChatInput;

  const result = await chatWithFinanceAssistant({
    userId: user._id as Types.ObjectId,
    currency: user.currency || 'USD',
    message,
    conversationId,
    streamToSocket,
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});

export const listAIConversations = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.user!._id as Types.ObjectId;

    const conversations = await AIConversation.find({ userId })
      .select('_id title lastMessageAt createdAt')
      .sort({ lastMessageAt: -1 })
      .limit(30)
      .lean();

    res.status(200).json({
      success: true,
      data: { conversations },
    });
  }
);

export const getAIConversationById = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.user!._id as Types.ObjectId;
    const { id } = req.validated?.params as { id: string };

    const conversation = await AIConversation.findOne({ _id: id, userId }).lean();
    if (!conversation) {
      throw new AppError('AI conversation not found', 404);
    }

    res.status(200).json({
      success: true,
      data: { conversation },
    });
  }
);

export const deleteAIConversation = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.user!._id as Types.ObjectId;
    const { id } = req.validated?.params as { id: string };

    const deleted = await AIConversation.findOneAndDelete({ _id: id, userId });
    if (!deleted) {
      throw new AppError('AI conversation not found', 404);
    }

    res.status(200).json({
      success: true,
      message: 'Conversation deleted successfully',
    });
  }
);

export const getMyAIUsage = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!._id as Types.ObjectId;
  const usage = await getUserUsageSummary(userId);

  res.status(200).json({
    success: true,
    data: usage,
  });
});
