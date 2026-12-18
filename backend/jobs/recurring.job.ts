import cron, { type ScheduledTask } from 'node-cron';
import { processDueRecurringRules } from '../services/recurring.service.js';

let recurringTask: ScheduledTask | null = null;
let isRunning = false;

export async function runRecurringJobTick(): Promise<void> {
  if (isRunning) {
    return;
  }

  isRunning = true;
  try {
    const result = await processDueRecurringRules();
    if (result.createdTransactions > 0 || result.deduplicatedSkips > 0) {
      console.log(
        `[CRON:recurring] processed=${result.processedRules} created=${result.createdTransactions} skipped=${result.deduplicatedSkips}`
      );
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[CRON:recurring] Failed tick:', message);
  } finally {
    isRunning = false;
  }
}

export function startScheduledJobs(): void {
  if (!recurringTask) {
    // Runs every 15 minutes to execute due recurring transactions
    recurringTask = cron.schedule('*/15 * * * *', () => {
      void runRecurringJobTick();
    });
  }
}

export function stopScheduledJobs(): void {
  if (recurringTask) {
    recurringTask.stop();
    recurringTask = null;
  }
}
