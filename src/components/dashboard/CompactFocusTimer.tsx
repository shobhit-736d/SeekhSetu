import React, { useState } from 'react';
import { Zap, ChevronRight, Play, Pause, RotateCcw } from 'lucide-react';
import { useStudy } from '../../context/StudyContext';

export const CompactFocusTimer: React.FC = () => {
  const {
    timerState,
    startTimer,
    pauseTimer,
    resumeTimer,
    resetTimer,
    setTimerTargetMinutes,
    setTimerMode,
    setActiveTab
  } = useStudy();

  const [activePreset, setActivePreset] = useState<'pomodoro' | 'short' | 'long'>('pomodoro');

  const remainingSeconds = Math.max(0, timerState.targetMinutes * 60 - timerState.elapsedSeconds);
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  const timeDisplay = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

  const handleSelectPreset = (preset: 'pomodoro' | 'short' | 'long', mins: number) => {
    setActivePreset(preset);
    if (preset === 'pomodoro') {
      setTimerMode('study');
    } else {
      setTimerMode('break');
    }
    setTimerTargetMinutes(mins);
  };

  const handleToggleTimer = () => {
    if (timerState.isRunning) {
      pauseTimer();
    } else if (timerState.elapsedSeconds > 0) {
      resumeTimer();
    } else {
      startTimer();
    }
  };

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#131B36] border border-[#E5EBF3] dark:border-[#232C4F] shadow-xs space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="text-[#FF4D24]">
            <Zap className="w-5 h-5 fill-[#FFEAE4] dark:fill-[#FF4D24]/20 text-[#FF4D24]" />
          </div>
          <h3 className="font-extrabold text-[#101B4B] dark:text-white text-base tracking-tight">
            Focus Engine
          </h3>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('timer')}
          className="text-[#64748B] hover:text-[#FF4D24] transition-colors p-1"
          aria-label="Open Fullscreen Focus Mode"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* 3 Tab Mode Pills */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => handleSelectPreset('pomodoro', 25)}
          className={`py-2 px-2 rounded-xl text-xs font-bold transition-all text-center ${
            activePreset === 'pomodoro'
              ? 'bg-[#FF4D24] text-white shadow-xs'
              : 'bg-[#F5F8FC] dark:bg-[#1B2446] text-[#64748B] dark:text-slate-300 hover:text-[#101B4B] dark:hover:text-white'
          }`}
        >
          Pomodoro
        </button>

        <button
          type="button"
          onClick={() => handleSelectPreset('short', 5)}
          className={`py-2 px-2 rounded-xl text-xs font-bold transition-all text-center ${
            activePreset === 'short'
              ? 'bg-[#FF4D24] text-white shadow-xs'
              : 'bg-[#F5F8FC] dark:bg-[#1B2446] text-[#64748B] dark:text-slate-300 hover:text-[#101B4B] dark:hover:text-white'
          }`}
        >
          Short Break
        </button>

        <button
          type="button"
          onClick={() => handleSelectPreset('long', 15)}
          className={`py-2 px-2 rounded-xl text-xs font-bold transition-all text-center ${
            activePreset === 'long'
              ? 'bg-[#FF4D24] text-white shadow-xs'
              : 'bg-[#F5F8FC] dark:bg-[#1B2446] text-[#64748B] dark:text-slate-300 hover:text-[#101B4B] dark:hover:text-white'
          }`}
        >
          Long Break
        </button>
      </div>

      {/* Large Timer Countdown */}
      <div className="py-2 text-center">
        <div className="font-display font-black text-5xl sm:text-6xl text-[#101B4B] dark:text-white tracking-tight">
          {timeDisplay}
        </div>
      </div>

      {/* Action Button */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleToggleTimer}
          className="flex-1 py-3 px-4 rounded-xl bg-[#FF4D24] hover:bg-[#E53E17] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm shadow-[#FF4D24]/20 hover:shadow-md transition-all active:scale-98"
        >
          {timerState.isRunning ? (
            <>
              <Pause className="w-4 h-4 fill-white" />
              <span>Pause Focus</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-white" />
              <span>{timerState.elapsedSeconds > 0 ? 'Resume Focus' : 'Start Focus'}</span>
            </>
          )}
        </button>

        {timerState.elapsedSeconds > 0 && (
          <button
            type="button"
            onClick={resetTimer}
            className="p-3 rounded-xl bg-[#F5F8FC] dark:bg-[#1B2446] border border-[#E5EBF3] dark:border-[#232C4F] text-[#64748B] hover:text-[#172033] dark:hover:text-white transition-colors"
            title="Reset Timer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
