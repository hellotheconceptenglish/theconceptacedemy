import mongoose from 'mongoose';
import { VideoChapter } from '../models/model.videoChapter.js';
import { Video } from '../models/model.video.js';
import { VideoEnrollment } from '../models/model.videoEnrollment.js';
import { COURSE_BOARDS } from '../models/model.course.js';
import {
  deleteImageFromCloudinaryQuietly,
  isCloudinaryConfigured,
  uploadImageToCloudinary,
} from '../utils/util.cloudinary.js';
import {
  createResumableUploadSession,
  deleteYouTubeVideoQuietly,
  extractYouTubeVideoId,
  isYouTubeConfigured,
  uploadYouTubeThumbnail,
} from '../utils/util.youtube.js';
import {
  isValidEmail,
  normalizeEmail,
  parseFeeNumber,
  sanitizeString,
} from '../utils/util.validators.js';

function sanitizeBoard(board) {
  return COURSE_BOARDS.includes(board) ? board : 'ICSE';
}

function getFallbackYtThumb(videoId) {
  return videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : '';
}

function resolveChapterVideoAccess({ chapter, isFirstVideo, hasChapterGrant, isAdmin }) {
  if (isAdmin) return true;
  if (!chapter) return false;
  if (!chapter.isPaid) return true;
  if (chapter.firstVideoFree && isFirstVideo) return true;
  return Boolean(hasChapterGrant);
}

function resolveStandaloneVideoAccess({ video, hasVideoGrant, isAdmin }) {
  if (isAdmin) return true;
  if (!video.isPaid) return true;
  return Boolean(hasVideoGrant);
}

// ==================== PUBLIC / STUDENT CATALOG ====================

export async function listVideoCatalog(req, res) {
  try {
    const isAdmin = req.user?.role === 'admin';
    const email = req.user ? normalizeEmail(req.user.email) : null;

    const [chapters, videos, grants] = await Promise.all([
      VideoChapter.find({ isPublished: true }).sort({ order: 1, createdAt: -1 }).lean(),
      Video.find({ isPublished: true })
        .sort({ order: 1, createdAt: 1 })
        .lean(),
      email && !isAdmin
        ? VideoEnrollment.find({ email }).lean()
        : Promise.resolve([]),
    ]);

    const chapterGrantSet = new Set(
      grants
        .filter((g) => g.targetType === 'chapter' && g.chapterId)
        .map((g) => String(g.chapterId))
    );
    const videoGrantSet = new Set(
      grants
        .filter((g) => g.targetType === 'video' && g.videoId)
        .map((g) => String(g.videoId))
    );

    const videosByChapter = new Map();
    const standaloneVideos = [];

    for (const v of videos) {
      if (v.isStandalone || !v.chapterId) {
        standaloneVideos.push(v);
      } else {
        const key = String(v.chapterId);
        if (!videosByChapter.has(key)) videosByChapter.set(key, []);
        videosByChapter.get(key).push(v);
      }
    }

    const catalogChapters = chapters.map((ch) => {
      const chId = String(ch._id);
      const hasChapterAccess = isAdmin || !ch.isPaid || chapterGrantSet.has(chId);
      const chVideos = (videosByChapter.get(chId) || []).map((v, idx) => {
        const isFirst = idx === 0;
        const canWatch = resolveChapterVideoAccess({
          chapter: ch,
          isFirstVideo: isFirst,
          hasChapterGrant: chapterGrantSet.has(chId),
          isAdmin,
        });
        return {
          _id: v._id,
          title: v.title,
          subtitle: v.subtitle || '',
          description: v.description || '',
          order: v.order ?? idx,
          index: idx,
          isFirstVideo: isFirst,
          isFreePreview: Boolean(ch.isPaid && ch.firstVideoFree && isFirst),
          hasAccess: canWatch,
          thumbnailUrl: v.thumbnailUrl || ch.thumbnailUrl || '',
          durationSeconds: v.durationSeconds || 0,
          createdAt: v.createdAt,
        };
      });

      return {
        _id: ch._id,
        title: ch.title,
        subtitle: ch.subtitle || '',
        board: ch.board,
        level: ch.level || '',
        description: ch.description || '',
        feeLabel: ch.feeLabel || '',
        isPaid: ch.isPaid !== false,
        firstVideoFree: Boolean(ch.firstVideoFree),
        thumbnailUrl: ch.thumbnailUrl || (chVideos[0]?.thumbnailUrl || ''),
        hasAccess: hasChapterAccess,
        videoCount: chVideos.length,
        videos: chVideos,
        createdAt: ch.createdAt,
      };
    });

    const catalogStandalone = standaloneVideos.map((v) => {
      const vId = String(v._id);
      const canWatch = resolveStandaloneVideoAccess({
        video: v,
        hasVideoGrant: videoGrantSet.has(vId),
        isAdmin,
      });
      return {
        _id: v._id,
        title: v.title,
        subtitle: v.subtitle || '',
        description: v.description || '',
        board: v.board,
        level: v.level || '',
        feeLabel: v.feeLabel || '',
        isPaid: v.isPaid !== false,
        isStandalone: true,
        hasAccess: canWatch,
        thumbnailUrl: v.thumbnailUrl || '',
        durationSeconds: v.durationSeconds || 0,
        createdAt: v.createdAt,
      };
    });

    return res.status(200).json({
      chapters: catalogChapters,
      standaloneVideos: catalogStandalone,
    });
  } catch (err) {
    console.error('[VIDEO catalog]', err);
    return res.status(500).json({ error: 'Failed to load video courses.' });
  }
}

