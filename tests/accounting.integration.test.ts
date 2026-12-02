import fs from 'fs';
import { MongoMemoryReplSet, MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { CashAccount } from '../src/models/CashAccount.js';
import { CompanyBankAccount } from '../src/models/CompanyBankAccount.js';
import { CompanySettings } from '../src/models/CompanySettings.js';
import { FinancialYear } from '../src/models/FinancialYear.js';
import { JournalEntry } from '../src/models/JournalEntry.js';
import { JournalEntryLine } from '../src/models/JournalEntryLine.js';
import { PartnerCapitalAccount } from '../src/models/PartnerCapitalAccount.js';
import { PartnerCurrentAccount } from '../src/models/PartnerCurrentAccount.js';
import { PartnerLoanAccount } from '../src/models/PartnerLoanAccount.js';
import { User } from '../src/models/User.js';
import { hashPassword } from '../src/services/authService.js';
import { ensureBootstrapData } from '../src/utils/bootstrap.js';

const SYSTEM_MONGOD = 'C:\\Program Files\\MongoDB\\Server\\8.3\\bin\\mongod.exe';

describe('Partner Management System - End-to-End Financial & Security Integration Tests', () => {
  let mongoServer: MongoMemoryReplSet | MongoMemoryServer;
  const app = createApp();

  let superAdminToken = '';
  let superAdminRefresh = '';
  let adminToken = '';
  let viewerToken = '';

  let bank1Id = '';
  let bank2Id = '';
  let cashId = '';
  const partnerIds: string[] = [];

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    const hasLocalMongod = fs.existsSync(SYSTEM_MONGOD);
    const binaryOpts = hasLocalMongod ? { systemBinary: SYSTEM_MONGOD } : undefined;

    try {
      mongoServer = await MongoMemoryReplSet.create({
        replSet: { count: 1, storageEngine: 'wiredTiger' },
        binary: binaryOpts,
      });
    } catch {
      mongoServer = await MongoMemoryServer.create({
        binary: binaryOpts,
      });
    }

    await connectDatabase(mongoServer.getUri());

    await CompanySettings.create({
      companyName: 'Test Partners LLP',
      legalName: 'Test Partners LLP',
      accountingPolicy: {
        requireWithdrawalApproval: true,
        withdrawalApprovalThresholdPaise: 0,
        requireDepositApproval: false,
        allowNegativeCashOrBank: false,
        allowNegativePartnerCapital: false,
        allowProfitRatioDeviation: false,
        profitSharingBasis: 'partnership_percentage',
        interestOnCapitalPercent: 0,
        interestOnLoanPercent: 0,
      },
    });

    await FinancialYear.create({
      label: '2026-27',
      startDate: new Date('2026-04-01T00:00:00.000Z'),
      endDate: new Date('2027-03-31T23:59:59.999Z'),
      status: 'open',
      isCurrent: true,
    });

    const pass = await hashPassword('Test@1234');
    const sa = await User.create({
      name: 'Super Admin',
      email: 'sa@test.com',
      passwordHash: pass,
      role: 'Super Admin',
    });
    await User.create({
      name: 'Admin User',
      email: 'admin@test.com',
      passwordHash: pass,
      role: 'Admin',
    });
    await User.create({
      name: 'Viewer User',
      email: 'viewer@test.com',
      passwordHash: pass,
      role: 'Viewer',
    });

    const cash = await CashAccount.create({
      accountCode: 'CASH-001',
      accountName: 'Main Cash',
      openingBalancePaise: 0,
      currentBalancePaise: 0,
      createdBy: sa._id,
    });
    cashId = cash._id.toString();

    const bank1 = await CompanyBankAccount.create({
      accountCode: 'BANK-001',
      accountName: 'HDFC Primary',
      bankName: 'HDFC Bank',
      accountNumber: '111122223333',
      ifscCode: 'HDFC0000001',
      openingBalancePaise: 0,
      currentBalancePaise: 0,
      isPrimary: true,
      createdBy: sa._id,
    });
    bank1Id = bank1._id.toString();

    const bank2 = await CompanyBankAccount.create({
      accountCode: 'BANK-002',
      accountName: 'ICICI Secondary',
      bankName: 'ICICI Bank',
      accountNumber: '444455556666',
      ifscCode: 'ICIC0000002',
      openingBalancePaise: 0,
      currentBalancePaise: 0,
      isPrimary: false,
      createdBy: sa._id,
    });
    bank2Id = bank2._id.toString();
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoServer) await mongoServer.stop();
  });

  it('authenticates users, enforces JWT protection, and rotates refresh tokens securely', async () => {
    const unauth = await request(app).get('/api/v1/partners');
    expect(unauth.status).toBe(401);

    const saLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'sa@test.com', password: 'Test@1234' });
    expect(saLogin.status).toBe(200);
    superAdminToken = saLogin.body.data.accessToken;
    superAdminRefresh = saLogin.body.data.refreshToken;

    // Rotate refresh token
    const refreshed = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: superAdminRefresh });
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.refreshToken).not.toBe(superAdminRefresh);

    // Replay of old refresh token must fail (reuse detection)
    const replay = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: superAdminRefresh });
    expect(replay.status).toBe(401);

    // Re-login Super Admin for subsequent tests
    const saRelogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'sa@test.com', password: 'Test@1234' });
    superAdminToken = saRelogin.body.data.accessToken;

    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@test.com', password: 'Test@1234' });
    adminToken = adminLogin.body.data.accessToken;

    const viewerLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'viewer@test.com', password: 'Test@1234' });
    viewerToken = viewerLogin.body.data.accessToken;
  });

  it('creates 4 partners and allows adding additional partners dynamically', async () => {
    const specs = [
      { name: 'Partner One', email: 'p1@test.com', mobile: '9999900001', pct: 25 },
      { name: 'Partner Two', email: 'p2@test.com', mobile: '9999900002', pct: 25 },
      { name: 'Partner Three', email: 'p3@test.com', mobile: '9999900003', pct: 25 },
      { name: 'Partner Four', email: 'p4@test.com', mobile: '9999900004', pct: 25 },
    ];

    for (const s of specs) {
      const res = await request(app)
        .post('/api/v1/partners')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          name: s.name,
          email: s.email,
          mobile: s.mobile,
          joiningDate: '2026-04-01',
          initialCapitalRupees: 100000,
          partnershipPercentage: s.pct,
        });
      expect(res.status).toBe(201);
      partnerIds.push(res.body.data.partner._id);
    }

    // Viewer cannot create partners
    const viewerCreate = await request(app)
      .post('/api/v1/partners')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({
        name: 'Unauthorized Partner',
        email: 'unauth@test.com',
        mobile: '9999900099',
        joiningDate: '2026-04-01',
        initialCapitalRupees: 0,
        partnershipPercentage: 0,
      });
    expect(viewerCreate.status).toBe(403);
  });

  it('deposits correctly increase partner capital or loan account and bank/cash balances', async () => {
    // 1. Initial Capital deposit of ₹1,00,000 for Partner 1 into Bank 1
    const capDep = await request(app)
      .post('/api/v1/transactions/deposits')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partnerId: partnerIds[0],
        amountRupees: 100000,
        depositDate: '2026-04-05',
        paymentMethod: 'Bank',
        bankAccountId: bank1Id,
        referenceNumber: 'REF-CAP-001',
        category: 'Initial Capital',
        description: 'Initial capital contribution',
        idempotencyKey: 'idem-cap-001',
      });
    expect(capDep.status).toBe(201);
    expect(capDep.body.data.approvalStatus).toBe('approved');

    // 2. Partner Loan of ₹50,000 for Partner 1 into Cash
    const loanDep = await request(app)
      .post('/api/v1/transactions/deposits')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partnerId: partnerIds[0],
        amountRupees: 50000,
        depositDate: '2026-04-10',
        paymentMethod: 'Cash',
        cashAccountId: cashId,
        referenceNumber: 'REF-LOAN-001',
        category: 'Partner Loan',
        description: 'Partner bridge loan',
        idempotencyKey: 'idem-loan-001',
      });
    expect(loanDep.status).toBe(201);

    // Capital and Loan must remain strictly separate
    const capAcc = await PartnerCapitalAccount.findOne({ partnerId: partnerIds[0] });
    const loanAcc = await PartnerLoanAccount.findOne({ partnerId: partnerIds[0] });
    const bank1 = await CompanyBankAccount.findById(bank1Id);
    const cash = await CashAccount.findById(cashId);

    expect(capAcc!.currentBalancePaise).toBe(10000000);
    expect(loanAcc!.outstandingLoanPaise).toBe(5000000);
    expect(bank1!.currentBalancePaise).toBe(10000000);
    expect(cash!.currentBalancePaise).toBe(5000000);

    // Duplicate reference number prevention
    const dupRef = await request(app)
      .post('/api/v1/transactions/deposits')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partnerId: partnerIds[0],
        amountRupees: 1000,
        depositDate: '2026-04-11',
        paymentMethod: 'Bank',
        bankAccountId: bank1Id,
        referenceNumber: 'REF-CAP-001',
        category: 'Additional Capital',
        description: 'Duplicate ref attempt',
      });
    expect(dupRef.status).toBe(409);

    // Idempotency key returns original without double-crediting
    const idemRetry = await request(app)
      .post('/api/v1/transactions/deposits')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partnerId: partnerIds[0],
        amountRupees: 100000,
        depositDate: '2026-04-05',
        paymentMethod: 'Bank',
        bankAccountId: bank1Id,
        referenceNumber: 'REF-CAP-001',
        category: 'Initial Capital',
        description: 'Initial capital contribution',
        idempotencyKey: 'idem-cap-001',
      });
    expect(idemRetry.status).toBe(201);
    expect(idemRetry.body.data._id).toBe(capDep.body.data._id);
  });

  it('enforces withdrawal approval workflow and prevents unauthorized approvals', async () => {
    // Admin creates a Loan Repayment withdrawal of ₹20,000 from Cash
    const wdReq = await request(app)
      .post('/api/v1/transactions/withdrawals')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partnerId: partnerIds[0],
        amountRupees: 20000,
        withdrawalDate: '2026-05-01',
        paymentMethod: 'Cash',
        cashAccountId: cashId,
        referenceNumber: 'REF-REPAY-001',
        category: 'Loan Repayment',
        description: 'Partial loan repayment',
      });
    expect(wdReq.status).toBe(201);
    expect(wdReq.body.data.approvalStatus).toBe('pending');
    const txnId = wdReq.body.data._id;

    // Unauthorized Admin cannot approve withdrawal
    const unauthApprove = await request(app)
      .post(`/api/v1/transactions/${txnId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(unauthApprove.status).toBe(403);

    // Unauthorized Viewer cannot approve withdrawal
    const viewerApprove = await request(app)
      .post(`/api/v1/transactions/${txnId}/approve`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({});
    expect(viewerApprove.status).toBe(403);

    // Super Admin approves withdrawal -> updates loan & cash balances
    const approved = await request(app)
      .post(`/api/v1/transactions/${txnId}/approve`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({});
    expect(approved.status).toBe(200);
    expect(approved.body.data.approvalStatus).toBe('approved');

    const loanAcc = await PartnerLoanAccount.findOne({ partnerId: partnerIds[0] });
    const cash = await CashAccount.findById(cashId);
    expect(loanAcc!.totalLoanRepaidPaise).toBe(2000000);
    expect(loanAcc!.outstandingLoanPaise).toBe(3000000);
    expect(cash!.currentBalancePaise).toBe(3000000);

    // Rejected withdrawal stays in history but does NOT touch balances
    const rejReq = await request(app)
      .post('/api/v1/transactions/withdrawals')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partnerId: partnerIds[0],
        amountRupees: 5000,
        withdrawalDate: '2026-05-02',
        paymentMethod: 'Bank',
        bankAccountId: bank1Id,
        referenceNumber: 'REF-DRAW-REJ',
        category: 'Personal Drawing',
        description: 'To be rejected',
      });
    expect(rejReq.status).toBe(201);

    const rejected = await request(app)
      .post(`/api/v1/transactions/${rejReq.body.data._id}/reject`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ reason: 'Missing supporting voucher' });
    expect(rejected.status).toBe(200);
    expect(rejected.body.data.approvalStatus).toBe('rejected');

    const bank1 = await CompanyBankAccount.findById(bank1Id);
    expect(bank1!.currentBalancePaise).toBe(10000000);
  });

  it('handles internal bank transfers without changing partner capital or profit', async () => {
    const res = await request(app)
      .post('/api/v1/banking/transfers')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        transferType: 'Bank Transfer',
        amountRupees: 25000,
        transferDate: '2026-05-10',
        sourceBankAccountId: bank1Id,
        targetBankAccountId: bank2Id,
        description: 'Fund ICICI operating account',
      });
    expect(res.status).toBe(201);

    const b1 = await CompanyBankAccount.findById(bank1Id);
    const b2 = await CompanyBankAccount.findById(bank2Id);
    expect(b1!.currentBalancePaise).toBe(7500000);
    expect(b2!.currentBalancePaise).toBe(2500000);
  });

  it('reverses posted transactions cleanly and preserves immutable history', async () => {
    const dep = await request(app)
      .post('/api/v1/transactions/deposits')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        partnerId: partnerIds[1],
        amountRupees: 10000,
        depositDate: '2026-05-12',
        paymentMethod: 'Bank',
        bankAccountId: bank2Id,
        referenceNumber: 'REF-REV-TARGET',
        category: 'Additional Capital',
        description: 'Wrong partner deposit',
      });
    expect(dep.status).toBe(201);
    const origId = dep.body.data._id;

    let cap2 = await PartnerCapitalAccount.findOne({ partnerId: partnerIds[1] });
    expect(cap2!.currentBalancePaise).toBe(1000000);

    const rev = await request(app)
      .post(`/api/v1/transactions/${origId}/reverse`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ reason: 'Posted to wrong partner' });
    expect(rev.status).toBe(200);
    expect(rev.body.data.original.approvalStatus).toBe('reversed');
    expect(rev.body.data.reversal.type).toBe('Reversal');

    cap2 = await PartnerCapitalAccount.findOne({ partnerId: partnerIds[1] });
    const b2 = await CompanyBankAccount.findById(bank2Id);
    expect(cap2!.currentBalancePaise).toBe(0);
    expect(b2!.currentBalancePaise).toBe(2500000);
  });

  it('allocates profit across partners and enforces 100% ratio validation', async () => {
    const badRatio = await request(app)
      .put('/api/v1/profit-loss/ratios')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        ratios: [
          { partnerId: partnerIds[0], percentage: 50 },
          { partnerId: partnerIds[1], percentage: 20 },
        ],
      });
    expect(badRatio.status).toBe(400);

    const alloc = await request(app)
      .post('/api/v1/profit-loss')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        allocationType: 'profit',
        totalAmountRupees: 40000,
        allocationDate: '2026-09-30',
        financialYear: '2026-27',
        description: 'Half-yearly profit share',
        autoApprove: true,
      });
    expect(alloc.status).toBe(201);

    const cur1 = await PartnerCurrentAccount.findOne({ partnerId: partnerIds[0] });
    expect(cur1!.profitAllocatedPaise).toBe(1000000); // 25% of 40,000 = 10,000
  });

  it('keeps all double-entry journal records strictly balanced and generates accurate reports', async () => {
    const entries = await JournalEntry.find().lean();
    expect(entries.length).toBeGreaterThan(0);

    for (const entry of entries) {
      expect(entry.totalDebitPaise).toBe(entry.totalCreditPaise);
      const lines = await JournalEntryLine.find({ journalEntryId: entry._id }).lean();
      const sumDr = lines.reduce((s, l) => s + l.debitPaise, 0);
      const sumCr = lines.reduce((s, l) => s + l.creditPaise, 0);
      expect(sumDr).toBe(entry.totalDebitPaise);
      expect(sumCr).toBe(entry.totalCreditPaise);
    }

    const reportRes = await request(app)
      .get(`/api/v1/reports/partner-ledger?partnerId=${partnerIds[0]}`)
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(reportRes.status).toBe(200);
    expect(reportRes.body.data.closingBalancePaise).toBe(10000000);

    const pdfRes = await request(app)
      .get('/api/v1/reports/complete-financial-statement?format=pdf')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');

    const csvRes = await request(app)
      .get('/api/v1/reports/partner-capital?format=csv')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain('Partner One');
  });

  it('bootstraps admin@gmail.com / Admin@123 and tracks Activity Log per created Master Admin ID', async () => {
    await ensureBootstrapData();

    const masterLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@gmail.com', password: 'Admin@123' });
    expect(masterLogin.status).toBe(200);
    expect(masterLogin.body.data.user.role).toBe('Master Admin');
    const masterToken = masterLogin.body.data.accessToken;

    // Create a second Master Admin ID & Password
    const createRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${masterToken}`)
      .send({
        name: 'Partner Admin 2',
        email: 'partner2@gmail.com',
        password: 'MyPass@123',
        role: 'Master Admin',
      });
    expect(createRes.status).toBe(201);
    const secondUserId = createRes.body.data.id;

    // Login with the newly created ID & Password
    const secondLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'partner2@gmail.com', password: 'MyPass@123' });
    expect(secondLogin.status).toBe(200);
    const secondToken = secondLogin.body.data.accessToken;

    // Verify Activity Log filters by secondUserId and includes actorEmail
    const auditRes = await request(app)
      .get(`/api/v1/audit-logs?actorId=${secondUserId}`)
      .set('Authorization', `Bearer ${secondToken}`);
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.data.length).toBeGreaterThanOrEqual(1);
    expect(auditRes.body.data[0].actorEmail).toBe('partner2@gmail.com');
  });
});
