import { z } from 'zod';
import { CATEGORY_TYPES } from '../models/Category.model.js';
import { EMAIL_STATUSES } from '../models/EmailLog.model.js';
import { USER_ROLES, USER_STATUSES } from '../models/User.model.js';
import { objectIdSchema } from './category.validator.js';

export const adminIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const listAdminUsersSchema = {
  query: z.object({
    role: z.enum(USER_ROLES).optional(),
    status: z.enum(USER_STATUSES).optional(),
    isEmailVerified: z.enum(['true', 'false']).optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  }),
};

export const updateUserStatusSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    status: z.enum(USER_STATUSES),
    reason: z.string().trim().max(240).optional(),
  }),
};

export const createSystemCategorySchema = {
  body: z.object({
    name: z.string().trim().min(2).max(50),
    type: z.enum(CATEGORY_TYPES),
    icon: z.string().trim().min(1).max(40).optional(),
    color: z
      .string()
      .trim()
      .regex(/^#[0-9a-fA-F]{3,8}$/, 'Color must be a valid hex code')
      .optional(),
  }),
};

export const updateSystemCategorySchema = {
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

export const listAuditLogsSchema = {
  query: z.object({
    action: z.string().trim().max(80).optional(),
    actorRole: z.enum(['user', 'admin', 'system']).optional(),
    actorId: objectIdSchema.optional(),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(25),
  }),
};

export const listEmailLogsSchema = {
  query: z.object({
    status: z.enum(EMAIL_STATUSES).optional(),
    templateName: z.string().trim().max(80).optional(),
    to: z.string().trim().max(120).optional(),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(25),
  }),
};

export const updateSystemConfigSchema = {
  body: z
    .object({
      allowRegistrations: z.boolean().optional(),
      maintenanceMode: z.boolean().optional(),
      aiEnabled: z.boolean().optional(),
      defaultBudgetThresholds: z
        .array(z.coerce.number().int().min(1).max(200))
        .min(1)
        .max(5)
        .optional(),
      aiDailyRequestLimit: z.coerce.number().int().min(1).max(10_000).optional(),
      aiDailyTokenLimit: z.coerce.number().int().min(1_000).max(10_000_000).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one configuration field must be provided',
    }),
};

export const sendAnnouncementSchema = {
  body: z
    .object({
      title: z.string().trim().min(3).max(140),
      message: z.string().trim().min(5).max(2000),
      sendEmail: z.boolean().optional().default(true),
      sendRealtime: z.boolean().optional().default(true),
      targetRole: z.enum(['all', 'user', 'admin']).optional().default('all'),
    })
    .refine((data) => data.sendEmail || data.sendRealtime, {
      message: 'At least one delivery channel (sendEmail or sendRealtime) must be true',
    }),
};

export type ListAdminUsersQuery = z.infer<typeof listAdminUsersSchema.query>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema.body>;
export type CreateSystemCategoryInput = z.infer<typeof createSystemCategorySchema.body>;
export type UpdateSystemCategoryInput = z.infer<typeof updateSystemCategorySchema.body>;
export type ListAuditLogsQuery = z.infer<typeof listAuditLogsSchema.query>;
export type ListEmailLogsQuery = z.infer<typeof listEmailLogsSchema.query>;
export type UpdateSystemConfigInput = z.infer<typeof updateSystemConfigSchema.body>;
export type SendAnnouncementInput = z.infer<typeof sendAnnouncementSchema.body>;
