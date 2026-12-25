import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  adminForgotPassword,
  adminResetPassword,
  changePassword,
  forgotPassword,
  getMe,
  loginStepOne,
  logout,
  registerStudent,
  resendOtp,
  resetPassword,
  updateAdminCredentials,
  updateProfile,
  verifyOtp,
} from '../controllers/controller.auth.js';
import { requireAdmin, requireAuth } from '../middleware/middleware.auth.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again shortly.' },
});

router.post('/register', authLimiter, registerStudent);
router.post('/login', authLimiter, loginStepOne);
router.post('/verify-otp', authLimiter, verifyOtp);
router.post('/resend-otp', authLimiter, resendOtp);
router.post('/forgot-password', authLimiter, forgotPassword);
router.post('/reset-password', authLimiter, resetPassword);
router.post('/admin/forgot-password', authLimiter, adminForgotPassword);
router.post('/admin/reset-password', authLimiter, adminResetPassword);
router.put('/profile', requireAuth, updateProfile);
router.put('/password', requireAuth, changePassword);
router.put('/admin/credentials', requireAuth, requireAdmin, updateAdminCredentials);
router.get('/me', requireAuth, getMe);
router.post('/logout', logout);

export default router;
