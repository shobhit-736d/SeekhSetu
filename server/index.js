import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

import { getAllowedOrigins, getServerSecret } from './config/security.js';
import { attachSessionMiddleware } from './middleware/auth.js';
import {
  csrfProtectionMiddleware,
  globalApiLimiter,
  noCacheMiddleware,
  nosqlAndPrototypeSanitizer,
  originValidationMiddleware
} from './middleware/security.js';

// Routes
import authRoutes from './routes/authRoutes.js';
import progressRoutes from './routes/progressRoutes.js';
import codingRoutes from './routes/codingRoutes.js';
import aptitudeRoutes from './routes/aptitudeRoutes.js';
import communicationRoutes from './routes/communicationRoutes.js';
import resumeRoutes from './routes/resumeRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import contactRoutes from './routes/contactRoutes.js';
import careerRoutes from './routes/careerRoutes.js';
import assessmentRoutes from './routes/assessmentRoutes.js';
import interviewRoutes from './routes/interviewRoutes.js';

dotenv.config();

// Fail fast in production if required secrets are missing or weak
getServerSecret();

const app = express();
const PORT = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === 'production';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDistPath = path.resolve(__dirname, '../dist');

app.disable('x-powered-by');
app.set('trust proxy', 1);

const allowedOrigins = getAllowedOrigins();

// Strict Production & Development HTTP Security Headers
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'same-site' },
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
  hsts: isProduction
    ? { maxAge: 31536000, includeSubDomains: true, preload: true }
    : false,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: isProduction
        ? ["'self'", 'https://accounts.google.com/gsi/client', 'https://cdn.jsdelivr.net']
        : ["'self'", 'https://accounts.google.com/gsi/client', 'https://cdn.jsdelivr.net', "'unsafe-eval'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://accounts.google.com/gsi/style', 'https://cdn.jsdelivr.net'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'https://cdn.jsdelivr.net', 'data:'],
      imgSrc: ["'self'", 'data:', 'blob:', 'https://lh3.googleusercontent.com'],
      connectSrc: isProduction
        ? ["'self'", ...allowedOrigins, 'https://accounts.google.com/gsi/', 'https://cdn.jsdelivr.net']
        : ["'self'", ...allowedOrigins, 'ws://localhost:5173', 'ws://127.0.0.1:5173', 'https://accounts.google.com/gsi/', 'https://cdn.jsdelivr.net'],
      frameSrc: ['https://accounts.google.com/gsi/'],
      workerSrc: ["'self'", 'blob:'],
      frameAncestors: ["'none'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"]
    }
  }
}));

// Permissions-Policy header
app.use((_req, res, next) => {
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(self), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=()'
  );
  next();
});

// Strict CORS Allowlist (no wildcard or permissive fallback)
app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    const normalized = origin.replace(/\/+$/, '');
    if (allowedOrigins.includes(normalized)) {
      return callback(null, true);
    }
    const corsError = new Error('CORS origin not allowed');
    corsError.status = 403;
    return callback(corsError, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'X-Requested-With']
}));

app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(nosqlAndPrototypeSanitizer);

// Apply API caching headers, rate limits, session resolution, origin checks, and CSRF enforcement
app.use('/api', noCacheMiddleware);
app.use('/api', globalApiLimiter);
app.use('/api', attachSessionMiddleware);
app.use('/api', originValidationMiddleware);
app.use('/api', csrfProtectionMiddleware);

// Serve static frontend assets if built dist exists
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
}

// Health Check (no sensitive internals exposed)
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'online',
    service: 'SeekhSetu Placement OS API Server',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString()
  });
});

// Mount API Routes
app.use('/api/auth', authRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/coding', codingRoutes);
app.use('/api/aptitude', aptitudeRoutes);
app.use('/api/communication', communicationRoutes);
app.use('/api/resume', resumeRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/careers', careerRoutes);
app.use('/api/assessments', assessmentRoutes);
app.use('/api/careers/assessments', assessmentRoutes);
app.use('/api/interviews', interviewRoutes);
app.use('/api/careers/interviews', interviewRoutes);

app.get('/', (_req, res) => {
  const indexPath = path.join(clientDistPath, 'index.html');
  if (fs.existsSync(indexPath)) {
    return res.sendFile(indexPath);
  }
  res.json({
    status: 'online',
    service: 'SeekhSetu Placement OS API Server',
    health: '/api/health',
    timestamp: new Date().toISOString()
  });
});

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({
      error: 'API endpoint not found'
    });
  }

  const indexPath = path.join(clientDistPath, 'index.html');
  if (fs.existsSync(indexPath)) {
    return res.sendFile(indexPath);
  }

  next();
});

// Global Error Handler (never leaks internal stack traces or raw DB error strings)
app.use((err, _req, res, _next) => {
  const status = err?.status && err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status >= 500) {
    console.error('Unhandled Server Error:', err?.message || err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
  return res.status(status).json({ error: err?.message || 'Request rejected' });
});

// Connect to MongoDB
const MONGO_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/seekhsetu_db';

if (process.env.NODE_ENV !== 'test') {
  mongoose.connect(MONGO_URI, { dbName: 'seekhsetu_db' })
    .then(() => {
      console.log(`Connected to MongoDB (${mongoose.connection.name}) successfully.`);
    })
    .catch((err) => {
      console.error('MongoDB connection error:', err.message);
    });

  let activeServer = null;

  function startServer(port, retries = 5) {
    const server = app.listen(port, () => {
      activeServer = server;
      console.log(`SeekhSetu Placement OS API server running on port ${port}`);
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        if (retries > 0) {
          setTimeout(() => {
            try { server.close(); } catch {}
            startServer(port, retries - 1);
          }, 1200);
          return;
        }
        console.error(`Port ${port} is occupied.`);
        process.exit(1);
      } else {
        console.error('Server startup error:', err.message);
        process.exit(1);
      }
    });
  }

  startServer(PORT);

  const cleanShutdown = async () => {
    if (activeServer) {
      try { activeServer.close(); } catch {}
    }
    await mongoose.disconnect().catch(() => {});
    process.exit(0);
  };

  process.on('SIGINT', cleanShutdown);
  process.on('SIGTERM', cleanShutdown);
}

export default app;
