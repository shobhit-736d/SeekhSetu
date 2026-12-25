import { z } from 'zod';
import {
  Bookmark,
  RevisionTask,
  StudySessionRecord,
  QuizAttemptRecord,
  IncorrectQuestionItem,
  FlashcardMastery
} from '../types/roadmap';
import {
  CodingSubmission,
  AptitudeAttemptRecord,
  ResumeProfile,
  AiChatMessage
} from '../types/placement';
import { safeJsonParse, stripDangerousKeys } from '../utils/security';

export const MAX_IMPORT_BYTES = 2 * 1024 * 1024; // 2MB hard limit for JSON imports
export const CURRENT_STORAGE_VERSION = 2;

export interface StorageSchema {
  version: number;
  completedTopics: Record<string, boolean>;
  completedDays: Record<number, boolean>;
  starredDays: number[];
  bookmarkedConcepts: Bookmark[];
  notes: Record<string, string>;
  revisionTasks: RevisionTask[];
  studySessions: StudySessionRecord[];
  quizAttempts: QuizAttemptRecord[];
  incorrectQuestions: IncorrectQuestionItem[];
  flashcardMastery: Record<string, FlashcardMastery>;
  theme: 'dark' | 'light';
  dailyGoalMinutes: number;
  lastActiveDay: number;
  lastActiveTopicId?: string;

  solvedCodingQuestions: string[];
  bookmarkedCodingQuestions: string[];
  codingSubmissions: CodingSubmission[];
  aptitudeAttempts: AptitudeAttemptRecord[];
  savedResumes: ResumeProfile[];
  activeResume: ResumeProfile | null;
  latestAtsScore: number;
  aiChatMessages: AiChatMessage[];

  enrolledTracks: string[];
  activeTrack: string;
  jobApplications: any[];
  opportunityBookmarks: any[];
  completedTrackMilestones: Record<string, string[]>;
  bookmarkedInterviewQuestionIds: string[];
  masteredInterviewQuestionIds: string[];
}

const storageImportSchema = z.object({
  version: z.number().int().min(1).max(100).optional(),
  completedTopics: z.record(z.string().max(120), z.boolean()).optional(),
  completedDays: z.record(z.string().max(20), z.boolean()).optional(),
  starredDays: z.array(z.number().int().min(1).max(365)).max(365).optional(),
  bookmarkedConcepts: z.array(z.any()).max(500).optional(),
  notes: z.record(z.string().max(120), z.string().max(30000)).optional(),
  revisionTasks: z.array(z.any()).max(500).optional(),
  studySessions: z.array(z.any()).max(5000).optional(),
  quizAttempts: z.array(z.any()).max(2000).optional(),
  incorrectQuestions: z.array(z.any()).max(2000).optional(),
  flashcardMastery: z.record(z.string().max(120), z.enum(['unfamiliar', 'learning', 'familiar', 'mastered'])).optional(),
  theme: z.enum(['dark', 'light']).optional(),
  dailyGoalMinutes: z.number().int().min(15).max(720).optional(),
  lastActiveDay: z.number().int().min(1).max(365).optional(),
  lastActiveTopicId: z.string().max(120).optional(),
  solvedCodingQuestions: z.array(z.string().max(120)).max(2000).optional(),
  bookmarkedCodingQuestions: z.array(z.string().max(120)).max(2000).optional(),
  codingSubmissions: z.array(z.any()).max(1000).optional(),
  aptitudeAttempts: z.array(z.any()).max(1000).optional(),
  savedResumes: z.array(z.any()).max(50).optional(),
  activeResume: z.any().nullable().optional(),
  latestAtsScore: z.number().min(0).max(100).optional(),
  aiChatMessages: z.array(z.any()).max(500).optional(),
  enrolledTracks: z.array(z.string().max(80)).max(50).optional(),
  activeTrack: z.string().max(80).optional(),
  jobApplications: z.array(z.any()).max(500).optional(),
  opportunityBookmarks: z.array(z.any()).max(500).optional(),
  completedTrackMilestones: z.record(z.string().max(80), z.array(z.string().max(120)).max(500)).optional(),
  bookmarkedInterviewQuestionIds: z.array(z.string().max(120)).max(1000).optional(),
  masteredInterviewQuestionIds: z.array(z.string().max(120)).max(1000).optional()
});

