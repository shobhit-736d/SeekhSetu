import express from 'express';
import { z } from 'zod';
import { UserProgress } from '../models/UserProgress.js';
import { authMiddleware } from '../middleware/auth.js';
import { validateRequest } from '../middleware/security.js';

const router = express.Router();

const progressUpdateSchema = z.object({
  completedTopics: z.record(z.string().max(100), z.boolean()).optional(),
  completedDays: z.record(z.string().max(20), z.boolean()).optional(),
  starredDays: z.array(z.number().int().min(1).max(365)).max(365).optional(),
  bookmarkedConcepts: z.array(z.object({
    id: z.string().max(80),
    dayNumber: z.number().int().min(1).max(365),
    topicId: z.string().max(100),
    topicTitle: z.string().max(200),
    conceptTitle: z.string().max(200),
    category: z.string().max(100),
    createdAt: z.string().max(60).optional()
  }).strict()).max(500).optional(),
  notes: z.record(z.string().max(120), z.string().max(20000)).optional(),
  revisionTasks: z.array(z.object({
    id: z.string().max(80),
    title: z.string().max(300),
    dayNumber: z.number().int().min(1).max(365),
    topicId: z.string().max(100),
    dueDate: z.string().max(60),
    completed: z.boolean(),
    priority: z.enum(['high', 'medium', 'low'])
  }).strict()).max(500).optional(),
  studySessions: z.array(z.object({
    id: z.string().max(80),
    dayNumber: z.number().int().min(1).max(365),
    topicTitle: z.string().max(200),
    durationMinutes: z.number().min(0).max(1440),
    type: z.enum(['study', 'review', 'practice', 'break']),
    startTime: z.string().max(60),
    endTime: z.string().max(60)
  }).strict()).max(2000).optional(),
  quizAttempts: z.array(z.object({
    id: z.string().max(80),
    dayNumber: z.number().int().min(0).max(365),
    topicTitle: z.string().max(200),
    quizType: z.string().max(60).optional(),
    totalQuestions: z.number().int().min(0).max(500),
    score: z.number().min(0).max(500),
    accuracy: z.number().min(0).max(100),
    timestamp: z.string().max(60),
    incorrectQuestionIds: z.array(z.string().max(100)).max(200).optional()
  }).strict()).max(1000).optional(),
  incorrectQuestions: z.array(z.object({
    id: z.string().max(80),
    dayNumber: z.number().int().min(0).max(365).optional(),
    topicTitle: z.string().max(200).optional(),
    questionId: z.string().max(100).optional(),
    question: z.string().max(2000),
    userAnswer: z.string().max(1000),
    correctAnswer: z.string().max(1000),
    explanation: z.string().max(4000).optional(),
    timestamp: z.string().max(60)
  }).strict()).max(1000).optional(),
  flashcardMastery: z.record(z.string().max(100), z.enum(['unfamiliar', 'learning', 'familiar', 'mastered'])).optional(),
  solvedCodingQuestions: z.array(z.string().max(100)).max(1000).optional(),
  bookmarkedCodingQuestions: z.array(z.string().max(100)).max(1000).optional(),
  lastActiveDay: z.number().int().min(1).max(365).optional(),
  lastActiveTopicId: z.string().max(100).optional()
}).strict();

const mapToObject = (map) => {
  if (!map) return {};
  if (map instanceof Map) {
    const obj = {};
    for (const [k, v] of map.entries()) {
      obj[k] = v;
    }
    return obj;
  }
  return map;
};

