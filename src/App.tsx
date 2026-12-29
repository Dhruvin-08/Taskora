import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { auth, logOut } from './lib/firebase';
import { syncProfile } from './lib/api';
import type { UserProfileDTO } from './shared/validation';
import { AuthView } from './components/AuthView';
import { Dashboard } from './components/Dashboard';
import { ToastContainer, type ToastItem, type ToastType } from './components/Toast';
import { Logo } from './components/Logo';

type AppRoute = '/login' | '/register' | '/dashboard';

function getInitialRoute(): AppRoute {
  const path = window.location.pathname;
  if (path === '/register') return '/register';
  if (path === '/login') return '/login';
  return '/dashboard';
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(getInitialRoute);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileDTO | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pendingNameRef = useRef<string | undefined>(undefined);
  const syncPromiseRef = useRef<Promise<boolean> | null>(null);

  const pushRoute = useCallback((next: AppRoute, replace = false) => {
    setRoute(next);
    if (window.location.pathname !== next) {
      if (replace) {
        window.history.replaceState({}, '', next);
      } else {
        window.history.pushState({}, '', next);
      }
    }
  }, []);

  const notify = useCallback((type: ToastType, message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const performProfileSync = useCallback(async (customName?: string): Promise<boolean> => {
    if (syncPromiseRef.current) {
      const priorOk = await syncPromiseRef.current;
      // Only re-sync if the caller explicitly supplied a fullName (e.g. registration form)
      if (!customName) {
        return priorOk;
      }
    }

    const nameToSync = customName ?? pendingNameRef.current;
    const task = (async (): Promise<boolean> => {
      setProfileError(null);
      try {
        const synced = await syncProfile(nameToSync);
        setProfile(synced);
        if (nameToSync && pendingNameRef.current === nameToSync) {
          pendingNameRef.current = undefined;
        }
        return true;
      } catch (err) {
        const isUnauth =
          typeof err === 'object' &&
          err !== null &&
          'status' in err &&
          (err as { status?: unknown }).status === 401;
        const message = isUnauth
          ? 'Your session could not be verified. Please sign in again.'
          : err instanceof Error
            ? err.message
            : 'Unable to connect to your account.';
        setProfileError(message);
        return false;
      }
    })();

    syncPromiseRef.current = task;
    try {
      return await task;
    } finally {
      if (syncPromiseRef.current === task) {
        syncPromiseRef.current = null;
      }
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(getInitialRoute());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (user) {
        void performProfileSync(pendingNameRef.current);
        if (window.location.pathname === '/login' || window.location.pathname === '/register') {
          pushRoute('/dashboard', true);
        }
      } else {
        setProfile(null);
        setProfileError(null);
        if (window.location.pathname !== '/register') {
          pushRoute('/login', true);
        }
      }
    });

    return () => unsubscribe();
  }, [performProfileSync, pushRoute]);

  const handleAuthSuccess = useCallback(
    async ({ fullName, isRegistration }: { fullName?: string; isRegistration: boolean }) => {
      if (fullName) {
        pendingNameRef.current = fullName;
      }
      const syncedOk = await performProfileSync(fullName);
      if (syncedOk) {
        pushRoute('/dashboard', true);
        notify(
          'success',
          isRegistration ? 'Welcome to TaskFlow! Your account is ready.' : 'Signed in successfully.',
        );
      }
    },
    [notify, performProfileSync, pushRoute],
  );

  const handleLogout = useCallback(async () => {
    try {
      await logOut();
      setProfile(null);
      setProfileError(null);
      pushRoute('/login', true);
      notify('info', 'You have been signed out.');
    } catch {
      notify('error', 'Could not sign out. Please try again.');
    }
  }, [notify, pushRoute]);

  const handleUnauthorized = useCallback(() => {
    void logOut();
    setProfile(null);
    pushRoute('/login', true);
    notify('error', 'Your session expired. Please sign in again.');
  }, [notify, pushRoute]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F5F4F0] dark:bg-[#080808] flex flex-col items-center justify-center gap-4 px-4 transition-colors duration-200">
        <Logo />
        <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.1em] text-[#7D7A71] dark:text-[#787770]">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          <span>Opening desk</span>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <>
        <AuthView
          mode={route === '/register' ? 'register' : 'login'}
          onSwitchMode={(nextMode) => pushRoute(nextMode === 'register' ? '/register' : '/login')}
          onAuthSuccess={handleAuthSuccess}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-[#F5F4F0] dark:bg-[#080808] flex flex-col items-center justify-center px-4 transition-colors duration-200">
        <div className="animate-masthead-enter w-full max-w-sm border-t border-b border-[#DFDDD5] dark:border-[#1E1E1C] py-8 text-center space-y-5">
          <div className="flex justify-center">
            <Logo />
          </div>
          {profileError ? (
            <>
              <p className="text-sm text-[#991B1B] dark:text-[#FCA5A5] leading-relaxed">
                {profileError}
              </p>
              <div className="flex items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => void performProfileSync()}
                  className="inline-flex h-10 items-center justify-center rounded-full bg-[#141413] px-5 text-sm font-semibold text-[#F5F4F0] hover:bg-[#2A2A27] transition-colors cursor-pointer dark:bg-[#F2F1EC] dark:text-[#080808] dark:hover:bg-[#E1E0D9]"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex h-10 items-center justify-center rounded-full border border-[#DFDDD5] px-5 text-sm font-medium text-[#5E5B53] hover:border-[#141413] hover:text-[#141413] transition-colors cursor-pointer dark:border-[#2C2C29] dark:text-[#A5A49D] dark:hover:border-[#F2F1EC] dark:hover:text-[#F2F1EC]"
                >
                  Sign out
                </button>
              </div>
            </>
          ) : (
            <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.1em] text-[#7D7A71] dark:text-[#787770]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>Preparing workspace</span>
            </div>
          )}
        </div>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  return (
    <>
      <Dashboard
        profile={profile}
        onProfileChange={setProfile}
        onLogout={handleLogout}
        onUnauthorized={handleUnauthorized}
        onNotify={notify}
      />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
