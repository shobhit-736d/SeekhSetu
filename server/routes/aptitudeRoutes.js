import express from 'express';
import { z } from 'zod';
import { AptitudeAttempt } from '../models/AptitudeAttempt.js';
import { authMiddleware } from '../middleware/auth.js';
import { isValidObjectId, validateRequest } from '../middleware/security.js';

const router = express.Router();

const aptitudeAttemptSchema = z.object({
  category: z.string().trim().min(1).max(100),
  subtopic: z.string().trim().min(1).max(120),
  totalQuestions: z.number().int().min(1).max(500),
  score: z.number().min(0).max(500),
  accuracy: z.number().min(0).max(100).optional(),
  timeSpentSeconds: z.number().min(0).max(86400).optional().default(0),
  incorrectQuestionIds: z.array(z.string().max(100)).max(500).optional().default([])
}).strict();

// Record Aptitude Attempt (strictly binds to authenticated req.user.id)
router.post('/attempts', authMiddleware, validateRequest(aptitudeAttemptSchema), async (req, res) => {
  try {
    const {
      category,
      subtopic,
      totalQuestions,
      score,
      accuracy,
      timeSpentSeconds,
      incorrectQuestionIds
    } = req.body;

    const boundedScore = Math.min(score, totalQuestions);
    const computedAccuracy = accuracy !== undefined
      ? Math.min(100, Math.max(0, Math.round(accuracy)))
      : Math.round((boundedScore / totalQuestions) * 100);

    const attempt = new AptitudeAttempt({
      userId: req.user.id,
      category,
      subtopic,
      totalQuestions,
      score: boundedScore,
      accuracy: computedAccuracy,
      timeSpentSeconds,
      incorrectQuestionIds
    });

    await attempt.save();

    res.status(201).json({
      message: 'Attempt saved successfully',
      attempt: {
        id: attempt._id.toString(),
        userId: attempt.userId,
        category: attempt.category,
        subtopic: attempt.subtopic,
        totalQuestions: attempt.totalQuestions,
        score: attempt.score,
        accuracy: attempt.accuracy,
        timeSpentSeconds: attempt.timeSpentSeconds,
        incorrectQuestionIds: attempt.incorrectQuestionIds,
        timestamp: attempt.createdAt
      }
    });
  } catch (err) {
    console.error('Aptitude attempt save error:', err.message);
    res.status(500).json({ error: 'Failed to save aptitude attempt.' });
  }
});

// Get authenticated user attempt history (STRICT USER ISOLATION)
router.get('/attempts', authMiddleware, async (req, res) => {
  try {
    const attempts = await AptitudeAttempt.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(50);

    res.json(attempts.map((a) => ({
      id: a._id.toString(),
      userId: a.userId,
      category: a.category,
      subtopic: a.subtopic,
      totalQuestions: a.totalQuestions,
      score: a.score,
      accuracy: a.accuracy,
      timeSpentSeconds: a.timeSpentSeconds,
      incorrectQuestionIds: a.incorrectQuestionIds,
      timestamp: a.createdAt
    })));
  } catch {
    res.status(500).json({ error: 'Failed to load aptitude attempts.' });
  }
});

// Get single attempt with ownership check
router.get('/attempts/:id', authMiddleware, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid attempt ID.' });
    }

    const attempt = await AptitudeAttempt.findById(req.params.id);
    if (!attempt) {
      return res.status(404).json({ error: 'Aptitude attempt not found' });
    }

    if (attempt.userId.toString() !== req.user.id.toString()) {
      return res.status(403).json({ error: 'Access denied: You do not own this aptitude attempt record.' });
    }

    res.json({
      id: attempt._id.toString(),
      userId: attempt.userId,
      category: attempt.category,
      subtopic: attempt.subtopic,
      totalQuestions: attempt.totalQuestions,
      score: attempt.score,
      accuracy: attempt.accuracy,
      timeSpentSeconds: attempt.timeSpentSeconds,
      incorrectQuestionIds: attempt.incorrectQuestionIds,
      timestamp: attempt.createdAt
    });
  } catch {
    res.status(500).json({ error: 'Failed to load aptitude attempt.' });
  }
});

// Delete attempt with ownership check
router.delete('/attempts/:id', authMiddleware, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid attempt ID.' });
    }

    const attempt = await AptitudeAttempt.findById(req.params.id);
    if (!attempt) {
      return res.status(404).json({ error: 'Aptitude attempt not found' });
    }

    if (attempt.userId.toString() !== req.user.id.toString()) {
      return res.status(403).json({ error: 'Access denied: You cannot delete another user\'s test record.' });
    }

    await AptitudeAttempt.findByIdAndDelete(req.params.id);
    res.json({ message: 'Attempt record deleted successfully' });
  } catch {
    res.status(500).json({ error: 'Failed to delete aptitude attempt.' });
  }
});

export default router;
