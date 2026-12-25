import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  Link2,
  Info,
  Loader2,
  RefreshCw,
  ShieldCheck
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useStudy } from '../../context/StudyContext';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: any) => void;
          renderButton: (parent: HTMLElement, options: any) => void;
          prompt: (notification?: any) => void;
          cancel: () => void;
        };
      };
    };
  }
}

const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const GIS_LOAD_TIMEOUT_MS = 8000;

let gisLoadPromise: Promise<void> | null = null;

function loadGoogleGsiScript(forceRetry = false): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window is not available.'));
  }

  if (window.google?.accounts?.id) {
    return Promise.resolve();
  }

  if (forceRetry) {
    gisLoadPromise = null;
  }

  if (gisLoadPromise) {
    return gisLoadPromise;
  }

  gisLoadPromise = new Promise<void>((resolve, reject) => {
    let settled = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let timeoutTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (pollTimer) clearInterval(pollTimer);
      if (timeoutTimer) clearTimeout(timeoutTimer);
    };

    const finishOk = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };

    const finishErr = (message: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      gisLoadPromise = null;
      reject(new Error(message));
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${GIS_SCRIPT_URL}"]`
    );

    if (existingScript && forceRetry) {
      existingScript.remove();
    }

    const script =
      !forceRetry && existingScript
        ? existingScript
        : (() => {
            const el = document.createElement('script');
            el.src = GIS_SCRIPT_URL;
            el.async = true;
            el.defer = true;
            document.head.appendChild(el);
            return el;
          })();

    const onLoad = () => {
      if (window.google?.accounts?.id) {
        finishOk();
      }
    };

    const onError = () => {
      finishErr(
        'Could not load Google Sign-In. Please check your internet connection or disable script blockers for accounts.google.com.'
      );
    };

    script.addEventListener('load', onLoad, { once: true });
    script.addEventListener('error', onError, { once: true });

    // Poll in case the script loaded before our listener attached
    pollTimer = setInterval(() => {
      if (window.google?.accounts?.id) {
        finishOk();
      }
    }, 100);

    timeoutTimer = setTimeout(() => {
      if (window.google?.accounts?.id) {
        finishOk();
      } else {
        finishErr(
          'Google Sign-In took too long to load. Please check your connection or ad/privacy blocker and try again.'
        );
      }
    }, GIS_LOAD_TIMEOUT_MS);
  });

  return gisLoadPromise;
}

