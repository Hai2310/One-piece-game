import {
  auth,
  db,
  doc,
  getDoc,
  googleAuthProvider,
  handleFirestoreError,
  OperationType,
  serverTimestamp,
  setDoc,
  signInWithPopup,
  updateDoc,
} from '../lib/firebase';
import type { FighterId, ScrollSlot } from '../../shared/economyCatalog';
import type { CustomSkillBinding } from '../../shared/customSkillsCatalog';
import type { BountyRankTier } from '../../shared/combatConstants';
import type { RankedQueueMode } from '../../shared/rankedLadder';
import type {
  ClientWsPacket,
  MatchSettlementPayload,
  OnlineQueueMode,
  PlayerPublicSummary,
  ServerWsPacket,
} from '../../shared/protocol';

export interface ClientFighterLoadout {
  fighterId: FighterId;
  equippedSkinId: string;
  equippedSkill1Id: string;
  equippedSkill2Id: string;
  equippedKoEffectId: string;
  unlockedMaxAwakenTier: number;
  equippedRuneIds: (string | null)[];
  equippedScrollIds: Partial<Record<ScrollSlot, string>>;
  equippedCustomSkills?: CustomSkillBinding[];
  equippedComboTechs?: string[];
}

export interface ClientUserProfile {
  uid: string;
  firebaseUid: string | null;
  email: string | null;
  isGuest: boolean;
  username: string;
  gold: number;
  diamonds: number;
  bountyElo: number;
  highestBounty: number;
  rankTier: BountyRankTier;
  rankedRp?: Record<RankedQueueMode, number>;
  wins: number;
  losses: number;
  matchesPlayed: number;
  winStreak: number;
  showcaseFighterId: FighterId;
  showcaseSkinId: string;
  posterFrameId: string;
  equippedSquadIds: [FighterId, FighterId, FighterId];
  ownedFighters: FighterId[];
  weeklyFreeFighters: [FighterId, FighterId];
  ownedSkins: string[];
  ownedSkillVariants: string[];
  ownedCosmetics: string[];
  ownedRunes: string[];
  runeLevels: Record<string, number>;
  unlockedRuneRings: number;
  ownedSkillScrolls: string[];
  ownedCustomSkills?: string[];
  ownedComboTechs?: string[];
  loadouts: Record<FighterId, ClientFighterLoadout>;
  vipActive: boolean;
  vipExpiresAtMs: number;
  vipCanClaimDaily: boolean;
  passXp: number;
  currentPassTier: number;
  isPremiumPass: boolean;
  claimedPassFreeTiers: number[];
  claimedPassPremiumTiers: number[];
  loginStreak: number;
  canClaimLoginToday: boolean;
  dailyActivityPoints: number;
  claimedActivityChests: number[];
  quests: Record<string, { questId: string; progress: number; claimed: boolean }>;
  referralCode: string;
  referredByUid: string | null;
  qualifiedInviteesCount: number;
  claimedReferralMilestones: number[];
  firstTopUpPackagesUsed: string[];
  canSpinDailyWheel: boolean;
  pendingDoubleGoldMatchId: string | null;
  pendingDoubleGoldAmount: number;
  devSandboxPaymentsEnabled: boolean;
}

export interface CreatedPaymentOrderResponse {
  order: {
    orderId: string;
    uid: string;
    packageId: string;
    provider: 'PAYPAL' | 'VIETQR' | 'STRIPE' | 'SANDBOX';
    amountVnd: number;
    amountUsd: number;
    status: 'PENDING' | 'PAID';
    transferCode: string;
    paypalOrderId?: string;
    createdAt: string;
  };
  vietQrInstructions: {
    bankCode: string;
    bankBin: string;
    bankName: string;
    accountNumber: string;
    accountHolder: string;
    amountVnd: number;
    transferContent: string;
    qrImageUrl: string;
    fallbackQrAsset: string;
  };
  sandboxAvailable: boolean;
}

export interface VietQrVerifyOrderResponse {
  status: 'PAID' | 'PENDING_VERIFICATION';
  order: CreatedPaymentOrderResponse['order'];
  profile: ClientUserProfile | null;
  message: string;
}

export interface PayPalConfigResponse {
  configured: boolean;
  clientId: string | null;
  env: 'sandbox' | 'live';
  sandboxAvailable: boolean;
}

