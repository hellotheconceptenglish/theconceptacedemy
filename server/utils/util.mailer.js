import nodemailer from 'nodemailer';

let cachedTransport = null;

function isSmtpConfigured() {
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
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
  return cachedTransport;
}

export async function sendOtpEmail({ to, name, otp, purpose = 'login' }) {
  const heading =
    purpose === 'register'
      ? 'Verify Your Student Account'
      : 'Your Login Verification Code';
  const intro =
    purpose === 'register'
      ? 'Thank you for registering with THE CONCEPT — English Language & Literature Academy. Enter the one-time password below to verify your email address:'
      : 'A sign-in request was received for your account at THE CONCEPT — English Language & Literature Academy. Enter the one-time password below to complete your login:';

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

  const text = `${heading}\n\nDear ${name || 'Student'},\n\n${intro}\n\nOTP: ${otp}\n\nValid for 10 minutes. Do not share this code.\n\n— THE CONCEPT, Medinipur`;

  if (!isSmtpConfigured()) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('SMTP email service is not configured on the server.');
    }
    console.log('\n======================================================');
    console.log(`[MAILER DEV MODE] SMTP not configured. OTP for ${to} (${purpose}): ${otp}`);
    console.log('======================================================\n');
    return { deliveredVia: 'console' };
  }

  const from = process.env.EMAIL_FROM || `"THE CONCEPT Academy" <${process.env.SMTP_USER}>`;
  await getTransport().sendMail({
    from,
    to,
    subject: `${otp} — THE CONCEPT Verification OTP`,
    text,
    html,
  });
  return { deliveredVia: 'smtp' };
}
