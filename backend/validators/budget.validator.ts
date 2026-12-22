import { z } from 'zod';
import { objectIdSchema } from './category.validator.js';

export const budgetIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

const thresholdArraySchema = z
  .array(z.coerce.number().int().min(1).max(200))
  .min(1, 'Provide at least one alert threshold')
  .max(5, 'Maximum 5 thresholds allowed');

export const listBudgetsSchema = {
  query: z.object({
    month: z.coerce.number().int().min(1).max(12).optional(),
    year: z.coerce.number().int().min(2000).max(2100).optional(),
    isActive: z.enum(['true', 'false']).optional(),
  }),
};

export const listBudgetAlertsSchema = {
  query: z.object({
    month: z.coerce.number().int().min(1).max(12).optional(),
    year: z.coerce.number().int().min(2000).max(2100).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  }),
};

export const createBudgetSchema = {
  body: z.object({
    categoryId: objectIdSchema.nullable().optional().default(null),
    month: z.coerce.number().int().min(1).max(12),
    year: z.coerce.number().int().min(2000).max(2100),
    limitAmount: z.coerce
      .number()
      .finite()
      .positive('Budget limit must be greater than 0')
      .max(1_000_000_000),
    alertThresholds: thresholdArraySchema.optional(),
    isActive: z.boolean().optional().default(true),
  }),
};

export const updateBudgetSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      limitAmount: z.coerce.number().finite().positive().max(1_000_000_000).optional(),
      alertThresholds: thresholdArraySchema.optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one budget field must be provided',
    }),
};

export type ListBudgetsQuery = z.infer<typeof listBudgetsSchema.query>;
export type ListBudgetAlertsQuery = z.infer<typeof listBudgetAlertsSchema.query>;
export type CreateBudgetInput = z.infer<typeof createBudgetSchema.body>;
export type UpdateBudgetInput = z.infer<typeof updateBudgetSchema.body>;
