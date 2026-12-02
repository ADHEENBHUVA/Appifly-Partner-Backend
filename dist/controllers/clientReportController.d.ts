import { Response } from 'express';
export declare const CLIENT_REPORT_TYPES: readonly ["client-payments", "project-payments", "invoice-payments", "outstanding", "advance-payments", "monthly-receipts", "yearly-receipts", "refunds", "gst-invoices", "non-gst-invoices", "payment-methods", "client-ledger"];
export declare const getClientReport: (req: import("express").Request, res: Response, next: import("express").NextFunction) => void;