export async function getVideoChapterDetail(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid chapter ID.' });
    }
    const isAdmin = req.user?.role === 'admin';
    const email = req.user ? normalizeEmail(req.user.email) : null;

    const ch = await VideoChapter.findById(req.params.id).lean();
    if (!ch || (!ch.isPublished && !isAdmin)) {
      return res.status(404).json({ error: 'Video chapter not found.' });
    }

    const [rawVideos, hasChapterGrant] = await Promise.all([
      Video.find({ chapterId: ch._id, ...(isAdmin ? {} : { isPublished: true }) })
        .sort({ order: 1, createdAt: 1 })
        .lean(),
      email && !isAdmin
        ? VideoEnrollment.exists({
            email,
            targetType: 'chapter',
            chapterId: ch._id,
          })
        : Promise.resolve(false),
    ]);

    const hasChapterAccess = isAdmin || !ch.isPaid || Boolean(hasChapterGrant);
    const videos = rawVideos.map((v, idx) => {
      const isFirst = idx === 0;
      const canWatch = resolveChapterVideoAccess({
        chapter: ch,
        isFirstVideo: isFirst,
        hasChapterGrant: Boolean(hasChapterGrant),
        isAdmin,
      });
      return {
        _id: v._id,
        title: v.title,
        subtitle: v.subtitle || '',
        description: v.description || '',
        order: v.order ?? idx,
        index: idx,
        isFirstVideo: isFirst,
        isFreePreview: Boolean(ch.isPaid && ch.firstVideoFree && isFirst),
        hasAccess: canWatch,
        thumbnailUrl: v.thumbnailUrl || ch.thumbnailUrl || '',
        durationSeconds: v.durationSeconds || 0,
        createdAt: v.createdAt,
      };
    });

    return res.status(200).json({
      chapter: {
        _id: ch._id,
        title: ch.title,
        subtitle: ch.subtitle || '',
        board: ch.board,
        level: ch.level || '',
        description: ch.description || '',
        feeLabel: ch.feeLabel || '',
        isPaid: ch.isPaid !== false,
        firstVideoFree: Boolean(ch.firstVideoFree),
        thumbnailUrl: ch.thumbnailUrl || (videos[0]?.thumbnailUrl || ''),
        hasAccess: hasChapterAccess,
        videoCount: videos.length,
        videos,
        createdAt: ch.createdAt,
      },
    });
  } catch (err) {
    console.error('[VIDEO chapterDetail]', err);
    return res.status(500).json({ error: 'Failed to load video chapter.' });
  }
}

