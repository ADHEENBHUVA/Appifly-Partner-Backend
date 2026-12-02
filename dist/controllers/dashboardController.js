import { Approval } from '../models/Approval.js';
import { AuditLog } from '../models/AuditLog.js';
import { CashAccount } from '../models/CashAccount.js';
import { Client } from '../models/Client.js';
import { ClientPayment } from '../models/ClientPayment.js';
import { ClientRefund } from '../models/ClientRefund.js';
import { CompanyBankAccount } from '../models/CompanyBankAccount.js';
import { FinancialYear } from '../models/FinancialYear.js';
import { Invoice } from '../models/Invoice.js';
import { Partner } from '../models/Partner.js';
import { PartnerCapitalAccount } from '../models/PartnerCapitalAccount.js';
import { PartnerCurrentAccount } from '../models/PartnerCurrentAccount.js';
import { PartnerLoanAccount } from '../models/PartnerLoanAccount.js';
import { Project } from '../models/Project.js';
import { Transaction } from '../models/Transaction.js';
import { getPartnerLedgerData } from '../services/ledgerService.js';
import { asyncHandler } from '../utils/errors.js';
export const getMainDashboard = asyncHandler(async (req, res) => {
    const { financialYear, startDate, endDate, month, year } = req.query;
    const trashedPartners = await Partner.find({ isDeleted: true }).select('_id').lean();
    const trashedIds = trashedPartners.map((p) => p._id);
    const txnFilter = {
        approvalStatus: 'approved',
        ...(trashedIds.length > 0 ? { partnerId: { $nin: trashedIds } } : {}),
    };
    if (financialYear)
        txnFilter.financialYear = financialYear;
    if (startDate || endDate) {
        const range = {};
        if (startDate)
            range.$gte = new Date(startDate);
        if (endDate) {
            const end = new Date(endDate);
            end.setUTCHours(23, 59, 59, 999);
            range.$lte = end;
        }
        txnFilter.transactionDate = range;
    }
    else if (month && year) {
        const m = Number(month) - 1;
        const y = Number(year);
        txnFilter.transactionDate = {
            $gte: new Date(Date.UTC(y, m, 1)),
            $lte: new Date(Date.UTC(y, m + 1, 0, 23, 59, 59, 999)),
        };
    }
    else if (year) {
        const y = Number(year);
        txnFilter.transactionDate = {
            $gte: new Date(Date.UTC(y, 0, 1)),
            $lte: new Date(Date.UTC(y, 11, 31, 23, 59, 59, 999)),
        };
    }
    const nonTrashedPartnerFilter = trashedIds.length > 0 ? { partnerId: { $nin: trashedIds } } : {};
    const dateRangeFilter = txnFilter.transactionDate ? { transactionDate: txnFilter.transactionDate } : {};
    const [partners, capitalAccounts, currentAccounts, loanAccounts, bankAccounts, cashAccounts, pendingApprovals, approvedTxns, recentTxns, latestDeposits, latestWithdrawals, recentAudit, currentFy,] = await Promise.all([
        Partner.find({ status: 'active', isDeleted: { $ne: true } }).sort({ partnerCode: 1 }).lean(),
        PartnerCapitalAccount.find(nonTrashedPartnerFilter).lean(),
        PartnerCurrentAccount.find(nonTrashedPartnerFilter).lean(),
        PartnerLoanAccount.find(nonTrashedPartnerFilter).lean(),
        CompanyBankAccount.find({ status: 'active' }).lean(),
        CashAccount.find({ status: 'active' }).lean(),
        Approval.find({ status: 'pending', ...nonTrashedPartnerFilter })
            .populate('partnerId', 'name partnerCode')
            .populate('requestedBy', 'name role')
            .sort({ createdAt: -1 })
            .limit(10)
            .lean(),
        Transaction.find(txnFilter).select('direction amountPaise transactionDate category type partnerId').lean(),
        Transaction.find({ ...nonTrashedPartnerFilter, ...dateRangeFilter })
            .populate('partnerId', 'name partnerCode')
            .populate('bankAccountId', 'accountName bankName')
            .populate('cashAccountId', 'accountName')
            .sort({ transactionDate: -1, createdAt: -1 })
            .limit(10)
            .lean(),
        Transaction.find({ direction: 'inflow', approvalStatus: 'approved', ...nonTrashedPartnerFilter, ...dateRangeFilter })
            .populate('partnerId', 'name partnerCode')
            .sort({ transactionDate: -1 })
            .limit(5)
            .lean(),
        Transaction.find({ direction: 'outflow', approvalStatus: { $in: ['approved', 'pending'] }, ...nonTrashedPartnerFilter, ...dateRangeFilter })
            .populate('partnerId', 'name partnerCode')
            .sort({ transactionDate: -1 })
            .limit(5)
            .lean(),
        AuditLog.find({ module: { $in: ['partners', 'deposits', 'withdrawals', 'profitLoss', 'banking'] } })
            .sort({ createdAt: -1 })
            .limit(8)
            .lean(),
        FinancialYear.findOne({ isCurrent: true }).lean(),
    ]);
    const totalCapitalPaise = capitalAccounts.reduce((s, c) => s + c.currentBalancePaise, 0);
    const totalDepositsPaise = approvedTxns
        .filter((t) => t.direction === 'inflow')
        .reduce((s, t) => s + t.amountPaise, 0);
    const totalWithdrawalsPaise = approvedTxns
        .filter((t) => t.direction === 'outflow')
        .reduce((s, t) => s + t.amountPaise, 0);
    const totalPartnerLoansPaise = loanAccounts.reduce((s, l) => s + l.totalLoansGivenPaise, 0);
    const totalOutstandingLoansPaise = loanAccounts.reduce((s, l) => s + l.outstandingLoanPaise, 0);
    const companyBankBalancePaise = bankAccounts.reduce((s, b) => s + b.currentBalancePaise, 0);
    const companyCashBalancePaise = cashAccounts.reduce((s, c) => s + c.currentBalancePaise, 0);
    // Build 6-month trend buckets
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyMap = new Map();
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
        const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
        const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
        monthlyMap.set(key, {
            monthKey: key,
            label: `${monthNames[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(-2)}`,
            depositsPaise: 0,
            withdrawalsPaise: 0,
            netCashFlowPaise: 0,
        });
    }
    for (const txn of approvedTxns) {
        const d = new Date(txn.transactionDate);
        const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
        const bucket = monthlyMap.get(key);
        if (!bucket)
            continue;
        if (txn.direction === 'inflow') {
            bucket.depositsPaise += txn.amountPaise;
            bucket.netCashFlowPaise += txn.amountPaise;
        }
        else if (txn.direction === 'outflow') {
            bucket.withdrawalsPaise += txn.amountPaise;
            bucket.netCashFlowPaise -= txn.amountPaise;
        }
    }
    const capMap = new Map(capitalAccounts.map((c) => [String(c.partnerId), c]));
    const curMap = new Map(currentAccounts.map((c) => [String(c.partnerId), c]));
    const loanMap = new Map(loanAccounts.map((l) => [String(l.partnerId), l]));
    const partnerComparison = partners.map((p) => {
        const pid = String(p._id);
        const cap = capMap.get(pid);
        const cur = curMap.get(pid);
        const loan = loanMap.get(pid);
        const withdrawals = approvedTxns
            .filter((t) => t.direction === 'outflow' && String(t.partnerId) === pid)
            .reduce((s, t) => s + t.amountPaise, 0);
        return {
            partnerId: pid,
            partnerCode: p.partnerCode,
            name: p.name,
            partnershipPercentage: p.partnershipPercentage,
            capitalBalancePaise: cap?.currentBalancePaise || 0,
            outstandingLoanPaise: loan?.outstandingLoanPaise || 0,
            currentBalancePaise: cur?.currentBalancePaise || 0,
            withdrawalsPaise: withdrawals,
        };
    });
    // Upcoming financial tasks derived from real system state
    const upcomingTasks = [];
    if (pendingApprovals.length > 0) {
        upcomingTasks.push({
            title: `Review ${pendingApprovals.length} pending withdrawal / allocation approval(s)`,
            priority: 'high',
            link: '/withdrawals',
        });
    }
    const unreconciledCount = await Transaction.countDocuments({
        approvalStatus: 'approved',
        reconciled: false,
    });
    if (unreconciledCount > 0) {
        upcomingTasks.push({
            title: `Reconcile ${unreconciledCount} posted bank/cash transaction(s)`,
            priority: 'medium',
            link: '/banking',
        });
    }
    if (currentFy) {
        const daysToEnd = Math.ceil((new Date(currentFy.endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        if (daysToEnd <= 45) {
            upcomingTasks.push({
                title: `Financial Year ${currentFy.label} closes in ${Math.max(0, daysToEnd)} day(s)`,
                priority: 'high',
                link: '/settings',
            });
        }
    }
    res.json({
        success: true,
        data: {
            summary: {
                totalPartners: partners.length,
                totalCapitalPaise,
                totalDepositsPaise,
                totalWithdrawalsPaise,
                totalPartnerLoansPaise,
                totalOutstandingLoansPaise,
                companyCashBalancePaise,
                companyBankBalancePaise,
                pendingApprovalsCount: pendingApprovals.length,
            },
            charts: {
                monthlyTrends: Array.from(monthlyMap.values()),
                partnerComparison,
            },
            recentTransactions: recentTxns,
            pendingApprovals,
            latestDeposits,
            latestWithdrawals,
            partnerActivity: recentAudit,
            upcomingTasks,
        },
    });
});
export const getPartnerDashboard = asyncHandler(async (req, res) => {
    const { partnerId } = req.params;
    const { startDate, endDate, compareStartDate, compareEndDate, financialYear } = req.query;
    const baseLedger = await getPartnerLedgerData(String(partnerId), {
        startDate,
        endDate,
        financialYear,
    });
    const periodFilter = {
        partnerId,
        approvalStatus: 'approved',
    };
    if (startDate || endDate) {
        const range = {};
        if (startDate)
            range.$gte = new Date(startDate);
        if (endDate) {
            const end = new Date(endDate);
            end.setUTCHours(23, 59, 59, 999);
            range.$lte = end;
        }
        periodFilter.transactionDate = range;
    }
    const periodTxns = await Transaction.find(periodFilter)
        .populate('bankAccountId', 'accountName bankName')
        .populate('cashAccountId', 'accountName')
        .sort({ transactionDate: -1 })
        .lean();
    const periodDeposits = periodTxns
        .filter((t) => t.direction === 'inflow')
        .reduce((s, t) => s + t.amountPaise, 0);
    const periodWithdrawals = periodTxns
        .filter((t) => t.direction === 'outflow')
        .reduce((s, t) => s + t.amountPaise, 0);
    let comparison = null;
    if (compareStartDate && compareEndDate) {
        const cmpEnd = new Date(compareEndDate);
        cmpEnd.setUTCHours(23, 59, 59, 999);
        const cmpTxns = await Transaction.find({
            partnerId,
            approvalStatus: 'approved',
            transactionDate: { $gte: new Date(compareStartDate), $lte: cmpEnd },
        }).lean();
        const cmpDeposits = cmpTxns
            .filter((t) => t.direction === 'inflow')
            .reduce((s, t) => s + t.amountPaise, 0);
        const cmpWithdrawals = cmpTxns
            .filter((t) => t.direction === 'outflow')
            .reduce((s, t) => s + t.amountPaise, 0);
        comparison = {
            currentPeriod: { depositsPaise: periodDeposits, withdrawalsPaise: periodWithdrawals },
            previousPeriod: { depositsPaise: cmpDeposits, withdrawalsPaise: cmpWithdrawals },
            depositDeltaPaise: periodDeposits - cmpDeposits,
            withdrawalDeltaPaise: periodWithdrawals - cmpWithdrawals,
        };
    }
    res.json({
        success: true,
        data: {
            partner: baseLedger.partner,
            summary: {
                initialCapitalPaise: baseLedger.summary.initialCapitalPaise,
                additionalCapitalPaise: baseLedger.summary.additionalCapitalPaise,
                totalDepositsPaise: periodDeposits,
                totalWithdrawalsPaise: periodWithdrawals,
                totalLoansGivenPaise: baseLedger.summary.partnerLoansGivenPaise,
                totalLoanRepaymentsPaise: baseLedger.summary.loanRepaymentsPaise,
                currentCapitalBalancePaise: baseLedger.summary.closingCapitalBalancePaise,
                outstandingLoanPaise: baseLedger.summary.outstandingLoanBalancePaise,
                profitSharePaise: baseLedger.summary.profitAllocationsPaise,
                lossSharePaise: baseLedger.summary.lossAllocationsPaise,
                totalFinancialMovementPaise: periodDeposits + periodWithdrawals,
                currentAccountBalancePaise: baseLedger.summary.currentAccountBalancePaise,
                expenseReimbursementsPaise: baseLedger.summary.expenseReimbursementsPaise,
            },
            comparison,
            transactions: periodTxns,
            ledgerEntries: baseLedger.entries,
        },
    });
});
export const getClientBusinessDashboard = asyncHandler(async (_req, res) => {
    const [clients, projects, invoices, payments, refunds] = await Promise.all([
        Client.find({ status: 'active' }).lean(),
        Project.find({ status: { $in: ['Confirmed', 'In Progress', 'Completed'] } }).lean(),
        Invoice.find({ paymentStatus: { $ne: 'cancelled' } }).lean(),
        ClientPayment.find({ status: 'approved' }).populate('clientId', 'name').populate('projectId', 'projectName').lean(),
        ClientRefund.find({ status: 'approved' }).lean(),
    ]);
    const totalClientIncomeReceivedPaise = payments.reduce((s, p) => s + p.amountPaise, 0);
    const totalInvoicedAmountPaise = invoices.reduce((s, i) => s + i.totalAmountPaise, 0);
    const totalClientOutstandingPaise = invoices.reduce((s, i) => s + i.outstandingAmountPaise, 0);
    const totalAdvanceReceivedPaise = clients.reduce((s, c) => s + c.advanceBalancePaise, 0);
    const totalRefundsPaise = refunds.reduce((s, r) => s + r.amountPaise, 0);
    const now = new Date();
    const overdueClientPaymentsPaise = invoices
        .filter((i) => i.outstandingAmountPaise > 0 && new Date(i.dueDate) < now)
        .reduce((s, i) => s + i.outstandingAmountPaise, 0);
    // 6-month client receipts trend
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyMap = new Map();
    for (let i = 5; i >= 0; i--) {
        const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
        const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
        monthlyMap.set(key, {
            label: `${monthNames[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(-2)}`,
            receivedPaise: 0,
        });
    }
    for (const p of payments) {
        const d = new Date(p.paymentDate);
        const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
        const b = monthlyMap.get(key);
        if (b)
            b.receivedPaise += p.amountPaise;
    }
    // Payment method distribution
    const methodMap = new Map();
    for (const p of payments) {
        methodMap.set(p.paymentMethod, (methodMap.get(p.paymentMethod) || 0) + p.amountPaise);
    }
    res.json({
        success: true,
        data: {
            summary: {
                totalClientIncomeReceivedPaise,
                totalClientOutstandingPaise,
                totalAdvanceReceivedPaise,
                totalInvoicedAmountPaise,
                totalRefundsPaise,
                totalActiveClients: clients.length,
                totalActiveProjects: projects.length,
                overdueClientPaymentsPaise,
            },
            charts: {
                monthlyClientReceipts: Array.from(monthlyMap.values()),
                paymentMethodDistribution: Array.from(methodMap.entries()).map(([method, amountPaise]) => ({
                    method,
                    amountPaise,
                })),
            },
        },
    });
});
//# sourceMappingURL=dashboardController.js.map