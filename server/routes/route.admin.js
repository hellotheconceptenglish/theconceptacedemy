import { Router } from 'express';
import {
  adminGetAttendanceByDate,
  adminGetStudentsAndRevenue,
  adminSaveAttendance,
  adminUpdateCourseEnrollmentPrice,
  adminUpdateMaterialGrantPrice,
  adminUpdateVideoGrantPrice,
  studentGetMyAttendance,
} from '../controllers/controller.admin.js';
import { requireAdmin, requireAuth } from '../middleware/middleware.auth.js';

const router = Router();

// Student's own attendance summary & log
router.get('/my-attendance', requireAuth, studentGetMyAttendance);

// Admin Students, Revenue & Per-Student Custom Pricing
router.get('/students-revenue', requireAuth, requireAdmin, adminGetStudentsAndRevenue);
router.patch(
  '/enrollments/:enrollmentId/price',
  requireAuth,
  requireAdmin,
  adminUpdateCourseEnrollmentPrice
);
router.patch(
  '/material-grants/:grantId/price',
  requireAuth,
  requireAdmin,
  adminUpdateMaterialGrantPrice
);
router.patch(
  '/video-grants/:grantId/price',
  requireAuth,
  requireAdmin,
  adminUpdateVideoGrantPrice
);

// Admin Attendance Sheet
router.get('/attendance', requireAuth, requireAdmin, adminGetAttendanceByDate);
router.put('/attendance', requireAuth, requireAdmin, adminSaveAttendance);

export default router;