/**
 * Authorized play endpoint — ONLY returns youtubeVideoId after verifying access on the server.
 */
export async function getPlayableVideo(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid video ID.' });
    }
    const video = await Video.findById(req.params.id).select('+youtubeVideoId').lean();
    if (!video) return res.status(404).json({ error: 'Video not found.' });

    const isAdmin = req.user?.role === 'admin';
    if (!video.isPublished && !isAdmin) {
      return res.status(404).json({ error: 'Video not found.' });
    }

    const email = req.user ? normalizeEmail(req.user.email) : null;
    let allowed = false;
    let chapterTitle = '';

    if (video.isStandalone || !video.chapterId) {
      const hasGrant =
        email && !isAdmin
          ? Boolean(
              await VideoEnrollment.exists({
                email,
                targetType: 'video',
                videoId: video._id,
              })
            )
          : false;
      allowed = resolveStandaloneVideoAccess({ video, hasVideoGrant: hasGrant, isAdmin });
    } else {
      const chapter = await VideoChapter.findById(video.chapterId).lean();
      if (!chapter || (!chapter.isPublished && !isAdmin)) {
        return res.status(404).json({ error: 'Video chapter not found.' });
      }
      chapterTitle = chapter.title;
      const ordered = await Video.find({ chapterId: chapter._id, isPublished: true })
        .select('_id')
        .sort({ order: 1, createdAt: 1 })
        .lean();
      const isFirstVideo = ordered.length > 0 && String(ordered[0]._id) === String(video._id);

      const hasChapterGrant =
        email && !isAdmin
          ? Boolean(
              await VideoEnrollment.exists({
                email,
                targetType: 'chapter',
                chapterId: chapter._id,
              })
            )
          : false;

      allowed = resolveChapterVideoAccess({
        chapter,
        isFirstVideo,
        hasChapterGrant,
        isAdmin,
      });
    }

    if (!allowed) {
      return res.status(403).json({
        error: 'This video is locked. Purchase access on WhatsApp and wait for activation.',
      });
    }

    return res.status(200).json({
      video: {
        _id: video._id,
        title: video.title,
        subtitle: video.subtitle || '',
        description: video.description || '',
        chapterTitle,
        thumbnailUrl: video.thumbnailUrl || '',
        youtubeVideoId: video.youtubeVideoId,
      },
    });
  } catch (err) {
    console.error('[VIDEO play]', err);
    return res.status(500).json({ error: 'Could not open video player.' });
  }
}

// ==================== ADMIN: OVERVIEW & YOUTUBE INIT ====================

