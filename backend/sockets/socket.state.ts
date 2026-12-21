const userSockets = new Map<string, Set<string>>();

export function registerUserSocket(userId: string, socketId: string): void {
  const existing = userSockets.get(userId) || new Set<string>();
  existing.add(socketId);
  userSockets.set(userId, existing);
}

export function unregisterUserSocket(userId: string, socketId: string): void {
  const existing = userSockets.get(userId);
  if (!existing) return;
  existing.delete(socketId);
  if (existing.size === 0) {
    userSockets.delete(userId);
  }
}

/**
 * Returns aggregate active session counts without exposing any user identities or private data.
 */
export function getAggregateSessionStats(): {
  activeUsersCount: number;
  activeSocketsCount: number;
} {
  let activeSocketsCount = 0;
  for (const sockets of userSockets.values()) {
    activeSocketsCount += sockets.size;
  }

  return {
    activeUsersCount: userSockets.size,
    activeSocketsCount,
  };
}

export function isUserOnline(userId: string): boolean {
  const sockets = userSockets.get(userId);
  return Boolean(sockets && sockets.size > 0);
}
