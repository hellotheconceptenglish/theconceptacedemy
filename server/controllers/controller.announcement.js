import { Announcement } from '../models/model.announcement.js';
import { sanitizeString } from '../utils/util.validators.js';

const VALID_CATEGORIES = new Set([
  'Notice',
  'Exam Update',
  'Schedule',
  'Result',
  'Holiday',
  'Admission',
]);

export async function listAnnouncements(req, res) {
  try {
    const filter = {};
    const category = sanitizeString(req.query.category, 40);
    if (category && category !== 'All' && VALID_CATEGORIES.has(category)) {
      filter.category = category;
    }
    const limitRaw = Number(req.query.limit);
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 100) : 50;

    const items = await Announcement.find(filter)
      .sort({ pinned: -1, createdAt: -1 })
      .limit(limit)
      .lean();

    return res.status(200).json({ announcements: items });
  } catch (err) {
    console.error('[ANNOUNCEMENTS list]', err);
    return res.status(500).json({ error: 'Failed to load announcements.' });
  }
}

export async function createAnnouncement(req, res) {
  try {
    const title = sanitizeString(req.body?.title, 180);
    const content = sanitizeString(req.body?.content, 3000);
    const rawCat = sanitizeString(req.body?.category, 40);
    const category = VALID_CATEGORIES.has(rawCat) ? rawCat : 'Notice';
    const pinned = Boolean(req.body?.pinned);
    const dateLabel = sanitizeString(req.body?.dateLabel, 60);

    if (!title || !content) {
      return res.status(400).json({ error: 'Title and announcement content are required.' });
    }

    const announcement = await Announcement.create({
      title,
      category,
      content,
      pinned,
      dateLabel,
      createdBy: req.user._id,
    });

    return res.status(201).json({ announcement });
  } catch (err) {
    console.error('[ANNOUNCEMENTS create]', err);
    return res.status(500).json({ error: 'Failed to publish announcement.' });
  }
}

export async function updateAnnouncement(req, res) {
  try {
    const announcement = await Announcement.findById(req.params.id);
    if (!announcement) {
      return res.status(404).json({ error: 'Announcement not found.' });
    }

    if (req.body?.title !== undefined) {
      const title = sanitizeString(req.body.title, 180);
      if (!title) return res.status(400).json({ error: 'Title cannot be empty.' });
      announcement.title = title;
    }
    if (req.body?.content !== undefined) {
      const content = sanitizeString(req.body.content, 3000);
      if (!content) return res.status(400).json({ error: 'Content cannot be empty.' });
      announcement.content = content;
    }
    if (req.body?.category !== undefined) {
      const rawCat = sanitizeString(req.body.category, 40);
      announcement.category = VALID_CATEGORIES.has(rawCat) ? rawCat : 'Notice';
    }
    if (req.body?.pinned !== undefined) {
      announcement.pinned = Boolean(req.body.pinned);
    }
    if (req.body?.dateLabel !== undefined) {
      announcement.dateLabel = sanitizeString(req.body.dateLabel, 60);
    }

    await announcement.save();
    return res.status(200).json({ announcement });
  } catch (err) {
    console.error('[ANNOUNCEMENTS update]', err);
    return res.status(500).json({ error: 'Failed to update announcement.' });
  }
}

export async function deleteAnnouncement(req, res) {
  try {
    const deleted = await Announcement.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Announcement not found.' });
    }
    return res.status(200).json({ message: 'Announcement removed.' });
  } catch (err) {
    console.error('[ANNOUNCEMENTS delete]', err);
    return res.status(500).json({ error: 'Failed to delete announcement.' });
  }
}
