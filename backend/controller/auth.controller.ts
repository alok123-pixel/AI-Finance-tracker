import type { Request, Response } from 'express';
import type { Types } from 'mongoose';
import RefreshToken from '../models/RefreshToken.model.js';
import SystemConfig from '../models/SystemConfig.model.js';
import User, { type IUserDocument } from '../models/User.model.js';
import {
  MAINTENANCE_MESSAGE,
  isMaintenanceModeEnabled,
} from '../middleware/auth.middleware.js';
import {
  sendPasswordResetEmail,
  sendVerificationEmail,
} from '../services/mail/mail.service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { recordAuditLog } from '../utils/audit.js';
import {
  getRefreshExpiryDate,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  type RefreshTokenPayload,
} from '../utils/jwt.js';
import {
  comparePassword,
  generateOtp,
  generateRandomToken,
  hashPassword,
  hashToken,
} from '../utils/password.js';
import type {
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  VerifyEmailInput,
  VerifyEmailQueryInput,
} from '../validators/auth.validator.js';

const VERIFICATION_TTL_MS = 15 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000;

function formatUserResponse(user: IUserDocument) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    isEmailVerified: user.isEmailVerified,
    currency: user.currency,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    notificationPrefs: user.notificationPrefs,
    lastLoginAt: user.lastLoginAt,
  };
}

function buildVerifyUrl(rawToken: string): string {
  const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
  return `${clientUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;
}

function buildResetUrl(rawToken: string): string {
  const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
  return `${clientUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
}

async function createVerificationChallenge(user: IUserDocument) {
  const otp = generateOtp(6);
  const rawToken = generateRandomToken(32);

  user.emailVerificationOtpHash = hashToken(otp);
  user.emailVerificationTokenHash = hashToken(rawToken);
  user.emailVerificationExpiresAt = new Date(Date.now() + VERIFICATION_TTL_MS);
  await user.save();

  return { otp, rawToken };
}

async function issueSessionTokens(user: IUserDocument, req: Request) {
  const tokenId = generateRandomToken(16);
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user, tokenId);

  await RefreshToken.create({
    userId: user._id,
    tokenHash: hashToken(refreshToken),
    expiresAt: getRefreshExpiryDate(),
    userAgent: req.get('user-agent')?.slice(0, 300),
    ip: req.ip,
  });

  return { accessToken, refreshToken };
}

async function verifyUserEmailInternal(
  { email, otp, token }: VerifyEmailInput,
  ip?: string
): Promise<IUserDocument> {
  const now = new Date();
  let user: IUserDocument | null = null;

  if (token) {
    user = await User.findOne({
      emailVerificationTokenHash: hashToken(token),
      emailVerificationExpiresAt: { $gt: now },
    }).select('+emailVerificationTokenHash +emailVerificationOtpHash +emailVerificationExpiresAt');
  } else if (email && otp) {
    user = await User.findOne({
      email,
      emailVerificationOtpHash: hashToken(otp),
      emailVerificationExpiresAt: { $gt: now },
    }).select('+emailVerificationTokenHash +emailVerificationOtpHash +emailVerificationExpiresAt');
  }

  if (!user) {
    throw new AppError('Invalid or expired verification code/link', 400);
  }

  user.isEmailVerified = true;
  user.emailVerificationTokenHash = undefined;
  user.emailVerificationOtpHash = undefined;
  user.emailVerificationExpiresAt = undefined;
  await user.save();

  await recordAuditLog({
    actorId: user._id as Types.ObjectId,
    actorRole: user.role,
    action: 'EMAIL_VERIFIED',
    targetType: 'User',
    targetId: user._id as Types.ObjectId,
    ip,
  });

  return user;
}

