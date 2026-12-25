import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test_security_suite_secret_key_at_least_64_characters_long_1234567890';
process.env.GOOGLE_CLIENT_ID = 'test-google-client-id.apps.googleusercontent.com';
process.env.CLIENT_ORIGIN = 'https://seekhsetu-h7j4.onrender.com,http://localhost:5173';
process.env.SEEKHSETU_ENABLE_TEST_AUTH = 'true';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const { default: app } = await import('../index.js');
const { Session } = await import('../models/Session.js');
const { User } = await import('../models/User.js');
const { UserProgress } = await import('../models/UserProgress.js');
const { CodingSubmission } = await import('../models/CodingSubmission.js');
const { verifyGoogleIdToken } = await import('../services/googleAuthService.js');
const { BackendCodeExecutionService } = await import('../services/codeExecutionService.js');
const { hashPassword, verifyPassword, generateSingleUseResetToken, verifyResetTokenHash } = await import('../utils/passwordSecurity.js');
const { escapeRegex, sanitizeObject, isSafeHttpUrl } = await import('../middleware/security.js');
const { hashToken } = await import('../config/security.js');

// =========================================================================
// In-Memory Mongoose Store Shims (for deterministic, zero-network security tests)
// =========================================================================
const memUsers = new Map();
const memSessions = new Map();
const memSubmissions = new Map();

function makeDoc(obj) {
  const doc = {
    ...obj,
    toObject() {
      return { ...this };
    },
    async save() {
      if (obj._collection === 'sessions') {
        memSessions.set(this._id.toString(), this);
      } else if (obj._collection === 'users') {
        memUsers.set(this._id.toString(), this);
      }
      return this;
    }
  };
  return doc;
}

function makeQuery(result) {
  const q = {
    select() { return q; },
    sort() { return q; },
    skip() { return q; },
    limit() { return q; },
    lean() { return Promise.resolve(result); },
    then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); }
  };
  return q;
}

const seedStudentId = '670000000000000000000001';
const seedStudentBId = '670000000000000000000002';
const seedAdminId = '670000000000000000000003';

memUsers.set(seedStudentId, makeDoc({
  _collection: 'users',
  _id: seedStudentId,
  name: 'Alice Student',
  email: 'alice@seekhsetu.test',
  googleId: 'google_sub_alice',
  role: 'student',
  avatar: '',
  streakDays: 3,
  lastActiveDate: new Date(),
  preferences: { theme: 'dark', dailyGoalMinutes: 120 },
  studentProfile: {}
}));

memUsers.set(seedStudentBId, makeDoc({
  _collection: 'users',
  _id: seedStudentBId,
  name: 'Bob Student',
  email: 'bob@seekhsetu.test',
  googleId: 'google_sub_bob',
  role: 'student',
  avatar: '',
  streakDays: 1,
  lastActiveDate: new Date(),
  preferences: { theme: 'light', dailyGoalMinutes: 60 },
  studentProfile: {}
}));

memUsers.set(seedAdminId, makeDoc({
  _collection: 'users',
  _id: seedAdminId,
  name: 'Admin User',
  email: 'admin@seekhsetu.test',
  googleId: 'google_sub_admin',
  role: 'admin',
  avatar: '',
  streakDays: 5,
  lastActiveDate: new Date(),
  preferences: { theme: 'dark', dailyGoalMinutes: 120 },
  studentProfile: {}
}));

const seedSubmissionId = '680000000000000000000011';
memSubmissions.set(seedSubmissionId, {
  _id: seedSubmissionId,
  userId: seedStudentId,
  questionId: 'code-arr-1',
  questionTitle: 'Two Sum',
  difficulty: 'Easy',
  topic: 'Arrays',
  language: 'javascript',
  code: 'function twoSum() {}',
  status: 'Accepted',
  runtimeMs: 12,
  memoryKb: 41000,
  testCasesPassed: 3,
  totalTestCases: 3,
  createdAt: new Date()
});

// Patch model methods for HTTP integration testing
User.findOne = (filter) => {
  for (const u of memUsers.values()) {
    if (filter.googleId && u.googleId === filter.googleId) return makeQuery(u);
    if (filter.email && u.email === filter.email) return makeQuery(u);
  }
  return makeQuery(null);
};
User.findById = (id) => makeQuery(memUsers.get(String(id)) || null);
User.countDocuments = () => Promise.resolve(memUsers.size);

