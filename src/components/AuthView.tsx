import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Loader2, Trash2 } from 'lucide-react';
import { Logo } from './Logo';
import { PullLampToggle } from './PullLampToggle';
import {
  mapAuthError,
  registerWithEmail,
  signInWithEmail,
  signInWithGoogle,
} from '../lib/firebase';

interface AuthViewProps {
  mode: 'login' | 'register';
  onSwitchMode: (mode: 'login' | 'register') => void;
  onAuthSuccess: (params: { fullName?: string; isRegistration: boolean }) => Promise<void>;
}

function GoogleIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z" />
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

  const inputClass =
    'w-full h-11 bg-transparent border-b border-[#CFCBC0] px-0 text-[15px] text-[#141413] placeholder:text-[#96938A] transition-colors focus:border-[#141413] focus:outline-none dark:border-[#2C2C29] dark:text-[#F2F1EC] dark:placeholder:text-[#5F5E57] dark:focus:border-[#F2F1EC]';

  return (
    <div className="min-h-screen bg-[#F5F4F0] text-[#141413] dark:bg-[#080808] dark:text-[#F2F1EC] grid grid-cols-1 lg:grid-cols-12 transition-colors duration-200">
      {/* Left Column: Minimalist Editorial Form */}
      <main className="relative lg:col-span-6 xl:col-span-5 flex flex-col justify-between px-6 py-7 sm:px-12 lg:px-14 border-r border-[#DFDDD5] dark:border-[#1E1E1C]">
        <header className="flex items-start justify-between gap-4">
          <div className="pt-1">
            <Logo />
          </div>
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => switchTo(isRegister ? 'login' : 'register')}
              className="pt-2 text-xs font-semibold tracking-wide uppercase text-[#6A675F] hover:text-[#141413] dark:text-[#989790] dark:hover:text-[#F2F1EC] transition-colors whitespace-nowrap cursor-pointer"
            >
              {isRegister ? 'Sign in' : 'Register'}
            </button>
            <div className="-mt-7 sm:hidden">
              <PullLampToggle variant="compact" />
            </div>
            <div className="-mt-7 hidden sm:block">
              <PullLampToggle variant="pendant" />
            </div>
          </div>
        </header>

        <div key={mode} className="animate-masthead-enter w-full max-w-sm mx-auto py-12">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#8B887F] dark:text-[#6E6D66]">
            {isRegister ? 'New account' : 'Sign in'}
          </p>
          <h1 className="mt-3 font-editorial text-[42px] sm:text-[50px] font-normal tracking-[-0.025em] text-[#141413] dark:text-[#F2F1EC] leading-[0.98] [text-wrap:balance]">
            {isRegister ? (
              <>
                Set up your <span className="italic">desk.</span>
              </>
            ) : (
              <>
                Welcome <span className="italic">back.</span>
              </>
            )}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#66635B] dark:text-[#94938C]">
            {isRegister
              ? 'A calm, private workspace for priorities, deadlines, and deliberate focus.'
              : 'Pick up right where you left off. Every task stays synced to your account.'}
          </p>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={busy}
            className="mt-8 w-full h-11 inline-flex items-center justify-center gap-2.5 rounded-full border border-[#D4D1C8] bg-transparent px-4 text-sm font-medium text-[#141413] hover:border-[#141413] hover:bg-[#141413]/[0.03] active:scale-[0.985] transition-all disabled:opacity-60 cursor-pointer dark:border-[#2C2C29] dark:text-[#F2F1EC] dark:hover:border-[#F2F1EC] dark:hover:bg-[#F2F1EC]/[0.05]"
          >
            {isGoogleLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <GoogleIcon />
            )}
            <span>Continue with Google</span>
          </button>

          <div className="my-7 flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#96938A] dark:text-[#66655F]">
            <div className="h-px flex-1 bg-[#DFDDD5] dark:bg-[#1E1E1C]" />
            <span>or email</span>
            <div className="h-px flex-1 bg-[#DFDDD5] dark:bg-[#1E1E1C]" />
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 border-l-2 border-[#B42318] bg-[#FEF2F2]/80 px-3.5 py-2.5 text-sm leading-snug text-[#991B1B] dark:border-[#E55A52] dark:bg-[#1C1010] dark:text-[#FCA5A5]"
            >
              {error}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="mb-5 border-l-2 border-[#141413] bg-[#EAE8E0] px-3.5 py-2.5 text-sm leading-snug font-medium text-[#141413] dark:border-[#F2F1EC] dark:bg-[#171715] dark:text-[#F2F1EC]"
            >
              {successMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {isRegister && (
              <div>
                <label
                  htmlFor="auth-full-name"
                  className="block font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#7D7A71] dark:text-[#84837C]"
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
                  className={inputClass}
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#7D7A71] dark:text-[#84837C]"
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
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#7D7A71] dark:text-[#84837C]"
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
                  placeholder={isRegister ? 'Minimum 6 characters' : 'Your password'}
                  required
                  className={`${inputClass} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-0 top-1/2 -translate-y-1/2 text-[#8B887F] hover:text-[#141413] dark:text-[#787770] dark:hover:text-[#F2F1EC] p-1.5 transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {isRegister && (
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="block font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#7D7A71] dark:text-[#84837C]"
                >
                  Confirm password
                </label>
                <input
                  id="auth-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  required
                  className={inputClass}
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="mt-3 w-full h-11.5 inline-flex items-center justify-center gap-2 rounded-full bg-[#141413] px-5 text-sm font-semibold text-[#F5F4F0] hover:bg-[#2B2B28] active:scale-[0.985] transition-all disabled:opacity-60 cursor-pointer dark:bg-[#F2F1EC] dark:text-[#080808] dark:hover:bg-[#E1E0D9]"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{isRegister ? 'Create account' : 'Enter workspace'}</span>
            </button>
          </form>

          <p className="mt-7 text-center text-sm text-[#66635B] dark:text-[#8E8D86]">
            {isRegister ? 'Already have a desk? ' : 'New here? '}
            <button
              type="button"
              onClick={() => switchTo(isRegister ? 'login' : 'register')}
              className="font-semibold text-[#141413] dark:text-[#F2F1EC] underline underline-offset-4 cursor-pointer"
            >
              {isRegister ? 'Sign in' : 'Create an account'}
            </button>
          </p>
        </div>

        <footer className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-[#96938A] dark:text-[#5F5E57]">
          <span>TaskFlow</span>
          <span>Quiet task craft</span>
        </footer>
      </main>

      {/* Right Column: Architectural Drafting Grid & Sculptural Typography Spread */}
      <aside className="hidden lg:flex lg:col-span-6 xl:col-span-7 relative bg-[#ECEAE3] dark:bg-[#0D0D0C] bg-drafting-grid flex-col justify-between p-12 xl:p-16 overflow-hidden">
        <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em] text-[#7D7A71] dark:text-[#787770]">
          <span>Personal index</span>
          <span>Edition 02</span>
        </div>

        <div className="relative z-10 max-w-xl my-auto py-12">
          {/* Sculptural concentric ring motif representing radial focus & 3s safeguard */}
          <div className="mb-10 flex items-center gap-6">
            <svg
              width="76"
              height="76"
              viewBox="0 0 76 76"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <circle
                cx="38"
                cy="38"
                r="34"
                strokeWidth="1.2"
                strokeDasharray="3 5"
                className="stroke-[#141413]/25 dark:stroke-[#F2F1EC]/25"
              />
              <circle
                cx="38"
                cy="38"
                r="24"
                strokeWidth="2.4"
                strokeDasharray="112 40"
                strokeLinecap="round"
                className="stroke-[#141413] dark:stroke-[#F2F1EC] -rotate-90 origin-center"
              />
              <circle
                cx="38"
                cy="38"
                r="3.5"
                className="fill-[#9A5B13] dark:fill-[#DFA046]"
              />
            </svg>
            <div className="h-px flex-1 bg-[#141413]/15 dark:bg-[#F2F1EC]/15" />
          </div>

          <h2 className="font-editorial text-[46px] xl:text-[58px] font-normal tracking-[-0.025em] leading-[1.02] text-[#141413] dark:text-[#F2F1EC] [text-wrap:balance]">
            Order creates <span className="italic">breathing room</span> for the work that matters.
          </h2>

          <p className="mt-6 text-[15px] leading-relaxed text-[#5E5B53] dark:text-[#989790] max-w-md">
            Designed like a quiet drafting table. Personal tasks stay strictly private to your
            account, backed by PostgreSQL, with deliberate friction where it counts.
          </p>
        </div>

        {/* Hairline Architectural Principle Row */}
        <div className="grid grid-cols-3 gap-6 border-t border-[#141413]/15 dark:border-[#F2F1EC]/15 pt-6">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#8B887F] dark:text-[#6E6D66]">
              01
            </p>
            <p className="mt-2 text-sm font-semibold text-[#141413] dark:text-[#F2F1EC]">
              Private storage
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#6E6B63] dark:text-[#84837C]">
              Verified identity and scoped queries on every request.
            </p>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#8B887F] dark:text-[#6E6D66]">
              02
            </p>
            <p className="mt-2 text-sm font-semibold text-[#141413] dark:text-[#F2F1EC]">
              Dual views
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#6E6B63] dark:text-[#84837C]">
              Move between ruled index rows and tactile cards instantly.
            </p>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#8B887F] dark:text-[#6E6D66]">
              03
            </p>
            <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[#141413] dark:text-[#F2F1EC]">
              <Trash2 className="h-3.5 w-3.5 text-[#B42318] dark:text-[#E55A52]" aria-hidden="true" />
              <span>3s safeguard</span>
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#6E6B63] dark:text-[#84837C]">
              Circular hold-to-delete prevents accidental loss.
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}
