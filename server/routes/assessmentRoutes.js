import express from 'express';
import { z } from 'zod';
import { AssessmentQuestion } from '../models/AssessmentQuestion.js';
import { AssessmentAttempt } from '../models/AssessmentAttempt.js';
import { assessmentQuestionsBank, assessmentPresetsList } from '../data/assessmentsSeed.js';
import { authMiddleware, optionalAuthMiddleware } from '../middleware/auth.js';
import { escapeRegex, isValidObjectId, validateRequest } from '../middleware/security.js';

const router = express.Router();

const submitAssessmentSchema = z.object({
  trackSlug: z.string().trim().max(80).optional().default('general'),
  assessmentTitle: z.string().trim().max(200).optional().default('Career Skill Assessment'),
  mode: z.enum(['practice', 'timed-assessment']).optional().default('timed-assessment'),
  difficulty: z.string().trim().max(40).optional().default('All Levels'),
  timeSpentSeconds: z.number().min(0).max(86400).optional().default(0),
  answers: z.array(z.object({
    questionId: z.string().trim().min(1).max(100),
    selectedAnswers: z.array(z.number().int().min(0).max(20)).max(20).optional().default([])
  }).strict()).min(1, 'Answers payload must be a non-empty array.').max(200)
}).strict();

// GET /api/assessments/presets
router.get('/presets', (_req, res) => {
  res.json(assessmentPresetsList);
});

// GET /api/assessments/questions
router.get('/questions', async (req, res) => {
  try {
    const track = typeof req.query.track === 'string' ? req.query.track.trim().toLowerCase().slice(0, 80) : '';
    const subject = typeof req.query.subject === 'string' ? req.query.subject.trim().slice(0, 80) : '';
    const difficulty = typeof req.query.difficulty === 'string' ? req.query.difficulty.trim().slice(0, 40) : '';
    const type = typeof req.query.type === 'string' ? req.query.type.trim().slice(0, 40) : '';
    const mode = req.query.mode === 'practice' ? 'practice' : 'timed-assessment';
    const limitNum = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10) || 20));
    const safeSearch = escapeRegex(typeof req.query.search === 'string' ? req.query.search : '');

    const query = {};
    if (track && track !== 'all') query.trackSlug = track;
    if (subject && subject !== 'all') query.subject = subject;
    if (difficulty && difficulty !== 'all') query.difficulty = difficulty;
    if (type && type !== 'all') query.questionType = type;
    if (safeSearch) {
      query.$or = [
        { question: { $regex: safeSearch, $options: 'i' } },
        { topic: { $regex: safeSearch, $options: 'i' } },
        { tags: { $regex: safeSearch, $options: 'i' } }
      ];
    }

    let questions = [];
    try {
      questions = await AssessmentQuestion.find(query).limit(limitNum);
    } catch {
      // fallback to static bank
    }

    if (!questions || questions.length === 0) {
      questions = assessmentQuestionsBank.filter((q) => {
        if (query.trackSlug && q.trackSlug !== query.trackSlug) return false;
        if (query.difficulty && q.difficulty !== query.difficulty) return false;
        if (query.questionType && q.questionType !== query.questionType) return false;
        return true;
      }).slice(0, limitNum);
    }

    if (mode === 'timed-assessment') {
      const secureQuestions = questions.map((q) => {
        const doc = q.toObject ? q.toObject() : { ...q };
        delete doc.correctAnswers;
        delete doc.explanation;
        delete doc.explanationSource;
        return doc;
      });
      return res.json(secureQuestions);
    }

    res.json(questions);
  } catch {
    res.status(500).json({ error: 'Failed to retrieve assessment questions.' });
  }
});