export interface CreatedPayPalOrderResponse {
  order: {
    orderId: string;
    uid: string;
    packageId: string;
    provider: 'PAYPAL';
    amountVnd: number;
    amountUsd: number;
    status: 'PENDING' | 'PAID';
    transferCode: string;
    paypalOrderId?: string;
    createdAt: string;
  };
  packageName: string;
  paypalOrderId: string | null;
  approveUrl: string | null;
  livePayPalConfigured: boolean;
  sandboxAvailable: boolean;
}

export interface LeaderboardEntry extends PlayerPublicSummary {
  rank: number;
}

export interface RealtimeStateSnapshot {
  wsConnected: boolean;
  pingMs: number;
  onlinePlayers: number;
  queueStatus: {
    mode: OnlineQueueMode;
    elapsedSec: number;
    estimatedBotBackfillSec: number;
  } | null;
  privateRoom: {
    roomCode: string;
    mode: OnlineQueueMode;
    host: PlayerPublicSummary;
  } | null;
  draftState: Extract<ServerWsPacket, { type: 'draft_state' }> | null;
  activeMatchStart: Extract<ServerWsPacket, { type: 'match_start' }> | null;
  latestRoomSnapshot: Extract<ServerWsPacket, { type: 'room_snapshot' }> | null;
  latestSettlement: MatchSettlementPayload | null;
  lastErrorNotice: string | null;
}

/**
 * Session Bearer token is held EXCLUSIVELY in JavaScript memory (never localStorage or sessionStorage).
 */
let inMemorySessionToken: string | null = null;
let capturedReferralCode: string | null = null;
let capturedRoomInviteCode: string | null = null;

function parseUrlInviteParamsOnce(): void {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  const ref = params.get('ref');
  const room = params.get('room');
  if (ref && /^[A-Za-z0-9]{4,16}$/.test(ref.trim())) {
    capturedReferralCode = ref.trim().toUpperCase();
  }
  if (room && /^[A-Za-z0-9]{4,12}$/.test(room.trim())) {
    capturedRoomInviteCode = room.trim().toUpperCase();
  }
  if (ref || room) {
    params.delete('ref');
    params.delete('room');
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', nextUrl);
  }
}

parseUrlInviteParamsOnce();

type ProfileListener = (profile: ClientUserProfile | null) => void;
type RealtimeListener = (rt: RealtimeStateSnapshot) => void;
type ServerPacketHandler = (packet: ServerWsPacket) => void;

class LiveOpsClientController {
  private profile: ClientUserProfile | null = null;
  private profileListeners = new Set<ProfileListener>();
  private rtListeners = new Set<RealtimeListener>();
  private packetHandlers = new Set<ServerPacketHandler>();

  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private pingInterval: number | null = null;
  private firestoreSyncTimer: number | null = null;
  private booted = false;

  private rtState: RealtimeStateSnapshot = {
    wsConnected: false,
    pingMs: 18,
    onlinePlayers: 1,
    queueStatus: null,
    privateRoom: null,
    draftState: null,
    activeMatchStart: null,
    latestRoomSnapshot: null,
    latestSettlement: null,
    lastErrorNotice: null,
  };

  getProfile(): ClientUserProfile | null {
    return this.profile;
  }

  getRealtimeState(): RealtimeStateSnapshot {
    return this.rtState;
  }

  consumePendingRoomInvite(): string | null {
    const code = capturedRoomInviteCode;
    capturedRoomInviteCode = null;
    return code;
  }

  subscribeProfile(cb: ProfileListener): () => void {
    this.profileListeners.add(cb);
    cb(this.profile);
    return () => {
      this.profileListeners.delete(cb);
    };
  }

  subscribeRealtime(cb: RealtimeListener): () => void {
    this.rtListeners.add(cb);
    cb(this.rtState);
    return () => {
      this.rtListeners.delete(cb);
    };
  }

  onServerPacket(cb: ServerPacketHandler): () => void {
    this.packetHandlers.add(cb);
    return () => {
      this.packetHandlers.delete(cb);
    };
  }

  private emitProfile(): void {
    for (const cb of this.profileListeners) cb(this.profile);
    this.scheduleVerifiedFirestoreSync();
  }

  private updateRt(patch: Partial<RealtimeStateSnapshot>): void {
    this.rtState = { ...this.rtState, ...patch };
    for (const cb of this.rtListeners) cb(this.rtState);
  }

