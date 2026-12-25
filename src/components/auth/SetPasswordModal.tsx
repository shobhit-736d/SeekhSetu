import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  Check,
  X,
  AlertCircle,
  Loader2,
  Mail
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useStudy } from '../../context/StudyContext';

interface PasswordRule {
  id: string;
  label: string;
  passed: boolean;
}

export const SetPasswordModal: React.FC = () => {
  const {
    user,
    isAuthenticated,
    isSetPasswordModalOpen,
    dismissSetPasswordModal,
    setAccountPassword
  } = useAuth();
  const { showToast } = useStudy();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emailLocalPart = useMemo(() => {
    const email = user?.email || '';
    return email.includes('@') ? email.split('@')[0].trim().toLowerCase() : '';
  }, [user?.email]);

  const rules: PasswordRule[] = useMemo(() => {
    const hasNoEmailName =
      emailLocalPart.length < 3 || !password.toLowerCase().includes(emailLocalPart);

    return [
      { id: 'length', label: 'At least 12 characters', passed: password.length >= 12 },
      { id: 'upper', label: 'One uppercase letter (A–Z)', passed: /[A-Z]/.test(password) },
      { id: 'lower', label: 'One lowercase letter (a–z)', passed: /[a-z]/.test(password) },
      { id: 'number', label: 'One number (0–9)', passed: /[0-9]/.test(password) },
      {
        id: 'special',
        label: 'One special character (!@#$%^&*)',
        passed: /[^A-Za-z0-9\s]/.test(password)
      },
      {
        id: 'no-email',
        label: 'Does not contain your email username',
        passed: password.length > 0 && hasNoEmailName
      },
      {
        id: 'match',
        label: 'Passwords match',
        passed: confirmPassword.length > 0 && password === confirmPassword
      }
    ];
  }, [password, confirmPassword, emailLocalPart]);

  const corePassedCount = rules.slice(0, 6).filter((r) => r.passed).length;
  const allValid = rules.every((r) => r.passed);

  const strengthMeta = useMemo(() => {
    if (!password) return { label: '', segments: 0, barClass: 'bg-slate-300 dark:bg-slate-700', textClass: '' };
    if (corePassedCount <= 2) {
      return { label: 'Weak', segments: 1, barClass: 'bg-red-500', textClass: 'text-red-500' };
    }
    if (corePassedCount <= 4) {
      return { label: 'Fair', segments: 2, barClass: 'bg-amber-500', textClass: 'text-amber-500' };
    }
    if (corePassedCount === 5) {
      return { label: 'Good', segments: 3, barClass: 'bg-blue-500', textClass: 'text-blue-500' };
    }
    return { label: 'Strong', segments: 4, barClass: 'bg-emerald-500', textClass: 'text-emerald-500' };
  }, [password, corePassedCount]);

  const isOpen = isAuthenticated && Boolean(user) && isSetPasswordModalOpen;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!allValid) {
      setError('Please satisfy all strong password requirements before saving.');
      return;
    }

    setSubmitting(true);
    try {
      await setAccountPassword(password, confirmPassword);
      setPassword('');
      setConfirmPassword('');
      showToast('Password created! You can now sign in with email & password.', 'success');
    } catch (err: any) {
      setError(err?.message || 'Could not save your password. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && user && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6 bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="set-password-title"
        >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 12 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white dark:bg-[#131B36] border border-[#E5EBF3] dark:border-[#232C4F] shadow-2xl"
        >
          {/* Top Accent Strip */}
          <div className="h-1 w-full bg-gradient-to-r from-[#FF4D24] via-orange-400 to-[#FF4D24]" />

          <div className="p-6 sm:p-7 space-y-5">
            {/* Close button (skips for this session) */}
            <button
              type="button"
              onClick={dismissSetPasswordModal}
              disabled={submitting}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-[#64748B] hover:text-[#172033] dark:text-slate-400 dark:hover:text-white hover:bg-[#F5F8FC] dark:hover:bg-white/5 transition-colors disabled:opacity-50"
              aria-label="Skip password setup for now"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Header */}
            <div className="space-y-2 pr-6">
              <div className="w-10 h-10 rounded-xl bg-[#FF4D24]/10 border border-[#FF4D24]/25 flex items-center justify-center text-[#FF4D24]">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h2
                id="set-password-title"
                className="text-lg font-display font-bold text-[#101B4B] dark:text-white"
              >
                Create a Password for Your Account
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
                Set a strong password so you can sign in directly next time using your email and password.
              </p>
            </div>

            {/* Linked Email Badge */}
            <div className="px-3.5 py-2.5 rounded-xl bg-[#F5F8FC] dark:bg-[#0D1326] border border-[#E5EBF3] dark:border-[#232C4F] flex items-center gap-2.5 text-xs">
              <Mail className="w-4 h-4 text-[#FF4D24] shrink-0" />
              <div className="min-w-0">
                <span className="text-[#64748B] dark:text-slate-400">Account email: </span>
                <span className="font-semibold text-[#172033] dark:text-white truncate">
                  {user.email}
                </span>
              </div>
            </div>

            {/* Error Banner */}
            {error && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 flex items-start gap-2 text-xs text-red-600 dark:text-red-400"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* New Password */}
              <div className="space-y-1.5">
                <label
                  htmlFor="seekhsetu-new-password"
                  className="block text-xs font-semibold text-[#172033] dark:text-slate-200"
                >
                  New Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#64748B] dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="seekhsetu-new-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    disabled={submitting}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a strong password"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#F5F8FC] dark:bg-[#0D1326] border border-[#E5EBF3] dark:border-[#232C4F] text-sm text-[#172033] dark:text-white placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 focus:outline-none focus:border-[#FF4D24] focus:ring-2 focus:ring-[#FF4D24]/15 transition-all disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#64748B] hover:text-[#172033] dark:text-slate-400 dark:hover:text-white transition-colors"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {/* Strength Bar */}
                {password && (
                  <div className="pt-1 space-y-1">
                    <div className="grid grid-cols-4 gap-1.5">
                      {[1, 2, 3, 4].map((idx) => (
                        <div
                          key={idx}
                          className={`h-1.5 rounded-full transition-colors ${
                            idx <= strengthMeta.segments
                              ? strengthMeta.barClass
                              : 'bg-[#E5EBF3] dark:bg-[#232C4F]'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="flex justify-end">
                      <span className={`text-[11px] font-semibold ${strengthMeta.textClass}`}>
                        Strength: {strengthMeta.label}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Confirm Password */}
              <div className="space-y-1.5">
                <label
                  htmlFor="seekhsetu-confirm-password"
                  className="block text-xs font-semibold text-[#172033] dark:text-slate-200"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#64748B] dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="seekhsetu-confirm-password"
                    type={showConfirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    disabled={submitting}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#F5F8FC] dark:bg-[#0D1326] border border-[#E5EBF3] dark:border-[#232C4F] text-sm text-[#172033] dark:text-white placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 focus:outline-none focus:border-[#FF4D24] focus:ring-2 focus:ring-[#FF4D24]/15 transition-all disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#64748B] hover:text-[#172033] dark:text-slate-400 dark:hover:text-white transition-colors"
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Requirements Checklist */}
              <div className="p-3 rounded-xl bg-[#F5F8FC] dark:bg-[#0D1326] border border-[#E5EBF3] dark:border-[#232C4F] space-y-1.5">
                {rules.map((rule) => (
                  <div
                    key={rule.id}
                    className={`flex items-center gap-2 text-[11px] transition-colors ${
                      rule.passed
                        ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                        : 'text-[#64748B] dark:text-slate-400'
                    }`}
                  >
                    <Check
                      className={`w-3.5 h-3.5 shrink-0 ${
                        rule.passed ? 'text-emerald-500' : 'text-slate-300 dark:text-slate-600'
                      }`}
                    />
                    <span>{rule.label}</span>
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={dismissSetPasswordModal}
                  disabled={submitting}
                  className="px-4 py-2.5 rounded-xl bg-[#F5F8FC] dark:bg-[#0D1326] hover:bg-[#E5EBF3] dark:hover:bg-[#1B2547] border border-[#E5EBF3] dark:border-[#232C4F] text-[#64748B] dark:text-slate-300 text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  Skip for now
                </button>
                <button
                  type="submit"
                  disabled={!allValid || submitting}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#FF4D24] hover:bg-[#E53E17] text-white text-sm font-semibold shadow-sm shadow-[#FF4D24]/25 flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Create Password</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </motion.div>
      </div>
      )}
    </AnimatePresence>
  );
};
