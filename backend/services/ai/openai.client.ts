import type { Types } from 'mongoose';
import OpenAI from 'openai';
import type { ZodSchema } from 'zod';
import AIUsageLog, { type AIFeature } from '../../models/AIUsageLog.model.js';
import { AppError } from '../../utils/AppError.js';
import { enforceUserAIQuota, parseAndValidateAIJson } from './ai.guardrails.js';

let cachedClient: OpenAI | null = null;
let cachedConfigSignature = '';

function splitModels(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
}

/**
 * Returns ordered, deduplicated AI model candidates from env configuration.
 */
export function getAIModels(primaryEnvVar = 'OPENAI_MODEL'): string[] {
  const candidates = [
    ...splitModels(process.env[primaryEnvVar]),
    ...splitModels(process.env.OPENAI_FALLBACK_MODEL),
    ...splitModels(process.env.OPENAI_FALLBACK_MODELS),
    ...splitModels(process.env.OPENAI_MODEL),
  ];

  const unique = [...new Set(candidates)];
  return unique.length > 0 ? unique : ['gpt-4o-mini'];
}

function getAIConfig() {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const baseURL =
    process.env.OPENAI_BASE_URL?.trim() ||
    process.env.OPENAI_API_BASE_URL?.trim() ||
    undefined;
  const models = getAIModels();

  return { apiKey, baseURL, models, primaryModel: models[0] };
}

function getOpenAIClient(): { client: OpenAI; models: string[]; primaryModel: string } {
  const { apiKey, baseURL, models, primaryModel } = getAIConfig();
  if (!apiKey) {
    throw new AppError(
      'AI service is not configured. Please set OPENAI_API_KEY on the server.',
      503
    );
  }

  const signature = `${apiKey.slice(-6)}|${baseURL || 'default'}`;
  if (!cachedClient || cachedConfigSignature !== signature) {
    cachedClient = new OpenAI({
      apiKey,
      ...(baseURL ? { baseURL } : {}),
      timeout: 15_000,
      // Fail over directly to fallback models instead of stalling on the same overloaded model.
      maxRetries: 0,
    });
    cachedConfigSignature = signature;
  }

  return { client: cachedClient, models, primaryModel };
}

function sanitizeAIError(err: unknown): string {
  const raw = err instanceof Error ? err.message : 'AI provider error';
  const { apiKey } = getAIConfig();
  let safe = raw;
  if (apiKey) safe = safe.replaceAll(apiKey, '[REDACTED]');
  return safe.slice(0, 480);
}

function getProviderStatusCode(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const record = err as { status?: unknown; statusCode?: unknown };
  if (typeof record.status === 'number') return record.status;
  if (typeof record.statusCode === 'number') return record.statusCode;
  return undefined;
}

function isNonRetryableError(err: unknown): boolean {
  if (err && typeof err === 'object' && 'nonRetryable' in err && (err as { nonRetryable?: unknown }).nonRetryable === true) {
    return true;
  }
  const status = getProviderStatusCode(err);
  return status === 401 || status === 403;
}

function wrapProviderError(prefix: string, err: unknown): AppError {
  const safeMsg = sanitizeAIError(err);
  const status = getProviderStatusCode(err);
  const appErr =
    err instanceof AppError ? err : new AppError(`${prefix}: ${safeMsg}`, 502);
  if (status === 401 || status === 403) {
    return Object.assign(appErr, { nonRetryable: true });
  }
  return appErr;
}

async function runWithModelFallback<T>({
  models,
  runAttempt,
  canFallback,
}: {
  models: string[];
  runAttempt: (model: string) => Promise<T>;
  canFallback?: (err: unknown) => boolean;
}): Promise<T> {
  let lastError: unknown;

  for (let i = 0; i < models.length; i += 1) {
    const model = models[i]!;
    try {
      return await runAttempt(model);
    } catch (err) {
      lastError = err;
      const hasNext = i < models.length - 1;
      const allowFallback =
        hasNext && !isNonRetryableError(err) && (canFallback ? canFallback(err) : true);

      if (!allowFallback) {
        throw err;
      }

      console.warn(
        `[AI fallback] model "${model}" failed (${getProviderStatusCode(err) ?? 'error'}): ${sanitizeAIError(err)}. Trying "${models[i + 1]}"...`
      );
    }
  }

  throw lastError;
}

