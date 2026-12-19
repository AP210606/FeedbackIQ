import { Router } from 'express';
import { getAnalytics } from '../controllers/analytics.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler, validateQuery } from '../middleware/security.js';
import { analyticsQuerySchema } from '../validators/schemas.js';

const router = Router();

router.get(
  '/',
  requireAuth,
  requireRole('admin'),
  validateQuery(analyticsQuerySchema),
  asyncHandler(getAnalytics)
);

export default router;
