import mongoose, { type Types } from 'mongoose';
import Budget, { type IBudgetDocument } from '../models/Budget.model.js';
import BudgetAlertLog from '../models/BudgetAlertLog.model.js';
import Transaction, { type TransactionType } from '../models/Transaction.model.js';
import User from '../models/User.model.js';
import { sendBudgetAlertEmail } from './mail/mail.service.js';
import { emitBudgetThresholdAlert } from '../sockets/socket.emitter.js';
import { recordAuditLog } from '../utils/audit.js';
import { roundMoney } from '../utils/money.js';

export type BudgetStatus = 'on_track' | 'warning' | 'exceeded';

export interface EnrichedBudget {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  categoryId: unknown;
  month: number;
  year: number;
  limitAmount: number;
  alertThresholds: number[];
  isActive: boolean;
  spentAmount: number;
  remainingAmount: number;
  percentageUsed: number;
  status: BudgetStatus;
  triggeredThresholds: number[];
  createdAt: Date;
  updatedAt: Date;
}

export interface TriggeredBudgetAlert {
  budgetId: string;
  categoryId: string | null;
  budgetLabel: string;
  month: number;
  year: number;
  threshold: number;
  spentAmount: number;
  limitAmount: number;
  percentageUsed: number;
  notifiedViaEmail: boolean;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function formatMonthLabel(month: number, year: number): string {
  return `${MONTH_NAMES[month - 1] || `Month ${month}`} ${year}`;
}

export function getUtcMonthRange(month: number, year: number): {
  start: Date;
  end: Date;
} {
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
  return { start, end };
}

function resolveBudgetStatus(
  percentageUsed: number,
  thresholds: number[]
): BudgetStatus {
  if (percentageUsed >= 100) return 'exceeded';
  const lowestThreshold = thresholds.length > 0 ? Math.min(...thresholds) : 80;
  if (percentageUsed >= lowestThreshold) return 'warning';
  return 'on_track';
}

function extractCategoryObjectId(categoryField: unknown): string | null {
  if (!categoryField) return null;
  if (typeof categoryField === 'object' && '_id' in (categoryField as object)) {
    return String((categoryField as { _id: unknown })._id);
  }
  return String(categoryField);
}

function extractCategoryName(categoryField: unknown): string {
  if (
    categoryField &&
    typeof categoryField === 'object' &&
    'name' in (categoryField as object)
  ) {
    return String((categoryField as { name: string }).name);
  }
  return 'Overall Monthly Budget';
}

/**
 * Aggregates expense spending per category and total monthly spend for a given user & month.
 */
async function getMonthlyExpenseBreakdown(
  userId: Types.ObjectId,
  month: number,
  year: number
): Promise<{ totalExpense: number; byCategory: Map<string, number> }> {
  const { start, end } = getUtcMonthRange(month, year);

  const rows = await Transaction.aggregate<{ _id: Types.ObjectId; total: number }>([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(String(userId)),
        type: 'expense',
        date: { $gte: start, $lte: end },
      },
    },
    {
      $group: {
        _id: '$categoryId',
        total: { $sum: '$amount' },
      },
    },
  ]);

  let totalExpense = 0;
  const byCategory = new Map<string, number>();

  for (const row of rows) {
    const rounded = roundMoney(row.total);
    byCategory.set(String(row._id), rounded);
    totalExpense = roundMoney(totalExpense + rounded);
  }

  return { totalExpense, byCategory };
}

/**
 * Enriches Budget documents with authoritative backend-computed spending progress.
 */
