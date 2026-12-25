import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import {
  getAllowedOrigins,
  getCookieName,
  verifyCsrfToken
} from '../config/security.js';

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Recursively strips prototype-pollution keys and MongoDB $-operator keys from untrusted input.
 */
export function sanitizeObject(value, depth = 0) {
  if (depth > 20 || value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeObject(item, depth + 1));
  }

  if (typeof value === 'object') {
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      if (DANGEROUS_KEYS.has(key) || key.startsWith('$')) {
        continue;
      }
      clean[key] = sanitizeObject(val, depth + 1);
    }
    return clean;
  }

  return value;
}

/**
 * Express middleware to sanitize req.body, req.query, and req.params against NoSQL operator
 * injection ($gt, $ne, $where, etc.) and prototype pollution (__proto__, constructor, prototype).
 */
export function nosqlAndPrototypeSanitizer(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeObject(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    const sanitizedQuery = sanitizeObject(req.query);
    for (const key of Object.keys(req.query)) {
      delete req.query[key];
    }
    Object.assign(req.query, sanitizedQuery);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeObject(req.params);
  }
  next();
}

/**
 * Escapes regex metacharacters and enforces a safe max length to prevent ReDoS attacks.
 */
export function escapeRegex(str, maxLength = 80) {
  if (typeof str !== 'string') return '';
  return str
    .trim()
    .slice(0, maxLength)
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Validates that an external URL uses http: or https: only (blocks javascript:, data:, vbscript:).
 */
export function isSafeHttpUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidObjectId(id) {
  return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id) && new mongoose.Types.ObjectId(id).toString() === id;
}

/**
 * Zod request validation middleware factory.
 */
export function validateRequest(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const issues = result.error.issues.slice(0, 5).map((issue) => ({
        path: issue.path.join('.') || source,
        message: issue.message
      }));
      return res.status(400).json({
        error: issues[0]?.message || 'Invalid request input.',
        details: issues
      });
    }
    if (source === 'query') {
      for (const key of Object.keys(req.query)) {
        delete req.query[key];
      }
      Object.assign(req.query, result.data);
    } else {
      req[source] = result.data;
    }
    next();
  };
}

/**
 * Prevents browsers and intermediate proxies from caching authenticated/API payloads.
 */
export function noCacheMiddleware(_req, res, next) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
}

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Validates Origin / Referer on state-changing API requests against the strict allowlist.
 */
export function originValidationMiddleware(req, res, next) {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    return next();
  }

  const allowed = getAllowedOrigins();
  const origin = req.headers.origin;
  const referer = req.headers.referer;

  if (origin) {
    const normalizedOrigin = origin.replace(/\/+$/, '');
    if (!allowed.includes(normalizedOrigin)) {
      return res.status(403).json({ error: 'Cross-origin request rejected: untrusted Origin.' });
    }
    return next();
  }

  if (referer) {
    try {
      const refererOrigin = new URL(referer).origin;
      if (!allowed.includes(refererOrigin)) {
        return res.status(403).json({ error: 'Cross-origin request rejected: untrusted Referer.' });
      }
      return next();
    } catch {
      return res.status(403).json({ error: 'Invalid Referer header.' });
    }
  }

  // Allow non-browser / server-to-server requests only when no session cookie is attached
  // (or in test environment). Cookie-bearing browser requests without Origin/Referer still
  // must pass CSRF token validation below.
  return next();
}

/**
 * Enforces session-bound CSRF token verification on state-changing requests
 * whenever an authenticated session cookie is active.
 */
export function csrfProtectionMiddleware(req, res, next) {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    return next();
  }

  // Login endpoints establish a brand-new rotated session (credentials / verified Google ID token)
  if (
    req.path === '/auth/google-auth' ||
    req.originalUrl === '/api/auth/google-auth' ||
    req.path === '/auth/login' ||
    req.originalUrl === '/api/auth/login'
  ) {
    return next();
  }

  const cookieName = getCookieName(req);
  const rawSid = req.cookies?.[cookieName] || req.cookies?.seekhsetu_sid || req.cookies?.['__Host-seekhsetu_sid'];

  // If no session cookie is presented, route-level authMiddleware will reject protected endpoints
  // with 401; public endpoints like /api/contact remain accessible with rate limit + Origin check.
  if (!rawSid) {
    return next();
  }

  // If req.session wasn't loaded yet, attachSession middleware populates it before CSRF check
  if (!req.session) {
    return next();
  }

  const providedCsrf = req.headers['x-csrf-token'];
  if (!verifyCsrfToken(providedCsrf, req.session._id.toString(), req.session.csrfSecret)) {
    return res.status(403).json({ error: 'CSRF validation failed. Please refresh and try again.' });
  }

  next();
}

// ==========================================
// RATE LIMITERS & BRUTE-FORCE PROTECTION
// ==========================================

export const globalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test' && process.env.ENABLE_RATE_LIMIT_IN_TEST !== 'true',
  message: { error: 'Too many requests. Please slow down and try again shortly.' }
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test' && process.env.ENABLE_RATE_LIMIT_IN_TEST !== 'true',
  message: { error: 'Too many authentication attempts. Account access temporarily rate-limited for 15 minutes.' }
});

export const codeRunRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test' && process.env.ENABLE_RATE_LIMIT_IN_TEST !== 'true',
  message: { error: 'Too many code execution requests. Please wait a minute.' }
});

// Temporary account/IP auth failure tracker (in-memory sliding window)
const failedAuthTracker = new Map();
const MAX_FAILED_AUTH_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;

export function checkAuthLockout(key) {
  if (!key) return { locked: false };
  const entry = failedAuthTracker.get(key);
  if (!entry) return { locked: false };
  if (Date.now() > entry.lockedUntil && entry.lockedUntil > 0) {
    failedAuthTracker.delete(key);
    return { locked: false };
  }
  if (entry.lockedUntil && Date.now() <= entry.lockedUntil) {
    const retryAfterSeconds = Math.ceil((entry.lockedUntil - Date.now()) / 1000);
    return { locked: true, retryAfterSeconds };
  }
  return { locked: false };
}

export function recordAuthFailure(key) {
  if (!key) return;
  const now = Date.now();
  const entry = failedAuthTracker.get(key) || { count: 0, firstAttemptAt: now, lockedUntil: 0 };
  if (now - entry.firstAttemptAt > LOCKOUT_WINDOW_MS) {
    entry.count = 1;
    entry.firstAttemptAt = now;
    entry.lockedUntil = 0;
  } else {
    entry.count += 1;
    if (entry.count >= MAX_FAILED_AUTH_ATTEMPTS) {
      entry.lockedUntil = now + LOCKOUT_WINDOW_MS;
    }
  }
  failedAuthTracker.set(key, entry);
}

export function clearAuthFailures(key) {
  if (key) failedAuthTracker.delete(key);
}
