import express from 'express';
import { z } from 'zod';
import { CareerTrack } from '../models/CareerTrack.js';
import { LearningResource } from '../models/LearningResource.js';
import { GuidedProject } from '../models/GuidedProject.js';
import { Certification } from '../models/Certification.js';
import { JobListing } from '../models/JobListing.js';
import { User } from '../models/User.js';
import { authMiddleware, adminMiddleware } from '../middleware/auth.js';
import { escapeRegex, isSafeHttpUrl, validateRequest } from '../middleware/security.js';

const router = express.Router();

const safeUrlSchema = z.string().trim().max(500).refine((v) => v === '' || isSafeHttpUrl(v), {
  message: 'URL must use http:// or https://'
});

const trackSlugBodySchema = z.object({
  trackSlug: z.string().trim().min(1).max(80).regex(/^[a-z0-9-]+$/i, 'Invalid track slug format.')
}).strict();

const trackUpsertSchema = z.object({
  slug: z.string().trim().min(1).max(80).regex(/^[a-z0-9-]+$/i),
  title: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(100),
  shortDescription: z.string().trim().min(1).max(500),
  overview: z.string().max(4000).optional().default(''),
  marketDemand: z.string().max(60).optional().default('Very High'),
  averageSalary: z.record(z.string().max(40), z.string().max(60)).optional().default({}),
  commonJobRoles: z.array(z.string().max(120)).max(30).optional().default([]),
  skills: z.object({
    core: z.array(z.string().max(80)).max(50).optional().default([]),
    recommended: z.array(z.string().max(80)).max(50).optional().default([]),
    tools: z.array(z.string().max(80)).max(50).optional().default([])
  }).strict().optional().default({ core: [], recommended: [], tools: [] }),
  roadmapStages: z.array(z.any()).max(20).optional().default([]),
  totalEstimatedHours: z.number().min(1).max(2000).optional().default(120),
  isPublished: z.boolean().optional().default(true),
  displayOrder: z.number().int().min(0).max(1000).optional().default(0)
}).strict();

const resourceCreateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  trackSlug: z.string().trim().min(1).max(80),
  category: z.string().trim().min(1).max(80),
  pricing: z.string().trim().max(40).optional().default('Free'),
  difficulty: z.string().trim().max(40).optional().default('Beginner'),
  description: z.string().trim().max(2000).optional().default(''),
  url: safeUrlSchema,
  authorOrProvider: z.string().trim().max(120).optional().default(''),
  tags: z.array(z.string().max(50)).max(20).optional().default([]),
  isOfficial: z.boolean().optional().default(false)
}).strict();

const projectCreateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  trackSlug: z.string().trim().min(1).max(80),
  difficulty: z.string().trim().max(40).optional().default('Intermediate'),
  projectType: z.string().trim().max(60).optional().default('Full Stack'),
  summary: z.string().trim().max(2000).optional().default(''),
  techStack: z.array(z.string().max(60)).max(30).optional().default([]),
  isFeatured: z.boolean().optional().default(false)
}).strict();

const certCreateSchema = z.object({
  name: z.string().trim().min(1).max(200),
  code: z.string().trim().max(60).optional().default(''),
  trackSlug: z.string().trim().min(1).max(80),
  issuer: z.string().trim().min(1).max(120),
  level: z.string().trim().max(40).optional().default('Associate'),
  officialUrl: safeUrlSchema.optional().default(''),
  officialFreeStudyGuideUrl: safeUrlSchema.optional().default(''),
  skillsAssessed: z.array(z.string().max(80)).max(30).optional().default([]),
  isHighValueForFreshers: z.boolean().optional().default(false)
}).strict();

const jobCreateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  company: z.string().trim().min(1).max(120),
  trackSlug: z.string().trim().min(1).max(80),
  location: z.string().trim().max(120).optional().default('Remote'),
  jobType: z.string().trim().max(60).optional().default('Full-Time'),
  workplaceType: z.string().trim().max(60).optional().default('Hybrid'),
  experienceLevel: z.string().trim().max(60).optional().default('Entry Level'),
  requiredSkills: z.array(z.string().max(60)).max(30).optional().default([]),
  directApplyUrl: safeUrlSchema.optional().default(''),
  isVerified: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true)
}).strict();