export async function adminVideoOverview(_req, res) {
  try {
    const [chapters, videos, grants] = await Promise.all([
      VideoChapter.find().sort({ order: 1, createdAt: -1 }).lean(),
      Video.find().select('+youtubeVideoId').sort({ order: 1, createdAt: -1 }).lean(),
      VideoEnrollment.find()
        .populate('chapterId', 'title board feeLabel')
        .populate('videoId', 'title board feeLabel')
        .sort({ grantedAt: -1 })
        .lean(),
    ]);

    const chapterCounts = new Map();
    const chGrantCounts = new Map();
    const vidGrantCounts = new Map();

    for (const v of videos) {
      if (!v.isStandalone && v.chapterId) {
        const k = String(v.chapterId);
        chapterCounts.set(k, (chapterCounts.get(k) || 0) + 1);
      }
    }
    for (const g of grants) {
      if (g.targetType === 'chapter' && g.chapterId) {
        const k = String(g.chapterId._id || g.chapterId);
        chGrantCounts.set(k, (chGrantCounts.get(k) || 0) + 1);
      } else if (g.targetType === 'video' && g.videoId) {
        const k = String(g.videoId._id || g.videoId);
        vidGrantCounts.set(k, (vidGrantCounts.get(k) || 0) + 1);
      }
    }

    const chapterMap = new Map(chapters.map((c) => [String(c._id), c]));

    return res.status(200).json({
      config: {
        youtubeConfigured: isYouTubeConfigured(),
        cloudinaryConfigured: isCloudinaryConfigured(),
      },
      chapters: chapters.map((c) => ({
        ...c,
        videoCount: chapterCounts.get(String(c._id)) || 0,
        enrolledCount: chGrantCounts.get(String(c._id)) || 0,
      })),
      videos: videos.map((v) => ({
        ...v,
        chapterTitle: v.chapterId ? chapterMap.get(String(v.chapterId))?.title || '' : '',
        enrolledCount: vidGrantCounts.get(String(v._id)) || 0,
      })),
      grants,
    });
  } catch (err) {
    console.error('[VIDEO adminOverview]', err);
    return res.status(500).json({ error: 'Failed to load video courses overview.' });
  }
}

export async function adminInitYouTubeUpload(req, res) {
  try {
    const title = sanitizeString(req.body?.title, 100);
    if (!title) return res.status(400).json({ error: 'Video title is required before uploading.' });

    const description = sanitizeString(req.body?.description, 4500);
    const fileSize = Number(req.body?.fileSize || 0);
    const mimeType = sanitizeString(req.body?.mimeType, 100) || 'video/mp4';
    const origin = String(req.headers.origin || '').trim();

    const uploadUrl = await createResumableUploadSession({
      title,
      description,
      fileSize,
      mimeType,
      origin,
    });

    return res.status(200).json({ uploadUrl });
  } catch (err) {
    console.error('[VIDEO initUpload]', err);
    return res.status(400).json({ error: err.message || 'Could not initialize YouTube upload.' });
  }
}

// ==================== ADMIN: CHAPTERS CRUD ====================

export async function adminCreateChapter(req, res) {
  try {
    const title = sanitizeString(req.body?.title, 180);
    if (!title) return res.status(400).json({ error: 'Chapter title is required.' });

    let thumbnailUrl = '';
    let thumbnailPublicId = '';
    let warning = '';

    if (req.file?.buffer) {
      if (isCloudinaryConfigured()) {
        const up = await uploadImageToCloudinary({
          buffer: req.file.buffer,
          mimeType: req.file.mimetype || 'image/jpeg',
          folder: 'the-concept/video-chapters',
        });
        thumbnailUrl = up.url;
        thumbnailPublicId = up.publicId;
      } else {
        warning = 'Thumbnail skipped — Cloudinary env keys are not configured yet.';
      }
    }

    const chapter = await VideoChapter.create({
      title,
      subtitle: sanitizeString(req.body?.subtitle, 240),
      board: sanitizeBoard(req.body?.board),
      level: sanitizeString(req.body?.level, 80),
      description: sanitizeString(req.body?.description, 2000),
      feeLabel: sanitizeString(req.body?.feeLabel, 60),
      isPaid: req.body?.isPaid !== 'false' && req.body?.isPaid !== false,
      firstVideoFree: req.body?.firstVideoFree === 'true' || req.body?.firstVideoFree === true,
      thumbnailUrl,
      thumbnailPublicId,
      order: Number(req.body?.order || 0) || 0,
      isPublished: req.body?.isPublished !== 'false' && req.body?.isPublished !== false,
      createdBy: req.user._id,
    });

    return res.status(201).json({
      chapter,
      warning,
      message: warning
        ? `Chapter "${chapter.title}" created. ${warning}`
        : `Chapter "${chapter.title}" created successfully.`,
    });
  } catch (err) {
    console.error('[VIDEO createChapter]', err);
    return res.status(500).json({ error: err.message || 'Failed to create video chapter.' });
  }
}

