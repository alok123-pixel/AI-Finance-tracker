import type { Socket } from 'socket.io';
import User, { type UserRole } from '../models/User.model.js';
import { verifyAccessToken, type AccessTokenPayload } from '../utils/jwt.js';

export interface SocketUserContext {
  userId: string;
  role: UserRole;
  name: string;
}

function extractSocketToken(socket: Socket): string | null {
  const authToken = socket.handshake.auth?.token;
  if (typeof authToken === 'string' && authToken.trim()) {
    return authToken.replace(/^Bearer\s+/i, '').trim();
  }

  const headerAuth = socket.handshake.headers?.authorization;
  if (typeof headerAuth === 'string' && headerAuth.startsWith('Bearer ')) {
    return headerAuth.slice(7).trim();
  }

  return null;
}

/**
 * Authenticates Socket.IO handshakes via JWT access token and enforces active account status.
 */
export async function authenticateSocket(
  socket: Socket,
  next: (err?: Error) => void
): Promise<void> {
  try {
    const token = extractSocketToken(socket);
    if (!token) {
      return next(new Error('Authentication required'));
    }

    let decoded: AccessTokenPayload;
    try {
      decoded = verifyAccessToken(token);
    } catch {
      return next(new Error('Invalid or expired access token'));
    }

    const user = await User.findById(decoded.sub)
      .select('_id name role status')
      .lean();

    if (!user) {
      return next(new Error('User account not found'));
    }

    if (user.status !== 'active') {
      return next(new Error(`Account is ${user.status}`));
    }

    socket.data.user = {
      userId: String(user._id),
      role: user.role,
      name: user.name,
    } satisfies SocketUserContext;

    next();
  } catch {
    next(new Error('Socket authentication failed'));
  }
}
