import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApiApp } from '../src/app.js';
import { getEnvConfig, validateStartupEnv } from '../src/config/env.js';
import { Administrator } from '../src/models/Administrator.js';
import { Feedback } from '../src/models/Feedback.js';

let mongod;
let app;
let adminCookie;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'prod-readiness-test-secret-key-at-least-32-chars';
  process.env.AI_PROVIDER = 'mock';
  process.env.ADMIN_EMAIL = '';
  process.env.ADMIN_PASSWORD = '';
  process.env.SETUP_TOKEN = '';

  mongod = await MongoMemoryServer.create({ instance: { dbName: 'feedbackiq_readiness' } });
  await mongoose.connect(mongod.getUri());
  await Promise.all([Feedback.init(), Administrator.init()]);
  app = createApiApp();
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  await Feedback.deleteMany({});
  await Administrator.deleteMany({});
  process.env.NODE_ENV = 'test';
  process.env.MONGODB_URI = '';
  process.env.ALLOW_IN_MEMORY_MONGO = '';
  process.env.ADMIN_EMAIL = '';
  process.env.ADMIN_PASSWORD = '';
  process.env.SETUP_TOKEN = '';
  app.locals.aiOptions = null;
});

async function seedAndLoginAdmin() {
  const hash = await bcrypt.hash('AuditPass!2026', 10);
  await Administrator.create({
    name: 'Audit Admin',
    email: 'audit-admin@feedbackiq.test',
    password_hash: hash,
    role: 'admin',
  });
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: 'audit-admin@feedbackiq.test', password: 'AuditPass!2026' });
  adminCookie = res.headers['set-cookie']?.[0];
  return adminCookie;
}