export async function enrichBudgetsWithProgress(
  userId: Types.ObjectId,
  budgets: Array<IBudgetDocument | Record<string, unknown>>
): Promise<EnrichedBudget[]> {
  if (budgets.length === 0) return [];

  const monthKeys = new Set<string>();
  const budgetIds: Types.ObjectId[] = [];

  for (const b of budgets) {
    const doc = b as { _id: Types.ObjectId; month: number; year: number };
    monthKeys.add(`${doc.year}-${doc.month}`);
    budgetIds.push(new mongoose.Types.ObjectId(String(doc._id)));
  }

  const spendingByMonth = new Map<
    string,
    { totalExpense: number; byCategory: Map<string, number> }
  >();

  await Promise.all(
    [...monthKeys].map(async (key) => {
      const [yearStr, monthStr] = key.split('-');
      const data = await getMonthlyExpenseBreakdown(
        userId,
        Number(monthStr),
        Number(yearStr)
      );
      spendingByMonth.set(key, data);
    })
  );

  const alertLogs = await BudgetAlertLog.find({
    userId,
    budgetId: { $in: budgetIds },
  })
    .select('budgetId threshold')
    .lean();

  const triggeredMap = new Map<string, number[]>();
  for (const log of alertLogs) {
    const key = String(log.budgetId);
    const list = triggeredMap.get(key) || [];
    list.push(log.threshold);
    triggeredMap.set(key, list);
  }

  return budgets.map((raw) => {
    const b =
      typeof (raw as IBudgetDocument).toObject === 'function'
        ? (raw as IBudgetDocument).toObject()
        : (raw as Record<string, unknown>);

    const month = Number(b.month);
    const year = Number(b.year);
    const limitAmount = roundMoney(Number(b.limitAmount));
    const alertThresholds = Array.isArray(b.alertThresholds)
      ? (b.alertThresholds as number[])
      : [80, 100];

    const monthData = spendingByMonth.get(`${year}-${month}`) || {
      totalExpense: 0,
      byCategory: new Map<string, number>(),
    };

    const categoryIdStr = extractCategoryObjectId(b.categoryId);
    const spentAmount = categoryIdStr
      ? monthData.byCategory.get(categoryIdStr) ?? 0
      : monthData.totalExpense;

    const remainingAmount = roundMoney(limitAmount - spentAmount);
    const percentageUsed =
      limitAmount > 0 ? Math.round((spentAmount / limitAmount) * 1000) / 10 : 0;

    const triggeredThresholds = (triggeredMap.get(String(b._id)) || []).sort(
      (a, c) => a - c
    );

    return {
      ...(b as unknown as Omit<
        EnrichedBudget,
        | 'spentAmount'
        | 'remainingAmount'
        | 'percentageUsed'
        | 'status'
        | 'triggeredThresholds'
      >),
      spentAmount,
      remainingAmount,
      percentageUsed,
      status: resolveBudgetStatus(percentageUsed, alertThresholds),
      triggeredThresholds,
    };
  });
}

/**
 * Evaluates active budgets for a user/month and creates deduplicated threshold alerts.
 */
