import crypto from 'crypto';

const COMPROMISED_OR_PLACEHOLDER_HASHES = new Set([
  '3840a1f0055389b793713a7bf6341f9ab53c941d2dd66aa27a12e98169dc74c7',
  '35d44c1b174062121c67ad20e33be7a5687198c36cb24791df14225d628d27ca',
  '057ba03d6c44104863dc7361fe4578965d1887360f90a0895882e58a6248fc86',
  '2bb80d537b1da3e38bd30361aa855686bde0eacd7162fef6a25fe97bf527a25b',
  'e88040e7d0052eeb5dcf0fd834e4835ff329b275e6a9889058e8d16c38da9514'
]);

let ephemeralDevSecret = null;

/**
 * Returns the server signing secret used for HMAC-bound CSRF tokens and session hardening.
 * Fails fast in production if missing, weak, or matching a known placeholder/leaked secret.
 */
export function getServerSecret() {
  const configured = (process.env.SESSION_SECRET || process.env.JWT_SECRET || '').trim();

  if (configured) {
    const digest = crypto.createHash('sha256').update(configured).digest('hex');
    if (COMPROMISED_OR_PLACEHOLDER_HASHES.has(digest) || configured.startsWith('replace_with_')) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('CRITICAL SECURITY ERROR: SESSION_SECRET / JWT_SECRET uses a known compromised or placeholder value.');
      }
      // In non-production, fall through to ephemeral random secret so leaked defaults are never used
    } else if (configured.length < 32 && process.env.NODE_ENV === 'production') {
      throw new Error('CRITICAL SECURITY ERROR: SESSION_SECRET / JWT_SECRET must be at least 32 characters in production.');
    } else {
      return configured;
    }
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('CRITICAL SECURITY ERROR: SESSION_SECRET or JWT_SECRET environment variable must be set in production.');
  }

  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(48).toString('hex');
  }
  return ephemeralDevSecret;
}

export const SESSION_IDLE_MINUTES = Math.max(
  5,
  parseInt(process.env.SESSION_IDLE_MINUTES || '60', 10) || 60
);

export const SESSION_ABSOLUTE_HOURS = Math.max(
  1,
  parseInt(process.env.SESSION_ABSOLUTE_HOURS || '168', 10) || 168
);

export const HOST_COOKIE_NAME = '__Host-seekhsetu_sid';
export const DEV_COOKIE_NAME = 'seekhsetu_sid';

export function isRequestHttps(req) {
  if (!req) return process.env.NODE_ENV === 'production';
  const forwardedProto = String(req.headers?.['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return Boolean(req.secure || forwardedProto === 'https' || process.env.NODE_ENV === 'production');
}

export function getCookieName(req) {
  return isRequestHttps(req) ? HOST_COOKIE_NAME : DEV_COOKIE_NAME;
}

const OFFICIAL_PRODUCTION_ORIGINS = [
  'https://seekhsetu-h7j4.onrender.com',
  'https://seekhsetu.onrender.com'
];

export function getSessionCookieOptions(req) {
  const secure = isRequestHttps(req);
  // Cross-site Render static frontend -> Render API requires SameSite=None + Secure.
  // Detect cross-site either via explicit env or when request comes from a different
  // allowlisted HTTPS origin (e.g. seekhsetu-h7j4.onrender.com -> seekhsetu.onrender.com).
  let crossSite = process.env.COOKIE_CROSS_SITE === 'true' || (
    process.env.NODE_ENV === 'production' &&
    process.env.COOKIE_CROSS_SITE !== 'false' &&
    isCrossSiteOriginConfigured()
  );

  if (!crossSite && secure && process.env.COOKIE_CROSS_SITE !== 'false' && req?.headers?.origin) {
    try {
      const originHost = new URL(String(req.headers.origin)).hostname.toLowerCase();
      const requestHost = String(req.headers?.['x-forwarded-host'] || req.headers?.host || '')
        .split(',')[0]
        .trim()
        .split(':')[0]
        .toLowerCase();
      if (originHost && requestHost && originHost !== requestHost && getAllowedOrigins().includes(new URL(String(req.headers.origin)).origin)) {
        crossSite = true;
      }
    } catch {
      // ignore malformed origin
    }
  }

  const sameSite = crossSite && secure ? 'none' : 'lax';

  return {
    httpOnly: true,
    secure,
    sameSite,
    path: '/',
    maxAge: SESSION_ABSOLUTE_HOURS * 60 * 60 * 1000
  };
}

export function getAllowedOrigins() {
  const origins = new Set();

  if (process.env.NODE_ENV !== 'production') {
    origins.add('http://localhost:5173');
    origins.add('http://127.0.0.1:5173');
    origins.add('http://localhost:4173');
    origins.add('http://127.0.0.1:4173');
  }

  const rawClientOrigins = process.env.CLIENT_ORIGIN || '';
  rawClientOrigins.split(',').forEach((entry) => {
    const trimmed = entry.trim().replace(/\/+$/, '');
    if (!trimmed) return;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || (process.env.NODE_ENV !== 'production' && parsed.protocol === 'http:')) {
        origins.add(parsed.origin);
      }
    } catch {
      // Ignore malformed origin values
    }
  });

  // Always allow the official deployed SeekhSetu HTTPS origins even if NODE_ENV or
  // CLIENT_ORIGIN was omitted on the hosting dashboard (prevents accidental CORS lockout).
  if (!rawClientOrigins.trim() || process.env.NODE_ENV !== 'test') {
    for (const origin of OFFICIAL_PRODUCTION_ORIGINS) {
      origins.add(origin);
    }
  }

  return Array.from(origins);
}

function isCrossSiteOriginConfigured() {
  const clientOrigin = (process.env.CLIENT_ORIGIN || '').toLowerCase();
  const apiOrigin = (process.env.API_PUBLIC_ORIGIN || 'https://seekhsetu.onrender.com').toLowerCase();
  if (!clientOrigin) return true;
  const firstClient = clientOrigin.split(',')[0].trim();
  try {
    return new URL(firstClient).hostname !== new URL(apiOrigin).hostname;
  } catch {
    return false;
  }
}

export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

export function hashIp(ip) {
  const secret = getServerSecret();
  return crypto.createHmac('sha256', secret).update(String(ip || 'unknown')).digest('hex').slice(0, 32);
}

export function deriveCsrfToken(sessionId, csrfSecret) {
  const secret = getServerSecret();
  return crypto
    .createHmac('sha256', secret)
    .update(`${sessionId}:${csrfSecret}`)
    .digest('hex');
}

export function verifyCsrfToken(providedToken, sessionId, csrfSecret) {
  if (!providedToken || typeof providedToken !== 'string' || !sessionId || !csrfSecret) {
    return false;
  }
  const expected = deriveCsrfToken(sessionId, csrfSecret);
  const a = Buffer.from(providedToken, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
