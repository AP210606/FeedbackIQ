const isTest = process.env.NODE_ENV === 'test';

export const logger = {
  info(message, meta) {
    if (isTest) return;
    if (meta) {
      console.log(`[FeedbackIQ] ${message}`, meta);
    } else {
      console.log(`[FeedbackIQ] ${message}`);
    }
  },
  warn(message, meta) {
    if (isTest) return;
    if (meta) {
      console.warn(`[FeedbackIQ] WARN: ${message}`, meta);
    } else {
      console.warn(`[FeedbackIQ] WARN: ${message}`);
    }
  },
  error(message, meta) {
    if (isTest) return;
    if (meta) {
      console.error(`[FeedbackIQ] ERROR: ${message}`, meta);
    } else {
      console.error(`[FeedbackIQ] ERROR: ${message}`);
    }
  },
};
