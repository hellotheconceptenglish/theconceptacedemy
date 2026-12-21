import fs from 'fs';
import mongoose from 'mongoose';
import { Course, COURSE_BOARDS } from '../models/model.course.js';
import { StudyMaterial } from '../models/model.studyMaterial.js';
import { MaterialEnrollment } from '../models/model.materialEnrollment.js';
import {
  MATERIALS_DIR,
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
  if (!Number.isFinite(n) || n < 1) return Math.min(2, Math.max(1, totalPages));
  return Math.min(n, Math.max(1, Math.min(50, totalPages)));
}

function parseBool(val, fallback = false) {
  if (val === undefined || val === null || val === '') return fallback;
  return val === true || val === 'true' || val === '1';
}

async function resolveMaterialAccess(material, user) {
  if (material.isFree) return true;
  if (user?.role === 'admin') return true;
  if (!user?.email) return false;
  const grant = await MaterialEnrollment.findOne({
    email: user.email,
    materialId: material._id,
  }).lean();
  return Boolean(grant);
}

export async function listPublishedMaterials(req, res) {
  try {
    const filter = { isPublished: true };
    const board = sanitizeString(req.query.board, 60);
    if (board && board !== 'All' && BOARD_SET.has(board)) {
      filter.board = board;
    }
    const courseId = req.query.courseId;
    if (courseId && mongoose.isValidObjectId(courseId)) {
      filter.linkedToCourse = true;
      filter.courseId = courseId;
    }
    const type = sanitizeString(req.query.type, 20);
    if (type === 'standalone') filter.linkedToCourse = false;
    else if (type === 'linked') filter.linkedToCourse = true;

    const pricing = sanitizeString(req.query.pricing, 20);
    if (pricing === 'free') filter.isFree = true;
    else if (pricing === 'paid') filter.isFree = false;

    const materials = await StudyMaterial.find(filter)
      .populate('courseId', 'title board level feeLabel')
      .sort({ createdAt: -1 })
      .lean();

    let unlockedSet = new Set();
    if (req.user?.role === 'admin') {
      unlockedSet = new Set(materials.map((m) => String(m._id)));
    } else if (req.user?.email) {
      const grants = await MaterialEnrollment.find({ email: req.user.email })
        .select('materialId')
        .lean();
      unlockedSet = new Set(grants.map((g) => String(g.materialId)));
    }

    const enriched = materials.map((m) => {
      const validCourse = m.linkedToCourse && m.courseId ? m.courseId : null;
      return {
        ...m,
        linkedToCourse: Boolean(validCourse),
        course: validCourse
          ? {
              _id: validCourse._id,
              title: validCourse.title,
              board: validCourse.board,
              level: validCourse.level,
              feeLabel: validCourse.feeLabel,
            }
          : null,
        courseId: validCourse ? String(validCourse._id) : null,
        hasAccess: Boolean(m.isFree) || unlockedSet.has(String(m._id)),
      };
    });

    return res.status(200).json({ materials: enriched });
  } catch (err) {
    console.error('[MATERIALS list]', err);
    return res.status(500).json({ error: 'Failed to load study materials.' });
  }
}

export async function getMaterialViewMeta(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid study material ID.' });
    }
    const material = await StudyMaterial.findById(req.params.id)
      .populate('courseId', 'title board level')
      .lean();
    if (!material || (!material.isPublished && req.user?.role !== 'admin')) {
      return res.status(404).json({ error: 'Study material not found.' });
    }

    const hasAccess = await resolveMaterialAccess(material, req.user);
    const totalPages = Math.max(1, material.totalPages || 1);
    const allowedPages = hasAccess
      ? totalPages
      : Math.min(Math.max(1, material.previewPages || 2), totalPages);

    return res.status(200).json({
      materialId: String(material._id),
      itemType: 'material',
      title: material.title,
      board: material.board,
      level: material.level,
      isFree: Boolean(material.isFree),
      feeLabel: material.isFree ? 'Free' : material.feeLabel || 'Contact for fee',
      linkedToCourse: Boolean(material.linkedToCourse && material.courseId),
      courseTitle: material.courseId?.title || '',
      totalPages,
      allowedPages,
      previewPages: Math.min(Math.max(1, material.previewPages || 2), totalPages),
      hasAccess,
      isPreview: !hasAccess,
      downloadsDisabled: true,
      documentUrl: `/api/materials/${material._id}/document`,
    });
  } catch (err) {
    console.error('[MATERIALS meta]', err);
    return res.status(500).json({ error: 'Could not open study material viewer.' });
  }
}

