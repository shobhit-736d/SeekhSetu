import express from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { User } from '../models/User.js';
import { UserProgress } from '../models/UserProgress.js';
import { Session } from '../models/Session.js';
import { authMiddleware, clearSessionCookies } from '../middleware/auth.js';
import {
  authRateLimiter,
  checkAuthLockout,
  recordAuthFailure,
  clearAuthFailures,
  validateRequest,
  isSafeHttpUrl
} from '../middleware/security.js';
import {
  SESSION_IDLE_MINUTES,
  SESSION_ABSOLUTE_HOURS,
  getCookieName,
  getSessionCookieOptions,
  hashToken,
  hashIp,
  deriveCsrfToken,
  HOST_COOKIE_NAME,
  DEV_COOKIE_NAME
} from '../config/security.js';
import { verifyGoogleIdToken } from '../services/googleAuthService.js';
import { verifyPassword, hashPassword, validateStrongPassword } from '../utils/passwordSecurity.js';

const router = express.Router();

// Lazily generated bcrypt hash used for constant-time comparison when account has no password
let cachedDummyHashPromise = null;
function getDummyPasswordHash() {
  if (!cachedDummyHashPromise) {
    cachedDummyHashPromise = hashPassword(crypto.randomBytes(24).toString('hex'));
  }
  return cachedDummyHashPromise;
}

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(254),
  password: z.string().min(1, 'Password is required.').max(256)
}).strict();

const setPasswordSchema = z.object({
  password: z.string().min(1, 'Password is required.').max(128),
  confirmPassword: z.string().min(1, 'Please confirm your password.').max(128)
}).strict().refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match.',
  path: ['confirmPassword']
});

const safeOptionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine((val) => val === '' || isSafeHttpUrl(val), {
    message: 'URL must use http:// or https://'
  });

const googleAuthSchema = z.object({
  idToken: z.string().trim().min(10, 'Google ID token is required.').max(8192),
  confirmLink: z.boolean().optional()
});

const studentProfileUpdateSchema = z.object({
  avatar: z.string().trim().max(300000).optional(),
  avatarType: z.enum(['preset', 'custom', 'initials']).optional(),
  fullName: z.string().trim().max(120).optional(),
  collegeName: z.string().trim().max(200).optional(),
  collegeRollNumber: z.string().trim().max(60).optional(),
  degree: z.string().trim().max(100).optional(),
  branch: z.string().trim().max(120).optional(),
  semester: z.string().trim().max(40).optional(),
  graduationYear: z.string().trim().max(20).optional(),
  careerGoal: z.string().trim().max(150).optional(),
  targetCompanyTier: z.string().trim().max(150).optional(),
  targetPackage: z.string().trim().max(100).optional(),
  linkedinUrl: safeOptionalUrl.optional(),
  githubUrl: safeOptionalUrl.optional(),
  portfolioUrl: safeOptionalUrl.optional(),
  uploadedResumeName: z.string().trim().max(200).optional(),
  uploadedResumeDate: z.string().trim().max(60).optional(),
  uploadedResumeSize: z.string().trim().max(40).optional(),
  bio: z.string().trim().max(1000).optional(),
  notifications: z.object({
    dailyStudyReminder: z.boolean(),
    streakAlerts: z.boolean(),
    weeklyProgressDigest: z.boolean(),
    mockInterviewTips: z.boolean()
  }).strict().optional(),
  privacy: z.object({
    isProfilePublic: z.boolean(),
    showOnLeaderboard: z.boolean(),
    shareActivityWithPeers: z.boolean(),
    allowAiPersonalization: z.boolean()
  }).strict().optional(),
  mockInterviews: z.array(z.object({
    id: z.string().max(80),
    role: z.string().max(120),
    companyTarget: z.string().max(120),
    date: z.string().max(60),
    score: z.number().min(0).max(100),
    durationMinutes: z.number().min(0).max(300),
    feedback: z.string().max(2000),
    strengths: z.string().max(1000),
    areasToImprove: z.string().max(1000)
  }).strict()).max(100).optional(),
  certificates: z.array(z.object({
    id: z.string().max(80),
    title: z.string().max(200),
    credentialId: z.string().max(120),
    issueDate: z.string().max(60),
    recipientName: z.string().max(120),
    module: z.string().max(120),
    score: z.number().min(0).max(100),
    verificationUrl: safeOptionalUrl
  }).strict()).max(100).optional(),
  savedInterviewQuestions: z.array(z.object({
    id: z.string().max(80),
    question: z.string().max(2000),
    topic: z.string().max(120),
    difficulty: z.string().max(30),
    frequency: z.string().max(60),
    answerSummary: z.string().max(4000),
    savedAt: z.string().max(60)
  }).strict()).max(200).optional()
}).strict();

const profileUpdateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  avatar: z.string().trim().max(300000).optional(),
  theme: z.enum(['dark', 'light']).optional(),
  dailyGoalMinutes: z.number().int().min(15).max(720).optional(),
  studentProfile: studentProfileUpdateSchema.optional()
}).strict();

function isValidAvatarValue(val) {
  if (!val) return true;
  if (val.length <= 20 && /^[a-zA-Z0-9_-]+$/.test(val)) return true;
  if (isSafeHttpUrl(val)) return true;
  // Allow only raster data:image URIs (never image/svg+xml which can carry scripts)
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(val);
}

/**
 * Revokes any prior session presented in cookies, creates a fresh server-side session
 * with CSPRNG token, sets an HttpOnly Secure SameSite cookie, and returns a bound CSRF token.
 */
async function issueRotatedSession(req, res, user) {
  // Session Fixation Protection: revoke any pre-existing session cookie
  const existingToken =
    req.cookies?.[getCookieName(req)] ||
    req.cookies?.[HOST_COOKIE_NAME] ||
    req.cookies?.[DEV_COOKIE_NAME];

  if (existingToken && typeof existingToken === 'string') {
    await Session.updateOne(
      { tokenHash: hashToken(existingToken), revokedAt: null },
      { $set: { revokedAt: new Date() } }
    ).catch(() => {});
  }

  const rawSessionToken = crypto.randomBytes(48).toString('base64url');
  const tokenHash = hashToken(rawSessionToken);
  const csrfSecret = crypto.randomBytes(32).toString('hex');

  const now = Date.now();
  const expiresAt = new Date(now + SESSION_IDLE_MINUTES * 60 * 1000);
  const absoluteExpiresAt = new Date(now + SESSION_ABSOLUTE_HOURS * 60 * 60 * 1000);

  const session = await Session.create({
    tokenHash,
    userId: user._id,
    csrfSecret,
    ipHash: hashIp(req.ip),
    userAgent: String(req.headers['user-agent'] || '').slice(0, 256),
    lastActivityAt: new Date(now),
    expiresAt,
    absoluteExpiresAt,
    revokedAt: null
  });

  const cookieName = getCookieName(req);
  const cookieOptions = getSessionCookieOptions(req);
  res.cookie(cookieName, rawSessionToken, cookieOptions);

  const csrfToken = deriveCsrfToken(session._id.toString(), csrfSecret);
  return { session, csrfToken };
}

function serializePublicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    avatar: user.avatar,
    streakDays: user.streakDays,
    hasPassword: Boolean(user.passwordHash),
    preferences: user.preferences,
    studentProfile: user.studentProfile || {},
    createdAt: user.createdAt
  };
}

async function updateStreakAndEnsureProgress(user) {
  const now = new Date();
  const lastActive = new Date(user.lastActiveDate || now);
  const diffHours = (now.getTime() - lastActive.getTime()) / (1000 * 60 * 60);

  if (diffHours >= 20 && diffHours <= 48) {
    user.streakDays = (user.streakDays || 0) + 1;
  } else if (diffHours > 48) {
    user.streakDays = 1;
  }
  user.lastActiveDate = now;
  await user.save();

  const progress = await UserProgress.findOne({ userId: user._id });
  if (!progress) {
    await UserProgress.create({
      userId: user._id,
      completedTopics: new Map(),
      completedDays: new Map(),
      starredDays: [],
      bookmarkedConcepts: [],
      notes: new Map(),
      revisionTasks: [],
      studySessions: [],
      quizAttempts: [],
      incorrectQuestions: [],
      flashcardMastery: new Map(),
      solvedCodingQuestions: [],
      bookmarkedCodingQuestions: []
    });
  }
}

