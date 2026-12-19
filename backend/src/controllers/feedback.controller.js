import mongoose from 'mongoose';
import { Feedback } from '../models/Feedback.js';
import { analyzeFeedbackRecord } from '../services/ai/classification.service.js';
import { AppError } from '../utils/errors.js';
import {
  computeRequestHash,
  escapeRegex,
  generateReferenceId,
  sanitizeCsvCell,
  validateStatusTransition,
} from '../utils/security.js';

function toPublicConfirmation(doc) {
  return {
    id: doc._id.toString(),
    reference_id: doc.reference_id,
    status: doc.status,
    rating: doc.rating,
    category: doc.category,
    priority: doc.priority,
    sentiment: doc.sentiment,
    analysis_status: doc.analysis_status,
    created_at: doc.created_at,
  };
}

function toPublicTracking(doc) {
  return {
    reference_id: doc.reference_id,
    title: doc.title,
    rating: doc.rating,
    category: doc.category,
    priority: doc.priority,
    status: doc.status,
    created_at: doc.created_at,
    updated_at: doc.updated_at,
    resolved_at: doc.resolved_at,
    status_history: (doc.status_history || []).map((entry) => ({
      previous_status: entry.previous_status,
      new_status: entry.new_status,
      updated_at: entry.updated_at,
    })),
  };
}

function toAdminRecord(doc) {
  return {
    _id: doc._id.toString(),
    reference_id: doc.reference_id,
    customer_name: doc.customer_name,
    email: doc.email,
    title: doc.title,
    description: doc.description,
    rating: doc.rating,
    category: doc.category,
    priority: doc.priority,
    sentiment: doc.sentiment,
    status: doc.status,
    ai_summary: doc.ai_summary,
    ai_suggested_action: doc.ai_suggested_action,
    ai_keywords: doc.ai_keywords || [],
    ai_reason: doc.ai_reason,
    ai_provider: doc.ai_provider,
    analysis_status: doc.analysis_status,
    analysis_attempts: doc.analysis_attempts,
    analysis_error: doc.analysis_error,
    analyzed_at: doc.analyzed_at,
    status_history: doc.status_history || [],
    admin_notes: doc.admin_notes || [],
    resolved_at: doc.resolved_at,
    is_demo: Boolean(doc.is_demo),
    created_at: doc.created_at,
    updated_at: doc.updated_at,
  };
}

function buildFilterQuery(query) {
  const filter = {};

  if (query.search) {
    const safeRegex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { title: safeRegex },
      { customer_name: safeRegex },
      { reference_id: safeRegex },
    ];
  }
  if (query.category) filter.category = query.category;
  if (query.priority) filter.priority = query.priority;
  if (query.sentiment) filter.sentiment = query.sentiment;
  if (query.status) filter.status = query.status;
  if (query.rating) filter.rating = Number(query.rating);
  if (query.analysis_status) filter.analysis_status = query.analysis_status;

  if (query.startDate || query.endDate) {
    const dateFilter = {};
    if (query.startDate) {
      const start = new Date(query.startDate);
      if (!Number.isNaN(start.getTime())) {
        dateFilter.$gte = start;
      }
    }
    if (query.endDate) {
      const end = new Date(query.endDate);
      if (!Number.isNaN(end.getTime())) {
        // Include full end day if date-only string provided
        if (/^\d{4}-\d{2}-\d{2}$/.test(query.endDate)) {
          end.setUTCHours(23, 59, 59, 999);
        }
        dateFilter.$lte = end;
      }
    }
    if (Object.keys(dateFilter).length > 0) {
      filter.created_at = dateFilter;
    }
  }

  return filter;
}

