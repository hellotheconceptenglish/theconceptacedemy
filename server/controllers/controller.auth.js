import bcrypt from 'bcryptjs';
import { User } from '../models/model.user.js';
import { Enrollment } from '../models/model.enrollment.js';
import {
  clearAuthCookie,
  setAuthCookie,
  signAuthToken,
} from '../middleware/middleware.auth.js';
import { sendOtpEmail } from '../utils/util.mailer.js';
import {
  generateOtp,
  hashOtp,
  isValidEmail,
  normalizeEmail,
  safeCompareHex,
  sanitizeString,
} from '../utils/util.validators.js';

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_RESEND_COOLDOWN_MS = 30 * 1000; // 30 seconds
const OTP_MAX_ATTEMPTS = 5;

function publicUser(user, enrolledCount = 0) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone || '',
    board: user.board || '',
    studentClass: user.studentClass || '',
    isEmailVerified: Boolean(user.isEmailVerified),
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    enrolledCount,
  };
}

async function issueAndEmailOtp(user, purpose) {
  const otp = generateOtp();
  user.otpHash = hashOtp(user.email, otp);
  user.otpExpiresAt = new Date(Date.now() + OTP_TTL_MS);
  user.otpAttempts = 0;
  user.otpLastSentAt = new Date();
  user.otpPurpose = purpose;
  await user.save();

  return sendOtpEmail({
    to: user.email,
    name: user.name,
    otp,
    purpose,
  });
}

