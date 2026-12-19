export const CATEGORIES = Object.freeze([
  'Product Issue',
  'Service Issue',
  'Payment Issue',
  'General Feedback',
]);

export const PRIORITIES = Object.freeze(['Low', 'Medium', 'High']);

export const SENTIMENTS = Object.freeze(['Positive', 'Negative', 'Neutral']);

export const STATUSES = Object.freeze([
  'Pending Analysis',
  'Pending',
  'In Progress',
  'Resolved',
  'Rejected',
]);

export const ANALYSIS_STATUSES = Object.freeze([
  'Pending',
  'Processing',
  'Completed',
  'Failed',
]);

export const ALLOWED_STATUS_TRANSITIONS = Object.freeze({
  'Pending Analysis': ['Pending', 'In Progress', 'Resolved', 'Rejected'],
  Pending: ['In Progress', 'Resolved', 'Rejected'],
  'In Progress': ['Pending', 'Resolved', 'Rejected'],
  Resolved: ['In Progress', 'Pending'],
  Rejected: ['Pending', 'In Progress'],
});

export const SORTABLE_FIELDS = Object.freeze([
  'created_at',
  'updated_at',
  'rating',
  'priority',
  'status',
  'category',
  'sentiment',
  'customer_name',
  'title',
]);

export const FIELD_LIMITS = Object.freeze({
  CUSTOMER_NAME_MIN: 2,
  CUSTOMER_NAME_MAX: 100,
  EMAIL_MAX: 180,
  TITLE_MIN: 4,
  TITLE_MAX: 160,
  DESCRIPTION_MIN: 12,
  DESCRIPTION_MAX: 3000,
  NOTE_MIN: 2,
  NOTE_MAX: 1000,
  PASSWORD_MIN: 8,
  PASSWORD_MAX: 128,
  MAX_PAGE_SIZE: 100,
  DEFAULT_PAGE_SIZE: 10,
});

export const COOKIE_NAME = 'feedbackiq_token';
