import {
  ADVANCED_OBSERVATION_HAKI_ITEM_ID,
  ALL_FIGHTER_IDS,
  FIGHTER_CATALOG,
  SKIN_CATALOG,
  TOPUP_PACKAGES,
  VIP_TIERS_CATALOG,
  type FighterId,
} from '../../shared/economyCatalog';
import {
  computeAccountLevelState,
  MAX_ACCOUNT_LEVEL,
  MIN_ACCOUNT_LEVEL,
} from '../../shared/accountProgressionCatalog';
import { PETS_CATALOG, type PetId } from '../../shared/petsCatalog';
import { ALL_SHIP_IDS, MAX_SHIP_LEVEL, SHIPS_CATALOG, type ShipId } from '../../shared/shipsCatalog';
import { VIETQR_MB_CONFIG } from '../../shared/vietqrConfig';
import { liveOpsClient, type ClientUserProfile } from '../network/LiveOpsClient';

export const ADMIN_TOKEN_STORAGE_KEY = 'gld_admin_token';
export const ADMIN_TOKEN_STORAGE_KEY_V1 = 'gld_admin_token_v1';
export const DEFAULT_ADMIN_EMAIL = 'admin@grandline.com';

export const OFFICIAL_MARKETING_DOMAINS = [
  'https://onepiece.voxadub.indevs.in',
  'https://grandlineduel.voxadub.indevs.in',
  'https://grandline.voxadub.indevs.in',
] as const;

export const TRACKED_INGRESS_HOSTS = [
  'grandline.voxadub.indevs.in',
  'onepiece.voxadub.indevs.in',
  'grandlineduel.voxadub.indevs.in',
  'localhost',
] as const;

export type PromoCtaTab = 'TOPUP' | 'EVENTS' | 'SHOP_VIP' | 'CREW_INVITE';

export interface AdminKpis {
  ccu: number;
  pvToday: number;
  uvToday: number;
  totalVisits: number;
  totalCaptains: number;
  registeredCaptains: number;
  totalMatches: number;
  approvedRevenueVnd: number;
  approvedRevenueUsd: number;
  paidOrdersCount: number;
  pendingOrdersCount: number;
  nonRealUsersCount: number;
  nonRealOrdersCount: number;
  systemAdminsCount: number;
}

export interface HourlyTrafficBucket {
  hourLabel: string;
  views: number;
  uniqueVisitors: number;
}

export interface DailyTrafficBucket {
  dateKey: string;
  shortLabel: string;
  visits: number;
  signups: number;
  revenueVnd: number;
}

export interface FunnelStepRow {
  id: string;
  stepNumber: number;
  label: string;
  count: number;
  pctOfPrev: number;
  pctOfTotal: number;
}

export interface DomainIngressRow {
  domain: string;
  isOfficialPortal: boolean;
  views: number;
  uniqueVisitors: number;
  sharePct: number;
}

export interface DeviceBreakdownRow {
  device: string;
  views: number;
  sharePct: number;
}

export interface MarketingSourceRow {
  key: string;
  source: string;
  medium: string;
  campaign: string;
  label: string;
  views: number;
  uniqueVisitors: number;
  signups: number;
  sharePct: number;
}

export interface ViralInviterRow {
  uid: string;
  username: string;
  referralCode: string;
  qualifiedInviteesCount: number;
  sHeroTickets: number;
  bountyElo: number;
}

export interface HttpReferrerRow {
  referrer: string;
  views: number;
  sharePct: number;
}

export interface VipDistributionRow {
  level: number;
  titleVi: string;
  count: number;
  sharePct: number;
}

export interface PopularFighterRow {
  fighterId: string;
  name: string;
  epithet: string;
  tier: string;
  ownersCount: number;
  sharePct: number;
}

export interface PopularPetRow {
  petId: string;
  nameVi: string;
  rarity: string;
  ownersCount: number;
  sharePct: number;
}

export interface AdminOrderRow {
  orderId: string;
  uid: string;
  username: string;
  packageId: string;
  packageName: string;
  provider: string;
  amountVnd: number;
  amountUsd: number;
  status: 'PENDING' | 'PAID' | 'FAILED' | string;
  transferCode: string;
  buyerReportedTransferAt: string | null;
  externalTxRef: string | null;
  createdAt: string;
  paidAt: string | null;
}

export interface AdminPromoCampaign {
  id: string;
  title: string;
  subtitle: string;
  badgeText: string;
  bonusDiamondsPct: number;
  discountPct: number;
  active: boolean;
  ctaTab: PromoCtaTab;
  endsAt: string;
  updatedAt: string | null;
}

export interface AdminPromoInput {
  id?: string;
  title: string;
  subtitle: string;
  badgeText: string;
  bonusDiamondsPct: number;
  discountPct: number;
  active: boolean;
  ctaTab: PromoCtaTab;
  endsAt: string;
}

export interface AdminGiftcodeRecord {
  code: string;
  gold: number;
  diamonds: number;
  sHeroTickets: number;
  fighterId: string | null;
  petId: string | null;
  maxUses: number;
  usedCount: number;
  active: boolean;
  note: string;
  createdAt: string | null;
}

export interface AdminGiftcodeInput {
  code: string;
  gold: number;
  diamonds: number;
  sHeroTickets: number;
  fighterId?: FighterId | string;
  petId?: PetId | string;
  maxUses: number;
  active: boolean;
  note: string;
}

export interface AdminServerHealth {
  memoryMb: number;
  heapUsedMb: number | null;
  uptimeSec: number;
  ccu: number;
  activeRooms: number;
  matchmakingQueue: number;
  maxCapacityCcu: number;
  status: string;
}

export interface AdminOverviewData {
  fetchedAtMs: number;
  kpis: AdminKpis;
  hourlyTraffic24h: HourlyTrafficBucket[];
  dailySeries14d: DailyTrafficBucket[];
  funnel: FunnelStepRow[];
  domainBreakdown: DomainIngressRow[];
  deviceBreakdown: DeviceBreakdownRow[];
  marketingSources: MarketingSourceRow[];
  viralInviters: ViralInviterRow[];
  httpReferrers: HttpReferrerRow[];
  vipDistribution: VipDistributionRow[];
  popularFighters: PopularFighterRow[];
  popularPets: PopularPetRow[];
  recentOrders: AdminOrderRow[];
  promos: AdminPromoCampaign[];
  giftcodes: AdminGiftcodeRecord[];
  serverHealth: AdminServerHealth;
}

export type AdminUserAuthType = 'GOOGLE' | 'EMAIL' | 'GUEST';

export interface AdminUserRow {
  uid: string;
  username: string;
  email: string | null;
  authType: AdminUserAuthType;
  isGuest: boolean;
  isAdmin: boolean;
  isSuspended: boolean;
  bountyElo: number;
  highestBounty: number;
  rankTier: string;
  rankedRp: number;
  accountLevel: number;
  accountXp: number;
  vipLevel: number;
  vipPoints: number;
  isVipActive: boolean;
  vipExpiresAt: string | null;
  isPremiumPass: boolean;
  gold: number;
  diamonds: number;
  sHeroTickets: number;
  loginStreak: number;
  showcaseFighterId: string;
  showcaseSkinId: string;
  ownedFightersCount: number;
  ownedSkinsCount: number;
  ownedPetsCount: number;
  ownedShipsCount: number;
  ownedFighters: string[];
  maxAwakenTiersByFighter: Record<string, number>;
  ownedSkins: string[];
  ownedPets: string[];
  equippedPetId: string | null;
  ownedShips: string[];
  shipLevels: Record<string, number>;
  equippedShipId: string;
  ownedSkillScrolls: string[];
  hasFutureSightHaki: boolean;
  unlockedRuneRings: number;
  wins: number;
  losses: number;
  matchesPlayed: number;
  referralCode: string;
  qualifiedInviteesCount: number;
  paidOrdersCount: number;
  totalPaidVnd: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminGrantPayload {
  target: string;
  gold?: number;
  setGold?: number;
  diamonds?: number;
  setDiamonds?: number;
  sHeroTickets?: number;
  setSHeroTickets?: number;
  vipPoints?: number;
  vipDays?: number;
  setVipLevel?: number;
  bountyDelta?: number;
  setBountyElo?: number;
  rankedRpDelta?: number;
  setRankedRp?: number;
  setAccountLevel?: number;
  fighterId?: string;
  fighterIds?: string[];
  revokeFighterId?: string;
  awakenFighterId?: string;
  unlockAllFighters?: boolean;
  maxAllAwakenTiers?: boolean;
  skinId?: string;
  unlockAllSkins?: boolean;
  shipId?: string;
  shipLevel?: number;
  unlockAllShipsMax?: boolean;
  petId?: string;
  unlockAllPets?: boolean;
  grantFutureSightHaki?: boolean;
  unlockAllScrolls?: boolean;
  unlockAllRuneRings?: boolean;
  newUsername?: string;
  newPassword?: string;
  isSuspended?: boolean;
}

export type AdminGrantUserInput = AdminGrantPayload;

export interface AdminGrantResult {
  ok: boolean;
  appliedSummaryVi: string;
  grantSummaryVi: string;
  user: AdminUserRow | null;
}

export class AdminApiError extends Error {
  readonly status: number;
  readonly isUnauthorized: boolean;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'AdminApiError';
    this.status = status;
    this.isUnauthorized = status === 401 || status === 403;
  }
}