export async function adminUpdateChapter(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid chapter ID.' });
    }
    const chapter = await VideoChapter.findById(req.params.id).select('+thumbnailPublicId');
    if (!chapter) return res.status(404).json({ error: 'Video chapter not found.' });

    if (req.body?.title !== undefined) {
      const t = sanitizeString(req.body.title, 180);
      if (!t) return res.status(400).json({ error: 'Chapter title cannot be empty.' });
      chapter.title = t;
    }
    if (req.body?.subtitle !== undefined) chapter.subtitle = sanitizeString(req.body.subtitle, 240);
    if (req.body?.board !== undefined) chapter.board = sanitizeBoard(req.body.board);
    if (req.body?.level !== undefined) chapter.level = sanitizeString(req.body.level, 80);
    if (req.body?.description !== undefined) chapter.description = sanitizeString(req.body.description, 2000);
    if (req.body?.feeLabel !== undefined) chapter.feeLabel = sanitizeString(req.body.feeLabel, 60);
    if (req.body?.isPaid !== undefined) chapter.isPaid = req.body.isPaid !== 'false' && req.body.isPaid !== false;
    if (req.body?.firstVideoFree !== undefined) {
      chapter.firstVideoFree =
        req.body.firstVideoFree === 'true' || req.body.firstVideoFree === true;
    }
    if (req.body?.order !== undefined) chapter.order = Number(req.body.order) || 0;
    if (req.body?.isPublished !== undefined) {
      chapter.isPublished = req.body.isPublished !== 'false' && req.body.isPublished !== false;
    }

    let warning = '';
    const removeThumb =
      req.body?.removeThumbnail === 'true' || req.body?.removeThumbnail === true;
    if (req.file?.buffer) {
      if (isCloudinaryConfigured()) {
        const prevId = chapter.thumbnailPublicId;
        const up = await uploadImageToCloudinary({
          buffer: req.file.buffer,
          mimeType: req.file.mimetype || 'image/jpeg',
          folder: 'the-concept/video-chapters',
        });
        chapter.thumbnailUrl = up.url;
        chapter.thumbnailPublicId = up.publicId;
        if (prevId) deleteImageFromCloudinaryQuietly(prevId);
      } else {
        warning = 'New thumbnail skipped — Cloudinary env keys are not configured yet.';
      }
    } else if (removeThumb) {
      if (chapter.thumbnailPublicId) deleteImageFromCloudinaryQuietly(chapter.thumbnailPublicId);
      chapter.thumbnailUrl = '';
      chapter.thumbnailPublicId = '';
    }

    await chapter.save();
    return res.status(200).json({
      chapter,
      warning,
      message: warning ? `Chapter updated. ${warning}` : 'Chapter updated.',
    });
  } catch (err) {
    console.error('[VIDEO updateChapter]', err);
    return res.status(500).json({ error: err.message || 'Failed to update video chapter.' });
  }
}

export async function adminDeleteChapter(req, res) {
  try {
    const chapter = await VideoChapter.findByIdAndDelete(req.params.id).select('+thumbnailPublicId');
    if (!chapter) return res.status(404).json({ error: 'Video chapter not found.' });

    const videos = await Video.find({ chapterId: chapter._id })
      .select('+thumbnailPublicId +youtubeVideoId')
      .lean();

    for (const v of videos) {
      if (v.thumbnailPublicId) deleteImageFromCloudinaryQuietly(v.thumbnailPublicId);
    }
    if (chapter.thumbnailPublicId) deleteImageFromCloudinaryQuietly(chapter.thumbnailPublicId);

    await Promise.all([
      Video.deleteMany({ chapterId: chapter._id }),
      VideoEnrollment.deleteMany({ targetType: 'chapter', chapterId: chapter._id }),
    ]);

    return res.status(200).json({
      message: `Chapter "${chapter.title}" and ${videos.length} video(s) deleted from website.`,
    });
  } catch (err) {
    console.error('[VIDEO deleteChapter]', err);
    return res.status(500).json({ error: 'Failed to delete chapter.' });
  }
}

