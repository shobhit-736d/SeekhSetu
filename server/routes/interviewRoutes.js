import express from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { InterviewQuestion } from '../models/InterviewQuestion.js';
import { MockInterviewAttempt } from '../models/MockInterviewAttempt.js';
import { interviewQuestionsSeed, mockInterviewPresets } from '../data/interviewsSeed.js';
import { authMiddleware } from '../middleware/auth.js';
import { escapeRegex, validateRequest } from '../middleware/security.js';

const router = express.Router();

const mockEvaluateSchema = z.object({
  trackSlug: z.string().trim().max(80).optional().default('fullstack-web'),
  targetRole: z.string().trim().max(120).optional().default('Software Engineer'),
  answers: z.array(z.object({
    questionId: z.string().trim().min(1).max(100),
    questionText: z.string().max(2000).optional(),
    category: z.string().max(80).optional(),
    userAnswer: z.string().max(15000).optional().default(''),
    recordingDurationSeconds: z.number().min(0).max(3600).optional()
  }).strict()).min(1, 'Answers payload must be a non-empty array.').max(30)
}).strict();

const mockSubmitSchema = z.object({
  trackSlug: z.string().trim().max(80).optional().default('fullstack-web'),
  targetRole: z.string().trim().max(120).optional().default('Software Engineer'),
  difficulty: z.string().trim().max(40).optional().default('Medium'),
  durationMinutes: z.number().min(0).max(240).optional().default(20),
  timeSpentSeconds: z.number().min(0).max(14400).optional().default(0),
  overallScore: z.number().min(0).max(100).optional().default(0),
  passed: z.boolean().optional().default(false),
  rubricScores: z.record(z.string().max(40), z.number().min(0).max(100)).optional().default({}),
  keyStrengths: z.array(z.string().max(500)).max(20).optional().default([]),
  areasForImprovement: z.array(z.string().max(500)).max(20).optional().default([]),
  answers: z.array(z.any()).max(30).optional().default([]),
  evaluation: z.record(z.string().max(60), z.any()).optional().default({})
}).strict();

router.get('/presets', (_req, res) => {
  const presetsWithRubric = mockInterviewPresets.map((p) => ({
    ...p,
    rubricDimensions: p.rubricDimensions || ['correctness', 'clarity', 'problemSolving', 'communication']
  }));
  res.json(presetsWithRubric);
});

router.get('/questions', async (req, res) => {
  try {
    const trackSlug = typeof req.query.trackSlug === 'string' ? req.query.trackSlug.trim().slice(0, 80) : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim().slice(0, 80) : '';
    const difficulty = typeof req.query.difficulty === 'string' ? req.query.difficulty.trim().slice(0, 40) : '';
    const topic = typeof req.query.topic === 'string' ? req.query.topic.trim().slice(0, 80) : '';
    const roleSafe = escapeRegex(typeof req.query.role === 'string' ? req.query.role : '');
    const searchRaw = typeof req.query.search === 'string' ? req.query.search : '';
    const searchSafe = escapeRegex(searchRaw);
    const limitNum = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '50'), 10) || 50));
    const skipNum = Math.max(0, parseInt(String(req.query.skip || '0'), 10) || 0);

    const query = {};
    if (trackSlug && trackSlug !== 'all') query.trackSlug = trackSlug;
    if (category && category !== 'all') query.category = category;
    if (difficulty && difficulty !== 'all') query.difficulty = difficulty;
    if (topic && topic !== 'all') query.topic = topic;
    if (roleSafe && roleSafe !== 'all') {
      query.jobRoles = { $regex: roleSafe, $options: 'i' };
    }
    if (searchSafe) {
      query.$or = [
        { title: { $regex: searchSafe, $options: 'i' } },
        { question: { $regex: searchSafe, $options: 'i' } },
        { topic: { $regex: searchSafe, $options: 'i' } },
        { comprehensiveAnswer: { $regex: searchSafe, $options: 'i' } }
      ];
    }

    let questions = [];
    try {
      questions = await InterviewQuestion.find(query)
        .sort({ difficulty: 1, createdAt: -1 })
        .skip(skipNum)
        .limit(limitNum);
    } catch {
      // fallback
    }

    if (!questions || questions.length === 0) {
      questions = interviewQuestionsSeed.filter((q) => {
        if (query.trackSlug && q.trackSlug !== query.trackSlug) return false;
        if (query.category && q.category !== query.category) return false;
        if (query.difficulty && q.difficulty !== query.difficulty) return false;
        if (searchRaw && searchRaw.trim()) {
          const s = searchRaw.toLowerCase();
          const match =
            q.title.toLowerCase().includes(s) ||
            q.question.toLowerCase().includes(s) ||
            q.topic.toLowerCase().includes(s) ||
            (q.comprehensiveAnswer && q.comprehensiveAnswer.toLowerCase().includes(s)) ||
            (Array.isArray(q.tags) && q.tags.some((t) => t.toLowerCase().includes(s)));
          if (!match) return false;
        }
        return true;
      }).slice(skipNum, skipNum + limitNum);
    }

    res.json(questions);
  } catch {
    res.status(500).json({ error: 'Failed to retrieve interview questions.' });
  }
});

