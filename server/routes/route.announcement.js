import { Router } from 'express';
import {
  createAnnouncement,
  deleteAnnouncement,
  listAnnouncements,
  updateAnnouncement,
} from '../controllers/controller.announcement.js';
import { requireAdmin, requireAuth } from '../middleware/middleware.auth.js';

const router = Router();

router.get('/', listAnnouncements);
router.post('/', requireAuth, requireAdmin, createAnnouncement);
router.put('/:id', requireAuth, requireAdmin, updateAnnouncement);
router.delete('/:id', requireAuth, requireAdmin, deleteAnnouncement);

export default router;