export const getSavedTheme = (): 'dark' | 'light' => {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = localStorage.getItem('seekhsetu_theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  return 'light';
};

export const getEmptyUserState = (): StorageSchema => ({
  version: CURRENT_STORAGE_VERSION,
  completedTopics: {},
  completedDays: {},
  starredDays: [],
  bookmarkedConcepts: [],
  notes: {},
  flashcardMastery: {},
  revisionTasks: [],
  studySessions: [],
  quizAttempts: [],
  incorrectQuestions: [],
  theme: getSavedTheme(),
  dailyGoalMinutes: 120,
  lastActiveDay: 1,
  lastActiveTopicId: 'day1-topic1',
  solvedCodingQuestions: [],
  bookmarkedCodingQuestions: [],
  codingSubmissions: [],
  aptitudeAttempts: [],
  savedResumes: [],
  activeResume: null,
  latestAtsScore: 0,
  aiChatMessages: [],
  enrolledTracks: ['fullstack-web'],
  activeTrack: 'fullstack-web',
  jobApplications: [],
  opportunityBookmarks: [],
  completedTrackMilestones: {},
  bookmarkedInterviewQuestionIds: [],
  masteredInterviewQuestionIds: []
});

const getStorageKey = (userId?: string): string => {
  const safeId = userId ? userId.replace(/[^a-zA-Z0-9_-]/g, '') : '';
  return safeId ? `seekhsetu_store_${safeId}` : 'seekhsetu_guest_store';
};

function migrateAndNormalizeStorage(parsed: Record<string, any>): StorageSchema {
  const empty = getEmptyUserState();
  const clean = stripDangerousKeys(parsed);

  const normalized: StorageSchema = {
    ...empty,
    version: CURRENT_STORAGE_VERSION,
    completedTopics: clean.completedTopics && typeof clean.completedTopics === 'object' && !Array.isArray(clean.completedTopics) ? clean.completedTopics : {},
    completedDays: clean.completedDays && typeof clean.completedDays === 'object' && !Array.isArray(clean.completedDays) ? clean.completedDays : {},
    starredDays: Array.isArray(clean.starredDays) ? clean.starredDays.filter((d: unknown) => typeof d === 'number') : [],
    bookmarkedConcepts: Array.isArray(clean.bookmarkedConcepts) ? clean.bookmarkedConcepts : [],
    notes: clean.notes && typeof clean.notes === 'object' && !Array.isArray(clean.notes) ? clean.notes : {},
    revisionTasks: Array.isArray(clean.revisionTasks) ? clean.revisionTasks : [],
    studySessions: Array.isArray(clean.studySessions) ? clean.studySessions : [],
    quizAttempts: Array.isArray(clean.quizAttempts) ? clean.quizAttempts : [],
    incorrectQuestions: Array.isArray(clean.incorrectQuestions) ? clean.incorrectQuestions : [],
    flashcardMastery: clean.flashcardMastery && typeof clean.flashcardMastery === 'object' && !Array.isArray(clean.flashcardMastery) ? clean.flashcardMastery : {},
    theme: clean.theme === 'dark' || clean.theme === 'light' ? clean.theme : empty.theme,
    dailyGoalMinutes: typeof clean.dailyGoalMinutes === 'number' && clean.dailyGoalMinutes >= 15 && clean.dailyGoalMinutes <= 720 ? clean.dailyGoalMinutes : 120,
    lastActiveDay: typeof clean.lastActiveDay === 'number' && clean.lastActiveDay >= 1 ? clean.lastActiveDay : 1,
    lastActiveTopicId: typeof clean.lastActiveTopicId === 'string' ? clean.lastActiveTopicId.slice(0, 120) : 'day1-topic1',
    solvedCodingQuestions: Array.isArray(clean.solvedCodingQuestions) ? clean.solvedCodingQuestions : [],
    bookmarkedCodingQuestions: Array.isArray(clean.bookmarkedCodingQuestions) ? clean.bookmarkedCodingQuestions : [],
    codingSubmissions: Array.isArray(clean.codingSubmissions) ? clean.codingSubmissions : [],
    aptitudeAttempts: Array.isArray(clean.aptitudeAttempts) ? clean.aptitudeAttempts : [],
    savedResumes: Array.isArray(clean.savedResumes) ? clean.savedResumes : [],
    activeResume: clean.activeResume && typeof clean.activeResume === 'object' ? clean.activeResume : null,
    latestAtsScore: typeof clean.latestAtsScore === 'number' ? Math.min(100, Math.max(0, clean.latestAtsScore)) : 0,
    aiChatMessages: Array.isArray(clean.aiChatMessages) ? clean.aiChatMessages : [],
    enrolledTracks: Array.isArray(clean.enrolledTracks) && clean.enrolledTracks.length > 0 ? clean.enrolledTracks : ['fullstack-web'],
    activeTrack: typeof clean.activeTrack === 'string' && clean.activeTrack ? clean.activeTrack : 'fullstack-web',
    jobApplications: Array.isArray(clean.jobApplications) ? clean.jobApplications : [],
    opportunityBookmarks: Array.isArray(clean.opportunityBookmarks) ? clean.opportunityBookmarks : [],
    completedTrackMilestones: clean.completedTrackMilestones && typeof clean.completedTrackMilestones === 'object' && !Array.isArray(clean.completedTrackMilestones) ? clean.completedTrackMilestones : {},
    bookmarkedInterviewQuestionIds: Array.isArray(clean.bookmarkedInterviewQuestionIds) ? clean.bookmarkedInterviewQuestionIds : [],
    masteredInterviewQuestionIds: Array.isArray(clean.masteredInterviewQuestionIds) ? clean.masteredInterviewQuestionIds : []
  };

  return normalized;
}

export const loadUserStorage = (userId?: string): StorageSchema => {
  const empty = getEmptyUserState();
  if (!userId) return empty;

  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return empty;

    const parsed = safeJsonParse<Record<string, any>>(raw, 5 * 1024 * 1024);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return empty;
    }

    return migrateAndNormalizeStorage(parsed);
  } catch {
    return empty;
  }
};

