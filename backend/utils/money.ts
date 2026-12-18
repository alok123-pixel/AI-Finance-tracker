/**
 * Converts a decimal monetary amount to integer cents to avoid floating-point drift.
 */
export function toCents(amount: number): number {
  return Math.round(Number(amount) * 100);
}

export function fromCents(cents: number): number {
  return Math.round(Number(cents)) / 100;
}

export function roundMoney(amount: number): number {
  return fromCents(toCents(amount));
}