const trackApplicationSchema = z.object({
  id: z.string().max(80).optional(),
  jobId: z.string().max(100).optional().default(''),
  title: z.string().trim().min(1, 'Job title is required.').max(200),
  company: z.string().trim().min(1, 'Company is required.').max(150),
  location: z.string().trim().max(120).optional().default('Remote'),
  workplaceType: z.string().trim().max(60).optional().default('Hybrid'),
  status: z.enum(['Wishlist', 'Applied', 'Online Assessment', 'Technical Interview', 'HR Round', 'Offered', 'Rejected']).optional().default('Applied'),
  notes: z.string().max(2000).optional(),
  deadline: z.string().max(60).nullable().optional(),
  directApplyUrl: safeUrlSchema.optional().default('')
}).strict();

const bookmarkSchema = z.object({
  itemId: z.string().trim().min(1).max(120),
  itemType: z.enum(['job', 'project', 'resource', 'certification']),
  title: z.string().trim().max(200).optional().default(''),
  trackSlug: z.string().trim().max(80).optional().default('')
}).strict();

// ==========================================
// 1. CAREER TRACKS (PUBLIC & ADMIN)
// ==========================================
router.get('/tracks', async (req, res) => {
  try {
    const category = typeof req.query.category === 'string' ? req.query.category.trim().slice(0, 80) : '';
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const query = { isPublished: true };

    if (category && category !== 'All') {
      query.category = category;
    }

    const safeSearch = escapeRegex(search);
    if (safeSearch) {
      query.$or = [
        { title: { $regex: safeSearch, $options: 'i' } },
        { shortDescription: { $regex: safeSearch, $options: 'i' } },
        { 'skills.core': { $regex: safeSearch, $options: 'i' } },
        { commonJobRoles: { $regex: safeSearch, $options: 'i' } }
      ];
    }

    const tracks = await CareerTrack.find(query)
      .select('-roadmapStages.milestones.learningObjectives -roadmapStages.milestones.checkpointQuizIds')
      .sort({ displayOrder: 1, title: 1 });

    res.json(tracks);
  } catch {
    res.status(500).json({ error: 'Failed to retrieve career tracks.' });
  }
});

router.get('/tracks/:slug', async (req, res) => {
  try {
    const slug = String(req.params.slug || '').trim().toLowerCase().slice(0, 80);
    if (!/^[a-z0-9-]+$/.test(slug)) {
      return res.status(400).json({ error: 'Invalid career track slug.' });
    }
    const track = await CareerTrack.findOne({ slug });
    if (!track) {
      return res.status(404).json({ error: 'Career track not found.' });
    }
    res.json(track);
  } catch {
    res.status(500).json({ error: 'Failed to retrieve track details.' });
  }
});

router.post('/tracks', authMiddleware, adminMiddleware, validateRequest(trackUpsertSchema), async (req, res) => {
  try {
    const data = req.body;
    const normalizedSlug = data.slug.toLowerCase();

    const track = await CareerTrack.findOneAndUpdate(
      { slug: normalizedSlug },
      { ...data, slug: normalizedSlug },
      { upsert: true, new: true, runValidators: true }
    );

    res.status(201).json({ message: 'Career track saved successfully', track });
  } catch {
    res.status(500).json({ error: 'Failed to save career track.' });
  }
});

router.delete('/tracks/:slug', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const slug = String(req.params.slug || '').trim().toLowerCase().slice(0, 80);
    const deleted = await CareerTrack.findOneAndDelete({ slug });
    if (!deleted) {
      return res.status(404).json({ error: 'Career track not found.' });
    }
    res.json({ message: 'Career track deleted successfully.' });
  } catch {
    res.status(500).json({ error: 'Failed to delete career track.' });
  }
});

