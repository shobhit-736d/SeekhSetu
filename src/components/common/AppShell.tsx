import React, { useState, useEffect } from 'react';
import { Header } from './Header';
import { Navigation } from './Navigation';
import { ToastNotification } from './ToastNotification';
import { CommandPalette } from './CommandPalette';
import { Footer } from './Footer';
import { GlobalAiAssistantDrawer } from '../ai-assistant/GlobalAiAssistantDrawer';
import { useStudy, ActiveTab } from '../../context/StudyContext';
import { useAuth } from '../../context/AuthContext';
import { LayoutDashboard, Map, Code2, Brain, FileCheck, X, User, Flame, Sun, Moon, LogIn } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const {
    activeTab,
    setActiveTab,
    theme,
    toggleTheme,
    studyStreakDays,
    timerState,
    isSidebarCollapsed,
    toggleSidebarCollapse
  } = useStudy();
  const { user, isAuthenticated, setIsAuthModalOpen, setAuthModalTab } = useAuth();

  // Close mobile drawer on Escape key & Keyboard shortcut to toggle sidebar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileDrawerOpen) {
        setMobileDrawerOpen(false);
      }
      // Toggle sidebar collapse with Ctrl+B or Cmd+B
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        const target = e.target as HTMLElement | null;
        const isInputField =
          target?.tagName === 'INPUT' ||
          target?.tagName === 'TEXTAREA' ||
          target?.isContentEditable;
        if (!isInputField) {
          e.preventDefault();
          toggleSidebarCollapse();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileDrawerOpen, toggleSidebarCollapse]);

  const mobileBottomNav: Array<{ id: ActiveTab; label: string; icon: any }> = [
    { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
    { id: 'roadmap', label: 'Roadmap', icon: Map },
    { id: 'coding', label: 'Coding', icon: Code2 },
    { id: 'aptitude', label: 'Aptitude', icon: Brain },
    { id: 'resume', label: 'Resume', icon: FileCheck },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F8FC] dark:bg-[#0D1326] text-[#172033] dark:text-[#F8FAFC] selection:bg-[#FF4D24] selection:text-white relative overflow-x-clip transition-colors duration-200">
      {/* Top Fixed Header */}
      <Header
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        mobileMenuOpen={mobileDrawerOpen}
        setMobileMenuOpen={setMobileDrawerOpen}
      />

      {/* Main Body Layout: Fixed Left Sidebar + Page Content + Footer */}
      <div className="pt-16 flex-1 flex w-full">
        {/* Desktop Left Fixed Sidebar */}
        <Navigation />

        {/* Content & Footer Area with dynamic left padding matching collapsed/expanded sidebar */}
        <div
          className={`flex-1 min-w-0 flex flex-col justify-between transition-all duration-300 ease-in-out ${
            isSidebarCollapsed ? 'lg:pl-20' : 'lg:pl-64'
          }`}
        >
          <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 lg:pb-8">
            {children}
          </main>

          {/* Footer */}
          <Footer />
        </div>
      </div>

      {/* Mobile Drawer Overlay */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            {/* Smooth Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => setMobileDrawerOpen(false)}
              aria-hidden="true"
            />

            {/* Sliding Drawer */}
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 250 }}
              className="relative w-76 max-w-[85vw] bg-white dark:bg-[#131B36] border-r border-[#E5EBF3] dark:border-[#232C4F] h-full shadow-2xl flex flex-col z-10"
              role="dialog"
              aria-modal="true"
              aria-label="Navigation Menu"
            >
              {/* Drawer Brand Header */}
              <div className="p-4 border-b border-[#E5EBF3] dark:border-[#232C4F] flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    setActiveTab('dashboard');
                  }}
                  className="flex items-center gap-2.5 text-left group"
                >
                  <img
                    src={theme === 'dark' ? '/brand/icon_emblem_dark_trans.png' : '/brand/icon_emblem_light_trans.png'}
                    alt="SeekhSetu Logo"
                    className="h-8 w-auto object-contain select-none group-hover:scale-105 transition-transform"
                  />
                  <div>
                    <span className="font-display font-black text-lg tracking-tight text-[#101B4B] dark:text-white">
                      Seekh<span className="text-[#FF4D24]">Setu</span>
                    </span>
                    <p className="text-[10px] text-[#FF4D24] font-semibold leading-none">
                      Learn Today, Lead Tomorrow.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="p-2 rounded-xl text-[#64748B] hover:text-[#172033] dark:hover:text-white hover:bg-[#F5F8FC] dark:hover:bg-white/5 transition-colors"
                  aria-label="Close navigation menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Quick Status Pill Bar */}
              <div className="px-3 py-2.5 bg-[#F5F8FC] dark:bg-white/5 border-b border-[#E5EBF3] dark:border-[#232C4F] flex items-center justify-between gap-2">
                {/* Streak */}
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs font-bold text-amber-600 dark:text-amber-400">
                  <Flame className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                  <span>{studyStreakDays}d Streak</span>
                </div>

                {/* Theme Toggle */}
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="p-1.5 rounded-lg bg-white dark:bg-[#1B2446] border border-[#E5EBF3] dark:border-[#232C4F] text-[#172033] dark:text-white hover:border-[#FF4D24] transition-colors"
                  title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
                  aria-label="Toggle theme"
                >
                  {theme === 'dark' ? (
                    <Sun className="w-4 h-4 text-amber-400" />
                  ) : (
                    <Moon className="w-4 h-4 text-slate-700" />
                  )}
                </button>
              </div>

              {/* Navigation Links */}
              <div className="flex-1 overflow-y-auto">
                <Navigation
                  isMobileDrawer
                  onItemClick={() => setMobileDrawerOpen(false)}
                />
              </div>

              {/* Drawer Bottom Controls */}
              <div className="p-3 border-t border-[#E5EBF3] dark:border-[#232C4F] space-y-2">
                {isAuthenticated && user ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileDrawerOpen(false);
                      setActiveTab('profile');
                    }}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#F5F8FC] dark:bg-white/5 hover:bg-[#FF4D24]/10 text-xs font-bold text-[#172033] dark:text-white border border-[#E5EBF3] dark:border-[#232C4F] hover:border-[#FF4D24]/40 transition-all shadow-xs"
                  >
                    <User className="w-4 h-4 text-[#FF4D24]" />
                    <span>My Profile & Settings</span>
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMobileDrawerOpen(false);
                        setAuthModalTab('login');
                        setIsAuthModalOpen(true);
                      }}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#FF4D24] text-white text-xs font-bold shadow-xs transition-all"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Sign In</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileDrawerOpen(false);
                        setAuthModalTab('register');
                        setIsAuthModalOpen(true);
                      }}
                      className="px-3 py-2 rounded-xl bg-[#F5F8FC] dark:bg-white/5 border border-[#E5EBF3] dark:border-[#232C4F] text-xs font-semibold text-[#172033] dark:text-white hover:bg-white dark:hover:bg-white/10 transition-all"
                    >
                      Register
                    </button>
                  </div>
                )}
                <p className="text-[11px] text-[#64748B] dark:text-slate-400 text-center">
                  SeekhSetu • Learn Today, Lead Tomorrow.
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Mobile Sticky Bottom Navigation Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#131B36]/95 backdrop-blur-md border-t border-[#E5EBF3] dark:border-[#232C4F] lg:hidden px-3 py-2 flex items-center justify-around shadow-lg">
        {mobileBottomNav.map(item => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                if (!isAuthenticated) {
                  setAuthModalTab('login');
                  setIsAuthModalOpen(true);
                  return;
                }
                setActiveTab(item.id);
              }}
              className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition-all ${
                isActive
                  ? 'text-[#FF4D24] font-bold scale-105'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#172033] dark:hover:text-white'
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.8} />
              <span className="text-[10px] font-medium tracking-tight">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Global Command Palette */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
      />

      {/* Global AI Doubt Assistant (Available across all pages) */}
      <GlobalAiAssistantDrawer />

      {/* Global Toast Container */}
      <ToastNotification />
    </div>
  );
};
