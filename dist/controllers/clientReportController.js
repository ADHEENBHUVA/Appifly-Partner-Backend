import { ClientPayment } from '../models/ClientPayment.js';
import { ClientRefund } from '../models/ClientRefund.js';
import { CompanySettings } from '../models/CompanySettings.js';
import { Invoice } from '../models/Invoice.js';
import { Project } from '../models/Project.js';
import { getClientLedgerData, getOutstandingDashboardData } from '../services/clientPaymentService.js';
import { renderReportCsv, renderReportExcel, renderReportPdf, } from '../services/reportService.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { formatINR, fromPaise, getFinancialYear } from '../utils/money.js';
export const CLIENT_REPORT_TYPES = [
    'client-payments',
    'project-payments',
    'invoice-payments',
    'outstanding',
    'advance-payments',
    'monthly-receipts',
    'yearly-receipts',
    'refunds',
    'gst-invoices',
    'non-gst-invoices',
    'payment-methods',
    'client-ledger',
];
export const getClientReport = asyncHandler(async (req, res) => {
    const type = String(req.params.type);
    if (!CLIENT_REPORT_TYPES.includes(type)) {
        throw new AppError(`Unsupported client report type: ${type}`, 400, 'INVALID_REPORT_TYPE');
    }
    const { clientId, financialYear, format = 'json' } = req.query;
    const settings = (await CompanySettings.findOne().lean()) || { companyName: 'PartnerLedger' };
    const fy = financialYear || getFinancialYear(new Date());
    const generatedDate = new Date().toISOString().slice(0, 10);
    let payload = {
        reportType: 'complete-financial-statement',
        companyName: settings.companyName,
        reportTitle: 'Client Financial Report',
        financialYear: fy,
        dateRange: `FY ${fy}`,
        generatedDate,
        openingBalancePaise: 0,
        closingBalancePaise: 0,
        columns: [],
        rows: [],
        summaryMetrics: [],
    };
    if (type === 'client-ledger') {
        if (!clientId)
            throw new AppError('clientId is required for Client Ledger report', 400, 'CLIENT_REQUIRED');
        const ledger = await getClientLedgerData(clientId);
        payload = {
            ...payload,
            reportTitle: `Client Ledger — ${ledger.client.name}`,
            openingBalancePaise: ledger.summary.openingReceivablePaise,
            closingBalancePaise: ledger.summary.outstandingBalancePaise,
            columns: [
                { key: 'date', label: 'Date' },
                { key: 'ref', label: 'Ref #' },
                { key: 'type', label: 'Type' },
                { key: 'debit', label: 'Debit (INR)', isCurrency: true },
                { key: 'credit', label: 'Credit (INR)', isCurrency: true },
                { key: 'desc', label: 'Description' },
            ],
            rows: ledger.entries.map((e) => ({
                date: new Date(e.date).toISOString().slice(0, 10),
                ref: e.refNumber,
                type: e.entryType,
                debit: fromPaise(e.debitPaise),
                credit: fromPaise(e.creditPaise),
                desc: e.description,
            })),
            summaryMetrics: [
                { label: 'Invoices Raised', value: formatINR(ledger.summary.invoicesRaisedPaise) },
                { label: 'Payments Received', value: formatINR(ledger.summary.paymentsReceivedPaise) },
                { label: 'Advance Balance', value: formatINR(ledger.summary.advanceBalancePaise) },
                { label: 'Outstanding', value: formatINR(ledger.summary.outstandingBalancePaise) },
            ],
        };
    }
    else if (type === 'outstanding') {
        const out = await getOutstandingDashboardData();
        payload = {
            ...payload,
            reportTitle: 'Client Outstanding Receivables Report',
            closingBalancePaise: out.totals.totalOutstandingPaise,
            columns: [
                { key: 'invoice', label: 'Invoice #' },
                { key: 'due', label: 'Due Date' },
                { key: 'aging', label: 'Aging' },
                { key: 'total', label: 'Total (INR)', isCurrency: true },
                { key: 'outstanding', label: 'Outstanding (INR)', isCurrency: true },
            ],
            rows: out.invoices.map((i) => ({
                invoice: i.invoiceNumber,
                due: new Date(i.dueDate).toISOString().slice(0, 10),
                aging: i.agingBucket,
                total: fromPaise(i.totalAmountPaise),
                outstanding: fromPaise(i.outstandingAmountPaise),
            })),
            summaryMetrics: [
                { label: 'Total Outstanding', value: formatINR(out.totals.totalOutstandingPaise) },
                { label: 'Overdue Total', value: formatINR(out.totals.overdueTotalPaise) },
            ],
        };
    }
    else if (type === 'project-payments') {
        const projects = await Project.find().populate('clientId', 'name').lean();
        const totalOut = projects.reduce((s, p) => s + p.outstandingAmountPaise, 0);
        payload = {
            ...payload,
            reportTitle: 'Project-wise Payment Report',
            closingBalancePaise: totalOut,
            columns: [
                { key: 'code', label: 'Project #' },
                { key: 'name', label: 'Project' },
                { key: 'total', label: 'Total (INR)', isCurrency: true },
                { key: 'received', label: 'Received (INR)', isCurrency: true },
                { key: 'outstanding', label: 'Outstanding (INR)', isCurrency: true },
            ],
            rows: projects.map((p) => ({
                code: p.projectCode,
                name: p.projectName,
                total: fromPaise(p.totalProjectAmountPaise),
                received: fromPaise(p.receivedAmountPaise),
                outstanding: fromPaise(p.outstandingAmountPaise),
            })),
            summaryMetrics: [{ label: 'Total Project Outstanding', value: formatINR(totalOut) }],
        };
    }
    else if (type === 'refunds') {
        const refunds = await ClientRefund.find().populate('clientId', 'name').lean();
        const total = refunds.reduce((s, r) => s + r.amountPaise, 0);
        payload = {
            ...payload,
            reportTitle: 'Client Refund Report',
            closingBalancePaise: total,
            columns: [
                { key: 'date', label: 'Date' },
                { key: 'refundNo', label: 'Refund #' },
                { key: 'method', label: 'Method' },
                { key: 'amount', label: 'Amount (INR)', isCurrency: true },
                { key: 'reason', label: 'Reason' },
            ],
            rows: refunds.map((r) => ({
                date: new Date(r.refundDate).toISOString().slice(0, 10),
                refundNo: r.refundNumber,
                method: r.paymentMethod,
                amount: fromPaise(r.amountPaise),
                reason: r.reason,
            })),
            summaryMetrics: [{ label: 'Total Refunds', value: formatINR(total) }],
        };
    }
    else if (type === 'gst-invoices' || type === 'non-gst-invoices' || type === 'invoice-payments') {
        const filter = {};
        if (type === 'gst-invoices')
            filter.invoiceType = 'GST Invoice';
        if (type === 'non-gst-invoices')
            filter.invoiceType = 'Non-GST Invoice';
        const invoices = await Invoice.find(filter).populate('clientId', 'name').sort({ invoiceDate: -1 }).lean();
        const total = invoices.reduce((s, i) => s + i.totalAmountPaise, 0);
        payload = {
            ...payload,
            reportTitle: type === 'gst-invoices'
                ? 'GST Invoice Report'
                : type === 'non-gst-invoices'
                    ? 'Non-GST Invoice Report'
                    : 'Invoice-wise Payment Report',
            closingBalancePaise: total,
            columns: [
                { key: 'date', label: 'Date' },
                { key: 'invNo', label: 'Invoice #' },
                { key: 'type', label: 'Type' },
                { key: 'total', label: 'Total (INR)', isCurrency: true },
                { key: 'paid', label: 'Paid (INR)', isCurrency: true },
                { key: 'outstanding', label: 'Outstanding (INR)', isCurrency: true },
                { key: 'status', label: 'Status' },
            ],
            rows: invoices.map((i) => ({
                date: new Date(i.invoiceDate).toISOString().slice(0, 10),
                invNo: i.invoiceNumber,
                type: i.invoiceType,
                total: fromPaise(i.totalAmountPaise),
                paid: fromPaise(i.paidAmountPaise),
                outstanding: fromPaise(i.outstandingAmountPaise),
                status: i.paymentStatus,
            })),
            summaryMetrics: [{ label: 'Total Invoiced', value: formatINR(total) }],
        };
    }
    else {
        // client-payments, advance-payments, monthly-receipts, yearly-receipts, payment-methods
        const filter = { status: 'approved' };
        if (type === 'advance-payments')
            filter.isAdvance = true;
        const payments = await ClientPayment.find(filter).populate('clientId', 'name').sort({ paymentDate: -1 }).lean();
        const total = payments.reduce((s, p) => s + p.amountPaise, 0);
        payload = {
            ...payload,
            reportTitle: `Client Report — ${type}`,
            closingBalancePaise: total,
            columns: [
                { key: 'date', label: 'Date' },
                { key: 'rcpt', label: 'Receipt #' },
                { key: 'client', label: 'Client' },
                { key: 'method', label: 'Method' },
                { key: 'category', label: 'Category' },
                { key: 'amount', label: 'Amount (INR)', isCurrency: true },
            ],
            rows: payments.map((p) => {
                const c = p.clientId;
                return {
                    date: new Date(p.paymentDate).toISOString().slice(0, 10),
                    rcpt: p.receiptNumber,
                    client: c?.name || '-',
                    method: p.paymentMethod,
                    category: p.category,
                    amount: fromPaise(p.amountPaise),
                };
            }),
            summaryMetrics: [{ label: 'Total Received', value: formatINR(total) }],
        };
    }
    if (format === 'pdf') {
        const buf = await renderReportPdf(payload);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${type}.pdf"`);
        res.send(buf);
        return;
    }
    if (format === 'excel' || format === 'xlsx') {
        const buf = await renderReportExcel(payload);
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${type}.xlsx"`);
        res.send(buf);
        return;
    }
    if (format === 'csv') {
        const csv = renderReportCsv(payload);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${type}.csv"`);
        res.send(csv);
        return;
    }
    res.json({ success: true, data: payload });
});
//# sourceMappingURL=clientReportController.js.map