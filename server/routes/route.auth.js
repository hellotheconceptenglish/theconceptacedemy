import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  getMe,
  loginStepOne,
  logout,
  registerStudent,
  resendOtp,
  verifyOtp,
} from '../controllers/controller.auth.js';
import { requireAuth } from '../middleware/middleware.auth.js';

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
router.get('/me', requireAuth, getMe);
router.post('/logout', logout);

export default router;
