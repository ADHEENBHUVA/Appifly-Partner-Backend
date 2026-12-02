import { Router } from 'express';
import { getSignedDocumentLink, listDocuments, replaceDocumentFile, serveSignedDocumentFile, uploadDocument, uploadMiddleware, } from '../controllers/documentController.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
const router = Router();
// Signed file serving uses HMAC expiring token
router.get('/:id/file', serveSignedDocumentFile);
router.use(authenticate);
router.get('/', requirePermission('documents', 'view'), listDocuments);
router.post('/', requirePermission('documents', 'create'), uploadMiddleware.single('file'), uploadDocument);
router.put('/:id/replace', requirePermission('documents', 'edit'), uploadMiddleware.single('file'), replaceDocumentFile);
router.get('/:id/signed-url', requirePermission('documents', 'view'), getSignedDocumentLink);
export default router;
//# sourceMappingURL=documentRoutes.js.map