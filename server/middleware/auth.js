import { Session } from '../models/Session.js';
import { User } from '../models/User.js';
import {
  HOST_COOKIE_NAME,
  DEV_COOKIE_NAME,
  SESSION_IDLE_MINUTES,
  getCookieName,
  getSessionCookieOptions,
  hashToken,
  deriveCsrfToken
} from '../config/security.js';

const IDLE_MS = SESSION_IDLE_MINUTES * 60 * 1000;
const ACTIVITY_TOUCH_INTERVAL_MS = 60 * 1000;

function extractCookieSessionToken(req) {
  if (!req.cookies) return null;
  const primary = req.cookies[getCookieName(req)];
  if (primary && typeof primary === 'string') return primary;
  const fallback = req.cookies[HOST_COOKIE_NAME] || req.cookies[DEV_COOKIE_NAME];
  return typeof fallback === 'string' ? fallback : null;
}

export function clearSessionCookies(req, res) {
  const opts = getSessionCookieOptions(req);
  const clearOpts = {
    httpOnly: true,
    secure: opts.secure,
    sameSite: opts.sameSite,
    path: '/'
  };
  res.clearCookie(HOST_COOKIE_NAME, clearOpts);
  res.clearCookie(DEV_COOKIE_NAME, { ...clearOpts, secure: false, sameSite: 'lax' });
}

/**
 * Populates req.session, req.user, and req.csrfToken from the HttpOnly session cookie if valid.
 * Never reads tokens from URL query parameters or Authorization localStorage fallbacks.
 */
export const attachSessionMiddleware = async (req, res, next) => {
  req.user = null;
  req.session = null;
  req.csrfToken = null;

  const rawToken = extractCookieSessionToken(req);
  if (!rawToken || rawToken.length < 32) {
    return next();
  }

  try {
    const tokenHash = hashToken(rawToken);
    const session = await Session.findOne({ tokenHash, revokedAt: null });
    if (!session) {
      return next();
    }

    const now = new Date();
    // Enforce both idle expiration and absolute session expiration
    if (session.expiresAt <= now || session.absoluteExpiresAt <= now) {
      session.revokedAt = now;
      await session.save().catch(() => {});
      clearSessionCookies(req, res);
      req.sessionExpired = true;
      return next();
    }

    const user = await User.findById(session.userId).select('name email role avatar streakDays preferences');
    if (!user) {
      session.revokedAt = now;
      await session.save().catch(() => {});
      clearSessionCookies(req, res);
      return next();
    }

    // Sliding idle timeout extension (throttled to 1 DB write per minute)
    if (now.getTime() - new Date(session.lastActivityAt).getTime() >= ACTIVITY_TOUCH_INTERVAL_MS) {
      const nextIdleExpiry = new Date(Math.min(
        now.getTime() + IDLE_MS,
        new Date(session.absoluteExpiresAt).getTime()
      ));
      session.lastActivityAt = now;
      session.expiresAt = nextIdleExpiry;
      await session.save().catch(() => {});
    }

    req.session = session;
    req.csrfToken = deriveCsrfToken(session._id.toString(), session.csrfSecret);
    req.user = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role
    };
  } catch (err) {
    console.error('Session verification error:', err.message);
  }

  return next();
};

export const authMiddleware = (req, res, next) => {
  if (!req.user || !req.session) {
    const msg = req.sessionExpired
      ? 'Session expired. Please sign in again.'
      : 'Authentication required.';
    return res.status(401).json({ error: msg });
  }
  return next();
};

export const adminMiddleware = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      error: 'Access denied: Administrator privileges required.'
    });
  }
  return next();
};

export const optionalAuthMiddleware = (_req, _res, next) => {
  // req.user is already populated safely by attachSessionMiddleware
  return next();
};
