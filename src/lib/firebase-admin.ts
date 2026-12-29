import crypto from 'node:crypto';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const CLOCK_SKEW_SECONDS = 5;

export interface VerifiedFirebaseToken {
  uid: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
  aud: string;
  iss: string;
  sub: string;
  iat: number;
  exp: number;
  auth_time: number;
  [key: string]: unknown;
}

class TokenVerificationError extends Error {
  public readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'TokenVerificationError';
    this.code = code;
  }
}

function getProjectId(): string {
  const projectId = (process.env['FIREBASE_PROJECT_ID'] || '').trim() || firebaseConfig.projectId;
  if (!projectId) {
    throw new Error(
      'Firebase projectId is missing. Set FIREBASE_PROJECT_ID or check firebase-applet-config.json.',
    );
  }
  return projectId;
}

function isRequireEsmError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = 'code' in error ? String((error as { code?: unknown }).code) : '';
  const message = 'message' in error ? String((error as { message?: unknown }).message) : '';
  return code === 'ERR_REQUIRE_ESM' || message.includes('ERR_REQUIRE_ESM');
}

function decodeBase64Url(segment: string): Buffer {
  if (!/^[A-Za-z0-9_-]+$/.test(segment)) {
    throw new TokenVerificationError('auth/argument-error', 'Invalid base64url segment in ID token.');
  }
  return Buffer.from(segment, 'base64url');
}

function parseJsonObject(bytes: Buffer, label: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(bytes.toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Not a JSON object');
    }
    return parsed as Record<string, unknown>;
  } catch {
    throw new TokenVerificationError('auth/argument-error', `Invalid ${label} in Firebase ID token.`);
  }
}

interface CertCache {
  certs: Record<string, string>;
  expiresAtMs: number;
}

let certCache: CertCache | null = null;
let inflightCertFetch: Promise<Record<string, string>> | null = null;

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 3600;
  const match = /max-age=(\d+)/i.exec(cacheControl);
  if (!match) return 3600;
  const seconds = Number(match[1]);
  if (!Number.isFinite(seconds) || seconds <= 0) return 300;
  return Math.min(seconds, 6 * 3600);
}

async function getGooglePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && certCache && certCache.expiresAtMs > now) {
    return certCache.certs;
  }

  if (inflightCertFetch) {
    return inflightCertFetch;
  }

  inflightCertFetch = (async () => {
    const response = await fetch(FIREBASE_CERTS_URL);
    if (!response.ok) {
      throw new Error(`Failed to fetch Firebase public certificates (HTTP ${response.status}).`);
    }
    const body: unknown = await response.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new Error('Invalid Firebase public certificate response.');
    }

    const certs: Record<string, string> = {};
    for (const [kid, pem] of Object.entries(body as Record<string, unknown>)) {
      if (typeof pem === 'string' && pem.includes('BEGIN CERTIFICATE')) {
        certs[kid] = pem;
      }
    }

    const maxAgeSec = parseMaxAgeSeconds(response.headers.get('cache-control'));
    certCache = {
      certs,
      expiresAtMs: Date.now() + maxAgeSec * 1000,
    };
    return certs;
  })();

  try {
    return await inflightCertFetch;
  } finally {
    inflightCertFetch = null;
  }
}

