import { z } from 'zod';

export const updateProfileSchema = {
  body: z
    .object({
      name: z.string().trim().min(2).max(80).optional(),
      currency: z.string().trim().length(3).toUpperCase().optional(),
      phone: z.string().trim().max(25).optional(),
      notificationPrefs: z
        .object({
          emailBudgetAlerts: z.boolean().optional(),
          emailMonthlySummary: z.boolean().optional(),
          realtimeAlerts: z.boolean().optional(),
        })
        .optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one profile field must be provided',
    }),
};

export const changePasswordSchema = {
  body: z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(128)
      .regex(/[A-Za-z]/, 'New password must contain at least one letter')
      .regex(/\d/, 'New password must contain at least one number'),
  }),
};

export type UpdateProfileInput = z.infer<typeof updateProfileSchema.body>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema.body>;
