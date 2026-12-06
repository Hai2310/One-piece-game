import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import express, { type Request, type Response, type NextFunction } from 'express';
import {
  hashClientIp,
  issueSessionToken,
  requireAuthMiddleware,
  verifyGoogleFirebaseIdToken,
  verifySessionToken,
  type AuthenticatedRequest,
} from './src/server/auth.ts';
import { liveOpsStore } from './src/server/store.ts';
import {
  attachPayPalOrderMetadata,
  claimActivityChest,
  claimAdReward,
  claimBountyPassTier,
  claimDailyLoginReward,
  claimQuestReward,
  claimReferralMilestoneReward,
  claimVipDailyDiamonds,
  createPaymentOrder,
  fulfillPaymentOrder,
  getTop100Leaderboard,
  purchaseShopItem,
  serializeClientProfile,
  settleMatchForPlayer,
  unlockPremiumBountyPass,
  unlockRuneRing,
  updateLoadoutAndShowcase,
  upgradeRune,
} from './src/server/services.ts';
import {
  capturePayPalRemoteOrder,
  createPayPalRemoteOrder,
  getPayPalPublicConfig,
  isPayPalServerConfigured,
} from './src/server/paypal.ts';
import { attachRealtimeHub } from './src/server/rooms.ts';
import type { FighterId } from './shared/economyCatalog.ts';

const PORT = Number(process.env.PORT) || 3000;

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '128kb' }));

// Per-IP Sliding-Window API Rate Limiter (protects economy & auth routes)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function apiRateLimiter(req: Request, res: Response, next: NextFunction): void {
  const key = hashClientIp(req);
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }
  bucket.count += 1;
  if (bucket.count > 180) {
    res.status(429).json({ error: 'Thao tác quá nhanh, vui lòng thử lại sau giây lát.' });
    return;
  }
  next();
}

app.use('/api', apiRateLimiter);

// ==================== AUTH ROUTES (Frictionless Guest + Google Account Link) ====================

app.post('/api/auth/guest', async (req: Request, res: Response) => {
  try {
    const ipHash = hashClientIp(req);
    const referralCode =
      typeof req.body?.referralCode === 'string' ? req.body.referralCode.slice(0, 16) : undefined;
    const desiredName =
      typeof req.body?.username === 'string'
        ? req.body.username.trim().replace(/[<>]/g, '').slice(0, 22)
        : '';

    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      const existingSession = verifySessionToken(authHeader.slice(7).trim());
      if (existingSession) {
        const existingUser = liveOpsStore.getSnapshot().users[existingSession.uid];
        if (existingUser) {
          res.json({
            token: issueSessionToken(existingUser.uid),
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

    res.json({
      token: issueSessionToken(user.uid),
      profile: serializeClientProfile(user),
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Lỗi khởi tạo tài khoản.' });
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

    // Check if caller currently has an active Guest Bearer token in memory
    let currentGuestUid: string | null = null;
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      const session = verifySessionToken(authHeader.slice(7).trim());
      if (session) currentGuestUid = session.uid;
    }

    const ipHash = hashClientIp(req);
    const referralCode =
      typeof req.body?.referralCode === 'string' ? req.body.referralCode.slice(0, 16) : undefined;

    const account = await liveOpsStore.runAtomic((db) => {
      const linkedUid = db.firebaseUidIndex[verified.firebaseUid];
      if (linkedUid && db.users[linkedUid]) {
        const existing = db.users[linkedUid];
        existing.isGuest = false;
        existing.email = verified.email;
        existing.updatedAt = new Date().toISOString();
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

    res.json({
      token: issueSessionToken(account.uid),
      profile: serializeClientProfile(account),
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Lỗi liên kết Google.' });
  }
});

// ==================== PROTECTED PROFILE, ECONOMY & LIVE-OPS ROUTES ====================

app.get('/api/profile', requireAuthMiddleware, (req: AuthenticatedRequest, res: Response) => {
  res.json({ profile: serializeClientProfile(req.authUser!) });
});

app.get('/api/leaderboard', (_req: Request, res: Response) => {
  res.json({ leaderboard: getTop100Leaderboard() });
});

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
      const { itemType, itemId, fighterId, currency, idempotencyKey } = req.body ?? {};
      if (
        !['FIGHTER', 'SKIN', 'SKILL_VARIANT', 'AWAKEN_TIER', 'COSMETIC', 'RUNE', 'SKILL_SCROLL'].includes(itemType) ||
        !['GOLD', 'DIAMONDS'].includes(currency) ||
        typeof itemId !== 'string' ||
        typeof idempotencyKey !== 'string'
      ) {
        res.status(400).json({ error: 'Thông tin mua vật phẩm không hợp lệ.' });
        return;
      }
      const profile = await purchaseShopItem(req.authUser!.uid, {
        itemType,
        itemId,
        fighterId: typeof fighterId === 'string' ? (fighterId as FighterId) : undefined,
        currency,
        idempotencyKey: idempotencyKey.slice(0, 80),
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
      const packageId = typeof req.body?.packageId === 'string' ? req.body.packageId : '';
      const created = await createPaymentOrder(req.authUser!.uid, packageId, 'PAYPAL');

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

      // Preview / Sandbox fallback when PAYPAL_CLIENT_ID & PAYPAL_CLIENT_SECRET are not yet configured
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
      const packageId = typeof req.body?.packageId === 'string' ? req.body.packageId : '';
      const provider =
        req.body?.provider === 'PAYPAL'
          ? 'PAYPAL'
          : req.body?.provider === 'STRIPE'
            ? 'STRIPE'
            : req.body?.provider === 'SANDBOX'
              ? 'SANDBOX'
              : 'VIETQR';
      const result = await createPaymentOrder(req.authUser!.uid, packageId, provider);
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
    res.json({ ok: true, order: result.order });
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
      const settlement = await settleMatchForPlayer({
        matchId,
        roomCode: 'SOLO',
        uid: req.authUser!.uid,
        mode: 'COOP_BOSS_RAID', // Non-ranked mode so offline matches reward Berry & Quests without inflating Ranked ELO!
        didWin,
        opponentBounty: req.authUser!.bountyElo,
        damageDealt,
        maxCombo,
      });
      res.json({
        settlement,
        profile: serializeClientProfile(liveOpsStore.getSnapshot().users[req.authUser!.uid]),
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Lỗi tổng kết trận.' });
    }
  }
);

// ==================== HTTP + WEBSOCKET + VITE / DIST BOOTSTRAP ====================

async function startServer() {
  const httpServer = http.createServer(app);
  attachRealtimeHub(httpServer);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`[Grand Line Duel 3D] Fullstack Live-Ops & Realtime WS Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