// POST /api/assessments/submit
router.post('/submit', optionalAuthMiddleware, validateRequest(submitAssessmentSchema), async (req, res) => {
  try {
    const {
      trackSlug,
      assessmentTitle,
      mode,
      difficulty,
      timeSpentSeconds,
      answers
    } = req.body;

    const questionIds = answers.map((a) => a.questionId);
    let dbQuestions = [];
    try {
      dbQuestions = await AssessmentQuestion.find({ id: { $in: questionIds } });
    } catch {
      // fallback
    }

    const questionMap = new Map();
    assessmentQuestionsBank.forEach((q) => questionMap.set(q.id, q));
    dbQuestions.forEach((q) => questionMap.set(q.id, q));

    let score = 0;
    const evaluatedAnswers = [];
    const incorrectQuestionIds = [];
    const topicBreakdown = {};

    answers.forEach((userAns) => {
      const q = questionMap.get(userAns.questionId);
      if (!q) {
        evaluatedAnswers.push({
          questionId: userAns.questionId,
          selectedAnswers: userAns.selectedAnswers || [],
          correctAnswers: [],
          isCorrect: false,
          explanation: 'Question information not found.'
        });
        return;
      }

      const topic = q.topic || q.subject || 'General';
      if (!topicBreakdown[topic]) {
        topicBreakdown[topic] = { total: 0, correct: 0, percent: 0 };
      }
      topicBreakdown[topic].total += 1;

      const userSelected = (userAns.selectedAnswers || []).slice().sort((a, b) => a - b);
      const actualCorrect = (q.correctAnswers || []).slice().sort((a, b) => a - b);

      let isCorrect = false;
      if (q.questionType === 'multiple-select') {
        isCorrect = userSelected.length === actualCorrect.length &&
          userSelected.every((val, idx) => val === actualCorrect[idx]);
      } else {
        isCorrect = userSelected.length > 0 && userSelected[0] === actualCorrect[0];
      }

      if (isCorrect) {
        score += 1;
        topicBreakdown[topic].correct += 1;
      } else {
        incorrectQuestionIds.push(q.id);
      }

      evaluatedAnswers.push({
        questionId: q.id,
        selectedAnswers: userAns.selectedAnswers || [],
        correctAnswers: q.correctAnswers,
        isCorrect,
        explanation: q.explanation,
        hint: q.hint
      });
    });

    const totalQuestions = answers.length;
    const percentage = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;
    const passed = percentage >= 70;

    const recommendations = [];
    Object.keys(topicBreakdown).forEach((topic) => {
      const stats = topicBreakdown[topic];
      stats.percent = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;
      if (stats.percent < 70) {
        recommendations.push(`Revise ${topic} concepts and review recommended track roadmaps.`);
      }
    });

    if (recommendations.length === 0) {
      recommendations.push('Outstanding performance! You achieved proficiency across all evaluated topics.');
    }

    let attemptId = 'local-' + Date.now();

    if (req.user && req.user.id) {
      try {
        const attempt = new AssessmentAttempt({
          userId: req.user.id,
          trackSlug,
          assessmentTitle,
          mode,
          difficulty,
          totalQuestions,
          score,
          percentage,
          passed,
          timeSpentSeconds,
          topicBreakdown,
          answers: evaluatedAnswers.map((e) => ({
            questionId: e.questionId,
            selectedAnswers: e.selectedAnswers,
            isCorrect: e.isCorrect,
            timeSpentSeconds: 0
          })),
          incorrectQuestionIds,
          recommendations
        });

        await attempt.save();
        attemptId = attempt._id.toString();
      } catch (saveErr) {
        console.error('Failed to save assessment attempt:', saveErr.message);
      }
    }

    res.json({
      success: true,
      attemptId,
      score,
      totalQuestions,
      percentage,
      passed,
      timeSpentSeconds,
      topicBreakdown,
      evaluatedAnswers,
      recommendations
    });
  } catch {
    res.status(500).json({ error: 'Scoring evaluation failed.' });
  }
});

// GET /api/assessments/history
router.get('/history', authMiddleware, async (req, res) => {
  try {
    const attempts = await AssessmentAttempt.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(50);
    res.json(attempts);
  } catch {
    res.status(500).json({ error: 'Failed to retrieve assessment history.' });
  }
});

// GET /api/assessments/history/:id
router.get('/history/:id', authMiddleware, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid attempt ID.' });
    }
    const attempt = await AssessmentAttempt.findOne({ _id: req.params.id, userId: req.user.id });
    if (!attempt) {
      return res.status(404).json({ error: 'Assessment attempt not found.' });
    }
    res.json(attempt);
  } catch {
    res.status(500).json({ error: 'Failed to retrieve assessment attempt.' });
  }
});

export default router;