// ==========================================
// 1. EMAIL & PASSWORD SIGN-IN (SESSION COOKIE)
// ==========================================
router.post('/login', authRateLimiter, validateRequest(loginSchema), async (req, res) => {
  const email = req.body.email.toLowerCase();
  const password = req.body.password;
  const ipKey = `ip:${hashIp(req.ip)}`;
  const emailKey = `email:${hashToken(email)}`;

  const ipLockout = checkAuthLockout(ipKey);
  const emailLockout = checkAuthLockout(emailKey);
  if (ipLockout.locked || emailLockout.locked) {
    const retryAfter = Math.max(ipLockout.retryAfterSeconds || 0, emailLockout.retryAfterSeconds || 0);
    return res.status(429).json({
      error: `Too many failed sign-in attempts. Please retry in ${retryAfter} seconds.`
    });
  }

  try {
    const user = await User.findOne({ email });
    const hashToCheck = user?.passwordHash || (await getDummyPasswordHash());
    const passwordMatches = await verifyPassword(password, hashToCheck);

    if (!user || !user.passwordHash || !passwordMatches) {
      recordAuthFailure(ipKey);
      recordAuthFailure(emailKey);
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    clearAuthFailures(ipKey);
    clearAuthFailures(emailKey);

    await updateStreakAndEnsureProgress(user);
    const { csrfToken } = await issueRotatedSession(req, res, user);

    return res.json({
      message: 'Signed in successfully! Welcome back to SeekhSetu.',
      csrfToken,
      user: serializePublicUser(user)
    });
  } catch (err) {
    console.error('Email/password login failure:', err.message);
    return res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
  }
});

// ==========================================
// 2. GOOGLE REGISTRATION & AUTHENTICATION (SESSION COOKIE)
// ==========================================
router.post('/google-auth', authRateLimiter, validateRequest(googleAuthSchema), async (req, res) => {
  const ipKey = `ip:${hashIp(req.ip)}`;
  const lockout = checkAuthLockout(ipKey);
  if (lockout.locked) {
    return res.status(429).json({
      error: `Too many failed authentication attempts. Please retry in ${lockout.retryAfterSeconds} seconds.`
    });
  }

  try {
    const { idToken, confirmLink } = req.body;
    const googleUser = await verifyGoogleIdToken(idToken);
    const { sub, email, name, picture } = googleUser;

    clearAuthFailures(ipKey);

    let user = await User.findOne({ googleId: sub });

    if (user) {
      if (picture && !user.avatar && isSafeHttpUrl(picture)) {
        user.avatar = picture;
      }
      await updateStreakAndEnsureProgress(user);

      const { csrfToken } = await issueRotatedSession(req, res, user);

      return res.json({
        message: 'Google authentication successful! Welcome back to SeekhSetu.',
        isNewUser: false,
        csrfToken,
        user: serializePublicUser(user)
      });
    }

    const existingByEmail = await User.findOne({ email });

    if (existingByEmail) {
      if (existingByEmail.googleId && !existingByEmail.googleId.startsWith('google_') && existingByEmail.googleId !== sub) {
        return res.status(409).json({
          error: 'An account with this email address is already linked to a different Google account.'
        });
      }

      if (confirmLink !== true) {
        return res.status(200).json({
          requiresLinkingConfirmation: true,
          email: existingByEmail.email,
          name: existingByEmail.name,
          message: `An existing SeekhSetu profile was found for ${existingByEmail.email}. Please confirm linking your Google account to retain your learning progress.`
        });
      }

      existingByEmail.googleId = sub;
      if (picture && !existingByEmail.avatar && isSafeHttpUrl(picture)) {
        existingByEmail.avatar = picture;
      }
      existingByEmail.lastActiveDate = new Date();
      await existingByEmail.save();

      const progress = await UserProgress.findOne({ userId: existingByEmail._id });
      if (!progress) {
        await UserProgress.create({
          userId: existingByEmail._id,
          completedTopics: new Map(),
          completedDays: new Map(),
          starredDays: [1, 7]
        });
      }

      const { csrfToken } = await issueRotatedSession(req, res, existingByEmail);

      return res.json({
        message: 'Account successfully linked with Google! Welcome back to SeekhSetu.',
        isNewUser: false,
        linked: true,
        csrfToken,
        user: serializePublicUser(existingByEmail)
      });
    }

    // New user registration (always strictly 'student' role)
    user = new User({
      name: (name || email.split('@')[0]).trim().slice(0, 120),
      email,
      googleId: sub,
      avatar: picture && isSafeHttpUrl(picture) ? picture : '',
      role: 'student',
      streakDays: 1,
      lastActiveDate: new Date()
    });

    await user.save();

    await UserProgress.create({
      userId: user._id,
      completedTopics: new Map(),
      completedDays: new Map(),
      starredDays: [],
      bookmarkedConcepts: [],
      notes: new Map(),
      revisionTasks: [],
      studySessions: [],
      quizAttempts: [],
      incorrectQuestions: [],
      flashcardMastery: new Map(),
      solvedCodingQuestions: [],
      bookmarkedCodingQuestions: []
    });

    const { csrfToken } = await issueRotatedSession(req, res, user);

    return res.status(201).json({
      message: 'Account successfully registered with Google! Welcome to SeekhSetu.',
      isNewUser: true,
      csrfToken,
      user: serializePublicUser(user)
    });
  } catch (err) {
    recordAuthFailure(ipKey);
    console.error('Google auth verification failure:', err.message);
    return res.status(401).json({ error: 'Google authentication failed. Please try signing in again.' });
  }
});

// ==========================================
// 2. LOGOUT, SESSION ROTATION & CSRF
// ==========================================
router.post('/logout', async (req, res) => {
  try {
    if (req.session) {
      req.session.revokedAt = new Date();
      await req.session.save().catch(() => {});
    } else {
      const rawToken =
        req.cookies?.[getCookieName(req)] ||
        req.cookies?.[HOST_COOKIE_NAME] ||
        req.cookies?.[DEV_COOKIE_NAME];
      if (rawToken && typeof rawToken === 'string') {
        await Session.updateOne(
          { tokenHash: hashToken(rawToken), revokedAt: null },
          { $set: { revokedAt: new Date() } }
        ).catch(() => {});
      }
    }
    clearSessionCookies(req, res);
    return res.json({ message: 'Signed out successfully.' });
  } catch {
    clearSessionCookies(req, res);
    return res.status(500).json({ error: 'Failed to complete logout.' });
  }
});

router.post('/logout-all', authMiddleware, async (req, res) => {
  try {
    await Session.updateMany(
      { userId: req.user.id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    clearSessionCookies(req, res);
    return res.json({ message: 'All active sessions invalidated.' });
  } catch {
    return res.status(500).json({ error: 'Failed to invalidate all sessions.' });
  }
});

router.post('/rotate-session', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      clearSessionCookies(req, res);
      return res.status(401).json({ error: 'Session user not found.' });
    }
    const { csrfToken } = await issueRotatedSession(req, res, user);
    return res.json({ csrfToken });
  } catch {
    return res.status(500).json({ error: 'Failed to rotate session.' });
  }
});

