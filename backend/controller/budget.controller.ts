import type { Request, Response } from 'express';
import type { FilterQuery, Types } from 'mongoose';
import Budget, { type IBudgetDocument } from '../models/Budget.model.js';
import BudgetAlertLog, {
  type IBudgetAlertLogDocument,
} from '../models/BudgetAlertLog.model.js';
import SystemConfig from '../models/SystemConfig.model.js';
import {
  enrichBudgetsWithProgress,
  evaluateBudgetsForUserMonth,
} from '../services/budget.service.js';
import { emitDashboardRefresh } from '../sockets/socket.emitter.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { recordAuditLog } from '../utils/audit.js';
import { roundMoney } from '../utils/money.js';
import { resolveAccessibleCategory } from '../utils/transactionQuery.js';
import type {
  CreateBudgetInput,
  ListBudgetAlertsQuery,
  ListBudgetsQuery,
  UpdateBudgetInput,
} from '../validators/budget.validator.js';

export const listBudgets = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!._id as Types.ObjectId;
  const query = (req.validated?.query || {}) as ListBudgetsQuery;

  const filter: FilterQuery<IBudgetDocument> = { userId };
  if (query.month !== undefined) filter.month = query.month;
  if (query.year !== undefined) filter.year = query.year;
  if (query.isActive !== undefined) filter.isActive = query.isActive === 'true';

  const budgets = await Budget.find(filter)
    .sort({ year: -1, month: -1, createdAt: -1 })
    .populate('categoryId', 'name type icon color isSystem');

  const enriched = await enrichBudgetsWithProgress(userId, budgets);

  res.status(200).json({
    success: true,
    data: { budgets: enriched },
  });
});

export const listBudgetAlerts = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!._id as Types.ObjectId;
  const query = req.validated?.query as ListBudgetAlertsQuery;

  const filter: FilterQuery<IBudgetAlertLogDocument> = { userId };
  if (query.month !== undefined) filter.month = query.month;
  if (query.year !== undefined) filter.year = query.year;

  const alerts = await BudgetAlertLog.find(filter)
    .sort({ createdAt: -1 })
    .limit(query.limit)
    .populate('categoryId', 'name icon color')
    .lean();

  res.status(200).json({
    success: true,
    data: { alerts },
  });
});

export const createBudget = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const userId = user._id as Types.ObjectId;
  const { categoryId, month, year, limitAmount, alertThresholds, isActive } =
    req.body as CreateBudgetInput;

  if (categoryId) {
    await resolveAccessibleCategory(userId, categoryId, 'expense');
  }

  const existing = await Budget.findOne({
    userId,
    categoryId: categoryId || null,
    month,
    year,
  });

  if (existing) {
    throw new AppError(
      `A budget for this ${categoryId ? 'category' : 'overall monthly scope'} already exists for ${month}/${year}`,
      409
    );
  }

  let resolvedThresholds = alertThresholds;
  if (!resolvedThresholds) {
    const sysConfig = await SystemConfig.findOne({ key: 'platform_settings' })
      .select('defaultBudgetThresholds')
      .lean();
    resolvedThresholds =
      sysConfig?.defaultBudgetThresholds && sysConfig.defaultBudgetThresholds.length > 0
        ? sysConfig.defaultBudgetThresholds
        : [80, 100];
  }

  const budget = await Budget.create({
    userId,
    categoryId: categoryId || null,
    month,
    year,
    limitAmount: roundMoney(limitAmount),
    alertThresholds: resolvedThresholds,
    isActive,
  });

  await budget.populate('categoryId', 'name type icon color isSystem');

  const triggeredAlerts = budget.isActive
    ? await evaluateBudgetsForUserMonth({
        userId,
        month: budget.month,
        year: budget.year,
        categoryIds: categoryId ? [categoryId] : undefined,
      })
    : [];

  const [enriched] = await enrichBudgetsWithProgress(userId, [budget]);

  await recordAuditLog({
    actorId: userId,
    actorRole: user.role,
    action: 'BUDGET_CREATED',
    targetType: 'Budget',
    targetId: budget._id as Types.ObjectId,
    metadata: { month, year, limitAmount: budget.limitAmount },
    ip: req.ip,
  });

  emitDashboardRefresh(String(userId), 'budget_changed');

  res.status(201).json({
    success: true,
    message: 'Budget created successfully',
    data: {
      budget: enriched,
      triggeredAlerts,
    },
  });
});

export const updateBudget = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const userId = user._id as Types.ObjectId;
  const { id } = req.validated?.params as { id: string };
  const updates = req.body as UpdateBudgetInput;

  const budget = await Budget.findOne({ _id: id, userId });
  if (!budget) {
    throw new AppError('Budget not found', 404);
  }

  if (updates.limitAmount !== undefined) {
    budget.limitAmount = roundMoney(updates.limitAmount);
  }
  if (updates.alertThresholds !== undefined) {
    budget.alertThresholds = updates.alertThresholds;
  }
  if (updates.isActive !== undefined) {
    budget.isActive = updates.isActive;
  }

  const rawCategoryId = budget.categoryId ? String(budget.categoryId) : null;
  await budget.save();
  await budget.populate('categoryId', 'name type icon color isSystem');

  const triggeredAlerts = budget.isActive
    ? await evaluateBudgetsForUserMonth({
        userId,
        month: budget.month,
        year: budget.year,
        categoryIds: rawCategoryId ? [rawCategoryId] : undefined,
      })
    : [];

  const [enriched] = await enrichBudgetsWithProgress(userId, [budget]);

  await recordAuditLog({
    actorId: userId,
    actorRole: user.role,
    action: 'BUDGET_UPDATED',
    targetType: 'Budget',
    targetId: budget._id as Types.ObjectId,
    metadata: { updatedFields: Object.keys(updates) },
    ip: req.ip,
  });

  emitDashboardRefresh(String(userId), 'budget_changed');

  res.status(200).json({
    success: true,
    message: 'Budget updated successfully',
    data: {
      budget: enriched,
      triggeredAlerts,
    },
  });
});

export const deleteBudget = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const userId = user._id as Types.ObjectId;
  const { id } = req.validated?.params as { id: string };

  const deleted = await Budget.findOneAndDelete({ _id: id, userId });
  if (!deleted) {
    throw new AppError('Budget not found', 404);
  }

  await BudgetAlertLog.deleteMany({ userId, budgetId: deleted._id });

  await recordAuditLog({
    actorId: userId,
    actorRole: user.role,
    action: 'BUDGET_DELETED',
    targetType: 'Budget',
    targetId: deleted._id as Types.ObjectId,
    ip: req.ip,
  });

  emitDashboardRefresh(String(userId), 'budget_changed');

  res.status(200).json({
    success: true,
    message: 'Budget deleted successfully',
  });
});
