import fs from 'fs';
import {
  COURSES_DIR,
  MATERIALS_DIR,
  TESTS_DIR,
  deleteFileQuietly,
  resolveSafeStoragePath,
} from './util.pdf.js';

const GDRIVE_PREFIX = 'gdrive:';

let cachedAccessToken = null;
let cachedTokenExpiryMs = 0;

export function isGDriveConfigured() {
  return Boolean(
    process.env.GDRIVE_CLIENT_ID &&
      process.env.GDRIVE_CLIENT_SECRET &&
      process.env.GDRIVE_REFRESH_TOKEN
  );
}

export function isGDriveRef(ref) {
  return typeof ref === 'string' && ref.startsWith(GDRIVE_PREFIX);
}

export function extractGDriveFileId(ref) {
  return isGDriveRef(ref) ? ref.slice(GDRIVE_PREFIX.length).trim() : null;
}

function getLocalDir(bucket) {
  if (bucket === 'tests') return TESTS_DIR;
  if (bucket === 'materials') return MATERIALS_DIR;
  return COURSES_DIR;
}

function getGDriveFolderId(bucket) {
  if (bucket === 'tests' && process.env.GDRIVE_TESTS_FOLDER_ID) {
    return process.env.GDRIVE_TESTS_FOLDER_ID.trim();
  }
  if (bucket === 'courses' && process.env.GDRIVE_COURSES_FOLDER_ID) {
    return process.env.GDRIVE_COURSES_FOLDER_ID.trim();
  }
  return (process.env.GDRIVE_FOLDER_ID || '').trim() || null;
}

async function getAccessToken() {
  if (cachedAccessToken && Date.now() < cachedTokenExpiryMs - 60_000) {
    return cachedAccessToken;
  }

  const body = new URLSearchParams({
    client_id: process.env.GDRIVE_CLIENT_ID.trim(),
    client_secret: process.env.GDRIVE_CLIENT_SECRET.trim(),
    refresh_token: process.env.GDRIVE_REFRESH_TOKEN.trim(),
    grant_type: 'refresh_token',
  });

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.access_token) {
    throw new Error(
      `Google Drive auth failed: ${data?.error_description || data?.error || res.status}`
    );
  }

  cachedAccessToken = data.access_token;
  cachedTokenExpiryMs = Date.now() + Number(data.expires_in || 3600) * 1000;
  return cachedAccessToken;
}

async function uploadBufferToGDrive({ buffer, displayName, folderId }) {
  const token = await getAccessToken();
  const boundary = `concept_pdf_${Date.now()}_${Math.random().toString(16).slice(2)}`;

  const metadata = {
    name: displayName,
    mimeType: 'application/pdf',
    ...(folderId ? { parents: [folderId] } : {}),
  };

  const preamble = Buffer.from(
    `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: application/pdf\r\n\r\n`,
    'utf8'
  );
  const epilogue = Buffer.from(`\r\n--${boundary}--`, 'utf8');
  const multipartBody = Buffer.concat([preamble, buffer, epilogue]);

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,size',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
        'Content-Length': String(multipartBody.length),
      },
      body: multipartBody,
    }
  );

  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.id) {
    throw new Error(
      `Google Drive upload failed: ${data?.error?.message || res.statusText || res.status}`
    );
  }
  return data.id;
}

async function downloadFromGDrive(fileId) {
  const token = await getAccessToken();
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    const err = new Error(`Google Drive fetch failed (${res.status}): ${errText.slice(0, 120)}`);
    err.status = res.status === 404 ? 404 : 502;
    throw err;
  }

  return new Uint8Array(await res.arrayBuffer());
}

async function deleteFromGDrive(fileId) {
  const token = await getAccessToken();
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  // 204 deleted, 404 already gone — both fine
  if (!res.ok && res.status !== 404) {
    console.warn(`[GDRIVE] Could not delete file ${fileId}: HTTP ${res.status}`);
  }
}

/**
 * Persists a freshly uploaded multer temp PDF file.
 * - If Google Drive env vars are configured: uploads privately to Drive, removes local temp file,
 *   and returns `gdrive:<fileId>`.
 * - Otherwise: leaves file in local private storage and returns `<filename>`.
 */
export async function persistUploadedPdf({ bucket, localFilename, originalName }) {
  const dir = getLocalDir(bucket);
  const localPath = resolveSafeStoragePath(dir, localFilename);

  if (!isGDriveConfigured()) {
    return localFilename;
  }

  const buffer = await fs.promises.readFile(localPath);
  const safeDisplayName = `${bucket}-${Date.now()}-${String(originalName || 'document.pdf').replace(
    /[^a-zA-Z0-9._ -]/g,
    '_'
  )}`;
  const folderId = getGDriveFolderId(bucket);
  const fileId = await uploadBufferToGDrive({
    buffer,
    displayName: safeDisplayName,
    folderId,
  });

  // Remove local temp copy once safely uploaded to Drive
  deleteFileQuietly(dir, localFilename);
  return `${GDRIVE_PREFIX}${fileId}`;
}

/**
 * Reads a stored PDF strictly on the server as a Uint8Array (for page rendering / counting).
 * Works seamlessly for both `gdrive:<fileId>` and legacy local filenames.
 */
export async function readStoredPdfBytes({ bucket, ref }) {
  if (!ref) {
    const err = new Error('Stored PDF reference is missing.');
    err.status = 404;
    throw err;
  }

  if (isGDriveRef(ref)) {
    if (!isGDriveConfigured()) {
      const err = new Error(
        'This PDF is stored on Google Drive, but GDRIVE_* credentials are not configured on the server.'
      );
      err.status = 500;
      throw err;
    }
    const fileId = extractGDriveFileId(ref);
    return downloadFromGDrive(fileId);
  }

  const dir = getLocalDir(bucket);
  const localPath = resolveSafeStoragePath(dir, ref);
  if (!localPath || !fs.existsSync(localPath)) {
    const err = new Error('Stored PDF file was not found on the server.');
    err.status = 404;
    throw err;
  }
  const buf = await fs.promises.readFile(localPath);
  return new Uint8Array(buf);
}

/**
 * Checks if a stored PDF reference exists without downloading the full binary for Drive files.
 */
export function storedPdfExistsLocallyOrOnDrive({ bucket, ref }) {
  if (!ref) return false;
  if (isGDriveRef(ref)) return isGDriveConfigured();
  const localPath = resolveSafeStoragePath(getLocalDir(bucket), ref);
  return Boolean(localPath && fs.existsSync(localPath));
}

export function getCacheKeyForPdf({ bucket, ref }) {
  return `${bucket}:${String(ref)}`;
}

export async function deleteStoredPdfQuietly({ bucket, ref }) {
  if (!ref) return;
  try {
    if (isGDriveRef(ref)) {
      if (isGDriveConfigured()) {
        await deleteFromGDrive(extractGDriveFileId(ref));
      }
      return;
    }
    deleteFileQuietly(getLocalDir(bucket), ref);
  } catch (err) {
    console.warn('[STORAGE delete]', err.message);
  }
}
