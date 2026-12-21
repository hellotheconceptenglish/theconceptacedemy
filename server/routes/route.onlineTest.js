import { Router } from 'express';
import {
  adminCreateOnlineTest,
  adminDeleteOnlineTest,
  adminGetSubmissions,
  adminGradeSubmission,
  adminListOnlineTests,
  adminTogglePublishMarks,
  adminUpdateOnlineTest,
  studentGetPublishedResult,
  studentListMyOnlineTests,
  studentStartOrResumeTest,
  studentSubmitTest,
} from '../controllers/controller.onlineTest.js';
import { requireAdmin, requireAuth } from '../middleware/middleware.auth.js';

const router = Router();

// Admin management & grading routes
router.get('/admin/all', requireAuth, requireAdmin, adminListOnlineTests);
router.post('/', requireAuth, requireAdmin, adminCreateOnlineTest);
router.put('/:id', requireAuth, requireAdmin, adminUpdateOnlineTest);
router.delete('/:id', requireAuth, requireAdmin, adminDeleteOnlineTest);
router.get('/:id/submissions', requireAuth, requireAdmin, adminGetSubmissions);
router.put('/submissions/:submissionId/grade', requireAuth, requireAdmin, adminGradeSubmission);
router.patch('/:id/publish-marks', requireAuth, requireAdmin, adminTogglePublishMarks);

// Student attempt & results routes
router.get('/my', requireAuth, studentListMyOnlineTests);
router.post('/:id/start', requireAuth, studentStartOrResumeTest);
router.post('/:id/submit', requireAuth, studentSubmitTest);
router.get('/:id/result', requireAuth, studentGetPublishedResult);

export default router;
