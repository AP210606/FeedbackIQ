import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApiApp } from '../src/app.js';
import { Administrator } from '../src/models/Administrator.js';
import { Feedback } from '../src/models/Feedback.js';
import { AiServiceError, classifyWithGemini } from '../src/services/ai/gemini.service.js';
import { sanitizeCsvCell } from '../src/utils/security.js';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vitest-isolated-signing-secret-key-min-32-chars';
process.env.AI_PROVIDER = 'mock';
process.env.ADMIN_EMAIL = '';
process.env.ADMIN_PASSWORD = '';

const TEST_ADMIN_EMAIL = 'qa-admin@feedbackiq.test';
const TEST_ADMIN_PASS = 'StrongTestPass!2026';

let mongod;
let app;
let adminToken;
let adminCookie;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create({ instance: { dbName: 'feedbackiq_test' } });
  await mongoose.connect(mongod.getUri());
  await Feedback.init();
  await Administrator.init();

  app = createApiApp();

  const password_hash = await bcrypt.hash(TEST_ADMIN_PASS, 10);
  await Administrator.create({
    name: 'QA Admin',
    email: TEST_ADMIN_EMAIL,
    password_hash,
    role: 'admin',
  });

  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: TEST_ADMIN_EMAIL, password: TEST_ADMIN_PASS });

  expect(loginRes.status).toBe(200);
  adminCookie = loginRes.headers['set-cookie']?.[0];
  adminToken = adminCookie;
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  await Feedback.deleteMany({});
  app.locals.aiOptions = null;
});

