import User from '../models/User.model.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyAccessToken } from '../utils/jwt.js';

/**
 * Verifies the Bearer JWT access token and attaches the active user to req.user.
 */
export const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication required', 401);
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError('Authentication token missing', 401);
  }

  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch {
    throw new AppError('Invalid or expired access token', 401);
  }

  const user = await User.findById(decoded.sub).select(
    '_id name email role status isEmailVerified currency phone notificationPrefs lastLoginAt'
  );

  if (!user) {
    throw new AppError('User account not found', 401);
  }

  if (user.status !== 'active') {
    throw new AppError(`Account is ${user.status}. Please contact support.`, 403);
  }

  req.user = user;
  next();
});

export const requireVerifiedEmail = (req, _res, next) => {
  if (!req.user?.isEmailVerified) {
    return next(new AppError('Please verify your email address first', 403));
  }
  next();
};

export const requireRole = (...allowedRoles) => (req, _res, next) => {
  if (!req.user || !allowedRoles.includes(req.user.role)) {
    return next(new AppError('Insufficient permissions', 403));
  }
  next();
};
