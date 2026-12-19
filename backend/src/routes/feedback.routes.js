import { Router } from 'express';
import {
  addAdminNote,
  deleteFeedback,
  exportFeedbackCsv,
  getFeedbackById,
  getHighPriorityFeedback,
  listFeedback,
  retryAiAnalysis,
  submitFeedback,
  trackFeedback,
  updateFeedbackStatus,
} from '../controllers/feedback.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { submitFeedbackLimiter, trackFeedbackLimiter } from '../middleware/rateLimit.js';
import { asyncHandler, validateBody, validateQuery } from '../middleware/security.js';
import {
  addNoteSchema,
  feedbackQuerySchema,
  submitFeedbackSchema,
  trackFeedbackSchema,
  updateStatusSchema,
} from '../validators/schemas.js';

const router = Router();

// Public routes
router.post(
  '/',
  submitFeedbackLimiter,
  validateBody(submitFeedbackSchema),
  asyncHandler(submitFeedback)
);
router.post(
  '/track',
  trackFeedbackLimiter,
  validateBody(trackFeedbackSchema),
  asyncHandler(trackFeedback)
);

// Protected admin static routes (MUST come before dynamic /:id routes)
router.get(
  '/high-priority',
  requireAuth,
  requireRole('admin'),
  asyncHandler(getHighPriorityFeedback)
);
router.get(
  '/export',
  requireAuth,
  requireRole('admin'),
  validateQuery(feedbackQuerySchema),
  asyncHandler(exportFeedbackCsv)
);

// Protected admin collection & item routes
router.get(
  '/',
  requireAuth,
  requireRole('admin'),
  validateQuery(feedbackQuerySchema),
  asyncHandler(listFeedback)
);
router.get(
  '/:id',
  requireAuth,
  requireRole('admin'),
  asyncHandler(getFeedbackById)
);
router.patch(
  '/:id/status',
  requireAuth,
  requireRole('admin'),
  validateBody(updateStatusSchema),
  asyncHandler(updateFeedbackStatus)
);
router.post(
  '/:id/notes',
  requireAuth,
  requireRole('admin'),
  validateBody(addNoteSchema),
  asyncHandler(addAdminNote)
);
router.post(
  '/:id/retry-analysis',
  requireAuth,
  requireRole('admin'),
  asyncHandler(retryAiAnalysis)
);
router.delete(
  '/:id',
  requireAuth,
  requireRole('admin'),
  asyncHandler(deleteFeedback)
);

export default router;
