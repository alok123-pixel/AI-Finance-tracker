import type { Types } from 'mongoose';
import { z, type ZodSchema } from 'zod';
import AIUsageLog from '../../models/AIUsageLog.model.js';
import SystemConfig from '../../models/SystemConfig.model.js';
import { AppError } from '../../utils/AppError.js';

export const AI_DISCLAIMER =
  'AI-generated insights are for informational purposes only and do not constitute guaranteed financial advice.';

const DEFAULT_DAILY_REQUEST_LIMIT = 60;
const DEFAULT_DAILY_TOKEN_LIMIT = 100_000;

export async function enforceUserAIQuota(userId: Types.ObjectId): Promise<void> {
  const sysConfig = await SystemConfig.findOne({ key: 'platform_settings' })
    .select('aiEnabled aiDailyRequestLimit aiDailyTokenLimit')
    .lean();

  if (sysConfig && sysConfig.aiEnabled === false) {
    throw new AppError(
      'AI Assistant features are temporarily disabled by platform administrators.',
      503
    );
  }

  const maxRequests =
    sysConfig?.aiDailyRequestLimit ??
    Number(process.env.AI_DAILY_REQUEST_LIMIT || DEFAULT_DAILY_REQUEST_LIMIT);
  const maxTokens =
    sysConfig?.aiDailyTokenLimit ??
    Number(process.env.AI_DAILY_TOKEN_LIMIT || DEFAULT_DAILY_TOKEN_LIMIT);

  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);

  const [usageSummary] = await AIUsageLog.aggregate<{
    requestCount: number;
    totalTokens: number;
  }>([
    {
      $match: {
        userId,
        createdAt: { $gte: dayStart },
      },
    },
    {
      $group: {
        _id: null,
        requestCount: { $sum: 1 },
        totalTokens: { $sum: '$totalTokens' },
      },
    },
  ]);

  if (usageSummary) {
    if (usageSummary.requestCount >= maxRequests) {
      throw new AppError(
        `Daily AI request limit (${maxRequests}) reached. Please try again tomorrow.`,
        429
      );
    }
    if (usageSummary.totalTokens >= maxTokens) {
      throw new AppError(
        `Daily AI token quota reached. Please try again tomorrow.`,
        429
      );
    }
  }
}

/**
 * Strips optional Markdown code fences and validates untrusted LLM JSON against Zod.
 */
export function parseAndValidateAIJson<T>(
  rawContent: string,
  schema: ZodSchema<T>
): T {
  const trimmed = rawContent.trim();
  const fenceMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  const jsonText = fenceMatch ? fenceMatch[1].trim() : trimmed;

  let parsedUnknown: unknown;
  try {
    parsedUnknown = JSON.parse(jsonText);
  } catch {
    throw new AppError('AI returned malformed JSON response', 502);
  }

  const result = schema.safeParse(parsedUnknown);
  if (!result.success) {
    throw new AppError(
      'AI response failed schema validation',
      502,
      result.error.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      }))
    );
  }

  return result.data;
}

export const categorySuggestionOutputSchema = z.object({
  categoryId: z.string().trim().min(1),
  categoryName: z.string().trim().min(1).max(80),
  confidence: z.number().min(0).max(1),
  reason: z.string().trim().min(1).max(300),
});

export const monthlySummaryOutputSchema = z.object({
  headline: z.string().trim().min(1).max(200),
  summary: z.string().trim().min(1).max(1500),
  highlights: z.array(z.string().trim().min(1).max(300)).min(1).max(6),
  watchouts: z.array(z.string().trim().min(1).max(300)).max(5),
});

export const budgetSuggestionOutputSchema = z.object({
  rationale: z.string().trim().min(1).max(600),
  suggestions: z
    .array(
      z.object({
        categoryId: z.string().trim().min(1),
        categoryName: z.string().trim().min(1).max(80),
        suggestedLimit: z.number().positive(),
        reason: z.string().trim().min(1).max(300),
      })
    )
    .max(15),
});

export const anomalyOutputSchema = z.object({
  summary: z.string().trim().min(1).max(800),
  findings: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(160),
        severity: z.enum(['low', 'medium', 'high']),
        explanation: z.string().trim().min(1).max(400),
      })
    )
    .max(10),
});

export const spendingInsightsOutputSchema = z.object({
  habitSummary: z.string().trim().min(1).max(1200),
  patterns: z.array(z.string().trim().min(1).max(300)).min(1).max(6),
  actionableTips: z.array(z.string().trim().min(1).max(300)).min(1).max(6),
});
