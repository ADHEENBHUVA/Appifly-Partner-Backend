export declare const REPORT_TYPES: readonly ["partner-ledger", "partner-deposits", "partner-withdrawals", "partner-capital", "partner-loans", "loan-repayments", "monthly-transactions", "yearly-transactions", "cash-flow", "bank-accounts", "profit-allocation", "pending-approvals", "complete-financial-statement"];
export type ReportType = (typeof REPORT_TYPES)[number];
export interface ReportPayload {
    reportType: ReportType;
    companyName: string;
    reportTitle: string;
    financialYear: string;
    dateRange: string;
    generatedDate: string;
    partnerDetails?: string;
    openingBalancePaise: number;
    closingBalancePaise: number;
    columns: Array<{
        key: string;
        label: string;
        isCurrency?: boolean;
    }>;
    rows: Array<Record<string, string | number>>;
    summaryMetrics: Array<{
        label: string;
        value: string;
    }>;
}
export declare function buildReportData(reportType: ReportType, params: {
    partnerId?: string;
    financialYear?: string;
    startDate?: string;
    endDate?: string;
    month?: string;
    year?: string;
}): Promise<ReportPayload>;
export declare function renderReportPdf(report: ReportPayload): Promise<Buffer>;
export declare function renderReportExcel(report: ReportPayload): Promise<Buffer>;
export declare function renderReportCsv(report: ReportPayload): string;
