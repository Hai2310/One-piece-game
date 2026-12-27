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

export const SESSION_COOKIE_NAME = 'gld_session';
const DEFAULT_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function hashPassword(
  plainPassword: string,
  providedSalt?: string
): { hash: string; salt: string } {
  const salt = providedSalt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plainPassword, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(
  plainPassword: string,
  storedHash: string,
  storedSalt: string
): boolean {
  if (!plainPassword || !storedHash || !storedSalt) return false;
  const derived = crypto.scryptSync(plainPassword, storedSalt, 64);
  const expected = Buffer.from(storedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function issueSessionToken(uid: string, ttlMs = DEFAULT_SESSION_TTL_MS): string {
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

const MAX_SESSION_VERIFY_CACHE = 4_096;
const SESSION_VERIFY_CACHE_TTL_MS = 60_000;
const verifiedSessionCache = new Map<
  string,
  { payload: SessionPayload; cacheUntilMs: number }
>();

const MAX_IP_HASH_CACHE = 4_096;
const ipHashCache = new Map<string, string>();

export function verifySessionToken(token: string): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const nowMs = Date.now();
  const cached = verifiedSessionCache.get(token);
  if (cached) {
    if (nowMs < cached.cacheUntilMs && nowMs < cached.payload.exp) {
      return cached.payload;
    }
    verifiedSessionCache.delete(token);
  }

  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || token.indexOf('.', dotIdx + 1) !== -1) return null;
  const encoded = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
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
    if (!decoded.uid || typeof decoded.exp !== 'number' || decoded.exp < nowMs) {
      return null;
    }
    if (verifiedSessionCache.size >= MAX_SESSION_VERIFY_CACHE) {
      const oldestKey = verifiedSessionCache.keys().next().value;
      if (oldestKey !== undefined) verifiedSessionCache.delete(oldestKey);
    }
    verifiedSessionCache.set(token, {
      payload: decoded,
      cacheUntilMs: Math.min(decoded.exp, nowMs + SESSION_VERIFY_CACHE_TTL_MS),
    });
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
  const cached = ipHashCache.get(rawIp);
  if (cached) return cached;
  const digest = crypto.createHash('sha256').update(rawIp).digest('hex').slice(0, 20);
  if (ipHashCache.size >= MAX_IP_HASH_CACHE) {
    const oldestKey = ipHashCache.keys().next().value;
    if (oldestKey !== undefined) ipHashCache.delete(oldestKey);
  }
  ipHashCache.set(rawIp, digest);
  return digest;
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

function parseCookieValue(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const k = part.slice(0, eq).trim();
    if (k === name) {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim());
      } catch {
        return part.slice(eq + 1).trim();
      }
    }
  }
  return null;
}

export function extractRequestSessionToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const bearer = header.slice('Bearer '.length).trim();
    if (bearer) return bearer;
  }
  return parseCookieValue(req.headers.cookie, SESSION_COOKIE_NAME);
}

export function setSessionCookie(
  req: Request,
  res: Response,
  token: string,
  ttlMs = DEFAULT_SESSION_TTL_MS
): void {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  const isSecure = req.secure || forwardedProto.includes('https');
  const maxAgeSec = Math.max(60, Math.floor(ttlMs / 1000));
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isSecure) attrs.push('Secure');
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  );
}

export function requireAuthMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const token = extractRequestSessionToken(req);
  if (!token) {
    res.status(401).json({ error: 'Phiên đăng nhập không hợp lệ. Vui lòng thử lại.' });
    return;
  }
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
