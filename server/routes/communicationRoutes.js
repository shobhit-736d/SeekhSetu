import express from 'express';
import { z } from 'zod';
import { CommunicationSession } from '../models/CommunicationSession.js';
import { authMiddleware } from '../middleware/auth.js';
import { isValidObjectId, validateRequest } from '../middleware/security.js';

const router = express.Router();

const communicationSessionSchema = z.object({
  module: z.string().trim().min(1).max(100),
  title: z.string().trim().min(1).max(200),
  promptOrQuestion: z.string().trim().max(2000).optional().default(''),
  userResponse: z.string().trim().min(1).max(15000),
  feedback: z.string().trim().max(10000).optional().default(''),
  score: z.number().min(0).max(100).optional().default(0),
  durationSeconds: z.number().min(0).max(7200).optional().default(0)
}).strict();

// Record communication practice session
router.post('/sessions', authMiddleware, validateRequest(communicationSessionSchema), async (req, res) => {
  try {
    const { module, title, promptOrQuestion, userResponse, feedback, score, durationSeconds } = req.body;

    const session = new CommunicationSession({
      userId: req.user.id,
      module,
      title,
      promptOrQuestion,
      userResponse,
      feedback,
      score,
      durationSeconds
    });

    await session.save();

    res.status(201).json({
      message: 'Communication practice session saved',
      session: {
        id: session._id.toString(),
        userId: session.userId,
        module: session.module,
        title: session.title,
        promptOrQuestion: session.promptOrQuestion,
        userResponse: session.userResponse,
        feedback: session.feedback,
        score: session.score,
        durationSeconds: session.durationSeconds,
        timestamp: session.createdAt
      }
    });
  } catch (err) {
    console.error('Communication session save error:', err.message);
    res.status(500).json({ error: 'Failed to save communication session.' });
  }
});

// Get user's communication practice sessions (STRICT ISOLATION)
router.get('/sessions', authMiddleware, async (req, res) => {
  try {
    const sessions = await CommunicationSession.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(50);

    res.json(sessions.map((s) => ({
      id: s._id.toString(),
      userId: s.userId,
      module: s.module,
      title: s.title,
      promptOrQuestion: s.promptOrQuestion,
      userResponse: s.userResponse,
      feedback: s.feedback,
      score: s.score,
      durationSeconds: s.durationSeconds,
      timestamp: s.createdAt
    })));
  } catch {
    res.status(500).json({ error: 'Failed to fetch communication sessions.' });
  }
});

// Delete a session with ownership verification
router.delete('/sessions/:id', authMiddleware, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid session ID.' });
    }

    const session = await CommunicationSession.findById(req.params.id);
    if (!session) {
      return res.status(404).json({ error: 'Session record not found' });
    }

    if (session.userId.toString() !== req.user.id.toString()) {
      return res.status(403).json({ error: 'Access denied: You cannot delete another user\'s session.' });
    }

    await CommunicationSession.findByIdAndDelete(req.params.id);
    res.json({ message: 'Session deleted successfully' });
  } catch {
    res.status(500).json({ error: 'Failed to delete communication session.' });
  }
});

export default router;