UserProgress.findOne = () => makeQuery({ userId: seedStudentId, completedTopics: new Map(), completedDays: new Map(), notes: new Map(), flashcardMastery: new Map() });
UserProgress.create = async (d) => d;
UserProgress.findOneAndUpdate = async () => ({});

Session.create = async (data) => {
  const id = crypto.randomBytes(12).toString('hex');
  const doc = makeDoc({ _collection: 'sessions', _id: id, ...data });
  memSessions.set(id, doc);
  return doc;
};
Session.findOne = (filter) => {
  for (const s of memSessions.values()) {
    if (s.tokenHash === filter.tokenHash && (filter.revokedAt === undefined || s.revokedAt === filter.revokedAt)) {
      return makeQuery(s);
    }
  }
  return makeQuery(null);
};
Session.updateOne = async (filter, update) => {
  for (const s of memSessions.values()) {
    if (s.tokenHash === filter.tokenHash && s.revokedAt === null) {
      Object.assign(s, update.$set || {});
    }
  }
};
Session.updateMany = async (filter, update) => {
  for (const s of memSessions.values()) {
    if (String(s.userId) === String(filter.userId) && s.revokedAt === null) {
      Object.assign(s, update.$set || {});
    }
  }
};

CodingSubmission.findById = (id) => makeQuery(memSubmissions.get(String(id)) || null);
CodingSubmission.find = (filter) => {
  const matches = Array.from(memSubmissions.values()).filter((s) => String(s.userId) === String(filter.userId));
  return makeQuery(matches);
};
CodingSubmission.findByIdAndDelete = async (id) => {
  memSubmissions.delete(String(id));
};

// =========================================================================
// HTTP Test Harness
// =========================================================================
const server = http.createServer(app);
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const BASE_URL = `http://127.0.0.1:${port}`;

function request(reqPath, { method = 'GET', body = null, headers = {}, cookie = '' } = {}) {
  return new Promise((resolve, reject) => {
    const reqHeaders = { ...headers };
    if (body !== null && !reqHeaders['Content-Type']) {
      reqHeaders['Content-Type'] = 'application/json';
    }
    if (cookie) {
      reqHeaders['Cookie'] = cookie;
    }

    const req = http.request(`${BASE_URL}${reqPath}`, { method, headers: reqHeaders }, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(data); } catch {}
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: json,
          raw: data
        });
      });
    });
    req.on('error', reject);
    if (body !== null) {
      req.write(typeof body === 'string' ? body : JSON.stringify(body));
    }
    req.end();
  });
}

function extractSessionCookie(res) {
  const setCookies = res.headers['set-cookie'] || [];
  for (const c of setCookies) {
    if (c.includes('seekhsetu_sid=')) {
      return c;
    }
  }
  return '';
}

let passed = 0;
let failed = 0;

function assert(condition, name) {
  if (condition) {
    console.log(`  ✅ PASS: ${name}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${name}`);
    failed++;
  }
}

console.log('================================================================');
console.log('🛡️  SEEKHSETU ENTERPRISE PENETRATION & SECURITY TEST SUITE');
console.log('================================================================\n');

