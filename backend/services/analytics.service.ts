import mongoose, { type Types } from 'mongoose';
import Budget from '../models/Budget.model.js';
import Transaction, { type TransactionType } from '../models/Transaction.model.js';
import {
  enrichBudgetsWithProgress,
  formatMonthLabel,
  getUtcMonthRange,
} from './budget.service.js';
import { roundMoney } from '../utils/money.js';

export interface PeriodTotals {
  totalIncome: number;
  totalExpense: number;
  netSavings: number;
  savingsRate: number;
  transactionCount: number;
}

export interface CategoryDistributionItem {
  categoryId: string;
  name: string;
  icon: string;
  color: string;
  total: number;
  count: number;
  percentage: number;
}

export interface MonthlyTrendItem {
  year: number;
  month: number;
  label: string;
  totalIncome: number;
  totalExpense: number;
  netSavings: number;
  transactionCount: number;
  momIncomeChangePct: number | null;
  momExpenseChangePct: number | null;
  momNetSavingsChange: number | null;
}

async function aggregateTotalsForRange(
  userId: Types.ObjectId,
  start: Date,
  end: Date
): Promise<PeriodTotals> {
  const rows = await Transaction.aggregate<{
    _id: TransactionType;
    total: number;
    count: number;
  }>([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(String(userId)),
        date: { $gte: start, $lte: end },
      },
    },
    {
      $group: {
        _id: '$type',
        total: { $sum: '$amount' },
        count: { $sum: 1 },
      },
    },
  ]);

  let totalIncome = 0;
  let totalExpense = 0;
  let transactionCount = 0;

  for (const row of rows) {
    transactionCount += row.count;
    if (row._id === 'income') totalIncome = roundMoney(row.total);
    if (row._id === 'expense') totalExpense = roundMoney(row.total);
  }

  const netSavings = roundMoney(totalIncome - totalExpense);
  const savingsRate =
    totalIncome > 0
      ? Math.round((netSavings / totalIncome) * 1000) / 10
      : 0;

  return {
    totalIncome,
    totalExpense,
    netSavings,
    savingsRate,
    transactionCount,
  };
}

export async function getCategoryDistribution({
  userId,
  startDate,
  endDate,
  type = 'expense',
}: {
  userId: Types.ObjectId;
  startDate: Date;
  endDate: Date;
  type?: TransactionType;
}): Promise<{
  type: TransactionType;
  grandTotal: number;
  items: CategoryDistributionItem[];
}> {
  const rows = await Transaction.aggregate<{
    _id: Types.ObjectId;
    total: number;
    count: number;
    name?: string;
    icon?: string;
    color?: string;
  }>([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(String(userId)),
        type,
        date: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: '$categoryId',
        total: { $sum: '$amount' },
        count: { $sum: 1 },
      },
    },
    {
      $lookup: {
        from: 'categories',
        localField: '_id',
        foreignField: '_id',
        as: 'category',
      },
    },
    {
      $unwind: {
        path: '$category',
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $project: {
        _id: 1,
        total: 1,
        count: 1,
        name: '$category.name',
        icon: '$category.icon',
        color: '$category.color',
      },
    },
    { $sort: { total: -1 } },
  ]);

  const grandTotal = roundMoney(
    rows.reduce((sum, row) => sum + roundMoney(row.total), 0)
  );

  const items: CategoryDistributionItem[] = rows.map((row) => {
    const total = roundMoney(row.total);
    const percentage =
      grandTotal > 0 ? Math.round((total / grandTotal) * 1000) / 10 : 0;

    return {
      categoryId: String(row._id),
      name: row.name || 'Uncategorized',
      icon: row.icon || 'tag',
      color: row.color || '#64748b',
      total,
      count: row.count,
      percentage,
    };
  });

  return { type, grandTotal, items };
}

