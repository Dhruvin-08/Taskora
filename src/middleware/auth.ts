import type { Request, Response, NextFunction } from 'express';
import { verifyFirebaseIdToken, type VerifiedFirebaseToken } from '../lib/firebase-admin.ts';

export interface AuthRequest extends Request {
  user?: VerifiedFirebaseToken;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !/^Bearer\s+/i.test(authHeader)) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Missing session token.' });
    return;
  }

  try {
    req.user = await verifyFirebaseIdToken(token);
    next();
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    console.error('Error verifying Firebase ID token:', code || error);

    if (code === 'auth/id-token-expired') {
      res.status(401).json({ error: 'Your session expired. Please sign in again.' });
      return;
    }

    res
      .status(401)
      .json({ error: 'Your session is invalid or could not be verified. Please sign in again.' });
  }
};
