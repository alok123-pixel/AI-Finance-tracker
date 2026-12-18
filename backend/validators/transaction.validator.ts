import { z } from 'zod';
import {
  PAYMENT_METHODS,
  TRANSACTION_TYPES,
} from '../models/Transaction.model.js';
import { objectIdSchema } from './category.validator.js';

export const transactionIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

const amountSchema = z.coerce
  .number()
  .finite('Amount must be a valid number')
  .positive('Amount must be greater than 0')
  .max(1_000_000_000, 'Amount exceeds allowed limit');

export const createTransactionSchema = {
  body: z.object({
    type: z.enum(TRANSACTION_TYPES),
    amount: amountSchema,
    categoryId: objectIdSchema,
    description: z.string().trim().max(240).optional().default(''),
    date: z.coerce.date({ invalid_type_error: 'Valid transaction date is required' }),
    paymentMethod: z.enum(PAYMENT_METHODS).optional().default('other'),
    notes: z.string().trim().max(500).optional().default(''),
    aiSuggestedCategoryId: objectIdSchema.optional(),
  }),
};

export const updateTransactionSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      type: z.enum(TRANSACTION_TYPES).optional(),
      amount: amountSchema.optional(),
      categoryId: objectIdSchema.optional(),
      description: z.string().trim().max(240).optional(),
      date: z.coerce.date().optional(),
      paymentMethod: z.enum(PAYMENT_METHODS).optional(),
      notes: z.string().trim().max(500).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one transaction field must be provided',
    }),
};

export const listTransactionsSchema = {
  query: z
    .object({
      type: z.enum(TRANSACTION_TYPES).optional(),
      categoryId: objectIdSchema.optional(),
      paymentMethod: z.enum(PAYMENT_METHODS).optional(),
      startDate: z.string().trim().optional(),
      endDate: z.string().trim().optional(),
      minAmount: z.coerce.number().nonnegative().optional(),
      maxAmount: z.coerce.number().nonnegative().optional(),
      search: z.string().trim().max(100).optional(),
      sortBy: z.enum(['date', 'amount', 'createdAt']).optional().default('date'),
      sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
      page: z.coerce.number().int().min(1).optional().default(1),
      limit: z.coerce.number().int().min(1).max(100).optional().default(20),
    })
    .refine(
      (q) =>
        q.minAmount === undefined ||
        q.maxAmount === undefined ||
        q.minAmount <= q.maxAmount,
      { message: 'minAmount cannot exceed maxAmount', path: ['minAmount'] }
    )
    .refine(
      (q) => !q.startDate || !Number.isNaN(Date.parse(q.startDate)),
      { message: 'Invalid startDate format', path: ['startDate'] }
    )
    .refine(
      (q) => !q.endDate || !Number.isNaN(Date.parse(q.endDate)),
      { message: 'Invalid endDate format', path: ['endDate'] }
    ),
};

export type CreateTransactionInput = z.infer<typeof createTransactionSchema.body>;
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema.body>;
export type ListTransactionsQuery = z.infer<typeof listTransactionsSchema.query>;
