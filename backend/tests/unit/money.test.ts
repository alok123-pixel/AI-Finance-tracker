import { fromCents, roundMoney, toCents } from '../../utils/money.js';

describe('Money Utilities (utils/money.ts)', () => {
  it('converts decimal currency amounts to exact integer cents', () => {
    expect(toCents(19.99)).toBe(1999);
    expect(toCents(0.1 + 0.2)).toBe(30); // avoids 30.000000000000004 drift
    expect(toCents(1000)).toBe(100000);
  });

  it('converts integer cents back to 2-decimal amounts', () => {
    expect(fromCents(1999)).toBe(19.99);
    expect(fromCents(30)).toBe(0.3);
    expect(fromCents(0)).toBe(0);
  });

  it('rounds floating-point arithmetic cleanly to 2 decimal places', () => {
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
    expect(roundMoney(12.345)).toBe(12.35);
    expect(roundMoney(12.344)).toBe(12.34);
    expect(roundMoney(-45.678)).toBe(-45.68);
  });
});
