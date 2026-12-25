import express from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { ContactMessage } from '../models/ContactMessage.js';
import { authMiddleware, adminMiddleware, optionalAuthMiddleware } from '../middleware/auth.js';
import { hashIp } from '../config/security.js';
import { isValidObjectId, isSafeHttpUrl, validateRequest } from '../middleware/security.js';
import { sendContactNotificationEmail } from '../services/emailService.js';

const router = express.Router();

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test' && process.env.ENABLE_RATE_LIMIT_IN_TEST !== 'true',
  message: {
    error: 'Too many messages submitted from this IP address. Please wait a few minutes before trying again.'
  }
});

const sanitizeString = (str) => {
  if (typeof str !== 'string') return '';
  return str
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<[^>]+>/g, '')
    .trim();
};

const ALLOWED_CATEGORIES = [
  'general',
  'support',
  'feedback',
  'bug_report',
  'feature_request',
  'content_issue',
  'ui_ux',
  'partnership'
];

const contactPostSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  subject: z.string().trim().min(3).max(150),
  message: z.string().trim().min(10).max(3000),
  category: z.enum([
    'general',
    'support',
    'feedback',
    'bug_report',
    'feature_request',
    'content_issue',
    'ui_ux',
    'partnership'
  ]).optional().default('general'),
  pageUrl: z.string().trim().max(500).optional().default('')
}).strict();

const statusPatchSchema = z.object({
  status: z.enum(['unread', 'read', 'in_progress', 'resolved', 'archived'])
}).strict();

router.post('/', contactLimiter, optionalAuthMiddleware, validateRequest(contactPostSchema), async (req, res) => {
  try {
    const { name, email, subject, message, category, pageUrl } = req.body;

    const cleanName = sanitizeString(name);
    const cleanEmail = sanitizeString(email).toLowerCase();
    const cleanSubject = sanitizeString(subject);
    const cleanMessage = sanitizeString(message);
    const cleanPageUrl = pageUrl && isSafeHttpUrl(pageUrl) ? pageUrl.slice(0, 500) : '';

    if (cleanName.length < 2 || cleanSubject.length < 3 || cleanMessage.length < 10) {
      return res.status(400).json({ error: 'Invalid contact message content.' });
    }

    const safeCategory = ALLOWED_CATEGORIES.includes(category) ? category : 'general';

    const contactDoc = await ContactMessage.create({
      name: cleanName,
      email: cleanEmail,
      subject: cleanSubject,
      message: cleanMessage,
      category: safeCategory,
      pageUrl: cleanPageUrl,
      userId: req.user?.id || null,
      status: 'unread',
      ip: hashIp(req.ip),
      userAgent: String(req.headers['user-agent'] || '').slice(0, 256)
    });

    sendContactNotificationEmail({
      name: cleanName,
      email: cleanEmail,
      subject: cleanSubject,
      message: cleanMessage,
      category: safeCategory,
      pageUrl: cleanPageUrl
    }).catch((err) => {
      console.warn('Contact email dispatch notice:', err.message);
    });

    return res.status(201).json({
      success: true,
      message: 'Thank you! Your message has been received by the SeekhSetu team.',
      id: contactDoc._id
    });
  } catch {
    return res.status(500).json({
      error: 'An unexpected error occurred while saving your message. Please try again.'
    });
  }
});

router.get('/', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const pageNum = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '50'), 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const filter = {};
    if (category && ALLOWED_CATEGORIES.includes(category)) {
      filter.category = category;
    }
    if (status && ['unread', 'read', 'in_progress', 'resolved', 'archived'].includes(status)) {
      filter.status = status;
    }

    const [messages, total] = await Promise.all([
      ContactMessage.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      ContactMessage.countDocuments(filter)
    ]);

    return res.json({
      success: true,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      messages
    });
  } catch {
    return res.status(500).json({ error: 'Failed to retrieve messages.' });
  }
});

router.patch('/:id/status', authMiddleware, adminMiddleware, validateRequest(statusPatchSchema), async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid message ID.' });
    }

    const { status } = req.body;
    const updated = await ContactMessage.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ error: 'Message not found.' });
    }

    return res.json({
      success: true,
      message: 'Status updated successfully.',
      data: updated
    });
  } catch {
    return res.status(500).json({ error: 'Failed to update message status.' });
  }
});

export default router;
