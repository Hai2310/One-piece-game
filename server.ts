import { matchNodes, regionCounters } from './src/server/regionMatches.ts';
import { startAgonesLifecycle, type AgonesHandle } from './src/server/agonesSdk.ts';
import {
  createTicket,
  deleteTicket,
  getAssignment,
  openMatchEnabled,
  sanitizeRegionLatencies,
} from './src/server/openMatchFrontend.ts';
import 'dotenv/config';
import fs from 'node:fs';
import http from 'node:http';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import { isOriginalHeroEdition } from './shared/originalHeroEdition.ts';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import express, { type Request, type Response, type NextFunction } from 'express';

const brotliCompressAsync = promisify(zlib.brotliCompress);
import compression from 'compression';
import { appPage, registerSite } from './src/site/routes.ts';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import {
  clearSessionCookie,
  extractRequestSessionToken,
  hashClientIp,
  hashPassword,
  issueSessionToken,
  requireAuthMiddleware,
  setSessionCookie,
  verifyGoogleFirebaseIdToken,
  verifyPassword,
  verifySessionToken,
  type AuthenticatedRequest,
} from './src/server/auth.ts';
import {
  getCachedLeaderboard,
  getCachedLeaderboardEncoded,
  isRealHumanPlayerAccount,
  liveOpsStore,
  type ServerUserAccount,
} from './src/server/store.ts';
import {
  applyFriendReferralCode,
  attachPayPalOrderMetadata,
  claimAccountLevelMilestoneForUser,
  claimActivityChest,
  claimAdReward,
  claimBountyPassTier,
  claimDailyBountyContractForUser,
  claimDailyLoginReward,
  claimInviteEvent,
  claimLiveOpsMilestonesForUser,
  claimQuestReward,
  claimReferralMilestoneReward,
  claimStoryIslandClearForUser,
  claimVipDailyDiamonds,
  createPaymentOrder,
  ensureMasterAdminAccount,
  equipPet,
  equipShip,
  feedPet,
  fulfillPaymentOrder,
  fulfillVietQrWebhookTransfer,
  MASTER_ADMIN_DEFAULT_USERNAME,
  MASTER_ADMIN_EMAIL,
  purchaseShopItem,
  rollRandomSHero,
  serializeClientProfile,
  settleMatchForPlayer,
  unlockPet,
  unlockPremiumBountyPass,
  unlockRuneRing,
  unlockShip,
  updateLoadoutAndShowcase,
  upgradeCharacterMastery,
  upgradeRune,
  upgradeShip,
  verifyOrReportVietQrOrder,
  type PetUnlockMethod,
} from './src/server/services.ts';
import { buySeaOffer, claimBountyRoad, claimComeback, claimSeaTrack, pickFirstMate } from './src/server/seaService.ts';
import { pickSpinHero, spinHeroesFor } from './src/server/spinService.ts';
import { claimRankChests } from './src/server/rankChestService.ts';
import {
  capturePayPalRemoteOrder,
  createPayPalRemoteOrder,
  getPayPalPublicConfig,
  isPayPalServerConfigured,
  verifyPayPalWebhookSignature,
} from './src/server/paypal.ts';
import {
  attachRealtimeHub,
  getRealtimePressure,
  getRealtimeHubTelemetry,
  createSquadRoomForUser,
  getAllOnlineAuthenticatedUids,
  getOnlineMetrics,
  getSquadRoomMaxMembers,
  getSquadRoomStateByCode,
  getSquadRoomStateForUser,
  getUserPresenceSnapshot,
  hasRunningMatch,
  joinSquadRoomForUser,
  leaveSquadRoomForUser,
  sendRoomInviteToUser,
  sendSquadRoomShipChatForUser,
  startSquadRoomQueueForUser,
  voteSquadRoomShipForUser,
} from './src/server/rooms.ts';
import { getRecentSuspiciousReports } from './src/server/matchAuthority.ts';
import {
  getFlaggedAntiCheatAccounts,
  getRecentCombatAuditLog,
} from './src/server/combatValidator.ts';
import {
  adminApproveOrder,
  authenticateAdminPortalLogin,
  createOrUpdateGiftcode,
  deleteAdminPromo,
  deleteAdminUserAccount,
  deleteGiftcode,
  getActiveAdminPromos,
  getAdminDashboardOverview,
  grantRewardsToUser,
  issueAdminToken,
  listAdminUsers,
  purgeNonRealAdminData,
  recordHttpVisit,
  recordMarketingConversion,
  redeemGiftcodeForUser,
  requireAdminAuth,
  upsertAdminPromo,
} from './src/server/adminService.ts';
import { isKnownHeroId } from './src/server/heroMastery.ts';
import { getBestRank, getMasteryBoard, getRankBoard } from './src/server/playerBoards.ts';
import {
  acceptFriendRequest,
  addOrRequestFriend,
  declineFriendRequest,
  getFriendsHubData,
  getPlayerProfileDossier,
  recordMatchHistoryForUser,
  removeFriendLink,
  searchPlayers,
  setPlayerFavoriteHeroes,
  updatePlayerAvatar,
} from './src/server/socialProfileService.ts';
import {
  avatarUpdateBodySchema,
  claimBountyContractBodySchema,
  claimIslandClearBodySchema,
  claimLevelMilestoneBodySchema,
  claimMilestoneBodySchema,
  loginBodySchema,
  parseBodyWithZod,
  paymentOrderBodySchema,
  purchaseItemBodySchema,
  registerBodySchema,
} from './src/server/validationSchemas.ts';
import {
  ALL_FIGHTER_IDS,
  FIGHTER_CATALOG,
  type FighterId,
} from './shared/economyCatalog.ts';
import { INITIAL_BOUNTY_ELO, type BountyRankTier } from './shared/combatConstants.ts';
import {
  clampShipLevel,
  DEFAULT_STARTER_SHIP_ID,
  isValidShipId,
} from './shared/shipsCatalog.ts';
import type {
  FriendPresenceStatus,
  OnlineQueueMode,
  RoomInvitePayload,
  SocialCaptainEntry,
} from './shared/protocol.ts';

const cliPortArg = process.argv.find((arg) => arg.startsWith('--port='));
const IS_PRODUCTION =
  process.env.NODE_ENV === 'production' || process.argv.includes('--prod');
const PORT =
  (cliPortArg ? Number(cliPortArg.split('=')[1]) : 0) || Number(process.env.PORT) || 3000;

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.set('etag', false);

// Security headers (CSP, HSTS, nosniff, DNS prefetch control, SAMEORIGIN frameguard, hide X-Powered-By)
// P0-5: Strict Content-Security-Policy allowing 'self', WebGL2/Rapier/Draco WASM, blob:/data: textures,
// PayPal Checkout, VietQR / SePay, Cloudflare CDN/Insights, and Firebase/Google Auth.
const ASSET_CDN_ORIGIN = (() => {
  const raw = process.env.VITE_ASSET_CDN_BASE?.trim() ?? '';
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
})();

// Only operator-configured origins can be pinged and included in matchmaking.
const matchRegions: Record<string, string> = Object.create(null);
try {
  for (const [name, value] of Object.entries(JSON.parse(process.env.GRANDLINE_REGIONS || '{}'))) {
    if (!/^[a-z0-9-]{2,32}$/.test(name) || typeof value !== 'string') continue;
    try {
      const u = new URL(value);
      if ((u.protocol === 'https:' || (u.protocol === 'http:' && ['localhost','127.0.0.1'].includes(u.hostname))) &&
          u.pathname === '/' && !u.username && !u.password && !u.search && !u.hash) matchRegions[name] = u.origin;
    } catch { continue; }
  }
} catch { console.warn('Invalid GRANDLINE_REGIONS'); }
const matchmakingEnabled = openMatchEnabled() && Object.keys(matchRegions).length > 0;

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          "'unsafe-inline'",
          "'wasm-unsafe-eval'",
          'blob:',
          'https://www.paypal.com',
          'https://www.sandbox.paypal.com',
          'https://*.paypalobjects.com',
          'https://static.cloudflareinsights.com',
          'https://apis.google.com',
          'https://*.firebaseapp.com',
        ],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
        imgSrc: [
          "'self'",
          'data:',
          'blob:',
          'https://img.vietqr.io',
          'https://*.sepay.vn',
          'https://*.paypal.com',
          'https://*.paypalobjects.com',
          'https://*.googleusercontent.com',
          'https://*.cloudflare.com',
          ...(ASSET_CDN_ORIGIN ? [ASSET_CDN_ORIGIN] : []),
        ],
        connectSrc: [
          ...Object.values(matchRegions),
          "'self'",
          'blob:',
          'data:',
          'ws:',
          'wss:',
          'https://*.paypal.com',
          'https://api-m.paypal.com',
          'https://api-m.sandbox.paypal.com',
          'https://*.sepay.vn',
          'https://img.vietqr.io',
          'https://cloudflareinsights.com',
          'https://*.cloudflareinsights.com',
          'https://*.googleapis.com',
          'https://*.firebaseio.com',
          'https://*.firebaseapp.com',
          'https://identitytoolkit.googleapis.com',
          'https://securetoken.googleapis.com',
          ...(ASSET_CDN_ORIGIN ? [ASSET_CDN_ORIGIN] : []),
        ],
        workerSrc: ["'self'", 'blob:'],
        childSrc: [
          "'self'",
          'blob:',
          'https://*.paypal.com',
          'https://*.firebaseapp.com',
          'https://accounts.google.com',
        ],
        frameSrc: [
          "'self'",
          'https://*.paypal.com',
          'https://*.firebaseapp.com',
          'https://accounts.google.com',
        ],
        mediaSrc: ["'self'", 'blob:', 'data:', ...(ASSET_CDN_ORIGIN ? [ASSET_CDN_ORIGIN] : [])],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'", 'https://*.paypal.com'],
      },
    },
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  })
);

const OFFICIAL_PRIMARY_DOMAIN = 'grandbattleground.online';
const LEGACY_REDIRECT_DOMAINS: ReadonlySet<string> = new Set([
  'www.grandbattleground.online',
  'onepiece.voxadub.indevs.in',
  'grandlineduel.voxadub.indevs.in',
]);

app.use((req: Request, res: Response, next) => {
  if (req.path === '/api/health') {
    next();
    return;
  }
  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, '');
  if (LEGACY_REDIRECT_DOMAINS.has(rawHost) && (req.method === 'GET' || req.method === 'HEAD')) {
    res.redirect(301, `https://${OFFICIAL_PRIMARY_DOMAIN}${req.originalUrl}`);
    return;
  }
  next();
});

// Response compression (gzip/deflate/br) for JS/CSS bundles, JSON APIs, specs & WASM (skip already-compressed GLB/images)
function shouldCompressResponse(req: Request, res: Response): boolean {
  if (req.headers['x-no-compression']) {
    return false;
  }
  if (req.path === '/ws' || req.path === '/api/leaderboard' || req.headers.upgrade) {
    return false;
  }

  const lowerPath = req.path.toLowerCase();
  if (
    lowerPath.endsWith('.glb') ||
    lowerPath.endsWith('.jpg') ||
    lowerPath.endsWith('.jpeg') ||
    lowerPath.endsWith('.webp') ||
    lowerPath.endsWith('.png')
  ) {
    return false;
  }

  const rawContentType = res.getHeader('Content-Type');
  const contentType = Array.isArray(rawContentType)
    ? rawContentType.join(';').toLowerCase()
    : typeof rawContentType === 'string'
      ? rawContentType.toLowerCase()
      : '';

  if (
    contentType.includes('text/event-stream') ||
    contentType.includes('model/gltf-binary') ||
    contentType.includes('image/jpeg') ||
    contentType.includes('image/webp') ||
    contentType.includes('image/png')
  ) {
    return false;
  }

  return compression.filter(req, res);
}

app.use(
  compression({
    threshold: 1024,
    level: 4, // ~2.5x faster CPU compression than level 6 with near-identical wire size — minimizes API & JS TTFB
    filter: shouldCompressResponse,
  })
);

// High-throughput browser & CDN edge caching for heavy 3D .glb models, portraits, audio, draco & specs
const STATIC_ASSET_CACHE_HEADER = 'public, max-age=604800, stale-while-revalidate=2592000';
const VERSIONED_IMMUTABLE_ASSET_CACHE_HEADER = 'public, max-age=31536000, immutable';
const SPECS_CACHE_HEADER = 'public, max-age=60';
const HTML_NO_CACHE_HEADER = 'no-cache, no-store, must-revalidate';
const SPA_ENTRY_PATHS = new Set([
  '/',
  '/index.html',
  '/play',
  '/welcome',
  '/home',
  '/admin',
  '/login',
  '/register',
  '/auth',
  '/guide',
  '/guides',
  '/how-to-play',
  '/controls',
  '/ranked-guide',
  '/privacy',
  '/privacy-policy',
  '/terms',
  '/terms-of-service',
  '/fair-play',
  '/anti-cheat',
  '/refund',
  '/refund-policy',
  '/payment-policy',
  '/faq',
  '/support',
]);

function hasVersionQueryParam(req: Request): boolean {
  const v = req.query?.v;
  if (typeof v === 'string') return v.trim().length > 0;
  if (Array.isArray(v)) return v.length > 0;
  return false;
}

function resolveStaticAssetCacheHeader(isVersioned: boolean): string {
  return isVersioned ? VERSIONED_IMMUTABLE_ASSET_CACHE_HEADER : STATIC_ASSET_CACHE_HEADER;
}

// Bounded RAM LRU cache for hot .glb models, 2D portraits & /draco/* binaries (zero disk I/O + zero stat syscalls on repeat hits!)
const MAX_GLB_CACHE_BYTES = 136 * 1024 * 1024;
const MAX_SINGLE_CACHED_BINARY_BYTES = 8 * 1024 * 1024;
const BINARY_STAT_TTL_MS = 30_000;

interface BinaryCacheEntry {
  buf: Buffer;
  mtimeMs: number;
  size: number;
  etag: string;
  contentType: string;
  checkedAtMs: number;
}

const binaryAssetLruCache = new Map<string, BinaryCacheEntry>();
let binaryAssetCacheBytes = 0;
let binaryCacheHits = 0;
let binaryCacheMisses = 0;

function resolveCachedBinaryContentType(lowerPath: string): string {
  if (lowerPath.endsWith('.glb')) return 'model/gltf-binary';
  if (lowerPath.endsWith('.jpg') || lowerPath.endsWith('.jpeg')) return 'image/jpeg';
  if (lowerPath.endsWith('.webp')) return 'image/webp';
  if (lowerPath.endsWith('.png')) return 'image/png';
  if (lowerPath.endsWith('.wasm')) return 'application/wasm';
  if (lowerPath.endsWith('.js') || lowerPath.endsWith('.mjs')) {
    return 'application/javascript; charset=utf-8';
  }
  return 'application/octet-stream';
}

function isCacheableBinaryAssetPath(lowerPath: string): boolean {
  return (
    (lowerPath.startsWith('/models/') && lowerPath.endsWith('.glb')) ||
    (lowerPath.startsWith('/assets/portraits') &&
      (lowerPath.endsWith('.jpg') ||
        lowerPath.endsWith('.jpeg') ||
        lowerPath.endsWith('.webp') ||
        lowerPath.endsWith('.png'))) ||
    lowerPath.startsWith('/draco/')
  );
}