// ==================== ADMIN: VIDEOS CRUD ====================

export async function adminCreateVideo(req, res) {
  try {
    const title = sanitizeString(req.body?.title, 180);
    if (!title) return res.status(400).json({ error: 'Video title is required.' });

    const ytId = extractYouTubeVideoId(req.body?.youtubeVideoId || req.body?.youtubeUrl);
    if (!ytId) {
      return res.status(400).json({
        error: 'A valid YouTube Video ID or URL is required (upload video first or paste an Unlisted YouTube link).',
      });
    }

    const isStandalone =
      req.body?.isStandalone === 'true' || req.body?.isStandalone === true;

    let chapterId = null;
    if (!isStandalone) {
      if (!req.body?.chapterId || !mongoose.isValidObjectId(req.body.chapterId)) {
        return res.status(400).json({ error: 'Please select a chapter for this video.' });
      }
      const chExists = await VideoChapter.exists({ _id: req.body.chapterId });
      if (!chExists) return res.status(404).json({ error: 'Selected chapter was not found.' });
      chapterId = req.body.chapterId;
    }

    let thumbnailUrl = '';
    let thumbnailPublicId = '';
    const warnings = [];

    if (req.file?.buffer) {
      if (isCloudinaryConfigured()) {
        const up = await uploadImageToCloudinary({
          buffer: req.file.buffer,
          mimeType: req.file.mimetype || 'image/jpeg',
          folder: 'the-concept/video-thumbnails',
        });
        thumbnailUrl = up.url;
        thumbnailPublicId = up.publicId;
      } else {
        warnings.push('Cloudinary not configured yet (using YouTube thumbnail fallback).');
      }

      if (isYouTubeConfigured()) {
        const ytThumbOk = await uploadYouTubeThumbnail({
          videoId: ytId,
          buffer: req.file.buffer,
          mimeType: req.file.mimetype || 'image/jpeg',
        });
        if (!ytThumbOk) {
          warnings.push('YouTube thumbnail could not be synced (check phone verification).');
        }
      }
    }

    if (!thumbnailUrl) {
      thumbnailUrl = getFallbackYtThumb(ytId);
    }

    const isPaid = req.body?.isPaid !== 'false' && req.body?.isPaid !== false;
    const video = await Video.create({
      title,
      subtitle: sanitizeString(req.body?.subtitle, 240),
      description: sanitizeString(req.body?.description, 2000),
      board: sanitizeBoard(req.body?.board),
      level: sanitizeString(req.body?.level, 80),
      chapterId,
      isStandalone,
      isPaid,
      feeLabel: isStandalone && isPaid ? sanitizeString(req.body?.feeLabel, 60) : '',
      order: Number(req.body?.order || 0) || 0,
      youtubeVideoId: ytId,
      thumbnailUrl,
      thumbnailPublicId,
      durationSeconds: Math.max(0, Math.floor(Number(req.body?.durationSeconds || 0) || 0)),
      isPublished: req.body?.isPublished !== 'false' && req.body?.isPublished !== false,
      createdBy: req.user._id,
    });

    return res.status(201).json({
      video,
      warnings,
      message: warnings.length
        ? `Video "${video.title}" published! Note: ${warnings.join(' ')}`
        : `Video "${video.title}" published successfully.`,
    });
  } catch (err) {
    console.error('[VIDEO createVideo]', err);
    return res.status(500).json({ error: err.message || 'Failed to save video.' });
  }
}

