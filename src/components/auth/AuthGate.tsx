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
  RefreshCw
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
    <div className="min-h-screen w-full flex items-center justify-center p-4 sm:p-6 bg-[#F5F8FC] dark:bg-[#0D1326] text-[#172033] dark:text-[#F8FAFC] relative overflow-hidden transition-colors duration-200">
      {/* Subtle Ambient Aurora Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[560px] h-[560px] rounded-full bg-[#FF4D24]/8 dark:bg-[#FF4D24]/10 blur-3xl" />
        <div className="absolute -bottom-32 right-1/4 w-[420px] h-[420px] rounded-full bg-indigo-500/8 dark:bg-indigo-500/10 blur-3xl" />
      </div>

      {/* Single Centered Auth Block */}
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-[440px] rounded-2xl bg-white dark:bg-[#131B36] border border-[#E5EBF3] dark:border-[#232C4F] shadow-xl shadow-slate-900/5 dark:shadow-black/40 overflow-hidden"
      >
        {/* Top Accent Strip */}
        <div className="h-1 w-full bg-gradient-to-r from-[#FF4D24] via-orange-400 to-[#FF4D24]" />

        <div className="p-6 sm:p-8 space-y-6">
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#F5F8FC] dark:bg-[#0D1326] border border-[#E5EBF3] dark:border-[#232C4F] flex items-center justify-center shadow-xs">
              <img
                src="/brand/icon_emblem_dark_trans.png"
                alt="SeekhSetu Logo"
                className="w-8 h-8 object-contain hidden dark:block"
              />
              <img
                src="/brand/icon_emblem_light_trans.png"
                alt="SeekhSetu Logo"
                className="w-8 h-8 object-contain block dark:hidden"
              />
            </div>

            <div className="space-y-1">
              <h1 className="text-2xl font-display font-black tracking-tight text-[#101B4B] dark:text-white">
                Seekh<span className="text-[#FF4D24]">Setu</span>
              </h1>
              <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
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
              className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 flex items-start gap-2.5 text-xs text-red-600 dark:text-red-400"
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
                  className="flex-1 py-2.5 px-3 rounded-xl bg-[#F5F8FC] dark:bg-[#0D1326] hover:bg-[#E5EBF3] dark:hover:bg-[#1B2547] border border-[#E5EBF3] dark:border-[#232C4F] text-[#172033] dark:text-white text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleGoogleTokenSubmit(linkingState.idToken, true)}
                  disabled={isBusy}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-[#FF4D24] hover:bg-[#E53E17] text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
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
                    className="block text-xs font-semibold text-[#172033] dark:text-slate-200"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#64748B] dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#F5F8FC] dark:bg-[#0D1326] border border-[#E5EBF3] dark:border-[#232C4F] text-sm text-[#172033] dark:text-white placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 focus:outline-none focus:border-[#FF4D24] focus:ring-2 focus:ring-[#FF4D24]/15 transition-all disabled:opacity-60"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="seekhsetu-login-password"
                    className="block text-xs font-semibold text-[#172033] dark:text-slate-200"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#64748B] dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#FF4D24] hover:bg-[#E53E17] text-white text-sm font-semibold shadow-sm shadow-[#FF4D24]/25 flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {submittingEmail ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              {/* Divider */}
              <div className="relative flex items-center gap-3">
                <div className="h-px flex-1 bg-[#E5EBF3] dark:bg-[#232C4F]" />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                  Or register with
                </span>
                <div className="h-px flex-1 bg-[#E5EBF3] dark:bg-[#232C4F]" />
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
                      className="w-full py-2.5 px-4 rounded-xl bg-[#F5F8FC] dark:bg-[#0D1326] hover:bg-[#EBF0F7] dark:hover:bg-[#192344] border border-[#DCE4EF] dark:border-[#2C375E] text-[#172033] dark:text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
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
                      <div className="absolute inset-0 rounded-md bg-[#F5F8FC]/90 dark:bg-[#0D1326]/90 border border-[#DCE4EF] dark:border-[#2C375E] flex items-center justify-center gap-2 text-xs font-semibold text-[#172033] dark:text-white">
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
      </motion.div>
    </div>
  );
};