function matchesIfNoneMatch(headerValue: string | undefined, etag: string): boolean {
  if (!headerValue) return false;
  const trimmed = headerValue.trim();
  if (!trimmed) return false;
  if (trimmed === '*') return true;
  const normalizedTarget = etag.startsWith('W/') ? etag.slice(2) : etag;
  return trimmed.split(',').some((candidate) => {
    const token = candidate.trim();
    const normalizedCandidate = token.startsWith('W/') ? token.slice(2) : token;
    return normalizedCandidate === normalizedTarget;
  });
}

function setBinaryAssetLruEntry(cacheKey: string, entry: BinaryCacheEntry): void {
  const existing = binaryAssetLruCache.get(cacheKey);
  if (existing) {
    binaryAssetLruCache.delete(cacheKey);
    binaryAssetCacheBytes = Math.max(0, binaryAssetCacheBytes - existing.size);
  }
  while (
    binaryAssetCacheBytes + entry.size > MAX_GLB_CACHE_BYTES &&
    binaryAssetLruCache.size > 0
  ) {
    const oldestKey = binaryAssetLruCache.keys().next().value;
    if (oldestKey === undefined) break;
    const oldest = binaryAssetLruCache.get(oldestKey);
    binaryAssetLruCache.delete(oldestKey);
    if (oldest) {
      binaryAssetCacheBytes = Math.max(0, binaryAssetCacheBytes - oldest.size);
    }
  }
  binaryAssetLruCache.set(cacheKey, entry);
  binaryAssetCacheBytes += entry.size;
}

// Coalesce a burst for one model, including TTL revalidation. Unrelated cold
// misses above the budget use express.static streaming instead of buffering.
const binaryReads = new Map<string, Promise<BinaryCacheEntry | undefined>>();
let joinedBinaryReads = 0;
async function readBinaryAsset(absPath: string, lowerPath: string): Promise<BinaryCacheEntry | undefined> {
  const stat = await fsPromises.stat(absPath);
  if (!stat.isFile() || stat.size > MAX_SINGLE_CACHED_BINARY_BYTES) return;
  const cached = binaryAssetLruCache.get(absPath);
  if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
    binaryCacheHits++;
    cached.checkedAtMs = Date.now();
    binaryAssetLruCache.delete(absPath);
    binaryAssetLruCache.set(absPath, cached);
    return cached;
  }
  binaryCacheMisses++;
  const buf = await fsPromises.readFile(absPath);
  if (buf.byteLength !== stat.size) return;
  const entry = {
    buf, mtimeMs: stat.mtimeMs, size: buf.byteLength,
    etag: `W/"${buf.byteLength.toString(16)}-${Math.trunc(stat.mtimeMs).toString(16)}"`,
    contentType: resolveCachedBinaryContentType(lowerPath),
    checkedAtMs: Date.now(),
  };
  setBinaryAssetLruEntry(absPath, entry);
  return entry;
}

function createBinaryAssetLruMiddleware(rootDir: string) {
  const resolvedRoot = path.resolve(rootDir);
  const rootPrefix = resolvedRoot.endsWith(path.sep) ? resolvedRoot : `${resolvedRoot}${path.sep}`;

  return (req: Request, res: Response, next: NextFunction): void => {
    if ((req.method !== 'GET' && req.method !== 'HEAD') || req.headers.range) {
      next();
      return;
    }

    let decodedPath: string;
    try {
      decodedPath = decodeURIComponent(req.path);
    } catch {
      next();
      return;
    }
    if (!decodedPath || decodedPath.includes('\0')) {
      next();
      return;
    }

    const lowerPath = decodedPath.toLowerCase();
    if (!isCacheableBinaryAssetPath(lowerPath)) {
      next();
      return;
    }

    const absPath = path.resolve(resolvedRoot, decodedPath.slice(1));
    if (!absPath.startsWith(rootPrefix)) {
      next();
      return;
    }

    void (async () => {
      const nowMs = Date.now();
      let entry = binaryAssetLruCache.get(absPath);

      // Fast path: serve directly from RAM with ZERO filesystem stat() syscall within 30s TTL
      if (entry && nowMs - entry.checkedAtMs < BINARY_STAT_TTL_MS) {
        binaryCacheHits += 1;
        binaryAssetLruCache.delete(absPath);
        binaryAssetLruCache.set(absPath, entry);
      } else {
        let pending = binaryReads.get(absPath);
        if (pending) joinedBinaryReads++;
        else {
          if (binaryReads.size >= 12) return next();
          pending = readBinaryAsset(absPath, lowerPath)
            .catch(() => undefined)
            .finally(() => binaryReads.delete(absPath));
          binaryReads.set(absPath, pending);
        }
        entry = await pending;
        if (res.destroyed) return;
        if (!entry) return next();
      }

      const cacheControl = resolveStaticAssetCacheHeader(hasVersionQueryParam(req));
      res.setHeader('Cache-Control', cacheControl);
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('ETag', entry.etag);
      res.setHeader('Accept-Ranges', 'bytes');

      const ifNoneMatch =
        typeof req.headers['if-none-match'] === 'string'
          ? req.headers['if-none-match']
          : undefined;
      if (matchesIfNoneMatch(ifNoneMatch, entry.etag)) {
        res.status(304).end();
        return;
      }

      res.setHeader('Content-Type', entry.contentType);
      res.setHeader('Content-Length', entry.size);
      res.status(200);
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      res.end(entry.buf);
    })().catch(next);
  };
}

function applyStaticAssetCacheHeaders(req: Request, res: Response): void {
  const urlPath = req.path;
  const cleanPath =
    urlPath.length > 1 && urlPath.endsWith('/') ? urlPath.slice(0, -1) : urlPath;
  if (
    urlPath.startsWith('/models/') ||
    urlPath.startsWith('/assets/') ||
    urlPath.startsWith('/audio/') ||
    urlPath.startsWith('/draco/')
  ) {
    const isVersioned = hasVersionQueryParam(req);
    res.locals.isVersionedAsset = isVersioned;
    res.setHeader('Cache-Control', resolveStaticAssetCacheHeader(isVersioned));
  } else if (urlPath.startsWith('/specs/')) {
    res.setHeader('Cache-Control', SPECS_CACHE_HEADER);
  } else if (SPA_ENTRY_PATHS.has(cleanPath)) {
    res.setHeader('Cache-Control', HTML_NO_CACHE_HEADER);
  }
}

app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.method === 'GET' || req.method === 'HEAD') {
    applyStaticAssetCacheHeaders(req, res);
  }
  next();
});

const standardJsonParser = express.json({ limit: '128kb' });
const avatarJsonParser = express.json({ limit: '640kb' });
app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.path === '/api/profile/avatar') {
    avatarJsonParser(req, res, (err) => {
      if (err) {
        res.status(400).json({
          ok: false,
          error: 'Ảnh đại diện vượt quá dung lượng cho phép (tối đa ~400KB). Vui lòng chọn ảnh nhỏ hơn.',
        });
        return;
      }
      next();
    });
    return;
  }
  standardJsonParser(req, res, next);
});

// Zero-blocking visitor, funnel & UTM marketing attribution telemetry
app.use((req: Request, _res: Response, next: NextFunction) => {
  try {
    recordHttpVisit(req);
  } catch {
    // Telemetry never blocks live HTTP traffic
  }
  next();
});

// Bounded, Periodic-Sweep Tiered API Rate Limiter (1,000+ CCU shared-NAT safe, capped <= 10,000 entries)
const MAX_RATE_BUCKETS = 10_000;
const RATE_WINDOW_MS = 60_000;
const GENERAL_API_MAX_PER_MIN = 300;
const SENSITIVE_API_MAX_PER_MIN = 45;

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function pruneRateBuckets(nowMs: number, forceCap = false): void {
  for (const [k, entry] of rateBuckets) {
    if (nowMs > entry.resetAt) {
      rateBuckets.delete(k);
    }
  }
  if (forceCap && rateBuckets.size >= MAX_RATE_BUCKETS) {
    const overflow = rateBuckets.size - MAX_RATE_BUCKETS + 256;
    let removed = 0;
    for (const k of rateBuckets.keys()) {
      rateBuckets.delete(k);
      removed += 1;
      if (removed >= overflow) break;
    }
  }
}

setInterval(() => {
  pruneRateBuckets(Date.now(), false);
}, RATE_WINDOW_MS).unref();

function consumeRateBucket(key: string, limit: number, nowMs: number): boolean {
  const existing = rateBuckets.get(key);
  if (!existing || nowMs > existing.resetAt) {
    if (rateBuckets.size >= MAX_RATE_BUCKETS) {
      pruneRateBuckets(nowMs, true);
    }
    rateBuckets.set(key, { count: 1, resetAt: nowMs + RATE_WINDOW_MS });
    return true;
  }
  existing.count += 1;
  return existing.count <= limit;
}

function apiRateLimiter(req: Request, res: Response, next: NextFunction): void {
  const subPath = req.path;
  if (
    subPath === '/health' ||
    (req.method === 'GET' &&
      (subPath === '/landing-stats' ||
        subPath === '/leaderboard' ||
        subPath === '/liveops/active-promos')) ||
    subPath.startsWith('/webhooks/')
  ) {
    next();
    return;
  }

  const now = Date.now();
  const ipKey = hashClientIp(req);

  const isSensitiveMutation =
    req.method === 'POST' && subPath === '/admin/login';

  if (isSensitiveMutation && !consumeRateBucket(`s:${ipKey}`, SENSITIVE_API_MAX_PER_MIN, now)) {
    res.status(429).json({ error: 'Thao tác xác thực/tạo đơn quá nhanh, vui lòng thử lại sau giây lát.' });
    return;
  }

  // Scope authenticated traffic by session/admin token tail so 100+ players behind shared school/carrier NATs never collide
  const adminHdr = typeof req.headers['x-admin-token'] === 'string' ? req.headers['x-admin-token'].trim() : '';
  const sessionToken = extractRequestSessionToken(req) || adminHdr;
  const actorScope = sessionToken ? `${ipKey}:${sessionToken.slice(-12)}` : ipKey;
  if (!consumeRateBucket(`g:${actorScope}`, GENERAL_API_MAX_PER_MIN, now)) {
    res.status(429).json({ error: 'Thao tác quá nhanh, vui lòng thử lại sau giây lát.' });
    return;
  }

  next();
}

app.use('/api', apiRateLimiter);

// Route-scoped express-rate-limit guards keyed on real client IP via `trust proxy: 1` (Cloudflare Tunnel safe)
const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Quá nhiều yêu cầu đăng nhập/đăng ký. Vui lòng thử lại sau ít phút.',
  },
});

const paymentRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Quá nhiều yêu cầu thanh toán trong thời gian ngắn. Vui lòng thử lại sau ít phút.',
  },
});

const avatarRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    error: 'Bạn cập nhật ảnh đại diện quá nhanh. Vui lòng thử lại sau ít phút.',
  },
});

// Only paths to this same authoritative hub. Country hints can select a key,
// never supply an endpoint. No extra request on the login critical path.
const gatewayRoutes = new Map<string, string>();
try {
  for (const [key, urls] of Object.entries(JSON.parse(process.env.GRANDLINE_WS_ROUTES || '{}'))) {
    if (!/^(?:[A-Z]{2}|\*)$/.test(key) || !Array.isArray(urls)) continue;
    const valid = new Set<string>();
    for (const value of urls) {
      if (typeof value !== 'string' || value.length > 300) continue;
      try {
        const u = new URL(value);
        if (u.protocol === 'wss:' && !u.username && !u.password && u.pathname === '/ws' &&
          !u.hash && !u.search && !u.href.includes(',')) valid.add(u.href);
      } catch { continue; }
      if (valid.size === 2) break;
    }
    if (valid.size) gatewayRoutes.set(key, [...valid].join(','));
  }
} catch { console.warn('Invalid GRANDLINE_WS_ROUTES, using default route'); }
if (gatewayRoutes.size) app.use('/api/auth', (req, res, next) => {
  const routes = gatewayRoutes.get(req.get('cf-ipcountry')?.toUpperCase() ?? '') ?? gatewayRoutes.get('*');
  if (routes) res.setHeader('X-Grandline-Routes', routes);
  next();
});

app.use(['/api/auth/login', '/api/auth/register'], authRateLimiter);
app.use('/api/payments', paymentRateLimiter);
app.use('/api/profile/avatar', avatarRateLimiter);

let cachedHealthMemoryMb = 0;
let cachedHealthMemoryExpiresAt = 0;

app.get('/api/health', (_req: Request, res: Response) => {
  const nowMs = Date.now();
  if (nowMs >= cachedHealthMemoryExpiresAt) {
    cachedHealthMemoryMb =
      Math.round((process.memoryUsage().rss / (1024 * 1024)) * 10) / 10;
    cachedHealthMemoryExpiresAt = nowMs + 1_000;
  }
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    uptimeSec: Math.floor(process.uptime()),
    memoryMb: cachedHealthMemoryMb,
    online: getOnlineMetrics(),
  });
});

// ---- Multi-region matchmaking (Agones + Open Match). Inert unless OPEN_MATCH_FRONTEND_URL is set. ----
// Tiny CORS-open ping target: browsers time this against every region before queueing.
app.get('/api/region-ping', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  const metrics = getOnlineMetrics();
  const pressure = getRealtimePressure();
  if (metrics.connectedSockets >= pressure.socketLimit * 0.95 || pressure.reducedRate) {
    return res.status(503).json({ ready: false });
  }
  res.json({ region: process.env.GRANDLINE_REGION || 'local', t: Date.now() });
});

// Live native 5v5 routes, independent from the optional Open Match staging API.
const regionalNodes = matchNodes().map(({ region, url }) => ({ region, url }));
app.get('/api/regions', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    mode: '5v5',
    home: { region: process.env.GRANDLINE_REGION || 'home', url: '/ws' },
    candidates: regionalNodes,
  });
});

app.get('/api/mm/regions', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.json({ enabled: matchmakingEnabled, regions: matchRegions });
});

interface TicketOwner {
  uid: string;
  createdAt: number;
  nextPoll: number;
  lookup?: Promise<string | null>;
}
const mmTicketOwners = new Map<string, TicketOwner>();
const ticketByUid = new Map<string, Promise<string>>();
function forgetTicket(id: string, owner: TicketOwner) {
  if (mmTicketOwners.get(id) !== owner) return;
  mmTicketOwners.delete(id);
  ticketByUid.delete(owner.uid);
}
setInterval(() => {
  const cutoff = Date.now() - 10 * 60_000;
  // Insertion order is creation order. Bound cleanup traffic after a disconnect burst.
  let budget = 16;
  for (const [id, owner] of mmTicketOwners) {
    if (owner.createdAt >= cutoff || budget-- <= 0) break;
    forgetTicket(id, owner);
    void deleteTicket(id);
  }
}, 1000).unref();

app.post('/api/mm/ticket', requireAuthMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  if (!matchmakingEnabled) return res.status(503).json({ error: 'multi-region matchmaking disabled' });
  const latencies = sanitizeRegionLatencies((req.body as { latencies?: unknown } | undefined)?.latencies);
  for (const key of Object.keys(latencies)) if (!matchRegions[key]) delete latencies[key];
  if (!Object.keys(latencies).length) return res.status(400).json({ error: 'known region latencies required' });
  const uid = req.authUser!.uid;
  let pending = ticketByUid.get(uid);
  if (!pending) {
    pending = createTicket(uid, latencies).then(id => {
      mmTicketOwners.set(id, { uid, createdAt: Date.now(), nextPoll: 0 });
      return id;
    });
    ticketByUid.set(uid, pending);
  }
  try {
    res.json({ ticketId: await pending });
  } catch {
    if (ticketByUid.get(uid) === pending) ticketByUid.delete(uid);
    res.status(502).json({ error: 'matchmaker unavailable' });
  }
});

