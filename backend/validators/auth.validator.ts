import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password cannot exceed 128 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/\d/, 'Password must contain at least one number');

export const registerSchema = {
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
    email: z.string().trim().email('Valid email is required').toLowerCase(),
    password: passwordSchema,
    currency: z
      .string()
      .trim()
      .length(3, 'Currency must be a 3-letter ISO code')
      .toUpperCase()
      .optional(),
  }),
};

export const verifyEmailSchema = {
  body: z
    .object({
      email: z.string().trim().email().toLowerCase().optional(),
      otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits').optional(),
      token: z.string().trim().min(16, 'Invalid verification token').optional(),
    })
    .refine((data) => Boolean(data.token || (data.email && data.otp)), {
      message: 'Provide either a verification token or both email and 6-digit OTP',
    }),
};

export const verifyEmailQuerySchema = {
  query: z.object({
    token: z.string().trim().min(16, 'Invalid verification token'),
  }),
};

export const resendVerificationSchema = {
  body: z.object({
    email: z.string().trim().email('Valid email is required').toLowerCase(),
  }),
};

export const loginSchema = {
  body: z.object({
    email: z.string().trim().email('Valid email is required').toLowerCase(),
    password: z.string().min(1, 'Password is required'),
  }),
};

export const refreshTokenSchema = {
  body: z.object({
    refreshToken: z.string().min(1, 'Refresh token is required'),
  }),
};

export const forgotPasswordSchema = {
  body: z.object({
    email: z.string().trim().email('Valid email is required').toLowerCase(),
  }),
};

export const resetPasswordSchema = {
  body: z.object({
    token: z.string().trim().min(16, 'Invalid reset token'),
    newPassword: passwordSchema,
  }),
};

export type RegisterInput = z.infer<typeof registerSchema.body>;
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema.body>;
export type VerifyEmailQueryInput = z.infer<typeof verifyEmailQuerySchema.query>;
export type LoginInput = z.infer<typeof loginSchema.body>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema.body>;
