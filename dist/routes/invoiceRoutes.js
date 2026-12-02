import { Router } from 'express';
import { cancelInvoice, createInvoice, createInvoiceSchema, downloadInvoicePdf, getInvoiceById, listInvoices, } from '../controllers/invoiceController.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
const router = Router();
router.use(authenticate);
router.get('/', requirePermission('invoices', 'view'), listInvoices);
router.get('/:id', requirePermission('invoices', 'view'), getInvoiceById);
router.get('/:id/pdf', requirePermission('invoices', 'view'), downloadInvoicePdf);
router.post('/', requirePermission('invoices', 'create'), validateBody(createInvoiceSchema), createInvoice);
router.post('/:id/cancel', requirePermission('invoices', 'edit'), cancelInvoice);
export default router;
//# sourceMappingURL=invoiceRoutes.js.map