app.get('/api/mm/ticket/:id', requireAuthMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);
  const owner = mmTicketOwners.get(id);
  if (!owner || owner.uid !== req.authUser!.uid) return res.status(404).json({ error: 'not found' });
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (!owner.lookup || Date.now() >= owner.nextPoll) {
      owner.nextPoll = Infinity;
      owner.lookup = getAssignment(id).then(connection => {
        if (!connection) owner.nextPoll = Date.now() + 500;
        return connection;
      });
    }
    const connection = await owner.lookup;
    res.json({ assigned: Boolean(connection), connection });
  } catch (error) {
    if (error instanceof Error && error.message === 'ticket not found') {
      forgetTicket(id, owner);
      return res.status(404).json({error:'not found'});
    }
    owner.nextPoll = Date.now() + 1000;
    res.status(502).json({ error: 'matchmaker unavailable' });
  }
});

app.delete('/api/mm/ticket/:id', requireAuthMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);
  const owner = mmTicketOwners.get(id);
  if (!owner || owner.uid !== req.authUser!.uid) return res.status(404).json({ error: 'not found' });
  forgetTicket(id, owner);
  await deleteTicket(id);
  res.json({ ok: true });
});

// Lightweight live 1,000–3,000 CCU performance telemetry endpoint
let lastLoopCheckMs = Date.now();
let smoothedEventLoopLagMs = 0;
setInterval(() => {
  const now = Date.now();
  const lag = Math.max(0, now - lastLoopCheckMs - 1_000);
  smoothedEventLoopLagMs = Math.round((smoothedEventLoopLagMs * 0.7 + lag * 0.3) * 10) / 10;
  lastLoopCheckMs = now;
}, 1_000).unref();

app.get('/api/perf/metrics', (_req: Request, res: Response) => {
  const mem = process.memoryUsage();
  const totalBinaryReqs = binaryCacheHits + binaryCacheMisses;
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    uptimeSec: Math.floor(process.uptime()),
    eventLoopLagMs: smoothedEventLoopLagMs,
    region: process.env.GRANDLINE_REGION || 'local',
    realtime: { ...getRealtimeHubTelemetry(), ...getRealtimePressure() },
    regional5v5: { regions: regionalNodes.map(n => n.region), ...regionCounters },
    memoryRssMb: Math.round((mem.rss / (1024 * 1024)) * 10) / 10,
    heapUsedMb: Math.round((mem.heapUsed / (1024 * 1024)) * 10) / 10,
    binaryLru: {
      entries: binaryAssetLruCache.size,
      inFlight: binaryReads.size,
      coalesced: joinedBinaryReads,
      usedMb: Math.round((binaryAssetCacheBytes / (1024 * 1024)) * 10) / 10,
      maxMb: Math.round(MAX_GLB_CACHE_BYTES / (1024 * 1024)),
      hits: binaryCacheHits,
      misses: binaryCacheMisses,
      hitRatePct:
        totalBinaryReqs > 0 ? Math.round((binaryCacheHits / totalBinaryReqs) * 1000) / 10 : 100,
    },
    online: getOnlineMetrics(),
  });
});

// Zero-overhead 3s in-memory cached live portal stats for 1,000+ CCU Official Landing Page
const OFFICIAL_PORTAL_DOMAINS = [OFFICIAL_PRIMARY_DOMAIN] as const;
const LANDING_STATS_CACHE_TTL_MS = 3_000;

interface LandingStatsPayload {
  ok: true;
  domain: string;
  officialDomains: readonly string[];
  online: ReturnType<typeof getOnlineMetrics>;
  totalPirates: number;
  totalFighters: number;
  startingBounty: number;
  topPirates: Array<{
    username: string;
    bountyElo: number;
    rankTier: BountyRankTier;
    wins: number;
    showcaseFighterId: FighterId;
    /** Best saved rank, in ladder RP */
    rankRp: number;
  }>;
  serverStatus: 'ONLINE_60FPS';
  maxCapacityCcu: number;
}

let cachedLandingStats: LandingStatsPayload | null = null;
let cachedLandingStatsExpiresAt = 0;

function getCachedLandingStats(): LandingStatsPayload {
  const nowMs = Date.now();
  if (cachedLandingStats && nowMs < cachedLandingStatsExpiresAt) {
    return cachedLandingStats;
  }

  const totalPirates = liveOpsStore.getUserCount();

  const { users } = liveOpsStore.getSnapshot();
  const topPirates = getCachedLeaderboard(5).map((entry) => ({
    username: entry.username,
    bountyElo: entry.bountyElo,
    rankTier: entry.rankTier,
    wins: entry.wins,
    showcaseFighterId: entry.showcaseFighterId,
    rankRp: users[entry.uid] ? getBestRank(users[entry.uid]).rp : 0,
  }));

  cachedLandingStats = {
    ok: true,
    domain: OFFICIAL_PRIMARY_DOMAIN,
    officialDomains: OFFICIAL_PORTAL_DOMAINS,
    online: getOnlineMetrics(),
    totalPirates,
    totalFighters: ALL_FIGHTER_IDS.length,
    startingBounty: INITIAL_BOUNTY_ELO,
    topPirates,
    serverStatus: 'ONLINE_60FPS',
    maxCapacityCcu: 1500,
  };
  cachedLandingStatsExpiresAt = nowMs + LANDING_STATS_CACHE_TTL_MS;
  return cachedLandingStats;
}

function resolveOfficialRequestDomain(_req: Request): string {
  return OFFICIAL_PRIMARY_DOMAIN;
}

app.get('/api/landing-stats', (req: Request, res: Response) => {
  const baseStats = getCachedLandingStats();
  const activeDomain = resolveOfficialRequestDomain(req);
  res.setHeader('Cache-Control', 'public, max-age=3, stale-while-revalidate=5');
  res.setHeader('Vary', 'Host');
  res.json(
    activeDomain === OFFICIAL_PRIMARY_DOMAIN
      ? baseStats
      : { ...baseStats, domain: activeDomain }
  );
});

// ==================== AUTH ROUTES (Browse-First Guest + Email/Password + Google Link) ====================

