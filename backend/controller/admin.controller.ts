import type { Request, Response } from 'express';
import type { FilterQuery, Types } from 'mongoose';
import AIUsageLog from '../models/AIUsageLog.model.js';
import Announcement from '../models/Announcement.model.js';
import AuditLog, { type IAuditLogDocument } from '../models/AuditLog.model.js';
import Budget from '../models/Budget.model.js';
import Category from '../models/Category.model.js';
import EmailLog, { type IEmailLogDocument } from '../models/EmailLog.model.js';
import RecurringRule from '../models/RecurringRule.model.js';
import RefreshToken from '../models/RefreshToken.model.js';
import SystemConfig from '../models/SystemConfig.model.js';
import Transaction from '../models/Transaction.model.js';
import User, { type IUserDocument } from '../models/User.model.js';
import { sendPlatformAnnouncementEmail } from '../services/mail/mail.service.js';
import { emitPlatformAnnouncement } from '../sockets/socket.emitter.js';
import { getAggregateSessionStats } from '../sockets/socket.state.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { recordAuditLog } from '../utils/audit.js';
import { ensureDefaultCategories } from '../utils/seedCategories.js';
import type {
  CreateSystemCategoryInput,
  ListAdminUsersQuery,
  ListAuditLogsQuery,
  ListEmailLogsQuery,
  SendAnnouncementInput,
  UpdateSystemCategoryInput,
  UpdateSystemConfigInput,
  UpdateUserStatusInput,
} from '../validators/admin.validator.js';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const listAdminUsers = asyncHandler(async (req: Request, res: Response) => {
  const query = req.validated?.query as ListAdminUsersQuery;

  const filter: FilterQuery<IUserDocument> = {};
  if (query.role) filter.role = query.role;
  if (query.status) filter.status = query.status;
  if (query.isEmailVerified !== undefined) {
    filter.isEmailVerified = query.isEmailVerified === 'true';
  }
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: pattern }, { email: pattern }];
  }

  const skip = (query.page - 1) * query.limit;

  const [users, totalItems] = await Promise.all([
    User.find(filter)
      .select(
        '_id name email role status isEmailVerified currency lastLoginAt createdAt updatedAt'
      )
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: {
      users,
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages: Math.ceil(totalItems / query.limit) || 1,
      },
    },
  });
});

export const updateAdminUserStatus = asyncHandler(
  async (req: Request, res: Response) => {
    const adminUser = req.user!;
    const { id } = req.validated?.params as { id: string };
    const { status, reason } = req.body as UpdateUserStatusInput;

    if (String(adminUser._id) === id && status !== 'active') {
      throw new AppError(
        'Admins cannot deactivate or restrict their own account',
        400
      );
    }

    const targetUser = await User.findById(id).select(
      '_id name email role status isEmailVerified createdAt'
    );
    if (!targetUser) {
      throw new AppError('User not found', 404);
    }

    const previousStatus = targetUser.status;
    targetUser.status = status;
    await targetUser.save();

    if (status !== 'active') {
      await RefreshToken.updateMany(
        { userId: targetUser._id, revokedAt: null },
        { revokedAt: new Date() }
      );
    }

    await recordAuditLog({
      actorId: adminUser._id as Types.ObjectId,
      actorRole: adminUser.role,
      action: 'ADMIN_USER_STATUS_UPDATED',
      targetType: 'User',
      targetId: targetUser._id as Types.ObjectId,
      metadata: { previousStatus, newStatus: status, reason },
      ip: req.ip,
    });

    res.status(200).json({
      success: true,
      message: `User account status updated to ${status}`,
      data: { user: targetUser },
    });
  }
);

export const listSystemCategories = asyncHandler(
  async (_req: Request, res: Response) => {
    const hasSystem = await Category.exists({ isSystem: true });
    if (!hasSystem) {
      await ensureDefaultCategories();
    }

    const categories = await Category.find({ isSystem: true })
      .sort({ type: 1, name: 1 })
      .lean();

    res.status(200).json({
      success: true,
      data: { categories },
    });
  }
);

