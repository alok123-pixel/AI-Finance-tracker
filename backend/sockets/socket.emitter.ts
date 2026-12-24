import crypto from 'node:crypto';
import type { TriggeredBudgetAlert } from '../services/budget.service.js';
import { getIO } from './index.js';
import {
  ADMIN_MONITOR_ROOM,
  SOCKET_EVENTS,
  getUserRoom,
  type DashboardRefreshReason,
} from './socket.events.js';
import { getAggregateSessionStats } from './socket.state.js';

export type AggregateActivityType =
  | 'connection'
  | 'transaction_activity'
  | 'budget_alert';

/**
 * Broadcasts aggregate-only platform activity to admin monitors (never private financial details).
 */
export function emitAdminActivity(activityType: AggregateActivityType): void {
  const io = getIO();
  if (!io) return;

  const stats = getAggregateSessionStats();
  io.to(ADMIN_MONITOR_ROOM).emit(SOCKET_EVENTS.ADMIN_ACTIVITY, {
    eventId: crypto.randomUUID(),
    activityType,
    ...stats,
    timestamp: new Date().toISOString(),
  });
}

/**
 * Notifies a user's active sessions to refresh dashboard metrics/charts in real time.
 */
export function emitDashboardRefresh(
  userId: string,
  reason: DashboardRefreshReason,
  metadata?: Record<string, number | string>
): void {
  const io = getIO();
  if (!io) return;

  io.to(getUserRoom(userId)).emit(SOCKET_EVENTS.DASHBOARD_REFRESH, {
    eventId: crypto.randomUUID(),
    reason,
    ...(metadata ? { metadata } : {}),
    timestamp: new Date().toISOString(),
  });

  emitAdminActivity('transaction_activity');
}

/**
 * Emits real-time budget threshold alert notifications to the owning user only.
 */
export function emitBudgetThresholdAlert(
  userId: string,
  alert: TriggeredBudgetAlert
): boolean {
  const io = getIO();
  if (!io) return false;

  io.to(getUserRoom(userId)).emit(SOCKET_EVENTS.BUDGET_THRESHOLD_ALERT, {
    eventId: crypto.randomUUID(),
    alert,
    timestamp: new Date().toISOString(),
  });

  emitAdminActivity('budget_alert');
  return true;
}

export function emitAIStreamChunk(
  userId: string,
  payload: { conversationId: string; chunk: string }
): void {
  const io = getIO();
  if (!io) return;

  io.to(getUserRoom(userId)).emit(SOCKET_EVENTS.AI_STREAM_CHUNK, {
    eventId: crypto.randomUUID(),
    ...payload,
    timestamp: new Date().toISOString(),
  });
}

export function emitAIStreamDone(
  userId: string,
  payload: { conversationId: string; message: string }
): void {
  const io = getIO();
  if (!io) return;

  io.to(getUserRoom(userId)).emit(SOCKET_EVENTS.AI_STREAM_DONE, {
    eventId: crypto.randomUUID(),
    ...payload,
    timestamp: new Date().toISOString(),
  });
}

export function emitAIStreamError(
  userId: string,
  payload: { conversationId?: string; message: string }
): void {
  const io = getIO();
  if (!io) return;

  io.to(getUserRoom(userId)).emit(SOCKET_EVENTS.AI_STREAM_ERROR, {
    eventId: crypto.randomUUID(),
    ...payload,
    timestamp: new Date().toISOString(),
  });
}

export function emitPlatformAnnouncement(payload: {
  eventId?: string;
  title: string;
  message: string;
  targetRole?: 'all' | 'user' | 'admin';
}): void {
  const io = getIO();
  if (!io) return;

  io.emit(SOCKET_EVENTS.PLATFORM_ANNOUNCEMENT, {
    eventId: payload.eventId || crypto.randomUUID(),
    title: payload.title,
    message: payload.message,
    targetRole: payload.targetRole || 'all',
    timestamp: new Date().toISOString(),
  });
}