app.post('/api/auth/guest', async (req: Request, res: Response) => {
  try {
    const ipHash = hashClientIp(req);
    const referralCode =
      typeof req.body?.referralCode === 'string' ? req.body.referralCode.slice(0, 16) : undefined;
    const desiredName =
      typeof req.body?.username === 'string'
        ? req.body.username.trim().replace(/[<>]/g, '').slice(0, 22)
        : '';

    const reqToken = extractRequestSessionToken(req);
    if (reqToken) {
      const existingSession = verifySessionToken(reqToken);
      if (existingSession) {
        const existingUser = liveOpsStore.getSnapshot().users[existingSession.uid];
        if (existingUser) {
          if (
            existingUser.isAdmin ||
            existingUser.email?.trim().toLowerCase() === MASTER_ADMIN_EMAIL
          ) {
            const needsAdminHydration =
              !existingUser.isAdmin ||
              (existingUser.ownedFighters?.length ?? 0) < ALL_FIGHTER_IDS.length ||
              Object.keys(existingUser.loadouts ?? {}).length < ALL_FIGHTER_IDS.length;
            const syncedAdmin = needsAdminHydration
              ? await ensureMasterAdminAccount()
              : existingUser;
            const refreshedAdminSession = issueSessionToken(syncedAdmin.uid);
            setSessionCookie(req, res, refreshedAdminSession);
            res.json({
              token: refreshedAdminSession,
              adminToken: issueAdminToken(),
              profile: serializeClientProfile(syncedAdmin),
            });
            return;
          }
          const refreshedToken = issueSessionToken(existingUser.uid);
          setSessionCookie(req, res, refreshedToken);
          res.json({
            token: refreshedToken,
            profile: serializeClientProfile(existingUser),
          });
          return;
        }
      }
    }

    const uid = `cap_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
    const tag = crypto.randomInt(1000, 9999);
    const username = desiredName.length >= 2 ? desiredName : `ThuyenTruong_${tag}`;

    const user = await liveOpsStore.runAtomic(() =>
      liveOpsStore.createNewUser({
        uid,
        username,
        ipHash,
        isGuest: true,
        referralCodeInput: referralCode,
      })
    );

    const token = issueSessionToken(user.uid);
    setSessionCookie(req, res, token);
    res.json({
      token,
      profile: serializeClientProfile(user),
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Lỗi khởi tạo tài khoản.' });
  }
});

app.post('/api/auth/register', async (req: Request, res: Response) => {
  try {
    const parsed = parseBodyWithZod(
      registerBodySchema,
      req.body,
      'Thông tin đăng ký tài khoản không hợp lệ.'
    );
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const { email: rawEmail, username: rawUsername, password, referralCode } = parsed.data;

    let currentGuestUid: string | null = null;
    const reqToken = extractRequestSessionToken(req);
    if (reqToken) {
      const session = verifySessionToken(reqToken);
      if (session) currentGuestUid = session.uid;
    }

    const ipHash = hashClientIp(req);
    const { hash, salt } = hashPassword(password);

    const account = await liveOpsStore.runAtomic((db) => {
      if (db.emailIndex[rawEmail] && db.users[db.emailIndex[rawEmail]]) {
        throw new Error('Email này đã được đăng ký. Vui lòng chuyển sang tab Đăng Nhập!');
      }

      // O(1) duplicate username check among registered (non-guest) captains
      const existingByName = liveOpsStore.findRegisteredUserByUsername(rawUsername);
      if (existingByName && existingByName.uid !== currentGuestUid) {
        throw new Error('Danh xưng Thuyền Trưởng này đã có người sử dụng.');
      }

      // Upgrade active Guest account in-place so 100% of Gold, Diamonds, Heroes, Runes & Skins carry over!
      if (currentGuestUid && db.users[currentGuestUid] && db.users[currentGuestUid].isGuest) {
        const guest = db.users[currentGuestUid];
        guest.isGuest = false;
        guest.email = rawEmail;
        guest.username = rawUsername;
        guest.passwordHash = hash;
        guest.passwordSalt = salt;
        guest.diamonds += 150; // +150 KC account security bonus!
        guest.updatedAt = new Date().toISOString();
        db.emailIndex[rawEmail] = guest.uid;
        liveOpsStore.indexUser(guest);
        return guest;
      }

      const uid = `pir_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
      const fresh = liveOpsStore.createNewUser({
        uid,
        username: rawUsername,
        email: rawEmail,
        passwordHash: hash,
        passwordSalt: salt,
        ipHash,
        isGuest: false,
        referralCodeInput: referralCode,
      });
      fresh.diamonds += 150;
      return fresh;
    });

    const token = issueSessionToken(account.uid);
    setSessionCookie(req, res, token);
    recordMarketingConversion(req, Boolean(referralCode));
    res.json({
      token,
      profile: serializeClientProfile(account),
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Đăng ký tài khoản thất bại.' });
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    const parsed = parseBodyWithZod(
      loginBodySchema,
      req.body,
      'Vui lòng nhập Email / Tên Thuyền Trưởng và Mật khẩu.'
    );
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const { identifier, password } = parsed.data;

    const idLower = identifier.toLowerCase();
    const isMasterIdentifier =
      idLower === MASTER_ADMIN_EMAIL ||
      idLower === MASTER_ADMIN_DEFAULT_USERNAME.toLowerCase();

    let db = liveOpsStore.getSnapshot();
    let targetUser = db.emailIndex[idLower] ? db.users[db.emailIndex[idLower]] : undefined;
    if (!targetUser) {
      targetUser = liveOpsStore.findRegisteredUserByUsername(idLower);
    }

    if (!targetUser && isMasterIdentifier) {
      targetUser = await ensureMasterAdminAccount();
      db = liveOpsStore.getSnapshot();
    }

    if (
      !targetUser ||
      !targetUser.passwordHash ||
      !targetUser.passwordSalt ||
      !verifyPassword(password, targetUser.passwordHash, targetUser.passwordSalt)
    ) {
      res.status(401).json({ error: 'Thông tin đăng nhập hoặc mật khẩu không chính xác.' });
      return;
    }

    const isMasterOrAdmin =
      Boolean(targetUser.isAdmin) ||
      targetUser.email?.trim().toLowerCase() === MASTER_ADMIN_EMAIL;

    if (!isMasterOrAdmin && (targetUser as ServerUserAccount & { isSuspended?: boolean }).isSuspended) {
      res.status(403).json({ error: 'Tài khoản này hiện đang tạm khóa bởi Quản Trị Viên.' });
      return;
    }

    if (isMasterOrAdmin && targetUser.email?.trim().toLowerCase() === MASTER_ADMIN_EMAIL) {
      const needsAdminHydration =
        !targetUser.isAdmin ||
        (targetUser.ownedFighters?.length ?? 0) < ALL_FIGHTER_IDS.length ||
        Object.keys(targetUser.loadouts ?? {}).length < ALL_FIGHTER_IDS.length;
      if (needsAdminHydration) {
        targetUser = await ensureMasterAdminAccount();
      } else {
        targetUser.updatedAt = new Date().toISOString();
      }
    } else {
      await liveOpsStore.runAtomic((state) => {
        const u = state.users[targetUser!.uid];
        if (u) u.updatedAt = new Date().toISOString();
      });
    }

    const token = issueSessionToken(targetUser.uid);
    setSessionCookie(req, res, token);
    res.json({
      token,
      ...(isMasterOrAdmin ? { adminToken: issueAdminToken() } : {}),
      profile: serializeClientProfile(targetUser),
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Đăng nhập thất bại.' });
  }
});

app.post('/api/auth/logout', async (req: Request, res: Response) => {
  try {
    clearSessionCookie(res);
    const ipHash = hashClientIp(req);
    const uid = `cap_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
    const tag = crypto.randomInt(1000, 9999);
    const guest = await liveOpsStore.runAtomic(() =>
      liveOpsStore.createNewUser({
        uid,
        username: `ThuyenTruong_${tag}`,
        ipHash,
        isGuest: true,
      })
    );
    const token = issueSessionToken(guest.uid);
    setSessionCookie(req, res, token);
    res.json({
      token,
      profile: serializeClientProfile(guest),
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Lỗi đăng xuất.' });
  }
});

app.post('/api/auth/google-link', async (req: Request, res: Response) => {
  try {
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken : '';
    if (!idToken) {
      res.status(400).json({ error: 'Thiếu mã xác thực Google.' });
      return;
    }

    const verified = await verifyGoogleFirebaseIdToken(idToken);
    if (!verified) {
      res.status(401).json({ error: 'Không thể xác thực tài khoản Google.' });
      return;
    }

    // Check if caller currently has an active Guest token
    let currentGuestUid: string | null = null;
    const reqToken = extractRequestSessionToken(req);
    if (reqToken) {
      const session = verifySessionToken(reqToken);
      if (session) currentGuestUid = session.uid;
    }

    const ipHash = hashClientIp(req);
    const referralCode =
      typeof req.body?.referralCode === 'string' ? req.body.referralCode.slice(0, 16) : undefined;

    const existingLinkedUid = liveOpsStore.getSnapshot().firebaseUidIndex[verified.firebaseUid];
    const existingLinkedUser = existingLinkedUid
      ? liveOpsStore.getSnapshot().users[existingLinkedUid]
      : undefined;
    if (existingLinkedUser?.isSuspended && !existingLinkedUser.isAdmin) {
      res.status(403).json({ error: 'Tài khoản này hiện đang tạm khóa bởi Quản Trị Viên.' });
      return;
    }

    const account = await liveOpsStore.runAtomic((db) => {
      const linkedUid = db.firebaseUidIndex[verified.firebaseUid];
      if (linkedUid && db.users[linkedUid]) {
        const existing = db.users[linkedUid];
        existing.isGuest = false;
        existing.email = verified.email;
        existing.updatedAt = new Date().toISOString();
        db.emailIndex[verified.email.toLowerCase()] = existing.uid;
        liveOpsStore.indexUser(existing);
        return existing;
      }

      // Upgrade active Guest account in-place so 100% of Gold, Diamonds, Bounty & Skins are preserved!
      if (currentGuestUid && db.users[currentGuestUid] && db.users[currentGuestUid].isGuest) {
        const guest = db.users[currentGuestUid];
        guest.isGuest = false;
        guest.firebaseUid = verified.firebaseUid;
        guest.email = verified.email;
        if (guest.username.startsWith('ThuyenTruong_')) {
          guest.username = verified.displayName;
        }
        // Bonus +150 Diamonds for securing account!
        guest.diamonds += 150;
        guest.updatedAt = new Date().toISOString();
        db.firebaseUidIndex[verified.firebaseUid] = guest.uid;
        db.emailIndex[verified.email.toLowerCase()] = guest.uid;
        liveOpsStore.indexUser(guest);
        return guest;
      }

      return liveOpsStore.createNewUser({
        uid: verified.firebaseUid,
        firebaseUid: verified.firebaseUid,
        email: verified.email,
        username: verified.displayName,
        ipHash,
        isGuest: false,
        referralCodeInput: referralCode,
      });
    });

    const token = issueSessionToken(account.uid);
    setSessionCookie(req, res, token);
    recordMarketingConversion(req, Boolean(referralCode));
    res.json({
      token,
      profile: serializeClientProfile(account),
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Lỗi liên kết Google.' });
  }
});

// ==================== PROTECTED PROFILE, ECONOMY & LIVE-OPS ROUTES ====================

app.get(
  ['/api/profile', '/api/profile/me', '/api/liveops/profile'],
  requireAuthMiddleware,
  (req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ profile: serializeClientProfile(req.authUser!) });
  }
);

app.post(
  '/api/profile/avatar',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const parsed = parseBodyWithZod(
        avatarUpdateBodySchema,
        req.body,
        'Dữ liệu cập nhật ảnh đại diện không hợp lệ.'
      );
      if (!parsed.ok) {
        res.status(400).json({ ok: false, error: parsed.error });
        return;
      }

      const showcaseFighterId =
        parsed.data.showcaseFighterId !== undefined
          ? parsed.data.showcaseFighterId
          : parsed.data.fighterId;

      const result = await updatePlayerAvatar(req.authUser!.uid, {
        showcaseFighterId,
        customAvatarUrl: parsed.data.customAvatarUrl,
        avatarFrameId: parsed.data.avatarFrameId,
        profileBannerTheme: parsed.data.profileBannerTheme,
        profileBio: parsed.data.profileBio,
      });

      res.json({
        ok: true,
        showcaseFighterId: result.showcaseFighterId,
        customAvatarUrl: result.customAvatarUrl,
        avatarFrameId: result.avatarFrameId,
        profileBannerTheme: result.profileBannerTheme,
        profileBio: result.profileBio,
        profile: serializeClientProfile(result.user),
      });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể cập nhật ảnh đại diện.',
      });
    }
  }
);

app.get('/api/onboarding/ip-status', (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const ipHash = hashClientIp(req);
  const snap = liveOpsStore.getSnapshot();
  const rec = snap.onboardingSeenIps?.[ipHash];
  res.json({
    ok: true,
    isFirstTimeIp: !rec,
    seenScopes: rec?.seenScopes ?? [],
    botClearedBuckets: rec?.botClearedBuckets ?? [],
  });
});

app.post('/api/onboarding/ip-ack', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const ipHash = hashClientIp(req);
  const rawScope = typeof req.body?.scope === 'string' ? req.body.scope.trim().slice(0, 32) : '';
  const rawBucket =
    typeof req.body?.botBucket === 'string' ? req.body.botBucket.trim().slice(0, 16) : '';
  const allowedScopes = new Set([
    'LOBBY',
    'RANKED',
    'MODES',
    'FIGHTERS',
    'COMBAT_1V1',
    'COMBAT_2V2',
    'COMBAT_3V3',
  ]);
  const allowedBuckets = new Set(['1v1', '2v2', '3v3']);

  const record = await liveOpsStore.runAtomic((db) => {
    if (!db.onboardingSeenIps) {
      db.onboardingSeenIps = {};
    }
    const existing = db.onboardingSeenIps[ipHash] ?? {
      firstSeenAtMs: Date.now(),
      seenScopes: [],
      botClearedBuckets: [],
    };
    if (rawScope && allowedScopes.has(rawScope) && !existing.seenScopes.includes(rawScope)) {
      existing.seenScopes.push(rawScope);
    }
    if (rawBucket && allowedBuckets.has(rawBucket)) {
      if (!existing.botClearedBuckets) existing.botClearedBuckets = [];
      if (!existing.botClearedBuckets.includes(rawBucket)) {
        existing.botClearedBuckets.push(rawBucket);
      }
    }
    db.onboardingSeenIps[ipHash] = existing;
    return existing;
  });

  res.json({
    ok: true,
    isFirstTimeIp: false,
    seenScopes: record.seenScopes,
    botClearedBuckets: record.botClearedBuckets ?? [],
  });
});

app.get('/api/leaderboard', (req: Request, res: Response) => {
  const rawLimit = req.query.limit !== undefined ? Number(req.query.limit) : 100;
  const limit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(200, Math.trunc(rawLimit)))
    : 100;
  const { jsonBuf, gzip, etag } = getCachedLeaderboardEncoded(limit);

  res.setHeader('Cache-Control', 'public, max-age=2, stale-while-revalidate=5');
  res.setHeader('ETag', etag);
  res.setHeader('Vary', 'Accept-Encoding');

  const ifNoneMatch = req.headers['if-none-match'];
  if (typeof ifNoneMatch === 'string' && ifNoneMatch.includes(etag)) {
    res.status(304).end();
    return;
  }

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const acceptEncoding = req.headers['accept-encoding'];
  const acceptsGzip =
    typeof acceptEncoding === 'string' &&
    acceptEncoding.includes('gzip') &&
    !req.headers['x-no-compression'];

  if (acceptsGzip) {
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Content-Length', gzip.length);
    res.end(gzip);
    return;
  }

  res.setHeader('Content-Length', jsonBuf.length);
  res.end(jsonBuf);
});

// Rank board (its 50 places are "Hải Thần") and mastery board of one hero. Built from saved accounts, cached for
// a few seconds in playerBoards.ts.
const BOARD_CACHE_CONTROL = 'public, max-age=5, stale-while-revalidate=15';

app.get('/api/leaderboards/rank', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', BOARD_CACHE_CONTROL);
  res.json(getRankBoard());
});

app.get('/api/leaderboards/mastery', (req: Request, res: Response) => {
  const heroId = typeof req.query.hero === 'string' ? req.query.hero : '';
  if (!isKnownHeroId(heroId)) {
    res.status(400).json({ error: 'Không tìm thấy tướng này.' });
    return;
  }
  res.setHeader('Cache-Control', BOARD_CACHE_CONTROL);
  res.json(getMasteryBoard(heroId as FighterId));
});

// ==================== SOCIAL FRIENDS, PRESENCE & REAL-TIME ROOM INVITES ====================

type UserWithFriends = ServerUserAccount & { friendUids?: string[] };

const VALID_ONLINE_QUEUE_MODES: readonly OnlineQueueMode[] = [
  'RANKED_1V1',
  'RANKED_3V3',
  'COOP_BOSS_RAID',
  'TREASURE_RUSH_2V2',
];

const SEED_OFFLINE_LABELS_VI: readonly string[] = [
  'Hoạt động 8 phút trước',
  'Hoạt động 22 phút trước',
  'Hoạt động 47 phút trước',
  'Hoạt động 2 giờ trước',
  'Hoạt động 5 giờ trước',
  'Hoạt động hôm qua',
];

function getUserFriendUids(user: ServerUserAccount | undefined): string[] {
  if (!user) return [];
  const raw = (user as UserWithFriends).friendUids;
  if (!Array.isArray(raw)) return [];
  return raw.filter((id): id is string => typeof id === 'string' && id.trim().length > 0);
}

function addMutualFriendUid(user: ServerUserAccount, friendUid: string): void {
  const rec = user as UserWithFriends;
  const current = Array.isArray(rec.friendUids)
    ? rec.friendUids.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
    : [];
  if (!current.includes(friendUid)) {
    current.unshift(friendUid);
    if (current.length > 200) {
      current.length = 200;
    }
    rec.friendUids = current;
  }
}

function formatLastSeenLabelVi(
  user: ServerUserAccount,
  presence: FriendPresenceStatus,
  roomCode: string | null,
  nowMs: number
): string {
  switch (presence) {
    case 'ONLINE_LOBBY':
      return 'Đang online tại Đại Sảnh';
    case 'ONLINE_QUEUE':
      return 'Đang ghép trận Đấu Hạng';
    case 'ONLINE_ROOM':
      return roomCode ? `Đang mở phòng #${roomCode}` : 'Đang lập đội trong phòng';
    case 'ONLINE_MATCH':
      return 'Đang giao chiến trực tuyến';
    case 'OFFLINE':
    default: {
      if (user.ipHash === 'seed') {
        let hash = 0;
        for (let i = 0; i < user.uid.length; i++) {
          hash = (hash * 31 + user.uid.charCodeAt(i)) >>> 0;
        }
        return SEED_OFFLINE_LABELS_VI[hash % SEED_OFFLINE_LABELS_VI.length];
      }
      const updatedMs = Date.parse(user.updatedAt || user.createdAt || '');
      if (!Number.isFinite(updatedMs)) {
        return 'Ngoại tuyến · Có thể gửi lời mời';
      }
      const diffMin = Math.max(1, Math.floor((nowMs - updatedMs) / 60_000));
      if (diffMin < 3) return 'Vừa ngoại tuyến';
      if (diffMin < 60) return `Hoạt động ${diffMin} phút trước`;
      const diffHours = Math.floor(diffMin / 60);
      if (diffHours < 24) return `Hoạt động ${diffHours} giờ trước`;
      const diffDays = Math.min(30, Math.floor(diffHours / 24));
      return `Hoạt động ${diffDays} ngày trước`;
    }
  }
}

function toSocialCaptainEntry(
  user: ServerUserAccount,
  opts: { isFriend: boolean; isCrewmate: boolean; nowMs: number }
): SocialCaptainEntry {
  const { presence, roomCode } = getUserPresenceSnapshot(user.uid);
  const isVip = user.vipExpiresAtMs > opts.nowMs;
  const equippedShipId = isValidShipId(user.equippedShipId)
    ? user.equippedShipId
    : DEFAULT_STARTER_SHIP_ID;
  const equippedShipLevel = clampShipLevel(user.shipLevels?.[equippedShipId] ?? 1);
  return {
    uid: user.uid,
    username: user.username,
    bountyElo: user.bountyElo,
    rankTier: user.rankTier,
    wins: user.wins,
    showcaseFighterId: user.showcaseFighterId,
    showcaseSkinId: user.showcaseSkinId || 'skin_default',
    customAvatarUrl: user.customAvatarUrl ?? null,
    equippedShipId,
    equippedShipLevel,
    isVip,
    isFriend: opts.isFriend,
    isCrewmate: opts.isCrewmate,
    presence,
    roomCode,
    lastSeenLabelVi: formatLastSeenLabelVi(user, presence, roomCode, opts.nowMs),
  };
}

function buildSocialCaptainsList(callerUser: ServerUserAccount | undefined): SocialCaptainEntry[] {
  const nowMs = Date.now();
  const db = liveOpsStore.getSnapshot();
  const callerUid = callerUser?.uid ?? null;

  const friendSet = new Set<string>(getUserFriendUids(callerUser));
  const crewmateSet = new Set<string>();

  if (
    callerUser?.referredByUid &&
    callerUser.referredByUid !== callerUid &&
    db.users[callerUser.referredByUid]
  ) {
    crewmateSet.add(callerUser.referredByUid);
  }

  const registeredOrActivePool: ServerUserAccount[] = [];
  for (const uid in db.users) {
    const u = db.users[uid];
    if (!u || u.uid === callerUid) continue;
    if (callerUid && u.referredByUid === callerUid) {
      crewmateSet.add(u.uid);
    }
    if (isRealHumanPlayerAccount(u)) {
      registeredOrActivePool.push(u);
    }
  }

  const candidateUids = new Set<string>();
  for (const fUid of friendSet) {
    if (fUid !== callerUid && db.users[fUid]) {
      candidateUids.add(fUid);
    }
  }
  for (const cUid of crewmateSet) {
    if (cUid !== callerUid && db.users[cUid]) {
      candidateUids.add(cUid);
    }
  }

  const onlineUids = getAllOnlineAuthenticatedUids();
  for (let i = 0; i < onlineUids.length && candidateUids.size < 48; i++) {
    const oUid = onlineUids[i];
    if (oUid !== callerUid && db.users[oUid]) {
      candidateUids.add(oUid);
    }
  }

  registeredOrActivePool.sort((a, b) => {
    const regDiff = Number(!b.isGuest) - Number(!a.isGuest);
    if (regDiff !== 0) return regDiff;
    return b.bountyElo - a.bountyElo;
  });

  let addedServerCaptains = 0;
  for (let i = 0; i < registeredOrActivePool.length && addedServerCaptains < 12; i++) {
    const candidate = registeredOrActivePool[i];
    if (!candidateUids.has(candidate.uid)) {
      candidateUids.add(candidate.uid);
      addedServerCaptains += 1;
    }
  }

  const list: SocialCaptainEntry[] = [];
  for (const uid of candidateUids) {
    const target = db.users[uid];
    if (!target || target.uid === callerUid) continue;
    list.push(
      toSocialCaptainEntry(target, {
        isFriend: friendSet.has(uid),
        isCrewmate: crewmateSet.has(uid),
        nowMs,
      })
    );
  }

  list.sort((a, b) => {
    const aOnline = a.presence !== 'OFFLINE' ? 1 : 0;
    const bOnline = b.presence !== 'OFFLINE' ? 1 : 0;
    if (bOnline !== aOnline) return bOnline - aOnline;

    const aRel = (a.isFriend ? 2 : 0) + (a.isCrewmate ? 1 : 0);
    const bRel = (b.isFriend ? 2 : 0) + (b.isCrewmate ? 1 : 0);
    if (bRel !== aRel) return bRel - aRel;

    return b.bountyElo - a.bountyElo;
  });

  return list;
}

app.get('/api/social/friends', (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  let callerUser: ServerUserAccount | undefined;
  const reqToken = extractRequestSessionToken(req);
  if (reqToken) {
    const session = verifySessionToken(reqToken);
    if (session) {
      callerUser = liveOpsStore.getSnapshot().users[session.uid];
    }
  }
  const friends = buildSocialCaptainsList(callerUser);
  res.json({ ok: true, friends, captains: friends });
});

app.post(
  '/api/social/friends/add',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const rawQuery = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
      const cleanQuery = rawQuery.replace(/^[@#]+/, '').trim();
      if (cleanQuery.length < 2 || cleanQuery.length > 64) {
        res.status(400).json({
          error: 'Vui lòng nhập UID, Tên Thuyền Trưởng hoặc Mã Đồng Đội (tối thiểu 2 ký tự).',
        });
        return;
      }

      const caller = req.authUser!;
      const db = liveOpsStore.getSnapshot();

      let targetUser: ServerUserAccount | undefined =
        db.users[rawQuery] ??
        db.users[cleanQuery] ??
        liveOpsStore.getUserByReferralCode(cleanQuery) ??
        liveOpsStore.findRegisteredUserByUsername(cleanQuery);

      if (!targetUser) {
        const lowerQuery = cleanQuery.toLowerCase();
        for (const u of Object.values(db.users)) {
          if (u.username.trim().toLowerCase() === lowerQuery) {
            targetUser = u;
            break;
          }
        }
      }

      if (!targetUser) {
        res.status(404).json({
          error: 'Không tìm thấy Thuyền Trưởng khớp với UID, Tên hoặc Mã Mời này.',
        });
        return;
      }

      if (targetUser.uid === caller.uid) {
        res.status(400).json({ error: 'Bạn không thể tự kết bạn với chính mình.' });
        return;
      }

      const result = addOrRequestFriend(caller.uid, cleanQuery, false);
      const refreshedCaller = liveOpsStore.getSnapshot().users[caller.uid] ?? caller;
      const refreshedTarget = liveOpsStore.getSnapshot().users[targetUser.uid] ?? targetUser;
      const nowMs = Date.now();
      const isCrewmate =
        refreshedTarget.referredByUid === refreshedCaller.uid ||
        refreshedCaller.referredByUid === refreshedTarget.uid;

      const addedCaptain = toSocialCaptainEntry(refreshedTarget, {
        isFriend: result.friendshipStatus === 'FRIEND',
        isCrewmate,
        nowMs,
      });
      const friends = buildSocialCaptainsList(refreshedCaller);

      res.json({
        ok: true,
        action: result.action,
        status: result.status,
        friendshipStatus: result.friendshipStatus,
        message: result.message,
        messageVi: result.messageVi,
        addedCaptain,
        friends,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Không thể thêm bạn bè lúc này.',
      });
    }
  }
);

app.post(
  '/api/social/invite-room',
  requireAuthMiddleware,
  (req: AuthenticatedRequest, res: Response) => {
    try {
      const targetUid =
        typeof req.body?.targetUid === 'string' ? req.body.targetUid.trim().slice(0, 64) : '';
      const roomCode =
        typeof req.body?.roomCode === 'string'
          ? req.body.roomCode.trim().toUpperCase()
          : '';
      const rawMode = req.body?.mode as OnlineQueueMode | undefined;
      const mode: OnlineQueueMode =
        rawMode && VALID_ONLINE_QUEUE_MODES.includes(rawMode) ? rawMode : 'RANKED_1V1';

      if (!targetUid || !/^[A-Z0-9]{3,12}$/.test(roomCode)) {
        res.status(400).json({ error: 'Thông tin mời vào phòng không hợp lệ.' });
        return;
      }

      const caller = req.authUser!;
      const invite: RoomInvitePayload = {
        inviteId: `inv_${crypto.randomUUID().slice(0, 10)}`,
        fromUid: caller.uid,
        fromUsername: caller.username,
        fromFighterId: caller.showcaseFighterId,
        fromBountyElo: caller.bountyElo,
        fromRankTier: caller.rankTier,
        roomCode,
        mode,
        sentAtMs: Date.now(),
      };

      const { deliveredOnline } = sendRoomInviteToUser(targetUid, invite);
      res.json({
        ok: true,
        deliveredOnline,
        maxMembers: getSquadRoomMaxMembers(mode),
        room: getSquadRoomStateByCode(roomCode),
        shareUrl: `/play?room=${roomCode}`,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Không thể gửi lời mời vào phòng.',
      });
    }
  }
);

// ==================== WAITING-SEAT SQUAD ROOM & AUTO-FILL MATCHMAKING API ====================

app.get(
  ['/api/ranked/squad-room', '/api/social/squad-room'],
  requireAuthMiddleware,
  (req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const room = getSquadRoomStateForUser(req.authUser!.uid);
    res.json({ ok: true, room });
  }
);

app.post(
  ['/api/ranked/squad-room/create', '/api/social/squad-room/create'],
  requireAuthMiddleware,
  (req: AuthenticatedRequest, res: Response) => {
    try {
      const rawMode = (req.body?.mode ?? req.body?.queueMode) as OnlineQueueMode | undefined;
      const mode: OnlineQueueMode =
        rawMode && VALID_ONLINE_QUEUE_MODES.includes(rawMode) ? rawMode : 'RANKED_1V1';
      const fighterId =
        typeof req.body?.fighterId === 'string' &&
        (ALL_FIGHTER_IDS as readonly string[]).includes(req.body.fighterId)
          ? (req.body.fighterId as FighterId)
          : undefined;
      const skinId = typeof req.body?.skinId === 'string' ? req.body.skinId : undefined;
      const squadIds =
        Array.isArray(req.body?.squadIds) && req.body.squadIds.length === 3
          ? (req.body.squadIds as [FighterId, FighterId, FighterId])
          : undefined;

      const room = createSquadRoomForUser(req.authUser!.uid, {
        mode,
        fighterId,
        squadIds,
        skinId,
      });
      res.json({ ok: true, room });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể tạo phòng chờ lúc này.',
      });
    }
  }
);

app.post(
  ['/api/ranked/squad-room/join', '/api/social/squad-room/join'],
  requireAuthMiddleware,
  (req: AuthenticatedRequest, res: Response) => {
    try {
      const roomCode = String(req.body?.roomCode ?? req.body?.code ?? '')
        .trim()
        .toUpperCase();
      if (!/^[A-Z0-9]{3,12}$/.test(roomCode)) {
        res.status(400).json({ ok: false, error: 'Mã phòng không hợp lệ.' });
        return;
      }
      const fighterId =
        typeof req.body?.fighterId === 'string' &&
        (ALL_FIGHTER_IDS as readonly string[]).includes(req.body.fighterId)
          ? (req.body.fighterId as FighterId)
          : undefined;
      const skinId = typeof req.body?.skinId === 'string' ? req.body.skinId : undefined;
      const squadIds =
        Array.isArray(req.body?.squadIds) && req.body.squadIds.length === 3
          ? (req.body.squadIds as [FighterId, FighterId, FighterId])
          : undefined;

      const room = joinSquadRoomForUser(req.authUser!.uid, roomCode, {
        fighterId,
        squadIds,
        skinId,
      });
      res.json({ ok: true, room });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể tham gia phòng chờ.',
      });
    }
  }
);

