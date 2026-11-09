import React from 'react';
import { Target, BookOpen, Code2, Users, FileCheck, ChevronRight } from 'lucide-react';
import { useStudy, ActiveTab } from '../../context/StudyContext';

export const QuickActionsWidget: React.FC = () => {
  const { setActiveTab } = useStudy();

  const actions: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    iconBg: string;
    iconColor: string;
  }> = [
    {
      id: 'roadmap',
      label: 'Explore Roadmaps',
      icon: BookOpen,
      iconBg: 'bg-[#EAF2FF] dark:bg-[#2563EB]/15',
      iconColor: 'text-[#2563EB]',
    },
    {
      id: 'coding',
      label: 'Coding Practice',
      icon: Code2,
      iconBg: 'bg-[#FFF1ED] dark:bg-[#FF4D24]/15',
      iconColor: 'text-[#FF4D24]',
    },
    {
      id: 'communication',
      label: 'Mock Interviews',
      icon: Users,
      iconBg: 'bg-[#ECFDF5] dark:bg-[#10B981]/15',
      iconColor: 'text-[#10B981]',
    },
    {
      id: 'resume',
      label: 'Resume Studio',
      icon: FileCheck,
      iconBg: 'bg-[#FFFBEB] dark:bg-amber-500/15',
      iconColor: 'text-amber-500',
    },
  ];

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#131B36] border border-[#E5EBF3] dark:border-[#232C4F] shadow-xs space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2.5">
        <div className="text-[#2563EB]">
          <Target className="w-5 h-5 text-[#2563EB]" strokeWidth={2.2} />
        </div>
        <h3 className="font-extrabold text-[#101B4B] dark:text-white text-base tracking-tight">
          Quick Actions
        </h3>
      </div>

      {/* 2x2 Grid */}
      <div className="grid grid-cols-2 gap-3">
        {actions.map(action => {
          const Icon = action.icon;
          return (
            <button
              key={action.id}
              type="button"
              onClick={() => setActiveTab(action.id)}
              className="p-3 rounded-2xl bg-[#F5F8FC] dark:bg-[#1B2446] border border-[#E5EBF3] dark:border-[#232C4F] hover:border-[#FF4D24]/40 hover:bg-white dark:hover:bg-[#1B2446]/80 flex items-center justify-between gap-2 text-left transition-all group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`w-8 h-8 rounded-xl ${action.iconBg} ${action.iconColor} flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform`}>
                  <Icon className="w-4 h-4" />
                </div>
                <span className="font-bold text-[#101B4B] dark:text-white text-xs leading-tight">
                  {action.label}
                </span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-[#64748B] group-hover:text-[#FF4D24] group-hover:translate-x-0.5 transition-transform shrink-0" />
            </button>
          );
        })}
      </div>
    </div>
  );
};