// ==================== CATALOG HELPERS FOR CONSOLE SELECTS & DISPLAY ====================

const FEATURED_GRANT_FIGHTERS: readonly FighterId[] = [
  'luffy_post_ts',
  'rayleigh_dark',
  'blackbeard_dark',
  'smoker_white',
  'roger_king',
  'shanks_crimson',
  'whitebeard_quake',
  'kaido',
  'loki_elbaf',
  'garp_fist',
  'law_surgeon',
  'ace_flame',
  'zoro',
  'sanji',
];

export const TOTAL_FIGHTERS_COUNT = ALL_FIGHTER_IDS.length;
export const TOTAL_SKINS_COUNT = SKIN_CATALOG.length;
export const TOTAL_SHIPS_COUNT = ALL_SHIP_IDS.length;
export const TOTAL_PETS_COUNT = PETS_CATALOG.length;
export const MAX_SHIP_UPGRADE_LEVEL = MAX_SHIP_LEVEL;

export interface FighterOptionItem {
  id: FighterId;
  name: string;
  epithet: string;
  tier: string;
  accentColor: string;
  featured: boolean;
}

export const FIGHTER_GRANT_OPTIONS: readonly FighterOptionItem[] = (() => {
  const featuredSet = new Set<FighterId>(FEATURED_GRANT_FIGHTERS);
  const orderedIds: FighterId[] = [
    ...FEATURED_GRANT_FIGHTERS.filter((id) => Boolean(FIGHTER_CATALOG[id])),
    ...ALL_FIGHTER_IDS.filter((id) => !featuredSet.has(id) && Boolean(FIGHTER_CATALOG[id])),
  ];
  return orderedIds.map((id) => {
    const entry = FIGHTER_CATALOG[id];
    return {
      id,
      name: entry.commercialName,
      epithet: entry.epithet,
      tier: entry.tier,
      accentColor: entry.accentColor || '#f59e0b',
      featured: featuredSet.has(id),
    };
  });
})();

export interface SkinOptionItem {
  id: string;
  name: string;
  rarity: string;
  targetFighter: string;
  targetFighterName: string;
  arcLabel: string;
  previewBadgeColor: string;
}

export const SKIN_GRANT_OPTIONS: readonly SkinOptionItem[] = SKIN_CATALOG.filter(
  (s) => s.id !== 'skin_default'
).map((s) => {
  const targetName =
    s.targetFighter === 'ALL'
      ? 'Mọi Chiến Binh'
      : FIGHTER_CATALOG[s.targetFighter as FighterId]?.commercialName ?? s.targetFighter;
  return {
    id: s.id,
    name: s.name,
    rarity: s.rarity,
    targetFighter: s.targetFighter,
    targetFighterName: targetName,
    arcLabel: s.arcLabel ?? 'Canon',
    previewBadgeColor: s.previewBadgeColor || '#f59e0b',
  };
});

export interface PetOptionItem {
  id: PetId;
  nameVi: string;
  rarity: string;
}

export const PET_GRANT_OPTIONS: readonly PetOptionItem[] = PETS_CATALOG.map((pet) => ({
  id: pet.id,
  nameVi: pet.nameVi,
  rarity: pet.rarity,
}));

export interface ShipOptionItem {
  id: ShipId;
  name: string;
  tier: string;
  crewOrigin: string;
}

export const SHIP_GRANT_OPTIONS: readonly ShipOptionItem[] = ALL_SHIP_IDS.map((id) => {
  const entry = SHIPS_CATALOG[id];
  return {
    id: entry.id,
    name: entry.name,
    tier: entry.tier,
    crewOrigin: entry.crewOrigin,
  };
});

const PET_LOOKUP_MAP = new Map(PETS_CATALOG.map((p) => [p.id as string, p]));
const PACKAGE_LOOKUP_MAP = new Map(TOPUP_PACKAGES.map((pkg) => [pkg.id, pkg]));

export const VIETQR_BANK_LABEL = `${VIETQR_MB_CONFIG.bankShortName} ${VIETQR_MB_CONFIG.accountNumber}`;

export function resolveFighterLabel(fighterId: string | null | undefined): {
  name: string;
  epithet: string;
  tier: string;
} {
  if (!fighterId) return { name: '—', epithet: '', tier: '—' };
  const entry = FIGHTER_CATALOG[fighterId as FighterId];
  if (!entry) return { name: fighterId, epithet: '', tier: 'S' };
  return {
    name: entry.commercialName,
    epithet: entry.epithet,
    tier: entry.tier,
  };
}

export function resolvePetLabel(petId: string | null | undefined): {
  nameVi: string;
  rarity: string;
} {
  if (!petId) return { nameVi: '—', rarity: '—' };
  const entry = PET_LOOKUP_MAP.get(petId);
  if (!entry) return { nameVi: petId, rarity: 'EPIC' };
  return {
    nameVi: entry.nameVi,
    rarity: entry.rarity,
  };
}

export function resolveShipLabel(shipId: string | null | undefined): {
  name: string;
  tier: string;
} {
  if (!shipId) return { name: '—', tier: '—' };
  const entry = SHIPS_CATALOG[shipId as ShipId];
  if (!entry) return { name: shipId, tier: 'S' };
  return {
    name: entry.name,
    tier: entry.tier,
  };
}

export function resolvePackageLabel(packageId: string | null | undefined, fallback?: string): string {
  if (fallback && fallback.trim().length > 0) return fallback.trim();
  if (!packageId) return '—';
  return PACKAGE_LOOKUP_MAP.get(packageId)?.name ?? packageId;
}

export function isLocalOrDemoHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host.endsWith('.local') ||
    host.startsWith('192.168.') ||
    host.startsWith('10.')
  );
}

// ==================== SESSION & LOCAL STORAGE TOKEN MANAGEMENT ====================

export function getAdminToken(): string | null {
  if (typeof window === 'undefined') return null;
  const keys = [ADMIN_TOKEN_STORAGE_KEY, ADMIN_TOKEN_STORAGE_KEY_V1];
  for (const k of keys) {
    try {
      const fromSession = window.sessionStorage.getItem(k);
      if (fromSession && fromSession.trim().length > 0) return fromSession.trim();
    } catch {
      // Ignore storage access errors
    }
  }
  for (const k of keys) {
    try {
      const fromLocal = window.localStorage.getItem(k);
      if (fromLocal && fromLocal.trim().length > 0) return fromLocal.trim();
    } catch {
      // Ignore storage access errors
    }
  }
  return null;
}

export function setAdminToken(token: string): void {
  if (typeof window === 'undefined') return;
  const clean = token.trim();
  if (!clean) return;
  for (const k of [ADMIN_TOKEN_STORAGE_KEY, ADMIN_TOKEN_STORAGE_KEY_V1]) {
    try {
      window.sessionStorage.setItem(k, clean);
    } catch {
      // Ignore storage quota / sandbox restrictions
    }
    try {
      window.localStorage.setItem(k, clean);
    } catch {
      // Ignore storage quota / sandbox restrictions
    }
  }
}

export function clearAdminToken(): void {
  if (typeof window === 'undefined') return;
  for (const k of [ADMIN_TOKEN_STORAGE_KEY, ADMIN_TOKEN_STORAGE_KEY_V1]) {
    try {
      window.sessionStorage.removeItem(k);
    } catch {
      // Ignore storage errors
    }
    try {
      window.localStorage.removeItem(k);
    } catch {
      // Ignore storage errors
    }
  }
}

// ==================== DEFENSIVE COERCION UTILITIES ====================

type UnknownRecord = Record<string, unknown>;

function asRecord(val: unknown): UnknownRecord {
  return val !== null && typeof val === 'object' && !Array.isArray(val)
    ? (val as UnknownRecord)
    : {};
}

function asArray(val: unknown): unknown[] {
  return Array.isArray(val) ? val : [];
}