router.get('/csrf', (req, res) => {
  return res.json({ csrfToken: req.csrfToken || null });
});

// ==========================================
// 3. RETIRED LEGACY ENDPOINTS (410 GONE, NON-ENUMERATING)
// ==========================================
const retiredAuthHandler = (_req, res) => {
  res.status(410).json({
    error: 'Legacy OTP and password recovery endpoints are retired. Please sign in with email & password or register with Google.'
  });
};

router.post('/register-request', authRateLimiter, retiredAuthHandler);
router.post('/verify-register', authRateLimiter, retiredAuthHandler);
router.post('/login-request', authRateLimiter, retiredAuthHandler);
router.post('/verify-login', authRateLimiter, retiredAuthHandler);
router.post('/resend-code', authRateLimiter, retiredAuthHandler);
router.post('/register', authRateLimiter, retiredAuthHandler);
router.post('/forgot-password', authRateLimiter, retiredAuthHandler);
router.post('/reset-password', authRateLimiter, retiredAuthHandler);

// ==========================================
// 4. GET CURRENT AUTHENTICATED USER
// ==========================================
router.get('/me', authMiddleware, async (req, res) => {
  try {
    // Select passwordHash only in memory to compute hasPassword boolean; serializePublicUser never exposes it
    const user = await User.findById(req.user.id).select('-resetPasswordToken -resetPasswordExpires -googleId');
    if (!user) {
      clearSessionCookies(req, res);
      return res.status(404).json({ error: 'User profile not found.' });
    }

    return res.json({
      ...serializePublicUser(user),
      csrfToken: req.csrfToken
    });
  } catch {
    return res.status(500).json({ error: 'Unable to load profile.' });
  }
});

