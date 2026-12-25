import express from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { AiConversation } from '../models/AiConversation.js';
import { BackendAiService } from '../services/aiService.js';
import { authMiddleware } from '../middleware/auth.js';
import { validateRequest } from '../middleware/security.js';

const router = express.Router();

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test' && process.env.ENABLE_RATE_LIMIT_IN_TEST !== 'true',
  message: { error: 'Too many AI requests. Please slow down.' }
});

const aiChatSchema = z.object({
  prompt: z.string().trim().min(1, 'Valid prompt string is required.').max(4000),
  history: z.array(z.object({
    sender: z.enum(['user', 'assistant']).optional(),
    content: z.string().max(4000).optional()
  }).passthrough()).max(30).optional().default([]),
  context: z.object({
    page: z.string().max(60).optional(),
    subtopic: z.string().max(120).optional(),
    problemTitle: z.string().max(200).optional(),
    language: z.string().max(40).optional(),
    currentCode: z.string().max(10000).optional(),
    atsScore: z.number().min(0).max(100).optional()
  }).passthrough().optional().default({})
}).strict();

// Chat with AI and persist in user's isolated history
router.post('/chat', authMiddleware, aiLimiter, validateRequest(aiChatSchema), async (req, res) => {
  try {
    const { prompt, history, context } = req.body;
    const reply = await BackendAiService.generateReply(prompt, history, context);

    let conv = await AiConversation.findOne({ userId: req.user.id });
    if (!conv) {
      conv = new AiConversation({
        userId: req.user.id,
        title: 'Placement Preparation Assistant',
        messages: []
      });
    }

    conv.messages.push({
      sender: 'user',
      content: prompt,
      contextTag: context?.page || 'general',
      timestamp: new Date()
    });

    conv.messages.push({
      sender: 'assistant',
      content: reply,
      contextTag: context?.page || 'general',
      timestamp: new Date()
    });

    if (conv.messages.length > 100) {
      conv.messages = conv.messages.slice(-100);
    }

    await conv.save();
    res.json({ reply });
  } catch (err) {
    console.error('AI chat route error:', err.message);
    res.status(500).json({ error: 'Unable to process AI request.' });
  }
});

// Get authenticated user's chat history (STRICT ISOLATION)
router.get('/conversations', authMiddleware, async (req, res) => {
  try {
    const conv = await AiConversation.findOne({ userId: req.user.id });
    if (!conv) {
      return res.json({ messages: [] });
    }

    const formatted = conv.messages.map((m) => ({
      id: m._id ? m._id.toString() : Date.now().toString(),
      sender: m.sender,
      content: m.content,
      contextTag: m.contextTag,
      timestamp: new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }));

    res.json({ messages: formatted });
  } catch {
    res.status(500).json({ error: 'Failed to retrieve AI conversations.' });
  }
});

// Clear authenticated user's chat history
router.delete('/conversations', authMiddleware, async (req, res) => {
  try {
    await AiConversation.findOneAndUpdate(
      { userId: req.user.id },
      { $set: { messages: [] } },
      { upsert: true }
    );
    res.json({ message: 'Conversation history cleared successfully.' });
  } catch {
    res.status(500).json({ error: 'Failed to clear AI conversations.' });
  }
});

export default router;
