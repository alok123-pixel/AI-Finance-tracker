import { z } from 'zod';
import { RECURRING_FREQUENCIES } from '../models/RecurringRule.model.js';
import {
  PAYMENT_METHODS,
  TRANSACTION_TYPES,
} from '../models/Transaction.model.js';
import { objectIdSchema } from './category.validator.js';

export const recurringIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

const amountSchema = z.coerce
  .number()
  .finite('Amount must be a valid number')
  .positive('Amount must be greater than 0')
  .max(1_000_000_000, 'Amount exceeds allowed limit');

export const listRecurringSchema = {
  query: z.object({
    isActive: z.enum(['true', 'false']).optional(),
    frequency: z.enum(RECURRING_FREQUENCIES).optional(),
    type: z.enum(TRANSACTION_TYPES).optional(),
  }),
};

export const createRecurringSchema = {
  body: z
    .object({
      type: z.enum(TRANSACTION_TYPES),
      amount: amountSchema,
      categoryId: objectIdSchema,
      description: z.string().trim().max(240).optional().default(''),
      paymentMethod: z.enum(PAYMENT_METHODS).optional().default('other'),
      notes: z.string().trim().max(500).optional().default(''),
      frequency: z.enum(RECURRING_FREQUENCIES),
      startDate: z.coerce.date({ invalid_type_error: 'Valid startDate is required' }),
      endDate: z.coerce.date().nullable().optional(),
      isActive: z.boolean().optional().default(true),
    })
    .refine((data) => !data.endDate || data.endDate >= data.startDate, {
      message: 'endDate cannot be before startDate',
      path: ['endDate'],
    }),
};

export const updateRecurringSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      type: z.enum(TRANSACTION_TYPES).optional(),
      amount: amountSchema.optional(),
      categoryId: objectIdSchema.optional(),
      description: z.string().trim().max(240).optional(),
      paymentMethod: z.enum(PAYMENT_METHODS).optional(),
      notes: z.string().trim().max(500).optional(),
      frequency: z.enum(RECURRING_FREQUENCIES).optional(),
      nextRunDate: z.coerce.date().optional(),
      endDate: z.coerce.date().nullable().optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one recurring rule field must be provided',
    }),
};

export type ListRecurringQuery = z.infer<typeof listRecurringSchema.query>;
export type CreateRecurringInput = z.infer<typeof createRecurringSchema.body>;
export type UpdateRecurringInput = z.infer<typeof updateRecurringSchema.body>;
