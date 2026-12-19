import { createCanvas, DOMMatrix, ImageData, Path2D } from '@napi-rs/canvas';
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

// Small LRU RAM cache (max 5 PDFs, 10-min TTL) so flipping pages fetched from Google Drive is instant
const pdfByteCache = new Map();
const MAX_CACHED_FILES = 5;
const CACHE_TTL_MS = 10 * 60 * 1000;

async function getStoredPdfBytesCached({ bucket, ref }) {
  const key = getCacheKeyForPdf({ bucket, ref });
  const now = Date.now();
  const cached = pdfByteCache.get(key);
  if (cached && now - cached.cachedAt < CACHE_TTL_MS) {
    pdfByteCache.delete(key);
    pdfByteCache.set(key, cached);
    return cached.bytes;
  }

  const bytes = await readStoredPdfBytes({ bucket, ref });
  if (pdfByteCache.size >= MAX_CACHED_FILES) {
    const oldestKey = pdfByteCache.keys().next().value;
    pdfByteCache.delete(oldestKey);
  }
  pdfByteCache.set(key, { bytes, cachedAt: now });
  return bytes;
}

export function evictStoredPdfCache({ bucket, ref }) {
  if (!ref) return;
  pdfByteCache.delete(getCacheKeyForPdf({ bucket, ref }));
}

function stampForensicWatermark(ctx, width, height, watermarkLabel) {
  const safeLabel = String(watermarkLabel || 'THE CONCEPT • VIEW ONLY').slice(0, 72);
  const nowStamp = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate((-28 * Math.PI) / 180);

  const fontSize = Math.max(18, Math.round(width / 34));
  ctx.font = `600 ${fontSize}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const stepX = Math.max(320, Math.round(width * 0.62));
  const stepY = Math.max(190, Math.round(height * 0.22));
  const maxSpan = Math.max(width, height) * 1.4;

  let rowIdx = 0;
  for (let y = -maxSpan; y <= maxSpan; y += stepY) {
    const offsetX = rowIdx % 2 === 0 ? 0 : stepX / 2;
    for (let x = -maxSpan; x <= maxSpan; x += stepX) {
      ctx.fillStyle = 'rgba(22, 36, 62, 0.11)';
      ctx.fillText(safeLabel, x + offsetX, y);
      ctx.font = `500 ${Math.max(12, Math.round(fontSize * 0.68))}px sans-serif`;
      ctx.fillStyle = 'rgba(166, 124, 46, 0.14)';
      ctx.fillText(`DO NOT DOWNLOAD OR SHARE  •  ${nowStamp}`, x + offsetX, y + fontSize * 1.1);
      ctx.font = `600 ${fontSize}px sans-serif`;
    }
    rowIdx += 1;
  }
  ctx.restore();

  const stripH = 26;
  ctx.fillStyle = 'rgba(22, 36, 62, 0.9)';
  ctx.fillRect(0, height - stripH, width, stripH);
  ctx.fillStyle = '#E4C98A';
  ctx.font = '600 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `PROTECTED VIEW-ONLY EDITION  •  ${safeLabel}  •  ${nowStamp}`,
    width / 2,
    height - stripH / 2
  );
}

/**
 * Renders strictly one requested page from either Google Drive (`gdrive:<id>`)
 * or private local storage into a watermarked WebP image buffer.
 */
export async function renderProtectedPageWebp({
  bucket,
  ref,
  pageNumber,
  watermarkLabel,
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
    stampForensicWatermark(ctx, width, height, watermarkLabel);

    const webpBuffer = canvas.toBuffer('image/webp', 82);
    return { buffer: webpBuffer, width, height, totalPages, pageNumber: targetPage };
  } finally {
    await pdfDoc.destroy().catch(() => {});
  }
}

export async function getStoredPdfPageCount({ bucket, ref }) {
  const bytes = await getStoredPdfBytesCached({ bucket, ref });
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
    return Math.max(1, pdfDoc.numPages);
  } finally {
    await pdfDoc.destroy().catch(() => {});
  }
}
