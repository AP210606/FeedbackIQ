import { Router } from 'express';
import {
  changePassword,
  getSetupStatus,
  login,
  logout,
  me,
  setupFirstAdmin,
} from '../controllers/auth.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { asyncHandler, validateBody } from '../middleware/security.js';
import {
  adminLoginSchema,
  adminSetupSchema,
  changePasswordSchema,
} from '../validators/schemas.js';

const router = Router();

router.get('/setup-status', asyncHandler(getSetupStatus));
router.post('/setup', authLimiter, validateBody(adminSetupSchema), asyncHandler(setupFirstAdmin));
router.post('/login', authLimiter, validateBody(adminLoginSchema), asyncHandler(login));
router.post('/logout', asyncHandler(logout));
router.get('/me', requireAuth, requireRole('admin'), asyncHandler(me));
router.patch(
  '/password',
  requireAuth,
  requireRole('admin'),
  validateBody(changePasswordSchema),
  asyncHandler(changePassword)
);

export default router;
