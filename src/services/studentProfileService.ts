import { ApiService } from './apiService';
import { UserProfile } from '../types/auth';
import {
  isSafeExternalUrl,
  isSafeImageDataUrl,
  safeJsonParse,
  stripDangerousKeys
} from '../utils/security';

export interface MockInterviewRecord {
  id: string;
  role: string;
  companyTarget: string;
  date: string;
  score: number;
  durationMinutes: number;
  feedback: string;
  strengths: string;
  areasToImprove: string;
}

export interface EarnedCertificate {
  id: string;
  title: string;
  credentialId: string;
  issueDate: string;
  recipientName: string;
  module: string;
  score: number;
  verificationUrl: string;
}

export interface SavedInterviewQuestionItem {
  id: string;
  question: string;
  topic: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  frequency: string;
  answerSummary: string;
  savedAt: string;
}

export interface StudentExtendedProfile {
  avatar: string;
  avatarType: 'preset' | 'custom' | 'initials';
  fullName: string;
  email: string;
  collegeName: string;
  degree: string;
  branch: string;
  semester: string;
  graduationYear: string;
  careerGoal: string;
  targetCompanyTier: string;
  targetPackage: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  uploadedResumeName?: string;
  uploadedResumeDate?: string;
  uploadedResumeSize?: string;
  uploadedResumeData?: string;
  mockInterviews: MockInterviewRecord[];
  certificates: EarnedCertificate[];
  savedInterviewQuestions: SavedInterviewQuestionItem[];
  notifications: {
    dailyStudyReminder: boolean;
    streakAlerts: boolean;
    weeklyProgressDigest: boolean;
    mockInterviewTips: boolean;
  };
  privacy: {
    isProfilePublic: boolean;
    showOnLeaderboard: boolean;
    shareActivityWithPeers: boolean;
    allowAiPersonalization: boolean;
  };
  bio: string;
}

const STORAGE_KEY = 'seekhsetu_student_extended_profile';

export const DEFAULT_AVATARS = [
  { id: 'av-1', label: 'Code Ninja', emoji: '🥷', bg: 'from-orange-500 to-amber-600' },
  { id: 'av-2', label: 'Tech Lead', emoji: '🧑‍💻', bg: 'from-blue-600 to-indigo-600' },
  { id: 'av-3', label: 'AI Pioneer', emoji: '🤖', bg: 'from-emerald-500 to-teal-600' },
  { id: 'av-4', label: 'Cyberpunk', emoji: '⚡', bg: 'from-purple-600 to-pink-600' },
  { id: 'av-5', label: 'Full Stack', emoji: '🚀', bg: 'from-rose-500 to-red-600' },
  { id: 'av-6', label: 'Algo Master', emoji: '🧠', bg: 'from-indigo-600 to-cyan-600' },
  { id: 'av-7', label: 'Cloud Architect', emoji: '☁️', bg: 'from-sky-500 to-blue-600' },
  { id: 'av-8', label: 'Bug Hunter', emoji: '🎯', bg: 'from-amber-500 to-orange-600' }
];

export const CAREER_GOAL_OPTIONS = [
  'Full Stack Software Engineer',
  'Frontend Engineer (React / Next.js)',
  'Backend Systems Engineer (Node / Go / Java)',
  'Data Structures & Algorithms Specialist',
  'DevOps & Cloud Engineer',
  'Data Analyst / Machine Learning Engineer',
  'Mobile App Engineer (React Native / Flutter)',
  'Quality Assurance & Automation Engineer'
];

export const COMPANY_TIER_OPTIONS = [
  'Tier 1 / FAANG (Google, Amazon, Microsoft)',
  'High-Growth Unicorns (Swiggy, Zomato, Razorpay)',
  'Established Product Enterprises (Adobe, Salesforce, Intuit)',
  'Fintech & Investment Banking (Goldman Sachs, Morgan Stanley)',
  'Fast-Paced Tech Startups'
];