export async function streamMaterialDocument(req, res) {
  try {
    if (req.get('X-Concept-Viewer') !== '1') {
      return res.status(403).json({
        error: 'Direct downloads are disabled. Open this study material inside the official viewer.',
      });
    }
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid study material ID.' });
    }

    const material = await StudyMaterial.findById(req.params.id).select('+pdfFilename').lean();
    if (!material || (!material.isPublished && req.user?.role !== 'admin')) {
      return res.status(404).json({ error: 'Study material not found.' });
    }

    if (!storedPdfExistsLocallyOrOnDrive({ bucket: 'materials', ref: material.pdfFilename })) {
      return res.status(404).json({ error: 'Study material PDF is unavailable in storage.' });
    }

    const hasAccess = await resolveMaterialAccess(material, req.user);
    const totalPages = Math.max(1, material.totalPages || 1);
    const allowedPages = hasAccess
      ? totalPages
      : Math.min(Math.max(1, material.previewPages || 2), totalPages);

    const { buffer } = await getCleanPdfBytes({
      bucket: 'materials',
      ref: material.pdfFilename,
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
    console.error('[MATERIALS document]', err);
    return res
      .status(err.status || 500)
      .json({ error: err.status ? err.message : 'Could not load study material.' });
  }
}

export async function renderMaterialProtectedPage(req, res) {
  try {
    if (req.get('X-Concept-Viewer') !== '1') {
      return res.status(403).json({
        error: 'Direct downloads are disabled. Open this study material inside the official viewer.',
      });
    }
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid study material ID.' });
    }
    const pageNum = Math.floor(Number(req.params.pageNum));
    if (!Number.isFinite(pageNum) || pageNum < 1) {
      return res.status(400).json({ error: 'Invalid page number.' });
    }

    const material = await StudyMaterial.findById(req.params.id).select('+pdfFilename').lean();
    if (!material || (!material.isPublished && req.user?.role !== 'admin')) {
      return res.status(404).json({ error: 'Study material not found.' });
    }

    const hasAccess = await resolveMaterialAccess(material, req.user);
    const totalPages = Math.max(1, material.totalPages || 1);
    const allowedPages = hasAccess
      ? totalPages
      : Math.min(Math.max(1, material.previewPages || 2), totalPages);

    if (pageNum > allowedPages) {
      return res.status(403).json({
        error: `This page is locked. Free preview covers the first ${allowedPages} of ${totalPages} pages.`,
      });
    }

    const rendered = await renderProtectedPageWebp({
      bucket: 'materials',
      ref: material.pdfFilename,
      pageNumber: pageNum,
      scale: req.body?.scale || 1.65,
    });
    res.setHeader('Content-Type', 'image/webp');
    res.setHeader('Content-Disposition', 'inline');
    return res.status(200).send(rendered.buffer);
  } catch (err) {
    console.error('[MATERIALS renderPage]', err);
    return res
      .status(err.status || 500)
      .json({ error: err.status ? err.message : 'Could not render page.' });
  }
}

export function blockRawMaterialDownload(_req, res) {
  return res.status(403).json({
    error: 'Direct downloads are disabled. Open this study material inside the viewer.',
  });
}

// --- ADMIN: Study Material Management ---

