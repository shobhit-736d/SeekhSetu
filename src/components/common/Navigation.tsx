import React, { useState } from 'react';
import {
  LayoutDashboard,
  Map,
  Compass,
  Code2,
  Target,
  Brain,
  MessageSquare,
  FileCheck,
  Award,
  Briefcase,
  FolderGit2,
  Library,
  BookOpen,
  Clock,
  Bookmark,
  BarChart3,
  Settings,
  PanelLeftClose,
  PanelLeft,
  Flame,
  Sparkles
} from 'lucide-react';
import { useStudy, ActiveTab } from '../../context/StudyContext';
import { useAuth } from '../../context/AuthContext';

interface NavigationProps {
  isMobileDrawer?: boolean;
  onItemClick?: () => void;
}

interface NavItemDef {
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  badge?: string;
  badgeColor?: string;
}

interface NavSectionDef {
  sectionTitle: string;
  items: NavItemDef[];
}

export const Navigation: React.FC<NavigationProps> = ({ isMobileDrawer = false, onItemClick }) => {
  const {
    activeTab,
    setActiveTab,
    solvedCodingQuestions,
    revisionTasks,
    bookmarkedConcepts,
    incorrectQuestions,
    starredDays,
    selectedDayNumber,
    latestAtsScore,
    timerState,
    isSidebarCollapsed,
    toggleSidebarCollapse
  } = useStudy();

  const { isAuthenticated, setIsAuthModalOpen, setAuthModalTab } = useAuth();
  const [isHovered, setIsHovered] = useState(false);

  // Expanded if pinned open OR if currently hovered
  const isExpanded = !isSidebarCollapsed || isHovered;

  const totalRevisionQueueCount =
    starredDays.length +
    revisionTasks.filter(t => !t.completed).length +
    bookmarkedConcepts.length +
    incorrectQuestions.length;

  // Comprehensive sections covering all learning, placement, career & revision modules
  const navSections: NavSectionDef[] = [
    {
      sectionTitle: 'Core Learning',
      items: [
        {
          id: 'dashboard',
          label: 'Dashboard',
          icon: LayoutDashboard,
        },
        {
          id: 'roadmap',
          label: 'Learning Roadmaps',
          icon: Map,
          badge: '30-Day Sprint',
        },
        {
          id: 'careers',
          label: 'Career Explorer',
          icon: Compass,
          badge: '18 Tracks',
        },
        {
          id: 'workspace',
          label: `Day ${selectedDayNumber} Study`,
          icon: BookOpen,
        },
      ]
    },
    {
      sectionTitle: 'Placement & Practice',
      items: [
        {
          id: 'coding',
          label: 'Coding Practice',
          icon: Code2,
          badge: solvedCodingQuestions.length > 0 ? `${solvedCodingQuestions.length} Solved` : undefined,
          badgeColor: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
        },
        {
          id: 'practice',
          label: 'Skill Assessments',
          icon: Target,
          badge: '18 Exams',
        },
        {
          id: 'aptitude',
          label: 'Aptitude Prep',
          icon: Brain,
          badge: 'Mocks',
        },
        {
          id: 'communication',
          label: 'Mock Interviews & HR',
          icon: MessageSquare,
          badge: 'STAR Bank',
        },
        {
          id: 'resume',
          label: 'AI Resume Studio',
          icon: FileCheck,
          badge: latestAtsScore > 0 ? `ATS ${latestAtsScore}` : 'ATS 85+',
          badgeColor: 'bg-[#FF4D24]/10 text-[#FF4D24] border border-[#FF4D24]/20'
        },
      ]
    },
    {
      sectionTitle: 'Careers & Opportunities',
      items: [
        {
          id: 'certifications',
          label: 'Certification Guide',
          icon: Award,
          badge: 'Verified',
          badgeColor: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
        },
        {
          id: 'jobs',
          label: 'Verified Opportunities',
          icon: Briefcase,
          badge: 'Hiring',
          badgeColor: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
        },
        {
          id: 'projects',
          label: 'Guided Projects',
          icon: FolderGit2,
          badge: 'Blueprints',
        },
        {
          id: 'resources',
          label: 'Resources Hub',
          icon: Library,
          badge: 'Curated',
        },
      ]
    },
    {
      sectionTitle: 'Tools & Productivity',
      items: [
        {
          id: 'timer',
          label: 'Focus Engine',
          icon: Clock,
          badge: timerState.isRunning ? 'Active' : `${timerState.targetMinutes}m`,
          badgeColor: timerState.isRunning ? 'bg-[#FF4D24] text-white animate-pulse' : undefined
        },
        {
          id: 'revision',
          label: 'Revision & Bookmarks',
          icon: Bookmark,
          badge: totalRevisionQueueCount > 0 ? `${totalRevisionQueueCount}` : undefined,
          badgeColor: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
        },
        {
          id: 'analytics',
          label: 'Performance Analytics',
          icon: BarChart3,
        },
        {
          id: 'profile',
          label: 'Settings & Profile',
          icon: Settings,
        },
      ]
    }
  ];

  const handleSelect = (tab: ActiveTab) => {
    if (!isAuthenticated) {
      setAuthModalTab('login');
      setIsAuthModalOpen(true);
      if (onItemClick) onItemClick();
      return;
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (onItemClick) onItemClick();
  };

  // -------------------------------------------------------------
  // Mobile Drawer Navigation (Always full width with clear labels)
  // -------------------------------------------------------------
  if (isMobileDrawer) {
    return (
      <nav className="flex flex-col gap-5 p-3.5 pb-8">
        {navSections.map(section => (
          <div key={section.sectionTitle} className="space-y-1">
            <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#94A3B8] dark:text-slate-500">
              {section.sectionTitle}
            </div>
            {section.items.map(item => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all text-left ${
                    isActive
                      ? 'bg-[#FFF1ED] dark:bg-[#FF4D24]/15 text-[#FF4D24] shadow-xs font-bold'
                      : 'text-[#64748B] dark:text-slate-400 hover:text-[#101B4B] dark:hover:text-white hover:bg-[#F5F8FC] dark:hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive
                          ? 'text-[#FF4D24]'
                          : 'text-[#64748B] dark:text-slate-400'
                      }`}
                      strokeWidth={isActive ? 2.3 : 1.9}
                    />
                    <span className="truncate">{item.label}</span>
                  </div>
                  {item.badge && (
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        item.badgeColor ||
                        (isActive
                          ? 'bg-[#FF4D24] text-white'
                          : 'bg-[#F5F8FC] dark:bg-white/10 text-[#64748B] dark:text-slate-300')
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>
    );
  }

  // -------------------------------------------------------------
  // Desktop Fixed Left Sidebar (Hover-to-Expand Supported)
  // -------------------------------------------------------------
  return (
    <aside
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`fixed top-16 left-0 bottom-0 z-30 bg-white dark:bg-[#131B36] border-r border-[#E5EBF3] dark:border-[#232C4F] flex flex-col justify-between hidden lg:flex select-none transition-all duration-300 ease-in-out ${
        isExpanded ? 'w-64 shadow-2xl' : 'w-20 shadow-none'
      }`}
      aria-label="Sidebar Navigation"
    >
      {/* Top Header / Status Bar with Pin Option */}
      <div
        className={`h-12 border-b border-[#E5EBF3] dark:border-[#232C4F] flex items-center shrink-0 ${
          isExpanded ? 'justify-between px-4' : 'justify-center px-2'
        }`}
      >
        {isExpanded ? (
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400 truncate">
            <Sparkles className="w-3.5 h-3.5 text-[#FF4D24] shrink-0" />
            <span className="truncate">Platform Menu</span>
          </div>
        ) : null}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleSidebarCollapse();
          }}
          className={`p-1.5 rounded-xl text-[#64748B] hover:text-[#FF4D24] hover:bg-[#F5F8FC] dark:hover:bg-white/5 border border-transparent hover:border-[#E5EBF3] dark:hover:border-[#232C4F] transition-all ${
            isExpanded ? '' : 'w-10 h-10 flex items-center justify-center'
          }`}
          title={isSidebarCollapsed ? 'Pin sidebar expanded' : 'Auto-collapse to icons'}
          aria-label={isSidebarCollapsed ? 'Pin sidebar expanded' : 'Auto-collapse to icons'}
        >
          {isSidebarCollapsed ? (
            <PanelLeft className="w-4 h-4 text-[#FF4D24]" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Scrollable Navigation List */}
      <div className="flex-1 overflow-y-auto no-scrollbar py-3 px-2.5 space-y-3">
        {navSections.map(section => (
          <div key={section.sectionTitle} className="space-y-1">
            {/* Section Header (when expanded) */}
            {isExpanded ? (
              <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#94A3B8] dark:text-slate-500 whitespace-nowrap">
                {section.sectionTitle}
              </div>
            ) : (
              <div className="my-2 border-t border-[#E5EBF3]/80 dark:border-[#232C4F]/80" />
            )}

            {/* Nav Items */}
            {section.items.map(item => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <div key={item.id} className="relative group">
                  <button
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    onMouseEnter={() => setIsHovered(true)}
                    className={`w-full flex items-center rounded-xl transition-all relative ${
                      isExpanded
                        ? 'justify-between px-3.5 py-2.5 text-sm font-semibold'
                        : 'justify-center p-2.5'
                    } ${
                      isActive
                        ? 'bg-[#FFF1ED] dark:bg-[#FF4D24]/15 text-[#FF4D24] font-bold shadow-xs'
                        : 'text-[#64748B] dark:text-slate-400 hover:text-[#101B4B] dark:hover:text-white hover:bg-[#F5F8FC] dark:hover:bg-white/5'
                    }`}
                    title={!isExpanded ? item.label : undefined}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`shrink-0 transition-transform ${
                          isExpanded ? 'w-4 h-4' : 'w-5 h-5'
                        } ${
                          isActive
                            ? 'text-[#FF4D24] scale-105'
                            : 'text-[#64748B] dark:text-slate-400 group-hover:text-[#101B4B] dark:group-hover:text-white'
                        }`}
                        strokeWidth={isActive ? 2.3 : 1.9}
                      />
                      {isExpanded && (
                        <span className="truncate whitespace-nowrap">{item.label}</span>
                      )}
                    </div>

                    {isExpanded && item.badge && (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap ${
                          item.badgeColor ||
                          (isActive
                            ? 'bg-[#FF4D24] text-white'
                            : 'bg-[#F5F8FC] dark:bg-white/10 text-[#64748B] dark:text-slate-300')
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}

                    {/* Compact dot badge in collapsed mode */}
                    {!isExpanded && item.badge && (
                      <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#FF4D24]" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* Footer Track Status Card */}
      <div className="p-3 border-t border-[#E5EBF3] dark:border-[#232C4F] shrink-0">
        {isExpanded ? (
          <div className="px-3 py-2.5 rounded-xl bg-gradient-to-r from-[#FFF1ED] to-[#FFF5F1] dark:from-[#231A18] dark:to-[#1B2446] border border-[#FFE2D9] dark:border-[#FF4D24]/20 flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#101B4B] dark:text-white truncate">
                Full Stack Track
              </p>
              <p className="text-[10px] text-[#64748B] dark:text-slate-400">
                Placement Ready 2026
              </p>
            </div>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
          </div>
        ) : (
          <div className="flex justify-center" title="Full Stack Track — Placement Ready">
            <div className="w-9 h-9 rounded-xl bg-[#FFF1ED] dark:bg-[#FF4D24]/15 border border-[#FFE2D9] dark:border-[#FF4D24]/20 flex items-center justify-center text-[#FF4D24] relative">
              <Flame className="w-4 h-4 fill-[#FF4D24]" />
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse absolute -top-0.5 -right-0.5" />
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