// ==========================================
// 2. LEARNING RESOURCES
// ==========================================
router.get('/resources', async (req, res) => {
  try {
    const track = typeof req.query.track === 'string' ? req.query.track.trim().toLowerCase().slice(0, 80) : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim().slice(0, 80) : '';
    const pricing = typeof req.query.pricing === 'string' ? req.query.pricing.trim().slice(0, 40) : '';
    const difficulty = typeof req.query.difficulty === 'string' ? req.query.difficulty.trim().slice(0, 40) : '';
    const safeSearch = escapeRegex(typeof req.query.search === 'string' ? req.query.search : '');

    const query = {};
    if (track && track !== 'all') query.trackSlug = track;
    if (category && category !== 'all') query.category = category;
    if (pricing && pricing !== 'all') query.pricing = pricing;
    if (difficulty && difficulty !== 'all') query.difficulty = difficulty;
    if (safeSearch) {
      query.$or = [
        { title: { $regex: safeSearch, $options: 'i' } },
        { description: { $regex: safeSearch, $options: 'i' } },
        { tags: { $regex: safeSearch, $options: 'i' } },
        { authorOrProvider: { $regex: safeSearch, $options: 'i' } }
      ];
    }

    const resources = await LearningResource.find(query)
      .sort({ isOfficial: -1, upvotes: -1, createdAt: -1 })
      .limit(100);

    res.json(resources);
  } catch {
    res.status(500).json({ error: 'Failed to retrieve learning resources.' });
  }
});

router.post('/resources', authMiddleware, adminMiddleware, validateRequest(resourceCreateSchema), async (req, res) => {
  try {
    const resource = new LearningResource(req.body);
    await resource.save();
    res.status(201).json({ message: 'Resource added successfully', resource });
  } catch {
    res.status(500).json({ error: 'Failed to create learning resource.' });
  }
});

// ==========================================
// 3. GUIDED PROJECTS
// ==========================================
router.get('/projects', async (req, res) => {
  try {
    const track = typeof req.query.track === 'string' ? req.query.track.trim().toLowerCase().slice(0, 80) : '';
    const difficulty = typeof req.query.difficulty === 'string' ? req.query.difficulty.trim().slice(0, 40) : '';
    const projectType = typeof req.query.projectType === 'string' ? req.query.projectType.trim().slice(0, 60) : '';
    const safeSearch = escapeRegex(typeof req.query.search === 'string' ? req.query.search : '');

    const query = {};
    if (track && track !== 'all') query.trackSlug = track;
    if (difficulty && difficulty !== 'all') query.difficulty = difficulty;
    if (projectType && projectType !== 'all') query.projectType = projectType;
    if (safeSearch) {
      query.$or = [
        { title: { $regex: safeSearch, $options: 'i' } },
        { summary: { $regex: safeSearch, $options: 'i' } },
        { techStack: { $regex: safeSearch, $options: 'i' } }
      ];
    }

    const projects = await GuidedProject.find(query)
      .sort({ isFeatured: -1, createdAt: -1 })
      .limit(100);

    res.json(projects);
  } catch {
    res.status(500).json({ error: 'Failed to retrieve guided projects.' });
  }
});

router.post('/projects', authMiddleware, adminMiddleware, validateRequest(projectCreateSchema), async (req, res) => {
  try {
    const project = new GuidedProject(req.body);
    await project.save();
    res.status(201).json({ message: 'Guided project created successfully', project });
  } catch {
    res.status(500).json({ error: 'Failed to create guided project.' });
  }
});

// ==========================================
// 4. CERTIFICATIONS
// ==========================================
router.get('/certifications', async (req, res) => {
  try {
    const track = typeof req.query.track === 'string' ? req.query.track.trim().toLowerCase().slice(0, 80) : '';
    const issuer = typeof req.query.issuer === 'string' ? req.query.issuer.trim().slice(0, 120) : '';
    const level = typeof req.query.level === 'string' ? req.query.level.trim().slice(0, 40) : '';
    const safeSearch = escapeRegex(typeof req.query.search === 'string' ? req.query.search : '');

    const query = {};
    if (track && track !== 'all') query.trackSlug = track;
    if (issuer && issuer !== 'all') query.issuer = issuer;
    if (level && level !== 'all') query.level = level;
    if (safeSearch) {
      query.$or = [
        { name: { $regex: safeSearch, $options: 'i' } },
        { code: { $regex: safeSearch, $options: 'i' } },
        { issuer: { $regex: safeSearch, $options: 'i' } },
        { skillsAssessed: { $regex: safeSearch, $options: 'i' } }
      ];
    }

    const certs = await Certification.find(query)
      .sort({ isHighValueForFreshers: -1, issuer: 1 })
      .limit(100);
    res.json(certs);
  } catch {
    res.status(500).json({ error: 'Failed to retrieve certifications.' });
  }
});

