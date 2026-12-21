import { DEFAULT_SITE_SETTINGS, SiteSettings } from '../models/model.siteSettings.js';
import { isValidEmail, sanitizeString } from '../utils/util.validators.js';

function cleanSocialUrl(raw, label) {
  const s = String(raw ?? '').trim().slice(0, 300);
  if (!s) return '';
  const withProto = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try {
    const parsed = new URL(withProto);
    if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname.includes('.')) {
      throw new Error('invalid');
    }
    return parsed.toString();
  } catch {
    throw new Error(`Please enter a valid ${label} URL (or leave it empty).`);
  }
}

function serialize(doc) {
  if (!doc) return { ...DEFAULT_SITE_SETTINGS };
  return {
    phoneDisplay: doc.phoneDisplay || DEFAULT_SITE_SETTINGS.phoneDisplay,
    whatsappNumber: doc.whatsappNumber || DEFAULT_SITE_SETTINGS.whatsappNumber,
    email: doc.email || DEFAULT_SITE_SETTINGS.email,
    location: doc.location || DEFAULT_SITE_SETTINGS.location,
    address: doc.address || DEFAULT_SITE_SETTINGS.address,
    hours: doc.hours || DEFAULT_SITE_SETTINGS.hours,
    facebookUrl: doc.facebookUrl || '',
    instagramUrl: doc.instagramUrl || '',
    updatedAt: doc.updatedAt || null,
  };
}

export async function getPublicSiteSettings(_req, res) {
  try {
    const doc = await SiteSettings.findOne({ key: 'default' }).lean();
    return res.status(200).json({ settings: serialize(doc) });
  } catch (err) {
    console.error('[SETTINGS get]', err);
    return res.status(500).json({ error: 'Failed to load site contact settings.' });
  }
}

export async function adminUpdateSiteSettings(req, res) {
  try {
    const phoneDisplay = sanitizeString(req.body?.phoneDisplay, 40);
    if (!phoneDisplay) {
      return res.status(400).json({ error: 'Display phone number is required.' });
    }

    const rawWa = String(req.body?.whatsappNumber ?? '').replace(/\D/g, '');
    const derivedWa = phoneDisplay.replace(/\D/g, '');
    const whatsappNumber = (rawWa || derivedWa).slice(0, 20);
    if (whatsappNumber.length < 10) {
      return res.status(400).json({
        error: 'Please enter a valid WhatsApp number with country code (e.g., 919733951297).',
      });
    }

    const email = sanitizeString(req.body?.email, 120);
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid public contact email address.' });
    }

    const location = sanitizeString(req.body?.location, 120);
    const address = sanitizeString(req.body?.address, 300);
    const hours = sanitizeString(req.body?.hours, 200);
    if (!location || !address || !hours) {
      return res.status(400).json({
        error: 'Short location, full address, and timings are all required.',
      });
    }

    let facebookUrl = '';
    let instagramUrl = '';
    try {
      facebookUrl = cleanSocialUrl(req.body?.facebookUrl, 'Facebook');
      instagramUrl = cleanSocialUrl(req.body?.instagramUrl, 'Instagram');
    } catch (uErr) {
      return res.status(400).json({ error: uErr.message });
    }

    const updated = await SiteSettings.findOneAndUpdate(
      { key: 'default' },
      {
        key: 'default',
        phoneDisplay,
        whatsappNumber,
        email,
        location,
        address,
        hours,
        facebookUrl,
        instagramUrl,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();

    return res.status(200).json({
      settings: serialize(updated),
      message: 'Contact & social settings updated across the website!',
    });
  } catch (err) {
    console.error('[SETTINGS update]', err);
    return res.status(500).json({ error: 'Failed to save contact settings.' });
  }
}
