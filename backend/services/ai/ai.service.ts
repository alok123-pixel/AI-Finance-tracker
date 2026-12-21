import type { Types } from 'mongoose';
import AIConversation, {
  AI_MAX_STORED_MESSAGES,
} from '../../models/AIConversation.model.js';
import AIUsageLog from '../../models/AIUsageLog.model.js';
import {
  emitAIStreamChunk,
  emitAIStreamDone,
  emitAIStreamError,
} from '../../sockets/socket.emitter.js';
import { AppError } from '../../utils/AppError.js';
import { roundMoney } from '../../utils/money.js';
import {
  buildChatFinancialContext,
  buildHistoricalBudgetContext,
  buildMonthlySummaryContext,
  detectStatisticalAnomalies,
  getAccessibleCategoriesForAI,
} from './ai.context.js';
import {
  AI_DISCLAIMER,
  anomalyOutputSchema,
  budgetSuggestionOutputSchema,
  categorySuggestionOutputSchema,
  monthlySummaryOutputSchema,
  spendingInsightsOutputSchema,
} from './ai.guardrails.js';
import { callStructuredAI, streamChatAI } from './openai.client.js';
import {
  AI_PROMPT_VERSION,
  buildAnomalyDetectionPrompts,
  buildBudgetSuggestionPrompts,
  buildCategorizePrompts,
  buildChatSystemPrompt,
  buildMonthlySummaryPrompts,
  buildSpendingInsightsPrompts,
} from './prompts/financePrompts.js';

export async function suggestExpenseCategory({
  userId,
  description,
  amount,
}: {
  userId: Types.ObjectId;
  description: string;
  amount?: number;
}) {
  const categories = await getAccessibleCategoriesForAI(userId, 'expense');
  if (categories.length === 0) {
    throw new AppError('No active expense categories found', 400);
  }

  const prompt = buildCategorizePrompts({
    description,
    amount,
    categories: categories.map((c) => ({ id: c.id, name: c.name })),
  });

  const aiResult = await callStructuredAI({
    userId,
    feature: 'categorize',
    promptVersion: prompt.promptVersion,
    systemPrompt: prompt.systemPrompt,
    userPrompt: prompt.userPrompt,
    outputSchema: categorySuggestionOutputSchema,
    temperature: 0.1,
  });

  // Independent authorization: verify AI returned a category actually accessible to this user
  const byId = new Map(categories.map((c) => [c.id, c]));
  const byName = new Map(categories.map((c) => [c.name.toLowerCase(), c]));
  const verifiedCategory =
    byId.get(aiResult.data.categoryId) ||
    byName.get(aiResult.data.categoryName.toLowerCase());

  if (!verifiedCategory) {
    throw new AppError(
      'AI suggested an unrecognized category. Please choose a category manually.',
      502
    );
  }

  return {
    suggestion: {
      categoryId: verifiedCategory.id,
      categoryName: verifiedCategory.name,
      confidence: aiResult.data.confidence,
      reason: aiResult.data.reason,
      requiresUserConfirmation: true,
    },
    model: aiResult.model,
    usage: aiResult.usage,
  };
}

export async function generateMonthlySummaryInsight({
  userId,
  month,
  year,
  currency,
}: {
  userId: Types.ObjectId;
  month: number;
  year: number;
  currency: string;
}) {
  const context = await buildMonthlySummaryContext(userId, month, year, currency);
  const prompt = buildMonthlySummaryPrompts(context);

  const aiResult = await callStructuredAI({
    userId,
    feature: 'monthly_summary',
    promptVersion: prompt.promptVersion,
    systemPrompt: prompt.systemPrompt,
    userPrompt: prompt.userPrompt,
    outputSchema: monthlySummaryOutputSchema,
  });

  return {
    period: context.period,
    verifiedMetrics: context.monthlySummary,
    narrative: aiResult.data,
    disclaimer: AI_DISCLAIMER,
    model: aiResult.model,
    usage: aiResult.usage,
  };
}

export async function suggestBudgetsFromHistory({
  userId,
  month,
  year,
  currency,
  lookbackMonths = 3,
}: {
  userId: Types.ObjectId;
  month: number;
  year: number;
  currency: string;
  lookbackMonths?: number;
}) {
  const context = await buildHistoricalBudgetContext(
    userId,
    month,
    year,
    currency,
    lookbackMonths
  );
  const prompt = buildBudgetSuggestionPrompts(context);

  const aiResult = await callStructuredAI({
    userId,
    feature: 'budget_suggest',
    promptVersion: prompt.promptVersion,
    systemPrompt: prompt.systemPrompt,
    userPrompt: prompt.userPrompt,
    outputSchema: budgetSuggestionOutputSchema,
  });

  const allowedMap = new Map(
    context.availableExpenseCategories.map((c) => [c.id, c])
  );

  // Filter & normalize untrusted AI suggestions against user's real expense categories
  const verifiedSuggestions = aiResult.data.suggestions
    .filter((s) => allowedMap.has(s.categoryId))
    .map((s) => ({
      categoryId: s.categoryId,
      categoryName: allowedMap.get(s.categoryId)!.name,
      suggestedLimit: roundMoney(s.suggestedLimit),
      reason: s.reason,
    }));

  return {
    targetPeriod: context.targetPeriod,
    rationale: aiResult.data.rationale,
    suggestions: verifiedSuggestions,
    disclaimer: AI_DISCLAIMER,
    model: aiResult.model,
    usage: aiResult.usage,
  };
}