router.post('/certifications', authMiddleware, adminMiddleware, validateRequest(certCreateSchema), async (req, res) => {
  try {
    const cert = new Certification(req.body);
    await cert.save();
    res.status(201).json({ message: 'Certification added successfully', cert });
  } catch {
    res.status(500).json({ error: 'Failed to create certification.' });
  }
});

// ==========================================
// 5. JOBS & INTERNSHIPS
// ==========================================
router.get('/jobs', async (req, res) => {
  try {
    const track = typeof req.query.track === 'string' ? req.query.track.trim().toLowerCase().slice(0, 80) : '';
    const jobType = typeof req.query.jobType === 'string' ? req.query.jobType.trim().slice(0, 60) : '';
    const workplaceType = typeof req.query.workplaceType === 'string' ? req.query.workplaceType.trim().slice(0, 60) : '';
    const experience = typeof req.query.experience === 'string' ? req.query.experience.trim().slice(0, 60) : '';
    const safeSearch = escapeRegex(typeof req.query.search === 'string' ? req.query.search : '');

    const query = { isActive: true };
    if (track && track !== 'all') query.trackSlug = track;
    if (jobType && jobType !== 'all') query.jobType = jobType;
    if (workplaceType && workplaceType !== 'all') query.workplaceType = workplaceType;
    if (experience && experience !== 'all') query.experienceLevel = experience;
    if (safeSearch) {
      query.$or = [
        { title: { $regex: safeSearch, $options: 'i' } },
        { company: { $regex: safeSearch, $options: 'i' } },
        { location: { $regex: safeSearch, $options: 'i' } },
        { requiredSkills: { $regex: safeSearch, $options: 'i' } }
      ];
    }

    const jobs = await JobListing.find(query)
      .sort({ isVerified: -1, createdAt: -1 })
      .limit(100);
    res.json(jobs);
  } catch {
    res.status(500).json({ error: 'Failed to retrieve job listings.' });
  }
});

router.post('/jobs', authMiddleware, adminMiddleware, validateRequest(jobCreateSchema), async (req, res) => {
  try {
    const job = new JobListing(req.body);
    await job.save();
    res.status(201).json({ message: 'Job listing posted successfully', job });
  } catch {
    res.status(500).json({ error: 'Failed to create job listing.' });
  }
});

// ==========================================
// 6. USER TRACK ENROLLMENT & ACTIONS (AUTH REQUIRED)
// ==========================================
router.post('/enroll', authMiddleware, validateRequest(trackSlugBodySchema), async (req, res) => {
  try {
    const { trackSlug } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    if (!user.studentProfile) user.studentProfile = {};
    if (!Array.isArray(user.studentProfile.enrolledTracks)) {
      user.studentProfile.enrolledTracks = ['fullstack-web'];
    }

    if (!user.studentProfile.enrolledTracks.includes(trackSlug)) {
      user.studentProfile.enrolledTracks.push(trackSlug);
    }
    user.studentProfile.activeTrack = trackSlug;
    await user.save();

    res.json({
      message: `Enrolled in track '${trackSlug}' successfully`,
      enrolledTracks: user.studentProfile.enrolledTracks,
      activeTrack: user.studentProfile.activeTrack
    });
  } catch {
    res.status(500).json({ error: 'Failed to enroll in track.' });
  }
});

router.post('/switch-active-track', authMiddleware, validateRequest(trackSlugBodySchema), async (req, res) => {
  try {
    const { trackSlug } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    if (!user.studentProfile) user.studentProfile = {};
    user.studentProfile.activeTrack = trackSlug;

    if (!Array.isArray(user.studentProfile.enrolledTracks)) {
      user.studentProfile.enrolledTracks = ['fullstack-web'];
    }
    if (!user.studentProfile.enrolledTracks.includes(trackSlug)) {
      user.studentProfile.enrolledTracks.push(trackSlug);
    }

    await user.save();
    res.json({
      message: `Active track switched to '${trackSlug}'`,
      activeTrack: user.studentProfile.activeTrack,
      enrolledTracks: user.studentProfile.enrolledTracks
    });
  } catch {
    res.status(500).json({ error: 'Failed to switch active track.' });
  }
});

