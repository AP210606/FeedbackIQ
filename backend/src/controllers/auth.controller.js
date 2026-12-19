import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { getEnvConfig } from '../config/env.js';
import { Administrator } from '../models/Administrator.js';
import { AppError } from '../utils/errors.js';
import { clearAuthCookie, setAuthCookie, signAuthToken } from '../middleware/auth.js';

const BCRYPT_ROUNDS = 12;
let setupInProgress = false;

function timingSafeMatch(input, expected) {
  if (!input || !expected) return false;
  const a = crypto.createHash('sha256').update(String(input)).digest();
  const b = crypto.createHash('sha256').update(String(expected)).digest();
  return crypto.timingSafeEqual(a, b);
}

export async function getSetupStatus(_req, res) {
  const config = getEnvConfig();
  const adminCount = await Administrator.countDocuments();
  const envConfigured = Boolean(config.adminEmail && config.adminPassword);
  const tokenRequired = Boolean(config.setupToken);
  const disabledInProduction =
    adminCount === 0 && !envConfigured && config.isProduction && !tokenRequired;

  res.status(200).json({
    success: true,
    data: {
      setupRequired: adminCount === 0 && !envConfigured && !disabledInProduction,
      tokenRequired,
      envConfigured,
      disabledInProduction,
      aiProvider: config.aiProvider,
    },
  });
}

/**
 * One-time initial administrator setup endpoint.
 * - Permanently disabled once any administrator exists in MongoDB.
 * - Disabled when ADMIN_EMAIL and ADMIN_PASSWORD are configured.
 * - Requires SETUP_TOKEN (timing-safe match) whenever SETUP_TOKEN is set.
 * - Disabled entirely in production unless SETUP_TOKEN is explicitly configured.
 * - Serialized via an atomic in-process guard to block concurrent double-claim races.
 */
export async function setupFirstAdmin(req, res) {
  const config = getEnvConfig();

  if (config.adminEmail && config.adminPassword) {
    throw new AppError(
      'Administrator account is already configured via environment variables.',
      403
    );
  }

  if (config.isProduction && !config.setupToken) {
    throw new AppError(
      'Browser-based administrator setup is disabled in production without SETUP_TOKEN. Configure ADMIN_EMAIL and ADMIN_PASSWORD or run the seed script.',
      403
    );
  }

  if (config.setupToken) {
    const suppliedToken = req.validatedBody.setup_token || req.get('X-Setup-Token') || '';
    if (!timingSafeMatch(suppliedToken, config.setupToken)) {
      throw new AppError('Invalid or missing one-time setup token.', 403);
    }
  }

  if (setupInProgress) {
    throw new AppError('Administrator initialization is already in progress.', 409);
  }

  setupInProgress = true;
  try {
    const existingCount = await Administrator.countDocuments();
    if (existingCount > 0) {
      throw new AppError('Initial administrator setup has already been completed.', 403);
    }

    const { name, email, password } = req.validatedBody;
    const password_hash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const admin = await Administrator.create({
      name,
      email,
      password_hash,
      role: 'admin',
      last_login_at: new Date(),
    });

    const token = signAuthToken(admin);
    setAuthCookie(req, res, token);

    res.status(201).json({
      success: true,
      message: 'Administrator account created and signed in.',
      data: {
        user: admin.toSafeJSON(),
      },
    });
  } finally {
    setupInProgress = false;
  }
}

export async function login(req, res) {
  const { email, password } = req.validatedBody;
  const config = getEnvConfig();

  // Configured environment credentials override any fallback account for that email
  if (config.adminEmail && config.adminPassword && email === config.adminEmail) {
    const matchesEnv = timingSafeMatch(password, config.adminPassword);

    if (matchesEnv) {
      let envAdmin = await Administrator.findOne({ email }).select('+password_hash');
      const password_hash = await bcrypt.hash(config.adminPassword, BCRYPT_ROUNDS);
      if (!envAdmin) {
        envAdmin = await Administrator.create({
          name: 'FeedbackIQ Admin',
          email,
          password_hash,
          role: 'admin',
          last_login_at: new Date(),
        });
      } else {
        envAdmin.last_login_at = new Date();
        envAdmin.password_hash = password_hash;
        await envAdmin.save();
      }
      const token = signAuthToken(envAdmin);
      setAuthCookie(req, res, token);
      return res.status(200).json({
        success: true,
        message: 'Signed in successfully.',
        data: { user: envAdmin.toSafeJSON() },
      });
    }
  }

  const admin = await Administrator.findOne({ email }).select('+password_hash');
  if (!admin || !admin.is_active) {
    throw new AppError('Invalid email or password.', 401);
  }

  const validPassword = await bcrypt.compare(password, admin.password_hash);
  if (!validPassword) {
    throw new AppError('Invalid email or password.', 401);
  }

  admin.last_login_at = new Date();
  await admin.save();

  const token = signAuthToken(admin);
  setAuthCookie(req, res, token);

  return res.status(200).json({
    success: true,
    message: 'Signed in successfully.',
    data: {
      user: admin.toSafeJSON(),
    },
  });
}

export async function logout(req, res) {
  clearAuthCookie(req, res);
  res.status(200).json({
    success: true,
    message: 'Signed out successfully.',
    data: {},
  });
}

export async function me(req, res) {
  const config = getEnvConfig();
  res.status(200).json({
    success: true,
    data: {
      user: req.user.toSafeJSON(),
      aiProvider: config.aiProvider,
      aiModel: config.aiProvider === 'gemini' ? config.geminiModel : 'mock-keyword-engine',
    },
  });
}

export async function changePassword(req, res) {
  const { current_password, new_password } = req.validatedBody;
  const admin = await Administrator.findById(req.user._id).select('+password_hash');
  if (!admin) {
    throw new AppError('Administrator account not found.', 404);
  }

  const valid = await bcrypt.compare(current_password, admin.password_hash);
  if (!valid) {
    throw new AppError('Current password is incorrect.', 400);
  }

  if (current_password === new_password) {
    throw new AppError('New password must be different from your current password.', 400);
  }

  admin.password_hash = await bcrypt.hash(new_password, BCRYPT_ROUNDS);
  await admin.save();

  res.status(200).json({
    success: true,
    message: 'Password updated successfully.',
    data: {},
  });
}
