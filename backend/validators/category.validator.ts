import { z } from 'zod';
import { CATEGORY_TYPES } from '../models/Category.model.js';

export const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

export const categoryIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const listCategoriesSchema = {
  query: z.object({
    type: z.enum(CATEGORY_TYPES).optional(),
    includeInactive: z.enum(['true', 'false']).optional(),
  }),
};

export const createCategorySchema = {
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, 'Category name must be at least 2 characters')
      .max(50, 'Category name cannot exceed 50 characters'),
    type: z.enum(CATEGORY_TYPES),
    icon: z.string().trim().min(1).max(40).optional(),
    color: z
      .string()
      .trim()
      .regex(/^#[0-9a-fA-F]{3,8}$/, 'Color must be a valid hex code (e.g. #10b981)')
      .optional(),
  }),
};

export const updateCategorySchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(50).optional(),
      icon: z.string().trim().min(1).max(40).optional(),
      color: z
        .string()
        .trim()
        .regex(/^#[0-9a-fA-F]{3,8}$/, 'Color must be a valid hex code')
        .optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one category field must be provided',
    }),
};

export type ListCategoriesQuery = z.infer<typeof listCategoriesSchema.query>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema.body>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema.body>;
