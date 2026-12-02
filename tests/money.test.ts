import { describe, expect, it } from 'vitest';
import { allocateByPercentages, fromPaise, getFinancialYear, toPaise } from '../src/utils/money.js';

describe('Monetary and Financial Year Utilities', () => {
  it('converts INR rupees to exact integer paise without floating point drift', () => {
    expect(toPaise(100.1)).toBe(10010);
    expect(toPaise(19.99)).toBe(1999);
    expect(toPaise('1,25,000.75')).toBe(12500075);
    expect(fromPaise(12500075)).toBe(125000.75);
  });

  it('allocates profit/loss across percentages summing exactly to totalPaise', () => {
    const shares = [
      { id: 'p1', percentage: 33.33 },
      { id: 'p2', percentage: 33.33 },
      { id: 'p3', percentage: 33.34 },
    ];
    const result = allocateByPercentages(100003, shares);
    const totalAllocated = result.reduce((s, r) => s + r.amountPaise, 0);
    expect(totalAllocated).toBe(100003);

    const lossResult = allocateByPercentages(-100003, shares);
    expect(lossResult.reduce((s, r) => s + r.amountPaise, 0)).toBe(-100003);
  });

  it('computes Indian April-March financial year accurately', () => {
    expect(getFinancialYear('2026-04-01')).toBe('2026-27');
    expect(getFinancialYear('2027-03-31')).toBe('2026-27');
    expect(getFinancialYear('2026-01-15')).toBe('2025-26');
  });
});
