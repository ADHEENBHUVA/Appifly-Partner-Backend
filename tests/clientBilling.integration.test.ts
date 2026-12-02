import fs from 'fs';
import { MongoMemoryReplSet, MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { CashAccount } from '../src/models/CashAccount.js';
import { CompanyBankAccount } from '../src/models/CompanyBankAccount.js';
import { User } from '../src/models/User.js';
import { ensureBootstrapData } from '../src/utils/bootstrap.js';

const SYSTEM_MONGOD = 'C:\\Program Files\\MongoDB\\Server\\8.3\\bin\\mongod.exe';

describe('Client Management, Project Billing & Business Income Integration Tests', () => {
  let mongoServer: MongoMemoryReplSet | MongoMemoryServer;
  const app = createApp();
  let token = '';
  let bankId = '';
  let cashId = '';
  let clientId = '';
  let project1Id = '';
  let project2Id = '';
  let gstInvoiceId = '';
  let advancePaymentId = '';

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
      mongoServer = await MongoMemoryServer.create({ binary: binaryOpts });
    }
    await connectDatabase(mongoServer.getUri());
    await ensureBootstrapData();

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@gmail.com', password: 'Admin@123' });
    token = loginRes.body.data.accessToken;

    const sa = await User.findOne({ email: 'admin@gmail.com' });
    const cash = await CashAccount.findOne({ accountCode: 'CASH-001' });
    cashId = cash!._id.toString();

    const bank = await CompanyBankAccount.create({
      accountCode: 'BANK-C01',
      accountName: 'HDFC Business',
      bankName: 'HDFC Bank',
      accountNumber: '998877665544',
      ifscCode: 'HDFC0000099',
      openingBalancePaise: 0,
      currentBalancePaise: 0,
      isPrimary: true,
      createdBy: sa!._id,
    });
    bankId = bank._id.toString();
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoServer) await mongoServer.stop();
  });

  it('creates client, multiple projects, GST & Non-GST invoices, and prevents duplicate receipts', async () => {
    const cRes = await request(app)
      .post('/api/v1/clients')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Acme Corp',
        companyName: 'Acme Technologies Pvt Ltd',
        mobile: '9876543210',
        email: 'billing@acme.in',
        gstNumber: '27AABCA1234D1Z5',
      });
    expect(cRes.status).toBe(201);
    clientId = cRes.body.data._id;

    const p1 = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({
        clientId,
        projectName: 'ERP Implementation',
        startDate: '2026-04-01',
        contractAmountRupees: 100000,
        gstApplicable: true,
        gstPercentage: 18,
      });
    expect(p1.status).toBe(201);
    expect(p1.body.data.totalProjectAmountPaise).toBe(11800000);
    project1Id = p1.body.data._id;

    const p2 = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({
        clientId,
        projectName: 'Mobile App',
        startDate: '2026-05-01',
        contractAmountRupees: 50000,
        gstApplicable: false,
      });
    expect(p2.status).toBe(201);
    project2Id = p2.body.data._id;

    // GST Invoice (₹1,00,000 + 18% GST = ₹1,18,000)
    const inv1 = await request(app)
      .post('/api/v1/invoices')
      .set('Authorization', `Bearer ${token}`)
      .send({
        invoiceType: 'GST Invoice',
        clientId,
        projectId: project1Id,
        invoiceDate: '2026-04-05',
        dueDate: '2026-04-20',
        gstType: 'CGST_SGST',
        gstPercentage: 18,
        items: [{ description: 'Phase 1 Milestone', quantity: 1, unitPriceRupees: 100000 }],
      });
    expect(inv1.status).toBe(201);
    expect(inv1.body.data.cgstPaise).toBe(900000);
    expect(inv1.body.data.sgstPaise).toBe(900000);
    expect(inv1.body.data.totalAmountPaise).toBe(11800000);
    gstInvoiceId = inv1.body.data._id;

    // Non-GST Invoice
    const inv2 = await request(app)
      .post('/api/v1/invoices')
      .set('Authorization', `Bearer ${token}`)
      .send({
        invoiceType: 'Non-GST Invoice',
        clientId,
        projectId: project2Id,
        invoiceDate: '2026-05-05',
        dueDate: '2026-05-20',
        gstType: 'NONE',
        gstPercentage: 0,
        items: [{ description: 'UI Design', quantity: 1, unitPriceRupees: 50000 }],
      });
    expect(inv2.status).toBe(201);
    expect(inv2.body.data.totalAmountPaise).toBe(5000000);

    // Partial payment ₹50,000 against GST Invoice
    const pay1 = await request(app)
      .post('/api/v1/client-payments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        clientId,
        projectId: project1Id,
        invoiceId: gstInvoiceId,
        paymentDate: '2026-04-10',
        amountRupees: 50000,
        paymentMethod: 'Bank Transfer',
        bankAccountId: bankId,
        referenceNumber: 'UTR-CL-001',
        category: 'Partial',
        description: 'First partial payment',
      });
    expect(pay1.status).toBe(201);

    // Duplicate reference number blocked
    const dup = await request(app)
      .post('/api/v1/client-payments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        clientId,
        projectId: project1Id,
        paymentDate: '2026-04-11',
        amountRupees: 1000,
        paymentMethod: 'Bank Transfer',
        bankAccountId: bankId,
        referenceNumber: 'UTR-CL-001',
        category: 'Partial',
        description: 'Duplicate ref',
      });
    expect(dup.status).toBe(409);

    const bankAfter = await CompanyBankAccount.findById(bankId);
    expect(bankAfter!.currentBalancePaise).toBe(5000000);
  });

  it('handles unallocated advances, allocation without double-counting, cheque clearance, refunds & reversals', async () => {
    // 1. Unallocated Advance ₹30,000 via Cash
    const adv = await request(app)
      .post('/api/v1/client-payments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        clientId,
        paymentDate: '2026-04-15',
        amountRupees: 30000,
        paymentMethod: 'Cash',
        cashAccountId: cashId,
        referenceNumber: 'CASH-ADV-001',
        category: 'Advance',
        description: 'Client advance retainer',
      });
    expect(adv.status).toBe(201);
    expect(adv.body.data.unallocatedAdvancePaise).toBe(3000000);
    advancePaymentId = adv.body.data._id;

    // 2. Allocate ₹30,000 to GST Invoice (Cash balance must stay ₹30,000, not ₹60,000!)
    const alloc = await request(app)
      .post('/api/v1/client-payments/advances/allocate')
      .set('Authorization', `Bearer ${token}`)
      .send({
        paymentId: advancePaymentId,
        invoiceId: gstInvoiceId,
        allocatedAmountRupees: 30000,
      });
    expect(alloc.status).toBe(201);

    const cashAfter = await CashAccount.findById(cashId);
    expect(cashAfter!.currentBalancePaise).toBe(3000000);

    // 3. Cheque payment stays pending_clearance until cleared
    const chq = await request(app)
      .post('/api/v1/client-payments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        clientId,
        projectId: project1Id,
        invoiceId: gstInvoiceId,
        paymentDate: '2026-04-18',
        amountRupees: 38000,
        paymentMethod: 'Cheque',
        bankAccountId: bankId,
        chequeNumber: 'CHQ-1001',
        category: 'Final',
        description: 'Final cheque payment',
      });
    expect(chq.status).toBe(201);
    expect(chq.body.data.status).toBe('pending_clearance');

    const clearRes = await request(app)
      .post(`/api/v1/client-payments/${chq.body.data._id}/clear-cheque`)
      .set('Authorization', `Bearer ${token}`);
    expect(clearRes.status).toBe(200);
    expect(clearRes.body.data.status).toBe('approved');

    // Bank now has 50,000 + 38,000 = 88,000
    const bankAfterCheque = await CompanyBankAccount.findById(bankId);
    expect(bankAfterCheque!.currentBalancePaise).toBe(8800000);

    // 4. Refund ₹8,000 against cheque receipt
    const refRes = await request(app)
      .post('/api/v1/client-payments/refunds')
      .set('Authorization', `Bearer ${token}`)
      .send({
        originalPaymentId: chq.body.data._id,
        refundDate: '2026-04-25',
        amountRupees: 8000,
        reason: 'Overpayment adjustment',
        paymentMethod: 'Bank Transfer',
        bankAccountId: bankId,
      });
    expect(refRes.status).toBe(201);

    const bankAfterRefund = await CompanyBankAccount.findById(bankId);
    expect(bankAfterRefund!.currentBalancePaise).toBe(8000000);

    // 5. Client Ledger & Dashboard & Reports
    const ledgerRes = await request(app)
      .get(`/api/v1/client-payments/ledger/${clientId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(ledgerRes.status).toBe(200);
    expect(ledgerRes.body.data.summary.paymentsReceivedPaise).toBe(11800000);
    expect(ledgerRes.body.data.summary.refundsPaise).toBe(800000);

    const dashRes = await request(app)
      .get('/api/v1/dashboard/clients')
      .set('Authorization', `Bearer ${token}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.summary.totalClientIncomeReceivedPaise).toBe(11800000);
  });
});
