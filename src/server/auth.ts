import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { getApps, getApp, initializeApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };
import { liveOpsStore, type ServerUserAccount } from './store.ts';

/**
 * Ephemeral or env-configured HMAC-SHA256 signing secret for in-memory Guest/Session Bearer tokens.
 * Never hardcoded as a literal secret and never exposed to the client!
 */
const SESSION_SIGNING_KEY: Buffer = process.env.SESSION_SIGNING_SECRET
  ? Buffer.from(process.env.SESSION_SIGNING_SECRET, 'utf8')
  : crypto.randomBytes(32);

function getFirebaseAdminAuth() {
  if (!firebaseConfig.projectId || firebaseConfig.projectId === 'remixed-project-id') {
    return null;
  }
  const app = getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseConfig.projectId });
  return getAdminAuth(app);
}

export interface SessionPayload {
  uid: string;
  exp: number;
}

export function issueSessionToken(uid: string, ttlMs = 7 * 24 * 60 * 60 * 1000): string {
  const payload: SessionPayload = {
    uid,
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SessionPayload;
    if (!decoded.uid || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function hashClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp =
    (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0]?.trim()) ||
    req.socket.remoteAddress ||
    'unknown';
  return crypto.createHash('sha256').update(rawIp).digest('hex').slice(0, 20);
}

/**
 * Verifies a Firebase Google ID token with `verifyIdToken(idToken)` (needs zero IAM and works on Starter Tier!).
 */
export async function verifyGoogleFirebaseIdToken(idToken: string): Promise<{
  firebaseUid: string;
  email: string;
  displayName: string;
} | null> {
  const adminAuth = getFirebaseAdminAuth();
  if (!adminAuth) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    return {
      firebaseUid: decoded.uid,
      email: decoded.email ?? `${decoded.uid.slice(0, 8)}@pirate.local`,
      displayName:
        (typeof decoded.name === 'string' && decoded.name.trim().slice(0, 24)) ||
        decoded.email?.split('@')[0]?.slice(0, 24) ||
        'Thuyền Trưởng',
    };
  } catch (err) {
    console.warn('[Auth] Firebase ID token verification failed:', err);
    return null;
  }
}

export interface AuthenticatedRequest extends Request {
  authUser?: ServerUserAccount;
}

export function requireAuthMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Phiên đăng nhập không hợp lệ. Vui lòng thử lại.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Phiên đăng nhập đã hết hạn.' });
    return;
  }
  const user = liveOpsStore.getSnapshot().users[session.uid];
  if (!user) {
    res.status(401).json({ error: 'Không tìm thấy hồ sơ thuyền trưởng.' });
    return;
  }
  req.authUser = user;
  next();
}
