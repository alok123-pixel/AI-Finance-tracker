import type { Request, Response } from 'express';
import type { Types } from 'mongoose';
import RefreshToken from '../models/RefreshToken.model.js';
import User from '../models/User.model.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { recordAuditLog } from '../utils/audit.js';
import { comparePassword, hashPassword } from '../utils/password.js';
import type {
  ChangePasswordInput,
  UpdateProfileInput,
} from '../validators/user.validator.js';

export const getMyProfile = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.user,
    },
  });
});

export const updateMyProfile = asyncHandler(async (req: Request, res: Response) => {
  const currentUser = req.user!;
  const { name, currency, phone, notificationPrefs } = req.body as UpdateProfileInput;

  const updates: Record<string, unknown> = {};
  if (name !== undefined) updates.name = name;
  if (currency !== undefined) updates.currency = currency;
  if (phone !== undefined) updates.phone = phone;
  if (notificationPrefs !== undefined) {
    updates.notificationPrefs = {
      emailBudgetAlerts: currentUser.notificationPrefs?.emailBudgetAlerts ?? true,
      emailMonthlySummary: currentUser.notificationPrefs?.emailMonthlySummary ?? true,
      realtimeAlerts: currentUser.notificationPrefs?.realtimeAlerts ?? true,
      ...notificationPrefs,
    };
  }

  const updatedUser = await User.findByIdAndUpdate(
    currentUser._id,
    { $set: updates },
    { new: true, runValidators: true }
  ).select(
    '_id name email role status isEmailVerified currency phone notificationPrefs lastLoginAt'
  );

  await recordAuditLog({
    actorId: currentUser._id as Types.ObjectId,
    actorRole: currentUser.role,
    action: 'PROFILE_UPDATED',
    targetType: 'User',
    targetId: currentUser._id as Types.ObjectId,
    metadata: { updatedFields: Object.keys(updates) },
    ip: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    data: { user: updatedUser },
  });
});

export const changeMyPassword = asyncHandler(async (req: Request, res: Response) => {
  const currentUser = req.user!;
  const { currentPassword, newPassword } = req.body as ChangePasswordInput;

  const user = await User.findById(currentUser._id).select('+passwordHash');
  if (!user || !(await comparePassword(currentPassword, user.passwordHash))) {
    throw new AppError('Current password is incorrect', 400);
  }

  user.passwordHash = await hashPassword(newPassword);
  await user.save();

  await RefreshToken.updateMany(
    { userId: user._id, revokedAt: null },
    { revokedAt: new Date() }
  );

  await recordAuditLog({
    actorId: user._id as Types.ObjectId,
    actorRole: user.role,
    action: 'PASSWORD_CHANGED',
    targetType: 'User',
    targetId: user._id as Types.ObjectId,
    ip: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Password changed successfully. Please log in again.',
  });
});
