import jwt from 'jsonwebtoken';
import { AppError } from './AppError.js';

function getRequiredSecret(envKey) {
  const value = process.env[envKey];
  if (!value || value.length < 16) {
    throw new AppError(
      `${envKey} is missing or too short in environment configuration`,
      500
    );
  }
  return value;
}

export function signAccessToken(user) {
  const secret = getRequiredSecret('JWT_ACCESS_SECRET');
  const expiresIn = process.env.JWT_ACCESS_EXPIRES_IN || '15m';

  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
    },
    secret,
    { expiresIn }
  );
}

export function signRefreshToken(user, tokenId) {
  const secret = getRequiredSecret('JWT_REFRESH_SECRET');
  const expiresIn = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

  return jwt.sign(
    {
      sub: String(user._id),
      jti: tokenId,
    },
    secret,
    { expiresIn }
  );
}

export function verifyAccessToken(token) {
  const secret = getRequiredSecret('JWT_ACCESS_SECRET');
  return jwt.verify(token, secret);
}

export function verifyRefreshToken(token) {
  const secret = getRequiredSecret('JWT_REFRESH_SECRET');
  return jwt.verify(token, secret);
}

/**
 * Converts a duration string like "7d", "12h", "30m" into a future Date.
 */
export function getRefreshExpiryDate() {
  const raw = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
  const match = /^(\d+)([smhd])$/.exec(raw.trim());
  const multipliers = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };

  if (!match) {
    return new Date(Date.now() + 7 * 86_400_000);
  }
  const amount = Number(match[1]);
  const unit = match[2];
  return new Date(Date.now() + amount * multipliers[unit]);
}
