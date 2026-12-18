import { escapeHtml, renderBaseLayout } from './baseLayout.js';
import type { RenderedEmailContent } from './verification.template.js';

export interface PasswordResetEmailInput {
  name: string;
  resetUrl: string;
  expiresInMinutes?: number;
}

export function buildPasswordResetEmail({
  name,
  resetUrl,
  expiresInMinutes = 15,
}: PasswordResetEmailInput): RenderedEmailContent {
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(resetUrl);

  const html = renderBaseLayout({
    title: 'Reset Your Password',
    previewText: 'Password reset instructions for your account',
    bodyHtml: `
      <p style="margin-top:0;">Hi ${safeName},</p>
      <p>We received a request to reset your password. Click the button below to choose a new password:</p>
      <p style="text-align:center;margin:24px 0;">
        <a href="${safeUrl}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:6px;font-weight:600;">
          Reset Password
        </a>
      </p>
      <p style="font-size:13px;color:#6b7280;">If the button does not work, copy and paste this link into your browser:<br/><span style="word-break:break-all;">${safeUrl}</span></p>
      <p style="font-size:13px;color:#6b7280;">This link expires in ${expiresInMinutes} minutes. If you did not request a password reset, please ignore this email.</p>
    `,
  });

  return {
    subject: 'Reset your AI Personal Finance Manager password',
    html,
    text: `Hi ${name},\n\nReset your password using this link: ${resetUrl}\nThis link expires in ${expiresInMinutes} minutes.`,
  };
}
