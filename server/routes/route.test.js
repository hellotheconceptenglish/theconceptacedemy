import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  adminCreateTest,
  adminDeleteTest,
  adminUpdateTest,
  blockRawTestDownload,
  getTestViewMeta,
  listAuthenticatedTests,
  listPublicTests,
  renderTestProtectedPage,
} from '../controllers/controller.test.js';
import { requireAdmin, requireAuth } from '../middleware/middleware.auth.js';
import { uploadTestPdfs } from '../middleware/middleware.upload.js';

const router = Router();

const testPageLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 90,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many page requests. Please slow down and try again.' },
});

router.get('/public', listPublicTests);
router.get('/', requireAuth, listAuthenticatedTests);

// Protected view-only watermarked page streaming (no raw PDF download!)
router.get('/:id/meta/:kind', requireAuth, getTestViewMeta);
router.post('/:id/page/:kind/:pageNum', testPageLimiter, requireAuth, renderTestProtectedPage);
router.all('/:id/pdf/:kind', blockRawTestDownload);

router.post('/', requireAuth, requireAdmin, uploadTestPdfs, adminCreateTest);
router.put('/:id', requireAuth, requireAdmin, uploadTestPdfs, adminUpdateTest);
router.delete('/:id', requireAuth, requireAdmin, adminDeleteTest);

export default router;