router.post('/track-application', authMiddleware, validateRequest(trackApplicationSchema), async (req, res) => {
  try {
    const { jobId, title, company, location, workplaceType, status, notes, deadline, directApplyUrl } = req.body;

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    if (!user.studentProfile) user.studentProfile = {};
    if (!Array.isArray(user.studentProfile.jobApplications)) {
      user.studentProfile.jobApplications = [];
    }

    const existingIdx = user.studentProfile.jobApplications.findIndex(
      (app) => (jobId && app.jobId === jobId) || (app.title === title && app.company === company)
    );

    const appData = {
      id: existingIdx >= 0 ? user.studentProfile.jobApplications[existingIdx].id : 'app_' + Date.now(),
      jobId,
      title,
      company,
      location,
      workplaceType,
      status,
      notes: notes !== undefined ? notes : (existingIdx >= 0 ? user.studentProfile.jobApplications[existingIdx].notes : ''),
      deadline: deadline || null,
      directApplyUrl,
      updatedAt: new Date()
    };

    if (existingIdx >= 0) {
      user.studentProfile.jobApplications[existingIdx] = {
        ...user.studentProfile.jobApplications[existingIdx].toObject(),
        ...appData
      };
    } else {
      user.studentProfile.jobApplications.push(appData);
    }

    await user.save();

    res.json({
      message: 'Application status saved successfully',
      applications: user.studentProfile.jobApplications
    });
  } catch {
    res.status(500).json({ error: 'Failed to save job application.' });
  }
});

router.get('/my-applications', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('studentProfile.jobApplications');
    res.json(user?.studentProfile?.jobApplications || []);
  } catch {
    res.status(500).json({ error: 'Failed to retrieve applications.' });
  }
});

router.delete('/my-applications/:appId', authMiddleware, async (req, res) => {
  try {
    const appId = String(req.params.appId || '').trim().slice(0, 80);
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    if (user.studentProfile?.jobApplications) {
      user.studentProfile.jobApplications = user.studentProfile.jobApplications.filter(
        (a) => a.id !== appId && a._id?.toString() !== appId
      );
      await user.save();
    }

    res.json({ message: 'Application removed', applications: user.studentProfile?.jobApplications || [] });
  } catch {
    res.status(500).json({ error: 'Failed to remove application.' });
  }
});

router.post('/bookmark', authMiddleware, validateRequest(bookmarkSchema), async (req, res) => {
  try {
    const { itemId, itemType, title, trackSlug } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    if (!user.studentProfile) user.studentProfile = {};
    if (!Array.isArray(user.studentProfile.bookmarkedOpportunities)) {
      user.studentProfile.bookmarkedOpportunities = [];
    }

    const existingIdx = user.studentProfile.bookmarkedOpportunities.findIndex(
      (b) => b.itemId === itemId && b.itemType === itemType
    );

    let isBookmarked = false;
    if (existingIdx >= 0) {
      user.studentProfile.bookmarkedOpportunities.splice(existingIdx, 1);
      isBookmarked = false;
    } else {
      user.studentProfile.bookmarkedOpportunities.push({
        itemId,
        itemType,
        title,
        trackSlug,
        bookmarkedAt: new Date()
      });
      isBookmarked = true;
    }

    await user.save();
    res.json({
      message: isBookmarked ? 'Bookmarked' : 'Bookmark removed',
      isBookmarked,
      bookmarks: user.studentProfile.bookmarkedOpportunities
    });
  } catch {
    res.status(500).json({ error: 'Failed to toggle bookmark.' });
  }
});

router.get('/my-bookmarks', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('studentProfile.bookmarkedOpportunities');
    res.json(user?.studentProfile?.bookmarkedOpportunities || []);
  } catch {
    res.status(500).json({ error: 'Failed to retrieve bookmarks.' });
  }
});

export default router;
