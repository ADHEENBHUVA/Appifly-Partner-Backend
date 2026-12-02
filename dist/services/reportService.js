import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { Approval } from '../models/Approval.js';
import { CashAccount } from '../models/CashAccount.js';
import { CompanyBankAccount } from '../models/CompanyBankAccount.js';
import { CompanySettings } from '../models/CompanySettings.js';
import { Partner } from '../models/Partner.js';
import { PartnerCapitalAccount } from '../models/PartnerCapitalAccount.js';
import { PartnerCurrentAccount } from '../models/PartnerCurrentAccount.js';
import { PartnerLoanAccount } from '../models/PartnerLoanAccount.js';
import { ProfitAllocation } from '../models/ProfitAllocation.js';
import { Transaction } from '../models/Transaction.js';
import { AppError } from '../utils/errors.js';
import { formatINR, fromPaise, getFinancialYear } from '../utils/money.js';
import { getPartnerLedgerData } from './ledgerService.js';
export const REPORT_TYPES = [
    'partner-ledger',
    'partner-deposits',
    'partner-withdrawals',
    'partner-capital',
    'partner-loans',
    'loan-repayments',
    'monthly-transactions',
    'yearly-transactions',
    'cash-flow',
    'bank-accounts',
    'profit-allocation',
    'pending-approvals',
    'complete-financial-statement',
];
function buildDateFilter(startDate, endDate) {
    if (!startDate && !endDate)
        return undefined;
    const range = {};
    if (startDate)
        range.$gte = new Date(startDate);
    if (endDate) {
        const end = new Date(endDate);
        end.setUTCHours(23, 59, 59, 999);
        range.$lte = end;
    }
    return range;
}
export async function buildReportData(reportType, params) {
    const settings = (await CompanySettings.findOne().lean()) || { companyName: 'Apex Partners & Co.' };
    const fy = params.financialYear || getFinancialYear(new Date());
    const dateRange = params.startDate || params.endDate
        ? `${params.startDate || 'Start'} to ${params.endDate || 'Present'}`
        : params.month && params.year
            ? `${params.month}/${params.year}`
            : `FY ${fy}`;
    const generatedDate = new Date().toISOString().slice(0, 10);
    const dateFilter = buildDateFilter(params.startDate, params.endDate);
    const baseTxnFilter = { approvalStatus: 'approved' };
    if (params.financialYear)
        baseTxnFilter.financialYear = params.financialYear;
    if (params.partnerId)
        baseTxnFilter.partnerId = params.partnerId;
    if (dateFilter)
        baseTxnFilter.transactionDate = dateFilter;
    if (reportType === 'partner-ledger') {
        if (!params.partnerId) {
            throw new AppError('partnerId is required for Partner-wise Ledger report', 400, 'PARTNER_REQUIRED');
        }
        const ledger = await getPartnerLedgerData(params.partnerId, {
            startDate: params.startDate,
            endDate: params.endDate,
            financialYear: params.financialYear,
        });
        return {
            reportType,
            companyName: settings.companyName,
            reportTitle: `Partner-wise Ledger — ${ledger.partner.name}`,
            financialYear: fy,
            dateRange,
            generatedDate,
            partnerDetails: `${ledger.partner.partnerCode} | ${ledger.partner.name} | Share: ${ledger.partner.partnershipPercentage}%`,
            openingBalancePaise: ledger.summary.openingCapitalPaise,
            closingBalancePaise: ledger.summary.closingCapitalBalancePaise,
            columns: [
                { key: 'date', label: 'Date' },
                { key: 'txnNumber', label: 'Transaction #' },
                { key: 'account', label: 'Account' },
                { key: 'category', label: 'Category' },
                { key: 'credit', label: 'Credit (INR)', isCurrency: true },
                { key: 'debit', label: 'Debit (INR)', isCurrency: true },
                { key: 'narration', label: 'Narration' },
            ],
            rows: ledger.entries.map((e) => ({
                date: new Date(e.entryDate).toISOString().slice(0, 10),
                txnNumber: e.transactionNumber,
                account: e.accountName,
                category: e.category,
                credit: fromPaise(e.creditPaise),
                debit: fromPaise(e.debitPaise),
                narration: e.narration,
            })),
            summaryMetrics: [
                { label: 'Initial Capital', value: formatINR(ledger.summary.initialCapitalPaise) },
                { label: 'Additional Capital', value: formatINR(ledger.summary.additionalCapitalPaise) },
                { label: 'Closing Capital Balance', value: formatINR(ledger.summary.closingCapitalBalancePaise) },
                { label: 'Outstanding Loan', value: formatINR(ledger.summary.outstandingLoanBalancePaise) },
                { label: 'Current Account Balance', value: formatINR(ledger.summary.currentAccountBalancePaise) },
            ],
        };
    }
    if (reportType === 'partner-deposits' || reportType === 'partner-withdrawals') {
        const isDeposit = reportType === 'partner-deposits';
        baseTxnFilter.direction = isDeposit ? 'inflow' : 'outflow';
        const txns = await Transaction.find(baseTxnFilter)
            .populate('partnerId', 'name partnerCode')
            .sort({ transactionDate: -1 })
            .lean();
        const total = txns.reduce((s, t) => s + t.amountPaise, 0);
        return {
            reportType,
            companyName: settings.companyName,
            reportTitle: isDeposit ? 'Partner Deposit Report' : 'Partner Withdrawal Report',
            financialYear: fy,
            dateRange,
            generatedDate,
            openingBalancePaise: 0,
            closingBalancePaise: total,
            columns: [
                { key: 'date', label: 'Date' },
                { key: 'txnNumber', label: 'Txn #' },
                { key: 'partner', label: 'Partner' },
                { key: 'category', label: 'Category' },
                { key: 'method', label: 'Method' },
                { key: 'reference', label: 'Reference' },
                { key: 'amount', label: 'Amount (INR)', isCurrency: true },
            ],
            rows: txns.map((t) => {
                const p = t.partnerId;
                return {
                    date: new Date(t.transactionDate).toISOString().slice(0, 10),
                    txnNumber: t.transactionNumber,
                    partner: p ? `${p.partnerCode} ${p.name}` : '-',
                    category: t.category || t.type,
                    method: t.paymentMethod,
                    reference: t.referenceNumber || '-',
                    amount: fromPaise(t.amountPaise),
                };
            }),
            summaryMetrics: [
                { label: 'Total Transactions', value: String(txns.length) },
                { label: isDeposit ? 'Total Deposits' : 'Total Withdrawals', value: formatINR(total) },
            ],
        };
    }
    if (reportType === 'partner-capital') {
        const [partners, caps] = await Promise.all([
            Partner.find().sort({ partnerCode: 1 }).lean(),
            PartnerCapitalAccount.find().lean(),
        ]);
        const capMap = new Map(caps.map((c) => [String(c.partnerId), c]));
        const totalCap = caps.reduce((s, c) => s + c.currentBalancePaise, 0);
        return {
            reportType,
            companyName: settings.companyName,
            reportTitle: 'Partner Capital Report',
            financialYear: fy,
            dateRange,
            generatedDate,
            openingBalancePaise: caps.reduce((s, c) => s + c.openingBalancePaise, 0),
            closingBalancePaise: totalCap,
            columns: [
                { key: 'code', label: 'Partner ID' },
                { key: 'name', label: 'Partner Name' },
                { key: 'sharePct', label: 'Share %' },
                { key: 'initial', label: 'Initial Capital (INR)', isCurrency: true },
                { key: 'additional', label: 'Additional Capital (INR)', isCurrency: true },
                { key: 'withdrawn', label: 'Capital Withdrawn (INR)', isCurrency: true },
                { key: 'closing', label: 'Closing Capital (INR)', isCurrency: true },
            ],
            rows: partners.map((p) => {
                const c = capMap.get(String(p._id));
                return {
                    code: p.partnerCode,
                    name: p.name,
                    sharePct: `${p.partnershipPercentage}%`,
                    initial: fromPaise(c?.initialCapitalPaise || 0),
                    additional: fromPaise(c?.additionalCapitalPaise || 0),
                    withdrawn: fromPaise(c?.capitalWithdrawnPaise || 0),
                    closing: fromPaise(c?.currentBalancePaise || 0),
                };
            }),
            summaryMetrics: [{ label: 'Total Partner Capital', value: formatINR(totalCap) }],
        };
    }
    if (reportType === 'partner-loans' || reportType === 'loan-repayments') {
        if (reportType === 'partner-loans') {
            const [partners, loans] = await Promise.all([
                Partner.find().sort({ partnerCode: 1 }).lean(),
                PartnerLoanAccount.find().lean(),
            ]);
            const loanMap = new Map(loans.map((l) => [String(l.partnerId), l]));
            const totalOutstanding = loans.reduce((s, l) => s + l.outstandingLoanPaise, 0);
            return {
                reportType,
                companyName: settings.companyName,
                reportTitle: 'Partner Loan Report',
                financialYear: fy,
                dateRange,
                generatedDate,
                openingBalancePaise: 0,
                closingBalancePaise: totalOutstanding,
                columns: [
                    { key: 'code', label: 'Partner ID' },
                    { key: 'name', label: 'Partner Name' },
                    { key: 'given', label: 'Total Loans Given (INR)', isCurrency: true },
                    { key: 'repaid', label: 'Total Repaid (INR)', isCurrency: true },
                    { key: 'outstanding', label: 'Outstanding Loan (INR)', isCurrency: true },
                ],
                rows: partners.map((p) => {
                    const l = loanMap.get(String(p._id));
                    return {
                        code: p.partnerCode,
                        name: p.name,
                        given: fromPaise(l?.totalLoansGivenPaise || 0),
                        repaid: fromPaise(l?.totalLoanRepaidPaise || 0),
                        outstanding: fromPaise(l?.outstandingLoanPaise || 0),
                    };
                }),
                summaryMetrics: [
                    { label: 'Total Outstanding Loans', value: formatINR(totalOutstanding) },
                ],
            };
        }
        baseTxnFilter.type = 'Loan Repayment';
        const txns = await Transaction.find(baseTxnFilter)
            .populate('partnerId', 'name partnerCode')
            .sort({ transactionDate: -1 })
            .lean();
        const total = txns.reduce((s, t) => s + t.amountPaise, 0);
        return {
            reportType,
            companyName: settings.companyName,
            reportTitle: 'Loan Repayment Report',
            financialYear: fy,
            dateRange,
            generatedDate,
            openingBalancePaise: 0,
            closingBalancePaise: total,
            columns: [
                { key: 'date', label: 'Date' },
                { key: 'txnNumber', label: 'Txn #' },
                { key: 'partner', label: 'Partner' },
                { key: 'method', label: 'Method' },
                { key: 'amount', label: 'Repaid Amount (INR)', isCurrency: true },
                { key: 'description', label: 'Description' },
            ],
            rows: txns.map((t) => {
                const p = t.partnerId;
                return {
                    date: new Date(t.transactionDate).toISOString().slice(0, 10),
                    txnNumber: t.transactionNumber,
                    partner: p ? `${p.partnerCode} ${p.name}` : '-',
                    method: t.paymentMethod,
                    amount: fromPaise(t.amountPaise),
                    description: t.description,
                };
            }),
            summaryMetrics: [{ label: 'Total Loan Repayments', value: formatINR(total) }],
        };
    }
    if (reportType === 'monthly-transactions' || reportType === 'yearly-transactions') {
        if (reportType === 'monthly-transactions' && params.month && params.year) {
            const m = Number(params.month) - 1;
            const y = Number(params.year);
            baseTxnFilter.transactionDate = {
                $gte: new Date(Date.UTC(y, m, 1)),
                $lte: new Date(Date.UTC(y, m + 1, 0, 23, 59, 59, 999)),
            };
        }
        const txns = await Transaction.find(baseTxnFilter)
            .populate('partnerId', 'name partnerCode')
            .sort({ transactionDate: -1 })
            .lean();
        const inflow = txns.filter((t) => t.direction === 'inflow').reduce((s, t) => s + t.amountPaise, 0);
        const outflow = txns.filter((t) => t.direction === 'outflow').reduce((s, t) => s + t.amountPaise, 0);
        return {
            reportType,
            companyName: settings.companyName,
            reportTitle: reportType === 'monthly-transactions'
                ? 'Monthly Transaction Report'
                : 'Yearly Transaction Report',
            financialYear: fy,
            dateRange,
            generatedDate,
            openingBalancePaise: 0,
            closingBalancePaise: inflow - outflow,
            columns: [
                { key: 'date', label: 'Date' },
                { key: 'txnNumber', label: 'Txn #' },
                { key: 'type', label: 'Type' },
                { key: 'category', label: 'Category' },
                { key: 'partner', label: 'Partner' },
                { key: 'method', label: 'Method' },
                { key: 'amount', label: 'Amount (INR)', isCurrency: true },
            ],
            rows: txns.map((t) => {
                const p = t.partnerId;
                return {
                    date: new Date(t.transactionDate).toISOString().slice(0, 10),
                    txnNumber: t.transactionNumber,
                    type: t.type,
                    category: t.category || '-',
                    partner: p?.name || 'Company',
                    method: t.paymentMethod,
                    amount: fromPaise(t.amountPaise),
                };
            }),
            summaryMetrics: [
                { label: 'Total Inflows', value: formatINR(inflow) },
                { label: 'Total Outflows', value: formatINR(outflow) },
                { label: 'Net Flow', value: formatINR(inflow - outflow) },
            ],
        };
    }
    if (reportType === 'cash-flow') {
        const txns = await Transaction.find(baseTxnFilter).sort({ transactionDate: 1 }).lean();
        const inflow = txns.filter((t) => t.direction === 'inflow').reduce((s, t) => s + t.amountPaise, 0);
        const outflow = txns.filter((t) => t.direction === 'outflow').reduce((s, t) => s + t.amountPaise, 0);
        const [banks, cash] = await Promise.all([
            CompanyBankAccount.find({ status: 'active' }).lean(),
            CashAccount.find({ status: 'active' }).lean(),
        ]);
        const opening = banks.reduce((s, b) => s + b.openingBalancePaise, 0) +
            cash.reduce((s, c) => s + c.openingBalancePaise, 0);
        const closing = banks.reduce((s, b) => s + b.currentBalancePaise, 0) +
            cash.reduce((s, c) => s + c.currentBalancePaise, 0);
        return {
            reportType,
            companyName: settings.companyName,
            reportTitle: 'Cash Flow Statement',
            financialYear: fy,
            dateRange,
            generatedDate,
            openingBalancePaise: opening,
            closingBalancePaise: closing,
            columns: [
                { key: 'date', label: 'Date' },
                { key: 'txnNumber', label: 'Txn #' },
                { key: 'direction', label: 'Flow' },
                { key: 'category', label: 'Category' },
                { key: 'method', label: 'Mode' },
                { key: 'amount', label: 'Amount (INR)', isCurrency: true },
            ],
            rows: txns.map((t) => ({
                date: new Date(t.transactionDate).toISOString().slice(0, 10),
                txnNumber: t.transactionNumber,
                direction: t.direction.toUpperCase(),
                category: t.category || t.type,
                method: t.paymentMethod,
                amount: fromPaise(t.amountPaise),
            })),
            summaryMetrics: [
                { label: 'Total Cash & Bank Inflows', value: formatINR(inflow) },
                { label: 'Total Cash & Bank Outflows', value: formatINR(outflow) },
                { label: 'Net Cash Movement', value: formatINR(inflow - outflow) },
                { label: 'Closing Liquidity', value: formatINR(closing) },
            ],
        };
    }
    if (reportType === 'bank-accounts') {
        const [banks, cash] = await Promise.all([
            CompanyBankAccount.find().lean(),
            CashAccount.find().lean(),
        ]);
        const total = banks.reduce((s, b) => s + b.currentBalancePaise, 0) +
            cash.reduce((s, c) => s + c.currentBalancePaise, 0);
        return {
            reportType,
            companyName: settings.companyName,
            reportTitle: 'Bank & Cash Account Report',
            financialYear: fy,
            dateRange,
            generatedDate,
            openingBalancePaise: banks.reduce((s, b) => s + b.openingBalancePaise, 0) +
                cash.reduce((s, c) => s + c.openingBalancePaise, 0),
            closingBalancePaise: total,
            columns: [
                { key: 'code', label: 'Account Code' },
                { key: 'name', label: 'Account Name' },
                { key: 'institution', label: 'Bank / Custodian' },
                { key: 'opening', label: 'Opening Balance (INR)', isCurrency: true },
                { key: 'current', label: 'Current Balance (INR)', isCurrency: true },
                { key: 'status', label: 'Status' },
            ],
            rows: [
                ...banks.map((b) => ({
                    code: b.accountCode,
                    name: b.accountName,
                    institution: `${b.bankName} (${b.accountNumber})`,
                    opening: fromPaise(b.openingBalancePaise),
                    current: fromPaise(b.currentBalancePaise),
                    status: b.status,
                })),
                ...cash.map((c) => ({
                    code: c.accountCode,
                    name: c.accountName,
                    institution: c.custodianName || 'Cash Desk',
                    opening: fromPaise(c.openingBalancePaise),
                    current: fromPaise(c.currentBalancePaise),
                    status: c.status,
                })),
            ],
            summaryMetrics: [{ label: 'Total Cash & Bank Balance', value: formatINR(total) }],
        };
    }
    if (reportType === 'profit-allocation') {
        const allocations = await ProfitAllocation.find(params.financialYear ? { financialYear: params.financialYear } : {})
            .sort({ allocationDate: -1 })
            .lean();
        const totalProfit = allocations
            .filter((a) => a.allocationType === 'profit' && a.approvalStatus === 'approved')
            .reduce((s, a) => s + a.totalAmountPaise, 0);
        const totalLoss = allocations
            .filter((a) => a.allocationType === 'loss' && a.approvalStatus === 'approved')
            .reduce((s, a) => s + a.totalAmountPaise, 0);
        const rows = [];
        for (const alloc of allocations) {
            for (const share of alloc.shares) {
                rows.push({
                    date: new Date(alloc.allocationDate).toISOString().slice(0, 10),
                    allocationNumber: alloc.allocationNumber,
                    type: alloc.allocationType.toUpperCase(),
                    partner: share.partnerName,
                    percentage: `${share.percentage}%`,
                    amount: fromPaise(share.allocatedAmountPaise),
                    status: alloc.approvalStatus,
                });
            }
        }
        return {
            reportType,
            companyName: settings.companyName,
            reportTitle: 'Profit & Loss Allocation Report',
            financialYear: fy,
            dateRange,
            generatedDate,
            openingBalancePaise: 0,
            closingBalancePaise: totalProfit - totalLoss,
            columns: [
                { key: 'date', label: 'Date' },
                { key: 'allocationNumber', label: 'Allocation #' },
                { key: 'type', label: 'Type' },
                { key: 'partner', label: 'Partner' },
                { key: 'percentage', label: 'Share %' },
                { key: 'amount', label: 'Allocated (INR)', isCurrency: true },
                { key: 'status', label: 'Status' },
            ],
            rows,
            summaryMetrics: [
                { label: 'Total Profit Allocated', value: formatINR(totalProfit) },
                { label: 'Total Loss Allocated', value: formatINR(totalLoss) },
            ],
        };
    }
    if (reportType === 'pending-approvals') {
        const approvals = await Approval.find({ status: 'pending' })
            .populate('partnerId', 'name partnerCode')
            .populate('requestedBy', 'name role')
            .sort({ createdAt: -1 })
            .lean();
        const total = approvals.reduce((s, a) => s + a.amountPaise, 0);
        return {
            reportType,
            companyName: settings.companyName,
            reportTitle: 'Pending Approval Report',
            financialYear: fy,
            dateRange,
            generatedDate,
            openingBalancePaise: 0,
            closingBalancePaise: total,
            columns: [
                { key: 'created', label: 'Requested Date' },
                { key: 'actionType', label: 'Action Type' },
                { key: 'partner', label: 'Partner' },
                { key: 'requestedBy', label: 'Requested By' },
                { key: 'amount', label: 'Amount (INR)', isCurrency: true },
                { key: 'summary', label: 'Summary' },
            ],
            rows: approvals.map((a) => {
                const p = a.partnerId;
                const u = a.requestedBy;
                return {
                    created: new Date(a.createdAt).toISOString().slice(0, 10),
                    actionType: a.actionType,
                    partner: p?.name || 'Company',
                    requestedBy: u?.name || '-',
                    amount: fromPaise(a.amountPaise),
                    summary: a.summary,
                };
            }),
            summaryMetrics: [
                { label: 'Pending Requests', value: String(approvals.length) },
                { label: 'Total Pending Value', value: formatINR(total) },
            ],
        };
    }
    // complete-financial-statement
    const [partners, caps, curs, loans, banks, cash] = await Promise.all([
        Partner.find().sort({ partnerCode: 1 }).lean(),
        PartnerCapitalAccount.find().lean(),
        PartnerCurrentAccount.find().lean(),
        PartnerLoanAccount.find().lean(),
        CompanyBankAccount.find({ status: 'active' }).lean(),
        CashAccount.find({ status: 'active' }).lean(),
    ]);
    const capMap = new Map(caps.map((c) => [String(c.partnerId), c]));
    const curMap = new Map(curs.map((c) => [String(c.partnerId), c]));
    const loanMap = new Map(loans.map((l) => [String(l.partnerId), l]));
    const totalCap = caps.reduce((s, c) => s + c.currentBalancePaise, 0);
    const totalCur = curs.reduce((s, c) => s + c.currentBalancePaise, 0);
    const totalLoan = loans.reduce((s, l) => s + l.outstandingLoanPaise, 0);
    const totalLiquidity = banks.reduce((s, b) => s + b.currentBalancePaise, 0) +
        cash.reduce((s, c) => s + c.currentBalancePaise, 0);
    return {
        reportType: 'complete-financial-statement',
        companyName: settings.companyName,
        reportTitle: 'Complete Financial Statement',
        financialYear: fy,
        dateRange,
        generatedDate,
        openingBalancePaise: caps.reduce((s, c) => s + c.openingBalancePaise, 0),
        closingBalancePaise: totalCap + totalCur + totalLoan,
        columns: [
            { key: 'code', label: 'Partner ID' },
            { key: 'name', label: 'Partner Name' },
            { key: 'capital', label: 'Capital Balance (INR)', isCurrency: true },
            { key: 'current', label: 'Current / Drawing (INR)', isCurrency: true },
            { key: 'loan', label: 'Outstanding Loan (INR)', isCurrency: true },
            { key: 'profit', label: 'Profit Share (INR)', isCurrency: true },
            { key: 'loss', label: 'Loss Share (INR)', isCurrency: true },
        ],
        rows: partners.map((p) => {
            const pid = String(p._id);
            const c = capMap.get(pid);
            const cur = curMap.get(pid);
            const l = loanMap.get(pid);
            return {
                code: p.partnerCode,
                name: p.name,
                capital: fromPaise(c?.currentBalancePaise || 0),
                current: fromPaise(cur?.currentBalancePaise || 0),
                loan: fromPaise(l?.outstandingLoanPaise || 0),
                profit: fromPaise(cur?.profitAllocatedPaise || 0),
                loss: fromPaise(cur?.lossAllocatedPaise || 0),
            };
        }),
        summaryMetrics: [
            { label: 'Total Partner Capital', value: formatINR(totalCap) },
            { label: 'Total Current Account Net', value: formatINR(totalCur) },
            { label: 'Total Partner Loans Payable', value: formatINR(totalLoan) },
            { label: 'Total Company Bank & Cash', value: formatINR(totalLiquidity) },
        ],
    };
}
export async function renderReportPdf(report) {
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ margin: 40, size: 'A4', layout: 'landscape' });
        const chunks = [];
        doc.on('data', (chunk) => chunks.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);
        doc.fontSize(16).font('Helvetica-Bold').text(report.companyName);
        doc.fontSize(13).font('Helvetica').text(report.reportTitle);
        doc.moveDown(0.3);
        doc
            .fontSize(9)
            .fillColor('#475569')
            .text(`Financial Year: ${report.financialYear}   |   Date Range: ${report.dateRange}   |   Generated: ${report.generatedDate}`);
        if (report.partnerDetails) {
            doc.text(`Partner Details: ${report.partnerDetails}`);
        }
        doc.text(`Opening Balance: ${formatINR(report.openingBalancePaise)}   |   Closing Balance: ${formatINR(report.closingBalancePaise)}`);
        doc.moveDown(0.8);
        // Summary metrics bar
        doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(9);
        doc.text(report.summaryMetrics.map((m) => `${m.label}: ${m.value}`).join('   |   '));
        doc.moveDown(0.8);
        // Table header
        const startX = 40;
        const usableWidth = doc.page.width - 80;
        const colWidth = usableWidth / Math.max(1, report.columns.length);
        const drawHeader = (y) => {
            doc.rect(startX, y, usableWidth, 20).fill('#f1f5f9');
            doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(8);
            report.columns.forEach((col, i) => {
                doc.text(col.label, startX + i * colWidth + 4, y + 6, {
                    width: colWidth - 8,
                    ellipsis: true,
                });
            });
        };
        let y = doc.y;
        drawHeader(y);
        y += 22;
        doc.font('Helvetica').fontSize(8);
        for (const row of report.rows) {
            if (y > doc.page.height - 50) {
                doc.addPage();
                y = 40;
                drawHeader(y);
                y += 22;
                doc.font('Helvetica').fontSize(8);
            }
            doc.fillColor('#1e293b');
            report.columns.forEach((col, i) => {
                const val = row[col.key];
                const str = col.isCurrency && typeof val === 'number'
                    ? val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                    : String(val ?? '-');
                doc.text(str, startX + i * colWidth + 4, y + 2, {
                    width: colWidth - 8,
                    ellipsis: true,
                });
            });
            y += 18;
            doc
                .moveTo(startX, y - 2)
                .lineTo(startX + usableWidth, y - 2)
                .strokeColor('#e2e8f0')
                .lineWidth(0.5)
                .stroke();
        }
        doc.end();
    });
}
export async function renderReportExcel(report) {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = report.companyName;
    workbook.created = new Date();
    const sheet = workbook.addWorksheet('Report');
    sheet.addRow([report.companyName]).font = { bold: true, size: 14 };
    sheet.addRow([report.reportTitle]).font = { bold: true, size: 12 };
    sheet.addRow([
        `Financial Year: ${report.financialYear}`,
        `Date Range: ${report.dateRange}`,
        `Generated: ${report.generatedDate}`,
    ]);
    if (report.partnerDetails) {
        sheet.addRow([`Partner: ${report.partnerDetails}`]);
    }
    sheet.addRow([
        `Opening Balance: ${formatINR(report.openingBalancePaise)}`,
        `Closing Balance: ${formatINR(report.closingBalancePaise)}`,
    ]);
    sheet.addRow([]);
    const headerRow = sheet.addRow(report.columns.map((c) => c.label));
    headerRow.font = { bold: true };
    headerRow.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    });
    for (const row of report.rows) {
        sheet.addRow(report.columns.map((c) => row[c.key] ?? ''));
    }
    sheet.addRow([]);
    for (const m of report.summaryMetrics) {
        sheet.addRow([m.label, m.value]).font = { bold: true };
    }
    sheet.columns.forEach((col) => {
        col.width = 20;
    });
    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
}
export function renderReportCsv(report) {
    const esc = (v) => {
        const s = String(v ?? '');
        if (s.includes(',') || s.includes('"') || s.includes('\n')) {
            return `"${s.replace(/"/g, '""')}"`;
        }
        return s;
    };
    const lines = [
        `Company,${esc(report.companyName)}`,
        `Report,${esc(report.reportTitle)}`,
        `Financial Year,${esc(report.financialYear)}`,
        `Date Range,${esc(report.dateRange)}`,
        `Generated Date,${esc(report.generatedDate)}`,
        `Opening Balance,${esc(formatINR(report.openingBalancePaise))}`,
        `Closing Balance,${esc(formatINR(report.closingBalancePaise))}`,
        '',
        report.columns.map((c) => esc(c.label)).join(','),
        ...report.rows.map((r) => report.columns.map((c) => esc(r[c.key])).join(',')),
    ];
    return lines.join('\r\n');
}
//# sourceMappingURL=reportService.js.map