export const AuthGate: React.FC = () => {
  const { loginWithEmailPassword, loginWithGoogle } = useAuth();
  const { showToast, theme } = useStudy();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittingEmail, setSubmittingEmail] = useState(false);
  const [submittingGoogle, setSubmittingGoogle] = useState(false);

  const [gisStatus, setGisStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [gisError, setGisError] = useState<string | null>(null);

  // Secure account linking confirmation state when Google email matches an existing account
  const [linkingState, setLinkingState] = useState<{
    email: string;
    name?: string;
    idToken: string;
  } | null>(null);

  const googleButtonContainerRef = useRef<HTMLDivElement>(null);
  const googleClientId = ((import.meta as any).env?.VITE_GOOGLE_CLIENT_ID || '').trim();
  const isBusy = submittingEmail || submittingGoogle;

  const handleGoogleTokenSubmit = useCallback(
    async (idToken: string, confirmLink = false) => {
      setError(null);
      setSubmittingGoogle(true);
      try {
        const res = await loginWithGoogle(idToken, confirmLink);

        if (res.requiresLinkingConfirmation) {
          setLinkingState({
            email: res.email || '',
            name: res.name || '',
            idToken
          });
          return;
        }

        if (res.isNewUser) {
          showToast('Welcome to SeekhSetu! Your student workspace is ready.', 'success');
        } else if (res.linked) {
          showToast('Google account linked! Your study progress is preserved.', 'success');
        } else {
          showToast('Signed in successfully! Welcome back to SeekhSetu.', 'success');
        }

        setLinkingState(null);
      } catch (err: any) {
        setError(err?.message || 'Google authentication failed. Please try again.');
      } finally {
        setSubmittingGoogle(false);
      }
    },
    [loginWithGoogle, showToast]
  );

  // Always keep latest handler ref so GIS callback never closes over stale functions
  const googleSubmitRef = useRef(handleGoogleTokenSubmit);
  useEffect(() => {
    googleSubmitRef.current = handleGoogleTokenSubmit;
  }, [handleGoogleTokenSubmit]);

  const initializedRef = useRef(false);

  const renderOfficialGoogleButton = useCallback(
    (forceInit = false) => {
      if (!window.google?.accounts?.id || !googleClientId || !googleButtonContainerRef.current) {
        return;
      }

      const container = googleButtonContainerRef.current;
      const measuredWidth = container.parentElement?.clientWidth || 360;
      const buttonWidth = Math.min(Math.max(Math.floor(measuredWidth), 240), 400);

      if (forceInit || !initializedRef.current) {
        window.google.accounts.id.initialize({
          client_id: googleClientId,
          callback: (response: { credential?: string }) => {
            if (response?.credential) {
              googleSubmitRef.current(response.credential);
            } else {
              setError('Google did not return credentials. Please try again.');
            }
          },
          auto_select: false,
          cancel_on_tap_outside: true,
          ux_mode: 'popup'
        });
        initializedRef.current = true;
      }

      container.innerHTML = '';
      window.google.accounts.id.renderButton(container, {
        type: 'standard',
        theme: theme === 'dark' ? 'filled_black' : 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        logo_alignment: 'left',
        width: buttonWidth
      });
    },
    [googleClientId, theme]
  );

  const initGoogleSignIn = useCallback(
    async (forceRetry = false) => {
      if (!googleClientId) {
        setGisStatus('idle');
        setGisError(null);
        return;
      }

      setGisError(null);
      setGisStatus(window.google?.accounts?.id ? 'ready' : 'loading');

      try {
        await loadGoogleGsiScript(forceRetry);
        setGisStatus('ready');
      } catch (err: any) {
        setGisStatus('error');
        setGisError(
          err?.message ||
            'Could not load Google Sign-In. Please check your connection or script blockers and try again.'
        );
      }
    },
    [googleClientId]
  );

  // Load Google Identity Services script on mount
  useEffect(() => {
    if (linkingState) return;
    initGoogleSignIn(false);
  }, [initGoogleSignIn, linkingState]);

  // Render the official Google button once the script is ready & container is mounted
  useEffect(() => {
    if (gisStatus !== 'ready' || linkingState) return;
    renderOfficialGoogleButton(false);

    const handleResize = () => {
      renderOfficialGoogleButton(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [gisStatus, linkingState, renderOfficialGoogleButton]);

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setSubmittingEmail(true);
    try {
      await loginWithEmailPassword(trimmedEmail, password);
      setPassword('');
      showToast('Signed in successfully! Welcome back to SeekhSetu.', 'success');
    } catch (err: any) {
      setError(err?.message || 'Invalid email or password.');
    } finally {
      setSubmittingEmail(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 sm:p-6 bg-[#F4F7FC] dark:bg-[#0B1121] text-[#172033] dark:text-[#F8FAFC] relative overflow-hidden transition-colors duration-200">
      {/* Lightweight Static Ambient Canvas (Zero JS overhead) */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        {/* Soft architectural dot grid fading at edges */}
        <div
          className="absolute inset-0 opacity-[0.45] dark:opacity-[0.22]"
          style={{
            backgroundImage: 'radial-gradient(circle, rgba(100, 116, 139, 0.28) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
            maskImage: 'radial-gradient(ellipse 68% 62% at 50% 50%, #000 30%, transparent 100%)',
            WebkitMaskImage: 'radial-gradient(ellipse 68% 62% at 50% 50%, #000 30%, transparent 100%)'
          }}
        />
        {/* Subtle Aurora light washes */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(520px circle at 50% -6%, rgba(255, 77, 36, 0.14), transparent 70%), radial-gradient(480px circle at 82% 96%, rgba(79, 70, 229, 0.11), transparent 70%), radial-gradient(440px circle at 16% 84%, rgba(255, 138, 76, 0.08), transparent 70%)'
          }}
        />
      </div>

      {/* Single Centered Premium Auth Block */}
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-[440px] rounded-[24px] bg-white/95 dark:bg-[#111932]/92 backdrop-blur-xl border border-slate-200/80 dark:border-white/[0.08] ring-1 ring-white/80 dark:ring-white/[0.04] shadow-[0_24px_64px_-20px_rgba(16,27,75,0.16),0_4px_16px_-4px_rgba(16,27,75,0.06)] dark:shadow-[0_28px_72px_-20px_rgba(0,0,0,0.72),0_0_0_1px_rgba(255,255,255,0.03)] overflow-hidden"
      >
        {/* Crisp Hairline Accent Gradient */}
        <div className="h-[3px] w-full bg-gradient-to-r from-transparent via-[#FF4D24] to-transparent opacity-90" />

        <div className="px-6 pt-8 pb-6 sm:px-9 sm:pt-9 sm:pb-7 space-y-6">
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center space-y-3.5">
            <div className="relative">
              <div
                aria-hidden="true"
                className="absolute -inset-2 rounded-3xl bg-[#FF4D24]/15 blur-xl opacity-70 dark:opacity-50"
              />
              <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-b from-white to-[#F4F7FC] dark:from-[#1B2547] dark:to-[#0F172F] border border-slate-200/90 dark:border-white/10 shadow-[0_8px_20px_-6px_rgba(255,77,36,0.22),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_8px_20px_-6px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.1)] flex items-center justify-center">
                <img
                  src="/brand/icon_emblem_dark_trans.png"
                  alt="SeekhSetu Logo"
                  className="w-9 h-9 object-contain hidden dark:block"
                />
                <img
                  src="/brand/icon_emblem_light_trans.png"
                  alt="SeekhSetu Logo"
                  className="w-9 h-9 object-contain block dark:hidden"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <h1 className="text-[26px] leading-none font-display font-black tracking-[-0.03em] text-[#0F1A45] dark:text-white">
                Seekh<span className="text-[#FF4D24]">Setu</span>
              </h1>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FF4D24]/90">
                Learn Today · Lead Tomorrow
              </p>
              <p className="text-[13px] text-[#64748B] dark:text-slate-400 pt-1">
                {linkingState
                  ? 'Confirm linking your Google account'
                  : 'Sign in with your account or register with Google'}
              </p>
            </div>
          </div>

          {/* Error Banner */}
          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-500/[0.08] border border-red-500/25 flex items-start gap-2.5 text-xs text-red-600 dark:text-red-400"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{error}</span>
            </div>
          )}

          {linkingState ? (
            /* Account Linking Confirmation View */
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
                <Link2 className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                <div className="leading-relaxed">
                  An existing profile was found for{' '}
                  <strong className="text-[#172033] dark:text-white">{linkingState.email}</strong>.
                  Confirm to securely link your Google account and keep all your progress.
                </div>
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setLinkingState(null);
                    setError(null);
                  }}
                  disabled={isBusy}
                  className="flex-1 h-11 px-3 rounded-xl bg-[#F5F8FC] dark:bg-[#0D1326] hover:bg-[#E8EEF6] dark:hover:bg-[#1B2547] border border-slate-200 dark:border-white/10 text-[#172033] dark:text-white text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleGoogleTokenSubmit(linkingState.idToken, true)}
                  disabled={isBusy}
                  className="flex-1 h-11 px-3 rounded-xl bg-gradient-to-b from-[#FF5A33] to-[#EE3F14] hover:from-[#FF6540] hover:to-[#E2380F] text-white text-xs font-semibold shadow-[0_8px_20px_-6px_rgba(255,77,36,0.55),inset_0_1px_0_rgba(255,255,255,0.22)] transition-all active:scale-[0.99] disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  {submittingGoogle ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Linking...</span>
                    </>
                  ) : (
                    <>
                      <span>Confirm & Link</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Sign In Form (Email & Password) */}
              <form onSubmit={handleEmailSignIn} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <label
                    htmlFor="seekhsetu-login-email"
                    className="block text-xs font-semibold tracking-tight text-[#1E293B] dark:text-slate-200"
                  >
                    Email Address
                  </label>
                  <div className="relative group">
                    <Mail className="w-4 h-4 text-[#94A3B8] group-focus-within:text-[#FF4D24] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="seekhsetu-login-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      disabled={isBusy}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#F8FAFD] dark:bg-[#0B1225]/90 border border-slate-200/90 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20 text-sm text-[#172033] dark:text-white placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] focus:outline-none focus:bg-white dark:focus:bg-[#0B1225] focus:border-[#FF4D24] focus:ring-[3px] focus:ring-[#FF4D24]/15 transition-all disabled:opacity-60"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="seekhsetu-login-password"
                    className="block text-xs font-semibold tracking-tight text-[#1E293B] dark:text-slate-200"
                  >
                    Password
                  </label>
                  <div className="relative group">
                    <Lock className="w-4 h-4 text-[#94A3B8] group-focus-within:text-[#FF4D24] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="seekhsetu-login-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      disabled={isBusy}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full h-11 pl-10 pr-10 rounded-xl bg-[#F8FAFD] dark:bg-[#0B1225]/90 border border-slate-200/90 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20 text-sm text-[#172033] dark:text-white placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] focus:outline-none focus:bg-white dark:focus:bg-[#0B1225] focus:border-[#FF4D24] focus:ring-[3px] focus:ring-[#FF4D24]/15 transition-all disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#94A3B8] hover:text-[#172033] dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="group w-full h-11 px-4 mt-1 rounded-xl bg-gradient-to-b from-[#FF5A33] to-[#EE3F14] hover:from-[#FF6540] hover:to-[#E2380F] text-white text-sm font-semibold shadow-[0_10px_24px_-8px_rgba(255,77,36,0.58),inset_0_1px_0_rgba(255,255,255,0.22)] hover:shadow-[0_14px_28px_-8px_rgba(255,77,36,0.68),inset_0_1px_0_rgba(255,255,255,0.26)] active:scale-[0.99] flex items-center justify-center gap-2 transition-all disabled:opacity-60 disabled:active:scale-100 cursor-pointer"
                >
                  {submittingEmail ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In</span>
                      <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </>
                  )}
                </button>
              </form>

              {/* Divider */}
              <div className="relative flex items-center gap-3 py-0.5">
                <div className="h-px flex-1 bg-gradient-to-r from-transparent to-slate-200 dark:to-white/10" />
                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#94A3B8] dark:text-slate-500 whitespace-nowrap">
                  Or register with
                </span>
                <div className="h-px flex-1 bg-gradient-to-l from-transparent to-slate-200 dark:to-white/10" />
              </div>

              {/* Register by Continuing with Google (Official GIS Button) */}
              <div className="space-y-2.5">
                {!googleClientId ? (
                  <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-[11px] text-blue-700 dark:text-blue-300 flex items-start gap-2">
                    <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
                    <span>
                      Add <code className="font-mono font-semibold">VITE_GOOGLE_CLIENT_ID</code> in{' '}
                      <code className="font-mono font-semibold">.env</code> to enable Google registration.
                    </span>
                  </div>
                ) : gisStatus === 'error' ? (
                  <div className="space-y-2">
                    <div
                      role="alert"
                      className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-800 dark:text-amber-300 flex items-start gap-2"
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                      <span>{gisError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => initGoogleSignIn(true)}
                      className="w-full h-11 px-4 rounded-xl bg-[#F8FAFD] dark:bg-[#0B1225] hover:bg-[#EDF2F9] dark:hover:bg-[#192344] border border-slate-200 dark:border-white/10 text-[#172033] dark:text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Retry Google Sign-In</span>
                    </button>
                  </div>
                ) : (
                  <div className="relative w-full min-h-[44px] flex items-center justify-center">
                    {/* Official Google Identity Services Button Container */}
                    <div
                      ref={googleButtonContainerRef}
                      className={`w-full flex justify-center transition-opacity ${
                        submittingGoogle || gisStatus !== 'ready' ? 'opacity-40 pointer-events-none' : 'opacity-100'
                      }`}
                    />

                    {/* Loading / Submitting Status Overlay */}
                    {(gisStatus === 'loading' || submittingGoogle) && (
                      <div className="absolute inset-0 rounded-xl bg-[#F8FAFD]/95 dark:bg-[#0B1225]/95 border border-slate-200 dark:border-white/10 flex items-center justify-center gap-2 text-xs font-semibold text-[#172033] dark:text-white">
                        <Loader2 className="w-4 h-4 animate-spin text-[#FF4D24]" />
                        <span>
                          {submittingGoogle ? 'Connecting to Google...' : 'Loading Google Sign-In...'}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Subtle Security Footer Strip */}
        <div className="px-6 py-3 bg-[#F8FAFD]/80 dark:bg-[#0B1225]/60 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-center gap-1.5 text-[11px] text-[#64748B] dark:text-slate-400">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          <span>Protected HttpOnly session · TLS encrypted</span>
        </div>
      </motion.div>
    </div>
  );
};
