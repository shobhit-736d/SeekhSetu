import React from 'react';
import { Flame, ArrowRight, BookOpen, Check } from 'lucide-react';
import { useStudy } from '../../context/StudyContext';

export const UpcomingRevisions: React.FC = () => {
  const { revisionTasks, toggleRevisionTask, navigateToDay, setActiveTab } = useStudy();

  const pendingTasks = revisionTasks.filter(t => !t.completed);

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#131B36] border border-[#E5EBF3] dark:border-[#232C4F] shadow-xs space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="text-[#FF4D24]">
            <Flame className="w-5 h-5 fill-[#FFEAE4] dark:fill-[#FF4D24]/20 text-[#FF4D24]" strokeWidth={2.2} />
          </div>
          <h3 className="font-extrabold text-[#101B4B] dark:text-white text-base tracking-tight">
            Revision Backlog
          </h3>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('revision')}
          className="inline-flex items-center gap-1 text-xs font-bold text-[#FF4D24] hover:text-[#E53E17] transition-colors group"
        >
          <span>Manage ({pendingTasks.length})</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
        </button>
      </div>

      {/* Content */}
      {pendingTasks.length === 0 ? (
        <div className="py-6 flex flex-col items-center justify-center text-center space-y-2">
          {/* Circular badge with BookOpen */}
          <div className="w-12 h-12 rounded-full bg-[#F0F4FA] dark:bg-[#1B2446] text-[#64748B] dark:text-slate-400 flex items-center justify-center">
            <BookOpen className="w-6 h-6" strokeWidth={1.75} />
          </div>
          <div>
            <p className="font-bold text-[#101B4B] dark:text-white text-sm">
              No pending revisions!
            </p>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
              You're fully caught up.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {pendingTasks.slice(0, 3).map(task => (
            <div
              key={task.id}
              className="p-3 rounded-2xl bg-[#F5F8FC] dark:bg-[#1B2446] border border-[#E5EBF3] dark:border-[#232C4F] flex items-center justify-between gap-3 text-xs"
            >
              <button
                type="button"
                onClick={() => toggleRevisionTask(task.id)}
                className="flex items-center gap-2 text-left min-w-0 flex-1 hover:text-[#FF4D24] transition-colors"
              >
                <div className="w-4 h-4 rounded-md border border-[#CBD5E1] dark:border-[#333F6E] flex items-center justify-center shrink-0">
                  {task.completed && <Check className="w-3 h-3 text-[#FF4D24]" />}
                </div>
                <span className="font-medium text-[#172033] dark:text-white truncate">
                  {task.title}
                </span>
              </button>

              <button
                type="button"
                onClick={() => navigateToDay(task.dayNumber, task.topicId)}
                className="text-[#64748B] hover:text-[#FF4D24] transition-colors"
                title="Open topic"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
