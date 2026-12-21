import { Router } from 'express';
import multer from 'multer';
import {
  adminCreateChapter,
  adminCreateVideo,
  adminDeleteChapter,
  adminDeleteVideo,
  adminGrantVideoAccess,
  adminInitYouTubeUpload,
  adminListVideoGrants,
  adminRevokeVideoGrant,
  adminUpdateChapter,
  adminUpdateVideo,
  adminVideoOverview,
  getPlayableVideo,
  getVideoChapterDetail,
  listVideoCatalog,
} from '../controllers/controller.video.js';
import { optionalAuth, requireAdmin, requireAuth } from '../middleware/middleware.auth.js';

const router = Router();

const thumbnailUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    if (/^image\/(jpeg|png|webp|jpg)$/i.test(file.mimetype || '')) {
      cb(null, true);
    } else {
      cb(new Error('Thumbnail must be a JPG, PNG, or WebP image (max 5 MB).'));
    }
  },
});

// Public / Student catalog & gated playback
router.get('/catalog', optionalAuth, listVideoCatalog);
router.get('/chapters/:id', optionalAuth, getVideoChapterDetail);
router.get('/:id/play', optionalAuth, getPlayableVideo);

// Admin overview & YouTube resumable upload session init
router.get('/admin/overview', requireAuth, requireAdmin, adminVideoOverview);
router.post('/admin/youtube/init-upload', requireAuth, requireAdmin, adminInitYouTubeUpload);

// Admin chapter CRUD
router.post('/admin/chapters', requireAuth, requireAdmin, thumbnailUpload.single('thumbnail'), adminCreateChapter);
router.put('/admin/chapters/:id', requireAuth, requireAdmin, thumbnailUpload.single('thumbnail'), adminUpdateChapter);
router.delete('/admin/chapters/:id', requireAuth, requireAdmin, adminDeleteChapter);

// Admin video CRUD
router.post('/admin/videos', requireAuth, requireAdmin, thumbnailUpload.single('thumbnail'), adminCreateVideo);
router.put('/admin/videos/:id', requireAuth, requireAdmin, thumbnailUpload.single('thumbnail'), adminUpdateVideo);
router.delete('/admin/videos/:id', requireAuth, requireAdmin, adminDeleteVideo);

// Admin video grants
router.get('/admin/grants', requireAuth, requireAdmin, adminListVideoGrants);
router.post('/admin/grants', requireAuth, requireAdmin, adminGrantVideoAccess);
router.delete('/admin/grants/:id', requireAuth, requireAdmin, adminRevokeVideoGrant);

export default router;