router.get('/questions/:id', async (req, res) => {
  try {
    const id = String(req.params.id || '').trim().slice(0, 100);
    const orConditions = [{ id }, { slug: id }];
    if (mongoose.Types.ObjectId.isValid(id)) {
      orConditions.push({ _id: id });
    }
    let question = await InterviewQuestion.findOne({ $or: orConditions });
    if (!question) {
      question = interviewQuestionsSeed.find((q) => q.id === id || q.slug === id || (q._id && q._id.toString() === id));
    }
    if (!question) {
      return res.status(404).json({ error: 'Interview question not found' });
    }
    res.json(question);
  } catch {
    res.status(500).json({ error: 'Failed to retrieve interview question.' });
  }
});

router.post('/mock/evaluate', validateRequest(mockEvaluateSchema), async (req, res) => {
  try {
    const { answers } = req.body;
    const questionIds = answers.map((a) => a.questionId);
    let dbQuestions = [];
    try {
      dbQuestions = await InterviewQuestion.find({ id: { $in: questionIds } });
    } catch {
      // fallback
    }

    const questionMap = new Map();
    interviewQuestionsSeed.forEach((q) => questionMap.set(q.id, q));
    dbQuestions.forEach((q) => questionMap.set(q.id, q));

    const questionEvaluations = [];
    let totalScore = 0;
    let totalCorrectness = 0;
    let totalClarity = 0;
    let totalProblemSolving = 0;
    let totalCommunication = 0;

    const allKeyStrengths = new Set();
    const allAreasForImprovement = new Set();

    answers.forEach((ans) => {
      const q = questionMap.get(ans.questionId) || {
        question: ans.questionText || 'Technical Question',
        comprehensiveAnswer: 'Thorough, structured explanation with technical precision.',
        keyPointsToMention: ['Core principles', 'Practical application', 'Edge cases']
      };

      const userText = (ans.userAnswer || '').trim();
      const wordCount = userText.split(/\s+/).filter(Boolean).length;

      let correctnessScore = 40;
      let clarityScore = 40;
      let problemSolvingScore = 40;
      let communicationScore = 40;
      const strengths = [];
      const improvements = [];

      if (wordCount < 10) {
        correctnessScore = 20;
        clarityScore = 30;
        problemSolvingScore = 20;
        communicationScore = 30;
        improvements.push('Answer was extremely brief. Elaborate with specific technical mechanics and frameworks.');
      } else {
        const userTextLower = userText.toLowerCase();
        let matchedPoints = 0;
        if (Array.isArray(q.keyPointsToMention)) {
          q.keyPointsToMention.forEach((kp) => {
            const keywords = kp.toLowerCase().split(' ').filter((w) => w.length > 4);
            if (keywords.some((kw) => userTextLower.includes(kw))) matchedPoints++;
          });
        }

        const pointRatio = q.keyPointsToMention && q.keyPointsToMention.length > 0
          ? matchedPoints / q.keyPointsToMention.length
          : 0.5;

        correctnessScore = Math.min(100, Math.round(50 + pointRatio * 45));
        clarityScore = Math.min(100, Math.round(55 + (Math.min(wordCount, 150) / 150) * 35));
        problemSolvingScore = Math.min(100, Math.round(50 + pointRatio * 40));
        communicationScore = Math.min(100, Math.round(60 + (wordCount >= 40 ? 30 : 15)));

        if (pointRatio >= 0.5) {
          strengths.push('Demonstrated solid grasp of core technical principles.');
          allKeyStrengths.add('High conceptual clarity and direct terminology');
        } else {
          improvements.push('Incorporate more domain-specific technical terminology.');
          allAreasForImprovement.add('Deepen depth by discussing tradeoffs and edge cases');
        }

        if (wordCount >= 60 && wordCount <= 250) {
          strengths.push('Concise pacing suitable for a 2-minute interview response.');
          allKeyStrengths.add('Well-paced delivery without rambling');
        } else if (wordCount > 300) {
          improvements.push('Response is slightly lengthy. Aim for high density in under 120 seconds.');
          allAreasForImprovement.add('Structure answers crisply: Concept -> Mechanism -> Tradeoff');
        }
      }

      const qOverall = Math.round(
        correctnessScore * 0.35 +
        problemSolvingScore * 0.25 +
        clarityScore * 0.2 +
        communicationScore * 0.2
      );

      totalScore += qOverall;
      totalCorrectness += correctnessScore;
      totalClarity += clarityScore;
      totalProblemSolving += problemSolvingScore;
      totalCommunication += communicationScore;

      questionEvaluations.push({
        questionId: ans.questionId,
        questionText: q.question,
        score: qOverall,
        modelAnswer: q.comprehensiveAnswer,
        userAnswer: userText,
        strengths,
        improvements,
        feedback: qOverall >= 70
          ? 'Strong technical explanation with clear structure.'
          : 'Acceptable attempt, but review the model answer to deepen architectural precision.'
      });
    });

    const count = answers.length;
    const overallScore = Math.round(totalScore / count);
    const passed = overallScore >= 70;

    if (allKeyStrengths.size === 0) allKeyStrengths.add('Attempted questions with professional tone');
    if (allAreasForImprovement.size === 0) allAreasForImprovement.add('Practice articulating real-world production tradeoffs');

    res.json({
      overallScore,
      passed,
      rubricScores: {
        correctness: Math.round(totalCorrectness / count),
        clarity: Math.round(totalClarity / count),
        problemSolving: Math.round(totalProblemSolving / count),
        communication: Math.round(totalCommunication / count)
      },
      keyStrengths: Array.from(allKeyStrengths),
      strengths: Array.from(allKeyStrengths),
      areasForImprovement: Array.from(allAreasForImprovement),
      recommendations: Array.from(allAreasForImprovement),
      questionEvaluations,
      disclaimer: 'Note: Automated evaluations provide structured heuristic feedback based on technical keywords and communication length to assist interview practice. They are not definitive hiring judgments.'
    });
  } catch {
    res.status(500).json({ error: 'Mock interview evaluation failed.' });
  }
});

