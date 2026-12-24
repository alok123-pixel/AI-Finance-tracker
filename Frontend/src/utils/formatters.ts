import { API_BASE_URL } from '../api/client';

export function formatCurrency(amount: number, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number(amount) || 0);
  } catch {
    return `${currency} ${(Number(amount) || 0).toFixed(2)}`;
  }
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return '-';
  const dt = new Date(isoDate);
  if (Number.isNaN(dt.getTime())) return '-';
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatPercent(value: number, decimals = 1): string {
  return `${(Number(value) || 0).toFixed(decimals)}%`;
}

export function resolveMediaUrl(url?: string): string | undefined {
  if (!url) return undefined;
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}
