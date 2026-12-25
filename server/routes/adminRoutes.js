import express from 'express';
import { z } from 'zod';
import { User } from '../models/User.js';
import { CodingSubmission } from '../models/CodingSubmission.js';
import { AptitudeAttempt } from '../models/AptitudeAttempt.js';
import { ResumeDoc } from '../models/ResumeDoc.js';
import { authMiddleware, adminMiddleware } from '../middleware/auth.js';
import { isValidObjectId, validateRequest } from '../middleware/security.js';

const router = express.Router();

// Apply auth and admin middleware to all admin endpoints
router.use(authMiddleware);
router.use(adminMiddleware);

const roleUpdateSchema = z.object({
  role: z.enum(['student', 'admin'])
}).strict();

// GET /api/admin/stats - System-wide aggregates
router.get('/stats', async (_req, res) => {
  try {
    const [totalUsers, totalSubmissions, totalAttempts, totalResumes] = await Promise.all([
      User.countDocuments(),
      CodingSubmission.countDocuments(),
      AptitudeAttempt.countDocuments(),
      ResumeDoc.countDocuments()
    ]);

    res.json({
      totalUsers,
      totalSubmissions,
      totalAttempts,
      totalResumes,
      serverTime: new Date().toISOString()
    });
  } catch {
    res.status(500).json({ error: 'Failed to load admin statistics.' });
  }
});

// GET /api/admin/users - List users with aggregate activity (paginated)
router.get('/users', async (req, res) => {
  try {
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '100'), 10) || 100));
    const skip = (page - 1) * limit;

    const users = await User.find()
      .select('-passwordHash -resetPasswordToken -resetPasswordExpires -googleId')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const userSummaries = await Promise.all(
      users.map(async (u) => {
        const [submissionsCount, attemptsCount, resumesCount] = await Promise.all([
          CodingSubmission.countDocuments({ userId: u._id }),
          AptitudeAttempt.countDocuments({ userId: u._id }),
          ResumeDoc.countDocuments({ userId: u._id })
        ]);

        return {
          id: u._id.toString(),
          name: u.name,
          email: u.email,
          role: u.role,
          streakDays: u.streakDays,
          lastActiveDate: u.lastActiveDate,
          createdAt: u.createdAt,
          metrics: {
            submissionsCount,
            attemptsCount,
            resumesCount
          }
        };
      })
    );

    res.json(userSummaries);
  } catch {
    res.status(500).json({ error: 'Failed to load user list.' });
  }
});

// PUT /api/admin/users/:id/role - Update user role
router.put('/users/:id/role', validateRequest(roleUpdateSchema), async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid user ID.' });
    }

    if (req.params.id === req.user.id) {
      return res.status(400).json({ error: 'Administrators cannot modify their own role.' });
    }

    const { role } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    user.role = role;
    await user.save();

    res.json({
      message: `User role successfully updated to ${role}`,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch {
    res.status(500).json({ error: 'Failed to update user role.' });
  }
});

export default router;