function pickNum(obj: UnknownRecord, keys: readonly string[], fallback = 0): number {
  for (const key of keys) {
    const raw = obj[key];
    if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
    if (typeof raw === 'string' && raw.trim() !== '') {
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return fallback;
}

function pickStr(obj: UnknownRecord, keys: readonly string[], fallback = ''): string {
  for (const key of keys) {
    const raw = obj[key];
    if (typeof raw === 'string' && raw.trim().length > 0) return raw.trim();
    if (typeof raw === 'number' && Number.isFinite(raw)) return String(raw);
  }
  return fallback;
}

function pickNullableStr(obj: UnknownRecord, keys: readonly string[]): string | null {
  const s = pickStr(obj, keys, '');
  return s.length > 0 ? s : null;
}

function pickBool(obj: UnknownRecord, keys: readonly string[], fallback = false): boolean {
  for (const key of keys) {
    const raw = obj[key];
    if (typeof raw === 'boolean') return raw;
    if (raw === 1 || raw === '1' || raw === 'true') return true;
    if (raw === 0 || raw === '0' || raw === 'false') return false;
  }
  return fallback;
}

function computeSharePct(part: number, total: number): number {
  if (!Number.isFinite(part) || !Number.isFinite(total) || total <= 0 || part <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

function normalizePromoCtaTab(raw: unknown): PromoCtaTab {
  const s = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  if (s === 'TOPUP' || s === 'EVENTS' || s === 'SHOP_VIP' || s === 'CREW_INVITE') {
    return s;
  }
  return 'TOPUP';
}

function formatHourBucketLabel(raw: string, fallbackIndex: number): string {
  if (!raw) return `${String(fallbackIndex % 24).padStart(2, '0')}:00`;
  if (/^\d{1,2}:\d{2}$/.test(raw)) return raw.padStart(5, '0');
  if (/^\d{1,2}$/.test(raw)) return `${raw.padStart(2, '0')}:00`;
  const isoMatch = raw.match(/T(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}:00`;
  const spaceMatch = raw.match(/\b(\d{2}):\d{2}/);
  if (spaceMatch) return `${spaceMatch[1]}:00`;
  return raw.slice(-5);
}

function formatShortDateLabel(raw: string): string {
  const match = raw.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[3]}/${match[2]}`;
  return raw.slice(0, 10);
}

function buildDefault24hSeries(now = new Date()): HourlyTrafficBucket[] {
  const buckets: HourlyTrafficBucket[] = [];
  for (let offset = 23; offset >= 0; offset -= 1) {
    const d = new Date(now.getTime() - offset * 3_600_000);
    const hh = String(d.getHours()).padStart(2, '0');
    buckets.push({
      hourLabel: `${hh}:00`,
      views: 0,
      uniqueVisitors: 0,
    });
  }
  return buckets;
}

function buildDefault14dSeries(now = new Date()): DailyTrafficBucket[] {
  const buckets: DailyTrafficBucket[] = [];
  for (let offset = 13; offset >= 0; offset -= 1) {
    const d = new Date(now.getTime() - offset * 86_400_000);
    const iso = d.toISOString().slice(0, 10);
    buckets.push({
      dateKey: iso,
      shortLabel: formatShortDateLabel(iso),
      visits: 0,
      signups: 0,
      revenueVnd: 0,
    });
  }
  return buckets;
}

// ==================== OVERVIEW & USER PAYLOAD NORMALIZERS ====================

export function normalizeAdminUser(rawVal: unknown): AdminUserRow {
  const r = asRecord(rawVal);
  const ownedFightersArr = asArray(r.ownedFighters).filter((x): x is string => typeof x === 'string');
  const ownedSkinsArr = asArray(r.ownedSkins).filter((x): x is string => typeof x === 'string');
  const ownedPetsArr = asArray(r.ownedPets).filter((x): x is string => typeof x === 'string');
  const ownedSkillScrollsArr = asArray(r.ownedSkillScrolls).filter(
    (x): x is string => typeof x === 'string'
  );

  const rawShipLevels = asRecord(r.shipLevels);
  const shipLevels: Record<string, number> = {};
  for (const [k, v] of Object.entries(rawShipLevels)) {
    const num = Number(v);
    if (typeof k === 'string' && k.trim() && Number.isFinite(num) && num >= 1) {
      shipLevels[k] = Math.max(1, Math.min(MAX_SHIP_LEVEL, Math.floor(num)));
    }
  }

  const rawOwnedShips = asArray(r.ownedShips).filter((x): x is string => typeof x === 'string');
  const ownedShipsArr = Array.from(
    new Set<string>([
      ...(rawOwnedShips.length > 0 ? rawOwnedShips : ['ship_going_merry']),
      ...Object.keys(shipLevels),
    ])
  );
  for (const sid of ownedShipsArr) {
    if (!shipLevels[sid]) shipLevels[sid] = 1;
  }

  const rawAwakenMap = asRecord(r.maxAwakenTiersByFighter);
  const maxAwakenTiersByFighter: Record<string, number> = {};
  for (const [fid, tierVal] of Object.entries(rawAwakenMap)) {
    const n = Number(tierVal);
    if (Number.isFinite(n) && n > 1) {
      maxAwakenTiersByFighter[fid] = Math.floor(n);
    }
  }

  const ownedFightersCount =
    ownedFightersArr.length > 0
      ? ownedFightersArr.length
      : pickNum(r, ['ownedFightersCount', 'fightersCount', 'heroCount'], 1);
  const ownedSkinsCount =
    ownedSkinsArr.length > 0
      ? ownedSkinsArr.length
      : pickNum(r, ['ownedSkinsCount', 'skinsCount'], 1);
  const ownedPetsCount =
    ownedPetsArr.length > 0
      ? ownedPetsArr.length
      : pickNum(r, ['ownedPetsCount', 'petsCount', 'petCount'], 0);
  const ownedShipsCount =
    ownedShipsArr.length > 0
      ? ownedShipsArr.length
      : pickNum(r, ['ownedShipsCount', 'shipsCount'], 1);

  const wins = pickNum(r, ['wins'], 0);
  const losses = pickNum(r, ['losses'], 0);
  const matchesPlayed = pickNum(r, ['matchesPlayed', 'matches'], wins + losses);
  const vipExpiresAtMs = pickNum(r, ['vipExpiresAtMs'], 0);
  const vipLevel = Math.max(
    0,
    Math.min(12, Math.floor(pickNum(r, ['vipLevel', 'vipTier', 'vip'], 0)))
  );
  const email = pickNullableStr(r, ['email']);
  const rawAuthType = pickStr(r, ['authType'], '').toUpperCase();
  const isGuest = pickBool(r, ['isGuest'], !email && rawAuthType !== 'GOOGLE' && rawAuthType !== 'EMAIL');
  const authType: AdminUserAuthType =
    rawAuthType === 'GOOGLE' || rawAuthType === 'EMAIL' || rawAuthType === 'GUEST'
      ? rawAuthType
      : email
        ? 'EMAIL'
        : isGuest
          ? 'GUEST'
          : 'EMAIL';

  const accountXp = Math.max(0, Math.floor(pickNum(r, ['accountXp'], wins * 95)));
  const computedLv = computeAccountLevelState(accountXp).level;
  const rawAccountLv = pickNum(r, ['accountLevel', 'level'], computedLv);
  const accountLevel = Math.max(
    MIN_ACCOUNT_LEVEL,
    Math.min(MAX_ACCOUNT_LEVEL, Math.floor(rawAccountLv || computedLv))
  );

  let rankedRp = 0;
  if (typeof r.rankedRp === 'number' && Number.isFinite(r.rankedRp)) {
    rankedRp = Math.max(0, Math.floor(r.rankedRp));
  } else if (r.rankedRp && typeof r.rankedRp === 'object') {
    const rpObj = asRecord(r.rankedRp);
    rankedRp = Math.max(
      0,
      Math.floor(
        Math.max(
          pickNum(rpObj, ['RANKED_1V1'], 0),
          pickNum(rpObj, ['TREASURE_RUSH_2V2'], 0),
          pickNum(rpObj, ['RANKED_3V3', 'RANKED_TAG_3V3'], 0)
        )
      )
    );
  }

  const bountyElo = pickNum(r, ['bountyElo', 'bounty'], 0);
  const hasFutureSightHaki = pickBool(
    r,
    ['hasFutureSightHaki'],
    ownedSkillScrollsArr.includes(ADVANCED_OBSERVATION_HAKI_ITEM_ID)
  );

  return {
    uid: pickStr(r, ['uid', 'id'], 'unknown_uid'),
    username: pickStr(r, ['username', 'displayName', 'name'], 'Thuyền Trưởng'),
    email,
    authType,
    isGuest,
    isAdmin: pickBool(r, ['isAdmin'], false),
    isSuspended: pickBool(r, ['isSuspended'], false),
    bountyElo,
    highestBounty: pickNum(r, ['highestBounty'], bountyElo),
    rankTier: pickStr(r, ['rankTier', 'rank'], 'Tân Binh'),
    rankedRp,
    accountLevel,
    accountXp,
    vipLevel,
    vipPoints: pickNum(r, ['vipPoints'], 0),
    isVipActive: pickBool(r, ['isVipActive', 'vipActive'], vipLevel > 0 || vipExpiresAtMs > Date.now()),
    vipExpiresAt:
      pickNullableStr(r, ['vipExpiresAt']) ??
      (vipExpiresAtMs > 0 ? new Date(vipExpiresAtMs).toISOString() : null),
    isPremiumPass: pickBool(r, ['isPremiumPass'], false),
    gold: pickNum(r, ['gold'], 0),
    diamonds: pickNum(r, ['diamonds'], 0),
    sHeroTickets: pickNum(r, ['sHeroTickets', 'heroTickets'], 0),
    loginStreak: Math.max(0, Math.floor(pickNum(r, ['loginStreak'], 0))),
    showcaseFighterId: pickStr(r, ['showcaseFighterId'], ownedFightersArr[0] ?? 'luffy'),
    showcaseSkinId: pickStr(r, ['showcaseSkinId'], 'skin_default'),
    ownedFightersCount,
    ownedSkinsCount,
    ownedPetsCount,
    ownedShipsCount,
    ownedFighters: ownedFightersArr.length > 0 ? ownedFightersArr : ['luffy'],
    maxAwakenTiersByFighter,
    ownedSkins: ownedSkinsArr.length > 0 ? ownedSkinsArr : ['skin_default'],
    ownedPets: ownedPetsArr,
    equippedPetId: pickNullableStr(r, ['equippedPetId']),
    ownedShips: ownedShipsArr,
    shipLevels,
    equippedShipId: pickStr(r, ['equippedShipId'], 'ship_going_merry'),
    ownedSkillScrolls: ownedSkillScrollsArr,
    hasFutureSightHaki,
    unlockedRuneRings: Math.max(1, Math.min(3, Math.floor(pickNum(r, ['unlockedRuneRings'], 1)))),
    wins,
    losses,
    matchesPlayed,
    referralCode: pickStr(r, ['referralCode', 'inviteCode'], '—'),
    qualifiedInviteesCount: pickNum(
      r,
      ['qualifiedInviteesCount', 'inviteesCount', 'validInvites', 'referralsCount'],
      0
    ),
    paidOrdersCount: Math.max(0, Math.floor(pickNum(r, ['paidOrdersCount'], 0))),
    totalPaidVnd: Math.max(0, Math.floor(pickNum(r, ['totalPaidVnd', 'totalSpentVnd'], 0))),
    createdAt: pickStr(r, ['createdAt'], ''),
    updatedAt: pickStr(r, ['updatedAt', 'lastSeenAt'], ''),
  };
}

export function normalizeAdminOverview(rawPayload: unknown): AdminOverviewData {
  const root = asRecord(rawPayload);
  const rawKpis = asRecord(root.kpis);
  const rawHealth = asRecord(root.serverHealth);
  const rawOnline = asRecord(rawHealth.online);

  // 1. Server Health
  const serverHealth: AdminServerHealth = {
    memoryMb: Math.round(
      pickNum(rawHealth, ['memoryMb', 'rssMb', 'ramMb', 'memoryRssMb'], 0) * 10
    ) / 10,
    heapUsedMb:
      rawHealth.heapUsedMb !== undefined || rawHealth.heapMb !== undefined
        ? Math.round(pickNum(rawHealth, ['heapUsedMb', 'heapMb'], 0) * 10) / 10
        : null,
    uptimeSec: Math.floor(pickNum(rawHealth, ['uptimeSec', 'uptimeSeconds', 'uptime'], 0)),
    ccu: pickNum(
      rawHealth,
      ['ccu', 'connectedSockets', 'onlineCcu', 'onlinePlayers'],
      pickNum(rawOnline, ['connectedSockets', 'ccu'], pickNum(rawKpis, ['ccu', 'onlineCcu'], 0))
    ),
    activeRooms: pickNum(
      rawHealth,
      ['activeRooms', 'rooms'],
      pickNum(rawOnline, ['activeRooms'], 0)
    ),
    matchmakingQueue: pickNum(
      rawHealth,
      ['matchmakingQueue', 'matchmakingQueueSize', 'queueSize'],
      pickNum(rawOnline, ['matchmakingQueueSize', 'matchmakingQueue'], 0)
    ),
    maxCapacityCcu: pickNum(rawHealth, ['maxCapacityCcu', 'maxCcu', 'capacity'], 1500),
    status: pickStr(rawHealth, ['status', 'serverStatus'], 'ONLINE_60FPS'),
  };

  // 2. Recent Orders (normalized early so revenue/pending counts can reconcile if KPI omits them)
  const recentOrders: AdminOrderRow[] = asArray(root.recentOrders).map((item, idx) => {
    const o = asRecord(item);
    const packageId = pickStr(o, ['packageId', 'packId'], '');
    return {
      orderId: pickStr(o, ['orderId', 'id'], `ord_${idx}`),
      uid: pickStr(o, ['uid', 'userId'], '—'),
      username: pickStr(o, ['username', 'captainName', 'playerName', 'buyerName'], pickStr(o, ['uid'], '—')),
      packageId,
      packageName: resolvePackageLabel(packageId, pickStr(o, ['packageName', 'packName'], '')),
      provider: pickStr(o, ['provider', 'channel', 'paymentMethod'], 'VIETQR').toUpperCase(),
      amountVnd: pickNum(o, ['amountVnd', 'priceVnd', 'vnd'], 0),
      amountUsd: Math.round(pickNum(o, ['amountUsd', 'priceUsd', 'usd'], 0) * 100) / 100,
      status: pickStr(o, ['status'], 'PENDING').toUpperCase(),
      transferCode: pickStr(o, ['transferCode', 'memo', 'content'], '—'),
      buyerReportedTransferAt: pickNullableStr(o, [
        'buyerReportedTransferAt',
        'reportedAt',
        'buyerReportedAt',
      ]),
      externalTxRef: pickNullableStr(o, ['externalTxRef', 'txRef', 'paypalCaptureId']),
      createdAt: pickStr(o, ['createdAt'], ''),
      paidAt: pickNullableStr(o, ['paidAt', 'approvedAt']),
    };
  });

  const paidOrdersFromList = recentOrders.filter((o) => o.status === 'PAID');
  const pendingOrdersFromList = recentOrders.filter((o) => o.status === 'PENDING');
  const fallbackPaidVnd = paidOrdersFromList.reduce((acc, o) => acc + o.amountVnd, 0);
  const fallbackPaidUsd =
    Math.round(paidOrdersFromList.reduce((acc, o) => acc + o.amountUsd, 0) * 100) / 100;

  // 3. KPIs
  const kpis: AdminKpis = {
    ccu: pickNum(
      rawKpis,
      ['ccu', 'onlineCcu', 'connectedSockets', 'onlinePlayers', 'online'],
      serverHealth.ccu
    ),
    pvToday: pickNum(
      rawKpis,
      ['pvToday', 'todayPv', 'todayPageViews', 'pageViewsToday', 'viewsToday', 'todayViews', 'pv'],
      0
    ),
    uvToday: pickNum(
      rawKpis,
      [
        'uvToday',
        'todayUv',
        'todayUniqueVisitors',
        'uniqueVisitorsToday',
        'visitorsToday',
        'todayVisitors',
        'uv',
      ],
      0
    ),
    totalVisits: pickNum(
      rawKpis,
      ['totalVisits', 'totalPageViews', 'totalPv', 'allTimePv', 'totalViews'],
      0
    ),
    totalCaptains: pickNum(
      rawKpis,
      ['totalCaptains', 'totalUsers', 'totalPirates', 'totalPlayers', 'usersCount'],
      0
    ),
    registeredCaptains: pickNum(
      rawKpis,
      ['registeredCaptains', 'registeredUsers', 'registeredAccounts', 'nonGuestUsers'],
      0
    ),
    totalMatches: pickNum(
      rawKpis,
      ['totalMatches', 'matchesPlayed', 'matchesTotal', 'matches'],
      0
    ),
    approvedRevenueVnd: pickNum(
      rawKpis,
      ['approvedRevenueVnd', 'revenueVnd', 'paidRevenueVnd', 'totalRevenueVnd'],
      fallbackPaidVnd
    ),
    approvedRevenueUsd:
      Math.round(
        pickNum(
          rawKpis,
          ['approvedRevenueUsd', 'revenueUsd', 'paidRevenueUsd', 'totalRevenueUsd'],
          fallbackPaidUsd
        ) * 100
      ) / 100,
    paidOrdersCount: pickNum(
      rawKpis,
      ['paidOrdersCount', 'approvedOrdersCount', 'paidOrders'],
      paidOrdersFromList.length
    ),
    pendingOrdersCount: pickNum(
      rawKpis,
      ['pendingOrdersCount', 'pendingOrders', 'awaitingApprovalCount'],
      pendingOrdersFromList.length
    ),
    nonRealUsersCount: Math.max(0, Math.floor(pickNum(rawKpis, ['nonRealUsersCount'], 0))),
    nonRealOrdersCount: Math.max(0, Math.floor(pickNum(rawKpis, ['nonRealOrdersCount'], 0))),
    systemAdminsCount: Math.max(0, Math.floor(pickNum(rawKpis, ['systemAdminsCount'], 0))),
  };

  // 4. 24-Hour Traffic Series
  const rawHourly = asArray(root.hourlyTraffic24h);
  const hourlyTraffic24h: HourlyTrafficBucket[] =
    rawHourly.length > 0
      ? rawHourly.map((entry, idx) => {
          const b = asRecord(entry);
          const rawHour = pickStr(b, ['hourLabel', 'label', 'hour', 'bucket', 'time'], '');
          const views = pickNum(b, ['views', 'pv', 'pageViews', 'visits', 'count'], 0);
          return {
            hourLabel: formatHourBucketLabel(rawHour, idx),
            views,
            uniqueVisitors: pickNum(b, ['uniqueVisitors', 'uv', 'uniques', 'visitors'], 0),
          };
        })
      : buildDefault24hSeries();

  // 5. 14-Day Visits & Signups Series
  const rawDaily = asArray(root.dailySeries14d);
  const dailySeries14d: DailyTrafficBucket[] =
    rawDaily.length > 0
      ? rawDaily.map((entry, idx) => {
          const d = asRecord(entry);
          const dateKey = pickStr(d, ['date', 'day', 'dateKey', 'bucket', 'label'], `D-${14 - idx}`);
          return {
            dateKey,
            shortLabel: pickStr(d, ['shortLabel'], formatShortDateLabel(dateKey)),
            visits: pickNum(d, ['visits', 'views', 'pv', 'pageViews', 'count'], 0),
            signups: pickNum(
              d,
              ['signups', 'registrations', 'newUsers', 'newCaptains', 'accountsCreated'],
              0
            ),
            revenueVnd: pickNum(d, ['revenueVnd', 'paidVnd', 'revenue'], 0),
          };
        })
      : buildDefault14dSeries();

  // 6. 6-Step Conversion Funnel
  const DEFAULT_FUNNEL_LABELS: ReadonlyArray<{ id: string; keys: string[]; label: string }> = [
    {
      id: 'landing_visit',
      keys: ['landingVisits', 'landing', 'step1', 'visits', 'pageViews'],
      label: 'Truy cập Landing',
    },
    {
      id: 'enter_lobby',
      keys: ['lobbyEnters', 'enterLobby', 'lobbyVisits', 'guestsAndUsers', 'step2', 'lobby'],
      label: 'Vào Sảnh 3D',
    },
    {
      id: 'register_account',
      keys: ['registeredAccounts', 'registeredUsers', 'registrations', 'signups', 'step3'],
      label: 'Đăng ký Tài khoản',
    },
    {
      id: 'first_match',
      keys: ['playedAtLeastOneMatch', 'activeBattlers', 'playedMatch', 'battlers', 'step4'],
      label: 'Đấu >= 1 trận',
    },
    {
      id: 'create_order',
      keys: ['createdOrders', 'ordersCreated', 'orderUsers', 'checkoutInitiated', 'step5'],
      label: 'Tạo Đơn Nạp',
    },
    {
      id: 'paid_order',
      keys: ['paidOrders', 'ordersPaid', 'payingUsers', 'paidCaptains', 'step6'],
      label: 'Thanh toán Thành công',
    },
  ];

  let funnel: FunnelStepRow[] = [];
  if (Array.isArray(root.funnel) && root.funnel.length > 0) {
    const rawSteps = root.funnel.map((s, idx) => {
      const rec = asRecord(s);
      return {
        id: pickStr(rec, ['id', 'step', 'key'], DEFAULT_FUNNEL_LABELS[idx]?.id ?? `step_${idx + 1}`),
        label: pickStr(
          rec,
          ['label', 'title', 'name'],
          DEFAULT_FUNNEL_LABELS[idx]?.label ?? `Bước ${idx + 1}`
        ),
        count: pickNum(rec, ['count', 'value', 'users', 'total'], 0),
      };
    });
    const topCount = rawSteps[0]?.count ?? 0;
    funnel = rawSteps.map((step, idx) => {
      const prevCount = idx === 0 ? step.count : rawSteps[idx - 1].count;
      return {
        id: step.id,
        stepNumber: idx + 1,
        label: step.label,
        count: step.count,
        pctOfPrev: idx === 0 ? (step.count > 0 ? 100 : 0) : computeSharePct(step.count, prevCount),
        pctOfTotal: idx === 0 ? (step.count > 0 ? 100 : 0) : computeSharePct(step.count, topCount),
      };
    });
  } else {
    const funnelObj = asRecord(root.funnel);
    const counts = DEFAULT_FUNNEL_LABELS.map((def) => pickNum(funnelObj, def.keys, 0));
    const topCount = counts[0] ?? 0;
    funnel = DEFAULT_FUNNEL_LABELS.map((def, idx) => {
      const count = counts[idx];
      const prevCount = idx === 0 ? count : counts[idx - 1];
      return {
        id: def.id,
        stepNumber: idx + 1,
        label: def.label,
        count,
        pctOfPrev: idx === 0 ? (count > 0 ? 100 : 0) : computeSharePct(count, prevCount),
        pctOfTotal: idx === 0 ? (count > 0 ? 100 : 0) : computeSharePct(count, topCount),
      };
    });
  }

  // 7. Domain Ingress Breakdown (ensuring all 3 official domains + localhost appear)
  const domainMap = new Map<string, { views: number; uniqueVisitors: number }>();
  for (const tracked of TRACKED_INGRESS_HOSTS) {
    domainMap.set(tracked, { views: 0, uniqueVisitors: 0 });
  }
  if (Array.isArray(root.domainBreakdown)) {
    for (const item of root.domainBreakdown) {
      const d = asRecord(item);
      const rawHost = pickStr(d, ['domain', 'host', 'hostname', 'label'], '').toLowerCase();
      if (!rawHost) continue;
      const host = rawHost.startsWith('localhost') ? 'localhost' : rawHost;
      const prev = domainMap.get(host) ?? { views: 0, uniqueVisitors: 0 };
      domainMap.set(host, {
        views: prev.views + pickNum(d, ['views', 'pv', 'visits', 'count'], 0),
        uniqueVisitors:
          prev.uniqueVisitors + pickNum(d, ['uniqueVisitors', 'uv', 'visitors'], 0),
      });
    }
  } else if (root.domainBreakdown && typeof root.domainBreakdown === 'object') {
    for (const [hostKey, rawVal] of Object.entries(asRecord(root.domainBreakdown))) {
      const rawHost = hostKey.trim().toLowerCase();
      if (!rawHost) continue;
      const host = rawHost.startsWith('localhost') ? 'localhost' : rawHost;
      if (typeof rawVal === 'number') {
        const prev = domainMap.get(host) ?? { views: 0, uniqueVisitors: 0 };
        domainMap.set(host, { views: prev.views + rawVal, uniqueVisitors: prev.uniqueVisitors });
      } else {
        const sub = asRecord(rawVal);
        const prev = domainMap.get(host) ?? { views: 0, uniqueVisitors: 0 };
        domainMap.set(host, {
          views: prev.views + pickNum(sub, ['views', 'pv', 'visits', 'count'], 0),
          uniqueVisitors: prev.uniqueVisitors + pickNum(sub, ['uniqueVisitors', 'uv'], 0),
        });
      }
    }
  }
  const totalDomainViews = Array.from(domainMap.values()).reduce((acc, v) => acc + v.views, 0);
  const officialPortalSet = new Set<string>([
    'grandline.voxadub.indevs.in',
    'onepiece.voxadub.indevs.in',
    'grandlineduel.voxadub.indevs.in',
  ]);
  const domainBreakdown: DomainIngressRow[] = Array.from(domainMap.entries())
    .map(([domain, stats]) => ({
      domain,
      isOfficialPortal: officialPortalSet.has(domain),
      views: stats.views,
      uniqueVisitors: stats.uniqueVisitors,
      sharePct: computeSharePct(stats.views, totalDomainViews),
    }))
    .sort((a, b) => b.views - a.views);

  // 8. Device Breakdown (Desktop / Mobile / Tablet)
  const deviceMap = new Map<string, number>([
    ['Desktop', 0],
    ['Mobile', 0],
    ['Tablet', 0],
  ]);
  const normalizeDeviceName = (raw: string): string => {
    const low = raw.trim().toLowerCase();
    if (low.includes('desk') || low === 'pc') return 'Desktop';
    if (low.includes('mob') || low.includes('phone')) return 'Mobile';
    if (low.includes('tab') || low.includes('ipad')) return 'Tablet';
    return raw.trim() || 'Desktop';
  };
  if (Array.isArray(root.deviceBreakdown)) {
    for (const item of root.deviceBreakdown) {
      const d = asRecord(item);
      const name = normalizeDeviceName(pickStr(d, ['device', 'type', 'label', 'name'], 'Desktop'));
      deviceMap.set(
        name,
        (deviceMap.get(name) ?? 0) + pickNum(d, ['views', 'count', 'visits', 'pv'], 0)
      );
    }
  } else if (root.deviceBreakdown && typeof root.deviceBreakdown === 'object') {
    for (const [k, v] of Object.entries(asRecord(root.deviceBreakdown))) {
      const name = normalizeDeviceName(k);
      const val =
        typeof v === 'number'
          ? v
          : pickNum(asRecord(v), ['views', 'count', 'visits', 'pv'], 0);
      deviceMap.set(name, (deviceMap.get(name) ?? 0) + val);
    }
  }
  const totalDeviceViews = Array.from(deviceMap.values()).reduce((acc, n) => acc + n, 0);
  const deviceBreakdown: DeviceBreakdownRow[] = Array.from(deviceMap.entries()).map(
    ([device, views]) => ({
      device,
      views,
      sharePct: computeSharePct(views, totalDeviceViews),
    })
  );

  // 9. UTM Marketing Sources
  let rawSourcesList: MarketingSourceRow[] = [];
  if (Array.isArray(root.marketingSources)) {
    rawSourcesList = root.marketingSources.map((item, idx) => {
      const m = asRecord(item);
      const source = pickStr(m, ['source', 'utmSource', 'channel'], 'Direct');
      const rawMed = pickStr(m, ['medium', 'utmMedium'], '—');
      const medium = rawMed === '-' ? '—' : rawMed;
      const rawCamp = pickStr(m, ['campaign', 'utmCampaign'], '—');
      const campaign = rawCamp === '-' || rawCamp === 'none' ? '—' : rawCamp;
      const fallbackLabel = campaign !== '—' ? `${source} / ${campaign}` : source;
      return {
        key: pickStr(m, ['key', 'id'], `${source}_${campaign}_${idx}`),
        source,
        medium,
        campaign,
        label: pickStr(m, ['label', 'name'], fallbackLabel),
        views: pickNum(m, ['views', 'visits', 'pv', 'count'], 0),
        uniqueVisitors: pickNum(m, ['uniqueVisitors', 'uv', 'visitors'], 0),
        signups: pickNum(m, ['signups', 'registrations', 'conversions'], 0),
        sharePct: 0,
      };
    });
  } else if (root.marketingSources && typeof root.marketingSources === 'object') {
    rawSourcesList = Object.entries(asRecord(root.marketingSources)).map(([k, v], idx) => {
      const sub = asRecord(v);
      const views = typeof v === 'number' ? v : pickNum(sub, ['views', 'visits', 'count'], 0);
      return {
        key: `src_${idx}_${k}`,
        source: k,
        medium: pickStr(sub, ['medium'], '—'),
        campaign: pickStr(sub, ['campaign'], '—'),
        label: k,
        views,
        uniqueVisitors: pickNum(sub, ['uniqueVisitors', 'uv'], 0),
        signups: pickNum(sub, ['signups', 'registrations'], 0),
        sharePct: 0,
      };
    });
  }
  const totalMarketingViews = rawSourcesList.reduce((acc, r) => acc + r.views, 0);
  const marketingSources = rawSourcesList
    .map((r) => ({
      ...r,
      sharePct: computeSharePct(r.views, totalMarketingViews),
    }))
    .sort((a, b) => b.views - a.views);

  // 10. Top Referrers / Viral Crew Inviters (handles both Crew Inviter objects & HTTP Referrer rows)
  const viralInviters: ViralInviterRow[] = [];
  const httpReferrers: HttpReferrerRow[] = [];

  const candidateInviterArrays = [
    ...asArray(root.topInviters),
    ...asArray(root.crewInviters),
    ...asArray(root.viralInviters),
  ];

  const rawTopReferrers = asArray(root.topReferrers);
  for (const item of rawTopReferrers) {
    const rec = asRecord(item);
    const looksLikeCaptain =
      'referralCode' in rec ||
      'qualifiedInviteesCount' in rec ||
      'sHeroTickets' in rec ||
      'username' in rec ||
      'invitees' in rec;
    if (looksLikeCaptain) {
      candidateInviterArrays.push(item);
    } else {
      const refHost = pickStr(rec, ['referrer', 'host', 'domain', 'source', 'url', 'label'], '');
      if (refHost) {
        httpReferrers.push({
          referrer: refHost,
          views: pickNum(rec, ['views', 'count', 'visits', 'pv'], 0),
          sharePct: 0,
        });
      }
    }
  }

  const seenInviterKeys = new Set<string>();
  for (const item of candidateInviterArrays) {
    const rec = asRecord(item);
    const uid = pickStr(rec, ['uid', 'id'], '');
    const username = pickStr(rec, ['username', 'captainName', 'name'], '');
    const referralCode = pickStr(rec, ['referralCode', 'code', 'inviteCode'], '—');
    const dedupeKey = uid || `${username}:${referralCode}`;
    if (!dedupeKey || seenInviterKeys.has(dedupeKey)) continue;
    seenInviterKeys.add(dedupeKey);
    viralInviters.push({
      uid: uid || dedupeKey,
      username: username || 'Thuyền Trưởng',
      referralCode,
      qualifiedInviteesCount: pickNum(
        rec,
        ['qualifiedInviteesCount', 'inviteesCount', 'invitees', 'validInvites', 'count'],
        0
      ),
      sHeroTickets: pickNum(rec, ['sHeroTickets', 'tickets', 'heroTickets'], 0),
      bountyElo: pickNum(rec, ['bountyElo', 'bounty'], 0),
    });
  }
  viralInviters.sort(
    (a, b) => b.qualifiedInviteesCount - a.qualifiedInviteesCount || b.sHeroTickets - a.sHeroTickets
  );

  const totalHttpRefViews = httpReferrers.reduce((acc, r) => acc + r.views, 0);
  for (const ref of httpReferrers) {
    ref.sharePct = computeSharePct(ref.views, totalHttpRefViews);
  }

  // 11. VIP 0-12 Distribution
  const vipCounts = new Map<number, number>();
  for (let lv = 0; lv <= 12; lv += 1) vipCounts.set(lv, 0);

  if (Array.isArray(root.vipDistribution)) {
    for (const item of root.vipDistribution) {
      const rec = asRecord(item);
      const rawLv = pickStr(rec, ['level', 'vipLevel', 'tier'], '');
      const lvNum = /^\d+$/.test(rawLv)
        ? Number(rawLv)
        : Number(rawLv.replace(/[^0-9]/g, '') || 0);
      if (lvNum >= 0 && lvNum <= 12) {
        vipCounts.set(lvNum, (vipCounts.get(lvNum) ?? 0) + pickNum(rec, ['count', 'users', 'players'], 0));
      }
    }
  } else if (root.vipDistribution && typeof root.vipDistribution === 'object') {
    for (const [k, v] of Object.entries(asRecord(root.vipDistribution))) {
      const lvNum = Number(k.replace(/[^0-9]/g, ''));
      if (Number.isFinite(lvNum) && lvNum >= 0 && lvNum <= 12) {
        const count = typeof v === 'number' ? v : pickNum(asRecord(v), ['count', 'users'], 0);
        vipCounts.set(lvNum, (vipCounts.get(lvNum) ?? 0) + count);
      }
    }
  }

  const totalVipUsers = Array.from(vipCounts.values()).reduce((acc, c) => acc + c, 0);
  const vipDistribution: VipDistributionRow[] = VIP_TIERS_CATALOG.map((tierDef) => {
    const count = vipCounts.get(tierDef.level) ?? 0;
    const cleanTitle = tierDef.titleVi.replace(/^VIP\s*\d+\s*[·-]?\s*/i, '').trim();
    return {
      level: tierDef.level,
      titleVi: cleanTitle || tierDef.titleVi,
      count,
      sharePct: computeSharePct(count, totalVipUsers || kpis.totalCaptains),
    };
  });

  // 12. Popular Owned Fighters
  const popularFightersRaw = asArray(root.popularFighters).map((item) => {
    const rec = asRecord(item);
    const fighterId = pickStr(rec, ['fighterId', 'id', 'heroId'], '');
    const meta = resolveFighterLabel(fighterId);
    const ownersCount = pickNum(rec, ['ownersCount', 'count', 'owners', 'ownedCount', 'users'], 0);
    return {
      fighterId,
      name: pickStr(rec, ['commercialName', 'name'], meta.name),
      epithet: meta.epithet,
      tier: pickStr(rec, ['tier'], meta.tier),
      ownersCount,
      sharePct: pickNum(
        rec,
        ['sharePct', 'pct', 'ownershipPct'],
        computeSharePct(ownersCount, kpis.totalCaptains)
      ),
    };
  });
  popularFightersRaw.sort((a, b) => b.ownersCount - a.ownersCount);

  // 13. Popular Companion Pets
  const popularPetsRaw = asArray(root.popularPets).map((item) => {
    const rec = asRecord(item);
    const petId = pickStr(rec, ['petId', 'id'], '');
    const meta = resolvePetLabel(petId);
    const ownersCount = pickNum(rec, ['ownersCount', 'count', 'owners', 'ownedCount', 'users'], 0);
    return {
      petId,
      nameVi: pickStr(rec, ['nameVi', 'name'], meta.nameVi),
      rarity: pickStr(rec, ['rarity'], meta.rarity),
      ownersCount,
      sharePct: pickNum(
        rec,
        ['sharePct', 'pct', 'ownershipPct'],
        computeSharePct(ownersCount, kpis.totalCaptains)
      ),
    };
  });
  popularPetsRaw.sort((a, b) => b.ownersCount - a.ownersCount);

  // 14. Promotional Campaigns
  const promos: AdminPromoCampaign[] = asArray(root.promos).map((item, idx) => {
    const p = asRecord(item);
    return {
      id: pickStr(p, ['id', 'promoId'], `promo_${idx + 1}`),
      title: pickStr(p, ['title', 'titleVi', 'name'], 'Chiến dịch ưu đãi'),
      subtitle: pickStr(p, ['subtitle', 'subtitleVi', 'description'], ''),
      badgeText: pickStr(p, ['badgeText', 'badge', 'badgeVi'], 'HOT'),
      bonusDiamondsPct: pickNum(p, ['bonusDiamondsPct', 'bonusPct'], 0),
      discountPct: pickNum(p, ['discountPct', 'discount'], 0),
      active: pickBool(p, ['active', 'enabled', 'isActive'], true),
      ctaTab: normalizePromoCtaTab(p.ctaTab ?? p.targetModal),
      endsAt: pickStr(p, ['endsAt', 'expiresAt'], ''),
      updatedAt: pickNullableStr(p, ['updatedAt', 'createdAt']),
    };
  });

  // 15. Marketing Giftcodes
  const giftcodes: AdminGiftcodeRecord[] = asArray(root.giftcodes).map((item) => {
    const g = asRecord(item);
    const usedByArr = asArray(g.usedBy ?? g.redeemedBy ?? g.claimedUids);
    return {
      code: pickStr(g, ['code', 'id'], '').toUpperCase(),
      gold: pickNum(g, ['gold', 'rewardGold'], 0),
      diamonds: pickNum(g, ['diamonds', 'rewardDiamonds'], 0),
      sHeroTickets: pickNum(g, ['sHeroTickets', 'tickets'], 0),
      fighterId: pickNullableStr(g, ['fighterId', 'rewardFighterId']),
      petId: pickNullableStr(g, ['petId', 'rewardPetId']),
      maxUses: pickNum(g, ['maxUses', 'limit', 'maxRedemptions'], 100),
      usedCount: pickNum(
        g,
        ['usedCount', 'usesCount', 'redeemedCount', 'claimedCount'],
        usedByArr.length
      ),
      active: pickBool(g, ['active', 'enabled', 'isActive'], true),
      note: pickStr(g, ['note', 'channel', 'description'], ''),
      createdAt: pickNullableStr(g, ['createdAt']),
    };
  });

  return {
    fetchedAtMs: Date.now(),
    kpis,
    hourlyTraffic24h,
    dailySeries14d,
    funnel,
    domainBreakdown,
    deviceBreakdown,
    marketingSources,
    viralInviters,
    httpReferrers,
    vipDistribution,
    popularFighters: popularFightersRaw,
    popularPets: popularPetsRaw,
    recentOrders,
    promos,
    giftcodes,
    serverHealth,
  };
}

// ==================== CORE AUTHENTICATED FETCH WRAPPER ====================

async function adminRequest<T = unknown>(
  endpoint: string,
  init: RequestInit = {},
  options: { skipAuth?: boolean } = {}
): Promise<T> {
  const headers = new Headers(init.headers ?? {});
  headers.set('Accept', 'application/json');

  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (!options.skipAuth) {
    const token = getAdminToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const res = await fetch(endpoint, {
    ...init,
    credentials: 'same-origin',
    headers,
  });

  let parsed: unknown = null;
  const contentType = res.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      parsed = await res.json();
    } catch {
      parsed = null;
    }
  } else {
    const text = await res.text().catch(() => '');
    if (text.trim().startsWith('{')) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = { error: text };
      }
    }
  }

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      clearAdminToken();
    }
    const errRec = asRecord(parsed);
    const errMsg =
      pickStr(errRec, ['error', 'message'], '') ||
      (res.status === 401 || res.status === 403
        ? 'Phiên quản trị đã hết hạn hoặc mã xác thực không hợp lệ.'
        : `Yêu cầu thất bại (HTTP ${res.status}).`);
    throw new AdminApiError(errMsg, res.status);
  }

  return parsed as T;
}