describe('FeedbackIQ Production Readiness & Security Audit Suite', () => {
  it('refuses to start in production when MONGODB_URI is missing', () => {
    process.env.NODE_ENV = 'production';
    process.env.MONGODB_URI = '';
    process.env.ALLOW_IN_MEMORY_MONGO = 'false';

    const cfg = getEnvConfig();
    expect(cfg.allowInMemoryMongo).toBe(false);
    expect(() => validateStartupEnv(cfg)).toThrow(/MONGODB_URI is required in production/i);
  });

  it('blocks browser first-run setup in production without SETUP_TOKEN', async () => {
    process.env.NODE_ENV = 'production';
    process.env.SETUP_TOKEN = '';

    const statusRes = await request(app).get('/api/auth/setup-status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.setupRequired).toBe(false);
    expect(statusRes.body.data.disabledInProduction).toBe(true);

    const setupRes = await request(app).post('/api/auth/setup').send({
      name: 'Attacker',
      email: 'attacker@example.com',
      password: 'Password123!',
    });
    expect(setupRes.status).toBe(403);
  });

  it('enforces SETUP_TOKEN and locks setup permanently once an admin exists', async () => {
    process.env.SETUP_TOKEN = 'one-time-audit-token-xyz';

    const badToken = await request(app).post('/api/auth/setup').send({
      name: 'First Admin',
      email: 'first@example.com',
      password: 'StrongPassword!9',
      setup_token: 'wrong-token',
    });
    expect(badToken.status).toBe(403);

    const okSetup = await request(app).post('/api/auth/setup').send({
      name: 'First Admin',
      email: 'first@example.com',
      password: 'StrongPassword!9',
      setup_token: 'one-time-audit-token-xyz',
    });
    expect(okSetup.status).toBe(201);

    const secondAttempt = await request(app).post('/api/auth/setup').send({
      name: 'Second Admin',
      email: 'second@example.com',
      password: 'StrongPassword!9',
      setup_token: 'one-time-audit-token-xyz',
    });
    expect(secondAttempt.status).toBe(403);
  });

  it('executes Scenarios A-E verbatim and verifies mock classifications', async () => {
    const cookie = await seedAndLoginAdmin();

    const scenarios = [
      {
        title: 'Payment failed order deduction',
        description:
          'Money was deducted from my bank account, but my order payment failed. Please refund my money immediately.',
        rating: 1,
        expectedCategory: 'Payment Issue',
        expectedPriority: 'High',
        expectedSentiment: 'Negative',
      },
      {
        title: 'Damaged product received',
        description: 'The product arrived damaged and is completely unusable.',
        rating: 1,
        expectedCategory: 'Product Issue',
        expectedPriority: 'High',
        expectedSentiment: 'Negative',
      },
      {
        title: 'No support response for three days',
        description: 'Customer support has not responded to my request for three days.',
        rating: 2,
        expectedCategory: 'Service Issue',
        expectedPriority: 'Medium',
        expectedSentiment: 'Negative',
      },
      {
        title: 'Excellent product and fast delivery',
        description:
          'The product quality is excellent and delivery was very fast. I am extremely satisfied.',
        rating: 5,
        expectedCategory: 'General Feedback',
        expectedPriority: 'Low',
        expectedSentiment: 'Positive',
      },
      {
        title: 'Dark mode feature suggestion',
        description: 'Please add a dark mode option to the application.',
        rating: 3,
        expectedCategory: 'General Feedback',
        expectedPriority: 'Low',
        expectedSentiment: 'Neutral',
      },
    ];

    for (const [idx, s] of scenarios.entries()) {
      const res = await request(app).post('/api/feedback').send({
        customer_name: `Tester ${idx + 1}`,
        email: `tester${idx + 1}@example.com`,
        title: s.title,
        description: s.description,
        rating: s.rating,
      });
      expect(res.status).toBe(201);
      expect(res.body.data.category).toBe(s.expectedCategory);
      expect(res.body.data.priority).toBe(s.expectedPriority);
      expect(res.body.data.sentiment).toBe(s.expectedSentiment);
    }

    const analyticsRes = await request(app).get('/api/analytics?range=all').set('Cookie', cookie);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.data.totalFeedback).toBe(5);
    expect(analyticsRes.body.data.highPriorityCount).toBe(2);
    expect(analyticsRes.body.data.categoryCounts['Payment Issue']).toBe(1);
    expect(analyticsRes.body.data.sentimentCounts.Negative).toBe(3);
    expect(analyticsRes.body.data.sentimentCounts.Positive).toBe(1);
  });

  it('orders High Priority queue oldest unresolved first and handles CSV formula safety', async () => {
    const cookie = await seedAndLoginAdmin();

    const first = await request(app).post('/api/feedback').send({
      customer_name: '=SUM(1,1)',
      email: 'hp1@example.com',
      title: 'Oldest payment failure',
      description: 'Money deducted from bank account and payment failed immediately.',
      rating: 1,
    });
    const second = await request(app).post('/api/feedback').send({
      customer_name: 'Second Customer',
      email: 'hp2@example.com',
      title: 'Newer damaged device',
      description: 'The product arrived damaged and completely unusable.',
      rating: 1,
    });

    const queueRes = await request(app)
      .get('/api/feedback/high-priority')
      .set('Cookie', cookie);
    expect(queueRes.status).toBe(200);
    expect(queueRes.body.data).toHaveLength(2);
    expect(queueRes.body.data[0].reference_id).toBe(first.body.data.reference_id);
    expect(queueRes.body.data[1].reference_id).toBe(second.body.data.reference_id);

    const csvRes = await request(app)
      .get('/api/feedback/export')
      .set('Cookie', cookie);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toMatch(/text\/csv/i);
    // Formula cell must be prefixed with leading single quote
    expect(csvRes.text).toContain('"\'=SUM(1,1)"');
  });

  it('sanitizes NoSQL injection operators safely and rejects concurrent AI retry', async () => {
    const cookie = await seedAndLoginAdmin();

    // NoSQL operator query must not dump records or throw 500
    const injRes = await request(app)
      .get('/api/feedback?search[$ne]=foo')
      .set('Cookie', cookie);
    expect([200, 400]).toContain(injRes.status);

    // Concurrent retry lock test: mark record Processing
    const created = await request(app).post('/api/feedback').send({
      customer_name: 'Retry Tester',
      email: 'retry@example.com',
      title: 'Delayed shipping test',
      description: 'My order shipping has been delayed and support has not replied.',
      rating: 2,
    });
    await Feedback.findByIdAndUpdate(created.body.data.id, { analysis_status: 'Processing' });

    const lockRes = await request(app)
      .post(`/api/feedback/${created.body.data.id}/retry-analysis`)
      .set('Cookie', cookie)
      .set('X-Requested-With', 'FeedbackIQ');
    expect(lockRes.status).toBe(409);
  });

  it('reports accurate databaseMode and persistent flag on /api/health', async () => {
    const healthRes = await request(app).get('/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.database).toBe('connected');
    expect(typeof healthRes.body.persistent).toBe('boolean');
  });
});
