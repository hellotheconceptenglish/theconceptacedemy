import fs from 'fs';
import mongoose from 'mongoose';
import { Course, COURSE_BOARDS } from '../models/model.course.js';
import { Enrollment } from '../models/model.enrollment.js';
import { StudyMaterial } from '../models/model.studyMaterial.js';
import { MaterialEnrollment } from '../models/model.materialEnrollment.js';
import {
  COURSES_DIR,
  clearCoursePreviews,
  deleteFileQuietly,
  getPdfPageCount,
  resolveSafeStoragePath,
  verifyPdfMagicBytes,
} from '../utils/util.pdf.js';
import {
  evictStoredPdfCache,
  getCleanPdfBytes,
  renderProtectedPageWebp,
} from '../utils/util.pdfRenderer.js';
import {
  deleteStoredPdfQuietly,
  persistUploadedPdf,
  storedPdfExistsLocallyOrOnDrive,
} from '../utils/util.storage.js';
import {
  deleteImageFromCloudinaryQuietly,
  isCloudinaryConfigured,
  uploadImageToCloudinary,
} from '../utils/util.cloudinary.js';
import {
  isValidEmail,
  normalizeEmail,
  parseFeeNumber,
  sanitizeString,
} from '../utils/util.validators.js';

const BOARD_SET = new Set(COURSE_BOARDS);

function clampPreviewPages(value, totalPages = 50) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 1) return 3;
  return Math.min(n, Math.max(1, Math.min(50, totalPages)));
}

async function resolveCourseAccess(course, user) {
  if (user?.role === 'admin') return true;
  if (!user?.email) return false;
  const granted = await Enrollment.findOne({
    email: user.email,
    courseId: course._id,
  }).lean();
  return Boolean(granted);
}

export async function listPublishedCourses(req, res) {
  try {
    const filter = { isPublished: true };
    const board = sanitizeString(req.query.board, 60);
    if (board && board !== 'All' && BOARD_SET.has(board)) {
      filter.board = board;
    }

    const courses = await Course.find(filter).sort({ createdAt: -1 }).lean();

    let unlockedSet = new Set();
    if (req.user?.role === 'admin') {
      unlockedSet = new Set(courses.map((c) => String(c._id)));
    } else if (req.user?.email) {
      const enrollments = await Enrollment.find({ email: req.user.email })
        .select('courseId')
        .lean();
      unlockedSet = new Set(enrollments.map((e) => String(e.courseId)));
    }

    const courseIds = courses.map((c) => c._id);
    const linkedMaterials =
      courseIds.length > 0
        ? await StudyMaterial.find({
            isPublished: true,
            linkedToCourse: true,
            courseId: { $in: courseIds },
          })
            .select('title board level isFree feeLabel totalPages previewPages courseId')
            .sort({ createdAt: -1 })
            .lean()
        : [];

    let unlockedMaterialSet = new Set();
    if (req.user?.role === 'admin') {
      unlockedMaterialSet = new Set(linkedMaterials.map((m) => String(m._id)));
    } else if (req.user?.email && linkedMaterials.length > 0) {
      const mGrants = await MaterialEnrollment.find({ email: req.user.email })
        .select('materialId')
        .lean();
      unlockedMaterialSet = new Set(mGrants.map((g) => String(g.materialId)));
    }

    const materialsByCourse = new Map();
    for (const m of linkedMaterials) {
      const key = String(m.courseId);
      if (!materialsByCourse.has(key)) materialsByCourse.set(key, []);
      materialsByCourse.get(key).push({
        _id: m._id,
        title: m.title,
        isFree: Boolean(m.isFree),
        feeLabel: m.isFree ? 'Free' : m.feeLabel || 'Contact for fee',
        totalPages: m.totalPages || 1,
        previewPages: m.previewPages || 2,
        hasAccess: Boolean(m.isFree) || unlockedMaterialSet.has(String(m._id)),
      });
    }

    const enriched = courses.map((course) => ({
      ...course,
      hasAccess: unlockedSet.has(String(course._id)),
      studyMaterials: materialsByCourse.get(String(course._id)) || [],
    }));

    return res.status(200).json({ courses: enriched });
  } catch (err) {
    console.error('[COURSES list]', err);
    return res.status(500).json({ error: 'Failed to load courses.' });
  }
}

/**
 * Returns protected viewer metadata (no raw PDF file or URL is ever exposed).
 */
