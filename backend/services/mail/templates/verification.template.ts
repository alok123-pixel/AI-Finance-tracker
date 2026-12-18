import { escapeHtml, renderBaseLayout } from './baseLayout.js';

export interface VerificationEmailInput {
  name: string;
  otp: string;
  verifyUrl: string;
  expiresInMinutes?: number;
}

export interface RenderedEmailContent {
  subject: string;
  html: string;
  text: string;
}

export function buildVerificationEmail({
  name,
  otp,
  verifyUrl,
  expiresInMinutes = 15,
}: VerificationEmailInput): RenderedEmailContent {
  const safeName = escapeHtml(name);
  const safeOtp = escapeHtml(otp);
  const safeUrl = escapeHtml(verifyUrl);

  const html = renderBaseLayout({
    title: 'Verify Your Email Address',
    previewText: `Your verification code is ${otp}`,
    bodyHtml: `
      <p style="margin-top:0;">Hi ${safeName},</p>
      <p>Welcome to <strong>AI Personal Finance Manager</strong>. Please verify your email address using either the OTP code or the verification button below:</p>
      <div style="margin:20px 0;padding:16px;background:#f3f4f6;border-radius:6px;text-align:center;">
        <div style="font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#6b7280;">One-Time Verification Code</div>
        <div style="font-size:28px;font-weight:700;letter-spacing:6px;color:#0f172a;margin-top:6px;">${safeOtp}</div>
      </div>
      <p style="text-align:center;margin:24px 0;">
        <a href="${safeUrl}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:6px;font-weight:600;">
          Verify Email
        </a>
      </p>
      <p style="font-size:13px;color:#6b7280;">This code and link will expire in ${expiresInMinutes} minutes. If you did not create an account, you can safely ignore this email.</p>
    `,
  });

  return {
    subject: 'Verify your AI Personal Finance Manager account',
    html,
    text: `Hi ${name},\n\nYour verification OTP is: ${otp}\nOr verify via link: ${verifyUrl}\nThis expires in ${expiresInMinutes} minutes.`,
  };
}
