import { escapeHtml, renderBaseLayout } from './baseLayout.js';
import type { RenderedEmailContent } from './verification.template.js';

export interface AnnouncementEmailInput {
  name: string;
  title: string;
  message: string;
}

export function buildAnnouncementEmail({
  name,
  title,
  message,
}: AnnouncementEmailInput): RenderedEmailContent {
  const safeName = escapeHtml(name);
  const safeTitle = escapeHtml(title);
  const safeMessageHtml = escapeHtml(message).replace(/\n/g, '<br/>');

  const html = renderBaseLayout({
    title: `Platform Announcement: ${title}`,
    previewText: title,
    bodyHtml: `
      <p style="margin-top:0;">Hi ${safeName},</p>
      <div style="margin:14px 0;padding:16px;background:#f8fafc;border-left:4px solid #0f766e;border-radius:4px;">
        <h2 style="margin:0 0 8px 0;font-size:16px;color:#0f172a;">${safeTitle}</h2>
        <p style="margin:0;color:#334155;">${safeMessageHtml}</p>
      </div>
      <p style="font-size:13px;color:#6b7280;">Thank you for using AI Personal Finance Manager.</p>
    `,
  });

  return {
    subject: `[Announcement] ${title}`,
    html,
    text: `Hi ${name},\n\n${title}\n\n${message}`,
  };
}
