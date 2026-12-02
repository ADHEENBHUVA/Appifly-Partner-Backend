import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { CashAccount } from '../models/CashAccount.js';
import { CompanyBankAccount } from '../models/CompanyBankAccount.js';
import { CompanySettings } from '../models/CompanySettings.js';
import { FinancialYear } from '../models/FinancialYear.js';
import { Partner } from '../models/Partner.js';
import { User } from '../models/User.js';
import { hashPassword } from '../services/authService.js';
import { createWithdrawalRequest, postDepositTransaction, } from '../services/ledgerService.js';
import { createPartnerRecord } from '../services/partnerService.js';
import { createAndPostProfitLossAllocation } from '../services/profitLossService.js';
import { toPaise } from './money.js';
async function seed() {
    await connectDatabase(env.MONGODB_URI);
    let masterAdmin = await User.findOne({ email: 'admin@gmail.com' });
    if (!masterAdmin) {
        const pass = await hashPassword('Admin@123');
        masterAdmin = await User.create({
            name: 'Master Admin',
            email: 'admin@gmail.com',
            passwordHash: pass,
            role: 'Master Admin',
            isActive: true,
        });
    }
    const existingPartners = await Partner.countDocuments();
    if (existingPartners > 0) {
        console.log('Partners already seeded. Master Admin ensured (admin@gmail.com / Admin@123).');
        await disconnectDatabase();
        return;
    }
    console.log('Seeding Partner Management System database...');
    if ((await CompanySettings.countDocuments()) === 0) {
        await CompanySettings.create({
            companyName: 'Apex Partners & Co.',
            legalName: 'Apex Partners & Co. LLP',
            panNumber: 'AAFFA1234K',
            gstNumber: '27AAFFA1234K1Z5',
            address: 'Suite 804, Nariman Business Centre, Mumbai 400021',
            financialYearStartMonth: 4,
            accountingPolicy: {
                requireWithdrawalApproval: true,
                withdrawalApprovalThresholdPaise: 0,
                requireDepositApproval: false,
                allowNegativeCashOrBank: false,
                allowNegativePartnerCapital: false,
                allowProfitRatioDeviation: false,
                profitSharingBasis: 'partnership_percentage',
                interestOnCapitalPercent: 0,
                interestOnLoanPercent: 8,
            },
        });
    }
    if ((await FinancialYear.countDocuments()) === 0) {
        await FinancialYear.create({
            label: '2026-27',
            startDate: new Date('2026-04-01T00:00:00.000Z'),
            endDate: new Date('2027-03-31T23:59:59.999Z'),
            status: 'open',
            isCurrent: true,
        });
    }
    let cashAccount = await CashAccount.findOne({ accountCode: 'CASH-001' });
    if (!cashAccount) {
        cashAccount = await CashAccount.create({
            accountCode: 'CASH-001',
            accountName: 'Company Main Cash Account',
            custodianName: masterAdmin.name,
            openingBalancePaise: 0,
            currentBalancePaise: 0,
            createdBy: masterAdmin._id,
        });
    }
    const bank1 = await CompanyBankAccount.create({
        accountCode: 'BANK-001',
        accountName: 'HDFC Corporate Current',
        bankName: 'HDFC Bank',
        accountNumber: '50200084910234',
        ifscCode: 'HDFC0000060',
        branch: 'Nariman Point, Mumbai',
        accountType: 'Current',
        openingBalancePaise: 0,
        currentBalancePaise: 0,
        isPrimary: true,
        createdBy: masterAdmin._id,
    });
    const bank2 = await CompanyBankAccount.create({
        accountCode: 'BANK-002',
        accountName: 'ICICI Operations Account',
        bankName: 'ICICI Bank',
        accountNumber: '000405091827',
        ifscCode: 'ICIC0000004',
        branch: 'BKC, Mumbai',
        accountType: 'Current',
        openingBalancePaise: 0,
        currentBalancePaise: 0,
        isPrimary: false,
        createdBy: masterAdmin._id,
    });
    const actor = { _id: masterAdmin._id, name: masterAdmin.name, role: masterAdmin.role };
    const partnersData = [
        {
            name: 'Aarav Mehta',
            mobile: '+91 98201 11223',
            email: 'aarav.mehta@apexpartners.in',
            address: 'Worli Sea Face, Mumbai',
            joiningDate: '2026-04-01',
            initialCapitalRupees: 1500000,
            partnershipPercentage: 30,
            panNumber: 'ABCPM1234A',
            bankDetails: {
                accountHolderName: 'Aarav Mehta',
                bankName: 'HDFC Bank',
                accountNumber: '001101928374',
                ifscCode: 'HDFC0000011',
                upiId: 'aarav@okhdfcbank',
            },
        },
        {
            name: 'Priya Sharma',
            mobile: '+91 98202 22334',
            email: 'priya.sharma@apexpartners.in',
            address: 'Bandra West, Mumbai',
            joiningDate: '2026-04-01',
            initialCapitalRupees: 1250000,
            partnershipPercentage: 25,
            panNumber: 'BCDPS5678B',
            bankDetails: {
                accountHolderName: 'Priya Sharma',
                bankName: 'ICICI Bank',
                accountNumber: '002201928374',
                ifscCode: 'ICIC0000022',
                upiId: 'priya@okicici',
            },
        },
        {
            name: 'Rohan Verma',
            mobile: '+91 98203 33445',
            email: 'rohan.verma@apexpartners.in',
            address: 'Juhu, Mumbai',
            joiningDate: '2026-04-01',
            initialCapitalRupees: 1250000,
            partnershipPercentage: 25,
            panNumber: 'CDEPV9012C',
            bankDetails: {
                accountHolderName: 'Rohan Verma',
                bankName: 'Axis Bank',
                accountNumber: '003301928374',
                ifscCode: 'UTIB0000033',
                upiId: 'rohan@okaxis',
            },
        },
        {
            name: 'Neha Kapoor',
            mobile: '+91 98204 44556',
            email: 'neha.kapoor@apexpartners.in',
            address: 'Powai, Mumbai',
            joiningDate: '2026-04-01',
            initialCapitalRupees: 1000000,
            partnershipPercentage: 20,
            panNumber: 'DEFPK3456D',
            bankDetails: {
                accountHolderName: 'Neha Kapoor',
                bankName: 'Kotak Mahindra Bank',
                accountNumber: '004401928374',
                ifscCode: 'KKBK0000044',
                upiId: 'neha@kotak',
            },
        },
    ];
    const createdPartners = [];
    for (let i = 0; i < partnersData.length; i++) {
        const p = await createPartnerRecord(partnersData[i], actor);
        createdPartners.push(p);
        await postDepositTransaction({
            partnerId: p._id.toString(),
            amountPaise: toPaise(partnersData[i].initialCapitalRupees),
            depositDate: '2026-04-02',
            paymentMethod: 'Bank',
            bankAccountId: i % 2 === 0 ? bank1._id.toString() : bank2._id.toString(),
            referenceNumber: `NEFT-INIT-2026-00${i + 1}`,
            category: 'Initial Capital',
            description: `Initial capital contribution from ${p.name}`,
        }, actor);
    }
    await postDepositTransaction({
        partnerId: createdPartners[0]._id.toString(),
        amountPaise: toPaise(250000),
        depositDate: '2026-05-15',
        paymentMethod: 'Bank',
        bankAccountId: bank1._id.toString(),
        referenceNumber: 'RTGS-CAP-2026-101',
        category: 'Additional Capital',
        description: 'Q1 expansion additional capital contribution',
    }, actor);
    await postDepositTransaction({
        partnerId: createdPartners[1]._id.toString(),
        amountPaise: toPaise(400000),
        depositDate: '2026-06-10',
        paymentMethod: 'Bank',
        bankAccountId: bank2._id.toString(),
        referenceNumber: 'NEFT-LOAN-2026-201',
        category: 'Partner Loan',
        description: 'Working capital bridge loan from Priya Sharma',
    }, actor);
    await postDepositTransaction({
        partnerId: createdPartners[2]._id.toString(),
        amountPaise: toPaise(150000),
        depositDate: '2026-07-05',
        paymentMethod: 'Cash',
        cashAccountId: cashAccount._id.toString(),
        referenceNumber: 'CASH-DEP-2026-301',
        category: 'Temporary Funds',
        description: 'Petty cash imprest deposit by Rohan Verma',
    }, actor);
    await createWithdrawalRequest({
        partnerId: createdPartners[1]._id.toString(),
        amountPaise: toPaise(100000),
        withdrawalDate: '2026-08-12',
        paymentMethod: 'Bank',
        bankAccountId: bank2._id.toString(),
        referenceNumber: 'IMPS-REPAY-2026-401',
        category: 'Loan Repayment',
        description: 'Partial principal repayment on partner loan',
        autoApproveIfPermitted: true,
    }, { ...actor, canApprove: true });
    await createWithdrawalRequest({
        partnerId: createdPartners[2]._id.toString(),
        amountPaise: toPaise(60000),
        withdrawalDate: '2026-09-04',
        paymentMethod: 'UPI',
        bankAccountId: bank1._id.toString(),
        referenceNumber: 'UPI-DRAW-2026-501',
        category: 'Personal Drawing',
        description: 'Monthly partner personal drawing',
        autoApproveIfPermitted: true,
    }, { ...actor, canApprove: true });
    await createWithdrawalRequest({
        partnerId: createdPartners[3]._id.toString(),
        amountPaise: toPaise(45000),
        withdrawalDate: '2026-11-20',
        paymentMethod: 'Bank',
        bankAccountId: bank1._id.toString(),
        referenceNumber: 'NEFT-EXP-2026-601',
        category: 'Expense Reimbursement',
        description: 'Client travel & conference expense reimbursement',
        autoApproveIfPermitted: false,
    }, { ...actor, canApprove: false });
    await createAndPostProfitLossAllocation({
        allocationType: 'profit',
        totalAmountPaise: toPaise(600000),
        allocationDate: '2026-09-30',
        financialYear: '2026-27',
        description: 'H1 FY2026-27 Distributable Net Profit Allocation',
        autoApprove: true,
    }, { ...actor, canApprove: true });
    console.log('Seed completed successfully.');
    console.log('Master Admin Login: admin@gmail.com / Admin@123');
    await disconnectDatabase();
}
seed().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
});
//# sourceMappingURL=seed.js.map