export async function registerStudent(req, res) {
  try {
    const name = sanitizeString(req.body?.name, 120);
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password || '');
    const phone = sanitizeString(req.body?.phone, 25);
    const board = sanitizeString(req.body?.board, 60);
    const studentClass = sanitizeString(req.body?.studentClass, 40);

    if (name.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    const existing = await User.findOne({ email }).select('+otpLastSentAt');
    if (existing && existing.isEmailVerified) {
      return res.status(409).json({
        error: 'An account with this email already exists. Please sign in instead.',
      });
    }

    if (
      existing &&
      existing.otpLastSentAt &&
      Date.now() - existing.otpLastSentAt.getTime() < OTP_RESEND_COOLDOWN_MS
    ) {
      return res.status(429).json({
        error: 'Please wait a few seconds before requesting another OTP.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    let user = existing;
    if (!user) {
      user = new User({
        name,
        email,
        passwordHash,
        role: 'student',
        phone,
        board,
        studentClass,
        isEmailVerified: false,
      });
    } else {
      if (user.role === 'admin') {
        return res.status(409).json({ error: 'Cannot register this email address.' });
      }
      user.name = name;
      user.passwordHash = passwordHash;
      user.phone = phone;
      user.board = board;
      user.studentClass = studentClass;
    }

    const mailResult = await issueAndEmailOtp(user, 'register');

    return res.status(200).json({
      otpRequired: true,
      purpose: 'register',
      email: user.email,
      deliveredVia: mailResult.deliveredVia,
      message:
        mailResult.deliveredVia === 'console'
          ? 'OTP generated. SMTP is not configured in dev mode — check the server console for your 6-digit OTP.'
          : 'A 6-digit verification OTP has been sent to your email address.',
    });
  } catch (err) {
    console.error('[AUTH register]', err);
    return res.status(500).json({ error: 'Could not send verification OTP. Please try again.' });
  }
}

export async function loginStepOne(req, res) {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password || '');
    const portal = req.body?.portal === 'admin' ? 'admin' : 'student';

    if (!isValidEmail(email) || !password) {
      return res.status(400).json({ error: 'Please enter both your email ID and password.' });
    }

    const user = await User.findOne({ email }).select('+passwordHash +otpLastSentAt');
    if (!user) {
      return res.status(401).json({ error: 'Invalid email ID or password.' });
    }

    if (portal === 'admin' && user.role !== 'admin') {
      return res.status(403).json({ error: 'This account does not have administrator access.' });
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      return res.status(401).json({ error: 'Invalid email ID or password.' });
    }

    if (user.role === 'admin') {
      user.isEmailVerified = true;
      user.otpHash = null;
      user.otpExpiresAt = null;
      user.otpAttempts = 0;
      user.otpPurpose = null;
      user.lastLoginAt = new Date();
      await user.save();

      const token = signAuthToken(user);
      setAuthCookie(res, token);

      return res.status(200).json({
        otpRequired: false,
        user: publicUser(user, 0),
        message: 'Signed in successfully.',
      });
    }

    if (
      user.otpLastSentAt &&
      Date.now() - user.otpLastSentAt.getTime() < OTP_RESEND_COOLDOWN_MS
    ) {
      const waitSec = Math.ceil(
        (OTP_RESEND_COOLDOWN_MS - (Date.now() - user.otpLastSentAt.getTime())) / 1000
      );
      return res.status(429).json({
        error: `An OTP was just sent. Please wait ${waitSec}s before requesting a new one.`,
      });
    }

    const mailResult = await issueAndEmailOtp(user, user.isEmailVerified ? 'login' : 'register');

    return res.status(200).json({
      otpRequired: true,
      purpose: user.isEmailVerified ? 'login' : 'register',
      email: user.email,
      deliveredVia: mailResult.deliveredVia,
      message:
        mailResult.deliveredVia === 'console'
          ? 'Credentials verified. SMTP is not configured in dev mode — check the server console for your 6-digit OTP.'
          : 'A 6-digit OTP has been sent to your email ID. Enter it below to complete sign-in.',
    });
  } catch (err) {
    console.error('[AUTH login]', err);
    return res.status(500).json({ error: 'Unable to send OTP right now. Please try again.' });
  }
}

export async function verifyOtp(req, res) {
  try {
    const email = normalizeEmail(req.body?.email);
    const otp = String(req.body?.otp || '').trim();
    const portal = req.body?.portal === 'admin' ? 'admin' : 'student';

    if (!isValidEmail(email) || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ error: 'Please enter a valid 6-digit OTP.' });
    }

    const user = await User.findOne({ email }).select(
      '+otpHash +otpExpiresAt +otpAttempts +otpPurpose'
    );
    if (!user || !user.otpHash || !user.otpExpiresAt) {
      return res.status(400).json({ error: 'No active OTP found. Please request a new code.' });
    }

    if (portal === 'admin' && user.role !== 'admin') {
      return res.status(403).json({ error: 'Administrator access denied.' });
    }

    if (Date.now() > user.otpExpiresAt.getTime()) {
      user.otpHash = null;
      user.otpExpiresAt = null;
      user.otpAttempts = 0;
      user.otpPurpose = null;
      await user.save();
      return res.status(400).json({ error: 'This OTP has expired. Please request a new one.' });
    }

    if (user.otpAttempts >= OTP_MAX_ATTEMPTS) {
      user.otpHash = null;
      user.otpExpiresAt = null;
      user.otpAttempts = 0;
      user.otpPurpose = null;
      await user.save();
      return res.status(429).json({
        error: 'Too many invalid attempts. Please sign in again to receive a fresh OTP.',
      });
    }

    const candidateHash = hashOtp(email, otp);
    if (!safeCompareHex(candidateHash, user.otpHash)) {
      user.otpAttempts += 1;
      await user.save();
      const remaining = Math.max(0, OTP_MAX_ATTEMPTS - user.otpAttempts);
      return res.status(401).json({
        error: `Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
      });
    }

    user.isEmailVerified = true;
    user.otpHash = null;
    user.otpExpiresAt = null;
    user.otpAttempts = 0;
    user.otpPurpose = null;
    user.lastLoginAt = new Date();
    await user.save();

    const token = signAuthToken(user);
    setAuthCookie(res, token);

    const enrolledCount =
      user.role === 'student'
        ? await Enrollment.countDocuments({ email: user.email })
        : 0;

    return res.status(200).json({
      user: publicUser(user, enrolledCount),
      message: 'Verified successfully.',
    });
  } catch (err) {
    console.error('[AUTH verifyOtp]', err);
    return res.status(500).json({ error: 'Could not verify OTP. Please try again.' });
  }
}

export async function resendOtp(req, res) {
  try {
    const email = normalizeEmail(req.body?.email);
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Invalid email address.' });
    }

    const user = await User.findOne({ email }).select('+otpLastSentAt +otpPurpose');
    if (!user || !user.otpPurpose) {
      return res.status(400).json({
        error: 'No pending OTP request found. Please enter your email and password again.',
      });
    }

    if (
      user.otpLastSentAt &&
      Date.now() - user.otpLastSentAt.getTime() < OTP_RESEND_COOLDOWN_MS
    ) {
      const waitSec = Math.ceil(
        (OTP_RESEND_COOLDOWN_MS - (Date.now() - user.otpLastSentAt.getTime())) / 1000
      );
      return res.status(429).json({
        error: `Please wait ${waitSec}s before resending the OTP.`,
      });
    }

    const mailResult = await issueAndEmailOtp(user, user.otpPurpose);

    return res.status(200).json({
      deliveredVia: mailResult.deliveredVia,
      message:
        mailResult.deliveredVia === 'console'
          ? 'New OTP generated. Check the server console (dev mode).'
          : 'A fresh 6-digit OTP has been sent to your email.',
    });
  } catch (err) {
    console.error('[AUTH resendOtp]', err);
    return res.status(500).json({ error: 'Could not resend OTP right now.' });
  }
}

export async function getMe(req, res) {
  const enrolledCount =
    req.user.role === 'student'
      ? await Enrollment.countDocuments({ email: req.user.email })
      : 0;
  return res.status(200).json({ user: publicUser(req.user, enrolledCount) });
}

export function logout(_req, res) {
  clearAuthCookie(res);
  return res.status(200).json({ message: 'Signed out successfully.' });
}
