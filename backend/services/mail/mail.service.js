import nodemailer from 'nodemailer';
import EmailLog from '../../models/EmailLog.model.js';
import { buildPasswordResetEmail } from './templates/passwordReset.template.js';
import { buildVerificationEmail } from './templates/verification.template.js';

let cachedTransporter = null;

function getSmtpConfig() {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT );
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const from = process.env.SMTP_FROM?.trim();

  return { host, port, user, pass, from };
}

function getTransporter() {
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

function sanitizeErrorMessage(err) {
  const msg = String(err?.message || 'Unknown mail provider error');
  const { user, pass } = getSmtpConfig();
  let safe = msg;
  if (pass) safe = safe.replaceAll(pass, '[REDACTED]');
  if (user) safe = safe.replaceAll(user, '[REDACTED]');
  return safe.slice(0, 480);
}

/**
 * Reusable email sender that persists delivery attempts in EmailLog
 * and handles provider/configuration failures safely without leaking secrets.
 */
export async function sendEmail({ userId, to, subject, html, text, templateName }) {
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
    return { sent: false, logId: logEntry._id, error: reason };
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

    return { sent: true, logId: logEntry._id, messageId: info.messageId };
  } catch (err) {
    const safeMessage = sanitizeErrorMessage(err);
    await EmailLog.findByIdAndUpdate(logEntry._id, {
      status: 'failed',
      errorMessage: safeMessage,
    });
    console.error(`[MAIL] Failed to send template "${templateName}": ${safeMessage}`);
    return { sent: false, logId: logEntry._id, error: safeMessage };
  }
}

export async function sendVerificationEmail({ user, otp, verifyUrl }) {
  const content = buildVerificationEmail({
    name: user.name,
    otp,
    verifyUrl,
  });

  return sendEmail({
    userId: user._id,
    to: user.email,
    templateName: 'account_verification',
    ...content,
  });
}

export async function sendPasswordResetEmail({ user, resetUrl }) {
  const content = buildPasswordResetEmail({
    name: user.name,
    resetUrl,
  });

  return sendEmail({
    userId: user._id,
    to: user.email,
    templateName: 'password_reset',
    ...content,
  });
}
