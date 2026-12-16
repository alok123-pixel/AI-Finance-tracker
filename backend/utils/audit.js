import AuditLog from '../models/AuditLog.model.js';

export async function recordAuditLog({
  actorId,
  actorRole = 'user',
  action,
  targetType,
  targetId,
  metadata,
  ip,
}) {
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
    console.error('Failed to record audit log:', err.message);
  }
}