export async function adminUpdateVideo(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid video ID.' });
    }
    const video = await Video.findById(req.params.id).select('+youtubeVideoId +thumbnailPublicId');
    if (!video) return res.status(404).json({ error: 'Video not found.' });

    if (req.body?.title !== undefined) {
      const t = sanitizeString(req.body.title, 180);
      if (!t) return res.status(400).json({ error: 'Video title cannot be empty.' });
      video.title = t;
    }
    if (req.body?.subtitle !== undefined) video.subtitle = sanitizeString(req.body.subtitle, 240);
    if (req.body?.description !== undefined) video.description = sanitizeString(req.body.description, 2000);
    if (req.body?.board !== undefined) video.board = sanitizeBoard(req.body.board);
    if (req.body?.level !== undefined) video.level = sanitizeString(req.body.level, 80);
    if (req.body?.order !== undefined) video.order = Number(req.body.order) || 0;
    if (req.body?.isPublished !== undefined) {
      video.isPublished = req.body.isPublished !== 'false' && req.body.isPublished !== false;
    }
    if (req.body?.isStandalone !== undefined) {
      const standalone = req.body.isStandalone === 'true' || req.body.isStandalone === true;
      video.isStandalone = standalone;
      if (standalone) {
        video.chapterId = null;
      } else if (req.body?.chapterId && mongoose.isValidObjectId(req.body.chapterId)) {
        video.chapterId = req.body.chapterId;
      }
    } else if (req.body?.chapterId && mongoose.isValidObjectId(req.body.chapterId)) {
      video.chapterId = req.body.chapterId;
    }
    if (req.body?.isPaid !== undefined) {
      video.isPaid = req.body.isPaid !== 'false' && req.body.isPaid !== false;
    }
    if (req.body?.feeLabel !== undefined) {
      video.feeLabel = video.isStandalone && video.isPaid ? sanitizeString(req.body.feeLabel, 60) : '';
    }
    if (req.body?.youtubeVideoId || req.body?.youtubeUrl) {
      const nextId = extractYouTubeVideoId(req.body.youtubeVideoId || req.body.youtubeUrl);
      if (!nextId) return res.status(400).json({ error: 'Invalid YouTube Video ID or URL.' });
      video.youtubeVideoId = nextId;
    }

    const warnings = [];
    const removeThumb =
      req.body?.removeThumbnail === 'true' || req.body?.removeThumbnail === true;
    if (req.file?.buffer) {
      if (isCloudinaryConfigured()) {
        const prevId = video.thumbnailPublicId;
        const up = await uploadImageToCloudinary({
          buffer: req.file.buffer,
          mimeType: req.file.mimetype || 'image/jpeg',
          folder: 'the-concept/video-thumbnails',
        });
        video.thumbnailUrl = up.url;
        video.thumbnailPublicId = up.publicId;
        if (prevId) deleteImageFromCloudinaryQuietly(prevId);
      } else {
        warnings.push('Cloudinary not configured yet (thumbnail not updated).');
      }

      if (isYouTubeConfigured()) {
        await uploadYouTubeThumbnail({
          videoId: video.youtubeVideoId,
          buffer: req.file.buffer,
          mimeType: req.file.mimetype || 'image/jpeg',
        });
      }
    } else if (removeThumb) {
      if (video.thumbnailPublicId) deleteImageFromCloudinaryQuietly(video.thumbnailPublicId);
      video.thumbnailUrl = getFallbackYtThumb(video.youtubeVideoId);
      video.thumbnailPublicId = '';
    }

    await video.save();
    return res.status(200).json({
      video,
      warnings,
      message: warnings.length ? `Video updated. ${warnings.join(' ')}` : 'Video updated.',
    });
  } catch (err) {
    console.error('[VIDEO updateVideo]', err);
    return res.status(500).json({ error: err.message || 'Failed to update video.' });
  }
}