router.post('/mock/submit', authMiddleware, validateRequest(mockSubmitSchema), async (req, res) => {
  try {
    const data = req.body;
    let recordId = 'local-mock-' + Date.now();

    try {
      const record = new MockInterviewAttempt({
        userId: req.user.id,
        ...data
      });
      await record.save();
      recordId = record._id.toString();
    } catch (saveErr) {
      console.error('Failed to save mock interview:', saveErr.message);
    }

    res.json({
      success: true,
      recordId,
      overallScore: data.overallScore,
      passed: data.passed,
      message: 'Mock interview session recorded successfully.'
    });
  } catch {
    res.status(500).json({ error: 'Failed to submit mock interview.' });
  }
});

router.get('/mock/history', authMiddleware, async (req, res) => {
  try {
    const attempts = await MockInterviewAttempt.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(30);
    res.json(attempts);
  } catch {
    res.status(500).json({ error: 'Failed to retrieve mock interview history.' });
  }
});

router.get('/stats', async (_req, res) => {
  try {
    let totalQuestions = 0;
    const byTrack = {};
    try {
      totalQuestions = await InterviewQuestion.countDocuments();
      const trackCounts = await InterviewQuestion.aggregate([
        { $group: { _id: '$trackSlug', count: { $sum: 1 } } }
      ]);
      trackCounts.forEach((t) => {
        byTrack[t._id] = t.count;
      });
    } catch {
      // fallback
    }

    if (totalQuestions === 0) totalQuestions = interviewQuestionsSeed.length;
    if (Object.keys(byTrack).length === 0) {
      interviewQuestionsSeed.forEach((q) => {
        byTrack[q.trackSlug] = (byTrack[q.trackSlug] || 0) + 1;
      });
    }

    res.json({
      totalQuestions,
      byTrack,
      presetsCount: mockInterviewPresets.length,
      tracksCovered: 18,
      categories: [
        'technical-core',
        'system-design',
        'scenario-troubleshooting',
        'live-coding-concept',
        'behavioral-star',
        'hr-culture-fit'
      ]
    });
  } catch {
    res.status(500).json({ error: 'Failed to load interview statistics.' });
  }
});

export default router;
