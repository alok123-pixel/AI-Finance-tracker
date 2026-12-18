import type { Request, Response } from 'express';
import type { Types } from 'mongoose';
import {
  getCategoryDistribution,
  getFinancialOverview,
  getMonthlyTrends,
} from '../services/analytics.service.js';
import { getUtcMonthRange } from '../services/budget.service.js';
import { sendMonthlySummaryEmail } from '../services/mail/mail.service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { parseRangeBoundary } from '../utils/transactionQuery.js';
import type {
  DistributionQuery,
  OverviewQuery,
  SendMonthlySummaryInput,
  TrendsQuery,
} from '../validators/analytics.validator.js';

function getCurrentMonthYear(): { month: number; year: number } {
  const now = new Date();
  return {
    month: now.getUTCMonth() + 1,
    year: now.getUTCFullYear(),
  };
}

export const getOverview = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!._id as Types.ObjectId;
  const query = (req.validated?.query || {}) as OverviewQuery;
  const current = getCurrentMonthYear();

  const month = query.month ?? current.month;
  const year = query.year ?? current.year;

  const overview = await getFinancialOverview({ userId, month, year });

  res.status(200).json({
    success: true,
    data: overview,
  });
});

export const getDistribution = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!._id as Types.ObjectId;
  const query = req.validated?.query as DistributionQuery;
  const current = getCurrentMonthYear();

  let startDate: Date;
  let endDate: Date;

  if (query.startDate || query.endDate) {
    startDate = query.startDate
      ? parseRangeBoundary(query.startDate, false)
      : new Date(Date.UTC(current.year, 0, 1));
    endDate = query.endDate
      ? parseRangeBoundary(query.endDate, true)
      : new Date();
    if (startDate > endDate) {
      throw new AppError('startDate cannot be after endDate', 400);
    }
  } else {
    const month = query.month ?? current.month;
    const year = query.year ?? current.year;
    const range = getUtcMonthRange(month, year);
    startDate = range.start;
    endDate = range.end;
  }

  const distribution = await getCategoryDistribution({
    userId,
    startDate,
    endDate,
    type: query.type,
  });

  res.status(200).json({
    success: true,
    data: {
      startDate,
      endDate,
      ...distribution,
    },
  });
});

export const getTrends = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!._id as Types.ObjectId;
  const query = req.validated?.query as TrendsQuery;

  const trends = await getMonthlyTrends({
    userId,
    year: query.year,
    months: query.months,
  });

  res.status(200).json({
    success: true,
    data: { trends },
  });
});

export const sendMyMonthlySummary = asyncHandler(
  async (req: Request, res: Response) => {
    const user = req.user!;
    const userId = user._id as Types.ObjectId;
    const body = (req.body || {}) as SendMonthlySummaryInput;
    const current = getCurrentMonthYear();

    const month = body.month ?? current.month;
    const year = body.year ?? current.year;

    const overview = await getFinancialOverview({ userId, month, year });

    const emailResult = await sendMonthlySummaryEmail({
      user,
      monthLabel: overview.period.label,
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

    res.status(200).json({
      success: true,
      message: emailResult.sent
        ? `Monthly summary email sent for ${overview.period.label}`
        : 'Monthly summary generated, but email delivery failed or SMTP is not configured.',
      data: {
        emailSent: emailResult.sent,
        logId: emailResult.logId,
        period: overview.period,
        summary: overview.monthlySummary,
      },
    });
  }
);
