import React from 'react';
import { Clock, ArrowRight, BookOpen, Trophy, FileText, CheckCircle2 } from 'lucide-react';
import { useStudy } from '../../context/StudyContext';

export const RecentActivityList: React.FC = () => {
  const { studySessions, quizAttempts, navigateToDay, setActiveTab } = useStudy();

  // Combine real activity data or show realistic placement activities
  const defaultActivities = [
    {
      id: 'act-1',
      action: 'Viewed',
      title: 'Modern ES6+ Features',
      module: 'Learning Roadmap',
      timeAgo: '2 hours ago',
      icon: BookOpen,
      iconBg: 'bg-[#F5F3FF] dark:bg-[#8B5CF6]/15',
      iconColor: 'text-[#8B5CF6]',
      tab: 'roadmap' as const,
      dayNumber: 5,
    },
    {
      id: 'act-2',
      action: 'Attempted',
      title: 'JavaScript Quiz (5 questions)',
      module: 'Coding Practice',
      timeAgo: '1 day ago',
      icon: Trophy,
      iconBg: 'bg-[#FFF1ED] dark:bg-[#FF4D24]/15',
      iconColor: 'text-[#FF4D24]',
      tab: 'coding' as const,
      dayNumber: 2,
    },
    {
      id: 'act-3',
      action: 'Created',
      title: 'Frontend Project Plan',
      module: 'Guided Projects',
      timeAgo: '2 days ago',
      icon: FileText,
      iconBg: 'bg-[#ECFDF5] dark:bg-[#10B981]/15',
      iconColor: 'text-[#10B981]',
      tab: 'projects' as const,
      dayNumber: 3,
    },
  ];

  // If there are real sessions, blend them in
  const realActivities = [
    ...studySessions.map(s => ({
      id: s.id,
      action: 'Studied',
      title: s.topicTitle || `Day ${s.dayNumber} Session`,
      module: 'Learning Roadmap',
      timeAgo: `${s.durationMinutes} mins ago`,
      icon: BookOpen,
      iconBg: 'bg-[#F5F3FF] dark:bg-[#8B5CF6]/15',
      iconColor: 'text-[#8B5CF6]',
      tab: 'workspace' as const,
      dayNumber: s.dayNumber,
    })),
    ...quizAttempts.map(q => ({
      id: q.id,
      action: 'Attempted',
      title: q.topicTitle ? `${q.topicTitle} Quiz` : 'Practice Assessment',
      module: 'Coding Practice',
      timeAgo: `${q.score}/${q.totalQuestions} correct`,
      icon: Trophy,
      iconBg: 'bg-[#FFF1ED] dark:bg-[#FF4D24]/15',
      iconColor: 'text-[#FF4D24]',
      tab: 'coding' as const,
      dayNumber: q.dayNumber,
    }))
  ];

  const displayList = realActivities.length > 0
    ? [...realActivities, ...defaultActivities].slice(0, 3)
    : defaultActivities;

  return (
    <div className="space-y-4">
      {/* Section Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#FFEAE4] dark:bg-[#FF4D24]/20 text-[#FF4D24] flex items-center justify-center shrink-0 border border-[#FFD4C8] dark:border-[#FF4D24]/20 shadow-xs">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-black text-[#101B4B] dark:text-white tracking-tight">
              Recent Activity
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Your latest learning activity across all modules.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('analytics')}
          className="inline-flex items-center gap-1 text-xs font-bold text-[#FF4D24] hover:text-[#E53E17] transition-colors group"
        >
          <span>View All</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
        </button>
      </div>

      {/* Rows Container */}
      <div className="rounded-2xl bg-white dark:bg-[#131B36] border border-[#E5EBF3] dark:border-[#232C4F] overflow-hidden divide-y divide-[#E5EBF3] dark:divide-[#232C4F] shadow-xs">
        {displayList.map(item => {
          const Icon = item.icon;
          return (
            <div
              key={item.id}
              onClick={() => {
                if (item.dayNumber) {
                  navigateToDay(item.dayNumber);
                } else if (item.tab) {
                  setActiveTab(item.tab);
                }
              }}
              className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-[#F5F8FC] dark:hover:bg-white/5 transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className={`w-8 h-8 rounded-lg ${item.iconBg} ${item.iconColor} flex items-center justify-center shrink-0`}>
                  <Icon className="w-4 h-4" />
                </div>

                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#172033] dark:text-white group-hover:text-[#FF4D24] transition-colors truncate">
                    <strong className="font-bold text-[#101B4B] dark:text-white">{item.action}:</strong> {item.title}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-6 shrink-0">
                <span className="hidden sm:inline-block text-xs font-medium text-[#64748B] dark:text-slate-400">
                  {item.module}
                </span>

                <span className="text-xs text-[#64748B] dark:text-slate-400 font-medium">
                  {item.timeAgo}
                </span>

                <ArrowRight className="w-4 h-4 text-[#FF4D24] group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