export async function adminListMaterials(_req, res) {
  try {
    const materials = await StudyMaterial.find()
      .populate('courseId', 'title board level feeLabel')
      .sort({ createdAt: -1 })
      .lean();
    const counts = await MaterialEnrollment.aggregate([
      { $group: { _id: '$materialId', studentCount: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [String(c._id), c.studentCount]));

    return res.status(200).json({
      materials: materials.map((m) => ({
        ...m,
        linkedToCourse: Boolean(m.linkedToCourse && m.courseId),
        course: m.linkedToCourse && m.courseId ? m.courseId : null,
        courseId: m.linkedToCourse && m.courseId ? String(m.courseId._id) : null,
        enrolledCount: countMap.get(String(m._id)) || 0,
      })),
    });
  } catch (err) {
    console.error('[MATERIALS adminList]', err);
    return res.status(500).json({ error: 'Failed to load study materials.' });
  }
}

export async function adminCreateMaterial(req, res) {
  const pdfFile = req.files?.pdf?.[0] || req.file || null;
  const thumbFile = req.files?.thumbnail?.[0] || null;
  try {
    if (!pdfFile) {
      if (thumbFile?.filename) deleteFileQuietly(MATERIALS_DIR, thumbFile.filename);
      return res.status(400).json({ error: 'Please attach a PDF file for the study material.' });
    }

    const filePath = resolveSafeStoragePath(MATERIALS_DIR, pdfFile.filename);
    if (!filePath || !verifyPdfMagicBytes(filePath)) {
      deleteFileQuietly(MATERIALS_DIR, pdfFile.filename);
      if (thumbFile?.filename) deleteFileQuietly(MATERIALS_DIR, thumbFile.filename);
      return res.status(400).json({ error: 'Uploaded file is not a valid PDF document.' });
    }

    const title = sanitizeString(req.body?.title, 180);
    if (!title) {
      deleteFileQuietly(MATERIALS_DIR, pdfFile.filename);
      if (thumbFile?.filename) deleteFileQuietly(MATERIALS_DIR, thumbFile.filename);
      return res.status(400).json({ error: 'Study material title is required.' });
    }

    const linkedToCourse = parseBool(req.body?.linkedToCourse, false);
    let courseId = null;
    let linkedCourseDoc = null;
    if (linkedToCourse) {
      if (!mongoose.isValidObjectId(req.body?.courseId)) {
        deleteFileQuietly(MATERIALS_DIR, pdfFile.filename);
        if (thumbFile?.filename) deleteFileQuietly(MATERIALS_DIR, thumbFile.filename);
        return res.status(400).json({ error: 'Please select a related course.' });
      }
      linkedCourseDoc = await Course.findById(req.body.courseId)
        .select('title board level feeLabel')
        .lean();
      if (!linkedCourseDoc) {
        deleteFileQuietly(MATERIALS_DIR, pdfFile.filename);
        if (thumbFile?.filename) deleteFileQuietly(MATERIALS_DIR, thumbFile.filename);
        return res.status(404).json({ error: 'Selected course does not exist.' });
      }
      courseId = linkedCourseDoc._id;
    }

    let totalPages = 1;
    try {
      totalPages = await getPdfPageCount(filePath);
    } catch {
      deleteFileQuietly(MATERIALS_DIR, pdfFile.filename);
      if (thumbFile?.filename) deleteFileQuietly(MATERIALS_DIR, thumbFile.filename);
      return res.status(400).json({ error: 'Unable to read this PDF. Please upload a valid PDF.' });
    }

    const isFree = parseBool(req.body?.isFree, false);
    const rawBoard = sanitizeString(req.body?.board, 60);
    const board = BOARD_SET.has(rawBoard)
      ? rawBoard
      : linkedCourseDoc?.board || 'ICSE';
    const previewPages = isFree
      ? totalPages
      : clampPreviewPages(req.body?.previewPages, totalPages);
    const feeLabel = isFree
      ? 'Free'
      : sanitizeString(req.body?.feeLabel, 60) || 'Contact for fee';

    const storedRef = await persistUploadedPdf({
      bucket: 'materials',
      localFilename: pdfFile.filename,
      originalName: pdfFile.originalname,
    });

    let thumbnailUrl = '';
    let thumbnailPublicId = '';
    if (thumbFile?.filename) {
      const thumbPath = resolveSafeStoragePath(MATERIALS_DIR, thumbFile.filename);
      try {
        if (thumbPath && isCloudinaryConfigured()) {
          const buf = await fs.promises.readFile(thumbPath);
          const up = await uploadImageToCloudinary({
            buffer: buf,
            mimeType: thumbFile.mimetype || 'image/jpeg',
            folder: 'the-concept/study-materials',
          });
          thumbnailUrl = up.url;
          thumbnailPublicId = up.publicId;
        }
      } finally {
        deleteFileQuietly(MATERIALS_DIR, thumbFile.filename);
      }
    }

    const material = await StudyMaterial.create({
      title,
      board,
      level: sanitizeString(req.body?.level, 80) || linkedCourseDoc?.level || '',
      description: sanitizeString(req.body?.description, 2000),
      isFree,
      feeLabel,
      previewPages,
      totalPages,
      pdfFilename: storedRef,
      originalFilename: sanitizeString(pdfFile.originalname, 180) || 'study-material.pdf',
      fileSizeBytes: pdfFile.size || 0,
      thumbnailUrl,
      thumbnailPublicId,
      linkedToCourse,
      courseId,
      isPublished: parseBool(req.body?.isPublished, true),
      createdBy: req.user._id,
    });

    const clean = material.toObject();
    delete clean.pdfFilename;
    delete clean.thumbnailPublicId;
    return res.status(201).json({
      material: {
        ...clean,
        course: linkedCourseDoc,
        courseId: linkedCourseDoc ? String(linkedCourseDoc._id) : null,
        enrolledCount: 0,
      },
    });
  } catch (err) {
    if (pdfFile?.filename) deleteFileQuietly(MATERIALS_DIR, pdfFile.filename);
    if (thumbFile?.filename) deleteFileQuietly(MATERIALS_DIR, thumbFile.filename);
    console.error('[MATERIALS create]', err);
    return res.status(500).json({ error: err.message || 'Failed to publish study material.' });
  }
}

export async function adminUpdateMaterial(req, res) {
  const pdfFile = req.files?.pdf?.[0] || req.file || null;
  const thumbFile = req.files?.thumbnail?.[0] || null;
  try {
    const material = await StudyMaterial.findById(req.params.id).select('+pdfFilename +thumbnailPublicId');
    if (!material) {
      if (pdfFile?.filename) deleteFileQuietly(MATERIALS_DIR, pdfFile.filename);
      if (thumbFile?.filename) deleteFileQuietly(MATERIALS_DIR, thumbFile.filename);
      return res.status(404).json({ error: 'Study material not found.' });
    }

    if (pdfFile) {
      const newPath = resolveSafeStoragePath(MATERIALS_DIR, pdfFile.filename);
      if (!newPath || !verifyPdfMagicBytes(newPath)) {
        deleteFileQuietly(MATERIALS_DIR, pdfFile.filename);
        if (thumbFile?.filename) deleteFileQuietly(MATERIALS_DIR, thumbFile.filename);
        return res.status(400).json({ error: 'Replacement file is not a valid PDF.' });
      }
      let newPages = 1;
      try {
        newPages = await getPdfPageCount(newPath);
      } catch {
        deleteFileQuietly(MATERIALS_DIR, pdfFile.filename);
        if (thumbFile?.filename) deleteFileQuietly(MATERIALS_DIR, thumbFile.filename);
        return res.status(400).json({ error: 'Unable to read the replacement PDF.' });
      }
      const oldRef = material.pdfFilename;
      const newRef = await persistUploadedPdf({
        bucket: 'materials',
        localFilename: pdfFile.filename,
        originalName: pdfFile.originalname,
      });
      material.pdfFilename = newRef;
      material.originalFilename = sanitizeString(pdfFile.originalname, 180) || 'study-material.pdf';
      material.fileSizeBytes = pdfFile.size || 0;
      material.totalPages = newPages;
      evictStoredPdfCache({ bucket: 'materials', ref: oldRef });
      await deleteStoredPdfQuietly({ bucket: 'materials', ref: oldRef });
    }

    if (thumbFile?.filename) {
      const thumbPath = resolveSafeStoragePath(MATERIALS_DIR, thumbFile.filename);
      try {
        if (thumbPath && isCloudinaryConfigured()) {
          const prevThumbId = material.thumbnailPublicId;
          const buf = await fs.promises.readFile(thumbPath);
          const up = await uploadImageToCloudinary({
            buffer: buf,
            mimeType: thumbFile.mimetype || 'image/jpeg',
            folder: 'the-concept/study-materials',
          });
          material.thumbnailUrl = up.url;
          material.thumbnailPublicId = up.publicId;
          if (prevThumbId) deleteImageFromCloudinaryQuietly(prevThumbId);
        }
      } finally {
        deleteFileQuietly(MATERIALS_DIR, thumbFile.filename);
      }
    }

    if (req.body?.title !== undefined) {
      const title = sanitizeString(req.body.title, 180);
      if (!title) return res.status(400).json({ error: 'Study material title cannot be empty.' });
      material.title = title;
    }
    if (req.body?.board !== undefined) {
      const rawBoard = sanitizeString(req.body.board, 60);
      if (BOARD_SET.has(rawBoard)) material.board = rawBoard;
    }
    if (req.body?.level !== undefined) material.level = sanitizeString(req.body.level, 80);
    if (req.body?.description !== undefined) {
      material.description = sanitizeString(req.body.description, 2000);
    }

    if (req.body?.linkedToCourse !== undefined) {
      const shouldLink = parseBool(req.body.linkedToCourse, false);
      if (shouldLink) {
        if (!mongoose.isValidObjectId(req.body?.courseId)) {
          return res.status(400).json({ error: 'Please select a related course.' });
        }
        const exists = await Course.exists({ _id: req.body.courseId });
        if (!exists) {
          return res.status(404).json({ error: 'Selected course does not exist.' });
        }
        material.linkedToCourse = true;
        material.courseId = req.body.courseId;
      } else {
        material.linkedToCourse = false;
        material.courseId = null;
      }
    }

    if (req.body?.isFree !== undefined) {
      material.isFree = parseBool(req.body.isFree, false);
    }
    if (material.isFree) {
      material.feeLabel = 'Free';
      material.previewPages = material.totalPages;
    } else {
      if (req.body?.feeLabel !== undefined) {
        material.feeLabel = sanitizeString(req.body.feeLabel, 60) || 'Contact for fee';
      } else if (!material.feeLabel || material.feeLabel === 'Free') {
        material.feeLabel = 'Contact for fee';
      }
      if (req.body?.previewPages !== undefined) {
        material.previewPages = clampPreviewPages(req.body.previewPages, material.totalPages);
      } else {
        material.previewPages = clampPreviewPages(material.previewPages, material.totalPages);
      }
    }

    if (req.body?.isPublished !== undefined) {
      material.isPublished = parseBool(req.body.isPublished, true);
    }

    await material.save();
    await material.populate('courseId', 'title board level feeLabel');
    const enrolledCount = await MaterialEnrollment.countDocuments({ materialId: material._id });
    const clean = material.toObject();
    delete clean.pdfFilename;
    delete clean.thumbnailPublicId;
    return res.status(200).json({
      material: {
        ...clean,
        course: clean.linkedToCourse && clean.courseId ? clean.courseId : null,
        courseId: clean.linkedToCourse && clean.courseId ? String(clean.courseId._id) : null,
        enrolledCount,
      },
    });
  } catch (err) {
    if (pdfFile?.filename) deleteFileQuietly(MATERIALS_DIR, pdfFile.filename);
    if (thumbFile?.filename) deleteFileQuietly(MATERIALS_DIR, thumbFile.filename);
    console.error('[MATERIALS update]', err);
    return res.status(500).json({ error: err.message || 'Failed to update study material.' });
  }
}

export async function adminDeleteMaterial(req, res) {
  try {
    const material = await StudyMaterial.findById(req.params.id).select('+pdfFilename +thumbnailPublicId');
    if (!material) {
      return res.status(404).json({ error: 'Study material not found.' });
    }
    evictStoredPdfCache({ bucket: 'materials', ref: material.pdfFilename });
    await deleteStoredPdfQuietly({ bucket: 'materials', ref: material.pdfFilename });
    if (material.thumbnailPublicId) deleteImageFromCloudinaryQuietly(material.thumbnailPublicId);
    await MaterialEnrollment.deleteMany({ materialId: material._id });
    await material.deleteOne();
    return res.status(200).json({ message: 'Study material and its access grants were removed.' });
  } catch (err) {
    console.error('[MATERIALS delete]', err);
    return res.status(500).json({ error: 'Failed to delete study material.' });
  }
}

// --- ADMIN: Manual Student Email -> Paid Study Material Access ---

export async function adminListMaterialGrants(req, res) {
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

    const grants = await MaterialEnrollment.find(filter)
      .populate('materialId', 'title board level feeLabel totalPages isFree')
      .sort({ grantedAt: -1 })
      .limit(300)
      .lean();

    return res.status(200).json({
      grants: grants.filter((g) => g.materialId),
    });
  } catch (err) {
    console.error('[MATERIALS grants list]', err);
    return res.status(500).json({ error: 'Failed to load study material access grants.' });
  }
}

export async function adminGrantMaterialAccess(req, res) {
  try {
    const email = normalizeEmail(req.body?.email);
    const materialId = req.body?.materialId;
    const note = sanitizeString(req.body?.note, 200);
    const rawAmountPaid = req.body?.amountPaid;

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid student email ID.' });
    }
    if (!mongoose.isValidObjectId(materialId)) {
      return res.status(400).json({ error: 'Please select a valid study material.' });
    }

    const material = await StudyMaterial.findById(materialId)
      .select('title board level feeLabel totalPages isFree')
      .lean();
    if (!material) {
      return res.status(404).json({ error: 'Selected study material does not exist.' });
    }
    if (material.isFree) {
      return res.status(400).json({ error: 'This study material is already free for everyone.' });
    }

    const existing = await MaterialEnrollment.findOne({ email, materialId });
    if (existing) {
      return res.status(409).json({
        error: `${email} already has full access to "${material.title}".`,
      });
    }

    const listedPrice = parseFeeNumber(material.feeLabel);
    let amountPaid = null;
    if (rawAmountPaid !== undefined && rawAmountPaid !== null && String(rawAmountPaid).trim() !== '') {
      const parsed = Number(rawAmountPaid);
      if (!Number.isFinite(parsed) || parsed < 0) {
        return res.status(400).json({ error: 'Amount paid must be a valid non-negative number.' });
      }
      amountPaid = Math.round(parsed * 100) / 100;
    }

    const grant = await MaterialEnrollment.create({
      email,
      materialId,
      note,
      amountPaid,
      listedPrice,
      grantedBy: req.user._id,
      grantedAt: new Date(),
    });

    return res.status(201).json({
      grant: { ...grant.toObject(), materialId: material },
      message: `Access granted to ${email} for "${material.title}".`,
    });
  } catch (err) {
    console.error('[MATERIALS grant]', err);
    return res.status(500).json({ error: 'Failed to grant study material access.' });
  }
}

export async function adminRevokeMaterialAccess(req, res) {
  try {
    const deleted = await MaterialEnrollment.findByIdAndDelete(req.params.grantId);
    if (!deleted) {
      return res.status(404).json({ error: 'Access record not found.' });
    }
    return res.status(200).json({ message: `Study material access revoked for ${deleted.email}.` });
  } catch (err) {
    console.error('[MATERIALS revoke]', err);
    return res.status(500).json({ error: 'Failed to revoke access.' });
  }
}
