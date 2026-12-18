import { z } from 'zod';
import { TRANSACTION_TYPES } from '../models/Transaction.model.js';

export const overviewQuerySchema = {
  query: z.object({
    month: z.coerce.number().int().min(1).max(12).optional(),
    year: z.coerce.number().int().min(2000).max(2100).optional(),
  }),
};

export const distributionQuerySchema = {
  query: z
    .object({
      type: z.enum(TRANSACTION_TYPES).optional().default('expense'),
      startDate: z.string().trim().optional(),
      endDate: z.string().trim().optional(),
      month: z.coerce.number().int().min(1).max(12).optional(),
      year: z.coerce.number().int().min(2000).max(2100).optional(),
    })
    .refine(
      (q) => !q.startDate || !Number.isNaN(Date.parse(q.startDate)),
      { message: 'Invalid startDate format', path: ['startDate'] }
    )
    .refine(
      (q) => !q.endDate || !Number.isNaN(Date.parse(q.endDate)),
      { message: 'Invalid endDate format', path: ['endDate'] }
    ),
};

export const trendsQuerySchema = {
  query: z.object({
    year: z.coerce.number().int().min(2000).max(2100).optional(),
    months: z.coerce.number().int().min(2).max(24).optional().default(6),
  }),
};

export const sendMonthlySummarySchema = {
  body: z
    .object({
      month: z.coerce.number().int().min(1).max(12).optional(),
      year: z.coerce.number().int().min(2000).max(2100).optional(),
    })
    .optional()
    .default({}),
};

export type OverviewQuery = z.infer<typeof overviewQuerySchema.query>;
export type DistributionQuery = z.infer<typeof distributionQuerySchema.query>;
export type TrendsQuery = z.infer<typeof trendsQuerySchema.query>;
export type SendMonthlySummaryInput = z.infer<typeof sendMonthlySummarySchema.body>;