export async function adminDeleteVideo(req, res) {
  try {
    const deleteFromYouTube = req.query.deleteFromYouTube === 'true';
    const video = await Video.findByIdAndDelete(req.params.id).select(
      '+thumbnailPublicId +youtubeVideoId'
    );
    if (!video) return res.status(404).json({ error: 'Video not found.' });

    if (video.thumbnailPublicId) deleteImageFromCloudinaryQuietly(video.thumbnailPublicId);
    if (deleteFromYouTube && video.youtubeVideoId) {
      await deleteYouTubeVideoQuietly(video.youtubeVideoId);
    }

    await VideoEnrollment.deleteMany({ targetType: 'video', videoId: video._id });
    return res.status(200).json({ message: `Video "${video.title}" removed.` });
  } catch (err) {
    console.error('[VIDEO deleteVideo]', err);
    return res.status(500).json({ error: 'Failed to delete video.' });
  }
}

// ==================== ADMIN: VIDEO GRANTS ====================

export async function adminListVideoGrants(_req, res) {
  try {
    const grants = await VideoEnrollment.find()
      .populate('chapterId', 'title board feeLabel')
      .populate('videoId', 'title board feeLabel')
      .sort({ grantedAt: -1 })
      .lean();
    return res.status(200).json({ grants });
  } catch (err) {
    console.error('[VIDEO listGrants]', err);
    return res.status(500).json({ error: 'Failed to load video grants.' });
  }
}

export async function adminGrantVideoAccess(req, res) {
  try {
    const email = normalizeEmail(req.body?.email);
    const targetType = req.body?.targetType === 'video' ? 'video' : 'chapter';
    const targetId = req.body?.targetId || req.body?.chapterId || req.body?.videoId;
    const note = sanitizeString(req.body?.note, 200);

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid student email address.' });
    }
    if (!targetId || !mongoose.isValidObjectId(targetId)) {
      return res.status(400).json({ error: 'Please select a valid video chapter or standalone video.' });
    }

    const rawAmount = req.body?.amountPaid;
    const customAmount =
      rawAmount !== undefined && rawAmount !== null && rawAmount !== ''
        ? Number(rawAmount)
        : null;
    if (customAmount !== null && (!Number.isFinite(customAmount) || customAmount < 0)) {
      return res.status(400).json({ error: 'Custom amount paid must be a valid non-negative number.' });
    }

    let labelTitle = '';
    let listedPrice = null;
    let query;
    let payload;

    if (targetType === 'chapter') {
      const ch = await VideoChapter.findById(targetId).lean();
      if (!ch) return res.status(404).json({ error: 'Video chapter not found.' });
      labelTitle = ch.title;
      listedPrice = parseFeeNumber(ch.feeLabel);
      query = { email, targetType: 'chapter', chapterId: ch._id };
      payload = { email, targetType: 'chapter', chapterId: ch._id, videoId: null };
    } else {
      const vid = await Video.findById(targetId).lean();
      if (!vid) return res.status(404).json({ error: 'Standalone video not found.' });
      labelTitle = vid.title;
      listedPrice = parseFeeNumber(vid.feeLabel);
      query = { email, targetType: 'video', videoId: vid._id };
      payload = { email, targetType: 'video', videoId: vid._id, chapterId: null };
    }

    const grant = await VideoEnrollment.findOneAndUpdate(
      query,
      {
        ...payload,
        note,
        listedPrice,
        amountPaid: customAmount !== null ? Math.round(customAmount * 100) / 100 : null,
        grantedBy: req.user._id,
        grantedAt: new Date(),
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return res.status(200).json({
      grant,
      message: `Access granted to ${email} for "${labelTitle}".`,
    });
  } catch (err) {
    console.error('[VIDEO grantAccess]', err);
    return res.status(500).json({ error: 'Failed to grant video access.' });
  }
}

export async function adminRevokeVideoGrant(req, res) {
  try {
    const deleted = await VideoEnrollment.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Video access grant not found.' });
    return res.status(200).json({ message: `Revoked video access for ${deleted.email}.` });
  } catch (err) {
    console.error('[VIDEO revokeGrant]', err);
    return res.status(500).json({ error: 'Failed to revoke video access.' });
  }
}
