import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  inMemoryPersistence,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

function readEnv(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : fallback;
}

const resolvedFirebaseConfig = {
  apiKey: readEnv(import.meta.env.VITE_FIREBASE_API_KEY, firebaseConfig.apiKey),
  authDomain: readEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN, firebaseConfig.authDomain),
  projectId: readEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID, firebaseConfig.projectId),
  storageBucket: readEnv(
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    firebaseConfig.storageBucket,
  ),
  messagingSenderId: readEnv(
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    firebaseConfig.messagingSenderId,
  ),
  appId: readEnv(import.meta.env.VITE_FIREBASE_APP_ID, firebaseConfig.appId),
};

const app = getApps().length ? getApp() : initializeApp(resolvedFirebaseConfig);
export const auth = getAuth(app);

let persistencePromise: Promise<void> | null = null;

/**
 * Ensures Firebase Auth persistence is configured before any sign-in action,
 * falling back cleanly in restricted browser/iframe storage contexts.
 */
export function ensureAuthPersistence(): Promise<void> {
  if (persistencePromise) {
    return persistencePromise;
  }

  persistencePromise = (async () => {
    const candidates = [
      browserLocalPersistence,
      browserSessionPersistence,
      inMemoryPersistence,
    ];
    for (const persistence of candidates) {
      try {
        await setPersistence(auth, persistence);
        return;
      } catch {
        // Try next available storage mode.
      }
    }
  })();

  return persistencePromise;
}

void ensureAuthPersistence();

export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

export async function signInWithGoogle() {
  await ensureAuthPersistence();
  return signInWithPopup(auth, googleAuthProvider);
}

export async function signInWithEmail(email: string, password: string) {
  await ensureAuthPersistence();
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function registerWithEmail(fullName: string, email: string, password: string) {
  await ensureAuthPersistence();
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const cleanName = fullName.trim();
  await updateProfile(credential.user, { displayName: cleanName });
  // Refresh the ID token so the new display name claim is included right away.
  await credential.user.getIdToken(true);
  return credential;
}

export const logOut = () => signOut(auth);

async function sendWithToken(input: string, init: RequestInit, token: string): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  await ensureAuthPersistence();
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Your session has ended. Please sign in again.');
  }

  const initialToken = await user.getIdToken();
  const response = await sendWithToken(input, init, initialToken);

  // If the server rejects a cached token with 401, force-refresh once and retry.
  if (response.status === 401 && auth.currentUser) {
    try {
      const refreshedToken = await auth.currentUser.getIdToken(true);
      if (refreshedToken !== initialToken) {
        return await sendWithToken(input, init, refreshedToken);
      }
    } catch {
      // Return original 401 response so callers handle sign-out cleanly.
    }
  }

  return response;
}

export function mapAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. If you signed up with Google, please use "Continue with Google".';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in instead.';
    case 'auth/account-exists-with-different-credential':
      return 'An account with this email already uses a different sign-in method. Please sign in with the method you used previously.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 6 characters.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact support.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in window was closed before completing authentication.';
    case 'auth/popup-blocked':
      return 'Pop-up was blocked by your browser. Allow pop-ups for this site and try again.';
    case 'auth/unauthorized-domain':
      return host
        ? `This domain (${host}) is not yet authorized in Firebase Authentication. Add it under Firebase Console → Authentication → Settings → Authorized domains.`
        : 'This domain is not yet authorized in Firebase Authentication. Add it to Authorized domains in Firebase Console.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled in Firebase Console. Check Authentication → Sign-in method.';
    case 'auth/invalid-api-key':
    case 'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
    case 'auth/configuration-not-found':
      return 'Firebase authentication configuration is invalid. Verify your Firebase web config values.';
    case 'auth/user-token-expired':
    case 'auth/invalid-user-token':
      return 'Your session expired. Please sign in again.';
    case 'auth/network-request-failed':
      return 'Network error while contacting authentication servers. Please check your connection and try again.';
    default:
      if (error instanceof Error && error.message) {
        return error.message;
      }
      return 'Authentication failed. Please try again.';
  }
}
