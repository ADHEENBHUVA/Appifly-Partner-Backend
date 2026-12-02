/**
 * Decimal-safe monetary utilities.
 * All monetary amounts are stored as integer paise (1 INR = 100 paise).
 */

export function toPaise(amountMajor: number | string): number {
  if (typeof amountMajor === 'number') {
    if (!Number.isFinite(amountMajor)) {
      throw new Error('Amount must be a finite number');
    }
    return Math.round(amountMajor * 100);
  }
  const trimmed = amountMajor.trim().replace(/,/g, '');
  if (!/^-?\d+(\.\d{1,2})?$/.test(trimmed)) {
    throw new Error(`Invalid monetary string: ${amountMajor}`);
  }
  const negative = trimmed.startsWith('-');
  const unsigned = negative ? trimmed.slice(1) : trimmed;
  const [whole, frac = ''] = unsigned.split('.');
  const paise = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  return negative ? -paise : paise;
}

export function fromPaise(paise: number): number {
  return Math.round(paise) / 100;
}

export function formatINR(paise: number): string {
  const rupees = fromPaise(paise);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

/**
 * Allocates an integer paise total across percentages (summing to 100)
 * using largest-remainder method so the sum of shares equals totalPaise exactly.
 */
export function allocateByPercentages(
  totalPaise: number,
  shares: Array<{ id: string; percentage: number }>,
): Array<{ id: string; percentage: number; amountPaise: number }> {
  if (!Number.isInteger(totalPaise)) {
    throw new Error('totalPaise must be an integer');
  }
  const sign = totalPaise < 0 ? -1 : 1;
  const absTotal = Math.abs(totalPaise);

  const raw = shares.map((s, index) => {
    const exact = (absTotal * s.percentage) / 100;
    const floored = Math.floor(exact);
    return {
      index,
      id: s.id,
      percentage: s.percentage,
      floored,
      remainder: exact - floored,
    };
  });

  const allocatedSum = raw.reduce((acc, r) => acc + r.floored, 0);
  let remaining = absTotal - allocatedSum;

  const sortedByRemainder = [...raw].sort((a, b) => b.remainder - a.remainder);
  for (let i = 0; i < sortedByRemainder.length && remaining > 0; i++) {
    sortedByRemainder[i].floored += 1;
    remaining -= 1;
  }

  return raw.map((r) => ({
    id: r.id,
    percentage: r.percentage,
    amountPaise: sign * r.floored,
  }));
}

export function getFinancialYear(dateInput: Date | string): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const month = date.getUTCMonth(); // 0 = Jan, 3 = Apr
  const year = date.getUTCFullYear();
  if (month >= 3) {
    return `${year}-${String(year + 1).slice(-2)}`;
  }
  return `${year - 1}-${String(year).slice(-2)}`;
}
