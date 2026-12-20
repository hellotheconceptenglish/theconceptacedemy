import crypto from 'crypto';
import path from 'path';
import multer from 'multer';
import { COURSES_DIR, MATERIALS_DIR, TESTS_DIR } from '../utils/util.pdf.js';

const MAX_PDF_BYTES = 25 * 1024 * 1024; // 25 MB

function makeStorage(destinationDir) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, destinationDir),
    filename: (_req, _file, cb) => {
      const unique = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}.pdf`;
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

export const uploadCoursePdf = multer({
  storage: makeStorage(COURSES_DIR),
  fileFilter: pdfFileFilter,
  limits: { fileSize: MAX_PDF_BYTES, files: 1 },
}).single('pdf');

export const uploadMaterialPdf = multer({
  storage: makeStorage(MATERIALS_DIR),
  fileFilter: pdfFileFilter,
  limits: { fileSize: MAX_PDF_BYTES, files: 1 },
}).single('pdf');

export const uploadTestPdfs = multer({
  storage: makeStorage(TESTS_DIR),
  fileFilter: pdfFileFilter,
  limits: { fileSize: MAX_PDF_BYTES, files: 2 },
}).fields([
  { name: 'questionPdf', maxCount: 1 },
  { name: 'answerPdf', maxCount: 1 },
]);