export const register = asyncHandler(async (req: Request, res: Response) => {
  const sysConfig = await SystemConfig.findOne({ key: 'platform_settings' })
    .select('allowRegistrations maintenanceMode')
    .lean();
  if (sysConfig?.maintenanceMode) {
    throw new AppError(MAINTENANCE_MESSAGE, 503);
  }
  if (sysConfig && sysConfig.allowRegistrations === false) {
    throw new AppError(
      'New user registrations are currently disabled by platform administrators',
      403
    );
  }

  const { name, email, password, currency } = req.body as RegisterInput;

  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError('An account with this email already exists', 409);
  }

  const passwordHash = await hashPassword(password);
  const user = await User.create({
    name,
    email,
    passwordHash,
    currency: currency || 'USD',
  });

  const { otp, rawToken } = await createVerificationChallenge(user);
  const emailResult = await sendVerificationEmail({
    user,
    otp,
    verifyUrl: buildVerifyUrl(rawToken),
  });

  await recordAuditLog({
    actorId: user._id as Types.ObjectId,
    actorRole: user.role,
    action: 'USER_REGISTERED',
    targetType: 'User',
    targetId: user._id as Types.ObjectId,
    metadata: { emailSent: emailResult.sent },
    ip: req.ip,
  });

  res.status(201).json({
    success: true,
    message: emailResult.sent
      ? 'Registration successful. Please check your email to verify your account.'
      : 'Registration successful, but verification email could not be delivered right now. Please try resending verification.',
    data: {
      user: formatUserResponse(user),
    },
  });
});

export const verifyEmail = asyncHandler(async (req: Request, res: Response) => {
  const user = await verifyUserEmailInternal(req.body as VerifyEmailInput, req.ip);

  res.status(200).json({
    success: true,
    message: 'Email verified successfully. You can now log in.',
    data: { user: formatUserResponse(user) },
  });
});

export const verifyEmailByQuery = asyncHandler(async (req: Request, res: Response) => {
  const { token } = req.validated?.query as VerifyEmailQueryInput;
  const user = await verifyUserEmailInternal({ token }, req.ip);

  res.status(200).json({
    success: true,
    message: 'Email verified successfully. You can now log in.',
    data: { user: formatUserResponse(user) },
  });
});

export const resendVerification = asyncHandler(async (req: Request, res: Response) => {
  const { email } = req.body as { email: string };
  const user = await User.findOne({ email });

  if (user && !user.isEmailVerified && user.status === 'active') {
    const { otp, rawToken } = await createVerificationChallenge(user);
    await sendVerificationEmail({
      user,
      otp,
      verifyUrl: buildVerifyUrl(rawToken),
    });
  }

  res.status(200).json({
    success: true,
    message:
      'If an unverified account exists for that email, a new verification message has been sent.',
  });
});

async function authenticatePortalSession({
  email,
  password,
  portal,
  req,
}: {
  email: string;
  password: string;
  portal: 'user' | 'admin';
  req: Request;
}) {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await comparePassword(password, user.passwordHash))) {
    throw new AppError('Invalid email or password', 401);
  }

  if (user.status !== 'active') {
    throw new AppError(`Account is ${user.status}. Please contact support.`, 403);
  }

  if (!user.isEmailVerified) {
    throw new AppError('Please verify your email address before logging in', 403);
  }

  if (portal === 'admin' && user.role !== 'admin') {
    throw new AppError(
      'Access denied. Administrator credentials are required for this portal.',
      403
    );
  }

  if (portal === 'user' && user.role === 'admin') {
    throw new AppError(
      'Administrator accounts are separate from user accounts. Please sign in at /admin/login.',
      403
    );
  }

  if (user.role !== 'admin' && (await isMaintenanceModeEnabled())) {
    throw new AppError(MAINTENANCE_MESSAGE, 503);
  }

  user.lastLoginAt = new Date();
  await user.save();

  const tokens = await issueSessionTokens(user, req);

  await recordAuditLog({
    actorId: user._id as Types.ObjectId,
    actorRole: user.role,
    action: portal === 'admin' ? 'ADMIN_LOGIN' : 'USER_LOGIN',
    targetType: 'User',
    targetId: user._id as Types.ObjectId,
    ip: req.ip,
  });

  return { user: formatUserResponse(user), ...tokens };
}

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body as LoginInput;
  const session = await authenticatePortalSession({
    email,
    password,
    portal: 'user',
    req,
  });

  res.status(200).json({
    success: true,
    message: 'Login successful',
    data: session,
  });
});

