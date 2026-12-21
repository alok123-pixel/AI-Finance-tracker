import type { FilterQuery, Types } from 'mongoose';
import RecurringRule, {
  type IRecurringRuleDocument,
  type RecurringFrequency,
} from '../models/RecurringRule.model.js';
import Transaction from '../models/Transaction.model.js';
import { evaluateBudgetsForTransactions } from './budget.service.js';
import { emitDashboardRefresh } from '../sockets/socket.emitter.js';
import { roundMoney } from '../utils/money.js';

const MAX_OCCURRENCES_PER_TICK = 24;

/**
 * Generates an idempotent period identifier (UTC) for the scheduled occurrence.
 */
export function getRecurringPeriodKey(
  date: Date,
  frequency: RecurringFrequency
): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');

  switch (frequency) {
    case 'daily':
      return `${year}-${month}-${day}`;
    case 'weekly': {
      const utcDay = date.getUTCDay();
      const diffToMonday = utcDay === 0 ? -6 : 1 - utcDay;
      const monday = new Date(
        Date.UTC(year, date.getUTCMonth(), date.getUTCDate() + diffToMonday)
      );
      const mYear = monday.getUTCFullYear();
      const mMonth = String(monday.getUTCMonth() + 1).padStart(2, '0');
      const mDay = String(monday.getUTCDate()).padStart(2, '0');
      return `W:${mYear}-${mMonth}-${mDay}`;
    }
    case 'monthly':
      return `${year}-${month}`;
    case 'yearly':
      return `${year}`;
  }
}

/**
 * Advances a UTC run date by one frequency interval while clamping month-end days cleanly.
 */
export function computeNextRunDate(
  current: Date,
  frequency: RecurringFrequency
): Date {
  const year = current.getUTCFullYear();
  const month = current.getUTCMonth();
  const day = current.getUTCDate();
  const hours = current.getUTCHours();
  const minutes = current.getUTCMinutes();
  const seconds = current.getUTCSeconds();

  if (frequency === 'daily') {
    return new Date(Date.UTC(year, month, day + 1, hours, minutes, seconds));
  }
  if (frequency === 'weekly') {
    return new Date(Date.UTC(year, month, day + 7, hours, minutes, seconds));
  }
  if (frequency === 'monthly') {
    const targetMonth = month + 1;
    const daysInTargetMonth = new Date(Date.UTC(year, targetMonth + 1, 0)).getUTCDate();
    const clampedDay = Math.min(day, daysInTargetMonth);
    return new Date(Date.UTC(year, targetMonth, clampedDay, hours, minutes, seconds));
  }

  // yearly
  const targetYear = year + 1;
  const daysInTargetMonth = new Date(Date.UTC(targetYear, month + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, daysInTargetMonth);
  return new Date(Date.UTC(targetYear, month, clampedDay, hours, minutes, seconds));
}

export interface ProcessRecurringResult {
  processedRules: number;
  createdTransactions: number;
  deduplicatedSkips: number;
}

/**
 * Processes all active due recurring rules safely and idempotently.
 * Retrying after a partial failure will never create duplicate transactions for the same period.
 */
export async function processDueRecurringRules(options?: {
  now?: Date;
  userId?: Types.ObjectId | string;
}): Promise<ProcessRecurringResult> {
  const now = options?.now ?? new Date();
  const filter: FilterQuery<IRecurringRuleDocument> = {
    isActive: true,
    nextRunDate: { $lte: now },
  };

  if (options?.userId) {
    filter.userId = options.userId;
  }

  const dueRules = await RecurringRule.find(filter);

  let processedRules = 0;
  let createdTransactions = 0;
  let deduplicatedSkips = 0;
  const createdByUser = new Map<
    string,
    {
      userId: Types.ObjectId;
      entries: Array<{ date: Date; categoryId: Types.ObjectId; type: 'income' | 'expense' }>;
    }
  >();

  for (const rule of dueRules) {
    processedRules += 1;
    let cursorDate = new Date(rule.nextRunDate);
    let iterations = 0;

    while (
      rule.isActive &&
      cursorDate <= now &&
      iterations < MAX_OCCURRENCES_PER_TICK
    ) {
      if (rule.endDate && cursorDate > rule.endDate) {
        rule.isActive = false;
        break;
      }

      const periodKey = getRecurringPeriodKey(cursorDate, rule.frequency);

      try {
        await Transaction.create({
          userId: rule.userId,
          type: rule.type,
          amount: roundMoney(rule.amount),
          categoryId: rule.categoryId,
          description: rule.description,
          date: cursorDate,
          paymentMethod: rule.paymentMethod,
          notes: rule.notes,
          source: 'recurring',
          recurringRuleId: rule._id,
          recurringPeriodKey: periodKey,
        });
        createdTransactions += 1;
        if (rule.type === 'expense') {
          const uidKey = String(rule.userId);
          const bucket = createdByUser.get(uidKey) || {
            userId: rule.userId,
            entries: [],
          };
          bucket.entries.push({
            date: cursorDate,
            categoryId: rule.categoryId,
            type: rule.type,
          });
          createdByUser.set(uidKey, bucket);
        }
      } catch (err: unknown) {
        const mongoErr = err as { code?: number };
        if (mongoErr?.code === 11000) {
          // Idempotent skip: transaction for (ruleId, periodKey) already exists
          deduplicatedSkips += 1;
        } else {
          throw err;
        }
      }

      rule.lastRunDate = cursorDate;
      rule.lastRunPeriodKey = periodKey;

      const nextDate = computeNextRunDate(cursorDate, rule.frequency);
      rule.nextRunDate = nextDate;
      if (rule.endDate && nextDate > rule.endDate) {
        rule.isActive = false;
      }

      cursorDate = nextDate;
      iterations += 1;
    }

    await rule.save();
  }

  for (const bucket of createdByUser.values()) {
    await evaluateBudgetsForTransactions(bucket.userId, bucket.entries);
    emitDashboardRefresh(String(bucket.userId), 'recurring_processed');
  }

  return { processedRules, createdTransactions, deduplicatedSkips };
}
