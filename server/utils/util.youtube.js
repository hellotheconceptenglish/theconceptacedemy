let cachedYtToken = null;
let cachedYtExpiryMs = 0;

function getYtClientId() {
  return (process.env.YOUTUBE_CLIENT_ID || process.env.GDRIVE_CLIENT_ID || '').trim();
}

function getYtClientSecret() {
  return (process.env.YOUTUBE_CLIENT_SECRET || process.env.GDRIVE_CLIENT_SECRET || '').trim();
}

function getYtRefreshToken() {
  return (process.env.YOUTUBE_REFRESH_TOKEN || '').trim();
}

export function isYouTubeConfigured() {
  return Boolean(getYtClientId() && getYtClientSecret() && getYtRefreshToken());
}

export function extractYouTubeVideoId(rawInput) {
  const s = String(rawInput || '').trim();
  if (!s) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;

  try {
    const url = new URL(s);
    const host = url.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = url.pathname.slice(1).split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = url.pathname.split('/').filter(Boolean);
      const markerIdx = parts.findIndex((p) => ['embed', 'shorts', 'live', 'v'].includes(p));
      if (markerIdx >= 0 && parts[markerIdx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[markerIdx + 1])) {
        return parts[markerIdx + 1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

async function getAccessToken() {
  if (cachedYtToken && Date.now() < cachedYtExpiryMs - 60_000) {
    return cachedYtToken;
  }

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: getYtClientId(),
      client_secret: getYtClientSecret(),
      refresh_token: getYtRefreshToken(),
      grant_type: 'refresh_token',
    }),
  });

  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.access_token) {
    throw new Error(
      `YouTube OAuth failed: ${data?.error_description || data?.error || res.status}`
    );
  }

  cachedYtToken = data.access_token;
  cachedYtExpiryMs = Date.now() + Number(data.expires_in || 3600) * 1000;
  return cachedYtToken;
}

/**
 * Initiates a direct Browser -> YouTube resumable upload session so huge videos (even 3+ hrs)
 * stream directly from the admin's browser to YouTube with ZERO load on Render.
 */
export async function createResumableUploadSession({
  title,
  description = '',
  fileSize,
  mimeType = 'video/mp4',
  origin = '',
}) {
  if (!isYouTubeConfigured()) {
    throw new Error(
      'YouTube upload API is not configured yet. Enable YouTube Data API v3 in Google Cloud Console, run `npm run youtube:auth`, and add YOUTUBE_REFRESH_TOKEN to server/.env and Render.'
    );
  }

  const token = await getAccessToken();
  const metadata = {
    snippet: {
      title: String(title || 'Untitled Lecture').slice(0, 100),
      description: String(description || '').slice(0, 4900),
      categoryId: '27', // Education
    },
    status: {
      privacyStatus: 'unlisted',
      selfDeclaredMadeForKids: false,
      embeddable: true,
    },
  };

  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json; charset=UTF-8',
    'X-Upload-Content-Type': mimeType || 'video/mp4',
  };
  if (fileSize && Number(fileSize) > 0) {
    headers['X-Upload-Content-Length'] = String(Math.floor(Number(fileSize)));
  }
  // Crucial for direct browser CORS uploads to YouTube resumable session URI
  if (origin) {
    headers.Origin = origin;
  }

  const res = await fetch(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    {
      method: 'POST',
      headers,
      body: JSON.stringify(metadata),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      `Could not start YouTube upload session (${res.status}): ${errText.slice(0, 220)}`
    );
  }

  const uploadUrl = res.headers.get('location');
  if (!uploadUrl) {
    throw new Error('YouTube did not return a resumable upload URL.');
  }
  return uploadUrl;
}

/**
 * Best-effort custom thumbnail upload to YouTube (requires phone-verified Intermediate features).
 */
export async function uploadYouTubeThumbnail({ videoId, buffer, mimeType = 'image/jpeg' }) {
  if (!isYouTubeConfigured() || !videoId || !buffer) return false;
  try {
    const token = await getAccessToken();
    const res = await fetch(
      `https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(videoId)}&uploadType=media`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': mimeType,
          'Content-Length': String(buffer.length),
        },
        body: buffer,
      }
    );
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      console.warn(`[YOUTUBE thumbnail] HTTP ${res.status}: ${text.slice(0, 140)}`);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('[YOUTUBE thumbnail]', err.message);
    return false;
  }
}

export async function deleteYouTubeVideoQuietly(videoId) {
  if (!isYouTubeConfigured() || !videoId) return;
  try {
    const token = await getAccessToken();
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?id=${encodeURIComponent(videoId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (!res.ok && res.status !== 404) {
      console.warn(`[YOUTUBE delete] HTTP ${res.status} for ${videoId}`);
    }
  } catch (err) {
    console.warn('[YOUTUBE delete]', err.message);
  }
}
