import {
  computeNextRunDate,
  getRecurringPeriodKey,
} from '../../services/recurring.service.js';

describe('Recurring Schedule Math (services/recurring.service.ts)', () => {
  it('generates deterministic UTC period keys for idempotency', () => {
    const sample = new Date('2026-12-23T09:15:00.000Z'); // Wednesday

    expect(getRecurringPeriodKey(sample, 'daily')).toBe('2026-12-23');
    expect(getRecurringPeriodKey(sample, 'weekly')).toBe('W:2026-12-21'); // Monday of same week
    expect(getRecurringPeriodKey(sample, 'monthly')).toBe('2026-12');
    expect(getRecurringPeriodKey(sample, 'yearly')).toBe('2026');
  });

  it('advances daily and weekly run dates accurately in UTC', () => {
    const start = new Date('2026-03-31T08:00:00.000Z');

    expect(computeNextRunDate(start, 'daily').toISOString()).toBe(
      '2026-04-01T08:00:00.000Z'
    );
    expect(computeNextRunDate(start, 'weekly').toISOString()).toBe(
      '2026-04-07T08:00:00.000Z'
    );
  });

  it('clamps month-end days cleanly when advancing monthly or yearly', () => {
    // Jan 31 -> Feb 28 (non-leap year 2026)
    const jan31 = new Date('2026-01-31T10:30:00.000Z');
    expect(computeNextRunDate(jan31, 'monthly').toISOString()).toBe(
      '2026-02-28T10:30:00.000Z'
    );

    // Leap-day Feb 29, 2024 -> Feb 28, 2025
    const leapDay = new Date('2024-02-29T12:00:00.000Z');
    expect(computeNextRunDate(leapDay, 'yearly').toISOString()).toBe(
      '2025-02-28T12:00:00.000Z'
    );
  });
});
