import type { Types } from 'mongoose';
import nodemailer, { type Transporter } from 'nodemailer';
import EmailLog from '../../models/EmailLog.model.js';
import type { IUserDocument } from '../../models/User.model.js';
import { buildAnnouncementEmail } from './templates/announcement.template.js';
import { buildBudgetAlertEmail } from './templates/budgetAlert.template.js';
import { buildMonthlySummaryEmail } from './templates/monthlySummary.template.js';
import { buildPasswordResetEmail } from './templates/passwordReset.template.js';
import { buildVerificationEmail } from './templates/verification.template.js';

let cachedTransporter: Transporter | null = null;

interface SmtpConfig {
  host?: string;
  port: number;
  user?: string;
  pass?: string;
  from?: string;
}

export interface SendEmailInput {
  userId?: Types.ObjectId | string;
  to: string;
  subject: string;
  html: string;
  text?: string;
  templateName: string;
}

export interface SendEmailResult {
  sent: boolean;
  logId: Types.ObjectId;
  messageId?: string;
  error?: string;
}

function getSmtpConfig(): SmtpConfig {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const rawFrom = process.env.SMTP_FROM?.trim();

  // Never send from placeholder example.com when an authenticated SMTP_USER exists
  const isPlaceholderFrom = !rawFrom || rawFrom.toLowerCase().includes('example.com');
  const from = isPlaceholderFrom && user ? `"AI Finance Tracker" <${user}>` : rawFrom;

  return { host, port, user, pass, from };
}

function getTransporter(): Transporter | null {
  const { host, port, user, pass } = getSmtpConfig();
  if (!host || !user || !pass) {
    return null;
  }

  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
  }

  return cachedTransporter;
}

function sanitizeErrorMessage(err: unknown): string {
  const rawMsg = err instanceof Error ? err.message : 'Unknown mail provider error';
  const { user, pass } = getSmtpConfig();
  let safe = rawMsg;
  if (pass) safe = safe.replaceAll(pass, '[REDACTED]');
  if (user) safe = safe.replaceAll(user, '[REDACTED]');
  return safe.slice(0, 480);
}

/**
 * Reusable email sender that persists delivery attempts in EmailLog
 * and handles provider/configuration failures safely without leaking secrets.
 */
export async function sendEmail({
  userId,
  to,
  subject,
  html,
  text,
  templateName,
}: SendEmailInput): Promise<SendEmailResult> {
  const { from } = getSmtpConfig();

  const logEntry = await EmailLog.create({
    userId,
    to,
    subject,
    templateName,
    status: 'pending',
    attempts: 1,
  });

  const transporter = getTransporter();
  if (!transporter) {
    const reason = 'SMTP credentials are not configured';
    await EmailLog.findByIdAndUpdate(logEntry._id, {
      status: 'failed',
      errorMessage: reason,
    });
    console.warn(`[MAIL] Delivery skipped for template "${templateName}": ${reason}`);
    return { sent: false, logId: logEntry._id as Types.ObjectId, error: reason };
  }

  try {
    const info = await transporter.sendMail({
      from,
      to,
      subject,
      html,
      text,
    });

    await EmailLog.findByIdAndUpdate(logEntry._id, {
      status: 'sent',
      providerMessageId: info.messageId,
      sentAt: new Date(),
    });

    return {
      sent: true,
      logId: logEntry._id as Types.ObjectId,
      messageId: info.messageId,
    };
  } catch (err) {
    const safeMessage = sanitizeErrorMessage(err);
    await EmailLog.findByIdAndUpdate(logEntry._id, {
      status: 'failed',
      errorMessage: safeMessage,
    });
    console.error(`[MAIL] Failed to send template "${templateName}": ${safeMessage}`);
    return { sent: false, logId: logEntry._id as Types.ObjectId, error: safeMessage };
  }
}

export async function sendVerificationEmail({
  user,
  otp,
  verifyUrl,
}: {
  user: Pick<IUserDocument, '_id' | 'name' | 'email'>;
  otp: string;
  verifyUrl: string;
}): Promise<SendEmailResult> {
  const content = buildVerificationEmail({
    name: user.name,
    otp,
    verifyUrl,
  });

  return sendEmail({
    userId: user._id as Types.ObjectId,
    to: user.email,
    templateName: 'account_verification',
    ...content,
  });
}

export async function sendPasswordResetEmail({
  user,
  resetUrl,
}: {
  user: Pick<IUserDocument, '_id' | 'name' | 'email'>;
  resetUrl: string;
}): Promise<SendEmailResult> {
  const content = buildPasswordResetEmail({
    name: user.name,
    resetUrl,
  });

  return sendEmail({
    userId: user._id as Types.ObjectId,
    to: user.email,
    templateName: 'password_reset',
    ...content,
  });
}

export async function sendBudgetAlertEmail({
  user,
  budgetLabel,
  monthLabel,
  threshold,
  spentAmount,
  limitAmount,
  percentageUsed,
}: {
  user: Pick<IUserDocument, '_id' | 'name' | 'email' | 'currency'>;
  budgetLabel: string;
  monthLabel: string;
  threshold: number;
  spentAmount: number;
  limitAmount: number;
  percentageUsed: number;
}): Promise<SendEmailResult> {
  const content = buildBudgetAlertEmail({
    name: user.name,
    budgetLabel,
    monthLabel,
    threshold,
    spentAmount,
    limitAmount,
    percentageUsed,
    currency: user.currency || 'USD',
  });

  return sendEmail({
    userId: user._id as Types.ObjectId,
    to: user.email,
    templateName: 'budget_threshold_alert',
    ...content,
  });
}

export async function sendMonthlySummaryEmail({
  user,
  monthLabel,
  totalIncome,
  totalExpense,
  netSavings,
  savingsRate,
  topCategories,
}: {
  user: Pick<IUserDocument, '_id' | 'name' | 'email' | 'currency'>;
  monthLabel: string;
  totalIncome: number;
  totalExpense: number;
  netSavings: number;
  savingsRate: number;
  topCategories: Array<{ name: string; total: number; percentage: number }>;
}): Promise<SendEmailResult> {
  const content = buildMonthlySummaryEmail({
    name: user.name,
    monthLabel,
    currency: user.currency || 'USD',
    totalIncome,
    totalExpense,
    netSavings,
    savingsRate,
    topCategories,
  });

  return sendEmail({
    userId: user._id as Types.ObjectId,
    to: user.email,
    templateName: 'monthly_financial_summary',
    ...content,
  });
}

export async function sendPlatformAnnouncementEmail({
  user,
  title,
  message,
}: {
  user: Pick<IUserDocument, '_id' | 'name' | 'email'>;
  title: string;
  message: string;
}): Promise<SendEmailResult> {
  const content = buildAnnouncementEmail({
    name: user.name,
    title,
    message,
  });

  return sendEmail({
    userId: user._id as Types.ObjectId,
    to: user.email,
    templateName: 'platform_announcement',
    ...content,
  });
}
