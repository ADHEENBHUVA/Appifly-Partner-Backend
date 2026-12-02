import { Router } from 'express';
import { createProject, createProjectSchema, listProjects, updateProjectStatus, } from '../controllers/clientController.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
const router = Router();
router.use(authenticate);
router.get('/', requirePermission('projects', 'view'), listProjects);
router.post('/', requirePermission('projects', 'create'), validateBody(createProjectSchema), createProject);
router.patch('/:id/status', requirePermission('projects', 'edit'), updateProjectStatus);
export default router;
//# sourceMappingURL=projectRoutes.js.map