import type { Types } from 'mongoose';
import OpenAI from 'openai';
import type { ZodSchema } from 'zod';
import AIUsageLog, { type AIFeature } from '../../models/AIUsageLog.model.js';
import { AppError } from '../../utils/AppError.js';
import { enforceUserAIQuota, parseAndValidateAIJson } from './ai.guardrails.js';

let cachedClient: OpenAI | null = null;
let cachedConfigSignature = '';

function getAIConfig() {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const baseURL = process.env.OPENAI_BASE_URL?.trim() || undefined;
  const model = process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini';

  return { apiKey, baseURL, model };
}

function getOpenAIClient(): { client: OpenAI; model: string } {
  const { apiKey, baseURL, model } = getAIConfig();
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
      timeout: 30_000,
      maxRetries: 1,
    });
    cachedConfigSignature = signature;
  }

  return { client: cachedClient, model };
}

function sanitizeAIError(err: unknown): string {
  const raw = err instanceof Error ? err.message : 'AI provider error';
  const { apiKey } = getAIConfig();
  let safe = raw;
  if (apiKey) safe = safe.replaceAll(apiKey, '[REDACTED]');
  return safe.slice(0, 480);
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
  const { client, model } = getOpenAIClient();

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
    throw new AppError(`AI provider request failed: ${safeMsg}`, 502);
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
  const { client, model } = getOpenAIClient();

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
    if (err instanceof AppError) throw err;
    throw new AppError(`AI streaming failed: ${safeMsg}`, 502);
  }
}