export async function getCourseViewMeta(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid course ID.' });
    }
    const course = await Course.findById(req.params.id).lean();
    if (!course || (!course.isPublished && req.user?.role !== 'admin')) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    const hasAccess = await resolveCourseAccess(course, req.user);
    const totalPages = Math.max(1, course.totalPages || 1);
    const allowedPages = hasAccess
      ? totalPages
      : Math.min(Math.max(1, course.previewPages || 3), totalPages);

    return res.status(200).json({
      courseId: String(course._id),
      title: course.title,
      board: course.board,
      level: course.level,
      feeLabel: course.feeLabel,
      totalPages,
      allowedPages,
      previewPages: Math.min(Math.max(1, course.previewPages || 3), totalPages),
      hasAccess,
      isPreview: !hasAccess,
      downloadsDisabled: true,
      documentUrl: `/api/courses/${course._id}/document`,
    });
  } catch (err) {
    console.error('[COURSES meta]', err);
    return res.status(500).json({ error: 'Could not open course viewer.' });
  }
}

/**
 * Streams a clean, un-watermarked PDF directly to the browser viewer.
 * - Unpurchased visitors / non-enrolled students receive strictly pages 1..previewPages (trimmed via pdf-lib).
 * - Enrolled students & admin receive the full original PDF directly.
 */
export async function streamCourseDocument(req, res) {
  try {
    if (req.get('X-Concept-Viewer') !== '1') {
      return res.status(403).json({
        error: 'Direct downloads are disabled. Open this course inside the official viewer.',
      });
    }
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid course ID.' });
    }

    const course = await Course.findById(req.params.id).select('+pdfFilename').lean();
    if (!course || (!course.isPublished && req.user?.role !== 'admin')) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    if (!storedPdfExistsLocallyOrOnDrive({ bucket: 'courses', ref: course.pdfFilename })) {
      return res.status(404).json({ error: 'Course document is unavailable in storage.' });
    }

    const hasAccess = await resolveCourseAccess(course, req.user);
    const totalPages = Math.max(1, course.totalPages || 1);
    const allowedPages = hasAccess
      ? totalPages
      : Math.min(Math.max(1, course.previewPages || 3), totalPages);

    const { buffer } = await getCleanPdfBytes({
      bucket: 'courses',
      ref: course.pdfFilename,
      maxPages: hasAccess ? null : allowedPages,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('Cache-Control', 'private, max-age=120');
    res.setHeader('Vary', 'Cookie');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Allowed-Pages', String(allowedPages));
    res.setHeader('X-Total-Pages', String(totalPages));
    res.setHeader('X-Is-Preview', hasAccess ? 'false' : 'true');
    return res.status(200).send(buffer);
  } catch (err) {
    console.error('[COURSES document]', err);
    return res
      .status(err.status || 500)
      .json({ error: err.status ? err.message : 'Could not load course document.' });
  }
}

/**
 * Legacy single-page WebP stream (clean, no watermark).
 */
export async function renderCourseProtectedPage(req, res) {
  try {
    if (req.get('X-Concept-Viewer') !== '1') {
      return res.status(403).json({
        error: 'Direct downloads are disabled. Open this course inside the official viewer.',
      });
    }
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid course ID.' });
    }

    const pageNum = Math.floor(Number(req.params.pageNum));
    if (!Number.isFinite(pageNum) || pageNum < 1) {
      return res.status(400).json({ error: 'Invalid page number.' });
    }

    const course = await Course.findById(req.params.id).select('+pdfFilename').lean();
    if (!course || (!course.isPublished && req.user?.role !== 'admin')) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    const hasAccess = await resolveCourseAccess(course, req.user);
    const totalPages = Math.max(1, course.totalPages || 1);
    const allowedPages = hasAccess
      ? totalPages
      : Math.min(Math.max(1, course.previewPages || 3), totalPages);

    if (pageNum > allowedPages) {
      return res.status(403).json({
        error: `This page is locked. Free preview covers the first ${allowedPages} of ${totalPages} pages. Buy now on WhatsApp to unlock full view access.`,
      });
    }

    if (!storedPdfExistsLocallyOrOnDrive({ bucket: 'courses', ref: course.pdfFilename })) {
      return res.status(404).json({ error: 'Course document is unavailable in storage.' });
    }

    const scale = req.body?.scale || 1.65;
    const rendered = await renderProtectedPageWebp({
      bucket: 'courses',
      ref: course.pdfFilename,
      pageNumber: pageNum,
      scale,
    });

    res.setHeader('Content-Type', 'image/webp');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Allowed-Pages', String(allowedPages));
    res.setHeader('X-Total-Pages', String(totalPages));
    res.setHeader('X-Is-Preview', hasAccess ? 'false' : 'true');
    return res.status(200).send(rendered.buffer);
  } catch (err) {
    console.error('[COURSES renderPage]', err);
    return res
      .status(err.status || 500)
      .json({ error: err.status ? err.message : 'Could not render protected course page.' });
  }
}

