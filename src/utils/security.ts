import DOMPurify from 'dompurify';

const DANGEROUS_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Recursively strips prototype-pollution keys (__proto__, constructor, prototype)
 * from parsed JSON objects and arrays.
 */
export function stripDangerousKeys<T>(value: T, depth = 0): T {
  if (depth > 25 || value === null || value === undefined || typeof value !== 'object') {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => stripDangerousKeys(item, depth + 1)) as unknown as T;
  }

  const clean: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (DANGEROUS_OBJECT_KEYS.has(key)) {
      continue;
    }
    clean[key] = stripDangerousKeys(val, depth + 1);
  }
  return clean as T;
}

/**
 * Safely parses JSON with size limits and prototype-pollution key stripping.
 */
export function safeJsonParse<T = unknown>(raw: string | null, maxBytes = 2 * 1024 * 1024): T | null {
  if (!raw || typeof raw !== 'string' || raw.length > maxBytes) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw);
    return stripDangerousKeys<T>(parsed);
  } catch {
    return null;
  }
}

/**
 * Validates and sanitizes external URLs before navigation/rendering in anchor tags.
 * Blocks javascript:, data:, vbscript:, and malformed URLs.
 */
export function isSafeExternalUrl(rawUrl: string | undefined | null, allowMailto = false): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return true;
    }
    if (allowMailto && parsed.protocol === 'mailto:') {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function sanitizeExternalUrl(rawUrl: string | undefined | null, allowMailto = false): string {
  if (!isSafeExternalUrl(rawUrl, allowMailto)) {
    return '#';
  }
  return String(rawUrl).trim();
}

/**
 * Sanitizes untrusted HTML fragments using DOMPurify.
 */
export function sanitizeHtml(dirtyHtml: string): string {
  if (typeof dirtyHtml !== 'string') return '';
  return DOMPurify.sanitize(dirtyHtml, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'svg'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus']
  });
}

const SAFE_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif'
]);

/**
 * Validates uploaded avatar image files (strictly blocks SVG to prevent embedded script XSS).
 */
export function isSafeImageFile(file: File): boolean {
  if (!file) return false;
  return SAFE_IMAGE_MIME_TYPES.has(file.type.toLowerCase());
}

/**
 * Validates stored/displayed image URLs (HTTPS/HTTP or raster base64 data URI only).
 */
export function isSafeImageDataUrl(value: string | undefined | null): boolean {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (isSafeExternalUrl(trimmed)) return true;
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed);
}