export const saveUserStorage = (userId: string | undefined, data: StorageSchema): void => {
  try {
    if (data.theme === 'dark' || data.theme === 'light') {
      localStorage.setItem('seekhsetu_theme', data.theme);
    }
    if (userId) {
      localStorage.setItem(getStorageKey(userId), JSON.stringify(stripDangerousKeys(data)));
    }
  } catch {
    // ignore storage quota errors
  }
};

export const clearUserStorage = (userId?: string): void => {
  if (userId) {
    try {
      localStorage.removeItem(getStorageKey(userId));
    } catch {
      // ignore
    }
  }
};

export const exportUserStorageJSON = (userId?: string): string => {
  const data = loadUserStorage(userId);
  return JSON.stringify(data, null, 2);
};

export const importUserStorageDetailed = (
  userId: string | undefined,
  jsonString: string
): { ok: boolean; error?: string } => {
  if (!userId) {
    return { ok: false, error: 'Authentication required before importing progress.' };
  }
  if (typeof jsonString !== 'string' || !jsonString.trim()) {
    return { ok: false, error: 'Empty import payload.' };
  }
  if (new Blob([jsonString]).size > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'Import file exceeds the 2MB security limit.' };
  }

  const parsed = safeJsonParse<Record<string, any>>(jsonString, MAX_IMPORT_BYTES);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Invalid JSON backup structure.' };
  }

  // Reject unexpected unknown top-level keys or sensitive auth fields
  const forbiddenKeys = ['token', 'jwt', 'password', 'passwordHash', 'session', 'role', 'csrfToken'];
  for (const key of forbiddenKeys) {
    if (Object.prototype.hasOwnProperty.call(parsed, key)) {
      return { ok: false, error: 'Import rejected: backup contains disallowed security fields.' };
    }
  }

  const validation = storageImportSchema.safeParse(parsed);
  if (!validation.success) {
    return { ok: false, error: 'Import failed schema validation.' };
  }

  const normalized = migrateAndNormalizeStorage(validation.data);
  saveUserStorage(userId, normalized);
  return { ok: true };
};

export const importUserStorageJSON = (userId: string | undefined, jsonString: string): boolean => {
  return importUserStorageDetailed(userId, jsonString).ok;
};
