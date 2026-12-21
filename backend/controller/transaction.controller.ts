import type { Request, Response } from 'express';
import mongoose, { type Types } from 'mongoose';
import Category from '../models/Category.model.js';
import Transaction from '../models/Transaction.model.js';
import { evaluateBudgetsForTransactions } from '../services/budget.service.js';
import { emitDashboardRefresh } from '../sockets/socket.emitter.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { recordAuditLog } from '../utils/audit.js';
import { roundMoney } from '../utils/money.js';
import {
  buildTransactionQuery,
  computeTransactionSummary,
  resolveAccessibleCategory,
} from '../utils/transactionQuery.js';
import type {
  CreateTransactionInput,
  ListTransactionsQuery,
  UpdateTransactionInput,
} from '../validators/transaction.validator.js';

export const createTransaction = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const userId = user._id as Types.ObjectId;
  const {
    type,
    amount,
    categoryId,
    description,
    date,
    paymentMethod,
    notes,
    aiSuggestedCategoryId,
  } = req.body as CreateTransactionInput;

  await resolveAccessibleCategory(userId, categoryId, type);

  if (aiSuggestedCategoryId) {
    const suggestedExists = await Category.exists({
      _id: aiSuggestedCategoryId,
      $or: [{ isSystem: true }, { userId }],
    });
    if (!suggestedExists) {
      throw new AppError('Referenced AI suggested category was not found', 400);
    }
  }

  const transaction = await Transaction.create({
    userId,
    type,
    amount: roundMoney(amount),
    categoryId,
    description,
    date,
    paymentMethod,
    notes,
    source: 'manual',
    aiSuggestedCategoryId: aiSuggestedCategoryId || null,
  });

  await transaction.populate('categoryId', 'name type icon color isSystem');

  const triggeredAlerts = await evaluateBudgetsForTransactions(userId, [
    {
      date: transaction.date,
      categoryId: transaction.categoryId,
      type: transaction.type,
    },
  ]);

  await recordAuditLog({
    actorId: userId,
    actorRole: user.role,
    action: 'TRANSACTION_CREATED',
    targetType: 'Transaction',
    targetId: transaction._id as Types.ObjectId,
    metadata: { type: transaction.type, amount: transaction.amount },
    ip: req.ip,
  });

  emitDashboardRefresh(String(userId), 'transaction_created');

  res.status(201).json({
    success: true,
    message: 'Transaction created successfully',
    data: { transaction, triggeredAlerts },
  });
});

export const listTransactions = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!._id as Types.ObjectId;
  const query = req.validated?.query as ListTransactionsQuery;

  const { filter, sortOptions } = buildTransactionQuery(userId, query);
  const skip = (query.page - 1) * query.limit;

  const [transactions, totalItems, summary] = await Promise.all([
    Transaction.find(filter)
      .sort(sortOptions)
      .skip(skip)
      .limit(query.limit)
      .populate('categoryId', 'name type icon color isSystem')
      .lean(),
    Transaction.countDocuments(filter),
    computeTransactionSummary(filter),
  ]);

  res.status(200).json({
    success: true,
    data: {
      transactions,
      summary: {
        ...summary,
        filteredCount: totalItems,
      },
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages: Math.ceil(totalItems / query.limit) || 1,
      },
    },
  });
});

export const getTransactionById = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!._id as Types.ObjectId;
  const { id } = req.validated?.params as { id: string };

  const transaction = await Transaction.findOne({ _id: id, userId })
    .populate('categoryId', 'name type icon color isSystem')
    .lean();

  if (!transaction) {
    throw new AppError('Transaction not found', 404);
  }

  res.status(200).json({
    success: true,
    data: { transaction },
  });
});

export const updateTransaction = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const userId = user._id as Types.ObjectId;
  const { id } = req.validated?.params as { id: string };
  const updates = req.body as UpdateTransactionInput;

  const transaction = await Transaction.findOne({ _id: id, userId });
  if (!transaction) {
    throw new AppError('Transaction not found', 404);
  }

  const nextType = updates.type ?? transaction.type;
  const nextCategoryId = updates.categoryId ?? String(transaction.categoryId);

  if (updates.type !== undefined || updates.categoryId !== undefined) {
    await resolveAccessibleCategory(userId, nextCategoryId, nextType);
  }

  if (updates.type !== undefined) transaction.type = updates.type;
  if (updates.amount !== undefined) transaction.amount = roundMoney(updates.amount);
  if (updates.categoryId !== undefined) {
    transaction.categoryId = new mongoose.Types.ObjectId(updates.categoryId);
  }
  if (updates.description !== undefined) transaction.description = updates.description;
  if (updates.date !== undefined) transaction.date = updates.date;
  if (updates.paymentMethod !== undefined) transaction.paymentMethod = updates.paymentMethod;
  if (updates.notes !== undefined) transaction.notes = updates.notes;

  await transaction.save();
  await transaction.populate('categoryId', 'name type icon color isSystem');

  const triggeredAlerts = await evaluateBudgetsForTransactions(userId, [
    {
      date: transaction.date,
      categoryId: transaction.categoryId,
      type: transaction.type,
    },
  ]);

  await recordAuditLog({
    actorId: userId,
    actorRole: user.role,
    action: 'TRANSACTION_UPDATED',
    targetType: 'Transaction',
    targetId: transaction._id as Types.ObjectId,
    metadata: { updatedFields: Object.keys(updates) },
    ip: req.ip,
  });

  emitDashboardRefresh(String(userId), 'transaction_updated');

  res.status(200).json({
    success: true,
    message: 'Transaction updated successfully',
    data: { transaction, triggeredAlerts },
  });
});

export const deleteTransaction = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const userId = user._id as Types.ObjectId;
  const { id } = req.validated?.params as { id: string };

  const deleted = await Transaction.findOneAndDelete({ _id: id, userId });
  if (!deleted) {
    throw new AppError('Transaction not found', 404);
  }

  await recordAuditLog({
    actorId: userId,
    actorRole: user.role,
    action: 'TRANSACTION_DELETED',
    targetType: 'Transaction',
    targetId: deleted._id as Types.ObjectId,
    metadata: { type: deleted.type, amount: deleted.amount },
    ip: req.ip,
  });

  emitDashboardRefresh(String(userId), 'transaction_deleted');

  res.status(200).json({
    success: true,
    message: 'Transaction deleted successfully',
  });
});
