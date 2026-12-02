import { Response } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { GST_MODES, INVOICE_TYPES, Invoice } from '../models/Invoice.js';
import { InvoiceItem } from '../models/InvoiceItem.js';
import {
  cancelInvoiceRecord,
  createInvoiceRecord,
  renderInvoicePdf,
} from '../services/billingService.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { toPaise } from '../utils/money.js';

export const createInvoiceSchema = z.object({
  invoiceNumber: z.string().trim().optional(),
  invoicePrefix: z.string().trim().optional(),
  invoiceType: z.enum(INVOICE_TYPES),
  clientId: z.string().min(1),
  projectId: z.string().optional(),
  invoiceDate: z.string().min(1),
  dueDate: z.string().min(1),
  discountRupees: z.coerce.number().min(0).default(0),
  gstType: z.enum(GST_MODES).default('CGST_SGST'),
  gstPercentage: z.coerce.number().min(0).max(100).default(18),
  items: z
    .array(
      z.object({
        description: z.string().trim().min(1),
        hsnSacCode: z.string().trim().optional(),
        quantity: z.coerce.number().positive(),
        unitPriceRupees: z.coerce.number().min(0),
      }),
    )
    .min(1),
  notes: z.string().trim().optional(),
  termsAndConditions: z.string().trim().optional(),
  digitalPaymentDetails: z.string().trim().optional(),
});

export const listInvoices = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { clientId, projectId, invoiceType, paymentStatus } = req.query as Record<
    string,
    string | undefined
  >;
  const filter: Record<string, unknown> = {};
  if (clientId) filter.clientId = clientId;
  if (projectId) filter.projectId = projectId;
  if (invoiceType) filter.invoiceType = invoiceType;
  if (paymentStatus) filter.paymentStatus = paymentStatus;

  const invoices = await Invoice.find(filter)
    .populate('clientId', 'clientCode name companyName email')
    .populate('projectId', 'projectCode projectName')
    .sort({ invoiceDate: -1, createdAt: -1 })
    .lean();

  res.json({ success: true, data: invoices });
});

export const getInvoiceById = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const invoice = await Invoice.findById(req.params.id)
    .populate('clientId')
    .populate('projectId', 'projectCode projectName')
    .lean();
  if (!invoice) throw new AppError('Invoice not found', 404, 'INVOICE_NOT_FOUND');

  const items = await InvoiceItem.find({ invoiceId: invoice._id }).sort({ lineNumber: 1 }).lean();
  res.json({ success: true, data: { invoice, items } });
});

export const createInvoice = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const body = req.body;
  const invoice = await createInvoiceRecord(
    {
      invoiceNumber: body.invoiceNumber,
      invoicePrefix: body.invoicePrefix,
      invoiceType: body.invoiceType,
      clientId: body.clientId,
      projectId: body.projectId,
      invoiceDate: body.invoiceDate,
      dueDate: body.dueDate,
      discountPaise: toPaise(body.discountRupees || 0),
      gstType: body.gstType,
      gstPercentage: body.gstPercentage,
      items: body.items.map(
        (i: { description: string; hsnSacCode?: string; quantity: number; unitPriceRupees: number }) => ({
          description: i.description,
          hsnSacCode: i.hsnSacCode,
          quantity: i.quantity,
          unitPricePaise: toPaise(i.unitPriceRupees),
        }),
      ),
      notes: body.notes,
      termsAndConditions: body.termsAndConditions,
      digitalPaymentDetails: body.digitalPaymentDetails,
    },
    { _id: req.user!._id, name: req.user!.name, role: req.user!.role },
    { ip: req.ip, userAgent: req.headers['user-agent'] },
  );

  res.status(201).json({ success: true, data: invoice });
});

export const cancelInvoice = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const invoice = await cancelInvoiceRecord(
    String(req.params.id),
    req.body.reason || 'Cancelled by admin',
    { _id: req.user!._id, name: req.user!.name, role: req.user!.role },
    { ip: req.ip, userAgent: req.headers['user-agent'] },
  );
  res.json({ success: true, data: invoice });
});

export const downloadInvoicePdf = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const pdf = await renderInvoicePdf(String(req.params.id));
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="invoice-${req.params.id}.pdf"`);
  res.send(pdf);
});
