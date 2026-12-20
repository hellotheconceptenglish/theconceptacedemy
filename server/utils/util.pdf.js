import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PDFDocument } from 'pdf-lib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const STORAGE_ROOT = path.resolve(__dirname, '..', 'storage');
export const COURSES_DIR = path.join(STORAGE_ROOT, 'courses');
export const PREVIEWS_DIR = path.join(STORAGE_ROOT, 'previews');
export const TESTS_DIR = path.join(STORAGE_ROOT, 'tests');
export const MATERIALS_DIR = path.join(STORAGE_ROOT, 'materials');

for (const dir of [COURSES_DIR, PREVIEWS_DIR, TESTS_DIR, MATERIALS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

export function resolveSafeStoragePath(dir, filename) {
  if (!filename) return null;
  const cleanName = path.basename(String(filename));
  const resolved = path.resolve(dir, cleanName);
  if (!resolved.startsWith(path.resolve(dir) + path.sep)) {
    return null;
  }
  return resolved;
}

export function verifyPdfMagicBytes(filePath) {
  let fd = null;
  try {
    fd = fs.openSync(filePath, 'r');
    const buffer = Buffer.alloc(5);
    const bytesRead = fs.readSync(fd, buffer, 0, 5, 0);
    return bytesRead === 5 && buffer.toString('ascii') === '%PDF-';
  } catch {
    return false;
  } finally {
    if (fd !== null) fs.closeSync(fd);
  }
}

export async function getPdfPageCount(filePath) {
  const bytes = await fs.promises.readFile(filePath);
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return Math.max(1, doc.getPageCount());
}

/**
 * Generates (or returns cached) a trimmed preview PDF containing strictly
 * the first `previewPages` pages so remaining paid pages never leave the server.
 */
export async function getOrCreatePreviewPdf(courseId, sourceFilename, previewPages) {
  const sourcePath = resolveSafeStoragePath(COURSES_DIR, sourceFilename);
  if (!sourcePath || !fs.existsSync(sourcePath)) {
    throw new Error('Source PDF file not found.');
  }

  const count = Math.max(1, Math.floor(Number(previewPages) || 3));
  const previewPath = resolveSafeStoragePath(
    PREVIEWS_DIR,
    `preview-${String(courseId)}-${count}.pdf`
  );

  const sourceStat = await fs.promises.stat(sourcePath);
  if (fs.existsSync(previewPath)) {
    const prevStat = await fs.promises.stat(previewPath);
    if (prevStat.mtimeMs >= sourceStat.mtimeMs && prevStat.size > 0) {
      return previewPath;
    }
  }

  const sourceBytes = await fs.promises.readFile(sourcePath);
  const sourceDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
  const totalPages = sourceDoc.getPageCount();
  const pagesToCopy = Math.min(totalPages, count);

  const previewDoc = await PDFDocument.create();
  const indices = Array.from({ length: pagesToCopy }, (_, i) => i);
  const copiedPages = await previewDoc.copyPages(sourceDoc, indices);
  for (const page of copiedPages) {
    previewDoc.addPage(page);
  }

  const previewBytes = await previewDoc.save();
  await fs.promises.writeFile(previewPath, previewBytes);
  return previewPath;
}

export function deleteFileQuietly(dir, filename) {
  try {
    const filePath = resolveSafeStoragePath(dir, filename);
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // ignore cleanup errors
  }
}

export function clearCoursePreviews(courseId) {
  try {
    const prefix = `preview-${String(courseId)}-`;
    const entries = fs.readdirSync(PREVIEWS_DIR);
    for (const file of entries) {
      if (file.startsWith(prefix) && file.endsWith('.pdf')) {
        deleteFileQuietly(PREVIEWS_DIR, file);
      }
    }
  } catch {
    // ignore
  }
}