export async function evaluateBudgetsForUserMonth({
  userId,
  month,
  year,
  categoryIds,
}: {
  userId: Types.ObjectId;
  month: number;
  year: number;
  categoryIds?: Array<Types.ObjectId | string>;
}): Promise<TriggeredBudgetAlert[]> {
  const budgetFilter: Record<string, unknown> = {
    userId,
    month,
    year,
    isActive: true,
  };

  if (categoryIds && categoryIds.length > 0) {
    budgetFilter.$or = [{ categoryId: null }, { categoryId: { $in: categoryIds } }];
  }

  const budgets = await Budget.find(budgetFilter).populate('categoryId', 'name');
  if (budgets.length === 0) return [];

  const { totalExpense, byCategory } = await getMonthlyExpenseBreakdown(
    userId,
    month,
    year
  );

  const user = await User.findById(userId).select(
    '_id name email currency role notificationPrefs status'
  );
  if (!user || user.status !== 'active') return [];

  const triggeredAlerts: TriggeredBudgetAlert[] = [];
  const monthLabel = formatMonthLabel(month, year);

  for (const budget of budgets) {
    const categoryIdStr = extractCategoryObjectId(budget.categoryId);
    const budgetLabel = extractCategoryName(budget.categoryId);
    const spentAmount = categoryIdStr
      ? byCategory.get(categoryIdStr) ?? 0
      : totalExpense;
    const limitAmount = roundMoney(budget.limitAmount);
    const percentageUsed =
      limitAmount > 0 ? Math.round((spentAmount / limitAmount) * 1000) / 10 : 0;

    for (const threshold of budget.alertThresholds) {
      if (percentageUsed < threshold) continue;

      let alertLog;
      try {
        alertLog = await BudgetAlertLog.create({
          userId,
          budgetId: budget._id,
          categoryId: categoryIdStr
            ? new mongoose.Types.ObjectId(categoryIdStr)
            : null,
          month,
          year,
          threshold,
          spentAmount,
          limitAmount,
          percentageUsed,
        });
      } catch (err: unknown) {
        const mongoErr = err as { code?: number };
        if (mongoErr?.code === 11000) {
          // Deduplicated: threshold already triggered for this user/budget/month
          continue;
        }
        throw err;
      }

      let notifiedViaEmail = false;
      if (user.notificationPrefs?.emailBudgetAlerts !== false) {
        const mailResult = await sendBudgetAlertEmail({
          user,
          budgetLabel,
          monthLabel,
          threshold,
          spentAmount,
          limitAmount,
          percentageUsed,
        });
        notifiedViaEmail = mailResult.sent;
        if (notifiedViaEmail) {
          alertLog.notifiedViaEmail = true;
          await alertLog.save();
        }
      }

      await recordAuditLog({
        actorId: userId,
        actorRole: user.role,
        action: 'BUDGET_THRESHOLD_REACHED',
        targetType: 'Budget',
        targetId: budget._id as Types.ObjectId,
        metadata: {
          budgetLabel,
          month,
          year,
          threshold,
          spentAmount,
          limitAmount,
          percentageUsed,
        },
      });

      const alertPayload: TriggeredBudgetAlert = {
        budgetId: String(budget._id),
        categoryId: categoryIdStr,
        budgetLabel,
        month,
        year,
        threshold,
        spentAmount,
        limitAmount,
        percentageUsed,
        notifiedViaEmail,
      };

      if (user.notificationPrefs?.realtimeAlerts !== false) {
        const socketEmitted = emitBudgetThresholdAlert(String(userId), alertPayload);
        if (socketEmitted) {
          alertLog.notifiedViaSocket = true;
        }
      }

      if (alertLog.notifiedViaEmail || alertLog.notifiedViaSocket) {
        await alertLog.save();
      }

      triggeredAlerts.push(alertPayload);
    }
  }

  return triggeredAlerts;
}

/**
 * Convenience helper called after transaction writes (manual, CSV import, recurring)
 * to evaluate all affected (year, month) buckets for expense transactions.
 */
export async function evaluateBudgetsForTransactions(
  userId: Types.ObjectId,
  entries: Array<{
    date: Date;
    categoryId: Types.ObjectId | string;
    type: TransactionType;
  }>
): Promise<TriggeredBudgetAlert[]> {
  const buckets = new Map<
    string,
    { month: number; year: number; categoryIds: Set<string> }
  >();

  for (const entry of entries) {
    if (entry.type !== 'expense') continue;
    const dt = new Date(entry.date);
    const month = dt.getUTCMonth() + 1;
    const year = dt.getUTCFullYear();
    const key = `${year}-${month}`;
    const bucket = buckets.get(key) || {
      month,
      year,
      categoryIds: new Set<string>(),
    };
    const resolvedCategoryId = extractCategoryObjectId(entry.categoryId);
    if (resolvedCategoryId) {
      bucket.categoryIds.add(resolvedCategoryId);
    }
    buckets.set(key, bucket);
  }

  const allAlerts: TriggeredBudgetAlert[] = [];
  for (const bucket of buckets.values()) {
    const alerts = await evaluateBudgetsForUserMonth({
      userId,
      month: bucket.month,
      year: bucket.year,
      categoryIds: [...bucket.categoryIds],
    });
    allAlerts.push(...alerts);
  }

  return allAlerts;
}
