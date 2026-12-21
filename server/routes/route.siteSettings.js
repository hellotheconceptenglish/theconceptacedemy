import { Router } from 'express';
import {
  adminUpdateSiteSettings,
  getPublicSiteSettings,
} from '../controllers/controller.siteSettings.js';
import { requireAdmin, requireAuth } from '../middleware/middleware.auth.js';

const router = Router();

router.get('/', getPublicSiteSettings);
router.put('/', requireAuth, requireAdmin, adminUpdateSiteSettings);

export default router;
