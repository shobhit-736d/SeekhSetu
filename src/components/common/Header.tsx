import React, { useState, useEffect } from 'react';
import {
  Search,
  Bell,
  Sun,
  Moon,
  Database,
  Download,
  RotateCcw,
  Menu,
  X,
  User,
  Shield,
  LogOut,
  ChevronDown,
  Copy,
  Check,
  Flame,
  Clock,
  Sparkles,
  Smartphone
} from 'lucide-react';
import { useStudy } from '../../context/StudyContext';
import { useAuth } from '../../context/AuthContext';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { exportUserStorageJSON } from '../../services/storageService';

interface HeaderProps {
  onOpenCommandPalette: () => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenCommandPalette,
  mobileMenuOpen,
  setMobileMenuOpen
}) => {
  const {
    timerState,
    setActiveTab,
    studyStreakDays,
    theme,
    toggleTheme,
    resetAllData,
    showToast
  } = useStudy();

  const {
    user,
    isAuthenticated,
    logout,
    setIsAuthModalOpen,
    setAuthModalTab,
    setIsAdminModalOpen
  } = useAuth();

  const { canInstall, promptInstall } = usePwaInstall();

  const [dataMenuOpen, setDataMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  // Close menus on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDataMenuOpen(false);
        setUserMenuOpen(false);
        setNotificationsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const formatTimer = (totalSecs: number) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const remainingSeconds = Math.max(0, timerState.targetMinutes * 60 - timerState.elapsedSeconds);

  const handleExportData = () => {
    const jsonStr = exportUserStorageJSON(user?.id);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `seekhsetu-${user ? user.name.replace(/\s+/g, '_') : 'user'}-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Personal data exported as JSON backup', 'success');
    setDataMenuOpen(false);
  };

  const handleResetConfirm = () => {
    if (window.confirm('Are you sure you want to reset your personal study progress, sessions, and bookmarks? This cannot be undone.')) {
      resetAllData();
      setDataMenuOpen(false);
    }
  };

  const handleCopyId = () => {
    if (!user) return;
    navigator.clipboard.writeText(user.id);
    setCopiedId(true);
    showToast('User ID copied to clipboard', 'info');
    setTimeout(() => setCopiedId(false), 2000);
  };

  const userInitial = user?.name ? user.name.charAt(0).toUpperCase() : 'S';
  const displayName = user?.name ? user.name.split(' ')[0] : 'SeekhSetu';
  const displayRole = user?.role ? user.role.toUpperCase() : 'STUDENT';

  // Shared User Popover Dropdown
  const renderUserMenuDropdown = () => {
    if (!userMenuOpen || !isAuthenticated || !user) return null;

    return (
      <>
        <div
          className="fixed inset-0 z-40"
          onClick={() => setUserMenuOpen(false)}
        />
        <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-[#1B2446] border border-[#E5EBF3] dark:border-[#232C4F] rounded-2xl shadow-xl py-2 z-50 text-xs animate-in fade-in zoom-in-95 duration-150">
          {/* User info card */}
          <div className="px-4 py-2 border-b border-[#E5EBF3] dark:border-[#232C4F]">
            <div className="flex items-center justify-between">
              <div className="font-bold text-[#101B4B] dark:text-white text-sm truncate">{user.name}</div>
              <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                user.role === 'admin'
                  ? 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/20'
                  : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
              }`}>
                {user.role}
              </span>
            </div>
            <div className="text-[11px] text-[#64748B] truncate mt-0.5">{user.email}</div>

            {/* Unique User ID */}
            <div className="mt-2 pt-2 border-t border-[#E5EBF3]/60 dark:border-[#232C4F]/60 flex items-center justify-between text-[10px] text-[#64748B]">
              <span className="font-mono">ID: {user.id.substring(0, 8)}...</span>
              <button
                type="button"
                onClick={handleCopyId}
                className="text-[#FF4D24] hover:underline flex items-center gap-1 font-semibold"
              >
                {copiedId ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                <span>{copiedId ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <div className="py-1">
            <button
              type="button"
              onClick={() => {
                setUserMenuOpen(false);
                setActiveTab('profile');
              }}
              className="w-full flex items-center gap-2.5 px-4 py-2 text-left text-[#172033] dark:text-white hover:bg-[#F5F8FC] dark:hover:bg-white/5 transition-colors"
            >
              <User className="w-3.5 h-3.5 text-[#FF4D24]" />
              <span>My Profile & Settings</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setUserMenuOpen(false);
                setActiveTab('timer');
              }}
              className="w-full flex items-center justify-between px-4 py-2 text-left text-[#172033] dark:text-white hover:bg-[#F5F8FC] dark:hover:bg-white/5 transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <Clock className="w-3.5 h-3.5 text-[#FF4D24]" />
                <span>Focus Timer</span>
              </div>
              <span className="font-mono text-xs font-bold text-[#FF4D24]">
                {timerState.isRunning ? formatTimer(remainingSeconds) : `${timerState.targetMinutes}m`}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="w-full flex items-center justify-between px-4 py-2 text-left text-[#172033] dark:text-white hover:bg-[#F5F8FC] dark:hover:bg-white/5 transition-colors"
            >
              <div className="flex items-center gap-2.5">
                {theme === 'dark' ? (
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-slate-700" />
                )}
                <span>Theme Appearance</span>
              </div>
              <span className="text-[10px] font-bold text-[#64748B] uppercase">
                {theme === 'dark' ? 'Dark' : 'Light'}
              </span>
            </button>

            {canInstall && (
              <button
                type="button"
                onClick={async () => {
                  setUserMenuOpen(false);
                  const outcome = await promptInstall();
                  if (outcome === 'accepted') {
                    showToast('SeekhSetu app installed!', 'success');
                  } else if (outcome === 'ios-manual') {
                    showToast('On iPhone/iPad: tap Share, then "Add to Home Screen".', 'info');
                  }
                }}
                className="w-full flex items-center gap-2.5 px-4 py-2 text-left text-[#172033] dark:text-white hover:bg-[#F5F8FC] dark:hover:bg-white/5 transition-colors"
              >
                <Smartphone className="w-3.5 h-3.5 text-[#FF4D24]" />
                <span>Install Mobile App</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExportData}
              className="w-full flex items-center gap-2.5 px-4 py-2 text-left text-[#172033] dark:text-white hover:bg-[#F5F8FC] dark:hover:bg-white/5 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-blue-500" />
              <span>Export Backup JSON</span>
            </button>

            {user.role === 'admin' && (
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  setIsAdminModalOpen(true);
                }}
                className="w-full flex items-center gap-2.5 px-4 py-2 text-left text-purple-600 dark:text-purple-400 hover:bg-purple-500/10 transition-colors"
              >
                <Shield className="w-3.5 h-3.5 text-purple-500" />
                <span>Admin Control Center</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setUserMenuOpen(false);
                logout();
                showToast('Signed out of SeekhSetu', 'info');
              }}
              className="w-full flex items-center gap-2.5 px-4 py-2 text-left text-red-500 hover:bg-red-500/10 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5 text-red-500" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </>
    );
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-40 h-16 w-full bg-white/95 dark:bg-[#131B36]/95 backdrop-blur-md border-b border-[#E5EBF3] dark:border-[#232C4F] transition-colors">
      {/* ============================================================== */}
      {/* MOBILE BAR (< md): Hamburger | Centered Logo | Profile Icon   */}
      {/* ============================================================== */}
      <div className="md:hidden w-full h-16 px-3 flex items-center justify-between relative">
        {/* Left: Hamburger menu toggle */}
        <button
          type="button"
          onClick={() => {
            setUserMenuOpen(false);
            setMobileMenuOpen(!mobileMenuOpen);
          }}
          className="p-2 rounded-xl text-[#64748B] hover:text-[#101B4B] dark:hover:text-white hover:bg-[#F5F8FC] dark:hover:bg-white/5 transition-colors z-10"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>

        {/* Center: Mathematically Centered Website Name & Emblem */}
        <div className="absolute left-1/2 -translate-x-1/2 flex items-center justify-center pointer-events-auto">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center gap-2 group active:scale-95 transition-transform"
            aria-label="SeekhSetu Home"
          >
            <img
              src={theme === 'dark' ? '/brand/icon_emblem_dark_trans.png' : '/brand/icon_emblem_light_trans.png'}
              alt="SeekhSetu Logo"
              className="h-7 w-auto object-contain drop-shadow-xs"
            />
            <span className="font-display font-black text-lg tracking-tight text-[#101B4B] dark:text-white">
              Seekh<span className="text-[#FF4D24]">Setu</span>
            </span>
          </button>
        </div>

        {/* Right: Profile Icon Button */}
        <div className="relative z-10">
          {isAuthenticated && user ? (
            <button
              type="button"
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className="w-9 h-9 rounded-full bg-[#FF4D24] text-white font-bold text-sm flex items-center justify-center shadow-xs active:scale-95 transition-transform"
              title={user.name}
              aria-label="Account menu"
              aria-expanded={userMenuOpen}
            >
              <span>{userInitial}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setAuthModalTab('login');
                setIsAuthModalOpen(true);
              }}
              className="w-9 h-9 rounded-full bg-[#FF4D24] text-white flex items-center justify-center shadow-xs active:scale-95 transition-transform"
              title="Sign In"
              aria-label="Sign in"
            >
              <User className="w-4 h-4" />
            </button>
          )}

          {renderUserMenuDropdown()}
        </div>
      </div>

      {/* ============================================================== */}
      {/* DESKTOP & TABLET BAR (>= md)                                   */}
      {/* ============================================================== */}
      <div className="hidden md:flex w-full px-4 sm:px-6 lg:px-8 h-16 items-center justify-between gap-4">
        {/* Left: Brand Identity */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          {/* Tablet hamburger menu toggle (hidden on lg where sidebar is docked) */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 rounded-xl text-[#64748B] hover:text-[#101B4B] dark:hover:text-white hover:bg-[#F5F8FC] dark:hover:bg-white/5 transition-colors"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center gap-2.5 sm:gap-3 group text-left"
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl overflow-hidden shadow-sm group-hover:scale-105 transition-transform flex items-center justify-center shrink-0">
              <img
                src="/brand/icon_emblem_dark_trans.png"
                alt="SeekhSetu Logo"
                className="w-full h-full object-contain hidden dark:block"
              />
              <img
                src="/brand/icon_emblem_light_trans.png"
                alt="SeekhSetu Logo"
                className="w-full h-full object-contain block dark:hidden"
              />
            </div>
            <div>
              <div className="flex items-center leading-none">
                <span className="font-display font-extrabold text-lg sm:text-xl tracking-tight text-[#101B4B] dark:text-white">
                  Seekh<span className="text-[#FF4D24]">Setu</span>
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] text-[#FF4D24] font-semibold leading-none tracking-tight mt-1">
                Learn Today, Lead Tomorrow.
              </p>
            </div>
          </button>
        </div>

        {/* Center: Global Search Pill */}
        <div className="flex-1 max-w-xl mx-2 sm:mx-6">
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="w-full flex items-center justify-between px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-full bg-[#F5F8FC] dark:bg-[#1B2446] border border-[#E5EBF3] dark:border-[#232C4F] hover:border-[#FF4D24]/40 hover:bg-white dark:hover:bg-[#1B2446]/80 text-xs sm:text-sm text-[#64748B] hover:text-[#172033] dark:hover:text-white transition-all shadow-sm group"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Search className="w-4 h-4 text-[#64748B] group-hover:text-[#FF4D24] transition-colors shrink-0" />
              <span className="truncate">Search topics, roadmaps, or resources...</span>
            </div>
            <div className="hidden sm:flex items-center gap-1 text-[11px] font-mono bg-white dark:bg-[#131B36] px-2 py-0.5 rounded-md border border-[#E5EBF3] dark:border-[#232C4F] text-[#64748B] shrink-0">
              <span>⌘K</span>
            </div>
          </button>
        </div>

        {/* Right: Notifications & User Profile */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Notifications Bell */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setNotificationsOpen(!notificationsOpen)}
              className="relative p-2 sm:p-2.5 rounded-full text-[#64748B] hover:text-[#101B4B] dark:hover:text-white hover:bg-[#F5F8FC] dark:hover:bg-white/5 transition-colors"
              title="Notifications"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              {/* Notification red dot badge */}
              <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-[#FF4D24] border-2 border-white dark:border-[#131B36] rounded-full" />
            </button>

            {/* Notifications Popover */}
            {notificationsOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setNotificationsOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#1B2446] border border-[#E5EBF3] dark:border-[#232C4F] rounded-2xl shadow-xl p-4 z-50 text-xs animate-in fade-in zoom-in-95 duration-150">
                  <div className="flex items-center justify-between pb-3 border-b border-[#E5EBF3] dark:border-[#232C4F]">
                    <span className="font-bold text-sm text-[#101B4B] dark:text-white">Notifications</span>
                    <span className="text-[10px] font-semibold text-[#FF4D24] bg-[#FF4D24]/10 px-2 py-0.5 rounded-full">
                      1 New
                    </span>
                  </div>

                  <div className="py-2 space-y-2.5">
                    <div className="flex items-start gap-3 p-2 rounded-xl bg-[#F5F8FC] dark:bg-white/5">
                      <div className="w-8 h-8 rounded-lg bg-[#FF4D24]/10 text-[#FF4D24] flex items-center justify-center shrink-0">
                        <Flame className="w-4 h-4 fill-[#FF4D24]" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-[#172033] dark:text-white leading-tight">
                          Study Streak Maintained!
                        </p>
                        <p className="text-[11px] text-[#64748B] mt-0.5">
                          You're currently on a {studyStreakDays}-day streak. Keep it up!
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-2 rounded-xl hover:bg-[#F5F8FC] dark:hover:bg-white/5 transition-colors">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-[#172033] dark:text-white leading-tight">
                          Placement Roadmaps Updated
                        </p>
                        <p className="text-[11px] text-[#64748B] mt-0.5">
                          Check out latest interview questions and system design notes.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#E5EBF3] dark:border-[#232C4F] text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setNotificationsOpen(false);
                        setActiveTab('roadmap');
                      }}
                      className="text-[#FF4D24] font-bold text-xs hover:underline"
                    >
                      View all activities
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* User Profile Pill Button (Desktop) */}
          {isAuthenticated && user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="flex items-center gap-2.5 p-1 pr-3 rounded-full border border-[#E5EBF3] dark:border-[#232C4F] bg-white dark:bg-[#1B2446] hover:border-[#FF4D24]/40 transition-all text-xs font-semibold text-[#172033] dark:text-white shadow-sm"
              >
                {/* Avatar Initial Circle */}
                <div className="w-8 h-8 rounded-full bg-[#FF4D24] text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-sm">
                  {userInitial}
                </div>

                {/* Name & Role Text */}
                <div className="text-left hidden sm:block leading-tight">
                  <div className="font-bold text-[#101B4B] dark:text-white truncate max-w-[110px]">
                    {displayName}
                  </div>
                  <div className="text-[9px] font-bold text-[#64748B] dark:text-slate-400 uppercase tracking-wider">
                    {displayRole}
                  </div>
                </div>

                <ChevronDown className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
              </button>

              {renderUserMenuDropdown()}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setAuthModalTab('login');
                  setIsAuthModalOpen(true);
                }}
                className="px-3.5 py-1.5 rounded-full border border-[#E5EBF3] dark:border-[#232C4F] text-[#101B4B] dark:text-white text-xs font-semibold hover:border-[#FF4D24]/40 hover:bg-[#F5F8FC] dark:hover:bg-white/5 transition-colors"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthModalTab('register');
                  setIsAuthModalOpen(true);
                }}
                className="px-3.5 py-1.5 rounded-full bg-[#FF4D24] hover:bg-[#E53E17] text-white text-xs font-semibold shadow-sm transition-colors"
              >
                Register
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