// ==================== EXPORTED API ACTIONS ====================

export async function loginAdmin(
  credentials:
    | string
    | {
        email?: string;
        identifier?: string;
        password?: string;
        passcode?: string;
      }
): Promise<{
  ok: boolean;
  token: string;
  playerToken?: string;
  profile?: ClientUserProfile | null;
}> {
  const bodyPayload =
    typeof credentials === 'string'
      ? {
          passcode: credentials.trim(),
          password: credentials.trim(),
        }
      : {
          email: credentials.email?.trim() || undefined,
          identifier: (credentials.identifier ?? credentials.email)?.trim() || undefined,
          password: credentials.password ?? credentials.passcode ?? '',
          passcode: credentials.passcode ?? credentials.password ?? '',
        };

  const res = await adminRequest<UnknownRecord>(
    '/api/admin/login',
    {
      method: 'POST',
      body: JSON.stringify(bodyPayload),
    },
    { skipAuth: true }
  );

  const token = pickStr(res, ['token', 'adminToken'], '');
  if (!token) {
    throw new AdminApiError('Máy chủ không trả về mã phiên quản trị hợp lệ.', 401);
  }
  setAdminToken(token);

  const playerToken = pickStr(res, ['playerToken'], '');
  const rawProfile =
    res.profile && typeof res.profile === 'object'
      ? (res.profile as unknown as ClientUserProfile)
      : null;

  if (playerToken && rawProfile) {
    liveOpsClient.adoptAuthenticatedSession(playerToken, rawProfile);
  }

  return {
    ok: true,
    token,
    playerToken: playerToken || undefined,
    profile: rawProfile,
  };
}

