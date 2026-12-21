import mongoose, { type Types } from 'mongoose';
import Budget from '../../models/Budget.model.js';
import Category from '../../models/Category.model.js';
import Transaction, { type TransactionType } from '../../models/Transaction.model.js';
import {
  getCategoryDistribution,
  getFinancialOverview,
  getMonthlyTrends,
} from '../analytics.service.js';
import { formatMonthLabel, getUtcMonthRange } from '../budget.service.js';
import { roundMoney } from '../../utils/money.js';

export interface AccessibleCategoryItem {
  id: string;
  name: string;
  type: 'income' | 'expense';
}

export async function getAccessibleCategoriesForAI(
  userId: Types.ObjectId,
  type?: TransactionType
): Promise<AccessibleCategoryItem[]> {
  const filter: Record<string, unknown> = {
    isActive: true,
    $or: [{ isSystem: true }, { userId }],
  };
  if (type) filter.type = type;

  const categories = await Category.find(filter)
    .select('_id name type')
    .sort({ isSystem: -1, name: 1 })
    .lean();

  return categories.map((c) => ({
    id: String(c._id),
    name: c.name,
    type: c.type,
  }));
}

export async function buildMonthlySummaryContext(
  userId: Types.ObjectId,
  month: number,
  year: number,
  currency: string
) {
  const [overview, trends] = await Promise.all([
    getFinancialOverview({ userId, month, year }),
    getMonthlyTrends({ userId, months: 3 }),
  ]);

  return {
    currency,
    period: overview.period,
    monthlySummary: overview.monthlySummary,
    yearlySummary: overview.yearlySummary,
    topExpenseCategories: overview.topExpenseCategories.map((c) => ({
      name: c.name,
      total: c.total,
      percentage: c.percentage,
      count: c.count,
    })),
    budgets: overview.budgets.map((b) => ({
      limitAmount: b.limitAmount,
      spentAmount: b.spentAmount,
      remainingAmount: b.remainingAmount,
      percentageUsed: b.percentageUsed,
      status: b.status,
    })),
    recentMonthlyTrend: trends.map((t) => ({
      label: t.label,
      totalIncome: t.totalIncome,
      totalExpense: t.totalExpense,
      netSavings: t.netSavings,
    })),
  };
}

export async function buildHistoricalBudgetContext(
  userId: Types.ObjectId,
  targetMonth: number,
  targetYear: number,
  currency: string,
  lookbackMonths = 3
) {
  const refStart = new Date(
    Date.UTC(targetYear, targetMonth - 1 - lookbackMonths, 1, 0, 0, 0, 0)
  );
  const refEnd = new Date(Date.UTC(targetYear, targetMonth - 1, 0, 23, 59, 59, 999));

  const [expenseCategories, historicalRows, existingBudgets] = await Promise.all([
    getAccessibleCategoriesForAI(userId, 'expense'),
    Transaction.aggregate<{
      _id: Types.ObjectId;
      totalSpent: number;
      txCount: number;
      maxTx: number;
    }>([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(String(userId)),
          type: 'expense',
          date: { $gte: refStart, $lte: refEnd },
        },
      },
      {
        $group: {
          _id: '$categoryId',
          totalSpent: { $sum: '$amount' },
          txCount: { $sum: 1 },
          maxTx: { $max: '$amount' },
        },
      },
      { $sort: { totalSpent: -1 } },
    ]),
    Budget.find({
      userId,
      month: targetMonth,
      year: targetYear,
      isActive: true,
    })
      .select('categoryId limitAmount')
      .lean(),
  ]);

  const catLookup = new Map(expenseCategories.map((c) => [c.id, c.name]));
  const existingBudgetMap = new Map(
    existingBudgets
      .filter((b) => b.categoryId)
      .map((b) => [String(b.categoryId), b.limitAmount])
  );

  const categoryStats = historicalRows
    .filter((r) => catLookup.has(String(r._id)))
    .map((r) => {
      const id = String(r._id);
      const totalSpent = roundMoney(r.totalSpent);
      const monthlyAverage = roundMoney(totalSpent / lookbackMonths);
      return {
        categoryId: id,
        categoryName: catLookup.get(id)!,
        lookbackTotal: totalSpent,
        monthlyAverage,
        transactionCount: r.txCount,
        existingTargetBudget: existingBudgetMap.get(id) ?? null,
      };
    });

  return {
    currency,
    targetPeriod: formatMonthLabel(targetMonth, targetYear),
    lookbackMonths,
    categoryStats,
    availableExpenseCategories: expenseCategories,
  };
}

export interface DetectedTransactionAnomaly {
  transactionId: string;
  date: string;
  categoryName: string;
  amount: number;
  categoryAverage: number;
  multiplier: number;
  description: string;
}

export interface DetectedCategorySpike {
  categoryName: string;
  currentMonthTotal: number;
  trailingMonthlyAverage: number;
  multiplier: number;
}

/**
 * Computes statistical spending outliers on the backend before calling AI to explain them.
 */
