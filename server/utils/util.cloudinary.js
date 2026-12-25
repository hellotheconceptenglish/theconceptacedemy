import crypto from 'crypto';
import fs from 'fs';

export function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

function signParams(params, apiSecret) {
  const sorted = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return crypto.createHash('sha1').update(`${sorted}${apiSecret}`).digest('hex');
}

/**
 * Uploads an image Buffer to Cloudinary using the signed REST API (no extra npm dependency).
 */
export async function uploadImageToCloudinary({ buffer, mimeType = 'image/jpeg', folder = 'the-concept/thumbnails' }) {
  if (!isCloudinaryConfigured()) {
    throw new Error(
      'Cloudinary is not configured yet. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to server/.env and Render.'
    );
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET.trim();
  const timestamp = Math.floor(Date.now() / 1000);

  const signature = signParams({ folder, timestamp }, apiSecret);
  const dataUri = `data:${mimeType};base64,${buffer.toString('base64')}`;

  const body = new URLSearchParams({
    file: dataUri,
    api_key: apiKey,
    timestamp: String(timestamp),
    folder,
    signature,
  });

  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.secure_url) {
    throw new Error(
      `Cloudinary upload failed: ${data?.error?.message || res.statusText || res.status}`
    );
  }

  return {
    url: data.secure_url,
    publicId: data.public_id || '',
  };
}

export async function deleteImageFromCloudinaryQuietly(publicId) {
  if (!publicId || !isCloudinaryConfigured()) return;
  try {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME.trim();
    const apiKey = process.env.CLOUDINARY_API_KEY.trim();
    const apiSecret = process.env.CLOUDINARY_API_SECRET.trim();
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = signParams({ public_id: publicId, timestamp }, apiSecret);

    const body = new URLSearchParams({
      public_id: publicId,
      api_key: apiKey,
      timestamp: String(timestamp),
      signature,
    });

    await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/destroy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
  } catch (err) {
    console.warn('[CLOUDINARY delete]', err.message);
  }
}

/**
 * Replaces or removes a document's Cloudinary cover thumbnail cleanly.
 */
export async function applyThumbnailUpdate({
  doc,
  filePath = '',
  buffer = null,
  mimeType = 'image/jpeg',
  folder = 'the-concept/thumbnails',
  remove = false,
}) {
  if (buffer || filePath) {
    if (!isCloudinaryConfigured()) {
      const err = new Error(
        'Cloudinary is not configured on the server. Cover image upload is unavailable.'
      );
      err.status = 400;
      throw err;
    }
    const imageBuffer = buffer || (await fs.promises.readFile(filePath));
    const prevPublicId = doc.thumbnailPublicId;
    const up = await uploadImageToCloudinary({
      buffer: imageBuffer,
      mimeType: mimeType || 'image/jpeg',
      folder,
    });
    doc.thumbnailUrl = up.url;
    doc.thumbnailPublicId = up.publicId;
    if (prevPublicId) deleteImageFromCloudinaryQuietly(prevPublicId);
    return { changed: true, action: 'replaced' };
  }

  if (remove) {
    if (doc.thumbnailPublicId) {
      deleteImageFromCloudinaryQuietly(doc.thumbnailPublicId);
    }
    doc.thumbnailUrl = '';
    doc.thumbnailPublicId = '';
    return { changed: true, action: 'removed' };
  }

  return { changed: false, action: null };
}
