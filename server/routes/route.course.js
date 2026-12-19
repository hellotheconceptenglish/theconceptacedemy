import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  adminCreateCourse,
  adminDeleteCourse,
  adminGrantAccess,
  adminListCourses,
  adminListEnrollments,
  adminRevokeAccess,
  adminUpdateCourse,
  blockRawCourseDownload,
  getCourseViewMeta,
  listPublishedCourses,
  renderCourseProtectedPage,
  streamCourseDocument,
} from '../controllers/controller.course.js';
import {
  optionalAuth,
  requireAdmin,
  requireAuth,
} from '../middleware/middleware.auth.js';
import { uploadCoursePdf } from '../middleware/middleware.upload.js';

const router = Router();

const pageRenderLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 90,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many page requests. Please slow down and try again.' },
});

// Admin course & enrollment routes (declared before /:id)
router.get('/admin/all', requireAuth, requireAdmin, adminListCourses);
router.get('/admin/enrollments', requireAuth, requireAdmin, adminListEnrollments);
router.post('/admin/enrollments', requireAuth, requireAdmin, adminGrantAccess);
router.delete('/admin/enrollments/:enrollmentId', requireAuth, requireAdmin, adminRevokeAccess);

// Public / optional-auth course catalogue & clean PDF viewer streaming
router.get('/', optionalAuth, listPublishedCourses);
router.get('/:id/view-meta', optionalAuth, getCourseViewMeta);
router.get('/:id/document', optionalAuth, streamCourseDocument);
router.post(
  '/:id/page/:pageNum',
  pageRenderLimiter,
  optionalAuth,
  renderCourseProtectedPage
);

// Raw PDF preview/full download endpoints strictly blocked (view-only enforcement!)
router.all('/:id/preview', blockRawCourseDownload);
router.all('/:id/full', blockRawCourseDownload);
router.all('/:id/download', blockRawCourseDownload);

// Admin PDF upload & course management
router.post('/', requireAuth, requireAdmin, uploadCoursePdf, adminCreateCourse);
router.put('/:id', requireAuth, requireAdmin, uploadCoursePdf, adminUpdateCourse);
router.delete('/:id', requireAuth, requireAdmin, adminDeleteCourse);

export default router;