export async function fetchAdminOverview(): Promise<AdminOverviewData> {
  const payload = await adminRequest<UnknownRecord>('/api/admin/overview', {
    method: 'GET',
    cache: 'no-store',
  });
  return normalizeAdminOverview(payload);
}

export async function fetchAdminUsers(
  query = '',
  limit = 250,
  sort: 'recent' | 'bounty' | 'diamonds' | 'level' = 'recent'
): Promise<AdminUserRow[]> {
  const params = new URLSearchParams();
  const qParam = query.trim();
  if (qParam) params.set('q', qParam);
  params.set('limit', String(Math.max(1, Math.min(500, Math.round(limit)))));
  if (sort !== 'recent') params.set('sort', sort);
  const url = `/api/admin/users?${params.toString()}`;
  const payload = await adminRequest<UnknownRecord>(url, {
    method: 'GET',
    cache: 'no-store',
  });
  const list = asArray(payload?.users ?? payload?.items ?? payload?.players);
  return list.map(normalizeAdminUser);
}

export async function upsertAdminPromo(input: AdminPromoInput): Promise<UnknownRecord> {
  const cleanEndsAt = input.endsAt.trim();
  return adminRequest<UnknownRecord>('/api/admin/promos', {
    method: 'POST',
    body: JSON.stringify({
      ...(input.id ? { id: input.id.trim() } : {}),
      title: input.title.trim(),
      subtitle: input.subtitle.trim(),
      badgeText: input.badgeText.trim() || 'ƯU ĐÃI',
      bonusDiamondsPct: Math.max(0, Math.round(Number(input.bonusDiamondsPct) || 0)),
      discountPct: Math.max(0, Math.min(95, Math.round(Number(input.discountPct) || 0))),
      active: Boolean(input.active),
      ctaTab: input.ctaTab,
      endsAt: cleanEndsAt.length > 0 ? cleanEndsAt : null,
    }),
  });
}

