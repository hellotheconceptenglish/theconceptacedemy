import { createCanvas, DOMMatrix, ImageData, Path2D } from '@napi-rs/canvas';
import { PDFDocument } from 'pdf-lib';
import path from 'path';
import { fileURLToPath } from 'url';
import { getCacheKeyForPdf, readStoredPdfBytes } from './util.storage.js';

// Ensure pdfjs-dist finds Canvas 2D geometry globals under Node.js
if (!globalThis.DOMMatrix) globalThis.DOMMatrix = DOMMatrix;
if (!globalThis.ImageData) globalThis.ImageData = ImageData;
if (!globalThis.Path2D) globalThis.Path2D = Path2D;

const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// pdfjs-dist in Node.js reads standard_fonts/cmaps via fs using plain POSIX-slash paths
const STANDARD_FONTS_DIR =
  path.resolve(__dirname, '..', 'node_modules', 'pdfjs-dist', 'standard_fonts').replace(/\\/g, '/') +
  '/';

const CMAPS_DIR =
  path.resolve(__dirname, '..', 'node_modules', 'pdfjs-dist', 'cmaps').replace(/\\/g, '/') + '/';

const canvasFactory = {
  create(width, height) {
    const canvas = createCanvas(Math.max(1, Math.ceil(width)), Math.max(1, Math.ceil(height)));
    const context = canvas.getContext('2d');
    return { canvas, context };
  },
  reset(entry, width, height) {
    entry.canvas.width = Math.max(1, Math.ceil(width));
    entry.canvas.height = Math.max(1, Math.ceil(height));
  },
  destroy(entry) {
    entry.canvas.width = 0;
    entry.canvas.height = 0;
    entry.canvas = null;
    entry.context = null;
  },
};

// LRU RAM cache for source PDFs (max 10 files, 15-min TTL) + de-duplicated in-flight Drive downloads
const pdfByteCache = new Map();
const inFlightDownloads = new Map();
const MAX_CACHED_FILES = 10;
const CACHE_TTL_MS = 15 * 60 * 1000;

// LRU RAM cache for trimmed clean preview PDFs (no watermarks, strictly allowed pages)
const previewPdfCache = new Map();
const MAX_CACHED_PREVIEWS = 20;

async function getStoredPdfBytesCached({ bucket, ref }) {
  const key = getCacheKeyForPdf({ bucket, ref });
  const now = Date.now();
  const cached = pdfByteCache.get(key);
  if (cached && now - cached.cachedAt < CACHE_TTL_MS) {
    pdfByteCache.delete(key);
    pdfByteCache.set(key, cached);
    return cached.bytes;
  }

  if (inFlightDownloads.has(key)) {
    return inFlightDownloads.get(key);
  }

  const promise = readStoredPdfBytes({ bucket, ref })
    .then((bytes) => {
      if (pdfByteCache.size >= MAX_CACHED_FILES) {
        const oldestKey = pdfByteCache.keys().next().value;
        pdfByteCache.delete(oldestKey);
      }
      pdfByteCache.set(key, { bytes, cachedAt: Date.now() });
      return bytes;
    })
    .finally(() => {
      inFlightDownloads.delete(key);
    });

  inFlightDownloads.set(key, promise);
  return promise;
}

export function evictStoredPdfCache({ bucket, ref }) {
  if (!ref) return;
  const key = getCacheKeyForPdf({ bucket, ref });
  pdfByteCache.delete(key);
  const previewPrefix = `${key}:preview:`;
  for (const cacheKey of previewPdfCache.keys()) {
    if (cacheKey.startsWith(previewPrefix)) {
      previewPdfCache.delete(cacheKey);
    }
  }
}

/**
 * Returns clean, un-watermarked PDF bytes:
 * - When maxPages is null/omitted or >= totalPages: returns the original PDF directly.
 * - Otherwise uses pdf-lib to physically copy strictly pages 1..maxPages so locked pages never leave the server.
 */