app.post(
  ['/api/ranked/squad-room/start', '/api/social/squad-room/start'],
  requireAuthMiddleware,
  (req: AuthenticatedRequest, res: Response) => {
    try {
      const roomCode =
        typeof req.body?.roomCode === 'string'
          ? req.body.roomCode.trim().toUpperCase()
          : undefined;
      const autoFill = Boolean(req.body?.autoFill);
      const room = startSquadRoomQueueForUser(req.authUser!.uid, { roomCode, autoFill });
      res.json({ ok: true, room });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Chưa thể xuất trận.',
      });
    }
  }
);

app.post(
  ['/api/ranked/squad-room/auto-fill', '/api/social/squad-room/auto-fill'],
  requireAuthMiddleware,
  (req: AuthenticatedRequest, res: Response) => {
    try {
      const roomCode =
        typeof req.body?.roomCode === 'string'
          ? req.body.roomCode.trim().toUpperCase()
          : undefined;
      const room = startSquadRoomQueueForUser(req.authUser!.uid, {
        roomCode,
        autoFill: true,
      });
      res.json({ ok: true, room });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể tự động tìm người còn lại.',
      });
    }
  }
);

app.post(
  ['/api/ranked/squad-room/vote-ship', '/api/social/squad-room/vote-ship'],
  requireAuthMiddleware,
  (req: AuthenticatedRequest, res: Response) => {
    try {
      const shipId = typeof req.body?.shipId === 'string' ? req.body.shipId.trim() : '';
      const roomCode =
        typeof req.body?.roomCode === 'string'
          ? req.body.roomCode.trim().toUpperCase()
          : undefined;
      if (!shipId) {
        res.status(400).json({ ok: false, error: 'Thiếu mã Chiến Hạm cần bầu chọn.' });
        return;
      }
      const room = voteSquadRoomShipForUser(req.authUser!.uid, shipId, roomCode);
      res.json({ ok: true, room });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể bầu chọn Chiến Hạm.',
      });
    }
  }
);

app.post(
  ['/api/ranked/squad-room/ship-chat', '/api/social/squad-room/ship-chat'],
  requireAuthMiddleware,
  (req: AuthenticatedRequest, res: Response) => {
    try {
      const text = typeof req.body?.text === 'string' ? req.body.text : '';
      const suggestedShipId =
        typeof req.body?.suggestedShipId === 'string' ? req.body.suggestedShipId : null;
      const roomCode =
        typeof req.body?.roomCode === 'string'
          ? req.body.roomCode.trim().toUpperCase()
          : undefined;
      const room = sendSquadRoomShipChatForUser(
        req.authUser!.uid,
        text,
        suggestedShipId,
        roomCode
      );
      res.json({ ok: true, room });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể gửi tin nhắn thảo luận Chiến Hạm.',
      });
    }
  }
);

app.post(
  ['/api/ranked/squad-room/leave', '/api/social/squad-room/leave'],
  requireAuthMiddleware,
  (req: AuthenticatedRequest, res: Response) => {
    const result = leaveSquadRoomForUser(req.authUser!.uid);
    res.json(result);
  }
);

// ==================== DEDICATED FRIENDS SEARCH HUB & PLAYER PROFILE DOSSIER API ====================

function resolveOptionalViewerUid(req: Request): string | null {
  const token = extractRequestSessionToken(req);
  if (!token) return null;
  const session = verifySessionToken(token);
  if (!session?.uid) return null;
  const user = liveOpsStore.getSnapshot().users[session.uid];
  return user ? user.uid : null;
}

app.get('/api/friends/hub', requireAuthMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const hub = getFriendsHubData(req.authUser!.uid);
    res.json({ ok: true, ...hub });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Không thể tải danh sách Bạn Bè.',
    });
  }
});

app.get('/api/friends/search', (req: Request, res: Response) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const viewerUid = resolveOptionalViewerUid(req);
    const results = searchPlayers(viewerUid, q);
    res.json({ ok: true, results });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Không thể tìm kiếm Hải Tặc lúc này.',
    });
  }
});

app.post('/api/friends/add', requireAuthMiddleware, (req: AuthenticatedRequest, res: Response) => {
  try {
    const target = typeof req.body?.target === 'string' ? req.body.target.trim() : '';
    if (!target) {
      res.status(400).json({ ok: false, error: 'Vui lòng nhập ID, Username hoặc Mã Mời Hải Tặc.' });
      return;
    }
    const result = addOrRequestFriend(req.authUser!.uid, target, false);
    res.json(result);
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Không tìm thấy Hải Tặc hoặc không thể kết bạn.',
    });
  }
});

app.post(
  '/api/friends/remove',
  requireAuthMiddleware,
  (req: AuthenticatedRequest, res: Response) => {
    try {
      const targetUid = typeof req.body?.targetUid === 'string' ? req.body.targetUid.trim() : '';
      if (!targetUid) {
        res.status(400).json({ ok: false, error: 'Thiếu UID đồng đội cần hủy kết bạn.' });
        return;
      }
      const result = removeFriendLink(req.authUser!.uid, targetUid);
      res.json(result);
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể hủy kết bạn lúc này.',
      });
    }
  }
);

app.post(
  '/api/friends/request/respond',
  requireAuthMiddleware,
  (req: AuthenticatedRequest, res: Response) => {
    try {
      const fromUid = typeof req.body?.fromUid === 'string' ? req.body.fromUid.trim() : '';
      const accept = req.body?.accept !== false;
      const result = accept
        ? acceptFriendRequest(req.authUser!.uid, fromUid)
        : declineFriendRequest(req.authUser!.uid, fromUid);
      res.json(result);
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể phản hồi lời mời kết bạn.',
      });
    }
  }
);

app.get('/api/profile/dossier/:target', (req: Request, res: Response) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const rawTarget = (req.params.target || '').trim();
    const viewerUid = resolveOptionalViewerUid(req);
    const resolvedTarget =
      !rawTarget || rawTarget.toLowerCase() === 'me' || rawTarget.toLowerCase() === 'self'
        ? (viewerUid ?? '')
        : rawTarget;
    const dossier = resolvedTarget ? getPlayerProfileDossier(viewerUid, resolvedTarget) : null;
    if (!dossier) {
      res.status(404).json({ ok: false, error: 'Không tìm thấy Hồ Sơ Hải Tặc này.' });
      return;
    }
    res.json({ ok: true, dossier });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Không thể tải Hồ Sơ Chiến Tích.',
    });
  }
});

app.post(
  '/api/profile/favorites',
  requireAuthMiddleware,
  (req: AuthenticatedRequest, res: Response) => {
    try {
      const fighterIds = Array.isArray(req.body?.fighterIds)
        ? req.body.fighterIds.filter((x: unknown): x is string => typeof x === 'string')
        : [];
      const dossier = setPlayerFavoriteHeroes(req.authUser!.uid, fighterIds);
      res.json({ ok: true, dossier });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể cập nhật Tướng Yêu Thích.',
      });
    }
  }
);

app.get('/api/sketchfab/download-url', async (req: Request, res: Response) => {
  const uid = typeof req.query.uid === 'string' ? req.query.uid.trim().toLowerCase() : '';
  if (!/^[a-f0-9]{32}$/.test(uid)) {
    res.status(400).json({ error: 'Invalid Sketchfab UID.' });
    return;
  }
  const apiToken = process.env.SKETCHFAB_API_TOKEN;
  if (!apiToken) {
    res.json({ glbUrl: null });
    return;
  }
  try {
    const upstream = await fetch(`https://api.sketchfab.com/v3/models/${uid}/download`, {
      headers: { Authorization: `Token ${apiToken}` },
    });
    if (!upstream.ok) {
      res.json({ glbUrl: null });
      return;
    }
    const meta = (await upstream.json()) as { glb?: { url?: string } };
    const glbUrl =
      typeof meta.glb?.url === 'string' && meta.glb.url.startsWith('https://')
        ? meta.glb.url
        : null;
    res.json({ glbUrl });
  } catch {
    res.json({ glbUrl: null });
  }
});

app.post(
  '/api/shop/purchase',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const parsed = parseBodyWithZod(
        purchaseItemBodySchema,
        req.body,
        'Thông tin mua vật phẩm không hợp lệ.'
      );
      if (!parsed.ok) {
        res.status(400).json({ error: parsed.error });
        return;
      }

      const { itemType, itemId, fighterId, currency } = parsed.data;
      const idempotencyKey = (
        parsed.data.idempotencyKey ??
        `shop_${req.authUser!.uid}_${itemType}_${itemId}_${crypto.randomUUID().slice(0, 8)}`
      ).slice(0, 80);

      const profile = await purchaseShopItem(req.authUser!.uid, {
        itemType,
        itemId,
        fighterId: fighterId as FighterId | undefined,
        currency,
        idempotencyKey,
      });
      res.json({ profile });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Giao dịch thất bại.' });
    }
  }
);

