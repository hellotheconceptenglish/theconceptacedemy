import nodemailer from 'nodemailer';

let cachedTransport = null;
let cachedGmailAccessToken = null;
let cachedGmailExpiryMs = 0;

function getGmailOAuthConfig() {
  const clientId = (process.env.GMAIL_CLIENT_ID || process.env.GDRIVE_CLIENT_ID || '').trim();
  const clientSecret = (
    process.env.GMAIL_CLIENT_SECRET ||
    process.env.GDRIVE_CLIENT_SECRET ||
    ''
  ).trim();
  const refreshToken = (process.env.GMAIL_REFRESH_TOKEN || '').trim();
  return { clientId, clientSecret, refreshToken };
}

export function isGmailApiConfigured() {
  const { clientId, clientSecret, refreshToken } = getGmailOAuthConfig();
  return Boolean(clientId && clientSecret && refreshToken);
}

export function isSmtpConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getTransport() {
  if (cachedTransport) return cachedTransport;
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = process.env.SMTP_SECURE
    ? process.env.SMTP_SECURE === 'true'
    : port === 465;

  cachedTransport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
  return cachedTransport;
}

async function getGmailAccessToken() {
  if (cachedGmailAccessToken && Date.now() < cachedGmailExpiryMs - 60_000) {
    return cachedGmailAccessToken;
  }

  const { clientId, clientSecret, refreshToken } = getGmailOAuthConfig();
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });

  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.access_token) {
    throw new Error(
      `Gmail API auth failed: ${data?.error_description || data?.error || res.status}`
    );
  }

  cachedGmailAccessToken = data.access_token;
  cachedGmailExpiryMs = Date.now() + Number(data.expires_in || 3600) * 1000;
  return cachedGmailAccessToken;
}

function wrapBase64(str) {
  const b64 = Buffer.from(str, 'utf8').toString('base64');
  return b64.match(/.{1,76}/g)?.join('\r\n') || '';
}

function encodeHeaderUtf8(val) {
  return `=?UTF-8?B?${Buffer.from(String(val), 'utf8').toString('base64')}?=`;
}

function formatFromHeader() {
  const raw = (
    process.env.EMAIL_FROM ||
    (process.env.SMTP_USER ? `"THE CONCEPT Academy" <${process.env.SMTP_USER}>` : '')
  ).trim();
  const match = raw.match(/^"?([^"<]+)"?\s*<([^>]+)>$/);
  if (match) {
    const displayName = match[1].trim();
    const addr = match[2].trim();
    return `${encodeHeaderUtf8(displayName)} <${addr}>`;
  }
  return raw;
}

function buildMimeMessage({ from, to, subject, text, html }) {
  const boundary = `concept_mail_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const lines = [
    ...(from ? [`From: ${from}`] : []),
    `To: ${to}`,
    `Subject: ${encodeHeaderUtf8(subject)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase64(text),
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase64(html),
    '',
    `--${boundary}--`,
  ];
  return lines.join('\r\n');
}

