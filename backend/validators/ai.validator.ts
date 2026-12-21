import { z } from 'zod';
import { objectIdSchema } from './category.validator.js';

export const suggestCategorySchema = {
  body: z.object({
    description: z
      .string()
      .trim()
      .min(2, 'Description must be at least 2 characters')
      .max(240),
    amount: z.coerce.number().positive().max(1_000_000_000).optional(),
  }),
};

export const periodInputSchema = {
  body: z
    .object({
      month: z.coerce.number().int().min(1).max(12).optional(),
      year: z.coerce.number().int().min(2000).max(2100).optional(),
    })
    .optional()
    .default({}),
};

export const budgetSuggestionsSchema = {
  body: z
    .object({
      month: z.coerce.number().int().min(1).max(12).optional(),
      year: z.coerce.number().int().min(2000).max(2100).optional(),
      lookbackMonths: z.coerce.number().int().min(1).max(12).optional().default(3),
    })
    .optional()
    .default({ lookbackMonths: 3 }),
};

export const aiChatSchema = {
  body: z.object({
    message: z
      .string()
      .trim()
      .min(1, 'Message is required')
      .max(1000, 'Message cannot exceed 1000 characters'),
    conversationId: objectIdSchema.optional(),
    streamToSocket: z.boolean().optional().default(true),
  }),
};

export const conversationIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export type SuggestCategoryInput = z.infer<typeof suggestCategorySchema.body>;
export type PeriodInput = z.infer<typeof periodInputSchema.body>;
export type BudgetSuggestionsInput = z.infer<typeof budgetSuggestionsSchema.body>;
export type AIChatInput = z.infer<typeof aiChatSchema.body>;