app.post(
  '/api/loadout/equip',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const profile = await updateLoadoutAndShowcase(req.authUser!.uid, req.body ?? {});
      liveOpsStore.indexUser(req.authUser!);
      res.json({ profile });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Không thể trang bị.' });
    }
  }
);

app.post(
  '/api/runes/upgrade',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { runeId, currency } = req.body ?? {};
      if (
        typeof runeId !== 'string' ||
        !runeId.trim() ||
        !['GOLD', 'DIAMONDS'].includes(currency)
      ) {
        res.status(400).json({ error: 'Thông tin nâng cấp ngọc không hợp lệ.' });
        return;
      }
      const result = await upgradeRune(req.authUser!.uid, runeId.trim(), currency);
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Không thể nâng cấp ngọc.',
      });
    }
  }
);

app.post(
  '/api/runes/unlock-ring',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { currency } = req.body ?? {};
      if (!['GOLD', 'DIAMONDS'].includes(currency)) {
        res.status(400).json({ error: 'Loại tiền tệ mở khóa vòng ngọc không hợp lệ.' });
        return;
      }
      const result = await unlockRuneRing(req.authUser!.uid, currency);
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Không thể mở khóa vòng ngọc.',
      });
    }
  }
);

app.post(
  '/api/mastery/upgrade',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { fighterId, currency } = req.body ?? {};
      if (
        typeof fighterId !== 'string' ||
        !fighterId.trim() ||
        !['GOLD', 'DIAMONDS'].includes(currency)
      ) {
        res.status(400).json({ error: 'Thông tin tinh luyện nhân vật không hợp lệ.' });
        return;
      }
      const result = await upgradeCharacterMastery(
        req.authUser!.uid,
        fighterId.trim() as FighterId,
        currency
      );
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Không thể nâng cấp Tinh Luyện.',
      });
    }
  }
);

app.post(
  '/api/pets/unlock',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { petId, method } = req.body ?? {};
      if (
        typeof petId !== 'string' ||
        !petId.trim() ||
        !['GOLD', 'DIAMONDS', 'EVENT', 'VIP'].includes(method)
      ) {
        res.status(400).json({ error: 'Thông tin mở khóa Thú Cưng không hợp lệ.' });
        return;
      }
      const result = await unlockPet(
        req.authUser!.uid,
        petId.trim(),
        method as PetUnlockMethod
      );
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Không thể mở khóa Thú Cưng.',
      });
    }
  }
);

app.post(
  '/api/pets/feed',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { petId, currency } = req.body ?? {};
      if (
        typeof petId !== 'string' ||
        !petId.trim() ||
        !['GOLD', 'DIAMONDS'].includes(currency)
      ) {
        res.status(400).json({ error: 'Thông tin cho ăn Thú Cưng không hợp lệ.' });
        return;
      }
      const result = await feedPet(req.authUser!.uid, petId.trim(), currency);
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Không thể cho Thú Cưng ăn.',
      });
    }
  }
);

app.post(
  '/api/pets/equip',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const rawPetId = req.body?.petId;
      if (rawPetId !== null && typeof rawPetId !== 'string') {
        res.status(400).json({ error: 'Thông tin trang bị Thú Cưng không hợp lệ.' });
        return;
      }
      const normalizedPetId =
        rawPetId === null ? null : rawPetId.trim().length > 0 ? rawPetId.trim() : null;
      const result = await equipPet(req.authUser!.uid, normalizedPetId);
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Không thể trang bị Thú Cưng.',
      });
    }
  }
);

// ==================== PIRATE SHIP HANGAR & UPGRADE ROUTES ====================

app.post(
  '/api/ships/unlock',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const rawShipId = typeof req.body?.shipId === 'string' ? req.body.shipId.trim() : '';
      const rawCurrency = req.body?.currency;
      const currency: 'GOLD' | 'DIAMONDS' | null =
        rawCurrency === undefined || rawCurrency === 'GOLD'
          ? 'GOLD'
          : rawCurrency === 'DIAMONDS'
            ? 'DIAMONDS'
            : null;

      if (!rawShipId || !currency) {
        res.status(400).json({ error: 'Thông tin mở khóa Chiến Hạm không hợp lệ.' });
        return;
      }

      const result = await unlockShip(req.authUser!.uid, rawShipId, currency);
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Không thể mở khóa Chiến Hạm.',
      });
    }
  }
);

app.post(
  '/api/ships/equip',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const rawShipId = typeof req.body?.shipId === 'string' ? req.body.shipId.trim() : '';
      if (!rawShipId) {
        res.status(400).json({ error: 'Thông tin trang bị Chiến Hạm không hợp lệ.' });
        return;
      }

      const result = await equipShip(req.authUser!.uid, rawShipId);
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Không thể trang bị Chiến Hạm.',
      });
    }
  }
);

app.post(
  '/api/ships/upgrade',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const rawShipId = typeof req.body?.shipId === 'string' ? req.body.shipId.trim() : '';
      if (!rawShipId) {
        res.status(400).json({ error: 'Thông tin cường hóa Chiến Hạm không hợp lệ.' });
        return;
      }

      const result = await upgradeShip(req.authUser!.uid, rawShipId);
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Không thể cường hóa Chiến Hạm.',
      });
    }
  }
);

app.post(
  '/api/login-reward/claim',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const result = await claimDailyLoginReward(req.authUser!.uid);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Không thể điểm danh.' });
    }
  }
);

app.post(
  '/api/quests/claim',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const questId = typeof req.body?.questId === 'string' ? req.body.questId : '';
      const result = await claimQuestReward(req.authUser!.uid, questId);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Không thể nhận nhiệm vụ.' });
    }
  }
);

app.post(
  '/api/quests/activity-chest',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const threshold = Number(req.body?.threshold);
      const profile = await claimActivityChest(req.authUser!.uid, threshold);
      res.json({ profile });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Không thể mở rương.' });
    }
  }
);

app.post(
  '/api/liveops/claim-milestone',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const parsed = parseBodyWithZod(
        claimMilestoneBodySchema,
        req.body,
        'Mã mốc sự kiện hoặc nhiệm vụ không hợp lệ.'
      );
      if (!parsed.ok) {
        res.status(400).json({ ok: false, error: parsed.error });
        return;
      }

      const result = await claimLiveOpsMilestonesForUser(
        req.authUser!.uid,
        parsed.data.milestoneIds
      );

      res.json(result);
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể nhận thưởng mốc sự kiện.',
      });
    }
  }
);

// ==================== EVENT OF THE WEEK & BOUNTY ROAD (shared/seaEvents.ts, src/server/seaService.ts) ====================

const seaActions: Record<string, (uid: string, id: string) => Promise<unknown>> = {
  track: (uid) => claimSeaTrack(uid),
  offer: (uid, id) => buySeaOffer(uid, id),
  mate: (uid, id) => pickFirstMate(uid, id),
  comeback: (uid) => claimComeback(uid),
  road: (uid) => claimBountyRoad(uid),
  spin: (uid, id) => spinHeroesFor(uid, id),
  'spin-pick': (uid, id) => pickSpinHero(uid, id),
  'rank-chests': (uid) => claimRankChests(uid),
};
app.post('/api/sea/:action', requireAuthMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const action = Object.hasOwn(seaActions, String(req.params.action)) ? seaActions[String(req.params.action)] : null;
  if (!action) {
    res.status(404).json({ error: 'Không tìm thấy phần thưởng này.' });
    return;
  }
  try {
    res.json(await action(req.authUser!.uid, typeof req.body?.id === 'string' ? req.body.id.slice(0, 40) : ''));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Không thể nhận thưởng.' });
  }
});

// ==================== ACCOUNT PROGRESSION ROUTES (LV.1..100, 8 ISLANDS & DAILY CONTRACTS) ====================

app.post(
  '/api/progression/claim-level-milestone',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const parsed = parseBodyWithZod(
        claimLevelMilestoneBodySchema,
        req.body,
        'Cấp độ mốc thưởng không hợp lệ.'
      );
      if (!parsed.ok) {
        res.status(400).json({ ok: false, error: parsed.error });
        return;
      }

      const result = await claimAccountLevelMilestoneForUser(
        req.authUser!.uid,
        parsed.data.level
      );
      res.json(result);
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể nhận rương mốc cấp độ.',
      });
    }
  }
);

app.post(
  '/api/progression/claim-island-clear',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const parsed = parseBodyWithZod(
        claimIslandClearBodySchema,
        req.body,
        'Chỉ số Đảo Cốt Truyện không hợp lệ (1–8).'
      );
      if (!parsed.ok) {
        res.status(400).json({ ok: false, error: parsed.error });
        return;
      }

      const result = await claimStoryIslandClearForUser(
        req.authUser!.uid,
        parsed.data.islandIndex
      );
      res.json(result);
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể nhận thưởng Phá Đảo.',
      });
    }
  }
);

app.post(
  '/api/progression/claim-bounty-contract',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const parsed = parseBodyWithZod(
        claimBountyContractBodySchema,
        req.body,
        'Mã Hợp Đồng Truy Nã không hợp lệ.'
      );
      if (!parsed.ok) {
        res.status(400).json({ ok: false, error: parsed.error });
        return;
      }

      const result = await claimDailyBountyContractForUser(
        req.authUser!.uid,
        parsed.data.contractId
      );
      res.json(result);
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể nhận thưởng Hợp Đồng Truy Nã.',
      });
    }
  }
);

app.post(
  '/api/vip/claim-daily',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const profile = await claimVipDailyDiamonds(req.authUser!.uid);
      res.json({ profile });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Không thể nhận quà VIP.' });
    }
  }
);

app.post(
  '/api/pass/unlock-premium',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const idempotencyKey =
        typeof req.body?.idempotencyKey === 'string'
          ? req.body.idempotencyKey.slice(0, 80)
          : `pass_${req.authUser!.uid}`;
      const profile = await unlockPremiumBountyPass(req.authUser!.uid, idempotencyKey);
      res.json({ profile });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Không thể mở Bounty Pass.' });
    }
  }
);

app.post(
  '/api/pass/claim-tier',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const tier = Number(req.body?.tier);
      const track = req.body?.track === 'PREMIUM' ? 'PREMIUM' : 'FREE';
      const profile = await claimBountyPassTier(req.authUser!.uid, tier, track);
      res.json({ profile });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Không thể nhận thưởng Pass.' });
    }
  }
);

app.post(
  '/api/referral/claim-milestone',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const count = Number(req.body?.count);
      const profile = await claimReferralMilestoneReward(req.authUser!.uid, count);
      res.json({ profile });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Chưa đủ điều kiện mốc.' });
    }
  }
);

app.post(
  '/api/referral/apply-code',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const code = typeof req.body?.code === 'string' ? req.body.code : '';
      const result = await applyFriendReferralCode(req.authUser!.uid, code);
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Không thể nhập mã đồng đội.',
      });
    }
  }
);

app.post(
  '/api/referral/claim-event',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const eventId = typeof req.body?.eventId === 'string' ? req.body.eventId.trim() : '';
      if (!eventId) {
        res.status(400).json({ error: 'Mã mốc sự kiện mời đồng đội không hợp lệ.' });
        return;
      }
      const result = await claimInviteEvent(req.authUser!.uid, eventId);
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Không thể nhận thưởng sự kiện mời bạn.',
      });
    }
  }
);

app.post(
  '/api/referral/roll-s-hero',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const result = await rollRandomSHero(req.authUser!.uid);
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Không thể quay Tướng Bậc S.',
      });
    }
  }
);

app.post(
  '/api/ads/claim-reward',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const placement =
        req.body?.placement === 'DOUBLE_MATCH_GOLD'
          ? 'DOUBLE_MATCH_GOLD'
          : 'DAILY_PIRATE_WHEEL';
      const result = await claimAdReward(req.authUser!.uid, placement);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Không thể nhận thưởng.' });
    }
  }
);

app.get('/api/payments/paypal-config', (_req: Request, res: Response) => {
  res.json(getPayPalPublicConfig());
});

app.post(
  '/api/payments/paypal/create-order',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const parsed = parseBodyWithZod(
        paymentOrderBodySchema,
        req.body,
        'Thiếu mã gói nạp hợp lệ.'
      );
      if (!parsed.ok) {
        res.status(400).json({ error: parsed.error });
        return;
      }
      const { packageId } = parsed.data;
      const created = await createPaymentOrder(req.authUser!.uid, packageId, 'PAYPAL');
      recordMarketingConversion(req, false);

      if (isPayPalServerConfigured()) {
        const remote = await createPayPalRemoteOrder({
          internalOrderId: created.order.orderId,
          packageName: created.pkg.name,
          amountUsd: created.pkg.priceUsd,
        });
        const updatedOrder =
          (await attachPayPalOrderMetadata(created.order.orderId, remote.paypalOrderId)) ??
          created.order;
        res.json({
          order: updatedOrder,
          packageName: created.pkg.name,
          paypalOrderId: remote.paypalOrderId,
          approveUrl: remote.approveUrl,
          livePayPalConfigured: true,
          sandboxAvailable: created.sandboxAvailable,
        });
        return;
      }

      res.json({
        order: created.order,
        packageName: created.pkg.name,
        paypalOrderId: null,
        approveUrl: null,
        livePayPalConfigured: false,
        sandboxAvailable: created.sandboxAvailable,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Không thể khởi tạo đơn PayPal.',
      });
    }
  }
);

app.post(
  '/api/payments/paypal/capture-order',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const orderId = typeof req.body?.orderId === 'string' ? req.body.orderId : '';
      const providedPayPalId =
        typeof req.body?.paypalOrderId === 'string' ? req.body.paypalOrderId.trim() : '';

      const order = liveOpsStore.getSnapshot().orders[orderId];
      if (!order || order.uid !== req.authUser!.uid || order.provider !== 'PAYPAL') {
        res.status(404).json({ error: 'Không tìm thấy đơn thanh toán PayPal của bạn.' });
        return;
      }

      // If this order was created against PayPal REST API v2, verify & capture on PayPal!
      if (order.paypalOrderId) {
        if (providedPayPalId && providedPayPalId !== order.paypalOrderId) {
          res.status(400).json({ error: 'Mã đơn PayPal không khớp.' });
          return;
        }
        const captured = await capturePayPalRemoteOrder({
          paypalOrderId: order.paypalOrderId,
          expectedUsd: order.amountUsd,
        });
        const result = await fulfillPaymentOrder(order.orderId, 'PAYPAL', captured.captureId);
        res.json(result);
        return;
      }

      // P0-5: NEVER credit diamonds from unverified client callback on production!
      if (IS_PRODUCTION || process.env.DEV_SANDBOX_PAYMENTS !== 'true') {
        res.status(403).json({
          error: 'Đơn PayPal chưa được xác thực từ máy chủ PayPal.',
        });
        return;
      }
      const result = await fulfillPaymentOrder(order.orderId, 'SANDBOX', 'PAYPAL_SANDBOX_SIM');
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Không thể xác nhận thanh toán PayPal.',
      });
    }
  }
);

