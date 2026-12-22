import crypto from 'crypto';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ADMIN_ID_RE = /^[a-z0-9._@-]{3,80}$/;

export const DEFAULT_ADMIN_RECOVERY_EMAIL = 'gogol.namesake77@gmail.com';

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function isValidEmail(email) {
  return EMAIL_RE.test(normalizeEmail(email));
}

export function maskEmail(email) {
  const clean = normalizeEmail(email);
  const atIdx = clean.indexOf('@');
  if (atIdx <= 0) return '';
  const local = clean.slice(0, atIdx);
  const domain = clean.slice(atIdx);
  if (local.length <= 2) return `${local[0]}***${domain}`;
  if (local.length <= 4) return `${local[0]}***${local.slice(-1)}${domain}`;
  return `${local.slice(0, 2)}***${local.slice(-2)}${domain}`;
}

export function isValidAdminId(id) {
  return ADMIN_ID_RE.test(normalizeEmail(id));
}

export function generateOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtp(email, otp) {
  const secret = process.env.JWT_SECRET || 'dev-otp-salt';
  return crypto
    .createHmac('sha256', secret)
    .update(`${normalizeEmail(email)}:${String(otp).trim()}`)
    .digest('hex');
}

export function safeCompareHex(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

export function sanitizeString(val, maxLen = 500) {
  return String(val ?? '').trim().slice(0, maxLen);
}

export function parseFeeNumber(feeLabel) {
  const s = String(feeLabel ?? '').trim().toLowerCase();
  if (!s) return null;
  if (s === 'free') return 0;
  const match = s.replace(/,/g, '').match(/\d+(?:\.\d+)?/);
  if (!match) return null;
  const num = Number(match[0]);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

export function parseResultsList(rawResults, totalMarks) {
  if (!rawResults) return [];
  let arr = rawResults;
  if (typeof rawResults === 'string') {
    try {
      arr = JSON.parse(rawResults);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(arr)) return [];

  const max = Number(totalMarks) > 0 ? Number(totalMarks) : Infinity;

  return arr
    .map((entry) => {
      const studentName = sanitizeString(entry?.studentName, 120);
      const email = normalizeEmail(entry?.email || '');
      const marks = Number(entry?.marks);
      const remarks = sanitizeString(entry?.remarks, 120);
      if (!studentName || Number.isNaN(marks) || marks < 0) return null;
      return {
        studentName,
        email: isValidEmail(email) ? email : '',
        marks: Math.min(marks, max),
        remarks,
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.marks - a.marks);
}
