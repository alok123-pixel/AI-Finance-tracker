import { z } from 'zod';

export const SOCKET_EVENTS = {
  SESSION_READY: 'session:ready',
  SOCKET_ERROR: 'socket:error',
  ROOM_SUBSCRIBE: 'room:subscribe',
  ROOM_UNSUBSCRIBE: 'room:unsubscribe',
  DASHBOARD_REFRESH: 'dashboard:refresh',
  BUDGET_THRESHOLD_ALERT: 'budget:threshold_alert',
  AI_STREAM_CHUNK: 'ai:stream:chunk',
  AI_STREAM_DONE: 'ai:stream:done',
  AI_STREAM_ERROR: 'ai:stream:error',
  ADMIN_ACTIVITY: 'admin:activity',
  PLATFORM_ANNOUNCEMENT: 'platform:announcement',
} as const;

export const ADMIN_MONITOR_ROOM = 'admin:monitor';

export function getUserRoom(userId: string): string {
  return `user:${userId}`;
}

export const roomSubscriptionSchema = z.object({
  room: z.string().trim().min(1, 'Room name is required').max(80),
});

export type DashboardRefreshReason =
  | 'transaction_created'
  | 'transaction_updated'
  | 'transaction_deleted'
  | 'csv_imported'
  | 'recurring_processed'
  | 'budget_changed';
