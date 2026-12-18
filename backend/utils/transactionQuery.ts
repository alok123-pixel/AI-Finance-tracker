import mongoose, { type FilterQuery, type Types } from 'mongoose';
import Category, { type CategoryType, type ICategoryDocument } from '../models/Category.model.js';
import Transaction, { type ITransactionDocument } from '../models/Transaction.model.js';
import { AppError } from './AppError.js';
import { roundMoney } from './money.js';
import type { ListTransactionsQuery } from '../validators/transaction.validator.js';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function parseRangeBoundary(rawDate: string, isEndOfRange: boolean): Date {
  const parsed = new Date(rawDate);
  if (isEndOfRange && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
    parsed.setUTCHours(23, 59, 59, 999);
  }
  return parsed;
}

/**
 * Ensures the referenced category exists, is active, belongs to the user (or is system),
 * and matches the expected transaction type (income vs expense).
 */
export async function resolveAccessibleCategory(
  userId: Types.ObjectId,
  categoryId: string,
  expectedType: CategoryType
): Promise<ICategoryDocument> {
  const category = await Category.findOne({
    _id: categoryId,
    isActive: true,
    $or: [{ isSystem: true }, { userId }],
  });

  if (!category) {
    throw new AppError('Category not found or unavailable', 404);
  }

  if (category.type !== expectedType) {
    throw new AppError(
      `Category "${category.name}" is a ${category.type} category and cannot be used for ${expectedType} transactions`,
      400
    );
  }

  return category;
}

export function buildTransactionQuery(
  userId: Types.ObjectId,
  query: ListTransactionsQuery
): {
  filter: FilterQuery<ITransactionDocument>;
  sortOptions: Record<string, 1 | -1>;
} {
  const filter: FilterQuery<ITransactionDocument> = {
    userId: new mongoose.Types.ObjectId(String(userId)),
  };

  if (query.type) filter.type = query.type;
  if (query.categoryId) {
    filter.categoryId = new mongoose.Types.ObjectId(query.categoryId);
  }
  if (query.paymentMethod) filter.paymentMethod = query.paymentMethod;

  if (query.startDate || query.endDate) {
    const dateFilter: Record<string, Date> = {};
    if (query.startDate) {
      dateFilter.$gte = parseRangeBoundary(query.startDate, false);
    }
    if (query.endDate) {
      dateFilter.$lte = parseRangeBoundary(query.endDate, true);
    }
    if (dateFilter.$gte && dateFilter.$lte && dateFilter.$gte > dateFilter.$lte) {
      throw new AppError('startDate cannot be after endDate', 400);
    }
    filter.date = dateFilter;
  }

  if (query.minAmount !== undefined || query.maxAmount !== undefined) {
    const amountFilter: Record<string, number> = {};
    if (query.minAmount !== undefined) amountFilter.$gte = query.minAmount;
    if (query.maxAmount !== undefined) amountFilter.$lte = query.maxAmount;
    filter.amount = amountFilter;
  }

  if (query.search) {
    const safePattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ description: safePattern }, { notes: safePattern }];
  }

  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;
  const sortOptions: Record<string, 1 | -1> = {
    [query.sortBy]: sortDirection,
    createdAt: -1,
  };

  return { filter, sortOptions };
}

export async function computeTransactionSummary(
  filter: FilterQuery<ITransactionDocument>
): Promise<{
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
}> {
  const summaryRows = await Transaction.aggregate<{
    _id: 'income' | 'expense';
    total: number;
  }>([
    { $match: filter },
    {
      $group: {
        _id: '$type',
        total: { $sum: '$amount' },
      },
    },
  ]);

  let totalIncome = 0;
  let totalExpense = 0;
  for (const row of summaryRows) {
    if (row._id === 'income') totalIncome = roundMoney(row.total);
    if (row._id === 'expense') totalExpense = roundMoney(row.total);
  }

  return {
    totalIncome,
    totalExpense,
    netBalance: roundMoney(totalIncome - totalExpense),
  };
}