export async function deleteAdminPromo(id: string): Promise<UnknownRecord> {
  return adminRequest<UnknownRecord>(`/api/admin/promos/${encodeURIComponent(id.trim())}`, {
    method: 'DELETE',
  });
}

export async function upsertAdminGiftcode(input: AdminGiftcodeInput): Promise<UnknownRecord> {
  const cleanCode = input.code.trim().toUpperCase().replace(/\s+/g, '');
  const cleanFighter = input.fighterId?.trim() || null;
  const cleanPet = input.petId?.trim() || null;
  return adminRequest<UnknownRecord>('/api/admin/giftcodes', {
    method: 'POST',
    body: JSON.stringify({
      code: cleanCode,
      gold: Math.max(0, Math.round(Number(input.gold) || 0)),
      diamonds: Math.max(0, Math.round(Number(input.diamonds) || 0)),
      sHeroTickets: Math.max(0, Math.round(Number(input.sHeroTickets) || 0)),
      fighterId: cleanFighter,
      petId: cleanPet,
      maxUses: Math.max(1, Math.round(Number(input.maxUses) || 1)),
      active: Boolean(input.active),
      note: input.note.trim(),
    }),
  });
}

export async function deleteAdminGiftcode(code: string): Promise<UnknownRecord> {
  return adminRequest<UnknownRecord>(
    `/api/admin/giftcodes/${encodeURIComponent(code.trim().toUpperCase())}`,
    {
      method: 'DELETE',
    }
  );
}

