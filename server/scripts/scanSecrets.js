import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const EXCLUDED_DIRS = new Set(['node_modules', '.git', '.system_generated']);
const EXCLUDED_FILES = new Set(['.env', 'server/.env', 'scanSecrets.js', 'testSecuritySuite.js', 'testFrontendSecurity.mjs', 'test-google-auth.js', 'testPhase6.js']);

const RULES = [
  {
    id: 'GOOGLE_API_KEY',
    regex: /AIzaSy[0-9A-Za-z_-]{20,}/g,
    message: 'Potential hardcoded Google/Gemini API key detected'
  },
  {
    id: 'MONGODB_CREDENTIALS',
    regex: /mongodb\+srv:\/\/(?!<username>)[^:\s"']+:[^@\s"']+@/g,
    message: 'Potential hardcoded MongoDB Atlas URI credentials detected'
  },
  {
    id: 'HARDCODED_JWT_FALLBACK',
    regex: /seekhsetu_super_secure_jwt_secret_key_2026_prod/g,
    message: 'Compromised hardcoded JWT secret detected'
  },
  {
    id: 'VITE_PRIVATE_SECRET_REF',
    regex: /VITE_(GEMINI_API_KEY|JWT_SECRET|SESSION_SECRET|MONGODB_URI|EMAIL_PASS)/g,
    message: 'Forbidden VITE_ private secret variable reference detected',
    allowFiles: new Set(['vite.config.ts'])
  },
  {
    id: 'FRONTEND_LOCALSTORAGE_TOKEN',
    regex: /localStorage\.(getItem|setItem)\(\s*['"]seekhsetu_jwt_token['"]/g,
    message: 'JWT stored in localStorage detected'
  },
  {
    id: 'BACKEND_NEW_FUNCTION',
    regex: /\bnew\s+Function\s*\(/g,
    message: 'Unsafe new Function() detected',
    allowDirs: new Set(['public']),
    allowFiles: new Set(['code-runner-worker.js'])
  },
  {
    id: 'FRONTEND_MOCK_AUTH',
    regex: /test-mock-token:/g,
    message: 'Mock auth token detected outside test-only backend module',
    allowFiles: new Set(['googleAuthService.js'])
  }
];

function walk(dir, results = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (EXCLUDED_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, results);
    } else if (/\.(js|mjs|cjs|ts|tsx|html|json|yml|yaml|example)$/i.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

const files = walk(ROOT);
const findings = [];

for (const file of files) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const base = path.basename(file);
  if (EXCLUDED_FILES.has(rel) || EXCLUDED_FILES.has(base)) continue;
  if (rel.endsWith('package-lock.json')) continue;

  const content = fs.readFileSync(file, 'utf8');
  for (const rule of RULES) {
    if (rule.allowFiles?.has(base) || rule.allowFiles?.has(rel)) continue;
    const topDir = rel.split('/')[0];
    if (rule.allowDirs?.has(topDir)) continue;

    rule.regex.lastIndex = 0;
    if (rule.regex.test(content)) {
      findings.push({ file: rel, rule: rule.id, message: rule.message });
    }
  }
}

if (findings.length > 0) {
  console.error('❌ Secret & Security Static Scan FAILED:');
  for (const f of findings) {
    console.error(`  - [${f.rule}] ${f.file}: ${f.message}`);
  }
  process.exit(1);
}

console.log(`✅ Secret & Security Static Scan PASSED across ${files.length} files (including dist/ if built).`);