  private async apiRequest<T>(path: string, method: 'GET' | 'POST', body?: unknown): Promise<T> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (inMemorySessionToken) {
      headers.Authorization = `Bearer ${inMemorySessionToken}`;
    }

    const res = await fetch(path, {
      method,
      headers,
      credentials: 'same-origin',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const payload = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      const msg = typeof payload.error === 'string' ? payload.error : 'Kết nối máy chủ thất bại.';
      throw new Error(msg);
    }
    return payload as T;
  }

  async bootstrapSession(): Promise<ClientUserProfile | null> {
    if (this.booted && this.profile) return this.profile;
    this.booted = true;
    try {
      const data = await this.apiRequest<{ token: string; profile: ClientUserProfile }>(
        '/api/auth/guest',
        'POST',
        { referralCode: capturedReferralCode ?? undefined }
      );
      inMemorySessionToken = data.token;
      this.profile = data.profile;
      this.emitProfile();
      this.connectWebSocket();

      // Auto-join 1-click Private Room (`?room=CODE`) immediately after 0-friction Guest login!
      const inviteCode = this.consumePendingRoomInvite();
      if (inviteCode) {
        window.setTimeout(() => {
          this.joinPrivateRoom(inviteCode);
        }, 350);
      }
      return this.profile;
    } catch (err) {
      console.warn('[LiveOpsClient] Offline fallback active:', err);
      return null;
    }
  }

  async registerAccount(params: {
    email: string;
    username: string;
    password: string;
  }): Promise<ClientUserProfile> {
    const data = await this.apiRequest<{ token: string; profile: ClientUserProfile }>(
      '/api/auth/register',
      'POST',
      {
        email: params.email,
        username: params.username,
        password: params.password,
        referralCode: capturedReferralCode ?? undefined,
      }
    );
    inMemorySessionToken = data.token;
    this.profile = data.profile;
    this.emitProfile();
    this.sendWs({ type: 'auth', token: data.token });
    return data.profile;
  }

  async loginAccount(params: {
    identifier: string;
    password: string;
  }): Promise<ClientUserProfile> {
    const data = await this.apiRequest<{ token: string; profile: ClientUserProfile }>(
      '/api/auth/login',
      'POST',
      {
        identifier: params.identifier,
        password: params.password,
      }
    );
    inMemorySessionToken = data.token;
    this.profile = data.profile;
    this.emitProfile();
    this.sendWs({ type: 'auth', token: data.token });
    return data.profile;
  }

  async logoutToGuest(): Promise<ClientUserProfile> {
    const data = await this.apiRequest<{ token: string; profile: ClientUserProfile }>(
      '/api/auth/logout',
      'POST',
      {}
    );
    inMemorySessionToken = data.token;
    this.profile = data.profile;
    this.emitProfile();
    this.sendWs({ type: 'auth', token: data.token });
    return data.profile;
  }

  async linkGoogleAccount(): Promise<ClientUserProfile> {
    const cred = await signInWithPopup(auth, googleAuthProvider);
    const idToken = await cred.user.getIdToken();
    const data = await this.apiRequest<{ token: string; profile: ClientUserProfile }>(
      '/api/auth/google-link',
      'POST',
      {
        idToken,
        referralCode: capturedReferralCode ?? undefined,
      }
    );
    inMemorySessionToken = data.token;
    this.profile = data.profile;
    this.emitProfile();
    this.sendWs({ type: 'auth', token: data.token });
    return data.profile;
  }

  /**
   * Mirrors verified Google-authenticated user progression & Wanted Poster profile into Firestore
   * adhering strictly to `firebase-blueprint.json` & `firestore.rules` (debounced >= 1.5s).
   */
  private scheduleVerifiedFirestoreSync(): void {
    if (typeof window === 'undefined') return;
    if (this.firestoreSyncTimer !== null) {
      window.clearTimeout(this.firestoreSyncTimer);
    }
    this.firestoreSyncTimer = window.setTimeout(() => {
      void this.syncProfileToFirestoreNow();
    }, 1600);
  }

