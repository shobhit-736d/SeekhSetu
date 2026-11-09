import React from 'react';
import { motion } from 'framer-motion';
import { DashboardHeader } from './DashboardHeader';
import { LearningModulesWidget } from './LearningModulesWidget';
import { ActiveRecallDeckWidget } from './ActiveRecallDeckWidget';
import { RecentActivityList } from './RecentActivityList';
import { TodayProgressWidget } from './TodayProgressWidget';
import { CompactFocusTimer } from './CompactFocusTimer';
import { QuickActionsWidget } from './QuickActionsWidget';
import { UpcomingRevisions } from './UpcomingRevisions';

export const DashboardView: React.FC = () => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      className="w-full"
    >
      {/* 2-Column Responsive Dashboard Layout Matching Reference */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Primary Content Column (Col 1-8: ~67%) */}
        <div className="lg:col-span-8 space-y-6">
          {/* Hero Banner with CTAs & 3D Student Artwork */}
          <DashboardHeader />

          {/* Your Learning Modules (Coding, Aptitude, Communication, Resume) */}
          <LearningModulesWidget />

          {/* Active Recall Flashcards Deck Grid */}
          <ActiveRecallDeckWidget />

          {/* Recent Activity Timeline Rows */}
          <RecentActivityList />
        </div>

        {/* Right Sidebar Widget Column (Col 9-12: ~33%) */}
        <div className="lg:col-span-4 space-y-6">
          {/* Today's Progress Ring Widget */}
          <TodayProgressWidget />

          {/* Focus Engine Pomodoro Timer */}
          <CompactFocusTimer />

          {/* Quick Actions 2x2 Grid */}
          <QuickActionsWidget />

          {/* Revision Backlog Spaced Repetition */}
          <UpcomingRevisions />
        </div>
      </div>
    </motion.div>
  );
};
