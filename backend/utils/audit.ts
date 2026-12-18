import type { Types } from 'mongoose';
import AuditLog, { type ActorRole } from '../models/AuditLog.model.js';

export interface AuditLogInput {
  actorId?: Types.ObjectId | string;
  actorRole?: ActorRole;
  action: string;
  targetType?: string;
  targetId?: Types.ObjectId | string;
  metadata?: Record<string, unknown>;
  ip?: string;
}

export async function recordAuditLog({
  actorId,
  actorRole = 'user',
  action,
  targetType,
  targetId,
  metadata,
  ip,
}: AuditLogInput): Promise<void> {
  try {
    await AuditLog.create({
      actorId,
      actorRole,
      action,
      targetType,
      targetId: targetId ? String(targetId) : undefined,
      metadata,
      ip,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown audit error';
    console.error('Failed to record audit log:', message);
  }
}