export function blockRawCourseDownload(_req, res) {
  return res.status(403).json({
    error: 'Downloading course PDFs is strictly disabled. Read inside the protected viewer only.',
  });
}

// --- ADMIN: Course Distribution ---

export async function adminListCourses(_req, res) {
  try {
    const courses = await Course.find().sort({ createdAt: -1 }).lean();
    const counts = await Enrollment.aggregate([
      { $group: { _id: '$courseId', studentCount: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [String(c._id), c.studentCount]));

    return res.status(200).json({
      courses: courses.map((course) => ({
        ...course,
        enrolledCount: countMap.get(String(course._id)) || 0,
      })),
    });
  } catch (err) {
    console.error('[COURSES adminList]', err);
    return res.status(500).json({ error: 'Failed to load courses.' });
  }
}

export async function adminCreateCourse(req, res) {
  const pdfFile = req.files?.pdf?.[0] || req.file || null;
  const thumbFile = req.files?.thumbnail?.[0] || null;
  try {
    if (!pdfFile) {
      if (thumbFile?.filename) deleteFileQuietly(COURSES_DIR, thumbFile.filename);
      return res.status(400).json({ error: 'Please attach a PDF file for the course.' });
    }

    const filePath = resolveSafeStoragePath(COURSES_DIR, pdfFile.filename);
    if (!filePath || !verifyPdfMagicBytes(filePath)) {
      deleteFileQuietly(COURSES_DIR, pdfFile.filename);
      if (thumbFile?.filename) deleteFileQuietly(COURSES_DIR, thumbFile.filename);
      return res.status(400).json({ error: 'Uploaded file is not a valid PDF document.' });
    }

    const title = sanitizeString(req.body?.title, 180);
    if (!title) {
      deleteFileQuietly(COURSES_DIR, pdfFile.filename);
      if (thumbFile?.filename) deleteFileQuietly(COURSES_DIR, thumbFile.filename);
      return res.status(400).json({ error: 'Course title is required.' });
    }

    let totalPages = 1;
    try {
      totalPages = await getPdfPageCount(filePath);
    } catch {
      deleteFileQuietly(COURSES_DIR, pdfFile.filename);
      if (thumbFile?.filename) deleteFileQuietly(COURSES_DIR, thumbFile.filename);
      return res.status(400).json({ error: 'Unable to read this PDF. Please upload a non-corrupted PDF.' });
    }

    const rawBoard = sanitizeString(req.body?.board, 60);
    const board = BOARD_SET.has(rawBoard) ? rawBoard : 'ICSE';
    const previewPages = clampPreviewPages(req.body?.previewPages ?? 3, totalPages);

    const storedRef = await persistUploadedPdf({
      bucket: 'courses',
      localFilename: pdfFile.filename,
      originalName: pdfFile.originalname,
    });

    let thumbnailUrl = '';
    let thumbnailPublicId = '';
    if (thumbFile?.filename) {
      const thumbPath = resolveSafeStoragePath(COURSES_DIR, thumbFile.filename);
      try {
        if (thumbPath && isCloudinaryConfigured()) {
          const buf = await fs.promises.readFile(thumbPath);
          const up = await uploadImageToCloudinary({
            buffer: buf,
            mimeType: thumbFile.mimetype || 'image/jpeg',
            folder: 'the-concept/courses',
          });
          thumbnailUrl = up.url;
          thumbnailPublicId = up.publicId;
        }
      } finally {
        deleteFileQuietly(COURSES_DIR, thumbFile.filename);
      }
    }

    const course = await Course.create({
      title,
      board,
      level: sanitizeString(req.body?.level, 80),
      description: sanitizeString(req.body?.description, 2000),
      feeLabel: sanitizeString(req.body?.feeLabel, 60) || 'Contact for fee',
      previewPages,
      totalPages,
      pdfFilename: storedRef,
      originalFilename: sanitizeString(pdfFile.originalname, 180) || 'course.pdf',
      fileSizeBytes: pdfFile.size || 0,
      thumbnailUrl,
      thumbnailPublicId,
      isPublished: req.body?.isPublished !== 'false' && req.body?.isPublished !== false,
      createdBy: req.user._id,
    });

    const clean = course.toObject();
    delete clean.pdfFilename;
    delete clean.thumbnailPublicId;
    return res.status(201).json({ course: { ...clean, enrolledCount: 0 } });
  } catch (err) {
    if (pdfFile?.filename) deleteFileQuietly(COURSES_DIR, pdfFile.filename);
    if (thumbFile?.filename) deleteFileQuietly(COURSES_DIR, thumbFile.filename);
    console.error('[COURSES create]', err);
    return res.status(500).json({ error: err.message || 'Failed to publish course.' });
  }
}

export async function adminUpdateCourse(req, res) {
  const pdfFile = req.files?.pdf?.[0] || req.file || null;
  const thumbFile = req.files?.thumbnail?.[0] || null;
  try {
    const course = await Course.findById(req.params.id).select('+pdfFilename +thumbnailPublicId');
    if (!course) {
      if (pdfFile?.filename) deleteFileQuietly(COURSES_DIR, pdfFile.filename);
      if (thumbFile?.filename) deleteFileQuietly(COURSES_DIR, thumbFile.filename);
      return res.status(404).json({ error: 'Course not found.' });
    }

    if (pdfFile) {
      const newPath = resolveSafeStoragePath(COURSES_DIR, pdfFile.filename);
      if (!newPath || !verifyPdfMagicBytes(newPath)) {
        deleteFileQuietly(COURSES_DIR, pdfFile.filename);
        if (thumbFile?.filename) deleteFileQuietly(COURSES_DIR, thumbFile.filename);
        return res.status(400).json({ error: 'Replacement file is not a valid PDF document.' });
      }
      let newPages = 1;
      try {
        newPages = await getPdfPageCount(newPath);
      } catch {
        deleteFileQuietly(COURSES_DIR, pdfFile.filename);
        if (thumbFile?.filename) deleteFileQuietly(COURSES_DIR, thumbFile.filename);
        return res.status(400).json({ error: 'Unable to read the replacement PDF.' });
      }
      const oldRef = course.pdfFilename;
      const newRef = await persistUploadedPdf({
        bucket: 'courses',
        localFilename: pdfFile.filename,
        originalName: pdfFile.originalname,
      });
      course.pdfFilename = newRef;
      course.originalFilename = sanitizeString(pdfFile.originalname, 180) || 'course.pdf';
      course.fileSizeBytes = pdfFile.size || 0;
      course.totalPages = newPages;
      evictStoredPdfCache({ bucket: 'courses', ref: oldRef });
      await deleteStoredPdfQuietly({ bucket: 'courses', ref: oldRef });
      clearCoursePreviews(course._id);
    }

    if (thumbFile?.filename) {
      const thumbPath = resolveSafeStoragePath(COURSES_DIR, thumbFile.filename);
      try {
        if (thumbPath && isCloudinaryConfigured()) {
          const prevThumbId = course.thumbnailPublicId;
          const buf = await fs.promises.readFile(thumbPath);
          const up = await uploadImageToCloudinary({
            buffer: buf,
            mimeType: thumbFile.mimetype || 'image/jpeg',
            folder: 'the-concept/courses',
          });
          course.thumbnailUrl = up.url;
          course.thumbnailPublicId = up.publicId;
          if (prevThumbId) deleteImageFromCloudinaryQuietly(prevThumbId);
        }
      } finally {
        deleteFileQuietly(COURSES_DIR, thumbFile.filename);
      }
    }

    if (req.body?.title !== undefined) {
      const title = sanitizeString(req.body.title, 180);
      if (!title) return res.status(400).json({ error: 'Course title cannot be empty.' });
      course.title = title;
    }
    if (req.body?.board !== undefined) {
      const rawBoard = sanitizeString(req.body.board, 60);
      course.board = BOARD_SET.has(rawBoard) ? rawBoard : course.board;
    }
    if (req.body?.level !== undefined) course.level = sanitizeString(req.body.level, 80);
    if (req.body?.description !== undefined)
      course.description = sanitizeString(req.body.description, 2000);
    if (req.body?.feeLabel !== undefined)
      course.feeLabel = sanitizeString(req.body.feeLabel, 60) || 'Contact for fee';
    if (req.body?.previewPages !== undefined) {
      course.previewPages = clampPreviewPages(req.body.previewPages, course.totalPages);
      clearCoursePreviews(course._id);
    }
    if (req.body?.isPublished !== undefined) {
      course.isPublished = req.body.isPublished === true || req.body.isPublished === 'true';
    }

    await course.save();
    const enrolledCount = await Enrollment.countDocuments({ courseId: course._id });
    const clean = course.toObject();
    delete clean.pdfFilename;
    delete clean.thumbnailPublicId;
    return res.status(200).json({ course: { ...clean, enrolledCount } });
  } catch (err) {
    if (pdfFile?.filename) deleteFileQuietly(COURSES_DIR, pdfFile.filename);
    if (thumbFile?.filename) deleteFileQuietly(COURSES_DIR, thumbFile.filename);
    console.error('[COURSES update]', err);
    return res.status(500).json({ error: err.message || 'Failed to update course.' });
  }
}

export async function adminDeleteCourse(req, res) {
  try {
    const course = await Course.findById(req.params.id).select('+pdfFilename +thumbnailPublicId');
    if (!course) {
      return res.status(404).json({ error: 'Course not found.' });
    }
    evictStoredPdfCache({ bucket: 'courses', ref: course.pdfFilename });
    await deleteStoredPdfQuietly({ bucket: 'courses', ref: course.pdfFilename });
    if (course.thumbnailPublicId) deleteImageFromCloudinaryQuietly(course.thumbnailPublicId);
    clearCoursePreviews(course._id);
    await Enrollment.deleteMany({ courseId: course._id });
    await StudyMaterial.updateMany(
      { courseId: course._id },
      { $set: { linkedToCourse: false, courseId: null } }
    );
    await course.deleteOne();
    return res.status(200).json({ message: 'Course and its access grants were removed.' });
  } catch (err) {
    console.error('[COURSES delete]', err);
    return res.status(500).json({ error: 'Failed to delete course.' });
  }
}

// --- ADMIN: Manual Student Email -> Course Access Distribution ---

export async function adminListEnrollments(req, res) {
  try {
    const search = sanitizeString(req.query.search, 120).toLowerCase();
    const filter = {};
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { email: { $regex: escaped, $options: 'i' } },
        { note: { $regex: escaped, $options: 'i' } },
      ];
    }

    const enrollments = await Enrollment.find(filter)
      .populate('courseId', 'title board level feeLabel totalPages')
      .sort({ grantedAt: -1 })
      .limit(300)
      .lean();

    return res.status(200).json({
      enrollments: enrollments.filter((e) => e.courseId),
    });
  } catch (err) {
    console.error('[ENROLLMENTS list]', err);
    return res.status(500).json({ error: 'Failed to load access grants.' });
  }
}