export async function getCleanPdfBytes({ bucket, ref, maxPages = null }) {
  const sourceBytes = await getStoredPdfBytesCached({ bucket, ref });
  const limit = maxPages ? Math.max(1, Math.floor(Number(maxPages))) : null;

  if (!limit) {
    return {
      buffer: Buffer.from(sourceBytes.buffer, sourceBytes.byteOffset, sourceBytes.byteLength),
      isTrimmed: false,
    };
  }

  const baseKey = getCacheKeyForPdf({ bucket, ref });
  const previewKey = `${baseKey}:preview:${limit}`;
  const now = Date.now();
  const cachedPreview = previewPdfCache.get(previewKey);
  if (cachedPreview && now - cachedPreview.cachedAt < CACHE_TTL_MS) {
    previewPdfCache.delete(previewKey);
    previewPdfCache.set(previewKey, cachedPreview);
    return cachedPreview.payload;
  }

  const sourceDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
  const totalPages = Math.max(1, sourceDoc.getPageCount());
  const pagesToCopy = Math.min(totalPages, limit);

  let payload;
  if (pagesToCopy >= totalPages) {
    payload = {
      buffer: Buffer.from(sourceBytes.buffer, sourceBytes.byteOffset, sourceBytes.byteLength),
      isTrimmed: false,
      totalPages,
      allowedPages: totalPages,
    };
  } else {
    const previewDoc = await PDFDocument.create();
    const indices = Array.from({ length: pagesToCopy }, (_, i) => i);
    const copiedPages = await previewDoc.copyPages(sourceDoc, indices);
    for (const page of copiedPages) {
      previewDoc.addPage(page);
    }
    const previewBytes = await previewDoc.save();
    payload = {
      buffer: Buffer.from(previewBytes.buffer, previewBytes.byteOffset, previewBytes.byteLength),
      isTrimmed: true,
      totalPages,
      allowedPages: pagesToCopy,
    };
  }

  if (previewPdfCache.size >= MAX_CACHED_PREVIEWS) {
    const oldestKey = previewPdfCache.keys().next().value;
    previewPdfCache.delete(oldestKey);
  }
  previewPdfCache.set(previewKey, { payload, cachedAt: now });
  return payload;
}

/**
 * Legacy helper: renders one requested page as a clean, un-watermarked WebP image buffer.
 */
export async function renderProtectedPageWebp({
  bucket,
  ref,
  pageNumber,
  scale = 1.65,
}) {
  const bytes = await getStoredPdfBytesCached({ bucket, ref });
  const clampedScale = Math.max(0.9, Math.min(2.2, Number(scale) || 1.65));

  const loadingTask = pdfjsLib.getDocument({
    data: bytes.slice(),
    standardFontDataUrl: STANDARD_FONTS_DIR,
    cMapUrl: CMAPS_DIR,
    cMapPacked: true,
    disableFontFace: true,
    verbosity: 0,
  });

  const pdfDoc = await loadingTask.promise;
  try {
    const totalPages = Math.max(1, pdfDoc.numPages);
    const targetPage = Math.floor(Number(pageNumber));
    if (!Number.isFinite(targetPage) || targetPage < 1 || targetPage > totalPages) {
      const err = new Error(`Page ${pageNumber} is out of range (1-${totalPages}).`);
      err.status = 404;
      throw err;
    }

    const page = await pdfDoc.getPage(targetPage);
    const viewport = page.getViewport({ scale: clampedScale });
    const width = Math.max(1, Math.floor(viewport.width));
    const height = Math.max(1, Math.floor(viewport.height));

    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    await page.render({ canvasContext: ctx, viewport, canvasFactory }).promise;

    const webpBuffer = canvas.toBuffer('image/webp', 82);
    return { buffer: webpBuffer, width, height, totalPages, pageNumber: targetPage };
  } finally {
    await pdfDoc.destroy().catch(() => {});
  }
}

export async function getStoredPdfPageCount({ bucket, ref }) {
  const bytes = await getStoredPdfBytesCached({ bucket, ref });
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return Math.max(1, doc.getPageCount());
}