// GET current authenticated user's progress
router.get('/', authMiddleware, async (req, res) => {
  try {
    let progress = await UserProgress.findOne({ userId: req.user.id });

    if (!progress) {
      progress = await UserProgress.create({
        userId: req.user.id,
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

    res.json({
      userId: progress.userId,
      completedTopics: mapToObject(progress.completedTopics),
      completedDays: mapToObject(progress.completedDays),
      starredDays: progress.starredDays || [],
      bookmarkedConcepts: progress.bookmarkedConcepts || [],
      notes: mapToObject(progress.notes),
      revisionTasks: progress.revisionTasks || [],
      studySessions: progress.studySessions || [],
      quizAttempts: progress.quizAttempts || [],
      incorrectQuestions: progress.incorrectQuestions || [],
      flashcardMastery: mapToObject(progress.flashcardMastery),
      solvedCodingQuestions: progress.solvedCodingQuestions || [],
      bookmarkedCodingQuestions: progress.bookmarkedCodingQuestions || [],
      lastActiveDay: progress.lastActiveDay || 1,
      lastActiveTopicId: progress.lastActiveTopicId || 'day1-topic1'
    });
  } catch (err) {
    console.error('Error fetching user progress:', err.message);
    res.status(500).json({ error: 'Failed to retrieve user progress.' });
  }
});

// UPDATE current authenticated user's progress
router.put('/', authMiddleware, validateRequest(progressUpdateSchema), async (req, res) => {
  try {
    const {
      completedTopics,
      completedDays,
      starredDays,
      bookmarkedConcepts,
      notes,
      revisionTasks,
      studySessions,
      quizAttempts,
      incorrectQuestions,
      flashcardMastery,
      solvedCodingQuestions,
      bookmarkedCodingQuestions,
      lastActiveDay,
      lastActiveTopicId
    } = req.body;

    let progress = await UserProgress.findOne({ userId: req.user.id });
    if (!progress) {
      progress = new UserProgress({ userId: req.user.id });
    }

    if (completedTopics !== undefined) progress.completedTopics = new Map(Object.entries(completedTopics));
    if (completedDays !== undefined) progress.completedDays = new Map(Object.entries(completedDays));
    if (starredDays !== undefined) progress.starredDays = starredDays;
    if (bookmarkedConcepts !== undefined) progress.bookmarkedConcepts = bookmarkedConcepts;
    if (notes !== undefined) progress.notes = new Map(Object.entries(notes));
    if (revisionTasks !== undefined) progress.revisionTasks = revisionTasks;
    if (studySessions !== undefined) {
      progress.studySessions = studySessions.map((s) => ({
        ...s,
        type: s.type === 'break' ? 'review' : s.type
      }));
    }
    if (quizAttempts !== undefined) progress.quizAttempts = quizAttempts;
    if (incorrectQuestions !== undefined) {
      progress.incorrectQuestions = incorrectQuestions.map((q) => ({
        ...q,
        dayNumber: q.dayNumber ?? 1,
        topicTitle: q.topicTitle || 'General'
      }));
    }
    if (flashcardMastery !== undefined) progress.flashcardMastery = new Map(Object.entries(flashcardMastery));
    if (solvedCodingQuestions !== undefined) progress.solvedCodingQuestions = solvedCodingQuestions;
    if (bookmarkedCodingQuestions !== undefined) progress.bookmarkedCodingQuestions = bookmarkedCodingQuestions;
    if (lastActiveDay !== undefined) progress.lastActiveDay = lastActiveDay;
    if (lastActiveTopicId !== undefined) progress.lastActiveTopicId = lastActiveTopicId;

    await progress.save();
    res.json({ message: 'User progress synced successfully' });
  } catch (err) {
    console.error('Error updating progress:', err.message);
    res.status(500).json({ error: 'Failed to update progress.' });
  }
});

// RESET progress for current user
router.post('/reset', authMiddleware, async (req, res) => {
  try {
    await UserProgress.findOneAndUpdate(
      { userId: req.user.id },
      {
        $set: {
          completedTopics: new Map(),
          completedDays: new Map(),
          starredDays: [1, 7],
          bookmarkedConcepts: [],
          notes: new Map(),
          revisionTasks: [],
          studySessions: [],
          quizAttempts: [],
          incorrectQuestions: [],
          flashcardMastery: new Map(),
          solvedCodingQuestions: [],
          bookmarkedCodingQuestions: [],
          lastActiveDay: 1,
          lastActiveTopicId: 'day1-topic1'
        }
      },
      { upsert: true }
    );

    res.json({ message: 'User progress reset successfully.' });
  } catch {
    res.status(500).json({ error: 'Failed to reset progress.' });
  }
});

// EXPORT user data
router.get('/export', authMiddleware, async (req, res) => {
  try {
    const progress = await UserProgress.findOne({ userId: req.user.id });
    res.json({
      exportDate: new Date().toISOString(),
      user: { id: req.user.id, email: req.user.email },
      progress: progress || {}
    });
  } catch {
    res.status(500).json({ error: 'Failed to export progress.' });
  }
});

export default router;