export const CTC_PACKAGE_OPTIONS = [
  '₹6 - ₹10 LPA (Entry Placement)',
  '₹10 - ₹18 LPA (Standard SDE-1)',
  '₹18 - ₹30 LPA (High Growth Product)',
  '₹30+ LPA (Top Tier / International Remote)'
];

const getInitialDefaultProfile = (userName?: string, userEmail?: string): StudentExtendedProfile => ({
  avatar: 'av-1',
  avatarType: 'preset',
  fullName: userName || '',
  email: userEmail || '',
  collegeName: '',
  degree: '',
  branch: '',
  semester: '',
  graduationYear: '',
  careerGoal: '',
  targetCompanyTier: '',
  targetPackage: '',
  linkedinUrl: '',
  githubUrl: '',
  portfolioUrl: '',
  uploadedResumeName: '',
  uploadedResumeDate: '',
  uploadedResumeSize: '',
  bio: '',
  mockInterviews: [],
  certificates: [],
  savedInterviewQuestions: [],
  notifications: {
    dailyStudyReminder: true,
    streakAlerts: true,
    weeklyProgressDigest: true,
    mockInterviewTips: true
  },
  privacy: {
    isProfilePublic: true,
    showOnLeaderboard: true,
    shareActivityWithPeers: true,
    allowAiPersonalization: true
  }
});

const sanitizeExternalProfileUrl = (val: unknown): string => {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  return isSafeExternalUrl(trimmed) ? trimmed : '';
};

const sanitizeProfile = (raw: any, userName?: string, userEmail?: string): StudentExtendedProfile => {
  const defaultProfile = getInitialDefaultProfile(userName, userEmail);
  if (!raw || typeof raw !== 'object') return defaultProfile;

  const safeRaw = stripDangerousKeys(raw);

  const isDemoName = safeRaw.fullName === 'Aarav Sharma';
  const isDemoCollege =
    safeRaw.collegeName === 'National Institute of Technology' ||
    safeRaw.collegeName === 'Indian Institute of Technology (IIT) Delhi';
  const isDemoResume =
    safeRaw.uploadedResumeName === 'Aarav_Sharma_Resume_2026.pdf' ||
    safeRaw.uploadedResumeName === 'Resume_SoftwareEngineer_2026.pdf';
  const isDemoGithub =
    safeRaw.githubUrl === 'https://github.com/student-seekhsetu' ||
    safeRaw.githubUrl === 'https://github.com/seekhsetu-student';
  const isDemoLinkedin =
    safeRaw.linkedinUrl === 'https://linkedin.com/in/student-seekhsetu' ||
    safeRaw.linkedinUrl === 'https://linkedin.com/in/seekhsetu-student';
  const isDemoPortfolio =
    safeRaw.portfolioUrl === 'https://portfolio.seekhsetu.dev' ||
    safeRaw.portfolioUrl === 'https://seekhsetu.dev';
  const isDemoBio =
    typeof safeRaw.bio === 'string' &&
    safeRaw.bio.includes('Aspiring Full Stack Engineer passionate about scalable distributed systems');

  const cleanMockInterviews = Array.isArray(safeRaw.mockInterviews)
    ? safeRaw.mockInterviews.filter((m: any) => m && m.id && !String(m.id).startsWith('mock-'))
    : [];

  const cleanCertificates = Array.isArray(safeRaw.certificates)
    ? safeRaw.certificates
        .filter((c: any) => c && c.id && !String(c.id).startsWith('cert-'))
        .map((c: any) => ({
          ...c,
          verificationUrl: sanitizeExternalProfileUrl(c.verificationUrl)
        }))
    : [];

  const cleanQuestions = Array.isArray(safeRaw.savedInterviewQuestions)
    ? safeRaw.savedInterviewQuestions.filter((q: any) => q && q.id && !String(q.id).startsWith('q-'))
    : [];

  const avatarVal = typeof safeRaw.avatar === 'string' ? safeRaw.avatar : defaultProfile.avatar;
  const isPresetAvatar = DEFAULT_AVATARS.some((a) => a.id === avatarVal);
  const safeAvatar = isPresetAvatar || isSafeImageDataUrl(avatarVal) ? avatarVal : defaultProfile.avatar;

  return {
    avatar: safeAvatar,
    avatarType: safeRaw.avatarType === 'custom' && isSafeImageDataUrl(safeAvatar)
      ? 'custom'
      : safeRaw.avatarType === 'initials'
      ? 'initials'
      : 'preset',
    fullName: isDemoName ? (userName || '') : (safeRaw.fullName || userName || ''),
    email: (userEmail && userEmail.trim()) || safeRaw.email || '',
    collegeName: isDemoCollege ? '' : (safeRaw.collegeName || ''),
    degree: isDemoCollege ? '' : (safeRaw.degree || ''),
    branch: isDemoCollege ? '' : (safeRaw.branch || ''),
    semester: isDemoCollege ? '' : (safeRaw.semester || ''),
    graduationYear: isDemoCollege ? '' : (safeRaw.graduationYear || ''),
    careerGoal: safeRaw.careerGoal || '',
    targetCompanyTier: safeRaw.targetCompanyTier || '',
    targetPackage: safeRaw.targetPackage || '',
    linkedinUrl: isDemoLinkedin ? '' : sanitizeExternalProfileUrl(safeRaw.linkedinUrl),
    githubUrl: isDemoGithub ? '' : sanitizeExternalProfileUrl(safeRaw.githubUrl),
    portfolioUrl: isDemoPortfolio ? '' : sanitizeExternalProfileUrl(safeRaw.portfolioUrl),
    uploadedResumeName: isDemoResume ? '' : (safeRaw.uploadedResumeName || ''),
    uploadedResumeDate: isDemoResume ? '' : (safeRaw.uploadedResumeDate || ''),
    uploadedResumeSize: isDemoResume ? '' : (safeRaw.uploadedResumeSize || ''),
    bio: isDemoBio ? '' : (safeRaw.bio || ''),
    mockInterviews: cleanMockInterviews,
    certificates: cleanCertificates,
    savedInterviewQuestions: cleanQuestions,
    notifications: {
      ...defaultProfile.notifications,
      ...(safeRaw.notifications && typeof safeRaw.notifications === 'object' ? safeRaw.notifications : {})
    },
    privacy: {
      ...defaultProfile.privacy,
      ...(safeRaw.privacy && typeof safeRaw.privacy === 'object' ? safeRaw.privacy : {})
    }
  };
};

