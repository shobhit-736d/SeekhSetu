import crypto from 'crypto';
import bcrypt from 'bcryptjs';

const BCRYPT_COST = 12;
export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 128;

/**
 * Validates that a password meets SeekhSetu's strong password requirements.
 * Returns null when valid, or a descriptive error message when weak.
 */
export function validateStrongPassword(plainPassword, email = '') {
  if (typeof plainPassword !== 'string') {
    return 'Password is required.';
  }
  if (plainPassword.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
  }
  if (plainPassword.length > MAX_PASSWORD_LENGTH) {
    return `Password must not exceed ${MAX_PASSWORD_LENGTH} characters.`;
  }
  if (!/[a-z]/.test(plainPassword)) {
    return 'Password must include at least one lowercase letter.';
  }
  if (!/[A-Z]/.test(plainPassword)) {
    return 'Password must include at least one uppercase letter.';
  }
  if (!/[0-9]/.test(plainPassword)) {
    return 'Password must include at least one number.';
  }
  if (!/[^A-Za-z0-9\s]/.test(plainPassword)) {
    return 'Password must include at least one special character (e.g. !@#$%^&*).';
  }
  if (typeof email === 'string' && email.includes('@')) {
    const lowerPass = plainPassword.toLowerCase();
    const localPart = email.split('@')[0].trim().toLowerCase();
    if (localPart.length >= 3 && lowerPass.includes(localPart)) {
      return 'Password must not contain your email username.';
    }
  }
  return null;
}

/**
 * Hash a password using bcrypt (cost factor 12) when password auth is enabled.
 */
export async function hashPassword(plainPassword) {
  if (typeof plainPassword !== 'string' || plainPassword.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
  }
  const salt = await bcrypt.genSalt(BCRYPT_COST);
  return bcrypt.hash(plainPassword, salt);
}

/**
 * Verify a plaintext password against a stored bcrypt hash.
 */
export async function verifyPassword(plainPassword, storedHash) {
  if (typeof plainPassword !== 'string' || typeof storedHash !== 'string' || !storedHash) {
    return false;
  }
  return bcrypt.compare(plainPassword, storedHash);
}

/**
 * Generate a cryptographically random, single-use, short-lived password reset token
 * and its SHA-256 digest for storage (never store raw reset tokens in the database).
 */
export function generateSingleUseResetToken(ttlMinutes = 15) {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);
  return { rawToken, tokenHash, expiresAt };
}

/**
 * Constant-time comparison between a presented reset token and its stored SHA-256 hash.
 */
export function verifyResetTokenHash(rawToken, storedHash) {
  if (typeof rawToken !== 'string' || typeof storedHash !== 'string' || !rawToken || !storedHash) {
    return false;
  }
  const presentedHash = crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
  const a = Buffer.from(presentedHash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