export async function adminGrantAccess(req, res) {
  try {
    const email = normalizeEmail(req.body?.email);
    const courseId = req.body?.courseId;
    const note = sanitizeString(req.body?.note, 200);
    const rawAmountPaid = req.body?.amountPaid;

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid student email ID.' });
    }
    if (!mongoose.isValidObjectId(courseId)) {
      return res.status(400).json({ error: 'Please select a valid published course.' });
    }

    const course = await Course.findById(courseId).select('title board level feeLabel totalPages');
    if (!course) {
      return res.status(404).json({ error: 'Selected course does not exist.' });
    }

    const existing = await Enrollment.findOne({ email, courseId });
    if (existing) {
      return res.status(409).json({
        error: `${email} already has full access to "${course.title}".`,
      });
    }

    const listedPrice = parseFeeNumber(course.feeLabel);
    let amountPaid = null;
    if (rawAmountPaid !== undefined && rawAmountPaid !== null && String(rawAmountPaid).trim() !== '') {
      const parsed = Number(rawAmountPaid);
      if (!Number.isFinite(parsed) || parsed < 0) {
        return res.status(400).json({ error: 'Amount paid must be a valid non-negative number.' });
      }
      amountPaid = Math.round(parsed * 100) / 100;
    }

    const enrollment = await Enrollment.create({
      email,
      courseId,
      note,
      amountPaid,
      listedPrice,
      grantedBy: req.user._id,
      grantedAt: new Date(),
    });

    return res.status(201).json({
      enrollment: {
        ...enrollment.toObject(),
        courseId: course,
      },
      message: `Access granted to ${email} for "${course.title}".`,
    });
  } catch (err) {
    console.error('[ENROLLMENTS grant]', err);
    return res.status(500).json({ error: 'Failed to grant course access.' });
  }
}

export async function adminRevokeAccess(req, res) {
  try {
    const deleted = await Enrollment.findByIdAndDelete(req.params.enrollmentId);
    if (!deleted) {
      return res.status(404).json({ error: 'Access record not found.' });
    }
    return res.status(200).json({ message: `Access revoked for ${deleted.email}.` });
  } catch (err) {
    console.error('[ENROLLMENTS revoke]', err);
    return res.status(500).json({ error: 'Failed to revoke access.' });
  }
}
