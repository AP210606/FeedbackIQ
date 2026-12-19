import { getEnvConfig } from '../../config/env.js';
import { Feedback } from '../../models/Feedback.js';
import { logger } from '../../utils/logger.js';
import { sanitizeErrorMessage } from '../../utils/security.js';
import { AiServiceError, classifyWithGemini } from './gemini.service.js';
import { classifyWithMock } from './mock.service.js';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function runClassification(payload, options = {}) {
  const config = getEnvConfig();
  const provider = options.provider || config.aiProvider;
  const maxRetries = options.maxRetries ?? 2;
  const baseDelayMs = options.baseDelayMs ?? 300;
  const customClassifier = options.customClassifier || null;

  let attempts = 0;
  let lastError = null;

  while (attempts <= maxRetries) {
    attempts += 1;
    try {
      let result;
      if (customClassifier) {
        result = await customClassifier(payload);
      } else if (provider === 'gemini') {
        result = await classifyWithGemini({
          ...payload,
          apiKey: options.apiKey ?? config.geminiApiKey,
          model: options.model ?? config.geminiModel,
          timeoutMs: options.timeoutMs ?? config.aiTimeoutMs,
          clientOverride: options.clientOverride || null,
        });
      } else {
        result = await classifyWithMock(payload);
      }

      return {
        success: true,
        result: result.data,
        provider: result.provider || provider,
        attempts,
      };
    } catch (err) {
      lastError = err;
      const isRetryable = err instanceof AiServiceError ? err.retryable : false;

      if (!isRetryable || attempts > maxRetries) {
        break;
      }

      const backoff = baseDelayMs * Math.pow(2, attempts - 1);
      logger.warn(`AI classification transient failure (attempt ${attempts}), retrying in ${backoff}ms`);
      await sleep(backoff);
    }
  }

  return {
    success: false,
    provider,
    attempts,
    error: sanitizeErrorMessage(lastError),
    code: lastError?.code || 'AI_ERROR',
  };
}

/**
 * Atomically acquires an in-flight analysis lock on a Feedback document,
 * executes AI classification with bounded exponential backoff retries,
 * and applies results without overwriting unrelated administrative status changes.
 */
export async function analyzeFeedbackRecord(feedbackId, options = {}) {
  const actor = options.actor || 'AI Engine';
  const locked = await Feedback.findOneAndUpdate(
    {
      _id: feedbackId,
      analysis_status: { $ne: 'Processing' },
    },
    {
      $set: { analysis_status: 'Processing' },
    },
    { returnDocument: 'after' }
  );

  if (!locked) {
    return { skipped: true, reason: 'Analysis is already in progress or record does not exist.' };
  }

  const outcome = await runClassification(
    {
      title: locked.title,
      description: locked.description,
      rating: locked.rating,
    },
    options
  );

  if (outcome.success) {
    const updateOps = {
      $set: {
        category: outcome.result.category,
        priority: outcome.result.priority,
        sentiment: outcome.result.sentiment,
        ai_summary: outcome.result.summary,
        ai_suggested_action: outcome.result.suggested_action,
        ai_keywords: outcome.result.keywords,
        ai_reason: outcome.result.reason,
        ai_provider: outcome.provider,
        analysis_status: 'Completed',
        analysis_error: null,
        analyzed_at: new Date(),
      },
      $inc: {
        analysis_attempts: outcome.attempts,
      },
    };

    // Atomically move Pending Analysis -> Pending ONLY if status is still Pending Analysis
    let updated = await Feedback.findOneAndUpdate(
      { _id: feedbackId, status: 'Pending Analysis' },
      {
        ...updateOps,
        $set: { ...updateOps.$set, status: 'Pending' },
        $push: {
          status_history: {
            previous_status: 'Pending Analysis',
            new_status: 'Pending',
            updated_by: actor,
            updated_at: new Date(),
            note: 'AI classification completed successfully.',
          },
        },
      },
      { returnDocument: 'after' }
    );

    if (!updated) {
      // Admin already changed status while analysis ran — preserve it!
      updated = await Feedback.findByIdAndUpdate(feedbackId, updateOps, { returnDocument: 'after' });
    }

    return { skipped: false, success: true, feedback: updated };
  }

  // Analysis failed — preserve record, keep any non-Pending-Analysis admin status intact
  const failSet = {
    analysis_status: 'Failed',
    analysis_error: outcome.error,
    ai_provider: outcome.provider,
  };

  let failedDoc = await Feedback.findOneAndUpdate(
    { _id: feedbackId, status: 'Pending Analysis' },
    {
      $set: {
        ...failSet,
        category: null,
        priority: null,
        sentiment: null,
      },
      $inc: { analysis_attempts: outcome.attempts },
    },
    { returnDocument: 'after' }
  );

  if (!failedDoc) {
    failedDoc = await Feedback.findByIdAndUpdate(
      feedbackId,
      {
        $set: failSet,
        $inc: { analysis_attempts: outcome.attempts },
      },
      { returnDocument: 'after' }
    );
  }

  return { skipped: false, success: false, feedback: failedDoc, error: outcome.error };
}
