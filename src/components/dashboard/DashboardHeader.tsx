import React from 'react';
import { ArrowRight, BookOpen, Layers, Code2, Briefcase, TrendingUp } from 'lucide-react';
import { useStudy } from '../../context/StudyContext';

export const DashboardHeader: React.FC = () => {
  const {
    selectedDayNumber,
    navigateToDay,
    setActiveTab
  } = useStudy();

  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#FFF6F2] via-[#FFF9F6] to-[#FFF1EB] dark:from-[#211816] dark:via-[#161C33] dark:to-[#131A30] border border-[#FFE2D9] dark:border-[#FF4D24]/20 p-6 sm:p-8 lg:p-10 shadow-sm transition-all">
      {/* Decorative ambient glow */}
      <div className="absolute top-0 right-1/4 w-96 h-96 rounded-full bg-[#FF4D24]/08 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-20 -left-20 w-80 h-80 rounded-full bg-[#2563EB]/05 blur-3xl pointer-events-none" />

      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Column: Headlines & CTAs (Col 1-7) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Keep Learning Pill Badge */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFEAE4] dark:bg-[#FF4D24]/15 border border-[#FFD2C4] dark:border-[#FF4D24]/30 text-[#FF4D24] text-xs font-bold shadow-xs">
            <span>Keep Learning 🚀</span>
          </div>

          {/* Main Headline */}
          <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-black tracking-tight text-[#101B4B] dark:text-white leading-[1.15]">
            Build skills today,<br />
            for a <span className="text-[#FF4D24]">brighter tomorrow.</span>
          </h1>

          {/* Subtitle */}
          <p className="text-sm sm:text-base text-[#64748B] dark:text-slate-300 max-w-xl leading-relaxed">
            Follow structured roadmaps, practice with AI tools, and get placement ready — all in one place.
          </p>

          {/* Call to Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigateToDay(selectedDayNumber)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#FF4D24] hover:bg-[#E53E17] text-white text-sm font-bold shadow-sm shadow-[#FF4D24]/20 hover:shadow-md hover:shadow-[#FF4D24]/30 active:scale-98 transition-all"
            >
              <span>Continue Learning</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('roadmap')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white dark:bg-[#131B36] hover:bg-[#F5F8FC] dark:hover:bg-white/5 border border-[#E5EBF3] dark:border-[#232C4F] text-[#101B4B] dark:text-white text-sm font-bold shadow-xs hover:border-[#FF4D24]/40 transition-all"
            >
              <span>Explore Roadmaps</span>
            </button>
          </div>
        </div>

        {/* Right Column: 3D Student Illustration & Feature Badges (Col 8-12) */}
        <div className="lg:col-span-5 relative flex items-center justify-center">
          {/* Trend arrow indicator */}
          <div className="absolute top-0 right-2 sm:right-6 flex items-center gap-1 text-[#FF4D24] font-bold text-xs bg-white/80 dark:bg-[#131B36]/80 backdrop-blur-xs px-2.5 py-1 rounded-full border border-[#FFE2D9] dark:border-[#FF4D24]/20 shadow-xs z-20">
            <TrendingUp className="w-4 h-4 text-[#FF4D24]" />
            <span>Top 5% Pace</span>
          </div>

          <div className="relative w-full max-w-[340px] sm:max-w-[380px] h-[260px] sm:h-[280px] flex items-center justify-center">
            {/* Student 3D Illustration SVG Graphic */}
            <svg
              viewBox="0 0 400 320"
              className="w-full h-full object-contain filter drop-shadow-md select-none"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              {/* Soft desk base shadow */}
              <ellipse cx="200" cy="285" rx="140" ry="18" fill="rgba(16, 27, 75, 0.08)" />

              {/* Student Body (Orange Hoodie) */}
              <path
                d="M130 310 C130 250, 150 200, 200 200 C250 200, 270 250, 270 310 Z"
                fill="url(#hoodieGradient)"
              />
              {/* Hoodie details */}
              <path
                d="M185 200 C195 220, 205 220, 215 200 Z"
                fill="#CC320E"
              />
              <path
                d="M175 220 L175 245"
                stroke="#FFEAE4"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <path
                d="M225 220 L225 245"
                stroke="#FFEAE4"
                strokeWidth="2.5"
                strokeLinecap="round"
              />

              {/* Neck */}
              <rect x="186" y="165" width="28" height="38" rx="6" fill="#F8B195" />

              {/* Head */}
              <ellipse cx="200" cy="140" rx="36" ry="42" fill="#F8B195" />

              {/* Ears */}
              <ellipse cx="163" cy="142" rx="7" ry="11" fill="#EE9E80" />
              <ellipse cx="237" cy="142" rx="7" ry="11" fill="#EE9E80" />

              {/* Smiling Face */}
              <ellipse cx="188" cy="136" rx="3.5" ry="4.5" fill="#172033" />
              <ellipse cx="212" cy="136" rx="3.5" ry="4.5" fill="#172033" />
              <path
                d="M192 153 Q200 162 208 153"
                stroke="#C0392B"
                strokeWidth="2.5"
                strokeLinecap="round"
                fill="none"
              />

              {/* Hair */}
              <path
                d="M162 135 C160 95, 240 95, 238 135 C230 110, 220 100, 200 102 C180 100, 170 110, 162 135 Z"
                fill="#2C1D18"
              />
              <path
                d="M165 125 C175 105, 195 108, 205 112 C215 108, 230 112, 235 125 Z"
                fill="#3D2922"
              />

              {/* Arms / Hand on chin in thought */}
              <path
                d="M255 245 C255 210, 235 175, 225 165"
                stroke="#FF4D24"
                strokeWidth="18"
                strokeLinecap="round"
              />
              <ellipse cx="225" cy="165" rx="8" ry="9" fill="#F8B195" />

              {/* Laptop at Desk */}
              <polygon
                points="145,265 255,265 268,275 132,275"
                fill="#CBD5E1"
              />
              {/* Laptop Screen */}
              <path
                d="M152 265 L165 195 L245 195 L248 265 Z"
                fill="#334155"
              />
              {/* Glowing Screen logo */}
              <circle cx="205" cy="230" r="9" fill="#FF4D24" />
              <path
                d="M201 230 Q205 225 209 230"
                stroke="#FFFFFF"
                strokeWidth="2"
                fill="none"
              />

              {/* Gradients */}
              <defs>
                <linearGradient id="hoodieGradient" x1="130" y1="200" x2="270" y2="310" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#FF6B47" />
                  <stop offset="1" stopColor="#FF4D24" />
                </linearGradient>
              </defs>
            </svg>

            {/* Floating Badge 1: Learn */}
            <div className="absolute -top-1 left-4 sm:left-6 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#1B2446] border border-[#E5EBF3] dark:border-[#232C4F] shadow-sm text-xs font-bold text-[#101B4B] dark:text-white animate-bounce-subtle z-20">
              <span className="p-1 rounded-md bg-[#FFEAE4] text-[#FF4D24]">
                <BookOpen className="w-3.5 h-3.5" />
              </span>
              <span>Learn</span>
            </div>

            {/* Floating Badge 2: Practice */}
            <div className="absolute top-20 -left-3 sm:left-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#1B2446] border border-[#E5EBF3] dark:border-[#232C4F] shadow-sm text-xs font-bold text-[#101B4B] dark:text-white z-20">
              <span className="p-1 rounded-md bg-[#EAF2FF] text-[#2563EB]">
                <Code2 className="w-3.5 h-3.5" />
              </span>
              <span>Practice</span>
            </div>

            {/* Floating Badge 3: Build */}
            <div className="absolute top-10 -right-2 sm:right-2 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#1B2446] border border-[#E5EBF3] dark:border-[#232C4F] shadow-sm text-xs font-bold text-[#101B4B] dark:text-white z-20">
              <span className="p-1 rounded-md bg-[#F5F3FF] text-[#8B5CF6]">
                <Layers className="w-3.5 h-3.5" />
              </span>
              <span>Build</span>
            </div>

            {/* Floating Badge 4: Get Hired */}
            <div className="absolute bottom-6 -right-2 sm:right-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#1B2446] border border-[#E5EBF3] dark:border-[#232C4F] shadow-sm text-xs font-bold text-[#101B4B] dark:text-white z-20">
              <span className="p-1 rounded-md bg-[#ECFDF5] text-[#10B981]">
                <Briefcase className="w-3.5 h-3.5" />
              </span>
              <span>Get Hired</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
