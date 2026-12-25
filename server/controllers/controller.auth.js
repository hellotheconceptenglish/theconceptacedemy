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
  DEFAULT_ADMIN_RECOVERY_EMAIL,
  generateOtp,
  hashOtp,
  isValidAdminId,
  isValidEmail,
  maskEmail,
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
    ...(user.role === 'admin'
      ? { recoveryEmail: user.recoveryEmail || DEFAULT_ADMIN_RECOVERY_EMAIL }
      : {}),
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

async function issueAndEmailOtp(user, purpose, options = {}) {
  const otp = generateOtp();
  user.otpHash = hashOtp(user.email, otp);
  user.otpExpiresAt = new Date(Date.now() + OTP_TTL_MS);
  user.otpAttempts = 0;
  user.otpLastSentAt = new Date();
  user.otpPurpose = purpose;
  await user.save();

  return sendOtpEmail({
    to: options.to || user.email,
    name: user.name,
    otp,
    purpose,
    adminId: options.adminId || '',
  });
}

async function findAdminForRecovery(rawAdminId, selectFields = '') {
  const adminId = normalizeEmail(rawAdminId);
  if (adminId) {
    if (!isValidAdminId(adminId)) {
      return { errorStatus: 400, error: 'Please enter a valid Admin ID or leave it blank.' };
    }
    const admin = await User.findOne({ email: adminId, role: 'admin' }).select(selectFields);
    if (!admin) {
      return { errorStatus: 404, error: 'No admin account found with this Admin ID.' };
    }
    return { admin };
  }

  const admins = await User.find({ role: 'admin' }).select(selectFields);
  if (admins.length === 0) {
    return { errorStatus: 404, error: 'No admin account found.' };
  }
  if (admins.length > 1) {
    return { errorStatus: 400, error: 'Please enter your Admin ID to reset your password.' };
  }
  return { admin: admins[0] };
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
    const portal = req.body?.portal === 'admin' ? 'admin' : 'student';
    const password = String(req.body?.password || '');

    // Admin portal: direct Admin ID + Password (no email required, no OTP)
    if (portal === 'admin') {
      const adminId = normalizeEmail(req.body?.adminId ?? req.body?.email);
      if (!isValidAdminId(adminId) || !password) {
        return res.status(400).json({ error: 'Please enter both your Admin ID and password.' });
      }

      const user = await User.findOne({ email: adminId }).select('+passwordHash');
      if (!user || user.role !== 'admin') {
        return res.status(401).json({ error: 'Invalid Admin ID or password.' });
      }

      const passwordMatches = await bcrypt.compare(password, user.passwordHash);
      if (!passwordMatches) {
        return res.status(401).json({ error: 'Invalid Admin ID or password.' });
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

      return res.status(200).json({
        otpRequired: false,
        user: publicUser(user, 0),
        message: 'Signed in successfully.',
      });
    }

    // Student portal: Email + Password (OTP only if registration email is not yet confirmed)
    const email = normalizeEmail(req.body?.email);
    if (!isValidEmail(email) || !password) {
      return res.status(400).json({ error: 'Please enter both your email ID and password.' });
    }

    const user = await User.findOne({ email }).select('+passwordHash +otpLastSentAt');
    if (!user) {
      return res.status(401).json({ error: 'Invalid email ID or password.' });
    }

    if (user.role === 'admin') {
      return res.status(403).json({
        error: 'Please sign in through the Admin Login portal using your Admin ID.',
      });
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      return res.status(401).json({ error: 'Invalid email ID or password.' });
    }

    // Verified student accounts sign in directly with Email + Password (no OTP required)
    if (user.isEmailVerified) {
      user.otpHash = null;
      user.otpExpiresAt = null;
      user.otpAttempts = 0;
      user.otpPurpose = null;
      user.lastLoginAt = new Date();
      await user.save();

      const token = signAuthToken(user);
      setAuthCookie(res, token);

      const enrolledCount = await Enrollment.countDocuments({ email: user.email });
      return res.status(200).json({
        otpRequired: false,
        user: publicUser(user, enrolledCount),
        message: 'Signed in successfully.',
      });
    }

    // Unverified student account — send one-time email confirmation OTP
    if (
      user.otpLastSentAt &&
      Date.now() - user.otpLastSentAt.getTime() < OTP_RESEND_COOLDOWN_MS
    ) {
      const waitSec = Math.ceil(
        (OTP_RESEND_COOLDOWN_MS - (Date.now() - user.otpLastSentAt.getTime())) / 1000
      );
      return res.status(429).json({
        error: `A confirmation OTP was just sent. Please wait ${waitSec}s before requesting a new one.`,
      });
    }

    const mailResult = await issueAndEmailOtp(user, 'register');

    return res.status(200).json({
      otpRequired: true,
      purpose: 'register',
      email: user.email,
      deliveredVia: mailResult.deliveredVia,
      message:
        mailResult.deliveredVia === 'console'
          ? 'Please confirm your new account. Check the server console for your 6-digit OTP.'
          : 'Your account email is not confirmed yet. We sent a 6-digit confirmation OTP to your email.',
    });
  } catch (err) {
    console.error('[AUTH login]', err);
    return res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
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

export async function forgotPassword(req, res) {
  try {
    const email = normalizeEmail(req.body?.email);
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid registered email address.' });
    }

    const user = await User.findOne({ email }).select('+otpLastSentAt');
    if (!user || user.role === 'admin') {
      return res.status(404).json({
        error: 'No student account found with this email address.',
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
        error: `Please wait ${waitSec}s before requesting another reset OTP.`,
      });
    }

    const mailResult = await issueAndEmailOtp(user, 'reset');

    return res.status(200).json({
      email: user.email,
      deliveredVia: mailResult.deliveredVia,
      message:
        mailResult.deliveredVia === 'console'
          ? 'Reset OTP generated (dev mode — check the server console).'
          : 'A 6-digit password reset OTP has been sent to your email address.',
    });
  } catch (err) {
    console.error('[AUTH forgotPassword]', err);
    return res.status(500).json({ error: 'Could not send reset OTP right now. Please try again.' });
  }
}

export async function resetPassword(req, res) {
  try {
    const email = normalizeEmail(req.body?.email);
    const otp = String(req.body?.otp || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({ error: 'Please enter a valid 6-digit OTP.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
    }

    const user = await User.findOne({ email }).select(
      '+otpHash +otpExpiresAt +otpAttempts +otpPurpose'
    );
    if (!user || user.role === 'admin' || !user.otpHash || !user.otpExpiresAt || user.otpPurpose !== 'reset') {
      return res.status(400).json({ error: 'No active password reset request found. Request a new OTP.' });
    }

    if (Date.now() > user.otpExpiresAt.getTime()) {
      user.otpHash = null;
      user.otpExpiresAt = null;
      user.otpAttempts = 0;
      user.otpPurpose = null;
      await user.save();
      return res.status(400).json({ error: 'This OTP has expired. Please request a new reset OTP.' });
    }

    if (user.otpAttempts >= OTP_MAX_ATTEMPTS) {
      user.otpHash = null;
      user.otpExpiresAt = null;
      user.otpAttempts = 0;
      user.otpPurpose = null;
      await user.save();
      return res.status(429).json({
        error: 'Too many invalid attempts. Please request a fresh reset OTP.',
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

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.isEmailVerified = true;
    user.otpHash = null;
    user.otpExpiresAt = null;
    user.otpAttempts = 0;
    user.otpPurpose = null;
    user.lastLoginAt = new Date();
    await user.save();

    const token = signAuthToken(user);
    setAuthCookie(res, token);

    const enrolledCount = await Enrollment.countDocuments({ email: user.email });
    return res.status(200).json({
      user: publicUser(user, enrolledCount),
      message: 'Password updated successfully! You are now signed in.',
    });
  } catch (err) {
    console.error('[AUTH resetPassword]', err);
    return res.status(500).json({ error: 'Could not reset password right now. Please try again.' });
  }
}

export async function adminForgotPassword(req, res) {
  try {
    const rawAdminId = req.body?.adminId ?? req.body?.email ?? '';
    const { admin, errorStatus, error } = await findAdminForRecovery(rawAdminId, '+otpLastSentAt');
    if (error) {
      return res.status(errorStatus).json({ error });
    }

    const recoveryEmail = normalizeEmail(admin.recoveryEmail || DEFAULT_ADMIN_RECOVERY_EMAIL);
    if (!isValidEmail(recoveryEmail)) {
      return res.status(400).json({
        error: 'No valid recovery email is configured for this admin account.',
      });
    }

    if (
      admin.otpLastSentAt &&
      Date.now() - admin.otpLastSentAt.getTime() < OTP_RESEND_COOLDOWN_MS
    ) {
      const waitSec = Math.ceil(
        (OTP_RESEND_COOLDOWN_MS - (Date.now() - admin.otpLastSentAt.getTime())) / 1000
      );
      return res.status(429).json({
        error: `Please wait ${waitSec}s before requesting another reset OTP.`,
      });
    }

    const mailResult = await issueAndEmailOtp(admin, 'reset', {
      to: recoveryEmail,
      adminId: admin.email,
    });
    const maskedEmail = maskEmail(recoveryEmail);

    return res.status(200).json({
      maskedEmail,
      deliveredVia: mailResult.deliveredVia,
      message:
        mailResult.deliveredVia === 'console'
          ? `Reset OTP generated for ${maskedEmail} (dev mode — check the server console).`
          : `A 6-digit password reset OTP has been sent to ${maskedEmail}.`,
    });
  } catch (err) {
    console.error('[AUTH adminForgotPassword]', err);
    return res.status(500).json({ error: 'Could not send admin reset OTP right now. Please try again.' });
  }
}

export async function adminResetPassword(req, res) {
  try {
    const rawAdminId = req.body?.adminId ?? req.body?.email ?? '';
    const otp = String(req.body?.otp || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({ error: 'Please enter a valid 6-digit OTP.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
    }

    const { admin, errorStatus, error } = await findAdminForRecovery(
      rawAdminId,
      '+otpHash +otpExpiresAt +otpAttempts +otpPurpose'
    );
    if (error) {
      return res.status(errorStatus).json({ error });
    }

    if (!admin.otpHash || !admin.otpExpiresAt || admin.otpPurpose !== 'reset') {
      return res.status(400).json({
        error: 'No active password reset request found. Please request a new OTP.',
      });
    }

    if (Date.now() > admin.otpExpiresAt.getTime()) {
      admin.otpHash = null;
      admin.otpExpiresAt = null;
      admin.otpAttempts = 0;
      admin.otpPurpose = null;
      await admin.save();
      return res.status(400).json({ error: 'This OTP has expired. Please request a new reset OTP.' });
    }

    if (admin.otpAttempts >= OTP_MAX_ATTEMPTS) {
      admin.otpHash = null;
      admin.otpExpiresAt = null;
      admin.otpAttempts = 0;
      admin.otpPurpose = null;
      await admin.save();
      return res.status(429).json({
        error: 'Too many invalid attempts. Please request a fresh reset OTP.',
      });
    }

    const candidateHash = hashOtp(admin.email, otp);
    if (!safeCompareHex(candidateHash, admin.otpHash)) {
      admin.otpAttempts += 1;
      await admin.save();
      const remaining = Math.max(0, OTP_MAX_ATTEMPTS - admin.otpAttempts);
      return res.status(401).json({
        error: `Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
      });
    }

    admin.passwordHash = await bcrypt.hash(newPassword, 10);
    admin.isEmailVerified = true;
    admin.otpHash = null;
    admin.otpExpiresAt = null;
    admin.otpAttempts = 0;
    admin.otpPurpose = null;
    admin.lastLoginAt = new Date();
    await admin.save();

    const token = signAuthToken(admin);
    setAuthCookie(res, token);

    return res.status(200).json({
      user: publicUser(admin, 0),
      message: 'Admin password updated successfully! You are now signed in.',
    });
  } catch (err) {
    console.error('[AUTH adminResetPassword]', err);
    return res.status(500).json({ error: 'Could not reset admin password right now. Please try again.' });
  }
}

export async function updateProfile(req, res) {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    if (
      req.body?.email !== undefined &&
      normalizeEmail(req.body.email) !== normalizeEmail(req.user.email)
    ) {
      return res.status(400).json({ error: 'Email ID cannot be changed.' });
    }

    const name = sanitizeString(req.body?.name, 120);
    if (name.length < 2) {
      return res.status(400).json({ error: 'Full name must be at least 2 characters long.' });
    }

    const phone = sanitizeString(req.body?.phone, 25);
    const board = sanitizeString(req.body?.board, 60);
    const studentClass = sanitizeString(req.body?.studentClass, 40);

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ error: 'Account not found.' });
    }

    user.name = name;
    user.phone = phone;
    user.board = board;
    user.studentClass = studentClass;
    await user.save();

    const enrolledCount =
      user.role === 'student'
        ? await Enrollment.countDocuments({ email: user.email })
        : 0;

    return res.status(200).json({
      user: publicUser(user, enrolledCount),
      message: 'Profile details updated successfully.',
    });
  } catch (err) {
    console.error('[AUTH updateProfile]', err);
    return res.status(500).json({ error: 'Could not update profile details.' });
  }
}

export async function changePassword(req, res) {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');

    if (!currentPassword) {
      return res.status(400).json({ error: 'Please enter your current password.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
    }

    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user) {
      return res.status(404).json({ error: 'Account not found.' });
    }

    const ok = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    const token = signAuthToken(user);
    setAuthCookie(res, token);

    return res.status(200).json({
      message: 'Password updated successfully.',
    });
  } catch (err) {
    console.error('[AUTH changePassword]', err);
    return res.status(500).json({ error: 'Could not change password.' });
  }
}

export async function updateAdminCredentials(req, res) {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Administrator access required.' });
    }

    const currentPassword = String(req.body?.currentPassword || '');
    const newName = req.body?.name !== undefined ? sanitizeString(req.body.name, 120) : undefined;
    const rawNewId = String(req.body?.newAdminId ?? req.body?.newEmail ?? '').trim();
    const hasRecoveryEmail = req.body?.recoveryEmail !== undefined;
    const rawRecoveryEmail = hasRecoveryEmail ? normalizeEmail(req.body.recoveryEmail) : '';
    const newPassword = req.body?.newPassword !== undefined ? String(req.body.newPassword) : '';

    if (!currentPassword) {
      return res.status(400).json({ error: 'Please enter your current password to confirm changes.' });
    }

    const admin = await User.findById(req.user._id).select('+passwordHash');
    if (!admin) {
      return res.status(404).json({ error: 'Admin account not found.' });
    }

    const ok = await bcrypt.compare(currentPassword, admin.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    let changed = false;

    if (newName !== undefined && newName.length >= 2 && newName !== admin.name) {
      admin.name = newName;
      changed = true;
    }

    if (rawNewId) {
      const normalized = normalizeEmail(rawNewId);
      if (!isValidAdminId(normalized)) {
        return res.status(400).json({
          error: 'Admin ID must be 3–80 characters using letters, numbers, dots, underscores, hyphens, or @ (no spaces).',
        });
      }
      if (normalized !== admin.email) {
        const conflict = await User.findOne({ email: normalized, _id: { $ne: admin._id } }).lean();
        if (conflict) {
          return res.status(409).json({ error: 'Another account is already using this Admin ID.' });
        }
        admin.email = normalized;
        admin.isEmailVerified = true;
        changed = true;
      }
    }

    if (hasRecoveryEmail) {
      if (!isValidEmail(rawRecoveryEmail)) {
        return res.status(400).json({
          error: 'Please enter a valid recovery email address.',
        });
      }
      if (rawRecoveryEmail !== normalizeEmail(admin.recoveryEmail || '')) {
        admin.recoveryEmail = rawRecoveryEmail;
        changed = true;
      }
    }

    if (newPassword) {
      if (newPassword.length < 6) {
        return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
      }
      admin.passwordHash = await bcrypt.hash(newPassword, 10);
      changed = true;
    }

    if (!changed) {
      return res.status(400).json({
        error: 'Please provide a new name, Admin ID, recovery email, or password to update.',
      });
    }

    await admin.save();

    // Refresh JWT cookie with updated email
    const token = signAuthToken(admin);
    setAuthCookie(res, token);

    return res.status(200).json({
      user: publicUser(admin, 0),
      message: 'Admin credentials updated successfully.',
    });
  } catch (err) {
    console.error('[AUTH updateAdminCredentials]', err);
    return res.status(500).json({ error: 'Could not update admin credentials.' });
  }
}
