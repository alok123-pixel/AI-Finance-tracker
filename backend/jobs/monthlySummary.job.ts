import type { Types } from 'mongoose';
import cron, { type ScheduledTask } from 'node-cron';
import EmailLog from '../models/EmailLog.model.js';
import User from '../models/User.model.js';
import { getFinancialOverview } from '../services/analytics.service.js';
import { formatMonthLabel } from '../services/budget.service.js';
import { sendMonthlySummaryEmail } from '../services/mail/mail.service.js';

let monthlySummaryTask: ScheduledTask | null = null;
let isMonthlyRunning = false;

export function getPreviousUtcMonth(now = new Date()): {
  month: number;
  year: number;
} {
  const prev = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)
  );
  return {
    month: prev.getUTCMonth() + 1,
    year: prev.getUTCFullYear(),
  };
}

export async function runMonthlySummaryJobTick(now = new Date()): Promise<{
  sentCount: number;
  skippedCount: number;
}> {
  if (isMonthlyRunning) {
    return { sentCount: 0, skippedCount: 0 };
  }

  isMonthlyRunning = true;
  let sentCount = 0;
  let skippedCount = 0;

  try {
    const { month, year } = getPreviousUtcMonth(now);
    const monthLabel = formatMonthLabel(month, year);
    const expectedSubject = `Your Monthly Financial Summary — ${monthLabel}`;

    const users = await User.find({
      status: 'active',
      isEmailVerified: true,
      'notificationPrefs.emailMonthlySummary': { $ne: false },
    }).select('_id name email currency notificationPrefs');

    for (const user of users) {
      // Deduplicate: skip if a monthly summary for this month was already sent to this user
      const alreadySent = await EmailLog.exists({
        userId: user._id,
        templateName: 'monthly_financial_summary',
        subject: expectedSubject,
        status: 'sent',
      });

      if (alreadySent) {
        skippedCount += 1;
        continue;
      }

      const overview = await getFinancialOverview({
        userId: user._id as Types.ObjectId,
        month,
        year,
      });

      const res = await sendMonthlySummaryEmail({
        user,
        monthLabel,
        totalIncome: overview.monthlySummary.totalIncome,
        totalExpense: overview.monthlySummary.totalExpense,
        netSavings: overview.monthlySummary.netSavings,
        savingsRate: overview.monthlySummary.savingsRate,
        topCategories: overview.topExpenseCategories.map((c) => ({
          name: c.name,
          total: c.total,
          percentage: c.percentage,
        })),
      });

      if (res.sent) sentCount += 1;
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[CRON:monthlySummary] Failed tick:', message);
  } finally {
    isMonthlyRunning = false;
  }

  return { sentCount, skippedCount };
}

export function startMonthlySummaryJob(): void {
  if (!monthlySummaryTask) {
    // Runs on the 1st of every month at 08:00 UTC
    monthlySummaryTask = cron.schedule(
      '0 8 1 * *',
      () => {
        void runMonthlySummaryJobTick();
      },
      { timezone: 'UTC' }
    );
  }
}

export function stopMonthlySummaryJob(): void {
  if (monthlySummaryTask) {
    monthlySummaryTask.stop();
    monthlySummaryTask = null;
  }
}
