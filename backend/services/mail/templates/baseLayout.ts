export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface BaseLayoutInput {
  title: string;
  previewText?: string;
  bodyHtml: string;
}

/**
 * Shared responsive HTML wrapper for all transactional and notification emails.
 */
export function renderBaseLayout({
  title,
  previewText,
  bodyHtml,
}: BaseLayoutInput): string {
  const safeTitle = escapeHtml(title);
  const safePreview = escapeHtml(previewText || title);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f6f9;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
  <span style="display:none;max-height:0;overflow:hidden;">${safePreview}</span>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:8px;overflow:hidden;border:1px solid #e5e7eb;">
          <tr>
            <td style="background:#0f172a;color:#ffffff;padding:20px 24px;">
              <h1 style="margin:0;font-size:18px;font-weight:700;">AI Personal Finance Manager</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;font-size:15px;line-height:1.6;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background:#f9fafb;padding:16px 24px;font-size:12px;color:#6b7280;border-top:1px solid #e5e7eb;">
              This is an automated message from AI Personal Finance Manager. Do not share your verification codes or reset links with anyone.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