export async function detectAndExplainAnomalies({
  userId,
  month,
  year,
  currency,
}: {
  userId: Types.ObjectId;
  month: number;
  year: number;
  currency: string;
}) {
  const anomalyContext = await detectStatisticalAnomalies(
    userId,
    month,
    year,
    currency
  );

  if (
    anomalyContext.transactionOutliers.length === 0 &&
    anomalyContext.categorySpikes.length === 0
  ) {
    return {
      period: anomalyContext.period,
      detectedMetrics: anomalyContext,
      analysis: {
        summary:
          'No unusual spending spikes or outlier transactions were detected compared to your trailing 3-month baseline.',
        findings: [],
      },
      disclaimer: AI_DISCLAIMER,
      model: null,
      usage: null,
    };
  }

  const prompt = buildAnomalyDetectionPrompts(anomalyContext);
  const aiResult = await callStructuredAI({
    userId,
    feature: 'anomaly_detect',
    promptVersion: prompt.promptVersion,
    systemPrompt: prompt.systemPrompt,
    userPrompt: prompt.userPrompt,
    outputSchema: anomalyOutputSchema,
  });

  return {
    period: anomalyContext.period,
    detectedMetrics: anomalyContext,
    analysis: aiResult.data,
    disclaimer: AI_DISCLAIMER,
    model: aiResult.model,
    usage: aiResult.usage,
  };
}

export async function generateSpendingInsights({
  userId,
  month,
  year,
  currency,
}: {
  userId: Types.ObjectId;
  month: number;
  year: number;
  currency: string;
}) {
  const context = await buildMonthlySummaryContext(userId, month, year, currency);
  const prompt = buildSpendingInsightsPrompts(context);

  const aiResult = await callStructuredAI({
    userId,
    feature: 'spending_insights',
    promptVersion: prompt.promptVersion,
    systemPrompt: prompt.systemPrompt,
    userPrompt: prompt.userPrompt,
    outputSchema: spendingInsightsOutputSchema,
  });

  return {
    period: context.period,
    verifiedMetrics: context.monthlySummary,
    insights: aiResult.data,
    disclaimer: AI_DISCLAIMER,
    model: aiResult.model,
    usage: aiResult.usage,
  };
}

export async function chatWithFinanceAssistant({
  userId,
  currency,
  message,
  conversationId,
  streamToSocket = true,
}: {
  userId: Types.ObjectId;
  currency: string;
  message: string;
  conversationId?: string;
  streamToSocket?: boolean;
}) {
  let conversation;

  if (conversationId) {
    conversation = await AIConversation.findOne({ _id: conversationId, userId });
    if (!conversation) {
      throw new AppError('AI conversation not found', 404);
    }
  } else {
    conversation = await AIConversation.create({
      userId,
      title: message.slice(0, 60) || 'Finance Assistant Chat',
      messages: [],
      lastMessageAt: new Date(),
    });
  }

  const convIdStr = String(conversation._id);
  const recentHistory = conversation.messages.slice(-10).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const financialContext = await buildChatFinancialContext(userId, currency);
  const systemPrompt = buildChatSystemPrompt(financialContext);

  const promptMessages: Array<{
    role: 'system' | 'user' | 'assistant';
    content: string;
  }> = [
    { role: 'system', content: systemPrompt },
    ...recentHistory,
    { role: 'user', content: message },
  ];

  let streamResult;
  try {
    streamResult = await streamChatAI({
      userId,
      feature: 'chat_qa',
      promptVersion: AI_PROMPT_VERSION,
      messages: promptMessages,
      onChunk: streamToSocket
        ? (chunk) => {
            emitAIStreamChunk(String(userId), {
              conversationId: convIdStr,
              chunk,
            });
          }
        : undefined,
    });
  } catch (err) {
    if (streamToSocket) {
      emitAIStreamError(String(userId), {
        conversationId: convIdStr,
        message: err instanceof Error ? err.message : 'AI streaming failed',
      });
    }
    throw err;
  }

  const now = new Date();
  await AIConversation.findOneAndUpdate(
    { _id: conversation._id, userId },
    {
      $push: {
        messages: {
          $each: [
            { role: 'user', content: message, createdAt: now },
            {
              role: 'assistant',
              content: streamResult.content,
              promptVersion: AI_PROMPT_VERSION,
              createdAt: new Date(),
            },
          ],
          $slice: -AI_MAX_STORED_MESSAGES,
        },
      },
      $set: { lastMessageAt: new Date() },
    }
  );

  if (streamToSocket) {
    emitAIStreamDone(String(userId), {
      conversationId: convIdStr,
      message: streamResult.content,
    });
  }

  return {
    conversationId: convIdStr,
    reply: streamResult.content,
    disclaimer: AI_DISCLAIMER,
    model: streamResult.model,
    usage: streamResult.usage,
  };
}

export async function getUserUsageSummary(userId: Types.ObjectId) {
  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);

  const [todayStats] = await AIUsageLog.aggregate<{
    requests: number;
    totalTokens: number;
  }>([
    { $match: { userId, createdAt: { $gte: dayStart } } },
    {
      $group: {
        _id: null,
        requests: { $sum: 1 },
        totalTokens: { $sum: '$totalTokens' },
      },
    },
  ]);

  return {
    dailyRequestLimit: Number(process.env.AI_DAILY_REQUEST_LIMIT || 60),
    dailyTokenLimit: Number(process.env.AI_DAILY_TOKEN_LIMIT || 100_000),
    usedToday: {
      requests: todayStats?.requests ?? 0,
      totalTokens: todayStats?.totalTokens ?? 0,
    },
  };
}