export const studentProfileService = {
  getProfile: (userName?: string, userEmail?: string): StudentExtendedProfile => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = safeJsonParse<Record<string, any>>(stored, 1024 * 1024);
        if (parsed) {
          return sanitizeProfile(parsed, userName, userEmail);
        }
      }
    } catch {
      // ignore storage errors
    }
    const fresh = getInitialDefaultProfile(userName, userEmail);
    studentProfileService.saveLocalOnly(fresh);
    return fresh;
  },

  saveLocalOnly: (profile: StudentExtendedProfile): void => {
    try {
      const sanitized = sanitizeProfile(profile, profile.fullName, profile.email);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // ignore storage errors
    }
  },

  saveProfile: async (profile: StudentExtendedProfile): Promise<void> => {
    try {
      const sanitized = sanitizeProfile(profile, profile.fullName, profile.email);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));

      if (ApiService.hasActiveSession()) {
        const { email: _omitEmail, ...serverEditableProfile } = sanitized;
        await ApiService.updateProfile({
          studentProfile: serverEditableProfile,
          name: sanitized.fullName || undefined,
          avatar: sanitized.avatar || undefined
        }).catch(() => {
          // ignore offline sync errors
        });
      }
    } catch {
      // ignore
    }
  },

  syncFromDatabase: (dbUser: UserProfile | null): StudentExtendedProfile | null => {
    if (!dbUser) return null;
    const dbStudentProfile = dbUser.studentProfile;
    if (dbStudentProfile && typeof dbStudentProfile === 'object') {
      const sanitized = sanitizeProfile(dbStudentProfile, dbUser.name, dbUser.email);
      studentProfileService.saveLocalOnly(sanitized);
      return sanitized;
    }
    return null;
  },

  clearProfile: (): void => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
};