export const createSystemCategory = asyncHandler(
  async (req: Request, res: Response) => {
    const adminUser = req.user!;
    const { name, type, icon, color } = req.body as CreateSystemCategoryInput;
    const normalizedName = name.trim().toLowerCase();

    const existing = await Category.findOne({
      userId: null,
      type,
      normalizedName,
    });
    if (existing) {
      throw new AppError(
        `Platform ${type} category "${existing.name}" already exists`,
        409
      );
    }

    const category = await Category.create({
      name,
      type,
      icon: icon || 'tag',
      color: color || '#10b981',
      isSystem: true,
      userId: null,
      isActive: true,
    });

    await recordAuditLog({
      actorId: adminUser._id as Types.ObjectId,
      actorRole: adminUser.role,
      action: 'ADMIN_SYSTEM_CATEGORY_CREATED',
      targetType: 'Category',
      targetId: category._id as Types.ObjectId,
      metadata: { name: category.name, type: category.type },
      ip: req.ip,
    });

    res.status(201).json({
      success: true,
      message: 'Platform category created successfully',
      data: { category },
    });
  }
);

export const updateSystemCategory = asyncHandler(
  async (req: Request, res: Response) => {
    const adminUser = req.user!;
    const { id } = req.validated?.params as { id: string };
    const { name, icon, color, isActive } = req.body as UpdateSystemCategoryInput;

    const category = await Category.findOne({ _id: id, isSystem: true });
    if (!category) {
      throw new AppError('Platform category not found', 404);
    }

    if (name !== undefined) {
      const normalizedName = name.trim().toLowerCase();
      const conflict = await Category.findOne({
        _id: { $ne: category._id },
        userId: null,
        type: category.type,
        normalizedName,
      });
      if (conflict) {
        throw new AppError(
          `Platform ${category.type} category "${conflict.name}" already exists`,
          409
        );
      }
      category.name = name;
    }

    if (icon !== undefined) category.icon = icon;
    if (color !== undefined) category.color = color;
    if (isActive !== undefined) category.isActive = isActive;

    await category.save();

    await recordAuditLog({
      actorId: adminUser._id as Types.ObjectId,
      actorRole: adminUser.role,
      action: 'ADMIN_SYSTEM_CATEGORY_UPDATED',
      targetType: 'Category',
      targetId: category._id as Types.ObjectId,
      ip: req.ip,
    });

    res.status(200).json({
      success: true,
      message: 'Platform category updated successfully',
      data: { category },
    });
  }
);

export const deleteSystemCategory = asyncHandler(
  async (req: Request, res: Response) => {
    const adminUser = req.user!;
    const { id } = req.validated?.params as { id: string };

    const category = await Category.findOne({ _id: id, isSystem: true });
    if (!category) {
      throw new AppError('Platform category not found', 404);
    }

    const [txUsed, budgetUsed, recurringUsed] = await Promise.all([
      Transaction.exists({ categoryId: category._id }),
      Budget.exists({ categoryId: category._id }),
      RecurringRule.exists({ categoryId: category._id }),
    ]);

    if (txUsed || budgetUsed || recurringUsed) {
      throw new AppError(
        'Cannot delete platform category because user records reference it. Deactivate it instead.',
        409
      );
    }

    await category.deleteOne();

    await recordAuditLog({
      actorId: adminUser._id as Types.ObjectId,
      actorRole: adminUser.role,
      action: 'ADMIN_SYSTEM_CATEGORY_DELETED',
      targetType: 'Category',
      targetId: category._id as Types.ObjectId,
      metadata: { name: category.name, type: category.type },
      ip: req.ip,
    });

    res.status(200).json({
      success: true,
      message: 'Platform category deleted successfully',
    });
  }
);

/**
 * Aggregate-only platform analytics and live session metrics (US-35).
 * Never exposes private user financial figures or transaction descriptions.
 */
