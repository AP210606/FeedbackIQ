import { z } from 'zod';
import {
  CATEGORIES,
  FIELD_LIMITS,
  PRIORITIES,
  SENTIMENTS,
  SORTABLE_FIELDS,
  STATUSES,
} from '../config/constants.js';

export const aiClassificationSchema = z.object({
  category: z.enum(CATEGORIES),
  priority: z.enum(PRIORITIES),
  sentiment: z.enum(SENTIMENTS),
  summary: z.string().trim().min(5).max(600),
  suggested_action: z.string().trim().min(5).max(600),
  keywords: z.array(z.string().trim().min(1).max(60)).min(1).max(8),
  reason: z.string().trim().min(5).max(600),
});

export const submitFeedbackSchema = z.object({
  customer_name: z
    .string({ required_error: 'Customer name is required' })
    .trim()
    .min(FIELD_LIMITS.CUSTOMER_NAME_MIN, `Name must be at least ${FIELD_LIMITS.CUSTOMER_NAME_MIN} characters`)
    .max(FIELD_LIMITS.CUSTOMER_NAME_MAX, `Name cannot exceed ${FIELD_LIMITS.CUSTOMER_NAME_MAX} characters`),
  email: z
    .string({ required_error: 'Email address is required' })
    .trim()
    .toLowerCase()
    .max(FIELD_LIMITS.EMAIL_MAX, `Email cannot exceed ${FIELD_LIMITS.EMAIL_MAX} characters`)
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Please provide a valid email address'),
  title: z
    .string({ required_error: 'Feedback title is required' })
    .trim()
    .min(FIELD_LIMITS.TITLE_MIN, `Title must be at least ${FIELD_LIMITS.TITLE_MIN} characters`)
    .max(FIELD_LIMITS.TITLE_MAX, `Title cannot exceed ${FIELD_LIMITS.TITLE_MAX} characters`),
  description: z
    .string({ required_error: 'Feedback description is required' })
    .trim()
    .min(FIELD_LIMITS.DESCRIPTION_MIN, `Description must be at least ${FIELD_LIMITS.DESCRIPTION_MIN} characters`)
    .max(FIELD_LIMITS.DESCRIPTION_MAX, `Description cannot exceed ${FIELD_LIMITS.DESCRIPTION_MAX} characters`),
  rating: z
    .coerce.number({ required_error: 'Rating is required' })
    .int('Rating must be a whole number between 1 and 5')
    .min(1, 'Rating must be between 1 and 5')
    .max(5, 'Rating must be between 1 and 5'),
});

export const trackFeedbackSchema = z.object({
  reference_id: z
    .string({ required_error: 'Reference ID is required' })
    .trim()
    .toUpperCase()
    .min(6, 'Enter a valid feedback reference ID')
    .max(32, 'Reference ID is too long'),
  email: z
    .string({ required_error: 'Email address is required' })
    .trim()
    .toLowerCase()
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Please provide a valid email address'),
});

export const updateStatusSchema = z.object({
  status: z.enum(STATUSES, {
    error: `Status must be one of: ${STATUSES.join(', ')}`,
  }),
  note: z
    .string()
    .trim()
    .max(FIELD_LIMITS.NOTE_MAX, `Note cannot exceed ${FIELD_LIMITS.NOTE_MAX} characters`)
    .optional()
    .default(''),
});

export const addNoteSchema = z.object({
  content: z
    .string({ required_error: 'Note content is required' })
    .trim()
    .min(FIELD_LIMITS.NOTE_MIN, `Note must be at least ${FIELD_LIMITS.NOTE_MIN} characters`)
    .max(FIELD_LIMITS.NOTE_MAX, `Note cannot exceed ${FIELD_LIMITS.NOTE_MAX} characters`),
});

export const feedbackQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(FIELD_LIMITS.MAX_PAGE_SIZE).default(FIELD_LIMITS.DEFAULT_PAGE_SIZE),
  search: z.string().trim().max(120).optional(),
  category: z.enum(CATEGORIES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  sentiment: z.enum(SENTIMENTS).optional(),
  status: z.enum(STATUSES).optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  analysis_status: z.enum(['Pending', 'Processing', 'Completed', 'Failed']).optional(),
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
  sortBy: z.enum(SORTABLE_FIELDS).default('created_at'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const analyticsQuerySchema = z.object({
  range: z.enum(['today', '7d', '30d', '90d', 'all', 'custom']).default('30d'),
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
});

export const adminLoginSchema = z.object({
  email: z
    .string({ required_error: 'Email address is required' })
    .trim()
    .toLowerCase()
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Please enter a valid email address'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password is required')
    .max(FIELD_LIMITS.PASSWORD_MAX),
});

export const adminSetupSchema = z.object({
  name: z
    .string({ required_error: 'Name is required' })
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name is too long'),
  email: z
    .string({ required_error: 'Email address is required' })
    .trim()
    .toLowerCase()
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Please enter a valid email address'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(FIELD_LIMITS.PASSWORD_MIN, `Password must be at least ${FIELD_LIMITS.PASSWORD_MIN} characters`)
    .max(FIELD_LIMITS.PASSWORD_MAX),
  setup_token: z.string().trim().max(256).optional(),
});

export const changePasswordSchema = z.object({
  current_password: z.string().min(1, 'Current password is required'),
  new_password: z
    .string()
    .min(FIELD_LIMITS.PASSWORD_MIN, `New password must be at least ${FIELD_LIMITS.PASSWORD_MIN} characters`)
    .max(FIELD_LIMITS.PASSWORD_MAX),
});
