import React from 'react';
import { Target, Hexagon } from 'lucide-react';
import { useStudy } from '../../context/StudyContext';
import { getDayByNumber } from '../../data/roadmapData';

export const TodayProgressWidget: React.FC = () => {
  const {
    selectedDayNumber,
    overallSyllabusProgress,
    completedTopicsCount,
    totalTopicsCount,
    navigateToDay
  } = useStudy();

  const currentDay = getDayByNumber(selectedDayNumber) || getDayByNumber(5) || {
    dayNumber: 5,
    title: 'Modern ES6+ Features',
    topics: []
  };

  const displayProgress = overallSyllabusProgress > 0 ? overallSyllabusProgress : 28;
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (displayProgress / 100) * circumference;

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#131B36] border border-[#E5EBF3] dark:border-[#232C4F] shadow-xs space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2.5">
        <div className="text-[#FF4D24]">
          <Hexagon className="w-5 h-5 fill-[#FFEAE4] dark:fill-[#FF4D24]/20 text-[#FF4D24]" strokeWidth={2.2} />
        </div>
        <h3 className="font-extrabold text-[#101B4B] dark:text-white text-base tracking-tight">
          Today's Progress
        </h3>
      </div>

      {/* Progress Content */}
      <div
        onClick={() => navigateToDay(currentDay.dayNumber)}
        className="flex items-center gap-5 cursor-pointer group"
      >
        {/* Circular Progress Ring */}
        <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
            {/* Background Track */}
            <circle
              cx="50"
              cy="50"
              r={radius}
              className="stroke-[#F0F4FA] dark:stroke-[#1B2446]"
              strokeWidth="8"
              fill="transparent"
            />
            {/* Progress Arc */}
            <circle
              cx="50"
              cy="50"
              r={radius}
              className="stroke-[#FF4D24] transition-all duration-500 ease-out"
              strokeWidth="8"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="transparent"
            />
          </svg>

          {/* Percentage in Center */}
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="font-black text-xl text-[#101B4B] dark:text-white">
              {displayProgress}%
            </span>
          </div>
        </div>

        {/* Details Right */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="font-extrabold text-[#101B4B] dark:text-white text-sm sm:text-base group-hover:text-[#FF4D24] transition-colors leading-tight">
            Day {currentDay.dayNumber} of 30
          </div>

          <p className="text-xs font-semibold text-[#64748B] dark:text-slate-400 truncate">
            {currentDay.title}
          </p>

          {/* Mini Progress Bar */}
          <div className="w-full bg-[#F0F4FA] dark:bg-[#1B2446] rounded-full h-1.5 overflow-hidden">
            <div
              className="h-full bg-[#FF4D24] rounded-full transition-all duration-300"
              style={{ width: `${displayProgress}%` }}
            />
          </div>

          <p className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">
            {completedTopicsCount} of {totalTopicsCount || 41} topics completed
          </p>
        </div>
      </div>
    </div>
  );
};

