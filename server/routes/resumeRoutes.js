import express from 'express';
import multer from 'multer';
import path from 'path';
import { z } from 'zod';
import { ResumeDoc } from '../models/ResumeDoc.js';
import { BackendAtsService } from '../services/atsService.js';
import { extractTextFromDocument } from '../services/documentParserService.js';
import { authMiddleware } from '../middleware/auth.js';
import { isValidObjectId, validateRequest } from '../middleware/security.js';

const router = express.Router();

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain'
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(new Error('Only PDF, DOCX, and TXT resume files are permitted.'));
    }
    cb(null, true);
  }
});

function validateMagicBytes(buffer, ext) {
  if (!buffer || buffer.length === 0) return false;
  if (ext === '.pdf') {
    return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (ext === '.docx') {
    // ZIP container magic bytes: PK\x03\x04
    return buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
  }
  if (ext === '.txt') {
    // Reject binary null bytes in plain text files
    return !buffer.includes(0x00);
  }
  return false;
}

const analyzeSchema = z.object({
  resumeText: z.string().trim().min(10, 'Resume text is required.').max(50000),
  jobDescription: z.string().trim().max(10000).optional().default('')
}).strict();

const resumeProfileSchema = z.object({
  profile: z.record(z.string().max(80), z.any())
}).strict();

// Upload and analyze resume document (authenticated)
router.post('/upload', authMiddleware, (req, res, next) => {
  upload.single('resume')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Invalid resume file upload.' });
    }
    next();
  });
}, async (req, res) => {
  try {
    const file = req.file;
    const jobDescription = typeof req.body?.jobDescription === 'string'
      ? req.body.jobDescription.slice(0, 10000)
      : '';

    if (!file) {
      return res.status(400).json({ error: 'No resume file uploaded.' });
    }

    const safeFileName = path.basename(file.originalname || 'resume.txt').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
    const ext = path.extname(safeFileName).toLowerCase();

    if (!validateMagicBytes(file.buffer, ext)) {
      return res.status(400).json({ error: 'Uploaded file contents do not match its declared format.' });
    }

    const rawText = await extractTextFromDocument(file.buffer, safeFileName);
    const evaluation = BackendAtsService.evaluateResume(rawText, jobDescription);

    const doc = new ResumeDoc({
      userId: req.user.id,
      fileName: safeFileName,
      fileSize: file.size,
      rawText,
      targetJobDescription: jobDescription,
      atsScore: evaluation.overallScore,
      breakdown: evaluation
    });

    await doc.save();

    res.status(200).json({
      message: 'Resume analyzed successfully',
      docId: doc._id.toString(),
      fileName: safeFileName,
      rawText,
      atsScore: evaluation.overallScore,
      evaluation,
      createdAt: doc.createdAt
    });
  } catch (err) {
    console.error('Resume upload error:', err.message);
    res.status(500).json({ error: 'Failed to process uploaded resume.' });
  }
});

// Analyze raw text directly (authenticated)
router.post('/analyze', authMiddleware, validateRequest(analyzeSchema), async (req, res) => {
  try {
    const { resumeText, jobDescription } = req.body;
    const evaluation = BackendAtsService.evaluateResume(resumeText, jobDescription);
    res.json(evaluation);
  } catch {
    res.status(500).json({ error: 'Resume analysis failed.' });
  }
});

// List authenticated user's resume documents (STRICT USER ISOLATION)
router.get('/documents', authMiddleware, async (req, res) => {
  try {
    const docs = await ResumeDoc.find({ userId: req.user.id })
      .select('-rawText')
      .sort({ createdAt: -1 })
      .limit(50);

    res.json(docs.map((d) => ({
      id: d._id.toString(),
      fileName: d.fileName,
      fileSize: d.fileSize,
      targetJobDescription: d.targetJobDescription,
      atsScore: d.atsScore,
      breakdown: d.breakdown,
      createdAt: d.createdAt
    })));
  } catch {
    res.status(500).json({ error: 'Failed to retrieve resume documents.' });
  }
});

// Get a single resume document by ID with ownership verification
router.get('/documents/:id', authMiddleware, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid document ID.' });
    }

    const doc = await ResumeDoc.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ error: 'Resume document not found.' });
    }

    if (doc.userId.toString() !== req.user.id.toString()) {
      return res.status(403).json({ error: 'Access denied: You do not have permission to view this resume.' });
    }

    res.json({
      id: doc._id.toString(),
      fileName: doc.fileName,
      fileSize: doc.fileSize,
      rawText: doc.rawText,
      targetJobDescription: doc.targetJobDescription,
      atsScore: doc.atsScore,
      breakdown: doc.breakdown,
      improvedDraft: doc.improvedDraft,
      createdAt: doc.createdAt
    });
  } catch {
    res.status(500).json({ error: 'Failed to retrieve resume document.' });
  }
});

// Delete a resume document with ownership verification
router.delete('/documents/:id', authMiddleware, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid document ID.' });
    }

    const doc = await ResumeDoc.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ error: 'Resume document not found.' });
    }

    if (doc.userId.toString() !== req.user.id.toString()) {
      return res.status(403).json({ error: 'Access denied: You cannot delete another user\'s resume.' });
    }

    await ResumeDoc.findByIdAndDelete(req.params.id);
    res.json({ message: 'Resume document deleted successfully' });
  } catch {
    res.status(500).json({ error: 'Failed to delete resume document.' });
  }
});

// Save or update active interactive resume profile for user
router.post('/profile', authMiddleware, validateRequest(resumeProfileSchema), async (req, res) => {
  try {
    const { profile } = req.body;
    const serialized = JSON.stringify(profile);
    if (serialized.length > 200_000) {
      return res.status(400).json({ error: 'Resume profile exceeds maximum allowed size.' });
    }

    let resumeDoc = await ResumeDoc.findOne({
      userId: req.user.id,
      fileName: 'Active Resume Profile'
    });

    if (!resumeDoc) {
      resumeDoc = new ResumeDoc({
        userId: req.user.id,
        fileName: 'Active Resume Profile',
        fileSize: serialized.length,
        rawText: serialized,
        atsScore: 85,
        resumeProfile: profile
      });
    } else {
      resumeDoc.resumeProfile = profile;
      resumeDoc.fileSize = serialized.length;
      resumeDoc.rawText = serialized;
    }

    await resumeDoc.save();
    res.json({ message: 'Resume profile saved successfully', profile: resumeDoc.resumeProfile });
  } catch {
    res.status(500).json({ error: 'Failed to save resume profile.' });
  }
});

// Get active interactive resume profile for current user
router.get('/profile', authMiddleware, async (req, res) => {
  try {
    const resumeDoc = await ResumeDoc.findOne({
      userId: req.user.id,
      fileName: 'Active Resume Profile'
    });

    res.json({ profile: resumeDoc ? resumeDoc.resumeProfile : null });
  } catch {
    res.status(500).json({ error: 'Failed to retrieve resume profile.' });
  }
});

export default router;
