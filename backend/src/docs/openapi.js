import { CATEGORIES, PRIORITIES, SENTIMENTS, STATUSES } from '../config/constants.js';

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'FeedbackIQ API',
    version: '1.0.0',
    description:
      'REST API for FeedbackIQ — an AI-powered customer feedback management, triage, tracking, and analytics platform.',
  },
  servers: [{ url: '/api', description: 'FeedbackIQ API Server' }],
  tags: [
    { name: 'Health', description: 'Service and database health status' },
    { name: 'Authentication', description: 'Administrator login and session management' },
    { name: 'Feedback', description: 'Customer feedback submission, tracking, and triage' },
    { name: 'Analytics', description: 'MongoDB aggregation pipeline metrics and trends' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'feedbackiq_token',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Validation failed' },
          errors: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                field: { type: 'string' },
                message: { type: 'string' },
              },
            },
          },
        },
      },
      SubmitFeedbackRequest: {
        type: 'object',
        required: ['customer_name', 'email', 'title', 'description', 'rating'],
        properties: {
          customer_name: { type: 'string', example: 'Aarav Patel' },
          email: { type: 'string', format: 'email', example: 'aarav@example.com' },
          title: { type: 'string', example: 'Charged twice during checkout' },
          description: {
            type: 'string',
            example:
              'My card was charged twice when upgrading to the annual plan, and the second payment shows as pending without a receipt.',
          },
          rating: { type: 'integer', minimum: 1, maximum: 5, example: 1 },
        },
      },
      TrackFeedbackRequest: {
        type: 'object',
        required: ['reference_id', 'email'],
        properties: {
          reference_id: { type: 'string', example: 'FIQ-2612-A1B2C3' },
          email: { type: 'string', format: 'email', example: 'aarav@example.com' },
        },
      },
      UpdateStatusRequest: {
        type: 'object',
        required: ['status'],
        properties: {
          status: { type: 'string', enum: [...STATUSES], example: 'In Progress' },
          note: { type: 'string', example: 'Escalated to billing team for ledger review.' },
        },
      },
      FeedbackRecord: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          reference_id: { type: 'string' },
          customer_name: { type: 'string' },
          email: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          rating: { type: 'integer' },
          category: { type: 'string', nullable: true, enum: [...CATEGORIES, null] },
          priority: { type: 'string', nullable: true, enum: [...PRIORITIES, null] },
          sentiment: { type: 'string', nullable: true, enum: [...SENTIMENTS, null] },
          status: { type: 'string', enum: [...STATUSES] },
          ai_summary: { type: 'string', nullable: true },
          ai_suggested_action: { type: 'string', nullable: true },
          ai_keywords: { type: 'array', items: { type: 'string' } },
          ai_reason: { type: 'string', nullable: true },
          ai_provider: { type: 'string', nullable: true },
          analysis_status: { type: 'string', enum: ['Pending', 'Processing', 'Completed', 'Failed'] },
          analysis_attempts: { type: 'integer' },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Check API and MongoDB health status',
        responses: {
          200: { description: 'Service is healthy' },
        },
      },
    },
    '/auth/setup-status': {
      get: {
        tags: ['Authentication'],
        summary: 'Check if one-time initial administrator setup is required',
        responses: { 200: { description: 'Setup status returned' } },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Sign in as an administrator',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Signed in successfully (HTTP-only session cookie set)' },
          401: { description: 'Invalid credentials' },
          429: { description: 'Too many authentication attempts' },
        },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Authentication'],
        summary: 'Sign out and clear session cookie',
        responses: { 200: { description: 'Signed out' } },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Get authenticated administrator profile',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        responses: {
          200: { description: 'Administrator profile' },
          401: { description: 'Unauthorized' },
        },
      },
    },
    '/feedback': {
      post: {
        tags: ['Feedback'],
        summary: 'Submit new customer feedback (public)',
        parameters: [
          {
            name: 'Idempotency-Key',
            in: 'header',
            required: false,
            schema: { type: 'string' },
            description: 'Unique key to prevent duplicate feedback records on retries.',
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/SubmitFeedbackRequest' },
            },
          },
        },
        responses: {
          201: { description: 'Feedback created and classified (or queued as Pending Analysis)' },
          200: { description: 'Idempotent replay of an earlier submission' },
          400: { description: 'Validation failed', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          409: { description: 'Idempotency-Key reused with a different payload' },
        },
      },
      get: {
        tags: ['Feedback'],
        summary: 'List feedback with server-side search, filtering, sorting, and pagination (admin)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10, maximum: 100 } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string', enum: [...CATEGORIES] } },
          { name: 'priority', in: 'query', schema: { type: 'string', enum: [...PRIORITIES] } },
          { name: 'sentiment', in: 'query', schema: { type: 'string', enum: [...SENTIMENTS] } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: [...STATUSES] } },
          { name: 'rating', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 5 } },
          { name: 'startDate', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'endDate', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'sortBy', in: 'query', schema: { type: 'string', default: 'created_at' } },
          { name: 'sortOrder', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'], default: 'desc' } },
        ],
        responses: {
          200: { description: 'Paginated feedback list' },
          401: { description: 'Unauthorized' },
        },
      },
    },
    '/feedback/track': {
      post: {
        tags: ['Feedback'],
        summary: 'Track feedback status using reference ID and email (public, privacy-safe)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/TrackFeedbackRequest' },
            },
          },
        },
        responses: {
          200: { description: 'Public status details returned' },
          404: { description: 'No matching record found' },
        },
      },
    },
    '/feedback/high-priority': {
      get: {
        tags: ['Feedback'],
        summary: 'Fetch unresolved high-priority feedback ordered oldest first (admin)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        responses: { 200: { description: 'High-priority records returned' } },
      },
    },
    '/feedback/export': {
      get: {
        tags: ['Feedback'],
        summary: 'Export filtered feedback as formula-safe CSV (admin)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        responses: { 200: { description: 'CSV file download' } },
      },
    },
    '/feedback/{id}': {
      get: {
        tags: ['Feedback'],
        summary: 'Get individual feedback details (admin)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Feedback record' },
          400: { description: 'Invalid MongoDB ObjectId' },
          404: { description: 'Not found' },
        },
      },
      delete: {
        tags: ['Feedback'],
        summary: 'Delete a feedback record (admin)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Feedback deleted' },
          400: { description: 'Invalid ObjectId' },
          404: { description: 'Not found' },
        },
      },
    },
    '/feedback/{id}/status': {
      patch: {
        tags: ['Feedback'],
        summary: 'Update feedback status with controlled transition validation (admin)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/UpdateStatusRequest' },
            },
          },
        },
        responses: {
          200: { description: 'Status updated' },
          400: { description: 'Invalid status transition or ObjectId' },
        },
      },
    },
    '/feedback/{id}/notes': {
      post: {
        tags: ['Feedback'],
        summary: 'Add an internal administrator note (admin)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['content'],
                properties: { content: { type: 'string' } },
              },
            },
          },
        },
        responses: { 201: { description: 'Note added' } },
      },
    },
    '/feedback/{id}/retry-analysis': {
      post: {
        tags: ['Feedback'],
        summary: 'Retry AI classification for a feedback record (admin)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'AI analysis completed' },
          409: { description: 'Analysis already in progress' },
          502: { description: 'AI analysis retry failed' },
        },
      },
    },
    '/analytics': {
      get: {
        tags: ['Analytics'],
        summary: 'Get real-time MongoDB aggregation analytics (admin)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        parameters: [
          {
            name: 'range',
            in: 'query',
            schema: { type: 'string', enum: ['today', '7d', '30d', '90d', 'all', 'custom'], default: '30d' },
          },
          { name: 'startDate', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'endDate', in: 'query', schema: { type: 'string', format: 'date' } },
        ],
        responses: {
          200: { description: 'Aggregated analytics payload' },
          401: { description: 'Unauthorized' },
        },
      },
    },
  },
};