export const getPlatformAnalytics = asyncHandler(
  async (_req: Request, res: Response) => {
    const now = new Date();
    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const last7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const dayStart = new Date(now);
    dayStart.setUTCHours(0, 0, 0, 0);

    const [
      userCountsByStatus,
      verifiedUsers,
      newUsersLast7Days,
      totalTransactionsCount,
      transactionsLast24h,
      activeBudgetsCount,
      activeRecurringRulesCount,
      aiUsageToday,
      emailCountsByStatus,
    ] = await Promise.all([
      User.aggregate<{ _id: string; count: number }>([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      User.countDocuments({ isEmailVerified: true }),
      User.countDocuments({ createdAt: { $gte: last7d } }),
      Transaction.countDocuments(),
      Transaction.countDocuments({ createdAt: { $gte: last24h } }),
      Budget.countDocuments({ isActive: true }),
      RecurringRule.countDocuments({ isActive: true }),
      AIUsageLog.aggregate<{ requests: number; totalTokens: number }>([
        { $match: { createdAt: { $gte: dayStart } } },
        {
          $group: {
            _id: null,
            requests: { $sum: 1 },
            totalTokens: { $sum: '$totalTokens' },
          },
        },
      ]),
      EmailLog.aggregate<{ _id: string; count: number }>([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

    const userStatusMap: Record<string, number> = {
      active: 0,
      deactivated: 0,
      restricted: 0,
    };
    let totalUsers = 0;
    for (const row of userCountsByStatus) {
      userStatusMap[row._id] = row.count;
      totalUsers += row.count;
    }

    const emailStatusMap: Record<string, number> = {
      pending: 0,
      sent: 0,
      failed: 0,
    };
    for (const row of emailCountsByStatus) {
      emailStatusMap[row._id] = row.count;
    }

    res.status(200).json({
      success: true,
      data: {
        users: {
          totalUsers,
          verifiedUsers,
          newUsersLast7Days,
          byStatus: userStatusMap,
        },
        activity: {
          totalTransactionsCount,
          transactionsLast24h,
          activeBudgetsCount,
          activeRecurringRulesCount,
        },
        aiUsageToday: {
          requests: aiUsageToday[0]?.requests ?? 0,
          totalTokens: aiUsageToday[0]?.totalTokens ?? 0,
        },
        emails: emailStatusMap,
        liveSessions: getAggregateSessionStats(),
      },
    });
  }
);

export const getLivePlatformActivity = asyncHandler(
  async (_req: Request, res: Response) => {
    const lastHour = new Date(Date.now() - 60 * 60 * 1000);
    const [recentAuditCounts, recentEmailFailures] = await Promise.all([
      AuditLog.aggregate<{ _id: string; count: number }>([
        { $match: { createdAt: { $gte: lastHour } } },
        { $group: { _id: '$action', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      EmailLog.countDocuments({ status: 'failed', createdAt: { $gte: lastHour } }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        liveSessions: getAggregateSessionStats(),
        lastHourActionCounts: recentAuditCounts.map((r) => ({
          action: r._id,
          count: r.count,
        })),
        lastHourFailedEmails: recentEmailFailures,
        timestamp: new Date().toISOString(),
      },
    });
  }
);

export const listAuditLogs = asyncHandler(async (req: Request, res: Response) => {
  const query = req.validated?.query as ListAuditLogsQuery;
  const filter: FilterQuery<IAuditLogDocument> = {};

  if (query.action) filter.action = query.action;
  if (query.actorRole) filter.actorRole = query.actorRole;
  if (query.actorId) filter.actorId = query.actorId;

  const skip = (query.page - 1) * query.limit;

  const [logs, totalItems] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .populate('actorId', 'name email role')
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: {
      logs,
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages: Math.ceil(totalItems / query.limit) || 1,
      },
    },
  });
});

export const listEmailLogs = asyncHandler(async (req: Request, res: Response) => {
  const query = req.validated?.query as ListEmailLogsQuery;
  const filter: FilterQuery<IEmailLogDocument> = {};

  if (query.status) filter.status = query.status;
  if (query.templateName) filter.templateName = query.templateName;
  if (query.to) filter.to = new RegExp(escapeRegex(query.to), 'i');

  const skip = (query.page - 1) * query.limit;

  const [logs, totalItems] = await Promise.all([
    EmailLog.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    EmailLog.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: {
      logs,
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages: Math.ceil(totalItems / query.limit) || 1,
      },
    },
  });
});

export const getSystemConfig = asyncHandler(async (_req: Request, res: Response) => {
  let config = await SystemConfig.findOne({ key: 'platform_settings' }).lean();
  if (!config) {
    const created = await SystemConfig.create({ key: 'platform_settings' });
    config = created.toObject();
  }

  res.status(200).json({
    success: true,
    data: { config },
  });
});

export const updateSystemConfig = asyncHandler(
  async (req: Request, res: Response) => {
    const adminUser = req.user!;
    const updates = req.body as UpdateSystemConfigInput;

    const normalizedUpdates: Record<string, unknown> = {
      ...updates,
      updatedBy: adminUser._id,
    };
    if (updates.defaultBudgetThresholds) {
      normalizedUpdates.defaultBudgetThresholds = [
        ...new Set(updates.defaultBudgetThresholds.map((n) => Math.round(n))),
      ].sort((a, b) => a - b);
    }

    const config = await SystemConfig.findOneAndUpdate(
      { key: 'platform_settings' },
      { $set: normalizedUpdates, $setOnInsert: { key: 'platform_settings' } },
      { new: true, upsert: true, runValidators: true }
    ).lean();

    await recordAuditLog({
      actorId: adminUser._id as Types.ObjectId,
      actorRole: adminUser.role,
      action: 'ADMIN_SYSTEM_CONFIG_UPDATED',
      targetType: 'SystemConfig',
      targetId: config?._id as Types.ObjectId,
      metadata: { updatedFields: Object.keys(updates) },
      ip: req.ip,
    });

    res.status(200).json({
      success: true,
      message: 'System configuration updated successfully',
      data: { config },
    });
  }
);

export const sendPlatformAnnouncement = asyncHandler(
  async (req: Request, res: Response) => {
    const adminUser = req.user!;
    const { title, message, sendEmail, sendRealtime, targetRole } =
      req.body as SendAnnouncementInput;

    let emailSentCount = 0;
    let emailFailedCount = 0;
    let recipientCount = 0;

    if (sendEmail) {
      const userFilter: FilterQuery<IUserDocument> = {
        status: 'active',
        isEmailVerified: true,
      };
      if (targetRole !== 'all') {
        userFilter.role = targetRole;
      }

      const recipients = await User.find(userFilter)
        .select('_id name email')
        .lean();
      recipientCount = recipients.length;

      for (const recipient of recipients) {
        const resMail = await sendPlatformAnnouncementEmail({
          user: recipient,
          title,
          message,
        });
        if (resMail.sent) {
          emailSentCount += 1;
        } else {
          emailFailedCount += 1;
        }
      }
    }

    const announcement = await Announcement.create({
      title,
      message,
      targetRole,
      sendEmail,
      sendRealtime,
      createdBy: adminUser._id as Types.ObjectId,
    });

    if (sendRealtime) {
      emitPlatformAnnouncement({
        eventId: String(announcement._id),
        title,
        message,
        targetRole,
      });
    }

    await recordAuditLog({
      actorId: adminUser._id as Types.ObjectId,
      actorRole: adminUser.role,
      action: 'ADMIN_ANNOUNCEMENT_SENT',
      targetType: 'Announcement',
      targetId: announcement._id as Types.ObjectId,
      metadata: {
        title,
        targetRole,
        sendEmail,
        sendRealtime,
        recipientCount,
        emailSentCount,
        emailFailedCount,
      },
      ip: req.ip,
    });

    res.status(200).json({
      success: true,
      message: 'Platform announcement processed successfully',
      data: {
        title,
        targetRole,
        realtimeBroadcasted: sendRealtime,
        emails: {
          recipientCount,
          sentCount: emailSentCount,
          failedCount: emailFailedCount,
        },
      },
    });
  }
);
