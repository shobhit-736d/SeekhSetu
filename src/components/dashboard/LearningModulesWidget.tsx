import React from 'react';
import { Code2, Brain, MessageSquare, FileCheck, ArrowRight, LayoutGrid } from 'lucide-react';
import { useStudy } from '../../context/StudyContext';
import { codingQuestionsList } from '../../data/codingQuestionsData';

export const LearningModulesWidget: React.FC = () => {
  const {
    setActiveTab,
    solvedCodingQuestions,
    aptitudeAttempts,
    latestAtsScore
  } = useStudy();

  const totalCoding = codingQuestionsList.length || 12;
  const codingSolvedCount = solvedCodingQuestions.length;
  const codingPct = Math.round((codingSolvedCount / totalCoding) * 100);

  const totalAptitudeScore = aptitudeAttempts.reduce((acc, a) => acc + a.score, 0);
  const totalAptitudeQs = aptitudeAttempts.reduce((acc, a) => acc + a.totalQuestions, 0);
  const aptitudeAccuracy = totalAptitudeQs > 0
    ? Math.round((totalAptitudeScore / totalAptitudeQs) * 100)
    : 50;

  const modules = [
    {
      id: 'coding' as const,
      title: 'Coding Practice',
      subtitle: 'LeetCode style problems',
      statText: `${codingSolvedCount}/${totalCoding} solved`,
      progress: Math.max(codingPct, 8),
      badgeBg: 'bg-[#FFF1ED] dark:bg-[#FF4D24]/15',
      badgeText: 'text-[#FF4D24]',
      progressFill: 'bg-[#FF4D24]',
      icon: Code2,
      actionBg: 'bg-[#FF4D24] text-white hover:bg-[#E53E17]',
    },
    {
      id: 'aptitude' as const,
      title: 'Aptitude & Reasoning',
      subtitle: 'Quant, Logic, Verbal',
      statText: `${aptitudeAccuracy}% accuracy`,
      progress: Math.max(aptitudeAccuracy, 15),
      badgeBg: 'bg-[#EAF2FF] dark:bg-[#2563EB]/15',
      badgeText: 'text-[#2563EB]',
      progressFill: 'bg-[#2563EB]',
      icon: Brain,
      actionBg: 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]',
    },
    {
      id: 'communication' as const,
      title: 'Communication & HR',
      subtitle: 'Mock interviews & GD',
      statText: '2/8 completed',
      progress: 25,
      badgeBg: 'bg-[#ECFDF5] dark:bg-[#10B981]/15',
      badgeText: 'text-[#10B981]',
      progressFill: 'bg-[#10B981]',
      icon: MessageSquare,
      actionBg: 'bg-[#10B981] text-white hover:bg-[#059669]',
    },
    {
      id: 'resume' as const,
      title: 'Resume & Career',
      subtitle: 'ATS, Portfolio, LinkedIn',
      statText: latestAtsScore > 0 ? `ATS ${latestAtsScore}/100` : '0/10 completed',
      progress: latestAtsScore > 0 ? latestAtsScore : 10,
      badgeBg: 'bg-[#F5F3FF] dark:bg-[#8B5CF6]/15',
      badgeText: 'text-[#8B5CF6]',
      progressFill: 'bg-[#8B5CF6]',
      icon: FileCheck,
      actionBg: 'bg-[#8B5CF6] text-white hover:bg-[#7C3AED]',
    },
  ];

  return (
    <div className="space-y-4">
      {/* Section Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#F5F3FF] dark:bg-[#8B5CF6]/20 text-[#8B5CF6] flex items-center justify-center shrink-0 border border-[#8B5CF6]/20 shadow-xs">
            <LayoutGrid className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-black text-[#101B4B] dark:text-white tracking-tight">
              Your Learning Modules
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Pick a module and continue your journey.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('careers')}
          className="inline-flex items-center gap-1 text-xs font-bold text-[#FF4D24] hover:text-[#E53E17] transition-colors group"
        >
          <span>View All</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
        </button>
      </div>

      {/* 4 Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {modules.map(mod => {
          const Icon = mod.icon;
          return (
            <div
              key={mod.id}
              onClick={() => setActiveTab(mod.id)}
              className="p-5 rounded-2xl bg-white dark:bg-[#131B36] border border-[#E5EBF3] dark:border-[#232C4F] hover:border-[#FF4D24]/40 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group"
            >
              <div>
                {/* Module Icon Badge */}
                <div className={`w-10 h-10 rounded-xl ${mod.badgeBg} ${mod.badgeText} flex items-center justify-center mb-3.5 border border-transparent dark:border-white/5 group-hover:scale-105 transition-transform`}>
                  <Icon className="w-5 h-5" />
                </div>

                {/* Module Titles */}
                <h3 className="font-extrabold text-[#101B4B] dark:text-white text-base group-hover:text-[#FF4D24] transition-colors leading-snug">
                  {mod.title}
                </h3>
                <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                  {mod.subtitle}
                </p>
              </div>

              {/* Progress Bar & Footer */}
              <div className="mt-5 pt-3 border-t border-[#E5EBF3]/70 dark:border-[#232C4F]/70">
                {/* Slim progress bar */}
                <div className="w-full bg-[#F5F8FC] dark:bg-[#1B2446] rounded-full h-1.5 overflow-hidden mb-3">
                  <div
                    className={`h-full ${mod.progressFill} transition-all duration-300 rounded-full`}
                    style={{ width: `${mod.progress}%` }}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#64748B] dark:text-slate-400">
                    {mod.statText}
                  </span>

                  {/* Circular Action Button */}
                  <div className={`w-7 h-7 rounded-full ${mod.actionBg} flex items-center justify-center shrink-0 shadow-xs transition-transform group-hover:scale-110`}>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

