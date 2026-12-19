import mongoose from 'mongoose';
import {
  ANALYSIS_STATUSES,
  CATEGORIES,
  FIELD_LIMITS,
  PRIORITIES,
  SENTIMENTS,
  STATUSES,
} from '../config/constants.js';

const statusHistorySchema = new mongoose.Schema(
  {
    previous_status: {
      type: String,
      enum: [...STATUSES, null],
      default: null,
    },
    new_status: {
      type: String,
      enum: STATUSES,
      required: true,
    },
    updated_by: {
      type: String,
      trim: true,
      maxlength: 160,
      required: true,
    },
    updated_at: {
      type: Date,
      default: Date.now,
    },
    note: {
      type: String,
      trim: true,
      maxlength: FIELD_LIMITS.NOTE_MAX,
      default: '',
    },
  },
  { _id: false }
);

const adminNoteSchema = new mongoose.Schema(
  {
    content: {
      type: String,
      trim: true,
      required: true,
      maxlength: FIELD_LIMITS.NOTE_MAX,
    },
    created_by: {
      type: String,
      trim: true,
      required: true,
      maxlength: 160,
    },
    created_at: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const feedbackSchema = new mongoose.Schema(
  {
    reference_id: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: 32,
    },
    customer_name: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
      minlength: [FIELD_LIMITS.CUSTOMER_NAME_MIN, 'Customer name must be at least 2 characters'],
      maxlength: [FIELD_LIMITS.CUSTOMER_NAME_MAX, 'Customer name is too long'],
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      trim: true,
      lowercase: true,
      maxlength: [FIELD_LIMITS.EMAIL_MAX, 'Email address is too long'],
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Please enter a valid email address'],
    },
    title: {
      type: String,
      required: [true, 'Feedback title is required'],
      trim: true,
      minlength: [FIELD_LIMITS.TITLE_MIN, 'Title must be at least 4 characters'],
      maxlength: [FIELD_LIMITS.TITLE_MAX, 'Title is too long'],
    },
    description: {
      type: String,
      required: [true, 'Feedback description is required'],
      trim: true,
      minlength: [FIELD_LIMITS.DESCRIPTION_MIN, 'Description must be at least 12 characters'],
      maxlength: [FIELD_LIMITS.DESCRIPTION_MAX, 'Description is too long'],
    },
    rating: {
      type: Number,
      required: [true, 'Rating is required'],
      min: [1, 'Rating must be between 1 and 5'],
      max: [5, 'Rating must be between 1 and 5'],
      validate: {
        validator: Number.isInteger,
        message: 'Rating must be a whole number between 1 and 5',
      },
    },
    category: {
      type: String,
      enum: {
        values: [...CATEGORIES, null],
        message: 'Invalid category value',
      },
      default: null,
    },
    priority: {
      type: String,
      enum: {
        values: [...PRIORITIES, null],
        message: 'Invalid priority value',
      },
      default: null,
    },
    sentiment: {
      type: String,
      enum: {
        values: [...SENTIMENTS, null],
        message: 'Invalid sentiment value',
      },
      default: null,
    },
    status: {
      type: String,
      enum: {
        values: STATUSES,
        message: 'Invalid status value',
      },
      default: 'Pending Analysis',
      required: true,
    },
    ai_summary: {
      type: String,
      trim: true,
      maxlength: 600,
      default: null,
    },
    ai_suggested_action: {
      type: String,
      trim: true,
      maxlength: 600,
      default: null,
    },
    ai_keywords: {
      type: [String],
      default: [],
    },
    ai_reason: {
      type: String,
      trim: true,
      maxlength: 600,
      default: null,
    },
    ai_provider: {
      type: String,
      trim: true,
      maxlength: 40,
      default: null,
    },
    analysis_status: {
      type: String,
      enum: ANALYSIS_STATUSES,
      default: 'Pending',
      required: true,
    },
    analysis_attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    analysis_error: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },
    analyzed_at: {
      type: Date,
      default: null,
    },
    idempotency_key: {
      type: String,
      trim: true,
      maxlength: 128,
      default: undefined,
    },
    request_hash: {
      type: String,
      trim: true,
      maxlength: 64,
      default: null,
    },
    status_history: {
      type: [statusHistorySchema],
      default: [],
    },
    admin_notes: {
      type: [adminNoteSchema],
      default: [],
    },
    resolved_at: {
      type: Date,
      default: null,
    },
    is_demo: {
      type: Boolean,
      default: false,
    },
  },
  {
    collection: 'feedback',
    timestamps: {
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    },
    versionKey: false,
  }
);

// Single-field indexes
feedbackSchema.index({ category: 1 });
feedbackSchema.index({ priority: 1 });
feedbackSchema.index({ status: 1 });
feedbackSchema.index({ sentiment: 1 });
feedbackSchema.index({ created_at: -1 });

// Unique partial index for idempotency keys when present as non-empty strings
feedbackSchema.index(
  { idempotency_key: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotency_key: { $type: 'string' } },
  }
);

// Compound indexes for common admin filters and sorting
feedbackSchema.index({ priority: 1, status: 1, created_at: 1 });
feedbackSchema.index({ category: 1, priority: 1, created_at: -1 });
feedbackSchema.index({ analysis_status: 1, status: 1, created_at: -1 });

export const Feedback = mongoose.models.Feedback || mongoose.model('Feedback', feedbackSchema);