export async function getFinancialOverview({
  userId,
  month,
  year,
}: {
  userId: Types.ObjectId;
  month: number;
  year: number;
}) {
  const { start: monthStart, end: monthEnd } = getUtcMonthRange(month, year);
  const yearStart = new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0));
  const yearEnd = new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999));

  const [monthlySummary, yearlySummary, expenseDist, monthBudgets] =
    await Promise.all([
      aggregateTotalsForRange(userId, monthStart, monthEnd),
      aggregateTotalsForRange(userId, yearStart, yearEnd),
      getCategoryDistribution({
        userId,
        startDate: monthStart,
        endDate: monthEnd,
        type: 'expense',
      }),
      Budget.find({ userId, month, year, isActive: true }).populate(
        'categoryId',
        'name icon color'
      ),
    ]);

  const enrichedBudgets = await enrichBudgetsWithProgress(userId, monthBudgets);

  return {
    period: {
      month,
      year,
      label: formatMonthLabel(month, year),
    },
    monthlySummary,
    yearlySummary,
    topExpenseCategories: expenseDist.items.slice(0, 5),
    budgets: enrichedBudgets,
  };
}

function calcPctDelta(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export async function getMonthlyTrends({
  userId,
  year,
  months = 6,
}: {
  userId: Types.ObjectId;
  year?: number;
  months?: number;
}): Promise<MonthlyTrendItem[]> {
  const bucketList: Array<{ year: number; month: number }> = [];

  if (year) {
    for (let m = 1; m <= 12; m += 1) {
      bucketList.push({ year, month: m });
    }
  } else {
    const now = new Date();
    const currentYear = now.getUTCFullYear();
    const currentMonth = now.getUTCMonth(); // 0-based
    for (let offset = months - 1; offset >= 0; offset -= 1) {
      const d = new Date(Date.UTC(currentYear, currentMonth - offset, 1));
      bucketList.push({
        year: d.getUTCFullYear(),
        month: d.getUTCMonth() + 1,
      });
    }
  }

  const first = bucketList[0];
  const last = bucketList[bucketList.length - 1];
  const rangeStart = getUtcMonthRange(first.month, first.year).start;
  const rangeEnd = getUtcMonthRange(last.month, last.year).end;

  const rows = await Transaction.aggregate<{
    _id: { year: number; month: number; type: TransactionType };
    total: number;
    count: number;
  }>([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(String(userId)),
        date: { $gte: rangeStart, $lte: rangeEnd },
      },
    },
    {
      $group: {
        _id: {
          year: { $year: { date: '$date', timezone: 'UTC' } },
          month: { $month: { date: '$date', timezone: 'UTC' } },
          type: '$type',
        },
        total: { $sum: '$amount' },
        count: { $sum: 1 },
      },
    },
  ]);

  const map = new Map<
    string,
    { income: number; expense: number; count: number }
  >();

  for (const row of rows) {
    const key = `${row._id.year}-${row._id.month}`;
    const entry = map.get(key) || { income: 0, expense: 0, count: 0 };
    entry.count += row.count;
    if (row._id.type === 'income') entry.income = roundMoney(row.total);
    if (row._id.type === 'expense') entry.expense = roundMoney(row.total);
    map.set(key, entry);
  }

  const results: MonthlyTrendItem[] = [];

  for (let i = 0; i < bucketList.length; i += 1) {
    const { year: y, month: m } = bucketList[i];
    const data = map.get(`${y}-${m}`) || { income: 0, expense: 0, count: 0 };
    const netSavings = roundMoney(data.income - data.expense);
    const prev = i > 0 ? results[i - 1] : null;

    results.push({
      year: y,
      month: m,
      label: formatMonthLabel(m, y),
      totalIncome: data.income,
      totalExpense: data.expense,
      netSavings,
      transactionCount: data.count,
      momIncomeChangePct: prev ? calcPctDelta(data.income, prev.totalIncome) : null,
      momExpenseChangePct: prev
        ? calcPctDelta(data.expense, prev.totalExpense)
        : null,
      momNetSavingsChange: prev
        ? roundMoney(netSavings - prev.netSavings)
        : null,
    });
  }

  return results;
}