try {
  // 1. Auth & Session Cookie Security + Session Fixation
  console.log('--- 1. Authentication, HttpOnly Cookies & Session Fixation ---');
  const aliceToken = `test-mock-token:${JSON.stringify({
    sub: 'google_sub_alice',
    email: 'alice@seekhsetu.test',
    name: 'Alice Student',
    email_verified: true,
    iss: 'accounts.google.com'
  })}`;

  // Pre-seed an attacker-known fixation cookie
  const preFixationCookie = 'seekhsetu_sid=attacker_fixated_session_token_12345678901234567890';
  const loginRes = await request('/api/auth/google-auth', {
    method: 'POST',
    headers: { Origin: 'http://localhost:5173' },
    cookie: preFixationCookie,
    body: { idToken: aliceToken }
  });

  const aliceSetCookie = extractSessionCookie(loginRes);
  const aliceCookiePair = aliceSetCookie.split(';')[0];
  assert(loginRes.status === 200, 'Google auth returns 200');
  assert(!loginRes.body?.token, 'Response JSON never exposes raw JWT or session token');
  assert(Boolean(loginRes.body?.csrfToken), 'Response returns session-bound CSRF token');
  assert(aliceSetCookie.includes('HttpOnly'), 'Session cookie has HttpOnly flag');
  assert(aliceSetCookie.includes('SameSite='), 'Session cookie sets SameSite policy');
  assert(!aliceSetCookie.includes('attacker_fixated_session_token'), 'Session rotated on login (session fixation prevented)');

  // 2. Session URL Leakage Prevention
  console.log('\n--- 2. Token / Session Leakage in URL Parameters ---');
  const rawSidValue = aliceCookiePair.split('=')[1];
  const urlTokenRes = await request(`/api/auth/me?token=${encodeURIComponent(rawSidValue)}`);
  assert(urlTokenRes.status === 401, 'Session token passed via URL query parameter is rejected (401)');

  // 3. Unauthorized API Access & RBAC
  console.log('\n--- 3. Unauthorized Access & Server-Side RBAC ---');
  const unauthMe = await request('/api/auth/me');
  assert(unauthMe.status === 401, 'GET /api/auth/me rejects unauthenticated request (401)');

  const unauthRun = await request('/api/coding/run', {
    method: 'POST',
    headers: { Origin: 'http://localhost:5173' },
    body: { code: 'function twoSum(){}', language: 'javascript', testCases: [] }
  });
  assert(unauthRun.status === 401, 'POST /api/coding/run rejects unauthenticated request (401)');

  const studentAdminAttempt = await request('/api/admin/users', {
    cookie: aliceCookiePair
  });
  assert(studentAdminAttempt.status === 403, 'Student session blocked from GET /api/admin/users (403)');

  // 4. CSRF Protection & Origin Validation
  console.log('\n--- 4. CSRF Protection & Origin Validation ---');
  const missingCsrfRes = await request('/api/auth/profile', {
    method: 'PUT',
    headers: { Origin: 'http://localhost:5173' },
    cookie: aliceCookiePair,
    body: { name: 'Alice Modified' }
  });
  assert(missingCsrfRes.status === 403, 'State-changing request without X-CSRF-Token is blocked (403)');

  const invalidCsrfRes = await request('/api/auth/profile', {
    method: 'PUT',
    headers: { Origin: 'http://localhost:5173', 'X-CSRF-Token': 'forged_csrf_token' },
    cookie: aliceCookiePair,
    body: { name: 'Alice Modified' }
  });
  assert(invalidCsrfRes.status === 403, 'State-changing request with forged X-CSRF-Token is blocked (403)');

  const evilOriginRes = await request('/api/auth/profile', {
    method: 'PUT',
    headers: { Origin: 'https://evil-attacker.com', 'X-CSRF-Token': loginRes.body.csrfToken },
    cookie: aliceCookiePair,
    body: { name: 'Alice Modified' }
  });
  assert(evilOriginRes.status === 403, 'State-changing request from untrusted Origin is blocked (403)');

  const validCsrfRes = await request('/api/auth/profile', {
    method: 'PUT',
    headers: { Origin: 'http://localhost:5173', 'X-CSRF-Token': loginRes.body.csrfToken },
    cookie: aliceCookiePair,
    body: { name: 'Alice Validated' }
  });
  assert(validCsrfRes.status === 200, 'State-changing request with valid Origin + CSRF token succeeds (200)');

  // 5. IDOR / BOLA Ownership Checks
  console.log('\n--- 5. IDOR / BOLA Cross-User Isolation ---');
  const bobToken = `test-mock-token:${JSON.stringify({
    sub: 'google_sub_bob',
    email: 'bob@seekhsetu.test',
    name: 'Bob Student',
    email_verified: true,
    iss: 'accounts.google.com'
  })}`;
  const bobLoginRes = await request('/api/auth/google-auth', {
    method: 'POST',
    headers: { Origin: 'http://localhost:5173' },
    body: { idToken: bobToken }
  });
  const bobCookiePair = extractSessionCookie(bobLoginRes).split(';')[0];

  const bobIdorGet = await request(`/api/coding/submissions/${seedSubmissionId}`, {
    cookie: bobCookiePair
  });
  assert(bobIdorGet.status === 403, 'User B cannot read User A coding submission (403)');

  const bobIdorDelete = await request(`/api/coding/submissions/${seedSubmissionId}`, {
    method: 'DELETE',
    headers: { Origin: 'http://localhost:5173', 'X-CSRF-Token': bobLoginRes.body.csrfToken },
    cookie: bobCookiePair
  });
  assert(bobIdorDelete.status === 403, 'User B cannot delete User A coding submission (403)');

  // 6. Mass Assignment & Prototype Pollution & NoSQL Injection
  console.log('\n--- 6. Mass Assignment, Prototype Pollution & NoSQL Injection ---');
  const massAssignRes = await request('/api/auth/profile', {
    method: 'PUT',
    headers: { Origin: 'http://localhost:5173', 'X-CSRF-Token': loginRes.body.csrfToken },
    cookie: aliceCookiePair,
    body: JSON.stringify({
      name: 'Alice',
      role: 'admin',
      __proto__: { polluted: true },
      studentProfile: {
        linkedinUrl: 'javascript:alert(1)'
      }
    })
  });
  assert(massAssignRes.status === 400, 'Mass assignment / forbidden role field & javascript: URL rejected by Zod (400)');
  assert(({}).polluted === undefined, 'Object prototype was not polluted');

  const sanitizedNoSql = sanitizeObject({ $gt: '', normal: 'ok', nested: { $ne: null, __proto__: { admin: true } } });
  assert(!('$gt' in sanitizedNoSql) && !('$ne' in sanitizedNoSql.nested), 'MongoDB $-operator keys stripped by sanitizer');
  assert(escapeRegex('(.*)+?^$') === '\\(\\.\\*\\)\\+\\?\\^\\$', 'Regex metacharacters escaped to prevent ReDoS');

  // 7. Backend RCE Prevention in Code Execution Sandbox
  console.log('\n--- 7. Backend RCE Prevention (Isolated --permission Worker) ---');
  const rceAttempt = await BackendCodeExecutionService.execute(
    'code-arr-1',
    `function twoSum() { return process.env.SESSION_SECRET; }`,
    'javascript',
    false,
    [{ input: 'nums = [2,7], target = 9', expectedOutput: '[0,1]' }]
  );
  assert(rceAttempt.status !== 'Accepted', 'RCE payload accessing process.env fails in sandbox');
  assert(!JSON.stringify(rceAttempt).includes(process.env.SESSION_SECRET), 'Sandbox worker has zero access to parent process.env secrets');

  const requireAttempt = await BackendCodeExecutionService.execute(
    'code-arr-1',
    `function twoSum() { return this.constructor.constructor('return process')().version; }`,
    'javascript',
    false,
    [{ input: 'nums = [2,7], target = 9', expectedOutput: '[0,1]' }]
  );
  assert(requireAttempt.status !== 'Accepted' && !JSON.stringify(requireAttempt).includes('v24'), 'VM codeGeneration:strings=false blocks constructor escape');

  // 8. Production Google Auth Mock Bypass Prevention
  console.log('\n--- 8. Production Auth Bypass Prevention ---');
  const prevNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  let mockRejectedInProd = false;
  try {
    await verifyGoogleIdToken(aliceToken);
  } catch {
    mockRejectedInProd = true;
  }
  process.env.NODE_ENV = prevNodeEnv;
  assert(mockRejectedInProd, 'test-mock-token is strictly rejected when NODE_ENV=production');

  // 9. CORS Misconfiguration Check
  console.log('\n--- 9. CORS Strict Allowlist ---');
  const evilCorsRes = await request('/api/health', {
    headers: { Origin: 'https://malicious-site.example' }
  });
  assert(!evilCorsRes.headers['access-control-allow-origin'], 'Evil origin does not receive Access-Control-Allow-Origin');

  const goodCorsRes = await request('/api/health', {
    headers: { Origin: 'https://seekhsetu-h7j4.onrender.com' }
  });
  assert(goodCorsRes.headers['access-control-allow-origin'] === 'https://seekhsetu-h7j4.onrender.com', 'Allowlisted production origin receives exact ACAO header');

  // 10. Security Headers & Cache-Control
  console.log('\n--- 10. HTTP Security Headers & CSP ---');
  const cspHeader = goodCorsRes.headers['content-security-policy'] || '';
  assert(Boolean(cspHeader), 'Content-Security-Policy header is present');
  assert(cspHeader.includes("frame-ancestors 'none'") && cspHeader.includes("object-src 'none'"), 'Server CSP blocks framing and object embeds');
  const renderYaml = fs.readFileSync(path.join(ROOT, 'render.yaml'), 'utf8');
  const prodScriptSrcMatch = renderYaml.match(/script-src\s+([^;]+)/);
  assert(
    Boolean(prodScriptSrcMatch) && !prodScriptSrcMatch[1].includes("'unsafe-inline'") && !prodScriptSrcMatch[1].includes("'unsafe-eval'"),
    'Production CSP script-src omits unsafe-inline and unsafe-eval'
  );
  assert(goodCorsRes.headers['x-content-type-options'] === 'nosniff', 'X-Content-Type-Options: nosniff is set');
  assert(goodCorsRes.headers['referrer-policy'] === 'strict-origin-when-cross-origin', 'Referrer-Policy is set');
  assert(Boolean(goodCorsRes.headers['permissions-policy']), 'Permissions-Policy header is set');
  assert((goodCorsRes.headers['cache-control'] || '').includes('no-store'), 'Cache-Control: no-store set on API responses');
  assert(!goodCorsRes.headers['x-powered-by'], 'X-Powered-By header is disabled');

  // 11. Session Idle & Absolute Expiration
  console.log('\n--- 11. Idle & Absolute Session Expiration ---');
  const aliceRawSid = aliceCookiePair.split('=')[1];
  const aliceSession = memSessions.get(
    Array.from(memSessions.values()).find((s) => s.tokenHash === hashToken(aliceRawSid))._id.toString()
  );
  aliceSession.expiresAt = new Date(Date.now() - 1000);
  const expiredIdleRes = await request('/api/auth/me', { cookie: aliceCookiePair });
  assert(expiredIdleRes.status === 401, 'Idle-expired session is rejected with 401');

  // Re-login Bob and test logout invalidation
  console.log('\n--- 12. Logout Server-Side Session Invalidation ---');
  const logoutRes = await request('/api/auth/logout', {
    method: 'POST',
    headers: { Origin: 'http://localhost:5173', 'X-CSRF-Token': bobLoginRes.body.csrfToken },
    cookie: bobCookiePair
  });
  assert(logoutRes.status === 200, 'POST /api/auth/logout succeeds (200)');
  const afterLogoutMe = await request('/api/auth/me', { cookie: bobCookiePair });
  assert(afterLogoutMe.status === 401, 'Previously valid session cookie is rejected after logout (401)');

  // 13. Password Hashing & Single-Use Reset Token Security
  console.log('\n--- 13. Cryptographic Password & Reset Token Utilities ---');
  const pwHash = await hashPassword('StrongP@ssword!2026');
  assert(pwHash.startsWith('$2') && (await verifyPassword('StrongP@ssword!2026', pwHash)), 'bcrypt (cost 12) password hashing & verification works');
  assert(!(await verifyPassword('WrongPassword!2026', pwHash)), 'Incorrect password fails verification');

  const resetTokenData = generateSingleUseResetToken(15);
  assert(resetTokenData.tokenHash !== resetTokenData.rawToken, 'Reset token is hashed before DB storage');
  assert(verifyResetTokenHash(resetTokenData.rawToken, resetTokenData.tokenHash), 'Constant-time reset token verification succeeds');
  assert(!verifyResetTokenHash('tampered_token', resetTokenData.tokenHash), 'Tampered reset token rejected');

  // 14. Retired Password Reset / Login Endpoints (Non-Enumerating)
  console.log('\n--- 14. Non-Enumerating Retired Endpoints ---');
  const resetReq1 = await request('/api/auth/forgot-password', {
    method: 'POST',
    headers: { Origin: 'http://localhost:5173' },
    body: { email: 'alice@seekhsetu.test' }
  });
  const resetReq2 = await request('/api/auth/forgot-password', {
    method: 'POST',
    headers: { Origin: 'http://localhost:5173' },
    body: { email: 'nonexistent@seekhsetu.test' }
  });
  assert(resetReq1.status === 410 && resetReq2.status === 410 && resetReq1.raw === resetReq2.raw, 'Account existence is never revealed during password recovery');

  // 14b. Email & Password Login Security (HttpOnly Cookie + Non-Enumerating Errors)
  console.log('\n--- 14b. Email & Password Sign-In Security ---');
  const aliceUser = memUsers.get(seedStudentId);
  aliceUser.passwordHash = await hashPassword('ValidS3cure!Pass2026');

  const badPwRes = await request('/api/auth/login', {
    method: 'POST',
    headers: { Origin: 'http://localhost:5173' },
    body: { email: 'alice@seekhsetu.test', password: 'WrongPassword!' }
  });
  const unknownEmailRes = await request('/api/auth/login', {
    method: 'POST',
    headers: { Origin: 'http://localhost:5173' },
    body: { email: 'nobody@seekhsetu.test', password: 'WrongPassword!' }
  });
  const googleOnlyUserRes = await request('/api/auth/login', {
    method: 'POST',
    headers: { Origin: 'http://localhost:5173' },
    body: { email: 'bob@seekhsetu.test', password: 'WrongPassword!' }
  });
  assert(
    badPwRes.status === 401 &&
      unknownEmailRes.status === 401 &&
      googleOnlyUserRes.status === 401 &&
      badPwRes.raw === unknownEmailRes.raw &&
      badPwRes.raw === googleOnlyUserRes.raw,
    'Email/password login returns identical 401 for wrong password, unknown email, and Google-only account'
  );

  const validPwLoginRes = await request('/api/auth/login', {
    method: 'POST',
    headers: { Origin: 'http://localhost:5173' },
    body: { email: 'alice@seekhsetu.test', password: 'ValidS3cure!Pass2026' }
  });
  const pwCookie = extractSessionCookie(validPwLoginRes);
  assert(validPwLoginRes.status === 200, 'POST /api/auth/login accepts valid bcrypt credentials (200)');
  assert(pwCookie.includes('HttpOnly') && pwCookie.includes('SameSite='), 'Email/password login sets HttpOnly SameSite session cookie');
  assert(!validPwLoginRes.raw.includes('passwordHash') && !validPwLoginRes.body?.token, 'Email/password login never exposes passwordHash or raw token');
  assert(Boolean(validPwLoginRes.body?.csrfToken), 'Email/password login returns session-bound CSRF token');

  // 14c. Google-Registered Account Initial Strong Password Setup
  console.log('\n--- 14c. Initial Strong Password Setup (Post-Google Sign-In) ---');
  const bobReloginRes = await request('/api/auth/google-auth', {
    method: 'POST',
    headers: { Origin: 'http://localhost:5173' },
    body: { idToken: bobToken }
  });
  const bobReloginCookie = extractSessionCookie(bobReloginRes).split(';')[0];
  const bobReloginCsrf = bobReloginRes.body?.csrfToken || '';
  assert(bobReloginRes.body?.user?.hasPassword === false, 'Google-only account reports hasPassword: false');

  const unauthSetPwRes = await request('/api/auth/set-password', {
    method: 'POST',
    headers: { Origin: 'http://localhost:5173' },
    body: { password: 'Str0ng!Password#2026', confirmPassword: 'Str0ng!Password#2026' }
  });
  assert(unauthSetPwRes.status === 401, 'Unauthenticated POST /api/auth/set-password rejected (401)');

  const weakPwRes = await request('/api/auth/set-password', {
    method: 'POST',
    headers: { Origin: 'http://localhost:5173', 'X-CSRF-Token': bobReloginCsrf },
    cookie: bobReloginCookie,
    body: { password: 'weak', confirmPassword: 'weak' }
  });
  assert(weakPwRes.status === 400, 'Weak password rejected by strong password policy (400)');

  const mismatchPwRes = await request('/api/auth/set-password', {
    method: 'POST',
    headers: { Origin: 'http://localhost:5173', 'X-CSRF-Token': bobReloginCsrf },
    cookie: bobReloginCookie,
    body: { password: 'Str0ng!Password#2026', confirmPassword: 'Other!Password#2026' }
  });
  assert(mismatchPwRes.status === 400, 'Mismatched password confirmation rejected (400)');

  const emailInPwRes = await request('/api/auth/set-password', {
    method: 'POST',
    headers: { Origin: 'http://localhost:5173', 'X-CSRF-Token': bobReloginCsrf },
    cookie: bobReloginCookie,
    body: { password: 'Bob!SuperStrong#2026', confirmPassword: 'Bob!SuperStrong#2026' }
  });
  assert(emailInPwRes.status === 400, 'Password containing email username rejected (400)');

  const setPwOkRes = await request('/api/auth/set-password', {
    method: 'POST',
    headers: { Origin: 'http://localhost:5173', 'X-CSRF-Token': bobReloginCsrf },
    cookie: bobReloginCookie,
    body: { password: 'Str0ng!Password#2026', confirmPassword: 'Str0ng!Password#2026' }
  });
  const setPwNewCookie = extractSessionCookie(setPwOkRes).split(';')[0];
  const setPwNewCsrf = setPwOkRes.body?.csrfToken || '';
  assert(setPwOkRes.status === 200 && setPwOkRes.body?.user?.hasPassword === true, 'Strong password saved and returns hasPassword: true');
  assert(!setPwOkRes.raw.includes('passwordHash'), 'set-password response never exposes passwordHash');
  assert(Boolean(setPwNewCookie) && setPwNewCookie !== bobReloginCookie, 'Session cookie rotated after password creation');

  const duplicateSetPwRes = await request('/api/auth/set-password', {
    method: 'POST',
    headers: { Origin: 'http://localhost:5173', 'X-CSRF-Token': setPwNewCsrf },
    cookie: setPwNewCookie,
    body: { password: 'An0ther!Strong#2026', confirmPassword: 'An0ther!Strong#2026' }
  });
  assert(duplicateSetPwRes.status === 409, 'Second set-password attempt rejected when password already exists (409)');

  const bobPwLoginRes = await request('/api/auth/login', {
    method: 'POST',
    headers: { Origin: 'http://localhost:5173' },
    body: { email: 'bob@seekhsetu.test', password: 'Str0ng!Password#2026' }
  });
  assert(bobPwLoginRes.status === 200 && bobPwLoginRes.body?.user?.hasPassword === true, 'Google-registered user can subsequently sign in with email & newly created password');

  // 15. XSS / URL Sanitization & Safe JSON Import Checks
  console.log('\n--- 15. XSS Prevention, Safe URLs & Malicious JSON Import Checks ---');
  assert(!isSafeHttpUrl('javascript:alert(1)') && !isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), 'Dangerous URL schemes rejected');
  assert(isSafeHttpUrl('https://github.com/seekhsetu'), 'Valid HTTPS URLs accepted');

  const unauthUploadRes = await request('/api/resume/upload', {
    method: 'POST',
    headers: { Origin: 'http://localhost:5173', 'Content-Type': 'multipart/form-data; boundary=---test' },
    body: '-----test--\r\n'
  });
  assert(unauthUploadRes.status === 401, 'Unauthenticated resume upload is rejected (401)');

  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert(!/<script(?![^>]*\bsrc=)[^>]*>/i.test(indexHtml), 'index.html contains zero inline <script> blocks');

  const viteCfg = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');
  assert(viteCfg.includes('sourcemap: false'), 'Production Vite config disables public source maps');

  // 16. Rate Limiting & Brute-Force Protection
  console.log('\n--- 16. Auth Brute-Force Lockout ---');
  for (let i = 0; i < 6; i++) {
    await request('/api/auth/google-auth', {
      method: 'POST',
      headers: { Origin: 'http://localhost:5173' },
      body: { idToken: 'invalid_token_payload_12345' }
    });
  }
  const lockedOutRes = await request('/api/auth/google-auth', {
    method: 'POST',
    headers: { Origin: 'http://localhost:5173' },
    body: { idToken: 'invalid_token_payload_12345' }
  });
  assert(lockedOutRes.status === 429, 'Repeated failed auth attempts trigger temporary lockout (429)');
} finally {
  server.close();
}

console.log('\n================================================================');
console.log(`SECURITY SUITE SUMMARY: ${passed} Passed, ${failed} Failed`);
console.log('================================================================');
process.exit(failed > 0 ? 1 : 0);