export async function submitFeedback(req, res) {
  const payload = req.validatedBody;
  const rawKey = req.get('Idempotency-Key');
  const idempotencyKey = rawKey ? String(rawKey).trim().slice(0, 128) : undefined;
  const requestHash = computeRequestHash(payload);

  // Check existing idempotency key first
  if (idempotencyKey) {
    const existing = await Feedback.findOne({ idempotency_key: idempotencyKey });
    if (existing) {
      if (existing.request_hash !== requestHash) {
        throw new AppError(
          'This Idempotency-Key was already used with a different feedback payload.',
          409
        );
      }
      return res.status(200).json({
        success: true,
        message: 'Feedback submission already received.',
        data: toPublicConfirmation(existing),
        idempotentReplay: true,
      });
    }
  }

  // Create feedback record with unique reference_id and idempotency protection
  let created = null;
  let attempts = 0;
  while (!created && attempts < 3) {
    attempts += 1;
    try {
      const docData = {
        reference_id: generateReferenceId(),
        customer_name: payload.customer_name,
        email: payload.email,
        title: payload.title,
        description: payload.description,
        rating: payload.rating,
        category: null,
        priority: null,
        sentiment: null,
        status: 'Pending Analysis',
        analysis_status: 'Pending',
        analysis_attempts: 0,
        request_hash: requestHash,
        status_history: [
          {
            previous_status: null,
            new_status: 'Pending Analysis',
            updated_by: 'System',
            updated_at: new Date(),
            note: 'Feedback received and queued for AI classification.',
          },
        ],
      };

      if (idempotencyKey) {
        docData.idempotency_key = idempotencyKey;
      }

      created = await Feedback.create(docData);
    } catch (err) {
      if (err?.code === 11000 && err?.keyPattern?.idempotency_key && idempotencyKey) {
        const winner = await Feedback.findOne({ idempotency_key: idempotencyKey });
        if (winner) {
          if (winner.request_hash !== requestHash) {
            throw new AppError(
              'This Idempotency-Key was already used with a different feedback payload.',
              409
            );
          }
          return res.status(200).json({
            success: true,
            message: 'Feedback submission already received.',
            data: toPublicConfirmation(winner),
            idempotentReplay: true,
          });
        }
      }
      if (err?.code === 11000 && err?.keyPattern?.reference_id && attempts < 3) {
        continue;
      }
      throw err;
    }
  }

  // Run AI classification (never rejects valid customer feedback on failure)
  const classificationOutcome = await analyzeFeedbackRecord(created._id, {
    actor: 'AI Engine',
    ...(req.app.locals.aiOptions || {}),
  });

  const finalRecord = classificationOutcome.feedback || (await Feedback.findById(created._id));

  return res.status(201).json({
    success: true,
    message:
      finalRecord.analysis_status === 'Completed'
        ? 'Feedback submitted and analyzed successfully.'
        : 'Feedback submitted successfully. Automated analysis is pending review.',
    data: toPublicConfirmation(finalRecord),
  });
}

export async function trackFeedback(req, res) {
  const { reference_id, email } = req.validatedBody;
  const record = await Feedback.findOne({
    reference_id: reference_id.toUpperCase(),
    email: email.toLowerCase(),
  });

  if (!record) {
    throw new AppError(
      'No feedback record matches that reference ID and email address.',
      404
    );
  }

  return res.status(200).json({
    success: true,
    message: 'Feedback record located.',
    data: toPublicTracking(record),
  });
}

export async function listFeedback(req, res) {
  const query = req.validatedQuery;
  const filter = buildFilterQuery(query);
  const sortOrder = query.sortOrder === 'asc' ? 1 : -1;
  const sort = { [query.sortBy]: sortOrder, _id: -1 };
  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    Feedback.find(filter).sort(sort).skip(skip).limit(query.limit).lean(),
    Feedback.countDocuments(filter),
  ]);

  const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);

  return res.status(200).json({
    success: true,
    data: items.map(toAdminRecord),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
    },
  });
}

export async function getHighPriorityFeedback(req, res) {
  const statusFilter = req.query.status;
  const filter = { priority: 'High' };

  if (statusFilter && ['Pending Analysis', 'Pending', 'In Progress', 'Resolved', 'Rejected'].includes(statusFilter)) {
    filter.status = statusFilter;
  } else if (req.query.includeResolved !== 'true') {
    filter.status = { $in: ['Pending Analysis', 'Pending', 'In Progress'] };
  }

  const items = await Feedback.find(filter).sort({ created_at: 1 }).limit(100).lean();
  const [totalHigh, unresolvedHigh] = await Promise.all([
    Feedback.countDocuments({ priority: 'High' }),
    Feedback.countDocuments({
      priority: 'High',
      status: { $in: ['Pending Analysis', 'Pending', 'In Progress'] },
    }),
  ]);

  return res.status(200).json({
    success: true,
    data: items.map(toAdminRecord),
    meta: {
      totalHighPriority: totalHigh,
      unresolvedHighPriority: unresolvedHigh,
    },
  });
}

