import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import {
  ADVANCED_OBSERVATION_HAKI_ITEM_ID,
  ALL_FIGHTER_IDS,
  FIGHTER_CATALOG,
  MAX_VIP_LEVEL,
  resolvePlayerVipStatus,
  RUNE_CATALOG,
  RUNE_MAX_LEVEL,
  SKILL_SCROLL_CATALOG,
  SKIN_CATALOG,
  TOPUP_PACKAGES,
  VIP_MONTHLY_CONFIG,
  VIP_TIERS_CATALOG,
  type FighterId,
} from '../../shared/economyCatalog.ts';
import {
  computeAccountLevelState,
  getTotalXpForLevel,
  MAX_ACCOUNT_LEVEL,
  MIN_ACCOUNT_LEVEL,
} from '../../shared/accountProgressionCatalog.ts';
import {
  calculateBountyRankTier,
  MIN_BOUNTY_ELO,
  type BountyRankTier,
} from '../../shared/combatConstants.ts';
import {
  COMBO_TECHNIQUE_CATALOG,
  CUSTOM_SKILL_CATALOG,
} from '../../shared/customSkillsCatalog.ts';
import { ALL_PET_IDS } from '../../shared/petsCatalog.ts';
import { normalizeRankedRp } from '../../shared/rankedLadder.ts';
import {
  ALL_SHIP_IDS,
  clampShipLevel,
  DEFAULT_STARTER_SHIP_ID,
  isValidShipId,
  MAX_SHIP_LEVEL,
  SHIPS_CATALOG,
} from '../../shared/shipsCatalog.ts';
import type { OnlineHubMetrics } from './rooms.ts';
import {
  extractRequestSessionToken,
  hashPassword,
  verifyPassword,
  verifySessionToken,
} from './auth.ts';
import {
  createDefaultLoadout,
  getUtcDayKey,
  isRealHumanPlayerAccount,
  isRealUserAccount,
  isSystemAdminAccount,
  liveOpsStore,
  type LiveOpsDatabaseSchema,
  type ServerUserAccount,
} from './store.ts';
import {
  deleteSocialProfileForUid,
  purgeNonRealSocialProfiles,
} from './socialProfileService.ts';
import {
  ensureMasterAdminAccount,
  fulfillPaymentOrder,
  isUserVipActive,
  MASTER_ADMIN_DEFAULT_PASSWORD,
  MASTER_ADMIN_EMAIL,
  serializeClientProfile,
  SERVER_PETS_RULES,
} from './services.ts';

// ==================== CONSTANTS & CONFINED PERSISTENCE ====================

export const ADMIN_PASSCODE: string =
  process.env.ADMIN_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const ADMIN_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ADMIN_WRITE_COALESCE_MS = 500;
const MAX_DAILY_VISITOR_HASHES = 25_000;
const MAX_HOURLY_VISITOR_HASHES = 10_000;
const MAX_SOURCE_VISITOR_HASHES = 10_000;
const MAX_ATTRIBUTION_MEMORY = 25_000;
const MAX_DAILY_RETENTION_DAYS = 60;
const MAX_HOURLY_RETENTION_HOURS = 72;

const DATA_BASE_DIR = path.resolve(process.cwd(), '.data');
const ADMIN_DB_FILE_PATH = path.resolve(DATA_BASE_DIR, 'admin_liveops.json');

function assertConfinedDataPath(targetPath: string): void {
  const normalizedBase = DATA_BASE_DIR.endsWith(path.sep)
    ? DATA_BASE_DIR
    : DATA_BASE_DIR + path.sep;
  if (!targetPath.startsWith(normalizedBase)) {
    throw new Error('Invalid admin storage path outside confined data directory.');
  }
}

function getAdminSigningKey(): Buffer {
  return crypto
    .createHash('sha256')
    .update(
      `gld_admin_hmac_v1:${ADMIN_PASSCODE}:${process.env.SESSION_SIGNING_SECRET || 'grandline_admin_sig'}`
    )
    .digest();
}

// ==================== DATA TYPES & SCHEMAS ====================

export type AdminPromoCtaTab =
  | 'TOPUP'
  | 'CREW_INVITE'
  | 'EVENTS'
  | 'SHOP_VIP'
  | 'ROSTER'
  | 'BOUNTY_PASS';

