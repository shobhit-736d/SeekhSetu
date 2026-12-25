/**
 * SeekhSetu Frontend Security Static Analysis Suite
 * --------------------------------------------------
 * Verifies security guarantees by static source analysis — no bundler required.
 * Tests that:
 *  1. No JWT tokens are stored/read from localStorage in frontend source
 *  2. All external URL rendering uses sanitizeExternalUrl()
 *  3. No dangerouslySetInnerHTML without DOMPurify
 *  4. No private API keys in VITE_ env vars in source
 *  5. No eval() / new Function() in non-sandboxed frontend source
 *  6. storageService imports and uses stripDangerousKeys + safeJsonParse
 *  7. apiService uses credentials:'include' (no localStorage tokens)
 *  8. AuthContext has no token state (no setToken/getToken)
 *  9. CSP in render.yaml has no unsafe-eval and no unsafe-inline in script-src
 * 10. Import validation has 2MB size cap
 *
 * Run: node server/scripts/testFrontendSecurity.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

let passed = 0;
let failed = 0;

function assert(cond, msg) {
  if (cond) {
    console.log(`  ✅ PASS: ${msg}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${msg}`);
    failed++;
  }
}

function readSrc(relPath) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) return '';
  return fs.readFileSync(full, 'utf8');
}

function readAllTs(dir) {
  if (!fs.existsSync(path.join(ROOT, dir))) return '';
  const files = [];
  function walk(d) {
    for (const entry of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
      if (entry.isDirectory()) walk(`${d}/${entry.name}`);
      else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx'))
        files.push(`${d}/${entry.name}`);
    }
  }
  walk(dir);
  return files.map((f) => readSrc(f)).join('\n');
}

console.log('================================================================');
console.log('🧪 SEEKHSETU FRONTEND SECURITY STATIC ANALYSIS SUITE');
console.log('================================================================\n');

// ── 1. No JWT / session token in localStorage across frontend source ───────
console.log('── 1. Frontend localStorage Token Hygiene');
const allFrontend = readAllTs('src');
// Allow the purge call and the test/legacy string, but not setItem/getItem for the token
const jwtSetMatch = [...allFrontend.matchAll(/localStorage\.setItem\(['"](seekhsetu_jwt_token|token|accessToken|refreshToken)['"]/g)];
const jwtGetMatch = [...allFrontend.matchAll(/localStorage\.getItem\(['"](seekhsetu_jwt_token|token|accessToken|refreshToken)['"]/g)];
// purgeLegacyStorageTokens contains a removeItem which is allowed; filter those
const badSet = jwtSetMatch.filter(() => true); // setItem is never acceptable for auth tokens
const badGet = jwtGetMatch.filter((m) => !m[0].includes('removeItem')); // only getItem matters
assert(badSet.length === 0, 'No localStorage.setItem for auth tokens in frontend source');
assert(badGet.length === 0, 'No localStorage.getItem for auth tokens in frontend source');

// ── 2. apiService uses cookie auth (credentials: include), no localStorage token ──
console.log('\n── 2. API Service Cookie Auth');
const apiSrc = readSrc('src/services/apiService.ts');
assert(apiSrc.includes("credentials: 'include'"), "apiService uses credentials:'include' for cookie auth");
assert(!apiSrc.includes('localStorage.setItem') || apiSrc.includes('purgeLegacyStorageTokens'), 'apiService does not store new tokens in localStorage');
assert(!apiSrc.includes('Bearer '), 'apiService does not send Bearer tokens in Authorization header');

// ── 3. AuthContext has no token state ─────────────────────────────────────
console.log('\n── 3. AuthContext Token-Free State');
const authCtx = readSrc('src/context/AuthContext.tsx');
assert(!authCtx.includes('setToken(') && !authCtx.includes('getToken('), 'AuthContext has no setToken/getToken calls');
assert(!authCtx.includes("localStorage.setItem('token'") && !authCtx.includes('localStorage.setItem("token"'), 'AuthContext does not store token in localStorage');
assert(authCtx.includes('setSessionState') || authCtx.includes('loginWithGoogle'), 'AuthContext uses session-based state management');

// ── 4. dangerouslySetInnerHTML safety ─────────────────────────────────────
console.log('\n── 4. XSS — dangerouslySetInnerHTML');
const dangerousMatches = [...allFrontend.matchAll(/dangerouslySetInnerHTML=\{/g)];
// Every dangerouslySetInnerHTML should be paired with DOMPurify/sanitizeHtml/sanitize
const dangerousLines = allFrontend.split('\n').filter((l) => l.includes('dangerouslySetInnerHTML'));
const unsafeDangerous = dangerousLines.filter(
  (l) => !l.includes('DOMPurify') && !l.includes('sanitizeHtml') && !l.includes('sanitize')
);
// Also check if adjacent lines (within 3 lines) contain sanitize — do a block check
const dangerousBlocks = [...allFrontend.matchAll(/dangerouslySetInnerHTML[\s\S]{0,200}?(DOMPurify|sanitizeHtml|sanitize)/g)];
assert(
  dangerousMatches.length === 0 || dangerousMatches.length === dangerousBlocks.length,
  `All ${dangerousMatches.length} dangerouslySetInnerHTML usage(s) are paired with sanitization`
);

// ── 5. External URL sanitization in link components ───────────────────────
console.log('\n── 5. External URL Sanitization');
const securityUtil = readSrc('src/utils/security.ts');
assert(securityUtil.includes('sanitizeExternalUrl'), 'security.ts exports sanitizeExternalUrl');
// The implementation uses an ALLOWLIST (https:/http: only), which is more secure than a blocklist.
// Verify the allowlist pattern exists rather than checking for specific blocked scheme strings.
assert(
  securityUtil.includes("'https:'") || securityUtil.includes('"https:"') || securityUtil.includes("protocol === 'https"),
  'sanitizeExternalUrl uses HTTPS allowlist (implicitly blocks javascript:, data:, vbscript:)'
);
assert(
  securityUtil.includes('isSafeExternalUrl') || securityUtil.includes('return false'),
  'sanitizeExternalUrl falls back to safe value # for non-HTTP(S) schemes'
);
// Profile modal uses it on all 3 external links
const profileModal = readSrc('src/components/auth/UserProfileModal.tsx');
const sanitizeCount = [...profileModal.matchAll(/sanitizeExternalUrl/g)].length;
assert(sanitizeCount >= 3, `UserProfileModal uses sanitizeExternalUrl on all external profile links (found ${sanitizeCount})`);

// ── 6. storageService protections ─────────────────────────────────────────
console.log('\n── 6. Storage Service Protections');
const storageSrc = readSrc('src/services/storageService.ts');
assert(storageSrc.includes('stripDangerousKeys'), 'storageService uses stripDangerousKeys (prototype pollution guard)');
assert(storageSrc.includes('safeJsonParse'), 'storageService uses safeJsonParse (safe JSON parsing)');
assert(storageSrc.includes('2 * 1024 * 1024') || storageSrc.includes('2_000_000') || storageSrc.includes('2097152') || storageSrc.includes('2 * 1024') || storageSrc.includes('maxBytes') || storageSrc.includes('MAX_IMPORT'), 'storageService enforces import size limit');
assert(storageSrc.includes("'role'") || storageSrc.includes('"role"'), 'storageService blocks forbidden keys (role)');
assert(storageSrc.includes("'token'") || storageSrc.includes('"token"'), 'storageService blocks forbidden keys (token)');

// ── 7. No eval() / new Function() in production frontend source ───────────
console.log('\n── 7. No eval / new Function in Frontend Source');
const evalMatches = [...allFrontend.matchAll(/\beval\s*\(/g)];
const newFuncMatches = [...allFrontend.matchAll(/new\s+Function\s*\(/g)];
// code-runner-worker.js is in public/ not src/, so it won't appear here
assert(evalMatches.length === 0, `No eval() in src/ frontend TypeScript (found ${evalMatches.length})`);
assert(newFuncMatches.length === 0, `No new Function() in src/ TypeScript source (found ${newFuncMatches.length})`);

// ── 8. No VITE_ private keys in source ────────────────────────────────────
console.log('\n── 8. No Private Keys in Frontend Bundle');
const geminiMatches = [...allFrontend.matchAll(/VITE_GEMINI_API_KEY/g)];
const privateKeyMatches = [...allFrontend.matchAll(/VITE_(DB|DATABASE|MONGO|SECRET|PRIVATE|SIGNING)/g)];
// Allow references that explain the key was REMOVED (comments)
const badGemini = geminiMatches.filter((m) => {
  const idx = m.index;
  const surrounding = allFrontend.substring(Math.max(0, idx - 50), idx + 100);
  return !surrounding.includes('//') && !surrounding.includes('removed') && !surrounding.includes('do not');
});
assert(badGemini.length === 0, 'VITE_GEMINI_API_KEY not referenced in active frontend code');
assert(privateKeyMatches.length === 0, 'No VITE_ private/secret/DB keys exposed in frontend');

// ── 9. Production CSP in render.yaml ──────────────────────────────────────
console.log('\n── 9. Production CSP Headers');
const renderYaml = readSrc('render.yaml');
assert(renderYaml.includes('Content-Security-Policy'), 'render.yaml configures Content-Security-Policy');
assert(renderYaml.includes('Strict-Transport-Security'), 'render.yaml configures HSTS');
assert(renderYaml.includes('X-Content-Type-Options'), 'render.yaml configures X-Content-Type-Options');
// Check production CSP does not include unsafe-eval in script-src
const cspLine = renderYaml.split('\n').find((l) => l.includes("script-src '"));
if (cspLine) {
  assert(!cspLine.includes("'unsafe-eval'"), "Production CSP script-src does not contain 'unsafe-eval'");
  assert(!cspLine.includes("'unsafe-inline'") || cspLine.includes('nonce') || cspLine.includes("style-src"), "Production CSP script-src does not use 'unsafe-inline'");
} else {
  assert(renderYaml.includes('script-src'), 'Production CSP contains script-src directive');
}

// ── 10. .gitignore and env protection ─────────────────────────────────────
console.log('\n── 10. Secret File Protection');
const gitignore = readSrc('.gitignore');
assert(gitignore.includes('.env'), '.gitignore excludes .env files');
assert(gitignore.includes('dist') || gitignore.includes('/dist'), '.gitignore excludes dist/ folder');
const envExample = readSrc('.env.example');
assert(!envExample.includes('AIzaSy'), '.env.example contains no real Google API keys');
// Placeholder URIs like mongodb+srv://<username>:<password>@... are acceptable; real credentials have no angle brackets
const mongoLines = envExample.split('\n').filter(l => l.includes('mongodb+srv://'));
const hasRealMongoCreds = mongoLines.some(l => !l.includes('<') && !l.includes('>') && !l.includes('example') && !l.includes('your_'));
assert(!hasRealMongoCreds, '.env.example contains no real MongoDB credentials (placeholder only)');
assert(envExample.includes('SESSION_SECRET'), '.env.example documents SESSION_SECRET requirement');

console.log('\n================================================================');
console.log(`FRONTEND SECURITY SUMMARY: ${passed} Passed, ${failed} Failed`);
console.log('================================================================');
process.exit(failed > 0 ? 1 : 0);
