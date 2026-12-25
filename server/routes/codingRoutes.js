import express from 'express';
import { z } from 'zod';
import { CodingSubmission } from '../models/CodingSubmission.js';
import { UserProgress } from '../models/UserProgress.js';
import { BackendCodeExecutionService } from '../services/codeExecutionService.js';
import { authMiddleware } from '../middleware/auth.js';
import {
  codeRunRateLimiter,
  isValidObjectId,
  validateRequest
} from '../middleware/security.js';

const router = express.Router();

const runCodeSchema = z.object({
  questionId: z.string().trim().min(1).max(100).optional(),
  code: z.string().min(1, 'Code is required.').max(50000),
  language: z.enum(['javascript', 'python', 'java', 'cpp', 'sql']),
  isSubmission: z.boolean().optional().default(false),
  testCases: z.array(z.object({
    input: z.string().max(2000),
    expectedOutput: z.string().max(2000)
  }).strict()).max(25).optional().default([])
}).strict();

const submitCodeSchema = z.object({
  questionId: z.string().trim().min(1).max(100),
  questionTitle: z.string().trim().min(1).max(200),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']).optional().default('Medium'),
  topic: z.string().trim().min(1).max(100).optional().default('General'),
  language: z.enum(['javascript', 'python', 'java', 'cpp', 'sql']),
  code: z.string().min(1).max(50000),
  status: z.enum(['Accepted', 'Wrong Answer', 'Time Limit Exceeded', 'Compilation Error', 'Runtime Error']).optional().default('Accepted'),
  runtimeMs: z.number().min(0).max(60000).optional().default(0),
  memoryKb: z.number().min(0).max(2000000).optional().default(0),
  testCasesPassed: z.number().int().min(0).max(1000).optional().default(0),
  totalTestCases: z.number().int().min(0).max(1000).optional().default(0)
}).strict();

// Run Code in isolated worker sandbox (authenticated + rate-limited)
router.post('/run', authMiddleware, codeRunRateLimiter, validateRequest(runCodeSchema), async (req, res) => {
  try {
    const { questionId, code, language, isSubmission, testCases } = req.body;
    const result = await BackendCodeExecutionService.execute(
      questionId,
      code,
      language,
      isSubmission,
      testCases
    );
    res.json(result);
  } catch {
    res.status(500).json({ error: 'Code execution failed.' });
  }
});

// Save Submission (Requires Authentication, strictly binds to req.user.id)
router.post('/submit', authMiddleware, validateRequest(submitCodeSchema), async (req, res) => {
  try {
    const {
      questionId,
      questionTitle,
      difficulty,
      topic,
      language,
      code,
      status,
      runtimeMs,
      memoryKb,
      testCasesPassed,
      totalTestCases
    } = req.body;

    const boundedPassed = Math.min(testCasesPassed, totalTestCases || testCasesPassed);

    const submission = new CodingSubmission({
      userId: req.user.id,
      questionId,
      questionTitle,
      difficulty,
      topic,
      language,
      code,
      status,
      runtimeMs,
      memoryKb,
      testCasesPassed: boundedPassed,
      totalTestCases
    });

    await submission.save();

    if (status === 'Accepted') {
      await UserProgress.findOneAndUpdate(
        { userId: req.user.id },
        { $addToSet: { solvedCodingQuestions: questionId } },
        { upsert: true }
      );
    }

    res.status(201).json({
      message: 'Submission recorded successfully',
      submission: {
        id: submission._id.toString(),
        userId: submission.userId,
        questionId: submission.questionId,
        questionTitle: submission.questionTitle,
        difficulty: submission.difficulty,
        topic: submission.topic,
        language: submission.language,
        code: submission.code,
        status: submission.status,
        runtimeMs: submission.runtimeMs,
        memoryKb: submission.memoryKb,
        testCasesPassed: submission.testCasesPassed,
        totalTestCases: submission.totalTestCases,
        timestamp: submission.createdAt
      }
    });
  } catch (err) {
    console.error('Submission save error:', err.message);
    res.status(500).json({ error: 'Failed to save submission.' });
  }
});

// Get user's submissions (STRICT USER ISOLATION)
router.get('/submissions', authMiddleware, async (req, res) => {
  try {
    const questionId = typeof req.query.questionId === 'string' ? req.query.questionId.trim().slice(0, 100) : '';
    const filter = { userId: req.user.id };
    if (questionId) {
      filter.questionId = questionId;
    }

    const submissions = await CodingSubmission.find(filter)
      .sort({ createdAt: -1 })
      .limit(50);

    const formatted = submissions.map((s) => ({
      id: s._id.toString(),
      userId: s.userId,
      questionId: s.questionId,
      questionTitle: s.questionTitle,
      difficulty: s.difficulty,
      topic: s.topic,
      language: s.language,
      code: s.code,
      status: s.status,
      runtimeMs: s.runtimeMs,
      memoryKb: s.memoryKb,
      testCasesPassed: s.testCasesPassed,
      totalTestCases: s.totalTestCases,
      timestamp: s.createdAt
    }));

    res.json(formatted);
  } catch {
    res.status(500).json({ error: 'Failed to load submissions.' });
  }
});

// Get a single submission by ID with ownership verification
router.get('/submissions/:id', authMiddleware, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid submission ID.' });
    }

    const submission = await CodingSubmission.findById(req.params.id);
    if (!submission) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    if (submission.userId.toString() !== req.user.id.toString()) {
      return res.status(403).json({ error: 'Access denied: You do not own this submission.' });
    }

    res.json({
      id: submission._id.toString(),
      userId: submission.userId,
      questionId: submission.questionId,
      questionTitle: submission.questionTitle,
      difficulty: submission.difficulty,
      topic: submission.topic,
      language: submission.language,
      code: submission.code,
      status: submission.status,
      runtimeMs: submission.runtimeMs,
      memoryKb: submission.memoryKb,
      testCasesPassed: submission.testCasesPassed,
      totalTestCases: submission.totalTestCases,
      timestamp: submission.createdAt
    });
  } catch {
    res.status(500).json({ error: 'Failed to retrieve submission.' });
  }
});

// Delete submission with ownership verification
router.delete('/submissions/:id', authMiddleware, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid submission ID.' });
    }

    const submission = await CodingSubmission.findById(req.params.id);
    if (!submission) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    if (submission.userId.toString() !== req.user.id.toString()) {
      return res.status(403).json({ error: 'Access denied: You cannot delete another user\'s submission.' });
    }

    await CodingSubmission.findByIdAndDelete(req.params.id);
    res.json({ message: 'Submission deleted successfully' });
  } catch {
    res.status(500).json({ error: 'Failed to delete submission.' });
  }
});

export default router;