export interface AdminPromoCampaign {
  id: string;
  title: string;
  subtitle: string;
  badgeText: string;
  bonusDiamondsPct: number;
  discountPct: number;
  ctaTab: AdminPromoCtaTab | string;
  ctaLabel: string;
  accentColor: string;
  active: boolean;
  priority: number;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminGiftcode {
  code: string;
  gold: number;
  diamonds: number;
  sHeroTickets: number;
  fighterId: FighterId | null;
  petId: string | null;
  maxUses: number;
  usedCount: number;
  redeemedUids: string[];
  active: boolean;
  note: string;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminGiftcodeSummary {
  code: string;
  gold: number;
  diamonds: number;
  sHeroTickets: number;
  fighterId: FighterId | null;
  petId: string | null;
  maxUses: number;
  usedCount: number;
  remainingUses: number;
  active: boolean;
  note: string;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DailyTrafficBucket {
  date: string;
  pageviews: number;
  uniqueVisitorHashes: string[];
}

export interface HourlyTrafficBucket {
  hourKey: string;
  pageviews: number;
  uniqueVisitorHashes: string[];
}

export interface MarketingSourceRecord {
  source: string;
  utmMedium: string;
  utmCampaign: string;
  visits: number;
  uniqueVisitorHashes: string[];
  conversions: number;
  lastSeenAt: string;
}

export type HostnameBucketKey =
  | 'grandline.voxadub.indevs.in'
  | 'onepiece.voxadub.indevs.in'
  | 'grandlineduel.voxadub.indevs.in'
  | 'localhost / other';

export type EntryPathBucketKey = 'landing' | 'play_app' | 'bootstrap' | 'admin' | 'other';
export type DeviceBucketKey = 'Mobile' | 'Tablet' | 'Desktop';

export interface AdminLiveOpsPersistedSchema {
  totalPageviews: number;
  totalUniqueVisitorsApprox: number;
  dailyTraffic: Record<string, DailyTrafficBucket>;
  hourlyTraffic: Record<string, HourlyTrafficBucket>;
  domainCounts: Record<HostnameBucketKey, number>;
  entryPathCounts: Record<EntryPathBucketKey, number>;
  deviceCounts: Record<DeviceBucketKey, number>;
  marketingSources: Record<string, MarketingSourceRecord>;
  promos: AdminPromoCampaign[];
  giftcodes: Record<string, AdminGiftcode>;
  updatedAt: string;
}

export type AdminUserAuthType = 'GOOGLE' | 'EMAIL' | 'GUEST';

export interface AdminUserCrmRow {
  uid: string;
  username: string;
  email: string | null;
  authType: AdminUserAuthType;
  isGuest: boolean;
  isAdmin: boolean;
  isSuspended: boolean;
  gold: number;
  diamonds: number;
  bountyElo: number;
  highestBounty: number;
  rankTier: BountyRankTier;
  rankedRp: number;
  accountLevel: number;
  accountXp: number;
  vipLevel: number;
  vipPoints: number;
  vipActive: boolean;
  isVipActive: boolean;
  vipExpiresAt: string | null;
  vipExpiresAtMs: number;
  isPremiumPass: boolean;
  sHeroTickets: number;
  loginStreak: number;
  showcaseFighterId: FighterId;
  showcaseSkinId: string;
  wins: number;
  losses: number;
  matchesPlayed: number;
  ownedFightersCount: number;
  ownedFighters: FighterId[];
  maxAwakenTiersByFighter: Record<string, number>;
  ownedSkinsCount: number;
  ownedSkins: string[];
  ownedPetsCount: number;
  ownedPets: string[];
  equippedPetId: string | null;
  ownedShipsCount: number;
  ownedShips: string[];
  shipLevels: Record<string, number>;
  equippedShipId: string;
  ownedSkillScrolls: string[];
  hasFutureSightHaki: boolean;
  unlockedRuneRings: number;
  referralCode: string;
  referredByUid: string | null;
  qualifiedInviteesCount: number;
  firstTopUpClaimed: boolean;
  paidOrdersCount: number;
  totalPaidVnd: number;
  totalSpentVnd: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminGrantPayload {
  // Currencies & Balances
  gold?: number;
  setGold?: number;
  diamonds?: number;
  setDiamonds?: number;
  sHeroTickets?: number;
  setSHeroTickets?: number;
  vipPoints?: number;
  vipDays?: number;
  setVipLevel?: number;

  // Bounty, Ranked RP & Account Level (1..100)
  bountyDelta?: number;
  setBountyElo?: number;
  rankedRpDelta?: number;
  setRankedRp?: number;
  setAccountLevel?: number;

  // Heroes & Full 4-Stage Awakenings
  fighterId?: string;
  fighterIds?: string[];
  revokeFighterId?: string;
  awakenFighterId?: string;
  unlockAllFighters?: boolean;
  maxAllAwakenTiers?: boolean;

  // 3D Skins (103 Outfits), Ships (Lv.1-10), Pets, Scrolls & Rune Rings
  skinId?: string;
  unlockAllSkins?: boolean;
  shipId?: string | null;
  shipLevel?: number;
  unlockAllShipsMax?: boolean;
  petId?: string;
  unlockAllPets?: boolean;
  grantFutureSightHaki?: boolean;
  unlockAllScrolls?: boolean;
  unlockAllRuneRings?: boolean;

  // Account Administration
  newUsername?: string;
  newPassword?: string;
  isSuspended?: boolean;
}

// ==================== DEFAULT SEEDED PROMOS & GIFTCODES ====================

function buildDefaultSeededPromos(nowIso: string): AdminPromoCampaign[] {
  return [
    {
      id: 'promo_first_topup_luffy',
      title: 'Nạp Đầu Tặng Vĩnh Viễn Luffy Sau Time-Skip (SS) + X2 Kim Cương',
      subtitle:
        'Nạp gói bất kỳ mở khóa ngay Luffy Sau Time-Skip (mở sẵn Gear 4 Boundman/Snakeman) + Nhân đôi 100% Kim Cương gói đầu!',
      badgeText: 'HOT · NẠP ĐẦU',
      bonusDiamondsPct: 100,
      discountPct: 0,
      ctaTab: 'TOPUP',
      ctaLabel: 'Nạp Đầu Nhận Luffy SS',
      accentColor: '#f59e0b',
      active: true,
      priority: 100,
      startsAt: null,
      endsAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'promo_mutual_s_hero',
      title: 'Sự Kiện Nhập Mã Đồng Đội — Nhận Vé Quay Tướng Hạng S Miễn Phí',
      subtitle:
        'Nhập mã mời của bạn bè hoặc chia sẻ mã cá nhân để cả hai cùng nhận Vé Quay Tướng Hạng S (Zoro, Law, Boa Hancock, Jinbe)!',
      badgeText: 'VIRAL · MỜI BẠN',
      bonusDiamondsPct: 0,
      discountPct: 0,
      ctaTab: 'CREW_INVITE',
      ctaLabel: 'Nhập Mã Nhận Vé Hạng S',
      accentColor: '#10b981',
      active: true,
      priority: 90,
      startsAt: null,
      endsAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'promo_bounty_100m_mastery',
      title: 'Đua Top Truy Nã 100,000,000 Beri — Mở Khóa Thức Tỉnh Trái Ác Quỷ & Tam Sắc Haki',
      subtitle:
        'Cán mốc 100 Triệu Beri để khai mở hệ thống Tinh Luyện Trái Ác Quỷ & Haki Lv.10 cùng Quỹ Trưởng Thành trả dần 3,520 Kim Cương theo mốc truy nã!',
      badgeText: 'CÀY RANK',
      bonusDiamondsPct: 25,
      discountPct: 0,
      ctaTab: 'EVENTS',
      ctaLabel: 'Đua Truy Nã Ngay',
      accentColor: '#a855f7',
      active: true,
      priority: 80,
      startsAt: null,
      endsAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'promo_pet_sanctuary_launch',
      title: 'Ra Mắt Khu Bảo Tồn Thú Cưng 3D — Săn Hải Cẩu Dugong & Laboon Miễn Phí',
      subtitle:
        'Thu phục 10 Thú Cưng 3D nguyên tác One Piece đi theo sau lưng tại Sảnh & Đấu Trường: Dugong, Laboon, Bepo, Zeus, Chopper Chibi!',
      badgeText: 'MỚI · PET 3D',
      bonusDiamondsPct: 15,
      discountPct: 20,
      ctaTab: 'SHOP_VIP',
      ctaLabel: 'Khám Phá Khu Thú Cưng 3D',
      accentColor: '#38bdf8',
      active: true,
      priority: 70,
      startsAt: null,
      endsAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

function buildDefaultSeededGiftcodes(nowIso: string): Record<string, AdminGiftcode> {
  return {
    TANTHU1M: {
      code: 'TANTHU1M',
      gold: 5_000,
      diamonds: 88,
      sHeroTickets: 1,
      fighterId: null,
      petId: null,
      maxUses: 5_000,
      usedCount: 0,
      redeemedUids: [],
      active: true,
      note: 'Quà Tân Thủ Ra Khơi',
      expiresAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    ONEPIECE3D: {
      code: 'ONEPIECE3D',
      gold: 8_800,
      diamonds: 120,
      sHeroTickets: 0,
      fighterId: null,
      petId: null,
      maxUses: 2_000,
      usedCount: 0,
      redeemedUids: [],
      active: true,
      note: 'Code Quảng Bá Landing Page',
      expiresAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    VIPGRANDLINE: {
      code: 'VIPGRANDLINE',
      gold: 15_000,
      diamonds: 250,
      sHeroTickets: 1,
      fighterId: null,
      petId: null,
      maxUses: 500,
      usedCount: 0,
      redeemedUids: [],
      active: true,
      note: 'Code Sự Kiện Livestream / KOL',
      expiresAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  };
}

function createFreshAdminSchema(): AdminLiveOpsPersistedSchema {
  const nowIso = new Date().toISOString();
  return {
    totalPageviews: 0,
    totalUniqueVisitorsApprox: 0,
    dailyTraffic: {},
    hourlyTraffic: {},
    domainCounts: {
      'grandline.voxadub.indevs.in': 0,
      'onepiece.voxadub.indevs.in': 0,
      'grandlineduel.voxadub.indevs.in': 0,
      'localhost / other': 0,
    },
    entryPathCounts: {
      landing: 0,
      play_app: 0,
      bootstrap: 0,
      admin: 0,
      other: 0,
    },
    deviceCounts: {
      Mobile: 0,
      Tablet: 0,
      Desktop: 0,
    },
    marketingSources: {},
    promos: buildDefaultSeededPromos(nowIso),
    giftcodes: buildDefaultSeededGiftcodes(nowIso),
    updatedAt: nowIso,
  };
}

// ==================== COALESCED NON-BLOCKING ADMIN STORE ====================

class AdminLiveOpsEngine {
  private data: AdminLiveOpsPersistedSchema;
  private dirty = false;
  private writeTimer: ReturnType<typeof setTimeout> | null = null;
  private writingPromise: Promise<void> | null = null;
  private dirEnsured = false;

  // O(1) in-memory sets synced with bounded persisted arrays so 1,000+ CCU hits never scan arrays
  private readonly dailyHashSets = new Map<string, Set<string>>();
  private readonly hourlyHashSets = new Map<string, Set<string>>();
  private readonly sourceHashSets = new Map<string, Set<string>>();
  private readonly visitorSourceAttribution = new Map<string, string>();

  private cachedActivePromos: AdminPromoCampaign[] | null = null;
  private cachedActivePromosExpiresAt = 0;

  constructor() {
    this.data = this.loadFromDisk();
    this.hydrateSetsFromData();
  }

  private hydrateSetsFromData(): void {
    this.dailyHashSets.clear();
    this.hourlyHashSets.clear();
    this.sourceHashSets.clear();

    for (const [dayKey, bucket] of Object.entries(this.data.dailyTraffic)) {
      if (Array.isArray(bucket.uniqueVisitorHashes)) {
        const capped = bucket.uniqueVisitorHashes.slice(0, MAX_DAILY_VISITOR_HASHES);
        bucket.uniqueVisitorHashes = capped;
        this.dailyHashSets.set(dayKey, new Set(capped));
      } else {
        bucket.uniqueVisitorHashes = [];
        this.dailyHashSets.set(dayKey, new Set());
      }
    }

    for (const [hourKey, bucket] of Object.entries(this.data.hourlyTraffic)) {
      if (Array.isArray(bucket.uniqueVisitorHashes)) {
        const capped = bucket.uniqueVisitorHashes.slice(0, MAX_HOURLY_VISITOR_HASHES);
        bucket.uniqueVisitorHashes = capped;
        this.hourlyHashSets.set(hourKey, new Set(capped));
      } else {
        bucket.uniqueVisitorHashes = [];
        this.hourlyHashSets.set(hourKey, new Set());
      }
    }

    for (const [srcKey, rec] of Object.entries(this.data.marketingSources)) {
      if (Array.isArray(rec.uniqueVisitorHashes)) {
        const capped = rec.uniqueVisitorHashes.slice(0, MAX_SOURCE_VISITOR_HASHES);
        rec.uniqueVisitorHashes = capped;
        this.sourceHashSets.set(srcKey, new Set(capped));
      } else {
        rec.uniqueVisitorHashes = [];
        this.sourceHashSets.set(srcKey, new Set());
      }
    }
  }

  private loadFromDisk(): AdminLiveOpsPersistedSchema {
    try {
      assertConfinedDataPath(ADMIN_DB_FILE_PATH);
      if (fs.existsSync(ADMIN_DB_FILE_PATH)) {
        const raw = fs.readFileSync(ADMIN_DB_FILE_PATH, 'utf8');
        const parsed = JSON.parse(raw) as Partial<AdminLiveOpsPersistedSchema>;
        const fresh = createFreshAdminSchema();
        return {
          totalPageviews:
            typeof parsed.totalPageviews === 'number' && Number.isFinite(parsed.totalPageviews)
              ? Math.max(0, Math.floor(parsed.totalPageviews))
              : 0,
          totalUniqueVisitorsApprox:
            typeof parsed.totalUniqueVisitorsApprox === 'number' &&
            Number.isFinite(parsed.totalUniqueVisitorsApprox)
              ? Math.max(0, Math.floor(parsed.totalUniqueVisitorsApprox))
              : 0,
          dailyTraffic:
            parsed.dailyTraffic && typeof parsed.dailyTraffic === 'object'
              ? parsed.dailyTraffic
              : {},
          hourlyTraffic:
            parsed.hourlyTraffic && typeof parsed.hourlyTraffic === 'object'
              ? parsed.hourlyTraffic
              : {},
          domainCounts: {
            ...fresh.domainCounts,
            ...(parsed.domainCounts ?? {}),
          },
          entryPathCounts: {
            ...fresh.entryPathCounts,
            ...(parsed.entryPathCounts ?? {}),
          },
          deviceCounts: {
            ...fresh.deviceCounts,
            ...(parsed.deviceCounts ?? {}),
          },
          marketingSources:
            parsed.marketingSources && typeof parsed.marketingSources === 'object'
              ? parsed.marketingSources
              : {},
          promos: Array.isArray(parsed.promos) ? parsed.promos : fresh.promos,
          giftcodes:
            parsed.giftcodes && typeof parsed.giftcodes === 'object'
              ? parsed.giftcodes
              : fresh.giftcodes,
          updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : fresh.updatedAt,
        };
      }
    } catch (err) {
      console.warn('[AdminLiveOps] Initializing fresh admin_liveops.json:', err);
    }

    const seeded = createFreshAdminSchema();
    // Persist initial seed asynchronously on first boot
    queueMicrotask(() => {
      this.scheduleFlush();
    });
    return seeded;
  }

  private pruneOldTelemetryBuckets(): void {
    const dayKeys = Object.keys(this.data.dailyTraffic).sort();
    if (dayKeys.length > MAX_DAILY_RETENTION_DAYS) {
      const toRemove = dayKeys.slice(0, dayKeys.length - MAX_DAILY_RETENTION_DAYS);
      for (const k of toRemove) {
        delete this.data.dailyTraffic[k];
        this.dailyHashSets.delete(k);
      }
    }

    const hourKeys = Object.keys(this.data.hourlyTraffic).sort();
    if (hourKeys.length > MAX_HOURLY_RETENTION_HOURS) {
      const toRemove = hourKeys.slice(0, hourKeys.length - MAX_HOURLY_RETENTION_HOURS);
      for (const k of toRemove) {
        delete this.data.hourlyTraffic[k];
        this.hourlyHashSets.delete(k);
      }
    }
  }

  public invalidateActivePromosCache(): void {
    this.cachedActivePromos = null;
    this.cachedActivePromosExpiresAt = 0;
  }

  public scheduleFlush(): void {
    this.dirty = true;
    this.data.updatedAt = new Date().toISOString();
    if (this.writeTimer) return;
    this.writeTimer = setTimeout(() => {
      this.writeTimer = null;
      void this.flushAsync();
    }, ADMIN_WRITE_COALESCE_MS);
    this.writeTimer.unref?.();
  }

  public async flushAsync(): Promise<void> {
    if (this.writingPromise) {
      return this.writingPromise;
    }
    if (!this.dirty) {
      return;
    }

    const doWrite = async () => {
      this.dirty = false;
      try {
        assertConfinedDataPath(ADMIN_DB_FILE_PATH);
        if (!this.dirEnsured) {
          await fs.promises.mkdir(DATA_BASE_DIR, { recursive: true });
          this.dirEnsured = true;
        }
        this.pruneOldTelemetryBuckets();
        const tmpFile = `${ADMIN_DB_FILE_PATH}.tmp`;
        assertConfinedDataPath(tmpFile);
        const payload = JSON.stringify(this.data);
        await fs.promises.writeFile(tmpFile, payload, 'utf8');
        await fs.promises.rename(tmpFile, ADMIN_DB_FILE_PATH);
      } catch (err) {
        this.dirty = true;
        console.error('[AdminLiveOps] Async write-behind failed:', err);
      } finally {
        this.writingPromise = null;
        if (this.dirty) {
          this.scheduleFlush();
        }
      }
    };

    this.writingPromise = doWrite();
    return this.writingPromise;
  }

  public flushSyncIfDirty(): void {
    if (!this.dirty) return;
    if (this.writeTimer) {
      clearTimeout(this.writeTimer);
      this.writeTimer = null;
    }
    try {
      assertConfinedDataPath(ADMIN_DB_FILE_PATH);
      if (!this.dirEnsured && !fs.existsSync(DATA_BASE_DIR)) {
        fs.mkdirSync(DATA_BASE_DIR, { recursive: true });
        this.dirEnsured = true;
      }
      this.pruneOldTelemetryBuckets();
      const tmpFile = `${ADMIN_DB_FILE_PATH}.sync.tmp`;
      assertConfinedDataPath(tmpFile);
      fs.writeFileSync(tmpFile, JSON.stringify(this.data), 'utf8');
      fs.renameSync(tmpFile, ADMIN_DB_FILE_PATH);
      this.dirty = false;
    } catch (err) {
      console.error('[AdminLiveOps] Sync shutdown flush failed:', err);
    }
  }

  public getState(): AdminLiveOpsPersistedSchema {
    return this.data;
  }

  public recordDailyVisitor(dayKey: string, fingerprint: string, countPageview: boolean): void {
    let bucket = this.data.dailyTraffic[dayKey];
    let set = this.dailyHashSets.get(dayKey);
    if (!bucket || !set) {
      bucket = { date: dayKey, pageviews: 0, uniqueVisitorHashes: [] };
      set = new Set<string>();
      this.data.dailyTraffic[dayKey] = bucket;
      this.dailyHashSets.set(dayKey, set);
    }
    if (countPageview) {
      bucket.pageviews += 1;
      this.data.totalPageviews += 1;
    }
    if (!set.has(fingerprint) && set.size < MAX_DAILY_VISITOR_HASHES) {
      set.add(fingerprint);
      bucket.uniqueVisitorHashes.push(fingerprint);
      this.data.totalUniqueVisitorsApprox += 1;
    }
  }

  public recordHourlyVisitor(hourKey: string, fingerprint: string, countPageview: boolean): void {
    let bucket = this.data.hourlyTraffic[hourKey];
    let set = this.hourlyHashSets.get(hourKey);
    if (!bucket || !set) {
      bucket = { hourKey, pageviews: 0, uniqueVisitorHashes: [] };
      set = new Set<string>();
      this.data.hourlyTraffic[hourKey] = bucket;
      this.hourlyHashSets.set(hourKey, set);
    }
    if (countPageview) {
      bucket.pageviews += 1;
    }
    if (!set.has(fingerprint) && set.size < MAX_HOURLY_VISITOR_HASHES) {
      set.add(fingerprint);
      bucket.uniqueVisitorHashes.push(fingerprint);
    }
  }

  public recordMarketingHit(
    source: string,
    utmMedium: string,
    utmCampaign: string,
    fingerprint: string,
    nowIso: string
  ): void {
    const key = source;
    let rec = this.data.marketingSources[key];
    let set = this.sourceHashSets.get(key);
    if (!rec || !set) {
      rec = {
        source,
        utmMedium: utmMedium || '-',
        utmCampaign: utmCampaign || '-',
        visits: 0,
        uniqueVisitorHashes: [],
        conversions: 0,
        lastSeenAt: nowIso,
      };
      set = new Set<string>();
      this.data.marketingSources[key] = rec;
      this.sourceHashSets.set(key, set);
    }
    rec.visits += 1;
    rec.lastSeenAt = nowIso;
    if (utmMedium && utmMedium !== '-') rec.utmMedium = utmMedium;
    if (utmCampaign && utmCampaign !== '-') rec.utmCampaign = utmCampaign;

    if (!set.has(fingerprint) && set.size < MAX_SOURCE_VISITOR_HASHES) {
      set.add(fingerprint);
      rec.uniqueVisitorHashes.push(fingerprint);
    }

    if (
      !this.visitorSourceAttribution.has(fingerprint) ||
      source !== 'Direct'
    ) {
      if (this.visitorSourceAttribution.size >= MAX_ATTRIBUTION_MEMORY) {
        const oldestKey = this.visitorSourceAttribution.keys().next().value;
        if (oldestKey) this.visitorSourceAttribution.delete(oldestKey);
      }
      this.visitorSourceAttribution.set(fingerprint, key);
    }
  }

  public recordConversionByFingerprint(fingerprint: string, fallbackSource?: string): void {
    const attributed = this.visitorSourceAttribution.get(fingerprint) || fallbackSource || 'Direct';
    const nowIso = new Date().toISOString();
    let rec = this.data.marketingSources[attributed];
    if (!rec) {
      rec = {
        source: attributed,
        utmMedium: attributed === 'Referral (?ref)' ? 'referral' : 'organic',
        utmCampaign: '-',
        visits: 1,
        uniqueVisitorHashes: [fingerprint],
        conversions: 0,
        lastSeenAt: nowIso,
      };
      this.data.marketingSources[attributed] = rec;
      this.sourceHashSets.set(attributed, new Set([fingerprint]));
    }
    rec.conversions += 1;
    rec.lastSeenAt = nowIso;
    this.scheduleFlush();
  }

  public getActivePromosCached(): AdminPromoCampaign[] {
    const nowMs = Date.now();
    if (this.cachedActivePromos && nowMs < this.cachedActivePromosExpiresAt) {
      return this.cachedActivePromos;
    }
    const active = this.data.promos
      .filter((p) => {
        if (!p.active) return false;
        if (p.startsAt) {
          const st = Date.parse(p.startsAt);
          if (Number.isFinite(st) && nowMs < st) return false;
        }
        if (p.endsAt) {
          const ed = Date.parse(p.endsAt);
          if (Number.isFinite(ed) && nowMs > ed) return false;
        }
        return true;
      })
      .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));

    this.cachedActivePromos = active;
    this.cachedActivePromosExpiresAt = nowMs + 2_500;
    return active;
  }
}

const adminEngine = new AdminLiveOpsEngine();

process.on('beforeExit', () => {
  adminEngine.flushSyncIfDirty();
});

process.on('exit', () => {
  adminEngine.flushSyncIfDirty();
});

for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.prependOnceListener(sig, () => {
    adminEngine.flushSyncIfDirty();
  });
}

// ==================== VISITOR FINGERPRINT, DEVICE & MARKETING ATTRIBUTION ====================

const STATIC_SKIP_PREFIXES = [
  '/models/',
  '/assets/',
  '/audio/',
  '/src/',
  '/node_modules/',
  '/@vite',
  '/@fs/',
  '/@id/',
  '/@react-refresh',
  '/__vite',
  '/specs/',
  '/favicon',
  '/api/health',
] as const;

const STATIC_EXT_REGEX =
  /\.(?:js|mjs|cjs|ts|tsx|jsx|css|map|json|glb|gltf|vrm|png|jpg|jpeg|webp|gif|svg|ico|mp3|ogg|wav|woff|woff2|ttf|otf|wasm|txt|xml)$/i;

function computeVisitorFingerprint(req: Request): string {
  const cfIp = req.headers['cf-connecting-ip'];
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp =
    (typeof cfIp === 'string' && cfIp.trim()) ||
    (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0]?.trim()) ||
    req.socket.remoteAddress ||
    'unknown';
  const ua = String(req.headers['user-agent'] || 'unknown');
  return crypto.createHash('sha256').update(`${rawIp}${ua}`).digest('hex').slice(0, 14);
}

function classifyHostnameBucket(req: Request): HostnameBucketKey {
  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, '');
  if (rawHost === 'grandline.voxadub.indevs.in') return 'grandline.voxadub.indevs.in';
  if (rawHost === 'onepiece.voxadub.indevs.in') return 'onepiece.voxadub.indevs.in';
  if (rawHost === 'grandlineduel.voxadub.indevs.in') return 'grandlineduel.voxadub.indevs.in';
  return 'localhost / other';
}

function classifyDeviceBucket(uaRaw: string): DeviceBucketKey {
  const ua = uaRaw.toLowerCase();
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) {
    return 'Tablet';
  }
  if (/mobile|iphone|ipod|android|blackberry|iemobile|opera mini|webos/i.test(ua)) {
    return 'Mobile';
  }
  return 'Desktop';
}

function normalizeUtmSourceName(raw: string): string {
  const clean = raw.trim().toLowerCase();
  if (!clean) return 'Direct';
  if (clean === 'fb' || clean === 'facebook' || clean === 'meta') return 'Facebook';
  if (clean === 'ig' || clean === 'instagram') return 'Instagram';
  if (clean === 'tt' || clean === 'tiktok') return 'TikTok';
  if (clean === 'yt' || clean === 'youtube') return 'YouTube';
  if (clean === 'google' || clean === 'gads' || clean === 'adwords') return 'Google';
  if (clean === 'zalo') return 'Zalo';
  if (clean === 'discord') return 'Discord';
  if (clean === 'telegram' || clean === 'tg') return 'Telegram';
  if (clean === 'x' || clean === 'twitter') return 'X / Twitter';
  return raw.trim().replace(/[<>]/g, '').slice(0, 32);
}

function extractMarketingAttribution(req: Request): {
  source: string;
  utmMedium: string;
  utmCampaign: string;
} {
  const rawUrl = req.originalUrl || req.url || '';
  const qIdx = rawUrl.indexOf('?');
  const params = qIdx >= 0 ? new URLSearchParams(rawUrl.slice(qIdx + 1)) : null;

  const utmSource = params?.get('utm_source')?.trim() || '';
  const utmMedium = params?.get('utm_medium')?.trim().slice(0, 32) || '';
  const utmCampaign = params?.get('utm_campaign')?.trim().slice(0, 48) || '';
  const refParam = (params?.get('ref') || params?.get('invite') || '').trim();

  if (utmSource) {
    return {
      source: normalizeUtmSourceName(utmSource),
      utmMedium: utmMedium || 'campaign',
      utmCampaign: utmCampaign || '-',
    };
  }

  if (refParam) {
    return {
      source: 'Referral (?ref)',
      utmMedium: utmMedium || 'referral',
      utmCampaign: utmCampaign || `ref:${refParam.slice(0, 16).toUpperCase()}`,
    };
  }

  const refererHeader = String(req.headers.referer || req.headers.referrer || '').trim();
  if (refererHeader) {
    try {
      const refUrl = new URL(refererHeader);
      const refHost = refUrl.hostname.toLowerCase();
      const isSelfHost =
        refHost === 'localhost' ||
        refHost === '127.0.0.1' ||
        refHost.endsWith('.voxadub.indevs.in');

      if (!isSelfHost && refHost) {
        if (refHost.includes('facebook.com') || refHost.includes('fb.com')) {
          return { source: 'Facebook', utmMedium: 'social', utmCampaign: '-' };
        }
        if (refHost.includes('instagram.com')) {
          return { source: 'Instagram', utmMedium: 'social', utmCampaign: '-' };
        }
        if (refHost.includes('tiktok.com')) {
          return { source: 'TikTok', utmMedium: 'social', utmCampaign: '-' };
        }
        if (refHost.includes('youtube.com') || refHost.includes('youtu.be')) {
          return { source: 'YouTube', utmMedium: 'video', utmCampaign: '-' };
        }
        if (refHost.includes('google.')) {
          return { source: 'Google', utmMedium: 'organic', utmCampaign: '-' };
        }
        if (refHost.includes('zalo.me')) {
          return { source: 'Zalo', utmMedium: 'social', utmCampaign: '-' };
        }
        if (refHost.includes('discord.com') || refHost.includes('discord.gg')) {
          return { source: 'Discord', utmMedium: 'community', utmCampaign: '-' };
        }
        if (refHost === 't.co' || refHost.includes('twitter.com') || refHost.includes('x.com')) {
          return { source: 'X / Twitter', utmMedium: 'social', utmCampaign: '-' };
        }
        return {
          source: `Referral (${refHost.slice(0, 26)})`,
          utmMedium: 'referral',
          utmCampaign: '-',
        };
      }
    } catch {
      // Ignore malformed Referer header
    }
  }

  return {
    source: 'Direct',
    utmMedium: 'direct',
    utmCampaign: '-',
  };
}

/**
 * Non-blocking HTTP visitor & marketing attribution telemetry tracker.
 * Filters out static assets and high-frequency API polling so PV/UV accurately reflect human visits.
 */
export function recordHttpVisit(req: Request): void {
  const method = req.method;
  const rawPath = req.path || '/';
  const cleanPath =
    rawPath.length > 1 && rawPath.endsWith('/') ? rawPath.slice(0, -1) : rawPath;

  const isBootstrapApi =
    cleanPath === '/api/session/bootstrap' ||
    (method === 'POST' && cleanPath === '/api/auth/guest');

  if (!isBootstrapApi) {
    if (method !== 'GET') return;
    for (const prefix of STATIC_SKIP_PREFIXES) {
      if (rawPath.startsWith(prefix)) return;
    }
    if (rawPath.startsWith('/api/')) return;
    if (cleanPath !== '/index.html' && STATIC_EXT_REGEX.test(cleanPath)) return;
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const dayKey = nowIso.slice(0, 10);
  const hourKey = nowIso.slice(0, 13);
  const fingerprint = computeVisitorFingerprint(req);
  const state = adminEngine.getState();

  // Distinguish background guest-auth XHR from direct page navigation so PV isn't double-counted
  const countAsPageview = !(method === 'POST' && cleanPath === '/api/auth/guest');

  let entryBucket: EntryPathBucketKey = 'other';
  if (
    cleanPath === '/' ||
    cleanPath === '/index.html' ||
    cleanPath === '/welcome' ||
    cleanPath === '/home' ||
    // The pages of the website (src/site/routes.ts).
    /^\/(en|tuong|huong-dan-5v5|su-kien|cap-nhat)(\/|$)/.test(cleanPath)
  ) {
    entryBucket = 'landing';
  } else if (cleanPath === '/play' || cleanPath.startsWith('/play/')) {
    entryBucket = 'play_app';
  } else if (isBootstrapApi) {
    entryBucket = 'bootstrap';
  } else if (cleanPath === '/admin' || cleanPath.startsWith('/admin/')) {
    entryBucket = 'admin';
  }

  state.entryPathCounts[entryBucket] = (state.entryPathCounts[entryBucket] ?? 0) + 1;

  adminEngine.recordDailyVisitor(dayKey, fingerprint, countAsPageview);
  adminEngine.recordHourlyVisitor(hourKey, fingerprint, countAsPageview);

  if (countAsPageview) {
    const hostBucket = classifyHostnameBucket(req);
    state.domainCounts[hostBucket] = (state.domainCounts[hostBucket] ?? 0) + 1;

    const deviceBucket = classifyDeviceBucket(String(req.headers['user-agent'] || ''));
    state.deviceCounts[deviceBucket] = (state.deviceCounts[deviceBucket] ?? 0) + 1;

    const mkt = extractMarketingAttribution(req);
    adminEngine.recordMarketingHit(mkt.source, mkt.utmMedium, mkt.utmCampaign, fingerprint, nowIso);
  } else if (typeof req.body?.referralCode === 'string' && req.body.referralCode.trim()) {
    adminEngine.recordMarketingHit(
      'Referral (?ref)',
      'referral',
      `ref:${req.body.referralCode.trim().slice(0, 16).toUpperCase()}`,
      fingerprint,
      nowIso
    );
  }

  adminEngine.scheduleFlush();
}

export function recordMarketingConversion(req: Request, hasReferralCode = false): void {
  const fingerprint = computeVisitorFingerprint(req);
  adminEngine.recordConversionByFingerprint(
    fingerprint,
    hasReferralCode ? 'Referral (?ref)' : undefined
  );
}

// ==================== ADMIN AUTHENTICATION ====================

interface AdminTokenPayload {
  role: 'SUPER_ADMIN';
  iat: number;
  exp: number;
}

export function issueAdminToken(): string {
  const now = Date.now();
  const payload: AdminTokenPayload = {
    role: 'SUPER_ADMIN',
    iat: now,
    exp: now + ADMIN_TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getAdminSigningKey())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function matchesLegacyAdminPasscode(secret: string): boolean {
  if (typeof secret !== 'string' || !secret.trim()) return false;
  const inputDigest = crypto.createHash('sha256').update(secret.trim(), 'utf8').digest();
  const expectedDigest = crypto.createHash('sha256').update(ADMIN_PASSCODE, 'utf8').digest();
  return crypto.timingSafeEqual(inputDigest, expectedDigest);
}

export function verifyAdminLogin(
  input:
    | string
    | {
        email?: string;
        identifier?: string;
        password?: string;
        passcode?: string;
        secret?: string;
      }
): string | null {
  if (typeof input === 'string') {
    const clean = input.trim();
    if (!clean) return null;
    if (clean === MASTER_ADMIN_DEFAULT_PASSWORD || matchesLegacyAdminPasscode(clean)) {
      return issueAdminToken();
    }
    return null;
  }

  if (!input || typeof input !== 'object') return null;
  const rawId = String(input.email ?? input.identifier ?? '').trim();
  const idLower = rawId.toLowerCase();
  const rawSecret = String(input.password ?? input.passcode ?? input.secret ?? '');
  if (!rawSecret || !rawSecret.trim()) return null;

  if (
    (idLower === MASTER_ADMIN_EMAIL ||
      idLower === 'admin' ||
      idLower === 'minhhai_admin' ||
      !idLower) &&
    rawSecret === MASTER_ADMIN_DEFAULT_PASSWORD
  ) {
    return issueAdminToken();
  }

  if (matchesLegacyAdminPasscode(rawSecret)) {
    return issueAdminToken();
  }

  const db = liveOpsStore.getSnapshot();
  const targetUser = idLower
    ? (db.emailIndex[idLower] ? db.users[db.emailIndex[idLower]] : undefined) ??
      liveOpsStore.findRegisteredUserByUsername(idLower)
    : undefined;

  if (
    targetUser &&
    targetUser.isAdmin &&
    targetUser.passwordHash &&
    targetUser.passwordSalt &&
    verifyPassword(rawSecret, targetUser.passwordHash, targetUser.passwordSalt)
  ) {
    return issueAdminToken();
  }

  return null;
}

export async function authenticateAdminPortalLogin(input: {
  email?: string;
  identifier?: string;
  password?: string;
  passcode?: string;
  secret?: string;
}): Promise<{ adminToken: string; adminUser: ServerUserAccount } | null> {
  const rawId = String(input.email ?? input.identifier ?? '').trim();
  const idLower = rawId.toLowerCase();
  const rawSecret = String(input.password ?? input.passcode ?? input.secret ?? '');
  if (!rawSecret || !rawSecret.trim()) return null;

  const isMasterCredentials =
    (idLower === MASTER_ADMIN_EMAIL ||
      idLower === 'admin' ||
      idLower === 'minhhai_admin' ||
      !idLower) &&
    rawSecret === MASTER_ADMIN_DEFAULT_PASSWORD;

  if (isMasterCredentials || matchesLegacyAdminPasscode(rawSecret)) {
    const masterUser = await ensureMasterAdminAccount();
    return {
      adminToken: issueAdminToken(),
      adminUser: masterUser,
    };
  }

  const db = liveOpsStore.getSnapshot();
  const candidate = idLower
    ? (db.emailIndex[idLower] ? db.users[db.emailIndex[idLower]] : undefined) ??
      liveOpsStore.findRegisteredUserByUsername(idLower)
    : undefined;

  if (
    candidate &&
    (candidate.isAdmin || candidate.email?.trim().toLowerCase() === MASTER_ADMIN_EMAIL) &&
    candidate.passwordHash &&
    candidate.passwordSalt &&
    verifyPassword(rawSecret, candidate.passwordHash, candidate.passwordSalt)
  ) {
    const resolvedUser =
      candidate.email?.trim().toLowerCase() === MASTER_ADMIN_EMAIL
        ? await ensureMasterAdminAccount()
        : candidate;
    return {
      adminToken: issueAdminToken(),
      adminUser: resolvedUser,
    };
  }

  return null;
}

export function verifyAdminToken(token: string): boolean {
  if (!token || typeof token !== 'string') return false;
  const parts = token.trim().split('.');
  if (parts.length !== 2) return false;
  const [encoded, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getAdminSigningKey())
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return false;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as Partial<AdminTokenPayload>;
    return (
      decoded.role === 'SUPER_ADMIN' &&
      typeof decoded.exp === 'number' &&
      decoded.exp > Date.now()
    );
  } catch {
    return false;
  }
}

export function extractAdminToken(req: Request): string | null {
  const headerAdmin = req.headers['x-admin-token'];
  if (typeof headerAdmin === 'string' && headerAdmin.trim()) {
    return headerAdmin.trim();
  }
  const authHdr = req.headers.authorization;
  if (typeof authHdr === 'string' && authHdr.startsWith('Bearer ')) {
    const bearer = authHdr.slice('Bearer '.length).trim();
    if (bearer) return bearer;
  }
  return null;
}

function hasValidAdminPlayerSession(req: Request): boolean {
  const candidates = new Set<string>();
  const directBearerOrCookie = extractRequestSessionToken(req);
  if (directBearerOrCookie) candidates.add(directBearerOrCookie);

  // Also check `gld_session` cookie directly in case `Authorization` carried an older admin token
  const cookieHdr = req.headers.cookie;
  if (cookieHdr) {
    for (const part of cookieHdr.split(';')) {
      const eq = part.indexOf('=');
      if (eq <= 0) continue;
      if (part.slice(0, eq).trim() === 'gld_session') {
        try {
          candidates.add(decodeURIComponent(part.slice(eq + 1).trim()));
        } catch {
          candidates.add(part.slice(eq + 1).trim());
        }
      }
    }
  }

  const db = liveOpsStore.getSnapshot();
  for (const cand of candidates) {
    const session = verifySessionToken(cand);
    if (!session?.uid) continue;
    const user = db.users[session.uid];
    if (
      user &&
      (user.isAdmin === true || user.email?.trim().toLowerCase() === MASTER_ADMIN_EMAIL)
    ) {
      return true;
    }
  }
  return false;
}

export function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractAdminToken(req);
  if (token && verifyAdminToken(token)) {
    next();
    return;
  }
  if (hasValidAdminPlayerSession(req)) {
    next();
    return;
  }
  res.status(401).json({
    error: 'Phiên Quản Trị Viên không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại!',
  });
}

// ==================== HELPERS FOR REAL PLAYER ANALYTICS ====================

export { isRealUserAccount, isRealHumanPlayerAccount, isSystemAdminAccount };

function summarizeGiftcode(g: AdminGiftcode): AdminGiftcodeSummary {
  return {
    code: g.code,
    gold: g.gold,
    diamonds: g.diamonds,
    sHeroTickets: g.sHeroTickets,
    fighterId: g.fighterId ?? null,
    petId: g.petId ?? null,
    maxUses: g.maxUses,
    usedCount: g.usedCount,
    remainingUses: Math.max(0, g.maxUses - g.usedCount),
    active: g.active,
    note: g.note,
    expiresAt: g.expiresAt ?? null,
    createdAt: g.createdAt,
    updatedAt: g.updatedAt,
  };
}

function buildUserOrderStatsMap(
  db: LiveOpsDatabaseSchema
): Map<string, { paidOrdersCount: number; totalSpentVnd: number }> {
  const map = new Map<string, { paidOrdersCount: number; totalSpentVnd: number }>();
  for (const ord of Object.values(db.orders)) {
    if (!ord || ord.status !== 'PAID') continue;
    const owner = db.users[ord.uid];
    if (!owner || !isRealUserAccount(owner)) continue;
    if (ord.paypalCaptureId === 'PAYPAL_SANDBOX_SIM') continue;
    const prev = map.get(ord.uid);
    if (prev) {
      prev.paidOrdersCount += 1;
      prev.totalSpentVnd += ord.amountVnd || 0;
    } else {
      map.set(ord.uid, {
        paidOrdersCount: 1,
        totalSpentVnd: ord.amountVnd || 0,
      });
    }
  }
  return map;
}

type ExtendedServerAccountFields = {
  googleSub?: string;
  isSuspended?: boolean;
  accountXp?: number;
  accountLevel?: number;
  vipPoints?: number;
};

function resolveAccountAuthMeta(user: ServerUserAccount): {
  isGuest: boolean;
  authType: AdminUserAuthType;
} {
  const ext = user as ServerUserAccount & ExtendedServerAccountFields;
  const hasGoogle = Boolean(user.firebaseUid || ext.googleSub);
  const hasEmail = Boolean(user.email && user.email.trim().length > 0);
  const isGuest = Boolean(user.isGuest && !hasEmail && !hasGoogle);
  const authType: AdminUserAuthType = hasGoogle ? 'GOOGLE' : hasEmail ? 'EMAIL' : 'GUEST';
  return { isGuest, authType };
}

function resolveAccountRankedRpScalar(user: ServerUserAccount): number {
  const raw = (user as unknown as { rankedRp?: unknown }).rankedRp;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(0, Math.floor(raw));
  }
  const norm = normalizeRankedRp(user.rankedRp);
  return Math.max(
    0,
    Math.floor(
      Math.max(norm.RANKED_1V1 || 0, norm.TREASURE_RUSH_2V2 || 0, norm.RANKED_3V3 || 0)
    )
  );
}

function resolveAccountLevelAndXp(user: ServerUserAccount): {
  accountLevel: number;
  accountXp: number;
} {
  const ext = user as ServerUserAccount & ExtendedServerAccountFields;
  const wins = Math.max(0, Math.floor(Number(user.wins) || 0));
  const hasExplicitXp =
    typeof ext.accountXp === 'number' && Number.isFinite(ext.accountXp) && ext.accountXp >= 0;
  const rawStoredXp = hasExplicitXp ? Math.floor(ext.accountXp!) : wins * 95;
  const hasExplicitLevel =
    typeof ext.accountLevel === 'number' && Number.isFinite(ext.accountLevel);
  const rawStoredLevel = hasExplicitLevel
    ? Math.max(MIN_ACCOUNT_LEVEL, Math.min(MAX_ACCOUNT_LEVEL, Math.floor(ext.accountLevel!)))
    : MIN_ACCOUNT_LEVEL;

  // When an explicit level or explicit XP was saved, stay consistent with computeAccountLevelState
  const accountXp = hasExplicitXp
    ? rawStoredXp
    : Math.max(rawStoredXp, getTotalXpForLevel(rawStoredLevel));
  const levelState = computeAccountLevelState(accountXp);
  const accountLevel = Math.max(
    MIN_ACCOUNT_LEVEL,
    Math.min(MAX_ACCOUNT_LEVEL, hasExplicitXp ? levelState.level : Math.max(levelState.level, rawStoredLevel))
  );
  return { accountLevel, accountXp };
}

function toAdminUserCrmRow(
  user: ServerUserAccount,
  orderStats?: { paidOrdersCount: number; totalSpentVnd: number },
  nowMs = Date.now()
): AdminUserCrmRow {
  const ext = user as ServerUserAccount & ExtendedServerAccountFields;
  const { isGuest, authType } = resolveAccountAuthMeta(user);
  const isAdmin = Boolean(
    user.isAdmin || user.email?.trim().toLowerCase() === MASTER_ADMIN_EMAIL
  );
  const isSuspended = Boolean(ext.isSuspended);

  const vip = resolvePlayerVipStatus({
    vipPoints: ext.vipPoints,
    vipExpiresAtMs: user.vipExpiresAtMs,
    vipActive: user.vipExpiresAtMs > nowMs,
    isPremiumPass: user.isPremiumPass,
    firstTopUpPackagesUsed: user.firstTopUpPackagesUsed,
    ownedSkins: user.ownedSkins,
    ownedFighters: user.ownedFighters,
    nowMs,
  });

  const isVipActive = isUserVipActive(user, nowMs) || vip.vipLevel >= 1;
  const vipExpiresAtMs = Math.max(0, Number(user.vipExpiresAtMs) || 0);
  const vipExpiresAt =
    vipExpiresAtMs > 0 ? new Date(vipExpiresAtMs).toISOString() : null;

  const realTopUpsUsed = (user.firstTopUpPackagesUsed ?? []).filter(
    (id) => !id.startsWith('admin_vip_pts_')
  );
  const ownedFightersList: FighterId[] = Array.from(
    new Set<FighterId>(
      Array.isArray(user.ownedFighters) && user.ownedFighters.length > 0
        ? user.ownedFighters.filter((fid): fid is FighterId => Boolean(FIGHTER_CATALOG[fid]))
        : (['luffy'] as FighterId[])
    )
  );
  if (ownedFightersList.length === 0) {
    ownedFightersList.push('luffy');
  }

  const maxAwakenTiersByFighter: Record<string, number> = {};
  if (user.loadouts && typeof user.loadouts === 'object') {
    for (const [fid, ld] of Object.entries(user.loadouts)) {
      if (ld && typeof ld.unlockedMaxAwakenTier === 'number' && ld.unlockedMaxAwakenTier > 1) {
        maxAwakenTiersByFighter[fid] = ld.unlockedMaxAwakenTier;
      }
    }
  }

  const ownedSkinsList = Array.from(
    new Set<string>([
      'skin_default',
      ...(Array.isArray(user.ownedSkins)
        ? user.ownedSkins.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        : []),
    ])
  );

  const ownedPetsList = Array.from(
    new Set<string>(
      Array.isArray(user.ownedPets)
        ? user.ownedPets.filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
        : []
    )
  );

  const rawShipLevels =
    user.shipLevels && typeof user.shipLevels === 'object' && !Array.isArray(user.shipLevels)
      ? user.shipLevels
      : { [DEFAULT_STARTER_SHIP_ID]: 1 };
  const shipLevels: Record<string, number> = {};
  for (const [sid, lv] of Object.entries(rawShipLevels)) {
    if (isValidShipId(sid)) {
      shipLevels[sid] = clampShipLevel(lv);
    }
  }
  const ownedShipsList = Array.from(
    new Set<string>([
      DEFAULT_STARTER_SHIP_ID,
      ...(Array.isArray(user.ownedShips)
        ? user.ownedShips.filter((sid): sid is string => isValidShipId(sid))
        : []),
      ...Object.keys(shipLevels),
    ])
  );
  for (const sid of ownedShipsList) {
    if (!shipLevels[sid]) {
      shipLevels[sid] = 1;
    }
  }

  const ownedSkillScrolls = Array.from(
    new Set<string>(
      Array.isArray(user.ownedSkillScrolls)
        ? user.ownedSkillScrolls.filter(
            (s): s is string => typeof s === 'string' && s.trim().length > 0
          )
        : []
    )
  );
  const hasFutureSightHaki = ownedSkillScrolls.includes(ADVANCED_OBSERVATION_HAKI_ITEM_ID);
  const unlockedRuneRings = Math.max(1, Math.min(3, Math.floor(Number(user.unlockedRuneRings) || 1)));

  const { accountLevel, accountXp } = resolveAccountLevelAndXp(user);
  const rankedRp = resolveAccountRankedRpScalar(user);

  const firstTopUpClaimed =
    realTopUpsUsed.length > 0 ||
    ownedFightersList.includes('luffy_post_ts' as FighterId) ||
    (orderStats?.paidOrdersCount ?? 0) > 0;

  const totalPaidVnd = orderStats?.totalSpentVnd ?? 0;

  return {
    uid: user.uid,
    username: user.username,
    email: user.email ?? null,
    authType,
    isGuest,
    isAdmin,
    isSuspended,
    gold: Math.max(0, Math.floor(Number(user.gold) || 0)),
    diamonds: Math.max(0, Math.floor(Number(user.diamonds) || 0)),
    bountyElo: user.bountyElo,
    highestBounty: Math.max(user.highestBounty || 0, user.bountyElo || 0),
    rankTier: calculateBountyRankTier(user.bountyElo),
    rankedRp,
    accountLevel,
    accountXp,
    vipLevel: vip.vipLevel,
    vipPoints: vip.vipPoints,
    vipActive: isVipActive,
    isVipActive,
    vipExpiresAt,
    vipExpiresAtMs,
    isPremiumPass: Boolean(user.isPremiumPass),
    sHeroTickets: Math.max(0, Math.floor(Number(user.sHeroTickets) || 0)),
    loginStreak: Math.max(0, Math.floor(Number(user.loginStreak) || 0)),
    showcaseFighterId: FIGHTER_CATALOG[user.showcaseFighterId] ? user.showcaseFighterId : 'luffy',
    showcaseSkinId: user.showcaseSkinId || 'skin_default',
    wins: Math.max(0, Math.floor(Number(user.wins) || 0)),
    losses: Math.max(0, Math.floor(Number(user.losses) || 0)),
    matchesPlayed: Math.max(0, Math.floor(Number(user.matchesPlayed) || 0)),
    ownedFightersCount: ownedFightersList.length,
    ownedFighters: ownedFightersList,
    maxAwakenTiersByFighter,
    ownedSkinsCount: ownedSkinsList.length,
    ownedSkins: ownedSkinsList,
    ownedPetsCount: ownedPetsList.length,
    ownedPets: ownedPetsList,
    equippedPetId: user.equippedPetId ?? null,
    ownedShipsCount: ownedShipsList.length,
    ownedShips: ownedShipsList,
    shipLevels,
    equippedShipId: isValidShipId(user.equippedShipId)
      ? user.equippedShipId
      : DEFAULT_STARTER_SHIP_ID,
    ownedSkillScrolls,
    hasFutureSightHaki,
    unlockedRuneRings,
    referralCode: user.referralCode,
    referredByUid: user.referredByUid ?? null,
    qualifiedInviteesCount: user.qualifiedInviteesCount ?? 0,
    firstTopUpClaimed,
    paidOrdersCount: orderStats?.paidOrdersCount ?? 0,
    totalPaidVnd,
    totalSpentVnd: totalPaidVnd,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

// ==================== 1. DASHBOARD OVERVIEW ANALYTICS ====================

export function getAdminDashboardOverview(onlineMetrics: OnlineHubMetrics) {
  const now = new Date();
  const nowMs = now.getTime();
  const todayKey = getUtcDayKey(now);
  const db = liveOpsStore.getSnapshot();
  const adminState = adminEngine.getState();

  const todayBucket = adminState.dailyTraffic[todayKey];
  const todayPageviews = todayBucket?.pageviews ?? 0;
  const todayUniqueVisitors = todayBucket?.uniqueVisitorHashes?.length ?? 0;

  // Aggregate real players & VIP distribution & Fighter/Pet popularity & Referral counts
  let totalAccounts = 0;
  let registeredAccounts = 0;
  let guestAccounts = 0;
  let totalMatchesPlayed = 0;
  let playersWithMatchesCount = 0;
  let firstTopUpClaimedCount = 0;
  let totalReferredUsersCount = 0;

  const vipCounts = Array.from({ length: MAX_VIP_LEVEL + 1 }, () => 0);
  const signupsByDay = new Map<string, number>();
  const inviteesByReferrerUid = new Map<string, number>();
  const fighterOwnerCounts = new Map<FighterId, { owners: number; showcase: number }>();
  const petStatsMap = new Map<string, { owners: number; equipped: number; levelSum: number }>();

  for (const pid of Object.keys(SERVER_PETS_RULES)) {
    petStatsMap.set(pid, { owners: 0, equipped: 0, levelSum: 0 });
  }

  const realUsers: ServerUserAccount[] = [];
  let nonRealUsersCount = 0;
  let systemAdminsCount = 0;
  for (const user of Object.values(db.users)) {
    if (!user) continue;
    if (isSystemAdminAccount(user)) {
      systemAdminsCount += 1;
      continue;
    }
    if (!isRealHumanPlayerAccount(user)) {
      nonRealUsersCount += 1;
      continue;
    }
    realUsers.push(user);
    totalAccounts += 1;

    if (user.isGuest) {
      guestAccounts += 1;
    } else {
      registeredAccounts += 1;
    }

    const matches = Math.max(0, user.matchesPlayed ?? 0);
    totalMatchesPlayed += matches;
    if (matches >= 1) {
      playersWithMatchesCount += 1;
    }

    const createdDay = typeof user.createdAt === 'string' ? user.createdAt.slice(0, 10) : '';
    if (createdDay) {
      signupsByDay.set(createdDay, (signupsByDay.get(createdDay) ?? 0) + 1);
    }

    if (user.referredByUid) {
      totalReferredUsersCount += 1;
      inviteesByReferrerUid.set(
        user.referredByUid,
        (inviteesByReferrerUid.get(user.referredByUid) ?? 0) + 1
      );
    }

    const realTopUps = (user.firstTopUpPackagesUsed ?? []).filter(
      (id) => !id.startsWith('admin_vip_pts_')
    );
    if (
      realTopUps.length > 0 ||
      (Array.isArray(user.ownedFighters) &&
        user.ownedFighters.includes('luffy_post_ts' as FighterId))
    ) {
      firstTopUpClaimedCount += 1;
    }

    const uExt = user as ServerUserAccount & ExtendedServerAccountFields;
    const vipStatus = resolvePlayerVipStatus({
      vipPoints: uExt.vipPoints,
      vipExpiresAtMs: user.vipExpiresAtMs,
      vipActive: user.vipExpiresAtMs > nowMs,
      isPremiumPass: user.isPremiumPass,
      firstTopUpPackagesUsed: user.firstTopUpPackagesUsed,
      ownedSkins: user.ownedSkins,
      ownedFighters: user.ownedFighters,
      nowMs,
    });
    const clampedVip = Math.max(0, Math.min(12, vipStatus.vipLevel));
    vipCounts[clampedVip] += 1;

    if (Array.isArray(user.ownedFighters)) {
      for (const fid of user.ownedFighters) {
        if (fid === 'luffy' || !FIGHTER_CATALOG[fid]) continue;
        const cur = fighterOwnerCounts.get(fid) ?? { owners: 0, showcase: 0 };
        cur.owners += 1;
        if (user.showcaseFighterId === fid) cur.showcase += 1;
        fighterOwnerCounts.set(fid, cur);
      }
    }

    if (Array.isArray(user.ownedPets)) {
      for (const pid of user.ownedPets) {
        const cur = petStatsMap.get(pid) ?? { owners: 0, equipped: 0, levelSum: 0 };
        cur.owners += 1;
        if (user.equippedPetId === pid) cur.equipped += 1;
        cur.levelSum += Math.max(1, user.petLevels?.[pid] ?? 1);
        petStatsMap.set(pid, cur);
      }
    }
  }

  // Orders & Revenue aggregation (strictly filtered to real registered accounts, excluding sandbox/fake orders)
  const rawAllOrders = Object.values(db.orders);
  const allOrders = rawAllOrders.filter((ord) => {
    if (!ord || !ord.uid) return false;
    if (ord.paypalCaptureId === 'PAYPAL_SANDBOX_SIM') return false;
    const owner = db.users[ord.uid];
    return Boolean(owner && isRealUserAccount(owner));
  });
  const nonRealOrdersCount = Math.max(0, rawAllOrders.length - allOrders.length);
  let paidOrdersCount = 0;
  let pendingOrdersCount = 0;
  let reportedOrdersCount = 0;
  let totalRevenueVnd = 0;
  let totalRevenueUsd = 0;
  const revenueVndByDay = new Map<string, number>();

  for (const ord of allOrders) {
    if (ord.status === 'PAID') {
      paidOrdersCount += 1;
      totalRevenueVnd += ord.amountVnd || 0;
      totalRevenueUsd += ord.amountUsd || 0;
      const paidDay = (ord.paidAt || ord.createdAt || '').slice(0, 10);
      if (paidDay) {
        revenueVndByDay.set(paidDay, (revenueVndByDay.get(paidDay) ?? 0) + (ord.amountVnd || 0));
      }
    } else if (ord.status === 'PENDING') {
      pendingOrdersCount += 1;
      if (ord.buyerReportedTransferAt) {
        reportedOrdersCount += 1;
      }
    }
  }
  totalRevenueUsd = Math.round(totalRevenueUsd * 100) / 100;

  // Matches per day from ledger `MATCH_REWARD:` entries of real human players
  const matchesByDay = new Map<string, number>();
  for (const entry of db.ledger) {
    if (!entry || !entry.uid) continue;
    const owner = db.users[entry.uid];
    if (!owner || !isRealHumanPlayerAccount(owner)) continue;
    if (entry.reason && entry.reason.startsWith('MATCH_REWARD:') && entry.createdAt) {
      const d = entry.createdAt.slice(0, 10);
      matchesByDay.set(d, (matchesByDay.get(d) ?? 0) + 1);
    }
  }

  // Last 24 hours traffic series
  const hourlyTraffic24h: Array<{
    hourKey: string;
    hourLabel: string;
    pageviews: number;
    views: number;
    uniqueVisitors: number;
  }> = [];
  for (let i = 23; i >= 0; i--) {
    const dt = new Date(nowMs - i * 3_600_000);
    const hKey = dt.toISOString().slice(0, 13);
    const hBucket = adminState.hourlyTraffic[hKey];
    const pv = hBucket?.pageviews ?? 0;
    hourlyTraffic24h.push({
      hourKey: hKey,
      hourLabel: `${hKey.slice(11, 13)}:00`,
      pageviews: pv,
      views: pv,
      uniqueVisitors: hBucket?.uniqueVisitorHashes?.length ?? 0,
    });
  }

  // Last 14 days multi-metric series
  const dailySeries14d: Array<{
    date: string;
    dateLabel: string;
    shortLabel: string;
    pageviews: number;
    visits: number;
    uniqueVisitors: number;
    signups: number;
    matches: number;
    revenueVnd: number;
  }> = [];
  for (let i = 13; i >= 0; i--) {
    const dt = new Date(nowMs - i * 86_400_000);
    const dKey = dt.toISOString().slice(0, 10);
    const dBucket = adminState.dailyTraffic[dKey];
    const pv = dBucket?.pageviews ?? 0;
    const shortLabel = `${dKey.slice(8, 10)}/${dKey.slice(5, 7)}`;
    dailySeries14d.push({
      date: dKey,
      dateLabel: shortLabel,
      shortLabel,
      pageviews: pv,
      visits: pv,
      uniqueVisitors: dBucket?.uniqueVisitorHashes?.length ?? 0,
      signups: signupsByDay.get(dKey) ?? 0,
      matches: matchesByDay.get(dKey) ?? 0,
      revenueVnd: revenueVndByDay.get(dKey) ?? 0,
    });
  }

  // 6-Stage Player & Monetization Funnel
  const lobbyInitializedCount = Math.max(
    (adminState.entryPathCounts.bootstrap ?? 0) + (adminState.entryPathCounts.play_app ?? 0),
    totalAccounts
  );
  const topFunnelVisits = Math.max(adminState.totalPageviews, lobbyInitializedCount);
  const pctOfTop = (val: number) =>
    topFunnelVisits > 0 ? Math.min(100, Math.round((val / topFunnelVisits) * 1000) / 10) : 0;

  const funnel = [
    {
      id: 'landing_visit',
      stage: 'Truy cập Landing / Web',
      label: 'Truy cập Landing / Web',
      count: topFunnelVisits,
      conversionPct: topFunnelVisits > 0 ? 100 : 0,
    },
    {
      id: 'enter_lobby',
      stage: 'Khởi tạo Sảnh 3D',
      label: 'Khởi tạo Sảnh 3D',
      count: lobbyInitializedCount,
      conversionPct: pctOfTop(lobbyInitializedCount),
    },
    {
      id: 'register_account',
      stage: 'Đăng ký Tài khoản chính thức',
      label: 'Đăng ký Tài khoản chính thức',
      count: registeredAccounts,
      conversionPct: pctOfTop(registeredAccounts),
    },
    {
      id: 'first_match',
      stage: 'Tham gia Trận đấu (>=1 trận)',
      label: 'Tham gia Trận đấu (>=1 trận)',
      count: playersWithMatchesCount,
      conversionPct: pctOfTop(playersWithMatchesCount),
    },
    {
      id: 'create_order',
      stage: 'Mở Đơn Nạp Kim Cương',
      label: 'Mở Đơn Nạp Kim Cương',
      count: allOrders.length,
      conversionPct: pctOfTop(allOrders.length),
    },
    {
      id: 'paid_order',
      stage: 'Thanh toán Nạp thành công',
      label: 'Thanh toán Nạp thành công',
      count: paidOrdersCount,
      conversionPct: pctOfTop(paidOrdersCount),
    },
  ];

  // Domain Breakdown
  const domainKeys: readonly HostnameBucketKey[] = [
    'grandline.voxadub.indevs.in',
    'onepiece.voxadub.indevs.in',
    'grandlineduel.voxadub.indevs.in',
    'localhost / other',
  ];
  const totalDomainHits = domainKeys.reduce(
    (sum, k) => sum + (adminState.domainCounts[k] ?? 0),
    0
  );
  const domainBreakdown = domainKeys
    .map((domain) => {
      const visits = adminState.domainCounts[domain] ?? 0;
      return {
        domain,
        label: domain,
        views: visits,
        visits,
        count: visits,
        uniqueVisitors: visits,
        sharePct: totalDomainHits > 0 ? Math.round((visits / totalDomainHits) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.visits - a.visits);

  // Device Breakdown
  const deviceKeys: readonly DeviceBucketKey[] = ['Desktop', 'Mobile', 'Tablet'];
  const totalDeviceHits = deviceKeys.reduce(
    (sum, k) => sum + (adminState.deviceCounts[k] ?? 0),
    0
  );
  const deviceBreakdown = deviceKeys
    .map((device) => {
      const visits = adminState.deviceCounts[device] ?? 0;
      return {
        device,
        label: device,
        views: visits,
        visits,
        count: visits,
        sharePct: totalDeviceHits > 0 ? Math.round((visits / totalDeviceHits) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.visits - a.visits);

  // Entry Path Breakdown
  const entryLabels: Record<EntryPathBucketKey, string> = {
    landing: 'Landing Portal (/, /welcome, /home)',
    play_app: 'Sảnh Game Trực Tiếp (/play)',
    bootstrap: 'Khởi Tạo Phiên 3D (Bootstrap)',
    admin: 'Trang Quản Trị (/admin)',
    other: 'Đường dẫn khác',
  };
  const entryPathBreakdown = (Object.keys(entryLabels) as EntryPathBucketKey[]).map((bucket) => {
    const visits = adminState.entryPathCounts[bucket] ?? 0;
    return {
      bucket,
      label: entryLabels[bucket],
      visits,
      count: visits,
    };
  });

  // Marketing Sources (merging tracked UTM/Referer channels + existing referral conversions)
  const defaultChannels: Array<{ source: string; medium: string }> = [
    { source: 'Direct', medium: 'direct' },
    { source: 'Referral (?ref)', medium: 'referral' },
    { source: 'Facebook', medium: 'social' },
    { source: 'TikTok', medium: 'social' },
    { source: 'YouTube', medium: 'video' },
    { source: 'Google', medium: 'organic' },
  ];
  const mergedSourcesMap = new Map<
    string,
    {
      source: string;
      utmMedium: string;
      utmCampaign: string;
      visits: number;
      uniqueVisitors: number;
      conversions: number;
      conversionRatePct: number;
      lastSeenAt: string;
    }
  >();

  for (const ch of defaultChannels) {
    mergedSourcesMap.set(ch.source, {
      source: ch.source,
      utmMedium: ch.medium,
      utmCampaign: '-',
      visits: 0,
      uniqueVisitors: 0,
      conversions: 0,
      conversionRatePct: 0,
      lastSeenAt: adminState.updatedAt,
    });
  }

  for (const rec of Object.values(adminState.marketingSources)) {
    const uv = rec.uniqueVisitorHashes?.length ?? 0;
    mergedSourcesMap.set(rec.source, {
      source: rec.source,
      utmMedium: rec.utmMedium || '-',
      utmCampaign: rec.utmCampaign || '-',
      visits: rec.visits,
      uniqueVisitors: uv,
      conversions: rec.conversions,
      conversionRatePct:
        rec.visits > 0 ? Math.min(100, Math.round((rec.conversions / rec.visits) * 1000) / 10) : 0,
      lastSeenAt: rec.lastSeenAt,
    });
  }

  // Reflect historical referral bindings from liveOpsStore in Referral (?ref)
  if (totalReferredUsersCount > 0) {
    const refEntry = mergedSourcesMap.get('Referral (?ref)')!;
    refEntry.conversions = Math.max(refEntry.conversions, totalReferredUsersCount);
    refEntry.visits = Math.max(refEntry.visits, refEntry.conversions);
    refEntry.uniqueVisitors = Math.max(refEntry.uniqueVisitors, totalReferredUsersCount);
    refEntry.conversionRatePct =
      refEntry.visits > 0
        ? Math.min(100, Math.round((refEntry.conversions / refEntry.visits) * 1000) / 10)
        : 0;
  }

  const marketingSources = Array.from(mergedSourcesMap.values()).sort(
    (a, b) => b.visits - a.visits || b.conversions - a.conversions
  );

  // Top 15 Referrers
  const topReferrers = realUsers
    .map((u) => ({
      uid: u.uid,
      username: u.username,
      referralCode: u.referralCode,
      qualifiedInviteesCount: u.qualifiedInviteesCount ?? 0,
      totalInviteesCount: Math.max(
        u.qualifiedInviteesCount ?? 0,
        inviteesByReferrerUid.get(u.uid) ?? 0
      ),
      sHeroTickets: u.sHeroTickets ?? 0,
      bountyElo: u.bountyElo,
    }))
    .filter((r) => r.qualifiedInviteesCount > 0 || r.totalInviteesCount > 0 || r.sHeroTickets > 0)
    .sort(
      (a, b) =>
        b.qualifiedInviteesCount - a.qualifiedInviteesCount ||
        b.totalInviteesCount - a.totalInviteesCount ||
        b.bountyElo - a.bountyElo
    )
    .slice(0, 15);

  // VIP 0..12 Distribution
  const vipDistribution = VIP_TIERS_CATALOG.map((tierDef) => {
    const count = vipCounts[tierDef.level] ?? 0;
    return {
      vipLevel: tierDef.level,
      level: tierDef.level,
      label: `VIP ${tierDef.level}`,
      titleVi: tierDef.titleVi,
      badgeHex: tierDef.badgeHex,
      count,
      sharePct: totalAccounts > 0 ? Math.round((count / totalAccounts) * 1000) / 10 : 0,
    };
  });

  // Popular Non-Starter Fighters (Top 12)
  const popularFighters = ALL_FIGHTER_IDS.filter((fid) => fid !== 'luffy')
    .map((fid) => {
      const cat = FIGHTER_CATALOG[fid];
      const st = fighterOwnerCounts.get(fid) ?? { owners: 0, showcase: 0 };
      return {
        fighterId: fid,
        name: cat?.commercialName ?? fid,
        tier: cat?.tier ?? 'A',
        accentColor: cat?.accentColor ?? '#38bdf8',
        ownersCount: st.owners,
        count: st.owners,
        showcaseCount: st.showcase,
      };
    })
    .sort((a, b) => b.ownersCount - a.ownersCount || b.showcaseCount - a.showcaseCount)
    .slice(0, 12);

  // Popular Pets (All 10 3D Sanctuary Pets)
  const popularPets = Object.values(SERVER_PETS_RULES)
    .map((rule) => {
      const st = petStatsMap.get(rule.id) ?? { owners: 0, equipped: 0, levelSum: 0 };
      return {
        petId: rule.id,
        nameVi: rule.nameVi,
        ownersCount: st.owners,
        count: st.owners,
        equippedCount: st.equipped,
        avgLevel: st.owners > 0 ? Math.round((st.levelSum / st.owners) * 10) / 10 : 0,
      };
    })
    .sort((a, b) => b.ownersCount - a.ownersCount || b.equippedCount - a.equippedCount);

  // Recent 50 Payment Orders
  const pkgNameMap = new Map<string, string>(TOPUP_PACKAGES.map((p) => [p.id, p.name]));
  const recentOrders = [...allOrders]
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
    .slice(0, 50)
    .map((ord) => {
      const buyer = db.users[ord.uid];
      const txRef = ord.externalTxRef ?? ord.paypalCaptureId ?? ord.paypalOrderId ?? null;
      return {
        orderId: ord.orderId,
        uid: ord.uid,
        username: buyer?.username ?? ord.uid,
        packageId: ord.packageId,
        packageName: pkgNameMap.get(ord.packageId) ?? ord.packageId,
        amountVnd: ord.amountVnd,
        amountUsd: ord.amountUsd,
        provider: ord.provider,
        status: ord.status,
        transferCode: ord.transferCode,
        bankTxRef: txRef,
        externalTxRef: txRef,
        buyerReportedTransferAt: ord.buyerReportedTransferAt ?? null,
        createdAt: ord.createdAt,
        paidAt: ord.paidAt ?? null,
      };
    });

  const promos = [...adminState.promos].sort(
    (a, b) => (b.priority ?? 0) - (a.priority ?? 0) || b.updatedAt.localeCompare(a.updatedAt)
  );
  const giftcodes = Object.values(adminState.giftcodes)
    .map(summarizeGiftcode)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const mem = process.memoryUsage();
  const serverHealth = {
    memoryMb: Math.round((mem.rss / (1024 * 1024)) * 10) / 10,
    heapUsedMb: Math.round((mem.heapUsed / (1024 * 1024)) * 10) / 10,
    uptimeSec: Math.floor(process.uptime()),
    ccu: onlineMetrics.connectedSockets,
    activeRooms: onlineMetrics.activeRooms,
    matchmakingQueue: onlineMetrics.matchmakingQueueSize,
    maxCapacityCcu: 1500,
    status: 'ONLINE_60FPS' as const,
  };

  return {
    kpis: {
      ccu: onlineMetrics.connectedSockets,
      onlineSockets: onlineMetrics.connectedSockets,
      activeRooms: onlineMetrics.activeRooms,
      queueSize: onlineMetrics.matchmakingQueueSize,
      pvToday: todayPageviews,
      todayPageViews: todayPageviews,
      todayPageviews,
      uvToday: todayUniqueVisitors,
      todayUniqueVisitors,
      totalVisits: adminState.totalPageviews,
      totalPageViews: adminState.totalPageviews,
      totalPageviews: adminState.totalPageviews,
      totalUniqueVisitors: adminState.totalUniqueVisitorsApprox,
      totalCaptains: totalAccounts,
      totalAccounts,
      registeredCaptains: registeredAccounts,
      registeredAccounts,
      guestAccounts,
      totalMatches: totalMatchesPlayed,
      totalMatchesPlayed,
      paidOrdersCount,
      pendingOrdersCount,
      reportedOrdersCount,
      approvedRevenueVnd: totalRevenueVnd,
      totalRevenueVnd,
      approvedRevenueUsd: totalRevenueUsd,
      totalRevenueUsd,
      firstTopUpClaimedCount,
      nonRealUsersCount,
      nonRealOrdersCount,
      systemAdminsCount,
    },
    hourlyTraffic24h,
    dailySeries14d,
    funnel,
    domainBreakdown,
    deviceBreakdown,
    entryPathBreakdown,
    marketingSources,
    topReferrers,
    viralInviters: topReferrers,
    vipDistribution,
    popularFighters,
    popularPets,
    recentOrders,
    promos,
    giftcodes,
    serverHealth,
    serverTimestamp: now.toISOString(),
  };
}

// ==================== 2. ADMIN USER CRM SEARCH ====================

export function listAdminUsers(
  searchQuery = '',
  limit = 200,
  sortBy: 'recent' | 'bounty' | 'diamonds' | 'level' = 'recent'
): AdminUserCrmRow[] {
  const db = liveOpsStore.getSnapshot();
  const orderStatsMap = buildUserOrderStatsMap(db);
  const nowMs = Date.now();
  const q = typeof searchQuery === 'string' ? searchQuery.trim().toLowerCase() : '';
  const safeLimit = Math.max(1, Math.min(500, Math.trunc(Number(limit) || 200)));

  const matched: ServerUserAccount[] = [];
  for (const user of Object.values(db.users)) {
    // Strictly show ONLY Real Registered Users (Google / Email) + System Master Admin (`[ADMIN]`).
    // Never include anonymous unregistered `ThuyenTruong_*` visitors, `legend_*` NPCs, or synthetic E2E accounts!
    if (!isRealUserAccount(user)) continue;
    if (q) {
      const hitUid = user.uid.toLowerCase().includes(q);
      const hitName = (user.username || '').toLowerCase().includes(q);
      const hitRef = (user.referralCode || '').toLowerCase().includes(q);
      const hitEmail = (user.email || '').toLowerCase().includes(q);
      const { authType } = resolveAccountAuthMeta(user);
      const hitAuth = authType.toLowerCase().includes(q);
      const hitAdmin = isSystemAdminAccount(user) && 'admin'.includes(q);
      if (!hitUid && !hitName && !hitRef && !hitEmail && !hitAuth && !hitAdmin) continue;
    }
    matched.push(user);
  }

  // Always show real human players FIRST (sorted by the chosen sort criterion),
  // followed by the `[ADMIN]` system account!
  matched.sort((a, b) => {
    const aSysAdmin = isSystemAdminAccount(a) ? 1 : 0;
    const bSysAdmin = isSystemAdminAccount(b) ? 1 : 0;
    if (aSysAdmin !== bSysAdmin) return aSysAdmin - bSysAdmin;

    const aReg = resolveAccountAuthMeta(a).isGuest ? 0 : 1;
    const bReg = resolveAccountAuthMeta(b).isGuest ? 0 : 1;
    if (bReg !== aReg) return bReg - aReg;

    if (sortBy === 'bounty') {
      return (
        b.bountyElo - a.bountyElo || (b.updatedAt || '').localeCompare(a.updatedAt || '')
      );
    }
    if (sortBy === 'diamonds') {
      return (
        (b.diamonds || 0) - (a.diamonds || 0) ||
        (b.updatedAt || '').localeCompare(a.updatedAt || '')
      );
    }
    if (sortBy === 'level') {
      const lvDiff =
        resolveAccountLevelAndXp(b).accountLevel - resolveAccountLevelAndXp(a).accountLevel;
      return lvDiff || b.bountyElo - a.bountyElo;
    }
    return (
      (b.updatedAt || '').localeCompare(a.updatedAt || '') || b.bountyElo - a.bountyElo
    );
  });

  return matched
    .slice(0, safeLimit)
    .map((u) => toAdminUserCrmRow(u, orderStatsMap.get(u.uid), nowMs));
}

// ==================== 3. PROMOTIONAL CAMPAIGNS CRUD ====================

export function getActiveAdminPromos(): AdminPromoCampaign[] {
  return adminEngine.getActivePromosCached();
}

export function upsertAdminPromo(input: Partial<AdminPromoCampaign> & { description?: string }): {
  promo: AdminPromoCampaign;
  promos: AdminPromoCampaign[];
} {
  const state = adminEngine.getState();
  const nowIso = new Date().toISOString();

  const rawTitle = typeof input.title === 'string' ? input.title.trim().slice(0, 160) : '';
  if (!rawTitle) {
    throw new Error('Vui lòng nhập tiêu đề chiến dịch sự kiện / ưu đãi.');
  }

  const rawId =
    typeof input.id === 'string' && input.id.trim()
      ? input.id
          .trim()
          .replace(/[^a-zA-Z0-9_-]/g, '_')
          .slice(0, 64)
      : `promo_${crypto.randomUUID().slice(0, 8)}`;

  const existingIdx = state.promos.findIndex((p) => p.id === rawId);
  const existing = existingIdx >= 0 ? state.promos[existingIdx] : null;

  const rawSubtitle =
    typeof input.subtitle === 'string'
      ? input.subtitle.trim().slice(0, 360)
      : typeof input.description === 'string'
        ? input.description.trim().slice(0, 360)
        : existing?.subtitle ?? '';

  const bonusPctRaw = Number(input.bonusDiamondsPct ?? existing?.bonusDiamondsPct ?? 0);
  const bonusDiamondsPct = Number.isFinite(bonusPctRaw)
    ? Math.max(0, Math.min(500, Math.round(bonusPctRaw)))
    : 0;

  const discountPctRaw = Number(input.discountPct ?? existing?.discountPct ?? 0);
  const discountPct = Number.isFinite(discountPctRaw)
    ? Math.max(0, Math.min(95, Math.round(discountPctRaw)))
    : 0;

  const priorityRaw = Number(input.priority ?? existing?.priority ?? 50);
  const priority = Number.isFinite(priorityRaw)
    ? Math.max(0, Math.min(999, Math.round(priorityRaw)))
    : 50;

  const promo: AdminPromoCampaign = {
    id: rawId,
    title: rawTitle,
    subtitle: rawSubtitle,
    badgeText:
      typeof input.badgeText === 'string' && input.badgeText.trim()
        ? input.badgeText.trim().slice(0, 40)
        : existing?.badgeText ?? 'SỰ KIỆN HOT',
    bonusDiamondsPct,
    discountPct,
    ctaTab:
      typeof input.ctaTab === 'string' && input.ctaTab.trim()
        ? input.ctaTab.trim().slice(0, 32)
        : existing?.ctaTab ?? 'TOPUP',
    ctaLabel:
      typeof input.ctaLabel === 'string' && input.ctaLabel.trim()
        ? input.ctaLabel.trim().slice(0, 48)
        : existing?.ctaLabel ?? 'Tham Gia Ngay',
    accentColor:
      typeof input.accentColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(input.accentColor.trim())
        ? input.accentColor.trim()
        : existing?.accentColor ?? '#f59e0b',
    active: typeof input.active === 'boolean' ? input.active : existing?.active ?? true,
    priority,
    startsAt:
      input.startsAt === null
        ? null
        : typeof input.startsAt === 'string' && input.startsAt.trim()
          ? input.startsAt.trim()
          : existing?.startsAt ?? null,
    endsAt:
      input.endsAt === null
        ? null
        : typeof input.endsAt === 'string' && input.endsAt.trim()
          ? input.endsAt.trim()
          : existing?.endsAt ?? null,
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };

  if (existingIdx >= 0) {
    state.promos[existingIdx] = promo;
  } else {
    state.promos.unshift(promo);
  }

  adminEngine.invalidateActivePromosCache();
  adminEngine.scheduleFlush();

  return {
    promo,
    promos: [...state.promos].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0)),
  };
}

export function deleteAdminPromo(promoId: string): {
  deleted: boolean;
  promos: AdminPromoCampaign[];
} {
  const cleanId = typeof promoId === 'string' ? promoId.trim() : '';
  const state = adminEngine.getState();
  const prevLen = state.promos.length;
  state.promos = state.promos.filter((p) => p.id !== cleanId);
  const deleted = state.promos.length !== prevLen;
  if (deleted) {
    adminEngine.invalidateActivePromosCache();
    adminEngine.scheduleFlush();
  }
  return {
    deleted,
    promos: [...state.promos].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0)),
  };
}

// ==================== 4. GIFTCODES CRUD & PUBLIC PLAYER REDEMPTION ====================

export function createOrUpdateGiftcode(input: {
  code?: string;
  gold?: number;
  diamonds?: number;
  sHeroTickets?: number;
  inviteSpinTickets?: number;
  fighterId?: string | null;
  petId?: string | null;
  maxUses?: number;
  active?: boolean;
  note?: string;
  expiresAt?: string | null;
}): {
  giftcode: AdminGiftcodeSummary;
  giftcodes: AdminGiftcodeSummary[];
} {
  const cleanCode = String(input.code ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 28);

  if (cleanCode.length < 3) {
    throw new Error('Mã Giftcode cần tối thiểu 3 ký tự chữ/số (VD: TANTHU2026).');
  }

  const state = adminEngine.getState();
  const existing = state.giftcodes[cleanCode];
  const nowIso = new Date().toISOString();

  const gold = Math.max(
    0,
    Math.min(10_000_000, Math.trunc(Number(input.gold ?? existing?.gold ?? 0) || 0))
  );
  const diamonds = Math.max(
    0,
    Math.min(100_000, Math.trunc(Number(input.diamonds ?? existing?.diamonds ?? 0) || 0))
  );
  const rawTickets = input.sHeroTickets ?? input.inviteSpinTickets ?? existing?.sHeroTickets ?? 0;
  const sHeroTickets = Math.max(0, Math.min(50, Math.trunc(Number(rawTickets) || 0)));
  const maxUses = Math.max(
    1,
    Math.min(1_000_000, Math.trunc(Number(input.maxUses ?? existing?.maxUses ?? 1_000) || 1_000))
  );

  let fighterId: FighterId | null = existing?.fighterId ?? null;
  if (input.fighterId === null || input.fighterId === '') {
    fighterId = null;
  } else if (typeof input.fighterId === 'string' && input.fighterId.trim()) {
    const fid = input.fighterId.trim() as FighterId;
    if (!FIGHTER_CATALOG[fid]) {
      throw new Error(`Tướng "${fid}" không tồn tại trong danh mục.`);
    }
    fighterId = fid;
  }

  let petId: string | null = existing?.petId ?? null;
  if (input.petId === null || input.petId === '') {
    petId = null;
  } else if (typeof input.petId === 'string' && input.petId.trim()) {
    const pid = input.petId.trim();
    if (!SERVER_PETS_RULES[pid]) {
      throw new Error(`Thú cưng "${pid}" không tồn tại trong Khu Bảo Tồn.`);
    }
    petId = pid;
  }

  if (gold === 0 && diamonds === 0 && sHeroTickets === 0 && !fighterId && !petId) {
    throw new Error('Giftcode cần có ít nhất 1 phần thưởng (Vàng, Kim Cương, Vé S, Tướng hoặc Pet).');
  }

  const entry: AdminGiftcode = {
    code: cleanCode,
    gold,
    diamonds,
    sHeroTickets,
    fighterId,
    petId,
    maxUses,
    usedCount: existing?.usedCount ?? 0,
    redeemedUids: existing?.redeemedUids ?? [],
    active: typeof input.active === 'boolean' ? input.active : existing?.active ?? true,
    note:
      typeof input.note === 'string'
        ? input.note.trim().slice(0, 160)
        : existing?.note ?? 'Code Sự Kiện Grand Line',
    expiresAt:
      input.expiresAt === null || input.expiresAt === ''
        ? null
        : typeof input.expiresAt === 'string'
          ? input.expiresAt.trim()
          : existing?.expiresAt ?? null,
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };

  state.giftcodes[cleanCode] = entry;
  adminEngine.scheduleFlush();

  const giftcodes = Object.values(state.giftcodes)
    .map(summarizeGiftcode)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return {
    giftcode: summarizeGiftcode(entry),
    giftcodes,
  };
}

export function deleteGiftcode(rawCode: string): {
  deleted: boolean;
  giftcodes: AdminGiftcodeSummary[];
} {
  const cleanCode = String(rawCode ?? '').trim().toUpperCase();
  const state = adminEngine.getState();
  const deleted = Boolean(cleanCode && state.giftcodes[cleanCode]);
  if (deleted) {
    delete state.giftcodes[cleanCode];
    adminEngine.scheduleFlush();
  }
  const giftcodes = Object.values(state.giftcodes)
    .map(summarizeGiftcode)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return { deleted, giftcodes };
}

export async function redeemGiftcodeForUser(uid: string, rawCode: string) {
  const cleanCode = typeof rawCode === 'string' ? rawCode.trim().toUpperCase() : '';
  if (!cleanCode) {
    throw new Error('Vui lòng nhập mã Giftcode!');
  }

  const state = adminEngine.getState();
  const codeEntry = state.giftcodes[cleanCode];
  if (!codeEntry) {
    throw new Error('Mã Giftcode không tồn tại hoặc đã hết hạn!');
  }
  if (!codeEntry.active) {
    throw new Error('Mã Giftcode này hiện đang tạm khóa!');
  }
  if (codeEntry.expiresAt) {
    const expMs = Date.parse(codeEntry.expiresAt);
    if (Number.isFinite(expMs) && Date.now() > expMs) {
      throw new Error('Mã Giftcode này đã hết thời hạn sử dụng!');
    }
  }

  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) {
      throw new Error('Không tìm thấy hồ sơ Thuyền Trưởng.');
    }
    if (codeEntry.usedCount >= codeEntry.maxUses) {
      throw new Error('Mã Giftcode này đã hết lượt sử dụng!');
    }
    if (codeEntry.redeemedUids.includes(uid)) {
      throw new Error('Bạn đã nhập mã Giftcode này trước đó rồi!');
    }

    const nowIso = new Date().toISOString();
    codeEntry.usedCount += 1;
    codeEntry.redeemedUids.push(uid);
    codeEntry.updatedAt = nowIso;
    adminEngine.scheduleFlush();

    const rewardParts: string[] = [];

    if (codeEntry.gold > 0) {
      user.gold += codeEntry.gold;
      db.ledger.push({
        id: `ldg_${crypto.randomUUID().slice(0, 12)}`,
        uid: user.uid,
        currency: 'GOLD',
        delta: codeEntry.gold,
        balanceAfter: user.gold,
        reason: `GIFTCODE:${cleanCode}`,
        idempotencyKey: `gift_${cleanCode}_${user.uid}:G`,
        createdAt: nowIso,
      });
      rewardParts.push(`+${codeEntry.gold.toLocaleString('en-US')} Vàng`);
    }

    if (codeEntry.diamonds > 0) {
      user.diamonds += codeEntry.diamonds;
      db.ledger.push({
        id: `ldg_${crypto.randomUUID().slice(0, 12)}`,
        uid: user.uid,
        currency: 'DIAMONDS',
        delta: codeEntry.diamonds,
        balanceAfter: user.diamonds,
        reason: `GIFTCODE:${cleanCode}`,
        idempotencyKey: `gift_${cleanCode}_${user.uid}:D`,
        createdAt: nowIso,
      });
      rewardParts.push(`+${codeEntry.diamonds.toLocaleString('en-US')} Kim Cương`);
    }

    if (codeEntry.sHeroTickets > 0) {
      user.sHeroTickets = (user.sHeroTickets ?? 0) + codeEntry.sHeroTickets;
      rewardParts.push(`+${codeEntry.sHeroTickets} Vé Quay Tướng Hạng S`);
    }

    if (codeEntry.fighterId && FIGHTER_CATALOG[codeEntry.fighterId]) {
      const fid = codeEntry.fighterId;
      if (!user.ownedFighters.includes(fid)) {
        user.ownedFighters.push(fid);
        if (!user.loadouts[fid]) {
          user.loadouts[fid] = createDefaultLoadout(fid);
        }
        rewardParts.push(`Mở khóa Tướng ${FIGHTER_CATALOG[fid].commercialName}`);
      } else {
        // Fallback compensation if already owned
        const compGold = 5_000;
        user.gold += compGold;
        rewardParts.push(`+${compGold.toLocaleString('en-US')} Vàng (Quy đổi Tướng đã sở hữu)`);
      }
    }

    if (codeEntry.petId && SERVER_PETS_RULES[codeEntry.petId]) {
      const pid = codeEntry.petId;
      if (!Array.isArray(user.ownedPets)) user.ownedPets = [];
      if (!user.ownedPets.includes(pid)) {
        user.ownedPets.push(pid);
        if (!user.petLevels) user.petLevels = {};
        user.petLevels[pid] = 1;
        if (!user.equippedPetId) {
          user.equippedPetId = pid;
        }
        rewardParts.push(`Thú Cưng ${SERVER_PETS_RULES[pid].nameVi}`);
      }
    }

    if (db.ledger.length > 5_000) {
      db.ledger.splice(0, db.ledger.length - 5_000);
    }
    user.updatedAt = nowIso;

    const rewardSummaryVi =
      rewardParts.length > 0 ? rewardParts.join(' · ') : 'Nhận quà Giftcode thành công!';

    return {
      ok: true as const,
      code: cleanCode,
      rewardSummaryVi,
      rewards: {
        gold: codeEntry.gold,
        diamonds: codeEntry.diamonds,
        sHeroTickets: codeEntry.sHeroTickets,
        inviteSpinTickets: codeEntry.sHeroTickets,
        fighterId: codeEntry.fighterId,
        petId: codeEntry.petId,
      },
      profile: serializeClientProfile(user),
    };
  });
}

// ==================== 5. DIRECT ADMIN CRM GRANT & 1-CLICK ORDER APPROVAL ====================

function findUserByAdminQuery(
  db: LiveOpsDatabaseSchema,
  rawTarget: string
): ServerUserAccount | undefined {
  const clean = rawTarget.trim();
  if (!clean) return undefined;

  if (db.users[clean]) return db.users[clean];

  const lower = clean.toLowerCase();
  const emailUid = db.emailIndex[lower];
  if (emailUid && db.users[emailUid]) return db.users[emailUid];

  const refUid = db.referralCodeIndex[clean.toUpperCase()];
  if (refUid && db.users[refUid]) return db.users[refUid];

  for (const u of Object.values(db.users)) {
    if (u.username && u.username.trim().toLowerCase() === lower) {
      return u;
    }
  }
  return undefined;
}

export async function grantRewardsToUser(
  targetUidOrUsername: string,
  payload: AdminGrantPayload
) {
  const rawTarget = typeof targetUidOrUsername === 'string' ? targetUidOrUsername.trim() : '';
  if (!rawTarget) {
    throw new Error('Vui lòng nhập UID, Email, Tên Thuyền Trưởng hoặc Mã Mời của người chơi.');
  }

  return liveOpsStore.runAtomic((db) => {
    const user = findUserByAdminQuery(db, rawTarget);
    if (!user) {
      throw new Error(`Không tìm thấy Thuyền Trưởng khớp với "${rawTarget}".`);
    }

    const ext = user as ServerUserAccount & ExtendedServerAccountFields;
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const appliedParts: string[] = [];

    // Ensure defensive collections
    if (!Array.isArray(user.ownedFighters) || user.ownedFighters.length === 0) {
      user.ownedFighters = ['luffy'];
    }
    if (!Array.isArray(user.ownedSkins)) {
      user.ownedSkins = ['skin_default'];
    }
    if (!Array.isArray(user.ownedPets)) {
      user.ownedPets = [];
    }
    if (!user.petLevels || typeof user.petLevels !== 'object' || Array.isArray(user.petLevels)) {
      user.petLevels = {};
    }
    if (!Array.isArray(user.ownedShips) || user.ownedShips.length === 0) {
      user.ownedShips = [DEFAULT_STARTER_SHIP_ID];
    }
    if (!user.shipLevels || typeof user.shipLevels !== 'object' || Array.isArray(user.shipLevels)) {
      user.shipLevels = { [DEFAULT_STARTER_SHIP_ID]: 1 };
    }
    if (!Array.isArray(user.ownedSkillScrolls)) {
      user.ownedSkillScrolls = [];
    }
    if (!Array.isArray(user.ownedCustomSkills)) {
      user.ownedCustomSkills = [];
    }
    if (!Array.isArray(user.ownedComboTechs)) {
      user.ownedComboTechs = [];
    }
    if (!Array.isArray(user.ownedRunes)) {
      user.ownedRunes = [];
    }
    if (!user.runeLevels || typeof user.runeLevels !== 'object' || Array.isArray(user.runeLevels)) {
      user.runeLevels = {};
    }
    if (!user.loadouts || typeof user.loadouts !== 'object' || Array.isArray(user.loadouts)) {
      user.loadouts = {};
    }

    // ==================== 1. CURRENCIES & VIP ====================

    if (payload.setGold !== undefined && payload.setGold !== null && Number.isFinite(Number(payload.setGold))) {
      const exactGold = Math.max(0, Math.min(999_999_999, Math.trunc(Number(payload.setGold))));
      const diff = exactGold - (user.gold || 0);
      user.gold = exactGold;
      if (diff !== 0) {
        db.ledger.push({
          id: `ldg_${crypto.randomUUID().slice(0, 12)}`,
          uid: user.uid,
          currency: 'GOLD',
          delta: diff,
          balanceAfter: user.gold,
          reason: 'ADMIN_CRM_SET_GOLD',
          idempotencyKey: `adm_setgold_${user.uid}_${crypto.randomUUID().slice(0, 8)}`,
          createdAt: nowIso,
        });
      }
      appliedParts.push(`Đặt Vàng = ${exactGold.toLocaleString('en-US')}`);
    } else {
      const goldDelta = Math.trunc(Number(payload.gold) || 0);
      if (goldDelta !== 0) {
        user.gold = Math.max(0, (user.gold || 0) + goldDelta);
        db.ledger.push({
          id: `ldg_${crypto.randomUUID().slice(0, 12)}`,
          uid: user.uid,
          currency: 'GOLD',
          delta: goldDelta,
          balanceAfter: user.gold,
          reason: 'ADMIN_CRM_GRANT',
          idempotencyKey: `adm_gold_${user.uid}_${crypto.randomUUID().slice(0, 8)}`,
          createdAt: nowIso,
        });
        appliedParts.push(`${goldDelta > 0 ? '+' : ''}${goldDelta.toLocaleString('en-US')} Vàng`);
      }
    }

    if (
      payload.setDiamonds !== undefined &&
      payload.setDiamonds !== null &&
      Number.isFinite(Number(payload.setDiamonds))
    ) {
      const exactDiamonds = Math.max(
        0,
        Math.min(999_999_999, Math.trunc(Number(payload.setDiamonds)))
      );
      const diff = exactDiamonds - (user.diamonds || 0);
      user.diamonds = exactDiamonds;
      if (diff !== 0) {
        db.ledger.push({
          id: `ldg_${crypto.randomUUID().slice(0, 12)}`,
          uid: user.uid,
          currency: 'DIAMONDS',
          delta: diff,
          balanceAfter: user.diamonds,
          reason: 'ADMIN_CRM_SET_DIAMONDS',
          idempotencyKey: `adm_setkc_${user.uid}_${crypto.randomUUID().slice(0, 8)}`,
          createdAt: nowIso,
        });
      }
      appliedParts.push(`Đặt Kim Cương = ${exactDiamonds.toLocaleString('en-US')}`);
    } else {
      const diamondsDelta = Math.trunc(Number(payload.diamonds) || 0);
      if (diamondsDelta !== 0) {
        user.diamonds = Math.max(0, (user.diamonds || 0) + diamondsDelta);
        db.ledger.push({
          id: `ldg_${crypto.randomUUID().slice(0, 12)}`,
          uid: user.uid,
          currency: 'DIAMONDS',
          delta: diamondsDelta,
          balanceAfter: user.diamonds,
          reason: 'ADMIN_CRM_GRANT',
          idempotencyKey: `adm_kc_${user.uid}_${crypto.randomUUID().slice(0, 8)}`,
          createdAt: nowIso,
        });
        appliedParts.push(
          `${diamondsDelta > 0 ? '+' : ''}${diamondsDelta.toLocaleString('en-US')} Kim Cương`
        );
      }
    }

    if (
      payload.setSHeroTickets !== undefined &&
      payload.setSHeroTickets !== null &&
      Number.isFinite(Number(payload.setSHeroTickets))
    ) {
      const exactTickets = Math.max(0, Math.min(99_999, Math.trunc(Number(payload.setSHeroTickets))));
      user.sHeroTickets = exactTickets;
      appliedParts.push(`Đặt Vé Tướng S = ${exactTickets}`);
    } else {
      const ticketsDelta = Math.trunc(Number(payload.sHeroTickets) || 0);
      if (ticketsDelta !== 0) {
        user.sHeroTickets = Math.max(0, (user.sHeroTickets ?? 0) + ticketsDelta);
        appliedParts.push(`${ticketsDelta > 0 ? '+' : ''}${ticketsDelta} Vé Tướng S`);
      }
    }

    const hasSetVipLevel =
      payload.setVipLevel !== undefined &&
      payload.setVipLevel !== null &&
      Number.isFinite(Number(payload.setVipLevel));
    if (hasSetVipLevel) {
      const targetLevel = Math.max(0, Math.min(12, Math.trunc(Number(payload.setVipLevel))));
      const tierMeta = VIP_TIERS_CATALOG[targetLevel] ?? VIP_TIERS_CATALOG[0];
      const targetMinPoints = tierMeta.minVipPoints;
      ext.vipPoints = targetMinPoints;

      if (!Array.isArray(user.firstTopUpPackagesUsed)) {
        user.firstTopUpPackagesUsed = [];
      }
      user.firstTopUpPackagesUsed = user.firstTopUpPackagesUsed.filter(
        (id) => !id.startsWith('admin_vip_pts_')
      );
      user.firstTopUpPackagesUsed.push(`admin_vip_pts_set_${targetMinPoints}`);

      if (targetLevel >= 1) {
        if (user.vipExpiresAtMs <= nowMs) {
          user.vipExpiresAtMs = nowMs + 30 * 86_400_000;
        }
        if (!Array.isArray(user.ownedCosmetics)) {
          user.ownedCosmetics = [];
        }
        if (!user.ownedCosmetics.includes(VIP_MONTHLY_CONFIG.grantedFrameId)) {
          user.ownedCosmetics.push(VIP_MONTHLY_CONFIG.grantedFrameId);
        }
      } else if (Math.trunc(Number(payload.vipDays) || 0) <= 0) {
        user.vipExpiresAtMs = 0;
      }

      appliedParts.push(
        `Đặt Cấp VIP = VIP ${targetLevel} (${tierMeta.titleVi} · ${targetMinPoints.toLocaleString('en-US')} Điểm VIP)`
      );
    }

    const vipDaysGrant = Math.trunc(Number(payload.vipDays) || 0);
    if (vipDaysGrant > 0) {
      const safeDays = Math.min(3650, vipDaysGrant);
      const baseExpiry = user.vipExpiresAtMs > nowMs ? user.vipExpiresAtMs : nowMs;
      user.vipExpiresAtMs = baseExpiry + safeDays * 86_400_000;
      appliedParts.push(`+${safeDays} Ngày Thẻ Tháng VIP`);
    }

    const vipPointsGrant = Math.max(0, Math.trunc(Number(payload.vipPoints) || 0));
    if (vipPointsGrant > 0) {
      const currentVipBefore = resolvePlayerVipStatus({
        vipPoints: ext.vipPoints,
        vipExpiresAtMs: user.vipExpiresAtMs,
        vipActive: user.vipExpiresAtMs > nowMs,
        isPremiumPass: user.isPremiumPass,
        firstTopUpPackagesUsed: user.firstTopUpPackagesUsed,
        ownedSkins: user.ownedSkins,
        ownedFighters: user.ownedFighters,
        nowMs,
      });
      if (user.vipExpiresAtMs <= nowMs) {
        user.vipExpiresAtMs = nowMs + 30 * 86_400_000;
      } else if (vipDaysGrant <= 0 && !hasSetVipLevel) {
        user.vipExpiresAtMs += 15 * 86_400_000;
      }
      ext.vipPoints = currentVipBefore.vipPoints + vipPointsGrant;
      if (!Array.isArray(user.firstTopUpPackagesUsed)) {
        user.firstTopUpPackagesUsed = [];
      }
      user.firstTopUpPackagesUsed.push(`admin_vip_pts_add_${vipPointsGrant}`);
      appliedParts.push(`+${vipPointsGrant.toLocaleString('en-US')} Điểm VIP`);
    }

    // ==================== 2. BOUNTY, RANKED RP & ACCOUNT LEVEL (1..100) ====================

    if (
      payload.setBountyElo !== undefined &&
      payload.setBountyElo !== null &&
      Number.isFinite(Number(payload.setBountyElo))
    ) {
      const exactBounty = Math.max(
        MIN_BOUNTY_ELO,
        Math.min(99_999_999_999, Math.trunc(Number(payload.setBountyElo)))
      );
      user.bountyElo = exactBounty;
      user.highestBounty = Math.max(user.highestBounty || 0, user.bountyElo);
      user.rankTier = calculateBountyRankTier(user.bountyElo);
      liveOpsStore.invalidateLeaderboard();
      appliedParts.push(
        `Đặt Truy Nã = ${exactBounty.toLocaleString('en-US')} ฿ (${user.rankTier})`
      );
    } else {
      const bountyDelta = Math.trunc(Number(payload.bountyDelta) || 0);
      if (bountyDelta !== 0) {
        user.bountyElo = Math.max(MIN_BOUNTY_ELO, user.bountyElo + bountyDelta);
        user.highestBounty = Math.max(user.highestBounty || 0, user.bountyElo);
        user.rankTier = calculateBountyRankTier(user.bountyElo);
        liveOpsStore.invalidateLeaderboard();
        appliedParts.push(
          `${bountyDelta > 0 ? '+' : ''}${bountyDelta.toLocaleString('en-US')} ฿ Truy Nã (${user.rankTier})`
        );
      }
    }

    if (
      payload.setRankedRp !== undefined &&
      payload.setRankedRp !== null &&
      Number.isFinite(Number(payload.setRankedRp))
    ) {
      const exactRp = Math.max(0, Math.min(999_999, Math.trunc(Number(payload.setRankedRp))));
      user.rankedRp = {
        RANKED_1V1: exactRp,
        RANKED_1V1_TEAM_RELAY: exactRp,
        TREASURE_RUSH_2V2: exactRp,
        RANKED_3V3: exactRp,
      };
      appliedParts.push(`Đặt Điểm Rank RP = ${exactRp.toLocaleString('en-US')}`);
    } else {
      const rpDelta = Math.trunc(Number(payload.rankedRpDelta) || 0);
      if (rpDelta !== 0) {
        const curRp = normalizeRankedRp(user.rankedRp);
        user.rankedRp = {
          RANKED_1V1: Math.max(0, curRp.RANKED_1V1 + rpDelta),
          RANKED_1V1_TEAM_RELAY: Math.max(0, (curRp.RANKED_1V1_TEAM_RELAY ?? 0) + rpDelta),
          TREASURE_RUSH_2V2: Math.max(0, curRp.TREASURE_RUSH_2V2 + rpDelta),
          RANKED_3V3: Math.max(0, curRp.RANKED_3V3 + rpDelta),
        };
        appliedParts.push(`${rpDelta > 0 ? '+' : ''}${rpDelta.toLocaleString('en-US')} Rank RP`);
      }
    }

    if (
      payload.setAccountLevel !== undefined &&
      payload.setAccountLevel !== null &&
      Number.isFinite(Number(payload.setAccountLevel))
    ) {
      const clampedLv = Math.max(
        MIN_ACCOUNT_LEVEL,
        Math.min(MAX_ACCOUNT_LEVEL, Math.trunc(Number(payload.setAccountLevel)))
      );
      const targetXp = getTotalXpForLevel(clampedLv);
      ext.accountXp = targetXp;
      ext.accountLevel = clampedLv;
      appliedParts.push(`Đặt Cấp Tài Khoản = Lv.${clampedLv}/${MAX_ACCOUNT_LEVEL}`);
    }

    // ==================== 3. HEROES & FULL 4-STAGE AWAKENINGS ====================

    if (payload.unlockAllFighters) {
      let newlyAdded = 0;
      for (const fid of ALL_FIGHTER_IDS) {
        if (!user.ownedFighters.includes(fid)) {
          user.ownedFighters.push(fid);
          newlyAdded += 1;
        }
        if (!user.loadouts[fid]) {
          user.loadouts[fid] = createDefaultLoadout(fid);
        }
      }
      appliedParts.push(
        newlyAdded > 0
          ? `Mở khóa toàn bộ ${ALL_FIGHTER_IDS.length} Tướng (+${newlyAdded} tướng mới)`
          : `Đã sở hữu đủ ${ALL_FIGHTER_IDS.length}/${ALL_FIGHTER_IDS.length} Tướng`
      );
    }

    if (typeof payload.fighterId === 'string' && payload.fighterId.trim()) {
      const fid = payload.fighterId.trim() as FighterId;
      if (!FIGHTER_CATALOG[fid]) {
        throw new Error(`Tướng "${fid}" không hợp lệ.`);
      }
      if (!user.ownedFighters.includes(fid)) {
        user.ownedFighters.push(fid);
        if (!user.loadouts[fid]) {
          user.loadouts[fid] = createDefaultLoadout(fid);
        }
        appliedParts.push(`Mở khóa Tướng ${FIGHTER_CATALOG[fid].commercialName}`);
      } else {
        appliedParts.push(`Đã có Tướng ${FIGHTER_CATALOG[fid].commercialName}`);
      }
    }

    if (Array.isArray(payload.fighterIds) && payload.fighterIds.length > 0) {
      const unlockedNames: string[] = [];
      for (const rawId of payload.fighterIds) {
        if (typeof rawId !== 'string' || !rawId.trim()) continue;
        const fid = rawId.trim() as FighterId;
        if (!FIGHTER_CATALOG[fid]) continue;
        if (!user.ownedFighters.includes(fid)) {
          user.ownedFighters.push(fid);
          if (!user.loadouts[fid]) {
            user.loadouts[fid] = createDefaultLoadout(fid);
          }
          unlockedNames.push(FIGHTER_CATALOG[fid].commercialName);
        }
      }
      if (unlockedNames.length > 0) {
        appliedParts.push(
          unlockedNames.length <= 3
            ? `Mở Tướng: ${unlockedNames.join(', ')}`
            : `Mở ${unlockedNames.length} Tướng đã chọn`
        );
      }
    }

    if (typeof payload.revokeFighterId === 'string' && payload.revokeFighterId.trim()) {
      const fid = payload.revokeFighterId.trim() as FighterId;
      if (fid === 'luffy') {
        throw new Error('Không thể thu hồi tướng khởi đầu mặc định (Luffy Mũ Rơm).');
      }
      const idx = user.ownedFighters.indexOf(fid);
      if (idx >= 0) {
        user.ownedFighters.splice(idx, 1);
        if (user.ownedFighters.length === 0) {
          user.ownedFighters.push('luffy');
        }
        if (user.showcaseFighterId === fid) {
          user.showcaseFighterId = user.ownedFighters[0] || 'luffy';
        }
        if (Array.isArray(user.equippedSquadIds)) {
          const fallbackSquad: FighterId[] = [];
          for (const sqId of user.equippedSquadIds) {
            if (sqId !== fid && user.ownedFighters.includes(sqId) && !fallbackSquad.includes(sqId)) {
              fallbackSquad.push(sqId);
            }
          }
          for (const ownedId of user.ownedFighters) {
            if (fallbackSquad.length >= 3) break;
            if (!fallbackSquad.includes(ownedId)) fallbackSquad.push(ownedId);
          }
          while (fallbackSquad.length < 3) {
            fallbackSquad.push('luffy');
          }
          user.equippedSquadIds = [fallbackSquad[0], fallbackSquad[1], fallbackSquad[2]];
        }
        const label = FIGHTER_CATALOG[fid]?.commercialName ?? fid;
        appliedParts.push(`Thu hồi Tướng ${label}`);
      }
    }

    if (typeof payload.awakenFighterId === 'string' && payload.awakenFighterId.trim()) {
      const fid = payload.awakenFighterId.trim() as FighterId;
      if (!FIGHTER_CATALOG[fid]) {
        throw new Error(`Tướng "${fid}" không hợp lệ.`);
      }
      if (!user.ownedFighters.includes(fid)) {
        user.ownedFighters.push(fid);
      }
      if (!user.loadouts[fid]) {
        user.loadouts[fid] = createDefaultLoadout(fid);
      }
      user.loadouts[fid].unlockedMaxAwakenTier = Math.max(
        user.loadouts[fid].unlockedMaxAwakenTier || 0,
        10
      );
      appliedParts.push(`Max 4 Tầng Thức Tỉnh cho ${FIGHTER_CATALOG[fid].commercialName}`);
    }

    if (payload.maxAllAwakenTiers) {
      for (const fid of user.ownedFighters) {
        if (!FIGHTER_CATALOG[fid]) continue;
        if (!user.loadouts[fid]) {
          user.loadouts[fid] = createDefaultLoadout(fid);
        }
        user.loadouts[fid].unlockedMaxAwakenTier = Math.max(
          user.loadouts[fid].unlockedMaxAwakenTier || 0,
          10
        );
      }
      appliedParts.push(
        `Mở Full 4 Tầng Thức Tỉnh (Gear 5 Nika / Hắc Long Loki / Awakened) cho ${user.ownedFighters.length} Tướng`
      );
    }

    // ==================== 4. 3D SKINS, SHIPS, PETS, SCROLLS & RUNE RINGS ====================

    if (payload.unlockAllSkins) {
      const skinSet = new Set<string>(['skin_default', ...user.ownedSkins]);
      const beforeSize = skinSet.size;
      for (const s of SKIN_CATALOG) {
        skinSet.add(s.id);
      }
      user.ownedSkins = Array.from(skinSet);
      const added = user.ownedSkins.length - beforeSize;
      appliedParts.push(
        added > 0
          ? `Mở Full ${SKIN_CATALOG.length} Trang Phục 3D (+${added} skin mới)`
          : `Đã sở hữu đủ ${SKIN_CATALOG.length}/${SKIN_CATALOG.length} Trang Phục 3D`
      );
    } else if (typeof payload.skinId === 'string' && payload.skinId.trim()) {
      const sid = payload.skinId.trim();
      const skinEntry = SKIN_CATALOG.find((s) => s.id === sid);
      if (!skinEntry) {
        throw new Error(`Trang phục 3D "${sid}" không tồn tại trong danh mục.`);
      }
      if (!user.ownedSkins.includes(sid)) {
        user.ownedSkins.push(sid);
        appliedParts.push(`Mở Trang Phục 3D: ${skinEntry.name}`);
      } else {
        appliedParts.push(`Đã có Trang Phục: ${skinEntry.name}`);
      }
    }

    if (payload.unlockAllShipsMax) {
      const shipSet = new Set<string>([...user.ownedShips, ...ALL_SHIP_IDS]);
      user.ownedShips = Array.from(shipSet);
      for (const sid of ALL_SHIP_IDS) {
        user.shipLevels[sid] = MAX_SHIP_LEVEL;
      }
      if (!user.equippedShipId || user.equippedShipId === DEFAULT_STARTER_SHIP_ID) {
        user.equippedShipId = 'ship_thousand_sunny';
      }
      appliedParts.push(`Mở Full ${ALL_SHIP_IDS.length} Chiến Hạm MAX Lv.${MAX_SHIP_LEVEL}`);
    } else if (typeof payload.shipId === 'string' && payload.shipId.trim()) {
      const sid = payload.shipId.trim();
      if (!isValidShipId(sid)) {
        throw new Error(`Chiến Hạm "${sid}" không hợp lệ.`);
      }
      const hasExplicitLv =
        payload.shipLevel !== undefined &&
        payload.shipLevel !== null &&
        Number.isFinite(Number(payload.shipLevel));
      const targetLv = hasExplicitLv
        ? clampShipLevel(Number(payload.shipLevel))
        : clampShipLevel(user.shipLevels[sid] ?? 1);
      const wasOwned = user.ownedShips.includes(sid);
      if (!wasOwned) {
        user.ownedShips.push(sid);
      }
      user.shipLevels[sid] = targetLv;
      if (!user.equippedShipId || user.equippedShipId === DEFAULT_STARTER_SHIP_ID) {
        user.equippedShipId = sid;
      }
      appliedParts.push(
        wasOwned && hasExplicitLv
          ? `Nâng Chiến Hạm ${SHIPS_CATALOG[sid].name} lên Lv.${targetLv}`
          : `Mở Chiến Hạm ${SHIPS_CATALOG[sid].name} (Lv.${targetLv})`
      );
    }

    if (payload.unlockAllPets) {
      const petSet = new Set<string>([...user.ownedPets, ...ALL_PET_IDS]);
      const before = user.ownedPets.length;
      user.ownedPets = Array.from(petSet);
      for (const pid of ALL_PET_IDS) {
        user.petLevels[pid] = Math.max(user.petLevels[pid] || 0, 10);
      }
      if (!user.equippedPetId && ALL_PET_IDS.length > 0) {
        user.equippedPetId = 'pet_sunny_spirit';
      }
      const added = user.ownedPets.length - before;
      appliedParts.push(
        added > 0
          ? `Mở Full ${ALL_PET_IDS.length} Thú Cưng 3D (+${added} pet mới)`
          : `Đã sở hữu đủ ${ALL_PET_IDS.length} Thú Cưng 3D (Nâng Lv.10)`
      );
    } else if (typeof payload.petId === 'string' && payload.petId.trim()) {
      const pid = payload.petId.trim();
      if (!SERVER_PETS_RULES[pid]) {
        throw new Error(`Thú Cưng "${pid}" không hợp lệ.`);
      }
      if (!user.ownedPets.includes(pid)) {
        user.ownedPets.push(pid);
        user.petLevels[pid] = Math.max(user.petLevels[pid] || 0, 1);
        if (!user.equippedPetId) {
          user.equippedPetId = pid;
        }
        appliedParts.push(`Mở Pet ${SERVER_PETS_RULES[pid].nameVi}`);
      } else {
        appliedParts.push(`Đã sở hữu ${SERVER_PETS_RULES[pid].nameVi}`);
      }
    }

    if (payload.grantFutureSightHaki) {
      if (!user.ownedSkillScrolls.includes(ADVANCED_OBSERVATION_HAKI_ITEM_ID)) {
        user.ownedSkillScrolls.push(ADVANCED_OBSERVATION_HAKI_ITEM_ID);
        appliedParts.push('Mở Haki Quan Sát Cấp Cao · Thấu Thị Tương Lai');
      } else {
        appliedParts.push('Đã sở hữu Haki Quan Sát Cấp Cao');
      }
    }

    if (payload.unlockAllScrolls) {
      const scrollSet = new Set<string>([
        ...user.ownedSkillScrolls,
        ...SKILL_SCROLL_CATALOG.map((s) => s.id),
        ADVANCED_OBSERVATION_HAKI_ITEM_ID,
      ]);
      user.ownedSkillScrolls = Array.from(scrollSet);
      user.ownedCustomSkills = Array.from(
        new Set<string>([...user.ownedCustomSkills, ...CUSTOM_SKILL_CATALOG.map((s) => s.id)])
      );
      user.ownedComboTechs = Array.from(
        new Set<string>([...user.ownedComboTechs, ...COMBO_TECHNIQUE_CATALOG.map((c) => c.id)])
      );
      appliedParts.push(
        `Mở Toàn Bộ ${user.ownedSkillScrolls.length} Bí Kíp Võ Kỹ & Haki Quan Sát Cấp Cao`
      );
    }

    if (payload.unlockAllRuneRings) {
      user.unlockedRuneRings = 3;
      user.ownedRunes = Array.from(
        new Set<string>([...user.ownedRunes, ...RUNE_CATALOG.map((r) => r.id)])
      );
      for (const r of RUNE_CATALOG) {
        user.runeLevels[r.id] = Math.max(user.runeLevels[r.id] || 0, RUNE_MAX_LEVEL);
      }
      appliedParts.push('Mở Full 3 Vòng Ngọc (18 Ô Ngọc Bổ Trợ Max Cấp)');
    }

    // ==================== 5. ACCOUNT ADMINISTRATION (RENAME / PASSWORD / SUSPEND) ====================

    if (typeof payload.newUsername === 'string' && payload.newUsername.trim()) {
      const cleanedName = payload.newUsername.trim().replace(/[<>]/g, '');
      if (cleanedName.length < 3 || cleanedName.length > 24) {
        throw new Error('Tên Thuyền Trưởng mới phải từ 3 đến 24 ký tự.');
      }
      const prevName = user.username;
      user.username = cleanedName;
      liveOpsStore.indexUser(user);
      liveOpsStore.invalidateLeaderboard();
      appliedParts.push(`Đổi tên "${prevName}" → "${cleanedName}"`);
    }

    if (typeof payload.newPassword === 'string' && payload.newPassword.trim()) {
      const cleanPass = payload.newPassword.trim();
      if (cleanPass.length < 6 || cleanPass.length > 72) {
        throw new Error('Mật khẩu đặt lại phải từ 6 đến 72 ký tự.');
      }
      const { hash, salt } = hashPassword(cleanPass);
      user.passwordHash = hash;
      user.passwordSalt = salt;
      if (user.email && user.email.trim()) {
        user.isGuest = false;
        db.emailIndex[user.email.trim().toLowerCase()] = user.uid;
      }
      liveOpsStore.indexUser(user);
      appliedParts.push('Đã đặt lại mật khẩu đăng nhập mới');
    }

    if (typeof payload.isSuspended === 'boolean') {
      if (
        payload.isSuspended &&
        (user.isAdmin || user.email?.trim().toLowerCase() === MASTER_ADMIN_EMAIL)
      ) {
        throw new Error('Không thể khóa tài khoản Master Admin hệ thống.');
      }
      ext.isSuspended = payload.isSuspended;
      appliedParts.push(
        payload.isSuspended ? 'Đã khóa (tạm đình chỉ) tài khoản' : 'Đã mở khóa tài khoản'
      );
    }

    if (appliedParts.length === 0) {
      throw new Error(
        'Vui lòng chọn hoặc nhập ít nhất 1 thao tác quản lý / phần thưởng cho tài khoản.'
      );
    }

    if (db.ledger.length > 5_000) {
      db.ledger.splice(0, db.ledger.length - 5_000);
    }
    user.updatedAt = nowIso;

    const orderStatsMap = buildUserOrderStatsMap(db);
    const appliedSummaryVi = `Tài khoản ${user.username}: ${appliedParts.join(' · ')}`;
    return {
      appliedSummaryVi,
      grantSummaryVi: appliedSummaryVi,
      user: toAdminUserCrmRow(user, orderStatsMap.get(user.uid), nowMs),
      profile: serializeClientProfile(user),
    };
  });
}

export async function adminApproveOrder(orderId: string) {
  const cleanOrderId = typeof orderId === 'string' ? orderId.trim() : '';
  if (!cleanOrderId) {
    throw new Error('Thiếu mã đơn nạp cần duyệt.');
  }

  const snapshot = liveOpsStore.getSnapshot();
  const targetOrder = snapshot.orders[cleanOrderId];
  if (!targetOrder) {
    throw new Error(`Không tìm thấy đơn thanh toán "${cleanOrderId}".`);
  }

  const txStamp = `ADMIN_APPROVED_${new Date().toISOString().slice(0, 19)}`;
  if (!targetOrder.externalTxRef) {
    targetOrder.externalTxRef = txStamp;
  }

  const fulfilled = await fulfillPaymentOrder(cleanOrderId, 'WEBHOOK', txStamp);
  return {
    ...fulfilled,
    messageVi: fulfilled.alreadyPaid
      ? `Đơn ${cleanOrderId} đã được thanh toán từ trước.`
      : `Đã duyệt đơn ${cleanOrderId} thành công! Cộng Kim Cương / VIP${
          fulfilled.firstTopUpHeroUnlocked ? ' + Tặng Luffy Sau Time-Skip (SSS+)' : ''
        }!`,
  };
}

// ==================== 6. REAL-USER DATA PURIFICATION & SINGLE ACCOUNT DELETION ====================

export interface AdminPurgeNonRealResult {
  ok: true;
  purgedUsersCount: number;
  purgedOrdersCount: number;
  purgedPaidOrdersCount: number;
  purgedLedgerCount: number;
  purgedIdempotencyKeysCount: number;
  purgedSocialProfilesCount: number;
  cleanedFriendLinksCount: number;
  remainingRealUsersCount: number;
  remainingAdminAccountsCount: number;
  purgedUsernamesSample: string[];
  messageVi: string;
}

function pruneGiftcodeRedemptionsForValidUsers(validUids: ReadonlySet<string>): void {
  const state = adminEngine.getState();
  let changed = false;
  for (const gc of Object.values(state.giftcodes)) {
    if (!gc || !Array.isArray(gc.redeemedUids)) continue;
    const prevLen = gc.redeemedUids.length;
    gc.redeemedUids = gc.redeemedUids.filter((uid) => validUids.has(uid));
    if (gc.redeemedUids.length !== prevLen) {
      gc.usedCount = Math.max(0, gc.redeemedUids.length);
      changed = true;
    }
  }
  if (changed) {
    adminEngine.scheduleFlush();
    adminEngine.flushSyncIfDirty();
  }
}

export async function purgeNonRealAdminData(): Promise<AdminPurgeNonRealResult> {
  const dbReport = await liveOpsStore.purgeAllNonRealUsers();
  const validUids = new Set<string>(Object.keys(liveOpsStore.getSnapshot().users));
  const socialReport = purgeNonRealSocialProfiles(validUids);
  pruneGiftcodeRedemptionsForValidUsers(validUids);

  const remainingRealUsersCount = dbReport.remainingRealHumanPlayersCount;
  const totalRemovedRecords =
    dbReport.purgedUsersCount +
    dbReport.purgedOrdersCount +
    socialReport.purgedProfilesCount;

  const messageVi =
    totalRemovedRecords > 0
      ? `Đã dọn sạch ${dbReport.purgedUsersCount} tài khoản ảo/bot/khách vãng lai, ${dbReport.purgedOrdersCount} đơn rác${
          dbReport.purgedPaidOrdersCount > 0
            ? ` (gồm ${dbReport.purgedPaidOrdersCount} đơn PAID giả)`
            : ''
        } và ${socialReport.purgedProfilesCount} hồ sơ xã hội ảo! Còn lại ${remainingRealUsersCount} người dùng thật (+${dbReport.remainingAdminAccountsCount} Admin hệ thống).`
      : `Hệ thống đã sạch 100%! Hiện chỉ có ${remainingRealUsersCount} tài khoản người dùng thật (+${dbReport.remainingAdminAccountsCount} Admin hệ thống), không có bot hay khách vãng lai.`;

  return {
    ok: true,
    purgedUsersCount: dbReport.purgedUsersCount,
    purgedOrdersCount: dbReport.purgedOrdersCount,
    purgedPaidOrdersCount: dbReport.purgedPaidOrdersCount,
    purgedLedgerCount: dbReport.purgedLedgerCount,
    purgedIdempotencyKeysCount: dbReport.purgedIdempotencyKeysCount,
    purgedSocialProfilesCount: socialReport.purgedProfilesCount,
    cleanedFriendLinksCount: socialReport.cleanedFriendLinksCount,
    remainingRealUsersCount,
    remainingAdminAccountsCount: dbReport.remainingAdminAccountsCount,
    purgedUsernamesSample: dbReport.purgedUsernames.slice(0, 12),
    messageVi,
  };
}

export interface AdminDeleteUserResult {
  ok: true;
  deletedUid: string;
  deletedUsername: string;
  deletedEmail: string | null;
  deletedOrdersCount: number;
  remainingRealUsersCount: number;
  messageVi: string;
}

export async function deleteAdminUserAccount(rawUid: string): Promise<AdminDeleteUserResult> {
  const cleanUid = typeof rawUid === 'string' ? rawUid.trim() : '';
  if (!cleanUid) {
    throw new Error('Thiếu UID tài khoản cần xóa.');
  }

  const snapshot = liveOpsStore.getSnapshot();
  const targetUser = snapshot.users[cleanUid];
  if (!targetUser) {
    throw new Error(`Không tìm thấy tài khoản "${cleanUid}" trên máy chủ.`);
  }

  if (isSystemAdminAccount(targetUser)) {
    throw new Error('Không thể xóa tài khoản Master Admin hệ thống (admin@grandline.com).');
  }

  const deletedUsername = targetUser.username || cleanUid;
  const deletedEmail = targetUser.email ?? null;

  const dbReport = await liveOpsStore.deleteUsersByUid(new Set([cleanUid]));
  deleteSocialProfileForUid(cleanUid);

  const validUids = new Set<string>(Object.keys(liveOpsStore.getSnapshot().users));
  pruneGiftcodeRedemptionsForValidUsers(validUids);

  const remainingRealUsersCount = dbReport.remainingRealHumanPlayersCount;
  const messageVi = `Đã xóa vĩnh viễn tài khoản "${deletedUsername}"${
    deletedEmail ? ` (${deletedEmail})` : ''
  }${
    dbReport.purgedOrdersCount > 0 ? ` và ${dbReport.purgedOrdersCount} đơn nạp liên quan` : ''
  }. Còn lại ${remainingRealUsersCount} người dùng thật.`;

  return {
    ok: true,
    deletedUid: cleanUid,
    deletedUsername,
    deletedEmail,
    deletedOrdersCount: dbReport.purgedOrdersCount,
    remainingRealUsersCount,
    messageVi,
  };
}
