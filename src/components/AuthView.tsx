import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { Logo } from './Logo';
import {
  mapAuthError,
  registerWithEmail,
  signInWithEmail,
  signInWithGoogle,
} from '../lib/firebase';

const AUTH_BANNER_SRC = '/src/assets/images/banner_auth_studio_1798553382520.jpg';

interface AuthViewProps {
  mode: 'login' | 'register';
  onSwitchMode: (mode: 'login' | 'register') => void;
  onAuthSuccess: (params: { fullName?: string; isRegistration: boolean }) => Promise<void>;
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M17.64 9.205c0-.638-.057-1.252-.164-1.841H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18Z"
      />
      <path
        fill="#FBBC05"
        d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332Z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58Z"
      />
    </svg>
  );
}

export function AuthView({ mode, onSwitchMode, onAuthSuccess }: AuthViewProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const isRegister = mode === 'register';
  const busy = isSubmitting || isGoogleLoading;

  const switchTo = (nextMode: 'login' | 'register') => {
    setError(null);
    setSuccessMessage(null);
    setPassword('');
    setConfirmPassword('');
    onSwitchMode(nextMode);
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setSuccessMessage(null);
    setIsGoogleLoading(true);
    try {
      await signInWithGoogle();
      await onAuthSuccess({ isRegistration: false });
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (isRegister) {
      const trimmedName = fullName.trim();
      if (trimmedName.length < 2) {
        setError('Please enter your full name (at least 2 characters).');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }

      setIsSubmitting(true);
      try {
        await registerWithEmail(trimmedName, trimmedEmail, password);
        setSuccessMessage('Account created. Opening your desk...');
        await onAuthSuccess({ fullName: trimmedName, isRegistration: true });
      } catch (err) {
        setError(mapAuthError(err));
      } finally {
        setIsSubmitting(false);
      }
    } else {
      if (!password) {
        setError('Please enter your password.');
        return;
      }

      setIsSubmitting(true);
      try {
        await signInWithEmail(trimmedEmail, password);
        await onAuthSuccess({ isRegistration: false });
      } catch (err) {
        setError(mapAuthError(err));
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  return (
    <div className="min-h-screen bg-white grid grid-cols-1 lg:grid-cols-12">
      {/* Left Column: Clean Human-Crafted Auth Form */}
      <main className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-14">
        <header className="flex items-center justify-between">
          <Logo />
          <button
            type="button"
            onClick={() => switchTo(isRegister ? 'login' : 'register')}
            className="text-sm font-semibold text-stone-600 hover:text-[#171715] transition-colors whitespace-nowrap"
          >
            {isRegister ? 'Sign in' : 'Create account'}
          </button>
        </header>

        <div className="w-full max-w-sm mx-auto py-10">
          <h1 className="font-display text-3xl sm:text-[34px] font-bold tracking-[-0.03em] text-[#171715] leading-[1.1] [text-wrap:balance]">
            {isRegister ? 'Set up your desk.' : 'Good to see you again.'}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-stone-600">
            {isRegister
              ? 'A quiet, personal workspace to plan your week, track deadlines, and get meaningful work done.'
              : 'Pick up where you left off. Your tasks and deadlines are right where you left them.'}
          </p>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={busy}
            className="mt-7 w-full h-11 inline-flex items-center justify-center gap-3 rounded-xl border border-[#D8D8D0] bg-white px-4 text-sm font-semibold text-[#171715] hover:bg-[#FAFAF8] hover:border-stone-400 transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171715]"
          >
            {isGoogleLoading ? (
              <Loader2 className="h-4 w-4 animate-spin text-stone-600" aria-hidden="true" />
            ) : (
              <GoogleIcon />
            )}
            <span>Continue with Google</span>
          </button>

          <div className="my-6 flex items-center gap-3 text-xs text-stone-400">
            <div className="h-px flex-1 bg-[#E5E5DF]" />
            <span>or with email</span>
            <div className="h-px flex-1 bg-[#E5E5DF]" />
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm leading-snug text-red-700"
            >
              {error}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm leading-snug text-emerald-700"
            >
              {successMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {isRegister && (
              <div>
                <label
                  htmlFor="auth-full-name"
                  className="block text-sm font-medium text-stone-700 mb-1.5"
                >
                  Full name
                </label>
                <input
                  id="auth-full-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Maya Patel"
                  required
                  className="w-full h-11 rounded-xl border border-[#D8D8D0] bg-white px-3.5 text-sm text-[#171715] placeholder:text-stone-400 focus:border-[#171715] focus:outline-none focus:ring-2 focus:ring-[#171715]/10"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-sm font-medium text-stone-700 mb-1.5"
              >
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                required
                className="w-full h-11 rounded-xl border border-[#D8D8D0] bg-white px-3.5 text-sm text-[#171715] placeholder:text-stone-400 focus:border-[#171715] focus:outline-none focus:ring-2 focus:ring-[#171715]/10"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-sm font-medium text-stone-700 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isRegister ? 'At least 6 characters' : 'Your password'}
                  required
                  className="w-full h-11 rounded-xl border border-[#D8D8D0] bg-white pl-3.5 pr-10 text-sm text-[#171715] placeholder:text-stone-400 focus:border-[#171715] focus:outline-none focus:ring-2 focus:ring-[#171715]/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 p-1 rounded"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {isRegister && (
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-sm font-medium text-stone-700 mb-1.5"
                >
                  Confirm password
                </label>
                <input
                  id="auth-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  required
                  className="w-full h-11 rounded-xl border border-[#D8D8D0] bg-white px-3.5 text-sm text-[#171715] placeholder:text-stone-400 focus:border-[#171715] focus:outline-none focus:ring-2 focus:ring-[#171715]/10"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="mt-2 w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-[#171715] px-4 text-sm font-semibold text-white hover:bg-[#2C2C28] transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171715]"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{isRegister ? 'Create Account' : 'Sign In'}</span>
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-stone-600">
            {isRegister ? 'Already have a desk? ' : 'New here? '}
            <button
              type="button"
              onClick={() => switchTo(isRegister ? 'login' : 'register')}
              className="font-semibold text-[#171715] hover:underline underline-offset-4"
            >
              {isRegister ? 'Sign in' : 'Create an account'}
            </button>
          </p>
        </div>

        <footer className="flex items-center justify-between text-xs text-stone-400">
          <span>TaskFlow</span>
          <span>Made for calm, focused work</span>
        </footer>
      </main>

      {/* Right Column: Editorial Studio Photography Banner */}
      <aside className="hidden lg:block lg:col-span-6 xl:col-span-7 p-4">
        <div className="relative h-full min-h-[640px] w-full rounded-2xl overflow-hidden bg-gradient-to-br from-stone-800 to-stone-900">
          <img
            src={AUTH_BANNER_SRC}
            alt="Quiet sunlit studio corner with archival folders and black desk lamp"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#171715]/85 via-[#171715]/25 to-transparent"
          />
          <div className="relative z-10 flex h-full flex-col justify-between p-10 xl:p-12 text-white">
            <div className="flex justify-end">
              <span className="text-xs font-medium tracking-wide text-white/80">
                Personal task studio
              </span>
            </div>

            <div className="max-w-lg">
              <h2 className="font-display text-3xl xl:text-4xl font-semibold tracking-[-0.025em] leading-[1.12] [text-wrap:balance]">
                Calm structure for the work that actually moves things forward.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-white/85">
                Every task stays private to your account, synced directly to PostgreSQL, and
                protected with deliberate 3-second hold-to-delete so nothing disappears by mistake.
              </p>

              <div className="mt-8 grid grid-cols-3 gap-6 border-t border-white/20 pt-6 text-xs">
                <div>
                  <p className="font-semibold text-white">Instant status</p>
                  <p className="mt-1 text-white/70">One click to advance work.</p>
                </div>
                <div>
                  <p className="font-semibold text-white">Hold to delete</p>
                  <p className="mt-1 text-white/70">3s safeguard against slips.</p>
                </div>
                <div>
                  <p className="font-semibold text-white">Private by design</p>
                  <p className="mt-1 text-white/70">Scoped strictly to your account.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