export const adminLogin = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body as LoginInput;
  const session = await authenticatePortalSession({
    email,
    password,
    portal: 'admin',
    req,
  });

  res.status(200).json({
    success: true,
    message: 'Admin authentication successful',
    data: session,
  });
});

export const refreshSession = asyncHandler(async (req: Request, res: Response) => {
  const { refreshToken } = req.body as { refreshToken: string };

  let decoded: RefreshTokenPayload;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError('Invalid or expired refresh token', 401);
  }

  const incomingHash = hashToken(refreshToken);
  const storedToken = await RefreshToken.findOne({ tokenHash: incomingHash });

  if (!storedToken) {
    throw new AppError('Refresh token not recognized', 401);
  }

  // Reuse detection: revoke all sessions for this user if a rotated token is replayed
  if (storedToken.revokedAt) {
    await RefreshToken.updateMany(
      { userId: storedToken.userId, revokedAt: null },
      { revokedAt: new Date() }
    );
    throw new AppError('Refresh token has been revoked. Please log in again.', 401);
  }

  if (storedToken.expiresAt <= new Date()) {
    throw new AppError('Refresh token has expired', 401);
  }

  const user = await User.findById(decoded.sub);
  if (!user || user.status !== 'active') {
    throw new AppError('User account is unavailable', 403);
  }

  const newTokens = await issueSessionTokens(user, req);
  storedToken.revokedAt = new Date();
  storedToken.replacedByTokenHash = hashToken(newTokens.refreshToken);
  await storedToken.save();

  res.status(200).json({
    success: true,
    data: newTokens,
  });
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  const { refreshToken } = req.body as { refreshToken: string };

  await RefreshToken.findOneAndUpdate(
    { tokenHash: hashToken(refreshToken), revokedAt: null },
    { revokedAt: new Date() }
  );

  res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  const { email } = req.body as { email: string };
  const user = await User.findOne({ email });

  if (user && user.status === 'active') {
    const rawToken = generateRandomToken(32);
    user.passwordResetTokenHash = hashToken(rawToken);
    user.passwordResetExpiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);
    await user.save();

    await sendPasswordResetEmail({
      user,
      resetUrl: buildResetUrl(rawToken),
    });

    await recordAuditLog({
      actorId: user._id as Types.ObjectId,
      actorRole: user.role,
      action: 'PASSWORD_RESET_REQUESTED',
      targetType: 'User',
      targetId: user._id as Types.ObjectId,
      ip: req.ip,
    });
  }

  res.status(200).json({
    success: true,
    message: 'If an account with that email exists, a password reset link has been sent.',
  });
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  const { token, newPassword } = req.body as ResetPasswordInput;

  const user = await User.findOne({
    passwordResetTokenHash: hashToken(token),
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+passwordResetTokenHash +passwordResetExpiresAt');

  if (!user) {
    throw new AppError('Invalid or expired password reset token', 400);
  }

  user.passwordHash = await hashPassword(newPassword);
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  await user.save();

  // Revoke all active refresh tokens after a password reset
  await RefreshToken.updateMany(
    { userId: user._id, revokedAt: null },
    { revokedAt: new Date() }
  );

  await recordAuditLog({
    actorId: user._id as Types.ObjectId,
    actorRole: user.role,
    action: 'PASSWORD_RESET_COMPLETED',
    targetType: 'User',
    targetId: user._id as Types.ObjectId,
    ip: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Password reset successful. Please log in with your new password.',
  });
});
