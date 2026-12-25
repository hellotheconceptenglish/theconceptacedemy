import crypto from 'crypto';
import path from 'path';
import multer from 'multer';
import { COURSES_DIR, MATERIALS_DIR, TESTS_DIR } from '../utils/util.pdf.js';

const MAX_PDF_BYTES = 25 * 1024 * 1024; // 25 MB
const IMAGE_MIME_RE = /^image\/(jpeg|pjpeg|png|webp|jpg)$/i;
const IMAGE_EXT_SET = new Set(['.jpg', '.jpeg', '.png', '.webp', '.jfif']);

function makeStorage(destinationDir) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, destinationDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const safeExt =
        file.fieldname === 'thumbnail' && IMAGE_EXT_SET.has(ext) ? ext : '.pdf';
      const unique = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${safeExt}`;
      cb(null, unique);
    },
  });
}

function pdfFileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const isPdfMime =
    file.mimetype === 'application/pdf' || file.mimetype === 'application/x-pdf';
  if (ext !== '.pdf' || !isPdfMime) {
    return cb(new Error('Only valid PDF files (.pdf) are allowed.'));
  }
  cb(null, true);
}

function pdfOrThumbFilter(_req, file, cb) {
  if (file.fieldname === 'thumbnail') {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!IMAGE_MIME_RE.test(file.mimetype || '') || !IMAGE_EXT_SET.has(ext)) {
      return cb(new Error('Thumbnail must be a JPG, PNG, or WebP image.'));
    }
    return cb(null, true);
  }
  return pdfFileFilter(_req, file, cb);
}

export const uploadCoursePdf = multer({
  storage: makeStorage(COURSES_DIR),
  fileFilter: pdfOrThumbFilter,
  limits: { fileSize: MAX_PDF_BYTES, files: 2 },
}).fields([
  { name: 'pdf', maxCount: 1 },
  { name: 'thumbnail', maxCount: 1 },
]);

export const uploadMaterialPdf = multer({
  storage: makeStorage(MATERIALS_DIR),
  fileFilter: pdfOrThumbFilter,
  limits: { fileSize: MAX_PDF_BYTES, files: 2 },
}).fields([
  { name: 'pdf', maxCount: 1 },
  { name: 'thumbnail', maxCount: 1 },
]);

export const uploadTestPdfs = multer({
  storage: makeStorage(TESTS_DIR),
  fileFilter: pdfFileFilter,
  limits: { fileSize: MAX_PDF_BYTES, files: 2 },
}).fields([
  { name: 'questionPdf', maxCount: 1 },
  { name: 'answerPdf', maxCount: 1 },
]);
