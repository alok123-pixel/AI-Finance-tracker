import type { NextFunction, Request, Response } from 'express';
import SystemConfig from '../models/SystemConfig.model.js';
import User, { type UserRole } from '../models/User.model.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyAccessToken, type AccessTokenPayload } from '../utils/jwt.js';

export const MAINTENANCE_MESSAGE =
  'Platform is currently undergoing scheduled maintenance. Please try again shortly.';

export async function isMaintenanceModeEnabled(): Promise<boolean> {
  const sysConfig = await SystemConfig.findOne({ key: 'platform_settings' })
    .select('maintenanceMode')
    .lean();
  return Boolean(sysConfig?.maintenanceMode);
}

/**
 * Verifies the Bearer JWT access token and attaches the active user to req.user.
 */
export const authenticate = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required', 401);
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Authentication token missing', 401);
    }

    let decoded: AccessTokenPayload;
    try {
      decoded = verifyAccessToken(token);
    } catch {
      throw new AppError('Invalid or expired access token', 401);
    }

    const user = await User.findById(decoded.sub).select(
      '_id name email role status isEmailVerified currency phone avatarUrl notificationPrefs lastLoginAt'
    );

    if (!user) {
      throw new AppError('User account not found', 401);
    }

    if (user.status !== 'active') {
      throw new AppError(`Account is ${user.status}. Please contact support.`, 403);
    }

    if (user.role !== 'admin' && (await isMaintenanceModeEnabled())) {
      throw new AppError(MAINTENANCE_MESSAGE, 503);
    }

    req.user = user;
    next();
  }
);

export const requireVerifiedEmail = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  if (!req.user?.isEmailVerified) {
    return next(new AppError('Please verify your email address first', 403));
  }
  next();
};

export const requireRole =
  (...allowedRoles: UserRole[]) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(new AppError('Insufficient permissions', 403));
    }
    next();
  };