export async function exportFeedbackCsv(req, res) {
  const query = req.validatedQuery;
  const filter = buildFilterQuery(query);
  const sortOrder = query.sortOrder === 'asc' ? 1 : -1;
  const sort = { [query.sortBy]: sortOrder };

  const items = await Feedback.find(filter).sort(sort).limit(5000).lean();

  const headers = [
    'Reference ID',
    'Customer Name',
    'Email',
    'Title',
    'Description',
    'Rating',
    'Category',
    'Priority',
    'Sentiment',
    'Status',
    'Analysis Status',
    'AI Summary',
    'Suggested Action',
    'Keywords',
    'Submitted At (UTC)',
    'Updated At (UTC)',
  ];

  const rows = [headers.map(sanitizeCsvCell).join(',')];

  for (const item of items) {
    rows.push(
      [
        item.reference_id,
        item.customer_name,
        item.email,
        item.title,
        item.description,
        item.rating,
        item.category || 'Unclassified',
        item.priority || 'Unclassified',
        item.sentiment || 'Unclassified',
        item.status,
        item.analysis_status,
        item.ai_summary || '',
        item.ai_suggested_action || '',
        (item.ai_keywords || []).join('; '),
        item.created_at ? new Date(item.created_at).toISOString() : '',
        item.updated_at ? new Date(item.updated_at).toISOString() : '',
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
  }

  const csvContent = `\uFEFF${rows.join('\r\n')}`;
  const dateStamp = new Date().toISOString().slice(0, 10);

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="feedbackiq-export-${dateStamp}.csv"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.status(200).send(csvContent);
}

export async function getFeedbackById(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError('Invalid feedback identifier format.', 400);
  }

  const record = await Feedback.findById(id).lean();
  if (!record) {
    throw new AppError('Feedback record not found.', 404);
  }

  return res.status(200).json({
    success: true,
    data: toAdminRecord(record),
  });
}

export async function updateFeedbackStatus(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError('Invalid feedback identifier format.', 400);
  }

  const { status: nextStatus, note } = req.validatedBody;
  const record = await Feedback.findById(id);
  if (!record) {
    throw new AppError('Feedback record not found.', 404);
  }

  if (!validateStatusTransition(record.status, nextStatus)) {
    throw new AppError(
      `Cannot transition feedback status from "${record.status}" to "${nextStatus}".`,
      400
    );
  }

  if (record.status === nextStatus && !note) {
    return res.status(200).json({
      success: true,
      message: `Feedback is already marked as ${nextStatus}.`,
      data: toAdminRecord(record),
    });
  }

  const previousStatus = record.status;
  record.status = nextStatus;
  if (nextStatus === 'Resolved') {
    record.resolved_at = new Date();
  } else if (previousStatus === 'Resolved') {
    record.resolved_at = null;
  }

  record.status_history.push({
    previous_status: previousStatus,
    new_status: nextStatus,
    updated_by: req.user?.email || 'Admin',
    updated_at: new Date(),
    note: note || '',
  });

  await record.save();

  return res.status(200).json({
    success: true,
    message: `Status updated to ${nextStatus}.`,
    data: toAdminRecord(record),
  });
}

export async function addAdminNote(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError('Invalid feedback identifier format.', 400);
  }

  const { content } = req.validatedBody;
  const record = await Feedback.findByIdAndUpdate(
    id,
    {
      $push: {
        admin_notes: {
          content,
          created_by: req.user?.email || 'Admin',
          created_at: new Date(),
        },
      },
    },
    { returnDocument: 'after' }
  ).lean();

  if (!record) {
    throw new AppError('Feedback record not found.', 404);
  }

  return res.status(201).json({
    success: true,
    message: 'Internal note added.',
    data: toAdminRecord(record),
  });
}

export async function retryAiAnalysis(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError('Invalid feedback identifier format.', 400);
  }

  const exists = await Feedback.findById(id).select('_id analysis_status').lean();
  if (!exists) {
    throw new AppError('Feedback record not found.', 404);
  }
  if (exists.analysis_status === 'Processing') {
    throw new AppError('AI analysis is already running for this feedback record.', 409);
  }

  const outcome = await analyzeFeedbackRecord(id, {
    actor: req.user?.email || 'Admin Retry',
    ...(req.app.locals.aiOptions || {}),
  });

  if (outcome.skipped) {
    throw new AppError('AI analysis is already in progress for this feedback record.', 409);
  }

  if (!outcome.success) {
    return res.status(502).json({
      success: false,
      message: 'AI analysis retry failed. The feedback record remains safely stored.',
      error: outcome.error,
      data: toAdminRecord(outcome.feedback),
    });
  }

  return res.status(200).json({
    success: true,
    message: 'AI analysis completed successfully.',
    data: toAdminRecord(outcome.feedback),
  });
}

export async function deleteFeedback(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError('Invalid feedback identifier format.', 400);
  }

  const deleted = await Feedback.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new AppError('Feedback record not found.', 404);
  }

  return res.status(200).json({
    success: true,
    message: 'Feedback record deleted successfully.',
    data: { id: deleted._id.toString(), reference_id: deleted.reference_id },
  });
}
