import { OAuth2Client } from 'google-auth-library';

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

/**
 * Clean & normalize email addresses
 */
export const sanitizeEmail = (raw) => {
  if (!raw || typeof raw !== 'string') return '';
  return raw.trim().toLowerCase();
};

/**
 * Cryptographically verifies a Google ID Token (JWT).
 * Validates:
 *  - Signature (via Google public certificates)
 *  - Audience (strictly matching configured GOOGLE_CLIENT_ID)
 *  - Issuer ('accounts.google.com' or 'https://accounts.google.com')
 *  - Expiration time
 *  - Email verification status (email_verified must be true)
 *  - Unique Google user identifier ('sub')
 *
 * @param {string} idToken - The Google ID token string
 * @returns {Promise<{ sub: string, email: string, name: string, picture: string, emailVerified: boolean }>}
 */
export async function verifyGoogleIdToken(idToken) {
  if (!idToken || typeof idToken !== 'string') {
    throw new Error('Google ID token is required.');
  }

  const trimmedToken = idToken.trim();
  if (!trimmedToken || trimmedToken.length > 8192) {
    throw new Error('Invalid Google ID token format.');
  }

  // Test-only mock verification hook: strictly disabled outside automated test suite
  if (
    process.env.NODE_ENV === 'test' &&
    process.env.SEEKHSETU_ENABLE_TEST_AUTH === 'true' &&
    trimmedToken.startsWith('test-mock-token:')
  ) {
    const jsonStr = trimmedToken.slice('test-mock-token:'.length);
    const testPayload = JSON.parse(jsonStr);

    if (testPayload.signatureValid === false) {
      throw new Error('Invalid token signature.');
    }
    if (testPayload.exp && testPayload.exp < Math.floor(Date.now() / 1000)) {
      throw new Error('Google ID token has expired.');
    }
    const validIssuers = ['accounts.google.com', 'https://accounts.google.com'];
    if (testPayload.iss && !validIssuers.includes(testPayload.iss)) {
      throw new Error('Invalid token issuer.');
    }
    if (testPayload.email_verified !== true) {
      throw new Error('Google account email is not verified.');
    }
    if (!testPayload.sub || !testPayload.email) {
      throw new Error('Invalid Google token payload.');
    }

    return {
      sub: String(testPayload.sub),
      email: sanitizeEmail(testPayload.email),
      name: String(testPayload.name || testPayload.email.split('@')[0]),
      picture: String(testPayload.picture || testPayload.avatar || ''),
      emailVerified: true
    };
  }

  const expectedAudience = (process.env.GOOGLE_CLIENT_ID || '').trim();
  if (!expectedAudience) {
    throw new Error('Server Google OAuth Client ID is not configured.');
  }

  let ticket;
  try {
    ticket = await client.verifyIdToken({
      idToken: trimmedToken,
      audience: expectedAudience
    });
  } catch {
    throw new Error('Google ID token signature or audience verification failed.');
  }

  const payload = ticket.getPayload();
  if (!payload) {
    throw new Error('Invalid Google ID token payload.');
  }

  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Invalid Google token: missing subject.');
  }

  if (payload.aud !== expectedAudience) {
    throw new Error('Google ID token audience mismatch.');
  }

  const validIssuers = ['accounts.google.com', 'https://accounts.google.com'];
  if (!payload.iss || !validIssuers.includes(payload.iss)) {
    throw new Error('Invalid Google ID token issuer.');
  }

  const nowInSeconds = Math.floor(Date.now() / 1000);
  if (payload.exp && payload.exp < nowInSeconds) {
    throw new Error('Google ID token has expired.');
  }

  if (!payload.email || payload.email_verified !== true) {
    throw new Error('Verified Google email address is required.');
  }

  return {
    sub: payload.sub,
    email: sanitizeEmail(payload.email),
    name: payload.name || payload.email.split('@')[0],
    picture: payload.picture || '',
    emailVerified: true
  };
}