export async function grantAdminUserRewards(input: AdminGrantPayload): Promise<AdminGrantResult> {
  const body: Record<string, unknown> = {
    target: input.target.trim(),
  };

  if (input.gold !== undefined) body.gold = Math.round(Number(input.gold) || 0);
  if (input.setGold !== undefined) body.setGold = Math.max(0, Math.round(Number(input.setGold) || 0));
  if (input.diamonds !== undefined) body.diamonds = Math.round(Number(input.diamonds) || 0);
  if (input.setDiamonds !== undefined) {
    body.setDiamonds = Math.max(0, Math.round(Number(input.setDiamonds) || 0));
  }
  if (input.sHeroTickets !== undefined) {
    body.sHeroTickets = Math.round(Number(input.sHeroTickets) || 0);
  }
  if (input.setSHeroTickets !== undefined) {
    body.setSHeroTickets = Math.max(0, Math.round(Number(input.setSHeroTickets) || 0));
  }
  if (input.vipPoints !== undefined) {
    body.vipPoints = Math.max(0, Math.round(Number(input.vipPoints) || 0));
  }
  if (input.vipDays !== undefined) {
    body.vipDays = Math.max(0, Math.round(Number(input.vipDays) || 0));
  }
  if (input.setVipLevel !== undefined && Number.isFinite(Number(input.setVipLevel))) {
    body.setVipLevel = Math.max(0, Math.min(12, Math.round(Number(input.setVipLevel))));
  }
  if (input.bountyDelta !== undefined) {
    body.bountyDelta = Math.round(Number(input.bountyDelta) || 0);
  }
  if (input.setBountyElo !== undefined) {
    body.setBountyElo = Math.max(0, Math.round(Number(input.setBountyElo) || 0));
  }
  if (input.rankedRpDelta !== undefined) {
    body.rankedRpDelta = Math.round(Number(input.rankedRpDelta) || 0);
  }
  if (input.setRankedRp !== undefined) {
    body.setRankedRp = Math.max(0, Math.round(Number(input.setRankedRp) || 0));
  }
  if (input.setAccountLevel !== undefined) {
    body.setAccountLevel = Math.max(
      MIN_ACCOUNT_LEVEL,
      Math.min(MAX_ACCOUNT_LEVEL, Math.round(Number(input.setAccountLevel) || MIN_ACCOUNT_LEVEL))
    );
  }
  if (input.fighterId?.trim()) body.fighterId = input.fighterId.trim();
  if (Array.isArray(input.fighterIds) && input.fighterIds.length > 0) {
    body.fighterIds = input.fighterIds.map((id) => id.trim()).filter(Boolean);
  }
  if (input.revokeFighterId?.trim()) body.revokeFighterId = input.revokeFighterId.trim();
  if (input.awakenFighterId?.trim()) body.awakenFighterId = input.awakenFighterId.trim();
  if (input.unlockAllFighters) body.unlockAllFighters = true;
  if (input.maxAllAwakenTiers) body.maxAllAwakenTiers = true;

  if (input.skinId?.trim()) body.skinId = input.skinId.trim();
  if (input.unlockAllSkins) body.unlockAllSkins = true;
  if (input.shipId?.trim()) body.shipId = input.shipId.trim();
  if (input.shipLevel !== undefined) {
    body.shipLevel = Math.max(1, Math.min(MAX_SHIP_LEVEL, Math.round(Number(input.shipLevel) || 1)));
  }
  if (input.unlockAllShipsMax) body.unlockAllShipsMax = true;
  if (input.petId?.trim()) body.petId = input.petId.trim();
  if (input.unlockAllPets) body.unlockAllPets = true;
  if (input.grantFutureSightHaki) body.grantFutureSightHaki = true;
  if (input.unlockAllScrolls) body.unlockAllScrolls = true;
  if (input.unlockAllRuneRings) body.unlockAllRuneRings = true;

  if (input.newUsername?.trim()) body.newUsername = input.newUsername.trim();
  if (input.newPassword?.trim()) body.newPassword = input.newPassword.trim();
  if (typeof input.isSuspended === 'boolean') body.isSuspended = input.isSuspended;

  const raw = await adminRequest<UnknownRecord>('/api/admin/grant-user', {
    method: 'POST',
    body: JSON.stringify(body),
  });

  const summary =
    pickStr(raw, ['appliedSummaryVi', 'grantSummaryVi', 'messageVi'], '') ||
    'Đã áp dụng thay đổi tài khoản thành công.';
  const normalizedUser =
    raw.user && typeof raw.user === 'object' ? normalizeAdminUser(raw.user) : null;

  return {
    ok: pickBool(raw, ['ok'], true),
    appliedSummaryVi: summary,
    grantSummaryVi: summary,
    user: normalizedUser,
  };
}

