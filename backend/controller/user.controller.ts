import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { Request, Response } from 'express';
import type { Types } from 'mongoose';
import Announcement from '../models/Announcement.model.js';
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
    '_id name email role status isEmailVerified currency phone avatarUrl notificationPrefs lastLoginAt'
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

export const getAnnouncements = asyncHandler(async (req: Request, res: Response) => {
  const role = req.user?.role || 'user';
  const announcements = await Announcement.find({
    targetRole: { $in: ['all', role] },
  })
    .select('_id title message targetRole createdAt')
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();

  res.status(200).json({
    success: true,
    data: { announcements },
  });
});

const AVATAR_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'avatars');
const IMAGE_EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

async function removeLocalAvatarIfOwned(avatarUrl?: string): Promise<void> {
  if (!avatarUrl || !avatarUrl.startsWith('/uploads/avatars/')) return;
  const filename = path.basename(avatarUrl);
  if (!filename) return;
  const filePath = path.join(AVATAR_UPLOAD_DIR, filename);
  try {
    await fs.unlink(filePath);
  } catch {
    // Ignore missing file on disk
  }
}

export const uploadMyAvatar = asyncHandler(async (req: Request, res: Response) => {
  const currentUser = req.user!;
  const file = req.file;
  if (!file) {
    throw new AppError('Please choose an image file to upload', 400);
  }

  const ext = IMAGE_EXT_BY_MIME[file.mimetype];
  if (!ext) {
    throw new AppError('Unsupported image format. Use JPG, PNG, or WebP.', 400);
  }

  await fs.mkdir(AVATAR_UPLOAD_DIR, { recursive: true });
  const filename = `${String(currentUser._id)}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
  const targetPath = path.join(AVATAR_UPLOAD_DIR, filename);
  await fs.writeFile(targetPath, file.buffer);

  const previousAvatar = currentUser.avatarUrl;
  const nextAvatarUrl = `/uploads/avatars/${filename}`;

  const updatedUser = await User.findByIdAndUpdate(
    currentUser._id,
    { $set: { avatarUrl: nextAvatarUrl } },
    { new: true, runValidators: true }
  ).select(
    '_id name email role status isEmailVerified currency phone avatarUrl notificationPrefs lastLoginAt'
  );

  await removeLocalAvatarIfOwned(previousAvatar);

  await recordAuditLog({
    actorId: currentUser._id as Types.ObjectId,
    actorRole: currentUser.role,
    action: 'AVATAR_UPDATED',
    targetType: 'User',
    targetId: currentUser._id as Types.ObjectId,
    ip: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Profile image updated successfully',
    data: { user: updatedUser },
  });
});

export const removeMyAvatar = asyncHandler(async (req: Request, res: Response) => {
  const currentUser = req.user!;
  const previousAvatar = currentUser.avatarUrl;

  const updatedUser = await User.findByIdAndUpdate(
    currentUser._id,
    { $unset: { avatarUrl: 1 } },
    { new: true }
  ).select(
    '_id name email role status isEmailVerified currency phone avatarUrl notificationPrefs lastLoginAt'
  );

  await removeLocalAvatarIfOwned(previousAvatar);

  await recordAuditLog({
    actorId: currentUser._id as Types.ObjectId,
    actorRole: currentUser.role,
    action: 'AVATAR_REMOVED',
    targetType: 'User',
    targetId: currentUser._id as Types.ObjectId,
    ip: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Profile image removed successfully',
    data: { user: updatedUser },
  });
});
