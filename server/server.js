import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import { connectDB } from './config/db.js';
import authRoutes from './routes/route.auth.js';
import announcementRoutes from './routes/route.announcement.js';
import courseRoutes from './routes/route.course.js';
import testRoutes from './routes/route.test.js';
import studyMaterialRoutes from './routes/route.studyMaterial.js';
import onlineTestRoutes from './routes/route.onlineTest.js';
import adminRoutes from './routes/route.admin.js';
import videoRoutes from './routes/route.video.js';
import siteSettingsRoutes from './routes/route.siteSettings.js';
import { isGDriveConfigured } from './utils/util.storage.js';
import { isGmailApiConfigured, isSmtpConfigured } from './utils/util.mailer.js';
import { isYouTubeConfigured } from './utils/util.youtube.js';
import { isCloudinaryConfigured } from './utils/util.cloudinary.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 5000);
const isProd = process.env.NODE_ENV === 'production';

// Fail fast in production if JWT_SECRET is missing
if (isProd && !process.env.JWT_SECRET) {
  console.error('[FATAL] JWT_SECRET environment variable must be set in production.');
  process.exit(1);
}

app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'same-origin' },
    contentSecurityPolicy: false,
  })
);

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin) || !isProd) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
    exposedHeaders: ['X-Allowed-Pages', 'X-Total-Pages', 'X-Is-Preview'],
  })
);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(cookieParser());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'THE CONCEPT Academy API' });
});

app.use('/api/auth', authRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/tests', testRoutes);
app.use('/api/materials', studyMaterialRoutes);
app.use('/api/online-tests', onlineTestRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/videos', videoRoutes);
app.use('/api/settings', siteSettingsRoutes);

// Multer & global API error handler
app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'PDF file exceeds the maximum limit of 25 MB.' });
    }
    return res.status(400).json({ error: `Upload error: ${err.message}` });
  }
  if (err?.message) {
    return res.status(400).json({ error: err.message });
  }
  console.error('[SERVER ERROR]', err);
  return res.status(500).json({ error: 'Internal server error.' });
});

// Serve built React frontend in production
const clientDist = path.resolve(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
} else {
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });
}

async function start() {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`[SERVER] THE CONCEPT API running on http://localhost:${PORT}`);
      console.log(
        isGDriveConfigured()
          ? '[STORAGE] Google Drive PRIVATE storage ACTIVE (15 GB free, zero public links).'
          : '[STORAGE] Local private disk storage active (add GDRIVE_* keys in .env to switch to Google Drive).'
      );
      if (isGmailApiConfigured()) {
        console.log('[MAILER] Gmail API (HTTPS port 443) ACTIVE — Render-compatible OTP delivery.');
      } else if (isSmtpConfigured()) {
        console.log('[MAILER] SMTP configured (note: Render free tier blocks outbound SMTP ports).');
      } else {
        console.log(
          '[MAILER] No email transport configured — OTP emails will print to this console in dev mode.'
        );
      }
      console.log(
        isYouTubeConfigured()
          ? '[VIDEO] YouTube Unlisted direct-upload API ACTIVE.'
          : '[VIDEO] YouTube API not configured yet (run `npm run youtube:auth` to enable direct upload).'
      );
      console.log(
        isCloudinaryConfigured()
          ? '[MEDIA] Cloudinary thumbnail storage ACTIVE.'
          : '[MEDIA] Cloudinary not configured yet (thumbnails fall back to YouTube preview).'
      );
    });
  } catch (err) {
    console.error('[FATAL] Failed to start server:', err);
    process.exit(1);
  }
}

start();