async function verifyWithGoogleCerts(
  token: string,
  projectId: string,
): Promise<VerifiedFirebaseToken> {
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    throw new TokenVerificationError(
      'auth/argument-error',
      'Decoding Firebase ID token failed: malformed JWT.',
    );
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = parseJsonObject(decodeBase64Url(headerB64), 'header');
  const payload = parseJsonObject(decodeBase64Url(payloadB64), 'payload');
  const signature = decodeBase64Url(signatureB64);

  if (header['alg'] !== 'RS256') {
    throw new TokenVerificationError(
      'auth/argument-error',
      'Firebase ID token has unsupported signing algorithm.',
    );
  }

  const kid = header['kid'];
  if (typeof kid !== 'string' || kid.trim().length === 0) {
    throw new TokenVerificationError(
      'auth/argument-error',
      'Firebase ID token has no valid "kid" claim.',
    );
  }

  let certs = await getGooglePublicCerts(false);
  let certPem = certs[kid];
  if (!certPem) {
    // Handle Google signing key rotation with one cache refresh.
    certs = await getGooglePublicCerts(true);
    certPem = certs[kid];
  }
  if (!certPem) {
    throw new TokenVerificationError(
      'auth/argument-error',
      'Firebase ID token was signed with an unrecognized key.',
    );
  }

  const signedContent = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');
  const signatureValid = crypto.verify('RSA-SHA256', signedContent, certPem, signature);
  if (!signatureValid) {
    throw new TokenVerificationError(
      'auth/argument-error',
      'Firebase ID token signature verification failed.',
    );
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  const exp = payload['exp'];
  const iat = payload['iat'];
  const authTime = payload['auth_time'];
  const aud = payload['aud'];
  const iss = payload['iss'];
  const sub = payload['sub'];

  if (typeof exp !== 'number' || !Number.isFinite(exp) || exp <= nowSeconds) {
    throw new TokenVerificationError('auth/id-token-expired', 'Firebase ID token has expired.');
  }
  if (typeof iat !== 'number' || !Number.isFinite(iat) || iat > nowSeconds + CLOCK_SKEW_SECONDS) {
    throw new TokenVerificationError(
      'auth/argument-error',
      'Firebase ID token "iat" claim is invalid.',
    );
  }
  if (
    typeof authTime !== 'number' ||
    !Number.isFinite(authTime) ||
    authTime > nowSeconds + CLOCK_SKEW_SECONDS
  ) {
    throw new TokenVerificationError(
      'auth/argument-error',
      'Firebase ID token "auth_time" claim is invalid.',
    );
  }
  if (aud !== projectId) {
    throw new TokenVerificationError(
      'auth/argument-error',
      'Firebase ID token has incorrect "aud" claim.',
    );
  }
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  if (iss !== expectedIssuer) {
    throw new TokenVerificationError(
      'auth/argument-error',
      'Firebase ID token has incorrect "iss" claim.',
    );
  }
  if (typeof sub !== 'string' || sub.length === 0 || sub.length > 128) {
    throw new TokenVerificationError(
      'auth/argument-error',
      'Firebase ID token has invalid "sub" claim.',
    );
  }

  return {
    ...payload,
    uid: sub,
    sub,
    aud,
    iss,
    iat,
    exp,
    auth_time: authTime,
    email: typeof payload['email'] === 'string' ? payload['email'] : undefined,
    email_verified:
      typeof payload['email_verified'] === 'boolean' ? payload['email_verified'] : undefined,
    name: typeof payload['name'] === 'string' ? payload['name'] : undefined,
    picture: typeof payload['picture'] === 'string' ? payload['picture'] : undefined,
  };
}

type VerifierFn = (token: string) => Promise<VerifiedFirebaseToken>;

let cachedVerifierPromise: Promise<VerifierFn> | null = null;
let loggedFallbackNotice = false;

async function resolveVerifier(): Promise<VerifierFn> {
  if (cachedVerifierPromise) {
    return cachedVerifierPromise;
  }

  cachedVerifierPromise = (async () => {
    const projectId = getProjectId();

    try {
      const [{ initializeApp, getApps, getApp }, { getAuth }] = await Promise.all([
        import('firebase-admin/app'),
        import('firebase-admin/auth'),
      ]);

      const adminApp = getApps().length ? getApp() : initializeApp({ projectId });
      const adminAuth = getAuth(adminApp);

      return async (token: string): Promise<VerifiedFirebaseToken> => {
        const decoded = await adminAuth.verifyIdToken(token);
        return decoded as unknown as VerifiedFirebaseToken;
      };
    } catch (error) {
      if (!isRequireEsmError(error)) {
        // Reset cached promise so transient non-ESM issues can be retried cleanly.
        cachedVerifierPromise = null;
        throw error;
      }

      if (!loggedFallbackNotice) {
        loggedFallbackNotice = true;
        console.warn(
          'Runtime threw ERR_REQUIRE_ESM while loading firebase-admin (jwks-rsa -> jose). Using built-in Node crypto RS256 Firebase ID token verification.',
        );
      }

      return async (token: string) => verifyWithGoogleCerts(token, projectId);
    }
  })();

  return cachedVerifierPromise;
}

export async function verifyFirebaseIdToken(token: string): Promise<VerifiedFirebaseToken> {
  const verify = await resolveVerifier();
  return verify(token);
}