export const grantAdminUserReward = grantAdminUserRewards;

export async function approveAdminOrder(orderId: string): Promise<UnknownRecord> {
  return adminRequest<UnknownRecord>(
    `/api/admin/orders/${encodeURIComponent(orderId.trim())}/approve`,
    {
      method: 'POST',
      body: JSON.stringify({}),
    }
  );
}

export interface AdminPurgeNonRealResponse {
  ok: boolean;
  purgedUsersCount: number;
  purgedOrdersCount: number;
  purgedPaidOrdersCount: number;
  purgedLedgerCount: number;
  purgedSocialProfilesCount: number;
  remainingRealUsersCount: number;
  remainingAdminAccountsCount: number;
  purgedUsernamesSample: string[];
  messageVi: string;
}

export async function purgeNonRealAdminUsers(): Promise<AdminPurgeNonRealResponse> {
  const raw = await adminRequest<UnknownRecord>('/api/admin/users/purge-non-real', {
    method: 'POST',
    body: JSON.stringify({}),
  });
  const purgedUsersCount = Math.max(0, Math.floor(pickNum(raw, ['purgedUsersCount'], 0)));
  const purgedOrdersCount = Math.max(0, Math.floor(pickNum(raw, ['purgedOrdersCount'], 0)));
  const purgedPaidOrdersCount = Math.max(0, Math.floor(pickNum(raw, ['purgedPaidOrdersCount'], 0)));
  const purgedLedgerCount = Math.max(0, Math.floor(pickNum(raw, ['purgedLedgerCount'], 0)));
  const purgedSocialProfilesCount = Math.max(
    0,
    Math.floor(pickNum(raw, ['purgedSocialProfilesCount'], 0))
  );
  const remainingRealUsersCount = Math.max(
    0,
    Math.floor(pickNum(raw, ['remainingRealUsersCount'], 0))
  );
  const remainingAdminAccountsCount = Math.max(
    0,
    Math.floor(pickNum(raw, ['remainingAdminAccountsCount'], 0))
  );
  const purgedUsernamesSample = asArray(raw.purgedUsernamesSample).filter(
    (x): x is string => typeof x === 'string'
  );
  const messageVi =
    pickStr(raw, ['messageVi', 'message'], '') ||
    `Đã dọn sạch ${purgedUsersCount} tài khoản ảo/bot/khách và ${purgedOrdersCount} đơn rác! Còn lại ${remainingRealUsersCount} người dùng thật.`;
  return {
    ok: pickBool(raw, ['ok'], true),
    purgedUsersCount,
    purgedOrdersCount,
    purgedPaidOrdersCount,
    purgedLedgerCount,
    purgedSocialProfilesCount,
    remainingRealUsersCount,
    remainingAdminAccountsCount,
    purgedUsernamesSample,
    messageVi,
  };
}

export interface AdminDeleteUserResponse {
  ok: boolean;
  deletedUid: string;
  deletedUsername: string;
  deletedEmail: string | null;
  deletedOrdersCount: number;
  remainingRealUsersCount: number;
  messageVi: string;
}

export async function deleteAdminUser(uid: string): Promise<AdminDeleteUserResponse> {
  const cleanUid = uid.trim();
  const raw = await adminRequest<UnknownRecord>(
    `/api/admin/users/${encodeURIComponent(cleanUid)}`,
    {
      method: 'DELETE',
    }
  );
  const deletedUsername = pickStr(raw, ['deletedUsername'], cleanUid);
  const deletedEmail = pickNullableStr(raw, ['deletedEmail']);
  const deletedOrdersCount = Math.max(0, Math.floor(pickNum(raw, ['deletedOrdersCount'], 0)));
  const remainingRealUsersCount = Math.max(
    0,
    Math.floor(pickNum(raw, ['remainingRealUsersCount'], 0))
  );
  const messageVi =
    pickStr(raw, ['messageVi', 'message'], '') ||
    `Đã xóa vĩnh viễn tài khoản "${deletedUsername}". Còn lại ${remainingRealUsersCount} người dùng thật.`;
  return {
    ok: pickBool(raw, ['ok'], true),
    deletedUid: pickStr(raw, ['deletedUid'], cleanUid),
    deletedUsername,
    deletedEmail,
    deletedOrdersCount,
    remainingRealUsersCount,
    messageVi,
  };
}

// ==================== PLAYER FEEDBACK (WEBSITE FORM) ====================

export type AdminFeedbackStatus = 'new' | 'shown' | 'hidden';

export interface AdminFeedbackItem {
  id: string;
  at: string;
  stars: number;
  topic: string;
  text: string;
  name: string;
  contact: string;
  lang: 'vi' | 'en';
  uid: string | null;
  status: AdminFeedbackStatus;
}

export async function fetchAdminFeedback(): Promise<AdminFeedbackItem[]> {
  const raw = await adminRequest<{ items?: AdminFeedbackItem[] }>('/api/admin/feedback');
  return Array.isArray(raw.items) ? raw.items : [];
}

export async function setAdminFeedbackStatus(id: string, status: AdminFeedbackStatus): Promise<void> {
  await adminRequest(`/api/admin/feedback/${encodeURIComponent(id)}`, { method: 'POST', body: JSON.stringify({ status }) });
}