// ==========================================
// 4b. SET INITIAL STRONG PASSWORD (FOR GOOGLE-REGISTERED ACCOUNTS)
// ==========================================
router.post('/set-password', authMiddleware, authRateLimiter, validateRequest(setPasswordSchema), async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      clearSessionCookies(req, res);
      return res.status(404).json({ error: 'User not found.' });
    }

    if (user.passwordHash) {
      return res.status(409).json({
        error: 'A password is already set for this account.'
      });
    }

    const strengthError = validateStrongPassword(req.body.password, user.email);
    if (strengthError) {
      return res.status(400).json({ error: strengthError });
    }

    user.passwordHash = await hashPassword(req.body.password);
    await user.save();

    // Rotate session cookie after credential change
    const { csrfToken } = await issueRotatedSession(req, res, user);

    return res.json({
      message: 'Password created successfully! You can now sign in with your email and password.',
      csrfToken,
      user: serializePublicUser(user)
    });
  } catch {
    return res.status(500).json({ error: 'Failed to create account password. Please try again.' });
  }
});

// ==========================================
// 5. UPDATE USER PROFILE & PREFERENCES (STRICT WHITELIST)
// ==========================================
router.put('/profile', authMiddleware, validateRequest(profileUpdateSchema), async (req, res) => {
  try {
    const { name, avatar, theme, dailyGoalMinutes, studentProfile } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    if (avatar !== undefined && !isValidAvatarValue(avatar)) {
      return res.status(400).json({ error: 'Invalid avatar format.' });
    }
    if (studentProfile?.avatar !== undefined && !isValidAvatarValue(studentProfile.avatar)) {
      return res.status(400).json({ error: 'Invalid profile avatar format.' });
    }

    if (name !== undefined) user.name = name;
    if (avatar !== undefined) user.avatar = avatar;
    if (theme !== undefined) user.preferences.theme = theme;
    if (dailyGoalMinutes !== undefined) user.preferences.dailyGoalMinutes = dailyGoalMinutes;

    if (studentProfile) {
      const existing = user.studentProfile
        ? (user.studentProfile.toObject ? user.studentProfile.toObject() : { ...user.studentProfile })
        : {};
      // Never overwrite server-managed fields (enrolledTracks, activeTrack, jobApplications, bookmarkedOpportunities)
      user.studentProfile = {
        ...existing,
        ...studentProfile
      };
    }

    await user.save();

    return res.json({
      message: 'Profile updated successfully',
      user: serializePublicUser(user)
    });
  } catch {
    return res.status(500).json({ error: 'Failed to update profile.' });
  }
});

router.put('/change-password', authMiddleware, (_req, res) => {
  res.status(410).json({
    error: 'SeekhSetu accounts are secured with Google Single Sign-On (Google SSO).'
  });
});

export default router;