describe('FeedbackIQ API — Complete Verification Suite', () => {
  // 1. Successful feedback submission
  it('1. submits valid customer feedback and stores it in MongoDB', async () => {
    const res = await request(app).post('/api/feedback').send({
      customer_name: 'Aarav Patel',
      email: 'aarav@example.com',
      title: 'Charged twice during annual checkout',
      description:
        'My credit card was charged twice and money deducted from my bank account without a confirmation invoice.',
      rating: 1,
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.reference_id).toMatch(/^FIQ-/);
    expect(res.body.data.category).toBe('Payment Issue');
    expect(res.body.data.priority).toBe('High');
    expect(res.body.data.sentiment).toBe('Negative');
    expect(res.body.data.status).toBe('Pending');
    // Privacy check: public confirmation must not echo customer email
    expect(res.body.data.email).toBeUndefined();

    const stored = await Feedback.findById(res.body.data.id);
    expect(stored).not.toBeNull();
    expect(stored.email).toBe('aarav@example.com');
  });

  // 2. Missing required fields
  it('2. rejects submissions with missing required fields', async () => {
    const res = await request(app).post('/api/feedback').send({
      customer_name: 'Only Name',
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.errors.length).toBeGreaterThan(0);
  });

  // 3. Invalid email address
  it('3. rejects invalid email addresses', async () => {
    const res = await request(app).post('/api/feedback').send({
      customer_name: 'Maya',
      email: 'not-an-email',
      title: 'Need billing help',
      description: 'My invoice PDF is missing tax identification details.',
      rating: 3,
    });
    expect(res.status).toBe(400);
    expect(res.body.errors.some((e) => e.field === 'email')).toBe(true);
  });

  // 4. Invalid rating
  it('4. rejects ratings outside integer 1-5 bounds', async () => {
    const res = await request(app).post('/api/feedback').send({
      customer_name: 'Maya',
      email: 'maya@example.com',
      title: 'Rating boundary test',
      description: 'Testing whether out-of-range ratings are rejected properly.',
      rating: 6,
    });
    expect(res.status).toBe(400);
    expect(res.body.errors.some((e) => e.field === 'rating')).toBe(true);
  });

  // 5. Dynamic mock classification
  it('5. classifies different feedback descriptions dynamically in mock mode', async () => {
    const positiveRes = await request(app).post('/api/feedback').send({
      customer_name: 'Riya',
      email: 'riya@example.com',
      title: 'Clean interface and great experience',
      description: 'Thank you for building such an intuitive and smooth product. I recommend it to everyone.',
      rating: 5,
    });
    expect(positiveRes.body.data.category).toBe('General Feedback');
    expect(positiveRes.body.data.priority).toBe('Low');
    expect(positiveRes.body.data.sentiment).toBe('Positive');

    const serviceRes = await request(app).post('/api/feedback').send({
      customer_name: 'Ethan',
      email: 'ethan@example.com',
      title: 'Delayed delivery on my order',
      description: 'Shipping has been delayed for days and customer support has been slow to reply.',
      rating: 3,
    });
    expect(serviceRes.body.data.category).toBe('Service Issue');
    expect(serviceRes.body.data.priority).toBe('Medium');
    expect(serviceRes.body.data.sentiment).toBe('Negative');
  });

  // 6. Valid Gemini AI response processing (mocked client)
  it('6. parses and validates structured JSON from Gemini SDK response', async () => {
    const mockClient = {
      interactions: {
        async create() {
          return {
            output_text: JSON.stringify({
              category: 'Product Issue',
              priority: 'High',
              sentiment: 'Negative',
              summary: 'Desktop app crashes immediately on startup after updating.',
              suggested_action: 'Escalate to engineering and provide a rollback build.',
              keywords: ['crash', 'startup', 'update'],
              reason: 'Application crash completely blocks user workflow.',
            }),
          };
        },
      },
    };

    const result = await classifyWithGemini({
      title: 'Crash on launch',
      description: 'App crashes right away after updating.',
      rating: 1,
      apiKey: 'test-key-placeholder',
      model: 'gemini-helium',
      clientOverride: mockClient,
    });

    expect(result.provider).toBe('gemini');
    expect(result.data.category).toBe('Product Issue');
    expect(result.data.priority).toBe('High');
  });

  // 7. Invalid AI response handling
  it('7. rejects invalid enum values returned by the AI provider', async () => {
    const badClient = {
      interactions: {
        async create() {
          return {
            output_text: JSON.stringify({
              category: 'Unsupported Category',
              priority: 'Critical',
              sentiment: 'Angry',
              summary: 'Bad output test',
              suggested_action: 'None',
              keywords: ['bad'],
              reason: 'Invalid enums',
            }),
          };
        },
      },
    };

    await expect(
      classifyWithGemini({
        title: 'Test',
        description: 'Testing strict enum validation for AI output.',
        rating: 1,
        apiKey: 'test-key-placeholder',
        model: 'gemini-helium',
        clientOverride: badClient,
      })
    ).rejects.toThrow(/invalid classification schema/i);
  });

  // 8 & 9. AI failure saves as Pending Analysis and retry recovers cleanly
  it('8 & 9. saves feedback as Pending Analysis on AI failure and retries cleanly', async () => {
    app.locals.aiOptions = {
      maxRetries: 0,
      customClassifier: async () => {
        throw new AiServiceError('Simulated AI outage', { code: 'AI_DOWN', retryable: false });
      },
    };

    const failRes = await request(app).post('/api/feedback').send({
      customer_name: 'Owen',
      email: 'owen@example.com',
      title: 'Device overheating issue',
      description: 'My hardware unit is overheating badly after charging for ten minutes.',
      rating: 1,
    });

    expect(failRes.status).toBe(201);
    expect(failRes.body.data.status).toBe('Pending Analysis');
    expect(failRes.body.data.analysis_status).toBe('Failed');
    expect(failRes.body.data.category).toBeNull();
    expect(failRes.body.data.priority).toBeNull();
    expect(failRes.body.data.sentiment).toBeNull();

    // Switch back to working mock AI and retry
    app.locals.aiOptions = null;
    const retryRes = await request(app)
      .post(`/api/feedback/${failRes.body.data.id}/retry-analysis`)
      .set('Cookie', adminCookie)
      .set('X-Requested-With', 'FeedbackIQ');

    expect(retryRes.status).toBe(200);
    expect(retryRes.body.data.analysis_status).toBe('Completed');
    expect(retryRes.body.data.status).toBe('Pending');
    expect(retryRes.body.data.category).toBe('Product Issue');
    expect(retryRes.body.data.priority).toBe('High');
    expect(retryRes.body.data.analysis_attempts).toBeGreaterThanOrEqual(2);
  });

  // 10. Fetch all feedback
  it('10. lists all feedback for authenticated admin', async () => {
    await request(app).post('/api/feedback').send({
      customer_name: 'Alice',
      email: 'alice@example.com',
      title: 'Great onboarding flow',
      description: 'Loved how simple the initial setup was for our whole team.',
      rating: 5,
    });

    const res = await request(app).get('/api/feedback').set('Cookie', adminToken);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.pagination.total).toBe(1);
  });

  // 11, 12, 13. Fetch individual feedback, invalid ObjectId, missing ID
  it('11-13. fetches by ID and handles invalid ObjectId vs missing record separately', async () => {
    const created = await request(app).post('/api/feedback').send({
      customer_name: 'Bob',
      email: 'bob@example.com',
      title: 'Invoice formatting feedback',
      description: 'Please display our company tax number on monthly PDF receipts.',
      rating: 3,
    });

    const okRes = await request(app)
      .get(`/api/feedback/${created.body.data.id}`)
      .set('Cookie', adminToken);
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.customer_name).toBe('Bob');

    const badIdRes = await request(app).get('/api/feedback/not-a-valid-id').set('Cookie', adminToken);
    expect(badIdRes.status).toBe(400);

    const missingId = new mongoose.Types.ObjectId().toString();
    const notFoundRes = await request(app).get(`/api/feedback/${missingId}`).set('Cookie', adminToken);
    expect(notFoundRes.status).toBe(404);
  });

  // 14, 15, 16. Search, filtering, and pagination
  it('14-16. supports case-insensitive search, category/priority filters, and pagination', async () => {
    await request(app).post('/api/feedback').send({
      customer_name: 'Priya',
      email: 'priya@example.com',
      title: 'Duplicate payment charge',
      description: 'My card was charged twice and money deducted from savings.',
      rating: 1,
    });
    await request(app).post('/api/feedback').send({
      customer_name: 'Lucas',
      email: 'lucas@example.com',
      title: 'Dark mode request',
      description: 'Feature request: please add a clean suggestion option for themes.',
      rating: 4,
    });
    await request(app).post('/api/feedback').send({
      customer_name: 'Neha',
      email: 'neha@example.com',
      title: 'Slow delivery update',
      description: 'My shipment delivery has been delayed by two days.',
      rating: 3,
    });

    const searchRes = await request(app)
      .get('/api/feedback?search=DUPLICATE')
      .set('Cookie', adminToken);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);

    const filterRes = await request(app)
      .get('/api/feedback?category=Payment%20Issue&priority=High')
      .set('Cookie', adminToken);
    expect(filterRes.status).toBe(200);
    expect(filterRes.body.data).toHaveLength(1);

    const pageRes = await request(app)
      .get('/api/feedback?page=1&limit=2')
      .set('Cookie', adminToken);
    expect(pageRes.status).toBe(200);
    expect(pageRes.body.data).toHaveLength(2);
    expect(pageRes.body.pagination.total).toBe(3);
    expect(pageRes.body.pagination.totalPages).toBe(2);
  });

  // 17 & 18. Status update & invalid status update
  it('17 & 18. updates status with history and rejects invalid status values', async () => {
    const created = await request(app).post('/api/feedback').send({
      customer_name: 'Sam',
      email: 'sam@example.com',
      title: 'Mobile login glitch',
      description: 'App freezes intermittently when resetting password on mobile.',
      rating: 2,
    });

    const inProg = await request(app)
      .patch(`/api/feedback/${created.body.data.id}/status`)
      .set('Cookie', adminToken)
      .set('X-Requested-With', 'FeedbackIQ')
      .send({ status: 'In Progress', note: 'Investigating mobile build.' });
    expect(inProg.status).toBe(200);
    expect(inProg.body.data.status).toBe('In Progress');

    const resolved = await request(app)
      .patch(`/api/feedback/${created.body.data.id}/status`)
      .set('Cookie', adminToken)
      .set('X-Requested-With', 'FeedbackIQ')
      .send({ status: 'Resolved', note: 'Fix deployed.' });
    expect(resolved.status).toBe(200);
    expect(resolved.body.data.status).toBe('Resolved');
    expect(resolved.body.data.status_history.length).toBeGreaterThanOrEqual(4);

    const invalid = await request(app)
      .patch(`/api/feedback/${created.body.data.id}/status`)
      .set('Cookie', adminToken)
      .set('X-Requested-With', 'FeedbackIQ')
      .send({ status: 'InvalidStatusValue' });
    expect(invalid.status).toBe(400);
  });

  // 19. Feedback deletion
  it('19. deletes a feedback record cleanly', async () => {
    const created = await request(app).post('/api/feedback').send({
      customer_name: 'Del User',
      email: 'del@example.com',
      title: 'Temporary test record',
      description: 'This feedback record will be deleted during automated testing.',
      rating: 3,
    });

    const csrfBlocked = await request(app)
      .delete(`/api/feedback/${created.body.data.id}`)
      .set('Cookie', adminToken);
    expect(csrfBlocked.status).toBe(403);

    const delRes = await request(app)
      .delete(`/api/feedback/${created.body.data.id}`)
      .set('Cookie', adminToken)
      .set('X-Requested-With', 'FeedbackIQ');
    expect(delRes.status).toBe(200);

    const after = await Feedback.findById(created.body.data.id);
    expect(after).toBeNull();
  });

  // 20. Analytics accuracy
  it('20. returns accurate MongoDB aggregation analytics', async () => {
    await request(app).post('/api/feedback').send({
      customer_name: 'U1',
      email: 'u1@example.com',
      title: 'Payment failed deduction',
      description: 'Payment failed during checkout yet money deducted immediately.',
      rating: 1,
    });
    await request(app).post('/api/feedback').send({
      customer_name: 'U2',
      email: 'u2@example.com',
      title: 'Great product experience',
      description: 'Everything works smoothly and I love the clean layout.',
      rating: 5,
    });

    const analyticsRes = await request(app)
      .get('/api/analytics?range=all')
      .set('Cookie', adminToken);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.data.totalFeedback).toBe(2);
    expect(analyticsRes.body.data.averageRating).toBe(3);
    expect(analyticsRes.body.data.categoryCounts['Payment Issue']).toBe(1);
    expect(analyticsRes.body.data.categoryCounts['General Feedback']).toBe(1);
    expect(analyticsRes.body.data.priorityCounts.High).toBe(1);
    expect(analyticsRes.body.data.priorityCounts.Low).toBe(1);
  });

  // 21, 22, 23. Admin auth checks
  it('21-23. enforces admin authentication and rejects invalid credentials', async () => {
    const unauth = await request(app).get('/api/feedback');
    expect(unauth.status).toBe(401);

    const unauthAnalytics = await request(app).get('/api/analytics');
    expect(unauthAnalytics.status).toBe(401);

    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: TEST_ADMIN_EMAIL, password: 'WrongPassword123' });
    expect(badLogin.status).toBe(401);

    const meRes = await request(app).get('/api/auth/me').set('Cookie', adminToken);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe(TEST_ADMIN_EMAIL);
    expect(meRes.body.data.user.password_hash).toBeUndefined();
  });

  // 24 & 25. Idempotency duplicate prevention & concurrent race safety
  it('24 & 25. prevents duplicate and concurrent submissions via Idempotency-Key and rejects mismatched reuse', async () => {
    const payload = {
      customer_name: 'Idempotent User',
      email: 'idem@example.com',
      title: 'Delayed shipping order',
      description: 'My order shipping has been delayed beyond the promised arrival window.',
      rating: 2,
    };

    const [r1, r2] = await Promise.all([
      request(app).post('/api/feedback').set('Idempotency-Key', 'key-race-001').send(payload),
      request(app).post('/api/feedback').set('Idempotency-Key', 'key-race-001').send(payload),
    ]);

    expect([200, 201]).toContain(r1.status);
    expect([200, 201]).toContain(r2.status);
    expect(r1.body.data.reference_id).toBe(r2.body.data.reference_id);
    expect(await Feedback.countDocuments()).toBe(1);

    const conflict = await request(app)
      .post('/api/feedback')
      .set('Idempotency-Key', 'key-race-001')
      .send({ ...payload, title: 'Completely different title payload' });
    expect(conflict.status).toBe(409);
  });

  // 26. Public tracking privacy + CSV formula injection defense
  it('26. protects privacy on public tracking and neutralizes CSV formula injection', async () => {
    const created = await request(app).post('/api/feedback').send({
      customer_name: 'Private User',
      email: 'private@example.com',
      title: 'Billing receipt question',
      description: 'Please clarify the fee breakdown on my last billing transaction.',
      rating: 3,
    });

    await request(app)
      .post(`/api/feedback/${created.body.data.id}/notes`)
      .set('Cookie', adminToken)
      .set('X-Requested-With', 'FeedbackIQ')
      .send({ content: 'SECRET_INTERNAL_NOTE_MUST_NOT_LEAK' });

    const wrongEmail = await request(app).post('/api/feedback/track').send({
      reference_id: created.body.data.reference_id,
      email: 'attacker@example.com',
    });
    expect(wrongEmail.status).toBe(404);

    const okTrack = await request(app).post('/api/feedback/track').send({
      reference_id: created.body.data.reference_id,
      email: 'private@example.com',
    });
    expect(okTrack.status).toBe(200);
    expect(okTrack.body.data.admin_notes).toBeUndefined();
    expect(okTrack.body.data.analysis_error).toBeUndefined();
    expect(okTrack.body.data.email).toBeUndefined();
    expect(JSON.stringify(okTrack.body)).not.toContain('SECRET_INTERNAL_NOTE_MUST_NOT_LEAK');

    expect(sanitizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(sanitizeCsvCell('+1234')).toBe('"\'+1234"');
  });
});
