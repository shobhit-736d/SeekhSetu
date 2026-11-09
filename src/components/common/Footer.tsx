import React from 'react';
import { useStudy, ActiveTab } from '../../context/StudyContext';
import { useAuth } from '../../context/AuthContext';

const GithubIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
  </svg>
);

const LinkedinIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 10.9v8.37H9.2V10.9H6.46M7.83 6.45a1.6 1.6 0 0 0-1.6 1.6 1.6 1.6 0 0 0 1.6 1.6 1.6 1.6 0 0 0 1.6-1.6 1.6 1.6 0 0 0-1.6-1.6Z" />
  </svg>
);

const YoutubeIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
  </svg>
);

const InstagramIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
  </svg>
);

export const Footer: React.FC = () => {
  const { setActiveTab } = useStudy();
  const { isAuthenticated, setIsAuthModalOpen, setAuthModalTab } = useAuth();
  const currentYear = new Date().getFullYear();

  const handleNavClick = (tab: ActiveTab) => {
    if (!isAuthenticated && !['about', 'contact', 'faq', 'help', 'feedback', 'privacy-policy', 'terms'].includes(tab)) {
      setAuthModalTab('login');
      setIsAuthModalOpen(true);
      return;
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="w-full bg-white dark:bg-[#131B36] border-t border-[#E5EBF3] dark:border-[#232C4F] text-[#64748B] dark:text-slate-400 z-10 transition-colors mt-auto">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-8">
          {/* Brand Column (Col 1-2) */}
          <div className="lg:col-span-2 space-y-3">
            <button
              type="button"
              onClick={() => handleNavClick('dashboard')}
              className="flex items-center gap-2.5 text-left group"
            >
              <div className="w-9 h-9 rounded-xl overflow-hidden shadow-sm flex items-center justify-center shrink-0">
                <img
                  src="/brand/icon_emblem_dark_trans.png"
                  alt="SeekhSetu Logo"
                  className="w-full h-full object-contain hidden dark:block"
                />
                <img
                  src="/brand/icon_emblem_light_trans.png"
                  alt="SeekhSetu Logo"
                  className="w-full h-full object-contain block dark:hidden"
                />
              </div>
              <div>
                <span className="font-display font-black text-xl tracking-tight text-[#101B4B] dark:text-white">
                  Seekh<span className="text-[#FF4D24]">Setu</span>
                </span>
                <p className="text-[10px] text-[#FF4D24] font-semibold leading-none tracking-tight mt-0.5">
                  Learn Today, Lead Tomorrow.
                </p>
              </div>
            </button>
            <p className="text-xs text-[#64748B] dark:text-slate-400 leading-relaxed max-w-xs">
              AI-powered personal learning platform for Full Stack interview preparation, roadmaps, coding practice, and career readiness.
            </p>
          </div>

          {/* Platform Column */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#101B4B] dark:text-white">
              Platform
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => handleNavClick('roadmap')}
                  className="hover:text-[#FF4D24] transition-colors"
                >
                  Learning Roadmaps
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleNavClick('careers')}
                  className="hover:text-[#FF4D24] transition-colors"
                >
                  Career Explorer
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleNavClick('coding')}
                  className="hover:text-[#FF4D24] transition-colors"
                >
                  Coding Practice
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleNavClick('practice')}
                  className="hover:text-[#FF4D24] transition-colors"
                >
                  Skill Assessments
                </button>
              </li>
            </ul>
          </div>

          {/* Resources Column */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#101B4B] dark:text-white">
              Resources
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => handleNavClick('resources')}
                  className="hover:text-[#FF4D24] transition-colors"
                >
                  Study Notes
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleNavClick('coding')}
                  className="hover:text-[#FF4D24] transition-colors"
                >
                  Practice Questions
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleNavClick('aptitude')}
                  className="hover:text-[#FF4D24] transition-colors"
                >
                  Mock Tests
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleNavClick('help')}
                  className="hover:text-[#FF4D24] transition-colors"
                >
                  Help & Support
                </button>
              </li>
            </ul>
          </div>

          {/* Company Column */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#101B4B] dark:text-white">
              Company
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => handleNavClick('about')}
                  className="hover:text-[#FF4D24] transition-colors"
                >
                  About Us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleNavClick('contact')}
                  className="hover:text-[#FF4D24] transition-colors"
                >
                  Contact Us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleNavClick('feedback')}
                  className="hover:text-[#FF4D24] transition-colors"
                >
                  Feedback
                </button>
              </li>
              <li>
                <a
                  href="https://github.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#FF4D24] transition-colors"
                >
                  GitHub
                </a>
              </li>
            </ul>
          </div>

          {/* Follow Us Column */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#101B4B] dark:text-white">
              Follow Us
            </h4>
            <div className="flex items-center gap-2.5">
              <a
                href="https://github.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full border border-[#E5EBF3] dark:border-[#232C4F] flex items-center justify-center text-[#64748B] hover:text-[#101B4B] dark:hover:text-white hover:border-[#FF4D24]/40 hover:bg-[#F5F8FC] dark:hover:bg-white/5 transition-all"
                aria-label="GitHub"
              >
                <GithubIcon className="w-4 h-4" />
              </a>
              <a
                href="https://linkedin.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full border border-[#E5EBF3] dark:border-[#232C4F] flex items-center justify-center text-[#64748B] hover:text-[#101B4B] dark:hover:text-white hover:border-[#FF4D24]/40 hover:bg-[#F5F8FC] dark:hover:bg-white/5 transition-all"
                aria-label="LinkedIn"
              >
                <LinkedinIcon className="w-4 h-4" />
              </a>
              <a
                href="https://youtube.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full border border-[#E5EBF3] dark:border-[#232C4F] flex items-center justify-center text-[#64748B] hover:text-[#101B4B] dark:hover:text-white hover:border-[#FF4D24]/40 hover:bg-[#F5F8FC] dark:hover:bg-white/5 transition-all"
                aria-label="YouTube"
              >
                <YoutubeIcon className="w-4 h-4" />
              </a>
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full border border-[#E5EBF3] dark:border-[#232C4F] flex items-center justify-center text-[#64748B] hover:text-[#101B4B] dark:hover:text-white hover:border-[#FF4D24]/40 hover:bg-[#F5F8FC] dark:hover:bg-white/5 transition-all"
                aria-label="Instagram"
              >
                <InstagramIcon className="w-4 h-4" />
              </a>
            </div>
            <div className="pt-2">
              <div className="flex flex-wrap gap-2 text-[11px] text-[#94A3B8]">
                <button type="button" onClick={() => handleNavClick('privacy-policy')} className="hover:underline">
                  Privacy
                </button>
                <span>•</span>
                <button type="button" onClick={() => handleNavClick('terms')} className="hover:underline">
                  Terms
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-8 pt-6 border-t border-[#E5EBF3] dark:border-[#232C4F] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#94A3B8]">
          <p>© {currentYear} SeekhSetu. All rights reserved.</p>
          <p>Built to help you learn and grow.</p>
        </div>
      </div>
    </footer>
  );
};