async function sendViaGmailApi({ from, to, subject, text, html }) {
  const accessToken = await getGmailAccessToken();
  const mime = buildMimeMessage({ from, to, subject, text, html });
  const raw = Buffer.from(mime, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gmail API send failed (${res.status}): ${errText.slice(0, 240)}`);
  }
}

export async function sendOtpEmail({ to, name, otp, purpose = 'login', adminId = '' }) {
  const heading =
    purpose === 'register'
      ? 'Verify Your Student Account'
      : purpose === 'reset'
        ? adminId
          ? 'Reset Your Admin Password'
          : 'Reset Your Password'
        : 'Your Login Verification Code';
  const intro =
    purpose === 'register'
      ? 'Thank you for registering with The Concept — English Language & Literature Academy. Enter the one-time password below to verify your email address:'
      : purpose === 'reset'
        ? adminId
          ? 'We received a request to reset the Admin Portal password at The Concept — English Language & Literature Academy. Enter the 6-digit OTP below to create a new password:'
          : 'We received a request to reset your password at The Concept — English Language & Literature Academy. Enter the 6-digit OTP below to create a new password:'
        : 'A sign-in request was received for your account at The Concept — English Language & Literature Academy. Enter the one-time password below to complete your login:';

  const safeAdminId = adminId ? String(adminId).replace(/[<>]/g, '') : '';
  const adminIdBlockHtml = safeAdminId
    ? `<p style="font-family: Arial, sans-serif; font-size:13px; color:#3D2E30; margin:0 0 18px; background:#FBF8F2; border:1px solid #E3D7C5; border-radius:6px; padding:10px 14px;"><strong>Admin ID:</strong> <span style="font-family:'Courier New', monospace; color:#50090E;">${safeAdminId}</span></p>`
    : '';
  const adminIdLineText = safeAdminId ? `\nAdmin ID: ${safeAdminId}\n` : '';

  const html = `
    <div style="font-family: Georgia, serif; background:#FBF8F2; padding:32px 16px; color:#2B1F21;">
      <div style="max-width:520px; margin:0 auto; background:#FFFFFF; border:1px solid #E3D7C5; border-radius:8px; overflow:hidden;">
        <div style="background:linear-gradient(135deg,#240305,#50090E); padding:24px 28px; text-align:center; border-bottom:3px solid #B68A3E;">
          <div style="font-size:20px; font-weight:bold; color:#FFFFFF; letter-spacing:2px;">THE CONCEPT</div>
          <div style="font-size:12px; color:#F3DFAC; margin-top:4px; letter-spacing:1px;">English Language &amp; Literature Academy</div>
        </div>
        <div style="padding:28px;">
          <h2 style="margin:0 0 12px; font-size:18px; color:#50090E;">${heading}</h2>
          <p style="font-family: Arial, sans-serif; font-size:14px; line-height:1.6; color:#3D2E30; margin:0 0 20px;">
            Dear ${name ? String(name).replace(/[<>]/g, '') : 'Student'},<br/><br/>${intro}
          </p>
          ${adminIdBlockHtml}
          <div style="background:#F3ECE0; border:1px dashed #B68A3E; border-radius:6px; padding:18px; text-align:center; margin:0 0 20px;">
            <span style="font-family: 'Courier New', monospace; font-size:32px; font-weight:bold; letter-spacing:10px; color:#50090E;">${otp}</span>
          </div>
          <p style="font-family: Arial, sans-serif; font-size:12px; line-height:1.6; color:#6E5C5E; margin:0;">
            This OTP is valid for <strong>10 minutes</strong>. Do not share this code with anyone. If you did not request this, you can safely ignore this email.
          </p>
        </div>
        <div style="background:#F3ECE0; padding:14px 28px; text-align:center; font-family: Arial, sans-serif; font-size:11px; color:#6E5C5E;">
          Maintaining Legacy. Delivering Success. &bull; Medinipur, West Bengal
        </div>
      </div>
    </div>
  `;

  const text = `${heading}\n\nDear ${name || 'Student'},\n\n${intro}\n${adminIdLineText}\nOTP: ${otp}\n\nValid for 10 minutes. Do not share this code.\n\n— THE CONCEPT, Medinipur`;
  const subject =
    purpose === 'reset'
      ? `${otp} — The Concept Password Reset OTP`
      : `${otp} — The Concept Verification OTP`;

  // 1. Preferred: Gmail API over HTTPS (port 443 — works on Render free tier!)
  if (isGmailApiConfigured()) {
    await sendViaGmailApi({
      from: formatFromHeader(),
      to,
      subject,
      text,
      html,
    });
    return { deliveredVia: 'gmail-api' };
  }

  // 2. Fallback: SMTP (works on localhost & paid hosts with open SMTP ports)
  if (isSmtpConfigured()) {
    const from = process.env.EMAIL_FROM || `"THE CONCEPT Academy" <${process.env.SMTP_USER}>`;
    await getTransport().sendMail({
      from,
      to,
      subject,
      text,
      html,
    });
    return { deliveredVia: 'smtp' };
  }

  // 3. Dev console fallback when neither Gmail API nor SMTP is configured
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Email service is not configured on the server.');
  }
  console.log('\n======================================================');
  console.log(`[MAILER DEV MODE] No email transport configured. OTP for ${to} (${purpose}): ${otp}`);
  console.log('======================================================\n');
  return { deliveredVia: 'console' };
}
