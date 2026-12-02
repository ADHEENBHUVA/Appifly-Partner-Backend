import mongoose from 'mongoose';
import PDFDocument from 'pdfkit';
import { runInTransaction } from '../config/database.js';
import { Client } from '../models/Client.js';
import { CompanySettings } from '../models/CompanySettings.js';
import { getNextSequence } from '../models/Counter.js';
import { CreditNote } from '../models/CreditNote.js';
import { DebitNote } from '../models/DebitNote.js';
import { Invoice } from '../models/Invoice.js';
import { InvoiceItem } from '../models/InvoiceItem.js';
import { Project } from '../models/Project.js';
import { AppError } from '../utils/errors.js';
import { formatINR, getFinancialYear } from '../utils/money.js';
import { recordAuditLog } from './auditService.js';
export async function createInvoiceRecord(input, actor, meta = {}) {
    return runInTransaction(async (session) => {
        const client = await Client.findById(input.clientId).session(session || null);
        if (!client)
            throw new AppError('Client not found', 404, 'CLIENT_NOT_FOUND');
        if (input.projectId) {
            const project = await Project.findById(input.projectId).session(session || null);
            if (!project)
                throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
        }
        const invoiceDate = new Date(input.invoiceDate);
        const dueDate = new Date(input.dueDate);
        const fy = getFinancialYear(invoiceDate);
        const prefix = (input.invoicePrefix || 'INV').trim().toUpperCase();
        let invoiceNumber = input.invoiceNumber?.trim().toUpperCase();
        if (invoiceNumber) {
            const dup = await Invoice.findOne({ invoiceNumber }).session(session || null);
            if (dup) {
                throw new AppError(`Duplicate invoice number: ${invoiceNumber}`, 409, 'DUPLICATE_INVOICE');
            }
        }
        else {
            const seq = await getNextSequence(`inv_${prefix}_${fy}`, session);
            invoiceNumber = `${prefix}-${fy}-${String(seq).padStart(5, '0')}`;
        }
        const subtotalPaise = input.items.reduce((sum, item) => sum + Math.round(item.quantity * item.unitPricePaise), 0);
        const discountPaise = Math.min(subtotalPaise, Math.max(0, input.discountPaise || 0));
        const taxableAmountPaise = subtotalPaise - discountPaise;
        const isGst = input.invoiceType === 'GST Invoice' && input.gstType !== 'NONE';
        const gstPct = isGst ? Math.max(0, input.gstPercentage) : 0;
        const totalGstPaise = isGst ? Math.round((taxableAmountPaise * gstPct) / 100) : 0;
        let cgstPaise = 0;
        let sgstPaise = 0;
        let igstPaise = 0;
        if (isGst) {
            if (input.gstType === 'CGST_SGST') {
                cgstPaise = Math.floor(totalGstPaise / 2);
                sgstPaise = totalGstPaise - cgstPaise;
            }
            else if (input.gstType === 'IGST') {
                igstPaise = totalGstPaise;
            }
        }
        const totalAmountPaise = taxableAmountPaise + totalGstPaise;
        const [invoice] = await Invoice.create([
            {
                invoiceNumber,
                invoicePrefix: prefix,
                invoiceType: input.invoiceType,
                clientId: client._id,
                projectId: input.projectId ? new mongoose.Types.ObjectId(input.projectId) : undefined,
                invoiceDate,
                dueDate,
                financialYear: fy,
                subtotalPaise,
                discountPaise,
                taxableAmountPaise,
                gstType: isGst ? input.gstType : 'NONE',
                gstPercentage: gstPct,
                cgstPaise,
                sgstPaise,
                igstPaise,
                totalAmountPaise,
                paidAmountPaise: 0,
                refundedAmountPaise: 0,
                outstandingAmountPaise: totalAmountPaise,
                paymentStatus: 'unpaid',
                notes: input.notes,
                termsAndConditions: input.termsAndConditions,
                digitalPaymentDetails: input.digitalPaymentDetails,
                createdBy: actor._id,
            },
        ], { session: session || undefined });
        const itemDocs = input.items.map((item, idx) => ({
            invoiceId: invoice._id,
            lineNumber: idx + 1,
            description: item.description,
            hsnSacCode: item.hsnSacCode,
            quantity: item.quantity,
            unitPricePaise: item.unitPricePaise,
            amountPaise: Math.round(item.quantity * item.unitPricePaise),
        }));
        await InvoiceItem.insertMany(itemDocs, { session: session || undefined });
        if (input.invoiceType === 'Credit Note') {
            await CreditNote.create([
                {
                    noteNumber: invoiceNumber,
                    clientId: client._id,
                    projectId: invoice.projectId,
                    invoiceId: invoice._id,
                    noteDate: invoiceDate,
                    financialYear: fy,
                    amountPaise: totalAmountPaise,
                    reason: input.notes || 'Credit Note issued',
                    createdBy: actor._id,
                },
            ], { session: session || undefined });
        }
        else if (input.invoiceType === 'Debit Note') {
            await DebitNote.create([
                {
                    noteNumber: invoiceNumber,
                    clientId: client._id,
                    projectId: invoice.projectId,
                    invoiceId: invoice._id,
                    noteDate: invoiceDate,
                    financialYear: fy,
                    amountPaise: totalAmountPaise,
                    reason: input.notes || 'Debit Note issued',
                    createdBy: actor._id,
                },
            ], { session: session || undefined });
        }
        await recordAuditLog({
            module: 'invoices',
            action: 'create',
            entityType: 'Invoice',
            entityId: invoice._id,
            entityRef: invoice.invoiceNumber,
            actorId: actor._id,
            actorName: actor.name,
            actorRole: actor.role,
            updatedValues: {
                invoiceType: invoice.invoiceType,
                clientId: client._id,
                totalAmountPaise,
            },
            ipAddress: meta.ip,
            userAgent: meta.userAgent,
            session,
        });
        return invoice;
    });
}
export async function cancelInvoiceRecord(invoiceId, reason, actor, meta = {}) {
    const invoice = await Invoice.findById(invoiceId);
    if (!invoice)
        throw new AppError('Invoice not found', 404, 'INVOICE_NOT_FOUND');
    if (invoice.paymentStatus === 'cancelled') {
        throw new AppError('Invoice is already cancelled', 400, 'ALREADY_CANCELLED');
    }
    if (invoice.paidAmountPaise > invoice.refundedAmountPaise) {
        throw new AppError('Cannot cancel an invoice with active received payments. Refund or reverse payments first.', 400, 'INVOICE_HAS_PAYMENTS');
    }
    invoice.paymentStatus = 'cancelled';
    invoice.outstandingAmountPaise = 0;
    invoice.cancelledAt = new Date();
    invoice.cancelledBy = actor._id;
    invoice.cancellationReason = reason;
    await invoice.save();
    await recordAuditLog({
        module: 'invoices',
        action: 'update',
        entityType: 'Invoice',
        entityId: invoice._id,
        entityRef: invoice.invoiceNumber,
        actorId: actor._id,
        actorName: actor.name,
        actorRole: actor.role,
        previousValues: { paymentStatus: 'unpaid' },
        updatedValues: { paymentStatus: 'cancelled' },
        reason,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
    });
    return invoice;
}
export async function renderInvoicePdf(invoiceId) {
    const invoice = await Invoice.findById(invoiceId)
        .populate('clientId')
        .populate('projectId', 'projectCode projectName')
        .lean();
    if (!invoice)
        throw new AppError('Invoice not found', 404, 'INVOICE_NOT_FOUND');
    const [items, settings] = await Promise.all([
        InvoiceItem.find({ invoiceId: invoice._id }).sort({ lineNumber: 1 }).lean(),
        CompanySettings.findOne().lean(),
    ]);
    const client = invoice.clientId;
    const project = invoice.projectId;
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ margin: 40, size: 'A4' });
        const chunks = [];
        doc.on('data', (c) => chunks.push(c));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);
        doc.fontSize(18).font('Helvetica-Bold').text(settings?.companyName || 'PartnerLedger');
        doc
            .fontSize(9)
            .font('Helvetica')
            .fillColor('#475569')
            .text(settings?.address || '')
            .text(`PAN: ${settings?.panNumber || '-'}   |   GSTIN: ${settings?.gstNumber || '-'}`);
        doc.moveDown(1);
        doc
            .fillColor('#0f172a')
            .fontSize(14)
            .font('Helvetica-Bold')
            .text(`${invoice.invoiceType.toUpperCase()} — ${invoice.invoiceNumber}`);
        doc
            .fontSize(9)
            .font('Helvetica')
            .text(`Invoice Date: ${new Date(invoice.invoiceDate).toISOString().slice(0, 10)}`)
            .text(`Due Date: ${new Date(invoice.dueDate).toISOString().slice(0, 10)}`)
            .text(`Status: ${invoice.paymentStatus.toUpperCase()}`);
        doc.moveDown(0.8);
        doc.font('Helvetica-Bold').text('Bill To:');
        doc
            .font('Helvetica')
            .text(`${client.companyName ? `${client.companyName} (${client.name})` : client.name}`)
            .text(client.address || '')
            .text(`Email: ${client.email}   |   Mobile: ${client.mobile}`)
            .text(`Client GSTIN: ${client.gstNumber || 'N/A'}`);
        if (project?.projectName) {
            doc.text(`Project: ${project.projectCode} — ${project.projectName}`);
        }
        doc.moveDown(1);
        // Table Header
        const startX = 40;
        const width = doc.page.width - 80;
        let y = doc.y;
        doc.rect(startX, y, width, 20).fill('#f1f5f9');
        doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(8);
        doc.text('#', startX + 4, y + 6, { width: 25 });
        doc.text('Description', startX + 30, y + 6, { width: 240 });
        doc.text('Qty', startX + 280, y + 6, { width: 50, align: 'right' });
        doc.text('Unit Price', startX + 340, y + 6, { width: 80, align: 'right' });
        doc.text('Amount', startX + 430, y + 6, { width: 80, align: 'right' });
        y += 24;
        doc.font('Helvetica').fontSize(8);
        for (const item of items) {
            doc.text(String(item.lineNumber), startX + 4, y, { width: 25 });
            doc.text(item.description, startX + 30, y, { width: 240 });
            doc.text(String(item.quantity), startX + 280, y, { width: 50, align: 'right' });
            doc.text(formatINR(item.unitPricePaise), startX + 340, y, { width: 80, align: 'right' });
            doc.text(formatINR(item.amountPaise), startX + 430, y, { width: 80, align: 'right' });
            y += 18;
        }
        doc.moveDown(1);
        y = Math.max(doc.y, y + 10);
        doc.font('Helvetica').fontSize(9);
        doc.text(`Subtotal: ${formatINR(invoice.subtotalPaise)}`, startX + 300, y, { align: 'right', width: 210 });
        if (invoice.discountPaise > 0) {
            y += 14;
            doc.text(`Discount: -${formatINR(invoice.discountPaise)}`, startX + 300, y, { align: 'right', width: 210 });
        }
        if (invoice.cgstPaise > 0) {
            y += 14;
            doc.text(`CGST (${invoice.gstPercentage / 2}%): ${formatINR(invoice.cgstPaise)}`, startX + 300, y, { align: 'right', width: 210 });
            y += 14;
            doc.text(`SGST (${invoice.gstPercentage / 2}%): ${formatINR(invoice.sgstPaise)}`, startX + 300, y, { align: 'right', width: 210 });
        }
        if (invoice.igstPaise > 0) {
            y += 14;
            doc.text(`IGST (${invoice.gstPercentage}%): ${formatINR(invoice.igstPaise)}`, startX + 300, y, { align: 'right', width: 210 });
        }
        y += 16;
        doc.font('Helvetica-Bold').fontSize(11);
        doc.text(`Total: ${formatINR(invoice.totalAmountPaise)}`, startX + 300, y, { align: 'right', width: 210 });
        y += 14;
        doc.font('Helvetica').fontSize(9);
        doc.text(`Paid: ${formatINR(invoice.paidAmountPaise)}   |   Outstanding: ${formatINR(invoice.outstandingAmountPaise)}`, startX + 200, y, { align: 'right', width: 310 });
        if (invoice.digitalPaymentDetails || invoice.termsAndConditions) {
            doc.moveDown(2);
            doc.fontSize(8).fillColor('#475569');
            if (invoice.digitalPaymentDetails) {
                doc.text(`Payment Details: ${invoice.digitalPaymentDetails}`);
            }
            if (invoice.termsAndConditions) {
                doc.text(`Terms: ${invoice.termsAndConditions}`);
            }
        }
        doc.end();
    });
}
//# sourceMappingURL=billingService.js.map