  private async syncProfileToFirestoreNow(): Promise<void> {
    const currentUser = auth.currentUser;
    const p = this.profile;
    if (!currentUser || !currentUser.emailVerified || !p || p.isGuest) return;

    const fbUid = currentUser.uid;
    const safeUsername = p.username.slice(0, 32).padEnd(2, '_');
    const safeRefCode = (p.referralCode || 'GLD777').replace(/[^A-Z0-9]/g, '').slice(0, 12).padEnd(6, '0');
    const todayIsoDate = new Date().toISOString().slice(0, 10);

    // 1. Sync Public Wanted Poster Profile (`/users_public/{uid}`) — Zero PII
    const pubPath = `users_public/${fbUid}`;
    try {
      const pubRef = doc(db, 'users_public', fbUid);
      const snap = await getDoc(pubRef);
      if (!snap.exists()) {
        await setDoc(pubRef, {
          uid: fbUid,
          username: safeUsername,
          bountyElo: Math.max(0, Math.min(50_000_000_000, p.bountyElo)),
          highestBounty: Math.max(0, Math.min(50_000_000_000, p.highestBounty)),
          rankTier: p.rankTier,
          wins: Math.max(0, p.wins),
          matchesPlayed: Math.max(0, p.matchesPlayed),
          showcaseFighterId: p.showcaseFighterId,
          showcaseSkinId: p.showcaseSkinId,
          posterFrameId: p.posterFrameId,
          isVip: Boolean(p.vipActive),
          isPublicLeaderboard: true,
          referralCode: safeRefCode,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(pubRef, {
          bountyElo: Math.max(0, Math.min(50_000_000_000, p.bountyElo)),
          highestBounty: Math.max(0, Math.min(50_000_000_000, p.highestBounty)),
          rankTier: p.rankTier,
          wins: Math.max(0, p.wins),
          matchesPlayed: Math.max(0, p.matchesPlayed),
          isVip: Boolean(p.vipActive),
          showcaseFighterId: p.showcaseFighterId,
          showcaseSkinId: p.showcaseSkinId,
          posterFrameId: p.posterFrameId,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, pubPath);
    }

    // 2. Sync Owner-Only Private Vault (`/users_private/{uid}`)
    const privPath = `users_private/${fbUid}`;
    try {
      const privRef = doc(db, 'users_private', fbUid);
      const privSnap = await getDoc(privRef);
      const safeEmail = (currentUser.email || p.email || 'captain@grandseaclash.app').slice(0, 160);
      if (!privSnap.exists()) {
        await setDoc(privRef, {
          uid: fbUid,
          email: safeEmail,
          gold: Math.max(0, p.gold),
          diamonds: Math.max(0, p.diamonds),
          vipLevel: p.vipActive ? 1 : 0,
          passXp: Math.max(0, p.passXp),
          isPremiumPass: Boolean(p.isPremiumPass),
          loginStreak: Math.max(0, p.loginStreak),
          lastLoginDate: todayIsoDate,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(privRef, {
          email: safeEmail,
          gold: Math.max(0, p.gold),
          diamonds: Math.max(0, p.diamonds),
          vipLevel: p.vipActive ? 1 : 0,
          passXp: Math.max(0, p.passXp),
          isPremiumPass: Boolean(p.isPremiumPass),
          loginStreak: Math.max(0, p.loginStreak),
          lastLoginDate: todayIsoDate,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, privPath);
    }
  }

  // ==================== ECONOMY & LIVE-OPS ACTIONS ====================

  private makeIdempotencyKey(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }

  async purchaseItem(params: {
    itemType:
      | 'FIGHTER'
      | 'SKIN'
      | 'SKILL_VARIANT'
      | 'AWAKEN_TIER'
      | 'COSMETIC'
      | 'RUNE'
      | 'SKILL_SCROLL'
      | 'CUSTOM_SKILL'
      | 'COMBO_TECH';
    itemId: string;
    fighterId?: FighterId;
    currency: 'GOLD' | 'DIAMONDS';
  }): Promise<ClientUserProfile> {
    const data = await this.apiRequest<{ profile: ClientUserProfile }>('/api/shop/purchase', 'POST', {
      ...params,
      idempotencyKey: this.makeIdempotencyKey(`buy_${params.itemType}_${params.itemId}`),
    });
    this.profile = data.profile;
    this.emitProfile();
    return data.profile;
  }

  async upgradeRune(
    runeId: string,
    currency: 'GOLD' | 'DIAMONDS'
  ): Promise<{ profile: ClientUserProfile }> {
    const res = await this.apiRequest<{ profile: ClientUserProfile }>('/api/runes/upgrade', 'POST', {
      runeId,
      currency,
    });
    this.profile = res.profile;
    this.emitProfile();
    return res;
  }

  async unlockRuneRing(
    currency: 'GOLD' | 'DIAMONDS'
  ): Promise<{ profile: ClientUserProfile }> {
    const res = await this.apiRequest<{ profile: ClientUserProfile }>(
      '/api/runes/unlock-ring',
      'POST',
      { currency }
    );
    this.profile = res.profile;
    this.emitProfile();
    return res;
  }

  async equipLoadout(params: {
    username?: string;
    showcaseFighterId?: FighterId;
    posterFrameId?: string;
    equippedSquadIds?: [FighterId, FighterId, FighterId];
    fighterLoadout?: {
      fighterId: FighterId;
      equippedSkinId?: string;
      equippedSkill1Id?: string;
      equippedSkill2Id?: string;
      equippedKoEffectId?: string;
      equippedRuneIds?: (string | null)[];
      equippedScrollIds?: Partial<Record<ScrollSlot, string>>;
      equippedCustomSkills?: CustomSkillBinding[];
      equippedComboTechs?: string[];
    };
  }): Promise<ClientUserProfile> {
    const data = await this.apiRequest<{ profile: ClientUserProfile }>('/api/loadout/equip', 'POST', params);
    this.profile = data.profile;
    this.emitProfile();
    return data.profile;
  }

  async claimDailyLogin(): Promise<{
    reward: { day: number; gold: number; diamonds: number; label: string };
    profile: ClientUserProfile;
  }> {
    const res = await this.apiRequest<{
      reward: { day: number; gold: number; diamonds: number; label: string };
      profile: ClientUserProfile;
    }>('/api/login-reward/claim', 'POST', {});
    this.profile = res.profile;
    this.emitProfile();
    return res;
  }

  async claimQuest(questId: string): Promise<{ profile: ClientUserProfile; unlockedRuneId?: string | null }> {
    const res = await this.apiRequest<{ profile: ClientUserProfile; unlockedRuneId?: string | null }>(
      '/api/quests/claim',
      'POST',
      {
        questId,
      }
    );
    this.profile = res.profile;
    this.emitProfile();
    return res;
  }

  async claimActivityChest(threshold: number): Promise<ClientUserProfile> {
    const res = await this.apiRequest<{ profile: ClientUserProfile }>(
      '/api/quests/activity-chest',
      'POST',
      { threshold }
    );
    this.profile = res.profile;
    this.emitProfile();
    return res.profile;
  }

  async claimVipDaily(): Promise<ClientUserProfile> {
    const res = await this.apiRequest<{ profile: ClientUserProfile }>('/api/vip/claim-daily', 'POST', {});
    this.profile = res.profile;
    this.emitProfile();
    return res.profile;
  }

  async unlockPremiumPass(): Promise<ClientUserProfile> {
    const res = await this.apiRequest<{ profile: ClientUserProfile }>(
      '/api/pass/unlock-premium',
      'POST',
      { idempotencyKey: this.makeIdempotencyKey('pass_prem') }
    );
    this.profile = res.profile;
    this.emitProfile();
    return res.profile;
  }

  async claimPassTier(tier: number, track: 'FREE' | 'PREMIUM'): Promise<ClientUserProfile> {
    const res = await this.apiRequest<{ profile: ClientUserProfile }>('/api/pass/claim-tier', 'POST', {
      tier,
      track,
    });
    this.profile = res.profile;
    this.emitProfile();
    return res.profile;
  }

  async claimReferralMilestone(count: number): Promise<ClientUserProfile> {
    const res = await this.apiRequest<{ profile: ClientUserProfile }>(
      '/api/referral/claim-milestone',
      'POST',
      { count }
    );
    this.profile = res.profile;
    this.emitProfile();
    return res.profile;
  }

  async claimRewardedAd(placement: 'DOUBLE_MATCH_GOLD' | 'DAILY_PIRATE_WHEEL'): Promise<{
    bonusGold: number;
    bonusDiamonds: number;
    label: string;
    profile: ClientUserProfile;
  }> {
    const res = await this.apiRequest<{
      bonusGold: number;
      bonusDiamonds: number;
      label: string;
      profile: ClientUserProfile;
    }>('/api/ads/claim-reward', 'POST', { placement });
    this.profile = res.profile;
    this.emitProfile();
    return res;
  }

  async createTopUpOrder(
    packageId: string,
    provider: 'PAYPAL' | 'VIETQR' | 'STRIPE' | 'SANDBOX'
  ): Promise<CreatedPaymentOrderResponse> {
    return this.apiRequest<CreatedPaymentOrderResponse>('/api/payments/create-order', 'POST', {
      packageId,
      provider,
    });
  }

  async fetchPayPalConfig(): Promise<PayPalConfigResponse> {
    return this.apiRequest<PayPalConfigResponse>('/api/payments/paypal-config', 'GET');
  }

  async createPayPalOrder(packageId: string): Promise<CreatedPayPalOrderResponse> {
    return this.apiRequest<CreatedPayPalOrderResponse>(
      '/api/payments/paypal/create-order',
      'POST',
      { packageId }
    );
  }

  async capturePayPalOrder(
    orderId: string,
    paypalOrderId?: string | null
  ): Promise<ClientUserProfile> {
    const res = await this.apiRequest<{ profile: ClientUserProfile }>(
      '/api/payments/paypal/capture-order',
      'POST',
      {
        orderId,
        paypalOrderId: paypalOrderId ?? undefined,
      }
    );
    if (res.profile) {
      this.profile = res.profile;
      this.emitProfile();
    }
    return res.profile;
  }

  async completeSandboxOrder(orderId: string): Promise<ClientUserProfile> {
    const res = await this.apiRequest<{ profile: ClientUserProfile }>(
      '/api/payments/sandbox-complete',
      'POST',
      { orderId }
    );
    if (res.profile) {
      this.profile = res.profile;
      this.emitProfile();
    }
    return res.profile;
  }

  async verifyVietQrOrder(
    orderId: string,
    txRef?: string
  ): Promise<VietQrVerifyOrderResponse> {
    const res = await this.apiRequest<VietQrVerifyOrderResponse>(
      '/api/payments/vietqr/verify-order',
      'POST',
      { orderId, txRef: txRef || undefined }
    );
    if (res.profile) {
      this.profile = res.profile;
      this.emitProfile();
    }
    return res;
  }

  async fetchLeaderboard(): Promise<LeaderboardEntry[]> {
    const res = await this.apiRequest<{ leaderboard: LeaderboardEntry[] }>('/api/leaderboard', 'GET');
    return res.leaderboard ?? [];
  }

  async settleOfflineMatch(params: {
    didWin: boolean;
    damageDealt: number;
    maxCombo: number;
  }): Promise<MatchSettlementPayload | null> {
    if (!inMemorySessionToken) return null;
    const res = await this.apiRequest<{
      settlement: MatchSettlementPayload | null;
      profile: ClientUserProfile;
    }>('/api/matches/offline-settle', 'POST', params);
    if (res.profile) {
      this.profile = res.profile;
      this.emitProfile();
    }
    if (res.settlement) {
      this.updateRt({ latestSettlement: res.settlement });
    }
    return res.settlement;
  }

  async refreshProfile(): Promise<ClientUserProfile | null> {
    if (!inMemorySessionToken) return null;
    const res = await this.apiRequest<{ profile: ClientUserProfile }>('/api/profile', 'GET');
    this.profile = res.profile;
    this.emitProfile();
    return res.profile;
  }

  // ==================== REALTIME WEBSOCKET MULTIPLAYER ====================

  private connectWebSocket(): void {
    if (typeof window === 'undefined' || !inMemorySessionToken) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    const socket = new WebSocket(wsUrl);
    this.ws = socket;

    socket.onopen = () => {
      this.updateRt({ wsConnected: true, lastErrorNotice: null });
      if (inMemorySessionToken) {
        this.sendWs({ type: 'auth', token: inMemorySessionToken });
      }
      if (this.pingInterval !== null) window.clearInterval(this.pingInterval);
      this.pingInterval = window.setInterval(() => {
        this.sendWs({ type: 'ping', clientTime: Date.now() });
      }, 4000);
    };

    socket.onmessage = (ev) => {
      try {
        const packet = JSON.parse(String(ev.data)) as ServerWsPacket;
        this.handleServerWsPacket(packet);
      } catch {
        // Ignore malformed packets
      }
    };

    socket.onclose = () => {
      this.updateRt({ wsConnected: false });
      if (this.pingInterval !== null) {
        window.clearInterval(this.pingInterval);
        this.pingInterval = null;
      }
      if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = window.setTimeout(() => {
        this.connectWebSocket();
      }, 2500);
    };
  }

  private handleServerWsPacket(packet: ServerWsPacket): void {
    switch (packet.type) {
      case 'auth_ok':
        this.updateRt({ onlinePlayers: packet.onlinePlayers });
        break;
      case 'pong':
        this.updateRt({ pingMs: Math.max(4, Math.round(Date.now() - packet.clientTime)) });
        break;
      case 'queue_status':
        this.updateRt({
          queueStatus: {
            mode: packet.mode,
            elapsedSec: packet.elapsedSec,
            estimatedBotBackfillSec: packet.estimatedBotBackfillSec,
          },
        });
        break;
      case 'private_room_ready':
        this.updateRt({
          queueStatus: null,
          privateRoom: {
            roomCode: packet.roomCode,
            mode: packet.mode,
            host: packet.host,
          },
        });
        break;
      case 'draft_state':
        this.updateRt({
          queueStatus: null,
          privateRoom: null,
          draftState: packet,
        });
        break;
      case 'match_start':
        this.updateRt({
          queueStatus: null,
          privateRoom: null,
          draftState: null,
          activeMatchStart: packet,
          latestSettlement: null,
        });
        break;
      case 'room_snapshot':
        this.updateRt({ latestRoomSnapshot: packet });
        break;
      case 'match_settled':
        this.updateRt({
          latestSettlement: packet.settlement,
          activeMatchStart: null,
          latestRoomSnapshot: null,
        });
        void this.refreshProfile();
        break;
      case 'error_notice':
        this.updateRt({ lastErrorNotice: packet.message });
        break;
    }

    for (const handler of this.packetHandlers) {
      handler(packet);
    }
  }

  sendWs(packet: ClientWsPacket): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(packet));
    }
  }

  joinMatchmakingQueue(
    mode: OnlineQueueMode,
    fighterId?: FighterId,
    squadIds?: [FighterId, FighterId, FighterId]
  ): void {
    const p = this.profile;
    const chosenFighter = fighterId ?? p?.showcaseFighterId ?? 'luffy';
    const chosenSquad = squadIds ?? p?.equippedSquadIds ?? [chosenFighter, 'zoro', 'sanji'];
    const skinId = p?.loadouts[chosenFighter]?.equippedSkinId ?? p?.showcaseSkinId ?? 'skin_default';
    this.sendWs({
      type: 'queue_join',
      mode,
      fighterId: chosenFighter,
      squadIds: chosenSquad,
      skinId,
    });
  }

  cancelQueue(): void {
    this.sendWs({ type: 'queue_cancel' });
    this.updateRt({ queueStatus: null });
  }

  createPrivateRoom(mode: OnlineQueueMode = 'RANKED_1V1', fighterId?: FighterId): void {
    const p = this.profile;
    const chosenFighter = fighterId ?? p?.showcaseFighterId ?? 'luffy';
    const chosenSquad = p?.equippedSquadIds ?? [chosenFighter, 'zoro', 'sanji'];
    const skinId = p?.loadouts[chosenFighter]?.equippedSkinId ?? 'skin_default';
    this.sendWs({
      type: 'room_create_private',
      mode,
      fighterId: chosenFighter,
      squadIds: chosenSquad,
      skinId,
    });
  }

  joinPrivateRoom(roomCode: string, fighterId?: FighterId): void {
    const p = this.profile;
    const chosenFighter = fighterId ?? p?.showcaseFighterId ?? 'luffy';
    const chosenSquad = p?.equippedSquadIds ?? [chosenFighter, 'zoro', 'sanji'];
    const skinId = p?.loadouts[chosenFighter]?.equippedSkinId ?? 'skin_default';
    this.sendWs({
      type: 'room_join_private',
      roomCode: roomCode.trim().toUpperCase(),
      fighterId: chosenFighter,
      squadIds: chosenSquad,
      skinId,
    });
  }

  leaveRoom(): void {
    this.sendWs({ type: 'room_leave' });
    this.updateRt({
      privateRoom: null,
      draftState: null,
      activeMatchStart: null,
      latestRoomSnapshot: null,
    });
  }

  selectDraftFighter(params: {
    fighterId: FighterId;
    squadIds?: [FighterId, FighterId, FighterId];
    skinId?: string;
    stageId?: string;
    locked: boolean;
  }): void {
    this.sendWs({
      type: 'draft_select',
      ...params,
    });
  }

  clearSettlement(): void {
    this.updateRt({ latestSettlement: null });
  }
}

export const liveOpsClient = new LiveOpsClientController();
