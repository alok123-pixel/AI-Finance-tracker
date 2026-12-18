import { escapeHtml, renderBaseLayout } from './baseLayout.js';
import type { RenderedEmailContent } from './verification.template.js';

export interface BudgetAlertEmailInput {
  name: string;
  budgetLabel: string;
  monthLabel: string;
  threshold: number;
  spentAmount: number;
  limitAmount: number;
  percentageUsed: number;
  currency: string;
}

export function buildBudgetAlertEmail({
  name,
  budgetLabel,
  monthLabel,
  threshold,
  spentAmount,
  limitAmount,
  percentageUsed,
  currency,
}: BudgetAlertEmailInput): RenderedEmailContent {
  const safeName = escapeHtml(name);
  const safeLabel = escapeHtml(budgetLabel);
  const safeMonth = escapeHtml(monthLabel);
  const safeCurrency = escapeHtml(currency);
  const isExceeded = percentageUsed >= 100;
  const badgeBg = isExceeded ? '#fee2e2' : '#fef3c7';
  const badgeColor = isExceeded ? '#991b1b' : '#92400e';

  const html = renderBaseLayout({
    title: 'Budget Threshold Alert',
    previewText: `${budgetLabel} reached ${percentageUsed.toFixed(1)}% of your monthly budget`,
    bodyHtml: `
      <p style="margin-top:0;">Hi ${safeName},</p>
      <p>Your spending for <strong>${safeLabel}</strong> (${safeMonth}) has reached your <strong>${threshold}%</strong> budget alert threshold.</p>
      <div style="margin:18px 0;padding:16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;">
        <div style="display:inline-block;padding:3px 10px;border-radius:999px;background:${badgeBg};color:${badgeColor};font-size:12px;font-weight:700;margin-bottom:10px;">
          ${percentageUsed.toFixed(1)}% USED
        </div>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="4" style="font-size:14px;">
          <tr>
            <td style="color:#64748b;">Spent so far:</td>
            <td align="right" style="font-weight:700;color:#0f172a;">${safeCurrency} ${spentAmount.toFixed(2)}</td>
          </tr>
          <tr>
            <td style="color:#64748b;">Monthly budget limit:</td>
            <td align="right" style="font-weight:700;color:#0f172a;">${safeCurrency} ${limitAmount.toFixed(2)}</td>
          </tr>
        </table>
      </div>
      <p style="font-size:13px;color:#6b7280;">You can adjust your budgets or review your transactions anytime in your dashboard.</p>
    `,
  });

  return {
    subject: `Budget Alert: ${budgetLabel} reached ${threshold}% (${monthLabel})`,
    html,
    text: `Hi ${name},\n\nYour ${budgetLabel} spending for ${monthLabel} reached ${percentageUsed.toFixed(1)}% (${currency} ${spentAmount.toFixed(2)} of ${currency} ${limitAmount.toFixed(2)}), crossing your ${threshold}% threshold.`,
  };
}
