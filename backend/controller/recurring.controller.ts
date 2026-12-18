import type { Request, Response } from 'express';
import mongoose, { type FilterQuery, type Types } from 'mongoose';
import RecurringRule, {
  type IRecurringRuleDocument,
} from '../models/RecurringRule.model.js';
import { processDueRecurringRules } from '../services/recurring.service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { recordAuditLog } from '../utils/audit.js';
import { roundMoney } from '../utils/money.js';
import { resolveAccessibleCategory } from '../utils/transactionQuery.js';
import type {
  CreateRecurringInput,
  ListRecurringQuery,
  UpdateRecurringInput,
} from '../validators/recurring.validator.js';

export const listRecurringRules = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!._id as Types.ObjectId;
  const { isActive, frequency, type } = (req.validated?.query ||
    {}) as ListRecurringQuery;

  const filter: FilterQuery<IRecurringRuleDocument> = { userId };
  if (isActive !== undefined) filter.isActive = isActive === 'true';
  if (frequency) filter.frequency = frequency;
  if (type) filter.type = type;

  const rules = await RecurringRule.find(filter)
    .sort({ isActive: -1, nextRunDate: 1 })
    .populate('categoryId', 'name type icon color isSystem')
    .lean();

  res.status(200).json({
    success: true,
    data: { rules },
  });
});

export const createRecurringRule = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const userId = user._id as Types.ObjectId;
  const {
    type,
    amount,
    categoryId,
    description,
    paymentMethod,
    notes,
    frequency,
    startDate,
    endDate,
    isActive,
  } = req.body as CreateRecurringInput;

  await resolveAccessibleCategory(userId, categoryId, type);

  const rule = await RecurringRule.create({
    userId,
    type,
    amount: roundMoney(amount),
    categoryId,
    description,
    paymentMethod,
    notes,
    frequency,
    startDate,
    endDate: endDate ?? null,
    nextRunDate: startDate,
    isActive,
  });

  await rule.populate('categoryId', 'name type icon color isSystem');

  await recordAuditLog({
    actorId: userId,
    actorRole: user.role,
    action: 'RECURRING_RULE_CREATED',
    targetType: 'RecurringRule',
    targetId: rule._id as Types.ObjectId,
    metadata: { frequency: rule.frequency, amount: rule.amount, type: rule.type },
    ip: req.ip,
  });

  res.status(201).json({
    success: true,
    message: 'Recurring transaction rule created successfully',
    data: { rule },
  });
});

export const updateRecurringRule = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const userId = user._id as Types.ObjectId;
  const { id } = req.validated?.params as { id: string };
  const updates = req.body as UpdateRecurringInput;

  const rule = await RecurringRule.findOne({ _id: id, userId });
  if (!rule) {
    throw new AppError('Recurring rule not found', 404);
  }

  const nextType = updates.type ?? rule.type;
  const nextCategoryId = updates.categoryId ?? String(rule.categoryId);

  if (updates.type !== undefined || updates.categoryId !== undefined) {
    await resolveAccessibleCategory(userId, nextCategoryId, nextType);
  }

  const effectiveEndDate =
    updates.endDate !== undefined ? updates.endDate : rule.endDate;
  const effectiveNextRunDate = updates.nextRunDate ?? rule.nextRunDate;
  if (effectiveEndDate && effectiveEndDate < rule.startDate) {
    throw new AppError('endDate cannot be before startDate', 400);
  }
  if (effectiveEndDate && effectiveNextRunDate > effectiveEndDate && updates.isActive === true) {
    throw new AppError('Cannot activate rule when nextRunDate is after endDate', 400);
  }

  if (updates.type !== undefined) rule.type = updates.type;
  if (updates.amount !== undefined) rule.amount = roundMoney(updates.amount);
  if (updates.categoryId !== undefined) {
    rule.categoryId = new mongoose.Types.ObjectId(updates.categoryId);
  }
  if (updates.description !== undefined) rule.description = updates.description;
  if (updates.paymentMethod !== undefined) rule.paymentMethod = updates.paymentMethod;
  if (updates.notes !== undefined) rule.notes = updates.notes;
  if (updates.frequency !== undefined) rule.frequency = updates.frequency;
  if (updates.nextRunDate !== undefined) rule.nextRunDate = updates.nextRunDate;
  if (updates.endDate !== undefined) rule.endDate = updates.endDate;
  if (updates.isActive !== undefined) rule.isActive = updates.isActive;

  await rule.save();
  await rule.populate('categoryId', 'name type icon color isSystem');

  await recordAuditLog({
    actorId: userId,
    actorRole: user.role,
    action: 'RECURRING_RULE_UPDATED',
    targetType: 'RecurringRule',
    targetId: rule._id as Types.ObjectId,
    metadata: { updatedFields: Object.keys(updates) },
    ip: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Recurring rule updated successfully',
    data: { rule },
  });
});

export const deleteRecurringRule = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const userId = user._id as Types.ObjectId;
  const { id } = req.validated?.params as { id: string };

  const deleted = await RecurringRule.findOneAndDelete({ _id: id, userId });
  if (!deleted) {
    throw new AppError('Recurring rule not found', 404);
  }

  await recordAuditLog({
    actorId: userId,
    actorRole: user.role,
    action: 'RECURRING_RULE_DELETED',
    targetType: 'RecurringRule',
    targetId: deleted._id as Types.ObjectId,
    ip: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Recurring rule deleted successfully',
  });
});

export const runMyDueRecurringRules = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.user!._id as Types.ObjectId;
    const result = await processDueRecurringRules({ userId });

    res.status(200).json({
      success: true,
      message: 'Due recurring transactions processed',
      data: result,
    });
  }
);
