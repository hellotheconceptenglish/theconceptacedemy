import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  adminCreateMaterial,
  adminDeleteMaterial,
  adminGrantMaterialAccess,
  adminListMaterialGrants,
  adminListMaterials,
  adminRevokeMaterialAccess,
  adminUpdateMaterial,
  blockRawMaterialDownload,
  getMaterialViewMeta,
  listPublishedMaterials,
  renderMaterialProtectedPage,
  streamMaterialDocument,
} from '../controllers/controller.studyMaterial.js';
import {
  optionalAuth,
  requireAdmin,
  requireAuth,
} from '../middleware/middleware.auth.js';
import { uploadMaterialPdf } from '../middleware/middleware.upload.js';

const router = Router();

const pageRenderLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 90,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many page requests. Please slow down and try again.' },
});

// Admin study material & grant routes (declared before /:id)
router.get('/admin/all', requireAuth, requireAdmin, adminListMaterials);
router.get('/admin/grants', requireAuth, requireAdmin, adminListMaterialGrants);
router.post('/admin/grants', requireAuth, requireAdmin, adminGrantMaterialAccess);
router.delete('/admin/grants/:grantId', requireAuth, requireAdmin, adminRevokeMaterialAccess);

// Public / optional-auth catalogue & clean PDF viewer streaming
router.get('/', optionalAuth, listPublishedMaterials);
router.get('/:id/view-meta', optionalAuth, getMaterialViewMeta);
router.get('/:id/document', optionalAuth, streamMaterialDocument);
router.post('/:id/page/:pageNum', pageRenderLimiter, optionalAuth, renderMaterialProtectedPage);
router.all('/:id/download', blockRawMaterialDownload);

// Admin PDF upload & study material management
router.post('/', requireAuth, requireAdmin, uploadMaterialPdf, adminCreateMaterial);
router.put('/:id', requireAuth, requireAdmin, uploadMaterialPdf, adminUpdateMaterial);
router.delete('/:id', requireAuth, requireAdmin, adminDeleteMaterial);

export default router;