export async function callStructuredAI<T>({
  userId,
  feature,
  promptVersion,
  systemPrompt,
  userPrompt,
  outputSchema,
  temperature = 0.2,
}: {
  userId: Types.ObjectId;
  feature: AIFeature;
  promptVersion: string;
  systemPrompt: string;
  userPrompt: string;
  outputSchema: ZodSchema<T>;
  temperature?: number;
}): Promise<{
  data: T;
  model: string;
  usage: { promptTokens: number; completionTokens: number; totalTokens: number };
}> {
  await enforceUserAIQuota(userId);
  const { client, models } = getOpenAIClient();

  return runWithModelFallback({
    models,
    runAttempt: async (model) => {
      let rawContent = '';
      let promptTokens = 0;
      let completionTokens = 0;
      let totalTokens = 0;

      try {
        const completion = await client.chat.completions.create({
          model,
          temperature,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        });

        rawContent = completion.choices[0]?.message?.content || '';
        promptTokens = completion.usage?.prompt_tokens ?? 0;
        completionTokens = completion.usage?.completion_tokens ?? 0;
        totalTokens = completion.usage?.total_tokens ?? promptTokens + completionTokens;
      } catch (err) {
        const safeMsg = sanitizeAIError(err);
        await AIUsageLog.create({
          userId,
          feature,
          promptVersion,
          model,
          status: 'failed',
          errorMessage: safeMsg,
        });
        throw wrapProviderError('AI provider request failed', err);
      }

      try {
        const validated = parseAndValidateAIJson(rawContent, outputSchema);

        await AIUsageLog.create({
          userId,
          feature,
          promptVersion,
          model,
          promptTokens,
          completionTokens,
          totalTokens,
          status: 'success',
        });

        return {
          data: validated,
          model,
          usage: { promptTokens, completionTokens, totalTokens },
        };
      } catch (err) {
        const safeMsg = sanitizeAIError(err);
        await AIUsageLog.create({
          userId,
          feature,
          promptVersion,
          model,
          promptTokens,
          completionTokens,
          totalTokens,
          status: 'invalid_output',
          errorMessage: safeMsg,
        });
        throw err;
      }
    },
  });
}

export async function streamChatAI({
  userId,
  feature,
  promptVersion,
  messages,
  onChunk,
}: {
  userId: Types.ObjectId;
  feature: AIFeature;
  promptVersion: string;
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  onChunk?: (chunk: string) => void;
}): Promise<{
  content: string;
  model: string;
  usage: { promptTokens: number; completionTokens: number; totalTokens: number };
}> {
  await enforceUserAIQuota(userId);
  const { client, models } = getOpenAIClient();

  let emittedAnyChunk = false;

  return runWithModelFallback({
    models,
    // Do not retry with another model once partial text has already been streamed to the client.
    canFallback: () => !emittedAnyChunk,
    runAttempt: async (model) => {
      let fullContent = '';
      let promptTokens = 0;
      let completionTokens = 0;
      let totalTokens = 0;

      try {
        const stream = await client.chat.completions.create({
          model,
          temperature: 0.3,
          stream: true,
          stream_options: { include_usage: true },
          messages,
        });

        for await (const chunk of stream) {
          const delta = chunk.choices[0]?.delta?.content;
          if (delta) {
            emittedAnyChunk = true;
            fullContent += delta;
            onChunk?.(delta);
          }
          if (chunk.usage) {
            promptTokens = chunk.usage.prompt_tokens ?? promptTokens;
            completionTokens = chunk.usage.completion_tokens ?? completionTokens;
            totalTokens = chunk.usage.total_tokens ?? promptTokens + completionTokens;
          }
        }

        const trimmed = fullContent.trim();
        if (!trimmed) {
          throw new AppError('AI returned an empty response', 502);
        }

        await AIUsageLog.create({
          userId,
          feature,
          promptVersion,
          model,
          promptTokens,
          completionTokens,
          totalTokens,
          status: 'success',
        });

        return {
          content: trimmed,
          model,
          usage: { promptTokens, completionTokens, totalTokens },
        };
      } catch (err) {
        const safeMsg = sanitizeAIError(err);
        await AIUsageLog.create({
          userId,
          feature,
          promptVersion,
          model,
          promptTokens,
          completionTokens,
          totalTokens,
          status: 'failed',
          errorMessage: safeMsg,
        });
        throw wrapProviderError('AI streaming failed', err);
      }
    },
  });
}
