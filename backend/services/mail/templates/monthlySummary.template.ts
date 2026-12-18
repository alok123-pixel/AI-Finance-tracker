import { escapeHtml, renderBaseLayout } from './baseLayout.js';
import type { RenderedEmailContent } from './verification.template.js';

export interface MonthlySummaryEmailInput {
  name: string;
  monthLabel: string;
  currency: string;
  totalIncome: number;
  totalExpense: number;
  netSavings: number;
  savingsRate: number;
  topCategories: Array<{
    name: string;
    total: number;
    percentage: number;
  }>;
}

export function buildMonthlySummaryEmail({
  name,
  monthLabel,
  currency,
  totalIncome,
  totalExpense,
  netSavings,
  savingsRate,
  topCategories,
}: MonthlySummaryEmailInput): RenderedEmailContent {
  const safeName = escapeHtml(name);
  const safeMonth = escapeHtml(monthLabel);
  const safeCurrency = escapeHtml(currency);

  const categoryRowsHtml =
    topCategories.length === 0
      ? `<tr><td colspan="3" style="padding:8px;color:#6b7280;">No expenses recorded for this month.</td></tr>`
      : topCategories
          .map(
            (cat) => `
          <tr>
            <td style="padding:6px 8px;border-bottom:1px solid #e5e7eb;">${escapeHtml(cat.name)}</td>
            <td align="right" style="padding:6px 8px;border-bottom:1px solid #e5e7eb;">${safeCurrency} ${cat.total.toFixed(2)}</td>
            <td align="right" style="padding:6px 8px;border-bottom:1px solid #e5e7eb;color:#64748b;">${cat.percentage.toFixed(1)}%</td>
          </tr>`
          )
          .join('');

  const html = renderBaseLayout({
    title: `Monthly Financial Summary — ${monthLabel}`,
    previewText: `${monthLabel} summary: Income ${currency} ${totalIncome.toFixed(2)}, Expense ${currency} ${totalExpense.toFixed(2)}`,
    bodyHtml: `
      <p style="margin-top:0;">Hi ${safeName},</p>
      <p>Here is your financial summary for <strong>${safeMonth}</strong>:</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="margin:14px 0;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;font-size:14px;">
        <tr>
          <td style="color:#64748b;">Total Income</td>
          <td align="right" style="font-weight:700;color:#059669;">${safeCurrency} ${totalIncome.toFixed(2)}</td>
        </tr>
        <tr>
          <td style="color:#64748b;">Total Expense</td>
          <td align="right" style="font-weight:700;color:#dc2626;">${safeCurrency} ${totalExpense.toFixed(2)}</td>
        </tr>
        <tr>
          <td style="color:#64748b;">Net Savings</td>
          <td align="right" style="font-weight:700;color:#0f172a;">${safeCurrency} ${netSavings.toFixed(2)} (${savingsRate.toFixed(1)}%)</td>
        </tr>
      </table>
      <h3 style="font-size:14px;margin:18px 0 8px 0;color:#0f172a;">Top Expense Categories</h3>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:13px;border-collapse:collapse;">
        <thead>
          <tr style="background:#f1f5f9;">
            <th align="left" style="padding:7px 8px;">Category</th>
            <th align="right" style="padding:7px 8px;">Amount</th>
            <th align="right" style="padding:7px 8px;">Share</th>
          </tr>
        </thead>
        <tbody>
          ${categoryRowsHtml}
        </tbody>
      </table>
    `,
  });

  return {
    subject: `Your Monthly Financial Summary — ${monthLabel}`,
    html,
    text: `Hi ${name},\n\n${monthLabel} Financial Summary:\nIncome: ${currency} ${totalIncome.toFixed(2)}\nExpense: ${currency} ${totalExpense.toFixed(2)}\nNet Savings: ${currency} ${netSavings.toFixed(2)} (${savingsRate.toFixed(1)}%)`,
  };
}
