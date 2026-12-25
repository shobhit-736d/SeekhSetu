import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { UserProfile, AuthResponse } from '../types/auth';
import { ApiService } from '../services/apiService';
import { studentProfileService } from '../services/studentProfileService';

interface AuthContextType {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isAuthenticating: boolean;
  role: 'student' | 'admin' | null;

  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  authModalTab: 'login' | 'register';
  setAuthModalTab: (tab: 'login' | 'register') => void;
  isAdminModalOpen: boolean;
  setIsAdminModalOpen: (open: boolean) => void;
  isProfileModalOpen: boolean;
  setIsProfileModalOpen: (open: boolean) => void;
  isSetPasswordModalOpen: boolean;
  dismissSetPasswordModal: () => void;

  loginWithEmailPassword: (email: string, password: string) => Promise<AuthResponse>;
  loginWithGoogle: (idToken: string, confirmLink?: boolean) => Promise<AuthResponse>;
  setAccountPassword: (password: string, confirmPassword: string) => Promise<AuthResponse>;
  logout: () => Promise<void>;
  updateProfile: (payload: { name?: string; avatar?: string; theme?: 'dark' | 'light'; dailyGoalMinutes?: number }) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'register'>('login');
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isSetPasswordModalOpen, setIsSetPasswordModalOpen] = useState(false);

  // Verify active HttpOnly session cookie with server on startup
  useEffect(() => {
    ApiService.purgeLegacyStorageTokens();

    const initAuth = async () => {
      try {
        const profile = await ApiService.getMe();
        studentProfileService.syncFromDatabase(profile);
        setUser(profile);
        if (profile.hasPassword !== true) {
          setIsSetPasswordModalOpen(true);
        }
      } catch {
        ApiService.setSessionState(false, null);
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();
  }, []);

  const loginWithEmailPassword = useCallback(async (email: string, password: string): Promise<AuthResponse> => {
    setIsAuthenticating(true);
    try {
      const res = await ApiService.loginWithPassword({ email, password });
      if (res.user) {
        studentProfileService.syncFromDatabase(res.user);
        setUser(res.user);
        setIsAuthModalOpen(false);
      }
      return res;
    } finally {
      setIsAuthenticating(false);
    }
  }, []);

  const loginWithGoogle = useCallback(async (idToken: string, confirmLink?: boolean): Promise<AuthResponse> => {
    setIsAuthenticating(true);
    try {
      const res = await ApiService.googleAuth({ idToken, confirmLink });
      if (res.user) {
        studentProfileService.syncFromDatabase(res.user);
        setUser(res.user);
        setIsAuthModalOpen(false);
        // Open password creation popup if account doesn't have a confirmed password yet
        // (checks !== true so even an older backend omitting hasPassword still prompts after Google sign-in)
        if (res.user.hasPassword !== true) {
          setIsSetPasswordModalOpen(true);
        }
      }
      return res;
    } finally {
      setIsAuthenticating(false);
    }
  }, []);

  const setAccountPassword = useCallback(async (password: string, confirmPassword: string): Promise<AuthResponse> => {
    const res = await ApiService.setPassword({ password, confirmPassword });
    if (res.user) {
      studentProfileService.syncFromDatabase(res.user);
      setUser(res.user);
    }
    setIsSetPasswordModalOpen(false);
    return res;
  }, []);

  const dismissSetPasswordModal = useCallback(() => {
    setIsSetPasswordModalOpen(false);
  }, []);

  const logout = useCallback(async () => {
    await ApiService.logout();
    studentProfileService.clearProfile();
    setUser(null);
    setIsAdminModalOpen(false);
    setIsProfileModalOpen(false);
    setIsSetPasswordModalOpen(false);
  }, []);

  const updateProfile = useCallback(async (payload: { name?: string; avatar?: string; theme?: 'dark' | 'light'; dailyGoalMinutes?: number }) => {
    const res = await ApiService.updateProfile(payload);
    studentProfileService.syncFromDatabase(res.user);
    setUser(res.user);
  }, []);

  const value: AuthContextType = {
    user,
    isAuthenticated: !!user,
    isLoading,
    isAuthenticating,
    role: user?.role || null,
    isAuthModalOpen,
    setIsAuthModalOpen,
    authModalTab,
    setAuthModalTab,
    isAdminModalOpen,
    setIsAdminModalOpen,
    isProfileModalOpen,
    setIsProfileModalOpen,
    isSetPasswordModalOpen,
    dismissSetPasswordModal,
    loginWithEmailPassword,
    loginWithGoogle,
    setAccountPassword,
    logout,
    updateProfile
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