export async function detectStatisticalAnomalies(
  userId: Types.ObjectId,
  month: number,
  year: number,
  currency: string
) {
  const { start: monthStart, end: monthEnd } = getUtcMonthRange(month, year);
  const baselineStart = new Date(Date.UTC(year, month - 4, 1, 0, 0, 0, 0));
  const baselineEnd = new Date(Date.UTC(year, month - 1, 0, 23, 59, 59, 999));

  const [currentExpenses, baselineStats] = await Promise.all([
    Transaction.find({
      userId,
      type: 'expense',
      date: { $gte: monthStart, $lte: monthEnd },
    })
      .populate<{ categoryId: { _id: Types.ObjectId; name: string } | null }>(
        'categoryId',
        'name'
      )
      .sort({ amount: -1 })
      .limit(200)
      .lean(),
    Transaction.aggregate<{
      _id: Types.ObjectId;
      avgAmount: number;
      totalAmount: number;
      count: number;
    }>([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(String(userId)),
          type: 'expense',
          date: { $gte: baselineStart, $lte: baselineEnd },
        },
      },
      {
        $group: {
          _id: '$categoryId',
          avgAmount: { $avg: '$amount' },
          totalAmount: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const baselineMap = new Map(
    baselineStats.map((b) => [
      String(b._id),
      {
        avgAmount: roundMoney(b.avgAmount),
        trailingMonthlyAvg: roundMoney(b.totalAmount / 3),
        count: b.count,
      },
    ])
  );

  const transactionOutliers: DetectedTransactionAnomaly[] = [];
  const currentByCat = new Map<string, { name: string; total: number }>();

  for (const tx of currentExpenses) {
    const catId = tx.categoryId ? String(tx.categoryId._id) : 'uncategorized';
    const catName = tx.categoryId?.name || 'Uncategorized';

    const existingCat = currentByCat.get(catId) || { name: catName, total: 0 };
    existingCat.total = roundMoney(existingCat.total + tx.amount);
    currentByCat.set(catId, existingCat);

    const baseline = baselineMap.get(catId);
    if (baseline && baseline.avgAmount > 0 && tx.amount >= baseline.avgAmount * 1.8) {
      transactionOutliers.push({
        transactionId: String(tx._id),
        date: new Date(tx.date).toISOString().slice(0, 10),
        categoryName: catName,
        amount: tx.amount,
        categoryAverage: baseline.avgAmount,
        multiplier: Math.round((tx.amount / baseline.avgAmount) * 10) / 10,
        description: (tx.description || '').slice(0, 100),
      });
    }
  }

  const categorySpikes: DetectedCategorySpike[] = [];
  for (const [catId, catData] of currentByCat.entries()) {
    const baseline = baselineMap.get(catId);
    if (
      baseline &&
      baseline.trailingMonthlyAvg > 0 &&
      catData.total >= baseline.trailingMonthlyAvg * 1.5
    ) {
      categorySpikes.push({
        categoryName: catData.name,
        currentMonthTotal: catData.total,
        trailingMonthlyAverage: baseline.trailingMonthlyAvg,
        multiplier:
          Math.round((catData.total / baseline.trailingMonthlyAvg) * 10) / 10,
      });
    }
  }

  return {
    currency,
    period: formatMonthLabel(month, year),
    totalExpensesEvaluated: currentExpenses.length,
    transactionOutliers: transactionOutliers.slice(0, 8),
    categorySpikes: categorySpikes.slice(0, 6),
  };
}

export async function buildChatFinancialContext(
  userId: Types.ObjectId,
  currency: string
) {
  const now = new Date();
  const month = now.getUTCMonth() + 1;
  const year = now.getUTCFullYear();
  const { start: monthStart, end: monthEnd } = getUtcMonthRange(month, year);

  const [overview, expenseDist, incomeDist, trends, recentTx] = await Promise.all([
    getFinancialOverview({ userId, month, year }),
    getCategoryDistribution({
      userId,
      startDate: monthStart,
      endDate: monthEnd,
      type: 'expense',
    }),
    getCategoryDistribution({
      userId,
      startDate: monthStart,
      endDate: monthEnd,
      type: 'income',
    }),
    getMonthlyTrends({ userId, months: 6 }),
    Transaction.find({ userId })
      .sort({ date: -1, createdAt: -1 })
      .limit(15)
      .populate<{ categoryId: { name: string } | null }>('categoryId', 'name')
      .lean(),
  ]);

  return {
    currency,
    asOfDate: now.toISOString().slice(0, 10),
    currentMonth: overview.period.label,
    monthlySummary: overview.monthlySummary,
    yearlySummary: overview.yearlySummary,
    expenseByCategoryThisMonth: expenseDist.items.slice(0, 10),
    incomeByCategoryThisMonth: incomeDist.items.slice(0, 6),
    activeBudgetsThisMonth: overview.budgets.map((b) => ({
      limitAmount: b.limitAmount,
      spentAmount: b.spentAmount,
      remainingAmount: b.remainingAmount,
      percentageUsed: b.percentageUsed,
      status: b.status,
    })),
    sixMonthTrend: trends,
    recentTransactions: recentTx.map((t) => ({
      date: new Date(t.date).toISOString().slice(0, 10),
      type: t.type,
      amount: t.amount,
      category: t.categoryId?.name || 'Uncategorized',
      description: (t.description || '').slice(0, 80),
    })),
  };
}