app.post(
  '/api/payments/create-order',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const parsed = parseBodyWithZod(
        paymentOrderBodySchema,
        req.body,
        'Thiếu mã gói nạp hợp lệ.'
      );
      if (!parsed.ok) {
        res.status(400).json({ error: parsed.error });
        return;
      }
      const { packageId } = parsed.data;
      const provider = parsed.data.provider ?? 'VIETQR';
      const result = await createPaymentOrder(req.authUser!.uid, packageId, provider);
      recordMarketingConversion(req, false);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Không thể tạo đơn nạp.' });
    }
  }
);

app.post(
  '/api/payments/sandbox-complete',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      // P0-5: Strictly forbid client-triggered sandbox diamond crediting on production!
      if (IS_PRODUCTION || process.env.DEV_SANDBOX_PAYMENTS !== 'true') {
        res.status(403).json({
          error: 'Chế độ thanh toán thử nghiệm (Sandbox) bị khóa trên máy chủ chính thức.',
        });
        return;
      }
      const orderId = typeof req.body?.orderId === 'string' ? req.body.orderId : '';
      const order = liveOpsStore.getSnapshot().orders[orderId];
      if (!order || order.uid !== req.authUser!.uid) {
        res.status(404).json({ error: 'Không tìm thấy đơn nạp của bạn.' });
        return;
      }
      const result = await fulfillPaymentOrder(orderId, 'SANDBOX');
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Lỗi xác nhận đơn nạp.' });
    }
  }
);

app.post(
  '/api/payments/vietqr/verify-order',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const orderId = typeof req.body?.orderId === 'string' ? req.body.orderId.trim() : '';
      const txRef = typeof req.body?.txRef === 'string' ? req.body.txRef.trim() : undefined;
      if (!orderId) {
        res.status(400).json({ error: 'Thiếu mã đơn VietQR.' });
        return;
      }
      const result = await verifyOrReportVietQrOrder(req.authUser!.uid, orderId, txRef);
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Không thể kiểm tra trạng thái đơn VietQR.',
      });
    }
  }
);

app.post('/api/webhooks/sepay', async (req: Request, res: Response) => {
  try {
    const sepayKey = process.env.SEPAY_API_KEY?.trim() ?? '';
    const webhookSecret = process.env.PAYMENT_WEBHOOK_SECRET?.trim() ?? '';
    if (!sepayKey && !webhookSecret) {
      res.status(503).json({ error: 'SEPAY_API_KEY hoặc PAYMENT_WEBHOOK_SECRET chưa cấu hình.' });
      return;
    }

    if (sepayKey) {
      const authHdr = String(req.headers.authorization || '');
      const expected = `Apikey ${sepayKey}`;
      const a = Buffer.from(authHdr, 'utf8');
      const b = Buffer.from(expected, 'utf8');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ error: 'Xác thực SePay Apikey không hợp lệ.' });
        return;
      }
    } else if (webhookSecret) {
      const providedSig = String(req.headers['x-webhook-signature'] || '');
      const expectedSig = crypto
        .createHmac('sha256', webhookSecret)
        .update(JSON.stringify(req.body ?? {}))
        .digest('hex');
      const a = Buffer.from(providedSig, 'utf8');
      const b = Buffer.from(expectedSig, 'utf8');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ error: 'Chữ ký Webhook không hợp lệ.' });
        return;
      }
    }

    const transferType = String(req.body?.transferType ?? 'in').toLowerCase();
    if (transferType !== 'in') {
      res.json({ ok: true, ignored: true });
      return;
    }

    const content = String(req.body?.content ?? req.body?.description ?? '');
    const amountVnd = Number(req.body?.transferAmount ?? req.body?.amount_in ?? 0);
    const externalTxId = req.body?.id ? `SEPAY_${req.body.id}` : undefined;

    const result = await fulfillVietQrWebhookTransfer({
      content,
      amountVnd,
      externalTxId,
    });
    res.json({
      success: true,
      order: result.order,
      firstTopUpHeroUnlocked: result.firstTopUpHeroUnlocked,
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Lỗi xử lý SePay webhook.' });
  }
});

// P0-5: Official PayPal Webhook endpoint verified via PayPal `verify-webhook-signature` API
app.post('/api/webhooks/paypal', async (req: Request, res: Response) => {
  try {
    if (!process.env.PAYPAL_WEBHOOK_ID?.trim() || !isPayPalServerConfigured()) {
      res.status(503).json({ error: 'PAYPAL_WEBHOOK_ID hoặc khóa PayPal chưa được cấu hình.' });
      return;
    }

    const verified = await verifyPayPalWebhookSignature({
      headers: req.headers,
      webhookEvent: req.body,
    });
    if (!verified) {
      res.status(401).json({ error: 'Chữ ký PayPal webhook không hợp lệ.' });
      return;
    }

    const eventType = String(req.body?.event_type || '');
    if (
      eventType !== 'PAYMENT.CAPTURE.COMPLETED' &&
      eventType !== 'CHECKOUT.ORDER.COMPLETED'
    ) {
      res.json({ ok: true, ignored: true, eventType });
      return;
    }

    const resource = (req.body?.resource ?? {}) as {
      id?: string;
      custom_id?: string;
      supplementary_data?: { related_ids?: { order_id?: string } };
      purchase_units?: Array<{ custom_id?: string; reference_id?: string }>;
    };
    const internalOrderId =
      resource.custom_id ||
      resource.purchase_units?.[0]?.custom_id ||
      resource.purchase_units?.[0]?.reference_id ||
      '';
    const captureId = resource.id || String(req.body?.id || '');

    if (!internalOrderId) {
      res.status(400).json({ error: 'Thiếu mã đơn nội bộ trong PayPal webhook.' });
      return;
    }

    const result = await fulfillPaymentOrder(internalOrderId, 'PAYPAL', captureId || undefined);
    res.json({ ok: true, alreadyPaid: Boolean(result.alreadyPaid), order: result.order });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Lỗi xử lý PayPal webhook.' });
  }
});

app.post('/api/payments/webhook', async (req: Request, res: Response) => {
  try {
    const webhookSecret = process.env.PAYMENT_WEBHOOK_SECRET;
    if (!webhookSecret) {
      res.status(503).json({ error: 'PAYMENT_WEBHOOK_SECRET chưa cấu hình trên máy chủ.' });
      return;
    }
    const providedSig = String(req.headers['x-webhook-signature'] || '');
    const expectedSig = crypto
      .createHmac('sha256', webhookSecret)
      .update(JSON.stringify(req.body ?? {}))
      .digest('hex');

    const a = Buffer.from(providedSig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(401).json({ error: 'Chữ ký Webhook không hợp lệ.' });
      return;
    }

    const orderId = typeof req.body?.orderId === 'string' ? req.body.orderId : '';
    const result = await fulfillPaymentOrder(orderId, 'WEBHOOK');
    res.json({
      ok: true,
      order: result.order,
      firstTopUpHeroUnlocked: result.firstTopUpHeroUnlocked,
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Lỗi xử lý webhook.' });
  }
});

app.post(
  '/api/matches/offline-settle',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const didWin = Boolean(req.body?.didWin);
      const damageDealt = Math.min(35_000, Math.max(0, Number(req.body?.damageDealt) || 0));
      const maxCombo = Math.min(200, Math.max(0, Number(req.body?.maxCombo) || 0));
      const matchId = `off_${crypto.randomUUID().slice(0, 12)}`;
      const isExplicitYonkoBoss =
        typeof req.body?.opponentFighterId === 'string' &&
        ['kaido', 'bigmom_soul', 'blackbeard_dark', 'loki_elbaf'].includes(
          req.body.opponentFighterId
        );
      const isBossRaid = Boolean(req.body?.isBossRaid) || isExplicitYonkoBoss;
      const rawStoryIsland =
        typeof req.body?.storyIslandIndex === 'number' &&
        Number.isFinite(req.body.storyIslandIndex) &&
        req.body.storyIslandIndex >= 1 &&
        req.body.storyIslandIndex <= 8
          ? Math.floor(req.body.storyIslandIndex)
          : undefined;
      const settlement = await settleMatchForPlayer({
        matchId,
        roomCode: 'SOLO',
        uid: req.authUser!.uid,
        mode: 'COOP_BOSS_RAID', // Non-ranked mode so offline matches reward Berry & Quests without inflating Ranked ELO!
        didWin,
        opponentBounty: req.authUser!.bountyElo,
        damageDealt,
        maxCombo,
        isBossRaid,
        storyIslandIndex: rawStoryIsland,
        usedUltimate:
          typeof req.body?.usedUltimate === 'boolean' ? req.body.usedUltimate : undefined,
        usedAwakening:
          typeof req.body?.usedAwakening === 'boolean' ? req.body.usedAwakening : undefined,
        heroId: (ALL_FIGHTER_IDS as readonly string[]).includes(req.body?.playerFighterId)
          ? (req.body.playerFighterId as FighterId)
          : undefined,
      });
      const rawHero =
        typeof req.body?.playerFighterId === 'string' &&
        (ALL_FIGHTER_IDS as readonly string[]).includes(req.body.playerFighterId)
          ? (req.body.playerFighterId as FighterId)
          : req.authUser!.showcaseFighterId;
      const rawRivalHero =
        typeof req.body?.opponentFighterId === 'string' &&
        (ALL_FIGHTER_IDS as readonly string[]).includes(req.body.opponentFighterId)
          ? (req.body.opponentFighterId as FighterId)
          : ('kaido' as FighterId);
      const rivalName =
        typeof req.body?.opponentName === 'string' && req.body.opponentName.trim()
          ? req.body.opponentName.trim().slice(0, 36)
          : `${FIGHTER_CATALOG[rawRivalHero]?.commercialName ?? 'Kaido'} (AI)`;
      if (settlement) {
        recordMatchHistoryForUser(req.authUser!.uid, {
          matchId,
          mode: 'PVE_OFFLINE',
          modeLabelVi: 'Đấu Hải Trình AI',
          didWin,
          isMvp: didWin && damageDealt >= 1200,
          heroId: rawHero,
          opponentName: rivalName,
          opponentHeroId: rawRivalHero,
          damageDealt: Math.round(damageDealt),
          maxCombo,
          bountyDelta: settlement.bountyDelta,
        });
      }
      res.json({
        settlement,
        profile: serializeClientProfile(liveOpsStore.getSnapshot().users[req.authUser!.uid]),
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Lỗi tổng kết trận.' });
    }
  }
);

// ==================== PUBLIC LIVE-OPS PROMOS, GIFTCODES & ADMIN PORTAL API ====================

app.get('/api/liveops/active-promos', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    promos: getActiveAdminPromos(),
  });
});

app.post(
  '/api/giftcode/redeem',
  requireAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const rawCode = typeof req.body?.code === 'string' ? req.body.code : '';
      const result = await redeemGiftcodeForUser(req.authUser!.uid, rawCode);
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Không thể đổi mã Giftcode.',
      });
    }
  }
);

app.post('/api/admin/login', async (req: Request, res: Response) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email : undefined;
    const identifier =
      typeof req.body?.identifier === 'string' ? req.body.identifier : undefined;
    const password = typeof req.body?.password === 'string' ? req.body.password : undefined;
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : undefined;
    const secret = typeof req.body?.secret === 'string' ? req.body.secret : undefined;

    const authResult = await authenticateAdminPortalLogin({
      email,
      identifier,
      password,
      passcode,
      secret,
    });

    if (!authResult) {
      res.status(401).json({
        error: 'Email hoặc mật khẩu Quản Trị Viên không chính xác.',
      });
      return;
    }

    const playerToken = issueSessionToken(authResult.adminUser.uid);
    setSessionCookie(req, res, playerToken);

    res.json({
      ok: true,
      token: authResult.adminToken,
      adminToken: authResult.adminToken,
      playerToken,
      profile: serializeClientProfile(authResult.adminUser),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Lỗi xác thực Quản Trị Viên.',
    });
  }
});

app.get('/api/admin/overview', requireAdminAuth, (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const overview = getAdminDashboardOverview(getOnlineMetrics());
  res.json({ ok: true, ...overview });
});

app.get('/api/admin/anti-cheat', requireAdminAuth, (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const limit = Math.max(10, Math.min(200, Number(req.query.limit) || 100));
  res.json({
    ok: true,
    flaggedAccounts: getFlaggedAntiCheatAccounts(limit),
    suspiciousReports: getRecentSuspiciousReports(limit),
    recentCombatAudit: getRecentCombatAuditLog(limit),
  });
});

app.get('/api/admin/users', requireAdminAuth, (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const searchQuery =
    typeof req.query.q === 'string'
      ? req.query.q
      : typeof req.query.search === 'string'
        ? req.query.search
        : '';
  const limit = Number(req.query.limit) || 200;
  const rawSort = typeof req.query.sort === 'string' ? req.query.sort : 'recent';
  const sortBy: 'recent' | 'bounty' | 'diamonds' | 'level' =
    rawSort === 'bounty' || rawSort === 'diamonds' || rawSort === 'level' ? rawSort : 'recent';
  const users = listAdminUsers(searchQuery, limit, sortBy);
  res.json({ ok: true, users });
});

app.post('/api/admin/users/purge-non-real', requireAdminAuth, async (_req: Request, res: Response) => {
  try {
    const result = await purgeNonRealAdminData();
    res.json(result);
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Không thể dọn dữ liệu ảo / khách vãng lai.',
    });
  }
});

app.delete('/api/admin/users/:uid', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const uid = typeof req.params.uid === 'string' ? req.params.uid : '';
    const result = await deleteAdminUserAccount(uid);
    res.json(result);
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Không thể xóa tài khoản.',
    });
  }
});

app.post('/api/admin/promos', requireAdminAuth, (req: Request, res: Response) => {
  try {
    const result = upsertAdminPromo(req.body ?? {});
    const { ok: _ok, ...rest } = result as typeof result & { ok?: boolean };
    res.json({ ok: true, ...rest });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Không thể lưu chiến dịch ưu đãi.',
    });
  }
});

app.delete('/api/admin/promos/:id', requireAdminAuth, (req: Request, res: Response) => {
  try {
    const promoId = typeof req.params.id === 'string' ? req.params.id : '';
    const result = deleteAdminPromo(promoId);
    const { ok: _ok, ...rest } = result as typeof result & { ok?: boolean };
    res.json({ ok: true, ...rest });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Không thể xóa chiến dịch ưu đãi.',
    });
  }
});

app.post('/api/admin/giftcodes', requireAdminAuth, (req: Request, res: Response) => {
  try {
    const result = createOrUpdateGiftcode(req.body ?? {});
    const { ok: _ok, ...rest } = result as typeof result & { ok?: boolean };
    res.json({ ok: true, ...rest });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Không thể lưu mã Giftcode.',
    });
  }
});

app.delete('/api/admin/giftcodes/:code', requireAdminAuth, (req: Request, res: Response) => {
  try {
    const code = typeof req.params.code === 'string' ? req.params.code : '';
    const result = deleteGiftcode(code);
    const { ok: _ok, ...rest } = result as typeof result & { ok?: boolean };
    res.json({ ok: true, ...rest });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Không thể xóa mã Giftcode.',
    });
  }
});

app.post('/api/admin/grant-user', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const rawTarget =
      req.body?.target ??
      req.body?.targetUidOrUsername ??
      req.body?.uid ??
      req.body?.username ??
      '';
    const result = await grantRewardsToUser(String(rawTarget), req.body ?? {});
    const { ok: _ok, ...rest } = result as typeof result & { ok?: boolean };
    res.json({ ok: true, ...rest });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Không thể cấp quà cho người chơi.',
    });
  }
});

