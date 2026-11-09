import React from 'react';
import { Layers, ArrowRight, FileText } from 'lucide-react';
import { useStudy } from '../../context/StudyContext';

export const ActiveRecallDeckWidget: React.FC = () => {
  const {
    navigateToDay,
    setActiveWorkspaceViewMode
  } = useStudy();

  const flashcardDecks = [
    {
      id: 'js-engine',
      title: 'JavaScript Engine & TDZ',
      dayNumber: 1,
      badgeText: '6 Day 1',
    },
    {
      id: 'react-fiber',
      title: 'React Fiber & Hooks',
      dayNumber: 7,
      badgeText: '4 Cards',
    },
    {
      id: 'node-libuv',
      title: 'Node.js Libuv & Streams',
      dayNumber: 12,
      badgeText: '5 Cards',
    },
  ];

  const handleLaunchDeck = (dayNumber: number) => {
    navigateToDay(dayNumber);
    setActiveWorkspaceViewMode('flashcards');
  };

  return (
    <div className="space-y-4">
      {/* Section Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#EAF2FF] dark:bg-[#2563EB]/20 text-[#2563EB] flex items-center justify-center shrink-0 border border-[#2563EB]/20 shadow-xs">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-black text-[#101B4B] dark:text-white tracking-tight">
              Active Recall Flashcards
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Revise key concepts and strengthen your memory.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleLaunchDeck(1)}
          className="inline-flex items-center gap-1 text-xs font-bold text-[#FF4D24] hover:text-[#E53E17] transition-colors group"
        >
          <span>View All</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
        </button>
      </div>

      {/* 3 Flashcard Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {flashcardDecks.map(deck => (
          <div
            key={deck.id}
            onClick={() => handleLaunchDeck(deck.dayNumber)}
            className="p-5 rounded-2xl bg-white dark:bg-[#131B36] border border-[#E5EBF3] dark:border-[#232C4F] hover:border-[#FF4D24]/40 hover:shadow-md transition-all cursor-pointer flex items-center justify-between gap-4 group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              {/* Document Icon in Soft Blue Badge */}
              <div className="w-10 h-10 rounded-xl bg-[#EAF2FF] dark:bg-[#2563EB]/15 text-[#2563EB] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <FileText className="w-5 h-5" />
              </div>

              <div className="min-w-0">
                <h3 className="font-extrabold text-[#101B4B] dark:text-white text-sm sm:text-base group-hover:text-[#FF4D24] transition-colors truncate">
                  {deck.title}
                </h3>
                <p className="text-xs font-semibold text-[#64748B] dark:text-slate-400 mt-0.5">
                  {deck.badgeText}
                </p>
              </div>
            </div>

            {/* Circular Arrow Button */}
            <div className="w-7 h-7 rounded-full bg-[#EAF2FF] dark:bg-[#2563EB]/20 text-[#2563EB] flex items-center justify-center shrink-0 group-hover:bg-[#FF4D24] group-hover:text-white transition-all">
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
