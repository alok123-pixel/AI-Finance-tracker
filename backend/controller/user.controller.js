import RefreshToken from '../models/RefreshToken.model.js';
import User from '../models/User.model.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { recordAuditLog } from '../utils/audit.js';
import { comparePassword, hashPassword } from '../utils/password.js';

export const getMyProfile = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.user,
    },
  });
});

export const updateMyProfile = asyncHandler(async (req, res) => {
  const { name, currency, phone, notificationPrefs } = req.body;

  const updates = {};
  if (name !== undefined) updates.name = name;
  if (currency !== undefined) updates.currency = currency;
  if (phone !== undefined) updates.phone = phone;
  if (notificationPrefs !== undefined) {
    updates.notificationPrefs = {
      ...(req.user.notificationPrefs?.toObject?.() || req.user.notificationPrefs || {}),
      ...notificationPrefs,
    };
  }

  const updatedUser = await User.findByIdAndUpdate(
    req.user._id,
    { $set: updates },
    { new: true, runValidators: true }
  ).select('_id name email role status isEmailVerified currency phone notificationPrefs lastLoginAt');

  await recordAuditLog({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'PROFILE_UPDATED',
    targetType: 'User',
    targetId: req.user._id,
    metadata: { updatedFields: Object.keys(updates) },
    ip: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    data: { user: updatedUser },
  });
});

export const changeMyPassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+passwordHash');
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
    actorId: user._id,
    actorRole: user.role,
    action: 'PASSWORD_CHANGED',
    targetType: 'User',
    targetId: user._id,
    ip: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Password changed successfully. Please log in again.',
  });
});