app.post(
  '/api/admin/orders/:orderId/approve',
  requireAdminAuth,
  async (req: Request, res: Response) => {
    try {
      const orderId = typeof req.params.orderId === 'string' ? req.params.orderId : '';
      const result = await adminApproveOrder(orderId);
      const { ok: _ok, ...rest } = result as typeof result & { ok?: boolean };
      res.json({ ok: true, ...rest });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Không thể duyệt đơn thanh toán.',
      });
    }
  }
);

// ==================== WEBSITE (src/site) ====================

registerSite(app, {
  playerOf: (req) => {
    const token = extractRequestSessionToken(req);
    const uid = token ? verifySessionToken(token)?.uid : undefined;
    const user = uid ? liveOpsStore.getSnapshot().users[uid] : undefined;
    return user && !user.isGuest ? user.uid : null;
  },
  hasMatch: hasRunningMatch,
  ipHashOf: hashClientIp,
  requireAdmin: requireAdminAuth,
});

// ==================== HTTP + WEBSOCKET + VITE / DIST BOOTSTRAP ====================

async function startServer() {
  await ensureMasterAdminAccount();

  const httpServer = http.createServer(
    {
      noDelay: true,
      keepAlive: true,
      keepAliveInitialDelay: 15_000,
    },
    app
  );
  // Eliminate 40ms TCP Nagle buffering delay on every accepted HTTP & WebSocket upgrade socket
  httpServer.on('connection', (socket) => {
    socket.setNoDelay(true);
    socket.setKeepAlive(true, 15_000);
  });
  // Prevent 502 Bad Gateway race conditions behind Cloudflare Tunnel (`cloudflared`), Nginx, or ALB under 1,000+ CCU
  httpServer.keepAliveTimeout = 65_000;
  httpServer.headersTimeout = 66_000;

  attachRealtimeHub(httpServer);

  if (!IS_PRODUCTION) {
    const publicDir = path.resolve(process.cwd(), 'public');

    // In Original-IP Localhost Edition, transparently serve copyright-free 3D GLBs & portraits
    // even for any legacy `/assets/portraits/...` or `/models/heroes/...` URLs.
    if (isOriginalHeroEdition()) {
      const LEGACY_PORTRAIT_TO_ORIG: Record<string, string> = {
        'loki_elbaf.jpg': 'loki_base.jpg',
        'lucci_cp0.jpg': 'lucci_base.jpg',
        'robin_bloom.jpg': 'robin_fishman.jpg',
        'usopp_snipe.jpg': 'usopp_fishman.jpg',
        'usopp_pre_ts.jpg': 'usopp_sogeking.jpg',
        'blackbeard_dark.jpg': 'blackbeard_yonko.jpg',
        'sengoku_buddha.jpg': 'sengoku_base.jpg',
        'forms/chopper_monster_point.jpg': 'chopper_monster.jpg',
        'forms/zoro_koh.jpg': 'forms/zoro_koh_fishman.jpg',
        'forms/sanji_diable.jpg': 'forms/sanji_pre_ts_classic.jpg',
        'forms/sanji_ifrit.jpg': 'sanji_fishman.jpg',
        'forms/loki_ragnir_unchained.jpg': 'forms/loki_ragnir.jpg',
        'forms/loki_nidhoggr_hybrid.jpg': 'forms/loki_hybrid.jpg',
        'forms/loki_nidhoggr_dragon.jpg': 'forms/loki_dragon.jpg',
        'outfits/skin_luffy_onigashima_cape.jpg': 'outfits/luffy_onigashima_cape.jpg',
        'outfits/skin_luffy_egghead_astro.jpg': 'outfits/luffy_egghead_astro_v4.jpg',
        'outfits/skin_luffy_lucy_dressrosa.jpg': 'outfits/luffy_lucy_dressrosa_v3.jpg',
        'outfits/skin_luffy_enies_captain_v2.jpg': 'outfits/luffy_strong_world_suit_v3.jpg',
      };

      app.use((req: Request, _res: Response, next: NextFunction) => {
        const [reqPath, qs] = req.url.split('?');
        const suffix = qs ? `?${qs}` : '';
        if (reqPath === '/specs/model_manifest.json') {
          req.url = `/specs/model_manifest_orig.json${suffix}`;
        } else if (
          reqPath.startsWith('/models/heroes/') ||
          reqPath.startsWith('/models/luffy-gear5/')
        ) {
          const base = path.basename(reqPath);
          if (fs.existsSync(path.join(publicDir, 'models/heroes_orig', base))) {
            req.url = `/models/heroes_orig/${base}${suffix}`;
          }
        } else if (reqPath.startsWith('/models/outfits/')) {
          const base = path.basename(reqPath);
          if (fs.existsSync(path.join(publicDir, 'models/outfits_orig', base))) {
            req.url = `/models/outfits_orig/${base}${suffix}`;
          }
        } else if (reqPath.startsWith('/assets/portraits/')) {
          let rel = reqPath.slice('/assets/portraits/'.length);
          if (LEGACY_PORTRAIT_TO_ORIG[rel]) {
            rel = LEGACY_PORTRAIT_TO_ORIG[rel];
          } else if (rel.startsWith('kaido_anime_portrait')) {
            rel = 'kaido_base.jpg';
          } else if (rel.startsWith('luffy_gear5_portrait')) {
            rel = 'forms/luffy-gear5-fast.jpg';
          } else if (rel.startsWith('luffy_anime_portrait')) {
            rel = 'luffy_post_ts.jpg';
          } else if (rel.startsWith('zoro_anime_portrait')) {
            rel = 'zoro_fishman.jpg';
          } else if (rel.startsWith('sanji_anime_portrait')) {
            rel = 'sanji_fishman.jpg';
          } else if (rel.startsWith('shanks_crimson_portrait')) {
            rel = 'shanks_crimson.jpg';
          } else if (rel.startsWith('roger_king_portrait')) {
            rel = 'roger_king.jpg';
          } else if (rel.startsWith('garp_fist_portrait')) {
            rel = 'garp_fist.jpg';
          } else if (rel.startsWith('law_surgeon_portrait')) {
            rel = 'law_surgeon.jpg';
          }
          const origAbs = path.join(publicDir, 'assets/portraits_orig', rel);
          if (fs.existsSync(origAbs)) {
            req.url = `/assets/portraits_orig/${rel}${suffix}`;
          }
        }
        next();
      });
    }

    // Serve static binary assets with RAM LRU fast-path & strong browser cache headers before Vite dev middleware
    app.use(createBinaryAssetLruMiddleware(publicDir));
    for (const staticDir of ['models', 'assets', 'draco'] as const) {
      app.use(
        `/${staticDir}`,
        express.static(path.join(publicDir, staticDir), {
          index: false,
          etag: true,
          lastModified: true,
          fallthrough: true,
          setHeaders: (res) => {
            const isVersioned = Boolean((res as Response).locals?.isVersionedAsset);
            res.setHeader('Cache-Control', resolveStaticAssetCacheHeader(isVersioned));
          },
        })
      );
    }

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), process.env.GRANDLINE_DIST_DIR || 'dist');
    const indexHtmlPath = path.join(distPath, 'index.html');
    let appHtml = { at: 0, text: '' };
    const serveSpaIndex = (req: Request, res: Response) => {
      res.setHeader('Cache-Control', HTML_NO_CACHE_HEADER);
      // Local profiling only: enables the JS Self-Profiling API in the page.
      if (process.env.GRANDLINE_JS_PROFILING === '1') res.setHeader('Document-Policy', 'js-profiling');
      // Read again when the file changes: a build writes it, and the fast route for Vietnam adds a line to it afterwards.
      fs.stat(indexHtmlPath, (err, stat) => {
        if (err) {
          res.status(503).type('text/plain').send('The game is being updated. Please try again in a minute.');
          return;
        }
        if (stat.mtimeMs !== appHtml.at) appHtml = { at: stat.mtimeMs, text: fs.readFileSync(indexHtmlPath, 'utf8') };
        const page = appPage(appHtml.text, req.path, Boolean(req.query.room));
        if (!page.index) res.setHeader('X-Robots-Tag', 'noindex');
        res.type('html').send(page.html);
      });
    };

    app.get(
      ['/', '/index.html', '/play', '/welcome', '/home', '/admin', '/login', '/register', '/auth'],
      serveSpaIndex
    );

// Bounded RAM Brotli (`br`) cache for immutable hashed Vite JS/CSS chunks (~20-25% smaller than gzip!)
const MAX_BROTLI_CACHE_BYTES = 28 * 1024 * 1024;
const MAX_SINGLE_BROTLI_SOURCE_BYTES = 6 * 1024 * 1024;
const brotliAssetLru = new Map<string, { br: Buffer; contentType: string; etag: string }>();
let brotliCacheBytes = 0;

function createBrotliAssetMiddleware(rootDir: string) {
  const resolvedRoot = path.resolve(rootDir);
  const rootPrefix = resolvedRoot.endsWith(path.sep) ? resolvedRoot : `${resolvedRoot}${path.sep}`;
  const inFlight = new Map<string, Promise<{ br: Buffer; contentType: string; etag: string } | null>>();

  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }
    const acceptEnc = String(req.headers['accept-encoding'] || '');
    if (!acceptEnc.includes('br')) {
      next();
      return;
    }
    const p = req.path;
    if (!p.startsWith('/assets/') || !(p.endsWith('.js') || p.endsWith('.css'))) {
      next();
      return;
    }
    let decoded: string;
    try {
      decoded = decodeURIComponent(p);
    } catch {
      next();
      return;
    }
    const absPath = path.resolve(resolvedRoot, decoded.slice(1));
    if (!absPath.startsWith(rootPrefix)) {
      next();
      return;
    }

    const sendCached = (item: { br: Buffer; contentType: string; etag: string }) => {
      res.setHeader('Content-Encoding', 'br');
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('Content-Type', item.contentType);
      res.setHeader('Cache-Control', VERSIONED_IMMUTABLE_ASSET_CACHE_HEADER);
      res.setHeader('ETag', item.etag);
      const inm = typeof req.headers['if-none-match'] === 'string' ? req.headers['if-none-match'] : undefined;
      if (matchesIfNoneMatch(inm, item.etag)) {
        res.status(304).end();
        return;
      }
      res.setHeader('Content-Length', item.br.byteLength);
      res.status(200);
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      res.end(item.br);
    };

    const hit = brotliAssetLru.get(absPath);
    if (hit) {
      brotliAssetLru.delete(absPath);
      brotliAssetLru.set(absPath, hit);
      sendCached(hit);
      return;
    }

    let pending = inFlight.get(absPath);
    if (!pending) {
      pending = (async () => {
        try {
          const stat = await fsPromises.stat(absPath);
          if (!stat.isFile() || stat.size < 2048 || stat.size > MAX_SINGLE_BROTLI_SOURCE_BYTES) {
            return null;
          }
          const raw = await fsPromises.readFile(absPath);
          const br = await brotliCompressAsync(raw, {
            params: {
              [zlib.constants.BROTLI_PARAM_QUALITY]: 5,
              [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
            },
          });
          const item = {
            br,
            contentType: p.endsWith('.css')
              ? 'text/css; charset=utf-8'
              : 'application/javascript; charset=utf-8',
            etag: `W/"br-${br.byteLength.toString(16)}-${Math.trunc(stat.mtimeMs).toString(16)}"`,
          };
          while (brotliCacheBytes + br.byteLength > MAX_BROTLI_CACHE_BYTES && brotliAssetLru.size > 0) {
            const oldestKey = brotliAssetLru.keys().next().value;
            if (!oldestKey) break;
            const oldest = brotliAssetLru.get(oldestKey);
            brotliAssetLru.delete(oldestKey);
            if (oldest) brotliCacheBytes = Math.max(0, brotliCacheBytes - oldest.br.byteLength);
          }
          brotliAssetLru.set(absPath, item);
          brotliCacheBytes += br.byteLength;
          return item;
        } catch {
          return null;
        } finally {
          inFlight.delete(absPath);
        }
      })();
      inFlight.set(absPath, pending);
    }

    void pending.then((item) => {
      if (!item) {
        next();
        return;
      }
      sendCached(item);
    });
  };
}

    app.use(createBrotliAssetMiddleware(distPath));
    app.use(createBinaryAssetLruMiddleware(distPath));

    app.use(
      express.static(distPath, {
        index: false,
        etag: true,
        lastModified: true,
        setHeaders: (res, filePath) => {
          const normalized = filePath.replace(/\\/g, '/');
          if (normalized.endsWith('/index.html')) {
            res.setHeader('Cache-Control', HTML_NO_CACHE_HEADER);
          } else if (
            normalized.includes('/models/') ||
            normalized.includes('/assets/') ||
            normalized.includes('/audio/') ||
            normalized.includes('/draco/')
          ) {
            const isVersioned = Boolean((res as Response).locals?.isVersionedAsset);
            res.setHeader('Cache-Control', resolveStaticAssetCacheHeader(isVersioned));
          } else if (normalized.includes('/specs/')) {
            res.setHeader('Cache-Control', SPECS_CACHE_HEADER);
          }
        },
      })
    );
    const STATIC_ASSET_PREFIXES = ['/assets/', '/models/', '/audio/', '/draco/', '/specs/'] as const;
    const STATIC_ASSET_EXT_RE =
      /\.(?:js|mjs|css|map|wasm|glb|gltf|fbx|vrm|png|jpe?g|webp|svg|woff2?|mp3|ogg|wav|json)$/i;
    const isStaticAssetRequestPath = (rawPath: string): boolean => {
      const lowerPath = rawPath.toLowerCase();
      return (
        STATIC_ASSET_PREFIXES.some((prefix) => lowerPath.startsWith(prefix)) ||
        STATIC_ASSET_EXT_RE.test(lowerPath)
      );
    };

    app.get('*', (req: Request, res: Response) => {
      if (isStaticAssetRequestPath(req.path)) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(404).type('text/plain').send('Asset not found');
        return;
      }
      serveSpaIndex(req, res);
    });
  }

  httpServer.on('error', (err) => {
    console.error('[Grand Line Duel 3D] HTTP server error:', err);
  });

  let agones: AgonesHandle | null = null;
  httpServer.listen(PORT, '0.0.0.0', 2048, () => {
    console.log(`[Grand Line Duel 3D] Fullstack Live-Ops & Realtime WS Server listening on http://0.0.0.0:${PORT}`);
    agones = startAgonesLifecycle(getOnlineMetrics);
  });

  const gracefulShutdown = (signal: string) => {
    console.log(`[Grand Line Duel 3D] Received ${signal}, shutting down cleanly...`);
    void agones?.shutdown();
    void liveOpsStore.flushAsync().catch(() => undefined).finally(() => {
      httpServer.close(() => {
        process.exit(0);
      });
    });
    setTimeout(() => process.exit(0), 4000).unref();
  };

  process.once('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.once('SIGINT', () => gracefulShutdown('SIGINT'));
}

process.on('uncaughtException', (err) => {
  console.error('[Grand Line Duel 3D] Uncaught exception (kept alive):', err);
});

process.on('unhandledRejection', (reason) => {
  console.error('[Grand Line Duel 3D] Unhandled rejection (kept alive):', reason);
});

void startServer();
