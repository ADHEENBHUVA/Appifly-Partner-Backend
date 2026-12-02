/**
 * Decimal-safe monetary utilities.
 * All monetary amounts are stored as integer paise (1 INR = 100 paise).
 */
export declare function toPaise(amountMajor: number | string): number;
export declare function fromPaise(paise: number): number;
export declare function formatINR(paise: number): string;
/**
 * Allocates an integer paise total across percentages (summing to 100)
 * using largest-remainder method so the sum of shares equals totalPaise exactly.
 */
export declare function allocateByPercentages(totalPaise: number, shares: Array<{
    id: string;
    percentage: number;
}>): Array<{
    id: string;
    percentage: number;
    amountPaise: number;
}>;
export declare function getFinancialYear(dateInput: Date | string): string;
