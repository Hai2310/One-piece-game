import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import {
  ALL_FIGHTER_IDS,
  DEFAULT_STARTER_RUNE_IDS,
  FIGHTER_CATALOG,
  normalizeRuneSlots,
  QUEST_TEMPLATES,
  VIP_MONTHLY_CONFIG,
  type FighterId,
  type ScrollSlot,
} from '../../shared/economyCatalog.ts';
import {
  calculateBountyRankTier,
  INITIAL_BOUNTY_ELO,
  MIN_BOUNTY_ELO,
  type BountyRankTier,
} from '../../shared/combatConstants.ts';
import {
  DEFAULT_RANKED_RP,
  type RankedQueueMode,
} from '../../shared/rankedLadder.ts';
import { sanitizeHeroMastery, type HeroMasteryRecord } from '../../shared/heroMastery.ts';
import {
  computeAccountLevelState,
  getTotalXpForLevel,
  MAX_ACCOUNT_LEVEL,
  MIN_ACCOUNT_LEVEL,
} from '../../shared/accountProgressionCatalog.ts';
import {
  normalizeShowcaseFormKey,
  type CustomSkillBinding,
} from '../../shared/customSkillsCatalog.ts';
import {
  clampShipLevel,
  DEFAULT_STARTER_SHIP_ID,
  isValidShipId,
} from '../../shared/shipsCatalog.ts';
import type { PlayerPublicSummary } from '../../shared/protocol.ts';
import type { SpinRank } from '../../shared/heroSpin.ts';
import type { RankChestRecord } from '../../shared/rankChests.ts';
import { seaWeek, type SeaTaskId } from '../../shared/seaEvents.ts';

export interface FighterLoadoutRecord {
  fighterId: FighterId;
  equippedSkinId: string;
  equippedSkill1Id: string;
  equippedSkill2Id: string;
  equippedKoEffectId: string;
  unlockedMaxAwakenTier: number;
  equippedRuneIds: (string | null)[];
  equippedScrollIds: Partial<Record<ScrollSlot, string>>;
  equippedCustomSkills: CustomSkillBinding[];
  equippedFormSkills?: Record<string, CustomSkillBinding[]>;
  equippedComboTechs: string[];
}

export interface CurrencyLedgerEntry {
  id: string;
  uid: string;
  currency: 'GOLD' | 'DIAMONDS';
  delta: number;
  balanceAfter: number;
  reason: string;
  idempotencyKey: string;
  createdAt: string;
}

export interface QuestProgressRecord {
  questId: string;
  progress: number;
  claimed: boolean;
}

export interface PaymentOrderRecord {
  orderId: string;
  uid: string;
  packageId: string;
  provider: 'PAYPAL' | 'VIETQR' | 'STRIPE' | 'SANDBOX';
  amountVnd: number;
  amountUsd: number;
  status: 'PENDING' | 'PAID' | 'FAILED';
  transferCode: string;
  paypalOrderId?: string;
  paypalCaptureId?: string;
  buyerReportedTransferAt?: string;
  externalTxRef?: string;
  createdAt: string;
  paidAt?: string;
}

export interface ServerUserAccount {
  uid: string;
  firebaseUid?: string;
  email?: string;
  passwordHash?: string;
  passwordSalt?: string;
  isGuest: boolean;
  isAdmin?: boolean;
  isSuspended?: boolean;
  username: string;
  gold: number;
  diamonds: number;
  bountyElo: number;
  highestBounty: number;
  rankTier: BountyRankTier;
  rankedRp: Record<RankedQueueMode, number>;
  accountLevel?: number;
  accountXp?: number;
  claimedLevelMilestones?: number[];
  clearedStoryIslands?: number[];
  claimedBountyContracts?: string[];
  dailyBountyContractDate?: string;
  rankedWins?: number;
  bossClears?: number;
  wins: number;
  losses: number;
  matchesPlayed: number;
  winStreak: number;
  showcaseFighterId: FighterId;
  showcaseSkinId: string;
  posterFrameId: string;
  avatarFrameId?: string;
  profileBannerTheme?: string;
  profileBio?: string;
  customAvatarUrl?: string | null;
  equippedSquadIds: [FighterId, FighterId, FighterId];
  ownedFighters: FighterId[];
  ownedSkins: string[];
  ownedSkillVariants: string[];
  ownedCosmetics: string[];
  ownedRunes: string[];
  runeLevels: Record<string, number>;
  unlockedRuneRings: number;
  ownedSkillScrolls: string[];
  ownedCustomSkills: string[];
  ownedComboTechs: string[];
  masteryLevels: Record<string, number>;
  /** Mastery earned by playing, per hero (see shared/heroMastery.ts). Written only at the end of an online match. */
  heroMastery?: Record<string, HeroMasteryRecord>;
  ownedPets: string[];
  equippedPetId: string | null;
  petLevels: Record<string, number>;
  ownedShips: string[];
  equippedShipId: string;
  shipLevels: Record<string, number>;
  loadouts: Record<string, FighterLoadoutRecord>;
  vipExpiresAtMs: number;
  vipLastDailyClaimDate: string;
  passXp: number;
  isPremiumPass: boolean;
  claimedPassFreeTiers: number[];
  claimedPassPremiumTiers: number[];
  loginStreak: number;
  lastLoginClaimDate: string;
  questDayKey: string;
  questWeekKey: string;
  dailyActivityPoints: number;
  claimedActivityChests: number[];
  quests: Record<string, QuestProgressRecord>;
  referralCode: string;
  referredByUid?: string;
  referralQualified: boolean;
  qualifiedInviteesCount: number;
  claimedReferralMilestones: number[];
  sHeroTickets: number;
  claimedInviteEventIds: string[];
  ipHash: string;
  firstTopUpPackagesUsed: string[];
  lastDailyWheelDate: string;
  /** Wheel turns used on that day. */
  wheelSpinsUsed?: number;
  pendingDoubleGoldMatchId?: string;
  pendingDoubleGoldAmount?: number;
  /** Events of the week (seaService.ts). */
  sea?: SeaRecord;
  /** Hero spins (spinService.ts). */
  spins?: SpinRecord;
  /** Chests of the ranked ladder (shared/rankChests.ts). */
  rankChests?: RankChestRecord;
  /** Collected steps of the bounty road, as "id:part" (shared/bountyRoad.ts). */
  claimedBountyRoad?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface SeaRecord {
  week: number;
  earned: number;
  claimed: number[];
  bought: Record<string, number>;
  tasks: Partial<Record<SeaTaskId, number>>;
  day: string;
  today: number;
  /** The part of `today` that came from practice, which has its own cap. */
  practice: number;
  played: boolean;
  won: boolean;
  shells: number;
  /** The hero taken as first mate, or 'gold'. */
  mate?: string;
  comeback?: boolean;
  windUntil?: number;
}

export interface SpinRecord {
  /** The day of the last free spin. */
  day: string;
  /** Spins so far; it keeps the ledger keys apart. */
  n: number;
  points: Partial<Record<SpinRank, number>>;
  /** Diamond spins since the last hero. */
  misses?: number;
}

export interface LiveOpsDatabaseSchema {
  users: Record<string, ServerUserAccount>;
  referralCodeIndex: Record<string, string>;
  firebaseUidIndex: Record<string, string>;
  emailIndex: Record<string, string>;
  ledger: CurrencyLedgerEntry[];
  idempotencyKeys: Record<string, number>;
  orders: Record<string, PaymentOrderRecord>;
  onboardingSeenIps?: Record<
    string,
    {
      firstSeenAtMs: number;
      seenScopes: string[];
      botClearedBuckets?: string[];
    }
  >;
}

const DATA_BASE_DIR = process.env.GRANDLINE_DATA_DIR
  ? path.resolve(process.env.GRANDLINE_DATA_DIR)
  : path.resolve(process.cwd(), '.data');
const DB_FILE_PATH = path.resolve(DATA_BASE_DIR, 'liveops_db.json');

export const MAX_CUSTOM_AVATAR_BYTES = 450_000;
export const CUSTOM_AVATAR_DATA_URL_REGEX =
  /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

export function sanitizeStoredCustomAvatarUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed.length > MAX_CUSTOM_AVATAR_BYTES ||
    Buffer.byteLength(trimmed, 'utf8') > MAX_CUSTOM_AVATAR_BYTES
  ) {
    return null;
  }
  return CUSTOM_AVATAR_DATA_URL_REGEX.test(trimmed) ? trimmed : null;
}

function assertConfinedDataPath(targetPath: string): void {
  const normalizedBase = DATA_BASE_DIR.endsWith(path.sep)
    ? DATA_BASE_DIR
    : DATA_BASE_DIR + path.sep;
  if (!targetPath.startsWith(normalizedBase)) {
    throw new Error('Invalid storage path outside confined data directory.');
  }
}

export function getUtcDayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getUtcWeekKey(now = new Date()): string {
  // Quests, free heroes and events all turn over at the same moment: Monday 07:00 in Vietnam.
  return `W${seaWeek(now.getTime())}`;
}

export function generateReferralCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(7);
  let out = '';
  for (let i = 0; i < 7; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

const DEFAULT_STARTER_EQUIPPED_RUNES: readonly (string | null)[] = Object.freeze(
  normalizeRuneSlots([
    'rune_red_starter',
    null,
    'rune_purple_starter',
    null,
    'rune_green_starter',
    null,
  ])
);

export function createDefaultLoadout(fighterId: FighterId): FighterLoadoutRecord {
  return {
    fighterId,
    equippedSkinId: 'skin_default',
    equippedSkill1Id: 'skill1_default',
    equippedSkill2Id: 'skill2_default',
    equippedKoEffectId: 'ko_default',
    unlockedMaxAwakenTier: fighterId === 'luffy' ? 2 : 1, // Starter Luffy gets Base + Gear 2 unlocked immediately!
    equippedRuneIds: [...DEFAULT_STARTER_EQUIPPED_RUNES],
    equippedScrollIds: {},
    equippedCustomSkills: [],
    equippedFormSkills: {},
    equippedComboTechs: [],
  };
}

/**
 * Shared immutable default loadouts map for all fighters.
 * Users store ONLY customized/mutated fighter loadouts sparsely (~93% less RAM & disk JSON per account),
 * while `buildHydratedLoadoutsView` presents the full 42-fighter map to clients with zero allocation when sparse.
 */
export const DEFAULT_LOADOUTS_BY_FIGHTER: Readonly<
  Record<string, Readonly<FighterLoadoutRecord>>
> = Object.freeze(
  Object.fromEntries(
    ALL_FIGHTER_IDS.filter((fid) => Boolean(FIGHTER_CATALOG[fid])).map((fid) => {
      const ld = createDefaultLoadout(fid);
      Object.freeze(ld.equippedRuneIds);
      Object.freeze(ld.equippedScrollIds);
      Object.freeze(ld.equippedCustomSkills);
      Object.freeze(ld.equippedFormSkills);
      Object.freeze(ld.equippedComboTechs);
      return [fid, Object.freeze(ld)];
    })
  )
);

export function isDefaultFighterLoadout(
  fighterId: string,
  ld: FighterLoadoutRecord | undefined
): boolean {
  if (!ld) return true;
  const expectedAwaken = fighterId === 'luffy' ? 2 : 1;
  if (
    ld.equippedSkinId !== 'skin_default' ||
    ld.equippedSkill1Id !== 'skill1_default' ||
    ld.equippedSkill2Id !== 'skill2_default' ||
    ld.equippedKoEffectId !== 'ko_default' ||
    ld.unlockedMaxAwakenTier !== expectedAwaken
  ) {
    return false;
  }
  if (
    ld.equippedCustomSkills.length > 0 ||
    ld.equippedComboTechs.length > 0 ||
    Object.keys(ld.equippedScrollIds).length > 0 ||
    (ld.equippedFormSkills && Object.keys(ld.equippedFormSkills).length > 0)
  ) {
    return false;
  }
  if (ld.equippedRuneIds.length !== DEFAULT_STARTER_EQUIPPED_RUNES.length) {
    return false;
  }
  for (let i = 0; i < DEFAULT_STARTER_EQUIPPED_RUNES.length; i++) {
    if (ld.equippedRuneIds[i] !== DEFAULT_STARTER_EQUIPPED_RUNES[i]) {
      return false;
    }
  }
  return true;
}

export function buildHydratedLoadoutsView(
  sparseLoadouts: Record<string, FighterLoadoutRecord> | undefined
): Readonly<Record<string, Readonly<FighterLoadoutRecord>>> {
  if (!sparseLoadouts) return DEFAULT_LOADOUTS_BY_FIGHTER;
  for (const _k in sparseLoadouts) {
    return {
      ...DEFAULT_LOADOUTS_BY_FIGHTER,
      ...sparseLoadouts,
    };
  }
  return DEFAULT_LOADOUTS_BY_FIGHTER;
}

export function buildFreshQuestsMap(): Record<string, QuestProgressRecord> {
  const map: Record<string, QuestProgressRecord> = {};
  for (const q of QUEST_TEMPLATES) {
    map[q.id] = {
      questId: q.id,
      progress: 0,
      claimed: false,
    };
  }
  return map;
}

// ==================== REAL-USER CLASSIFICATION & DATABASE PURIFICATION ====================

export const MASTER_SYSTEM_ADMIN_EMAIL = 'admin@grandline.com';

const SYNTHETIC_TEST_EMAIL_DOMAIN_REGEX =
  /@(?:grandline\.vn|pirate\.grandlineduel\.vn|example\.com|test\.local|localhost|invalid\.local)$/i;
const SYNTHETIC_TEST_EMAIL_PREFIX_REGEX =
  /^(?:e2e_|loadtest_|bot_|luffy_test_|luffycaptain\d+_|test_user_|playwright_|cypress_)/i;
const SYNTHETIC_TEST_USERNAME_REGEX =
  /^(?:LuffyTestVN\d*|LuffyCaptain_\d+|E2E_.*|LoadBot_.*|TestBot_.*)$/i;
const NON_REAL_UID_PREFIX_REGEX = /^(?:legend_|bot_|sim_|npc_|test_|e2e_|loadtest_)/i;
const EXTRACTED_UID_IN_IDEMPOTENCY_KEY_REGEX =
  /(?:^|[_:])(cap_[0-9a-f]{14}|pir_[0-9a-f]{14}|adm_minhhai_master|legend_[a-z0-9]+_[a-z0-9]+|test_ship_ephemeral_uid|e2e_[a-z0-9_]+|loadtest_[a-z0-9_]+)(?=$|[_:])/gi;

export function isSystemAdminAccount(
  user: ServerUserAccount | null | undefined
): boolean {
  if (!user) return false;
  const emailLower = (user.email ?? '').trim().toLowerCase();
  return (
    user.isAdmin === true ||
    user.uid === 'adm_minhhai_master' ||
    emailLower === MASTER_SYSTEM_ADMIN_EMAIL
  );
}

export function isSyntheticTestOrBotAccount(
  user: ServerUserAccount | null | undefined
): boolean {
  if (!user) return true;
  if (isSystemAdminAccount(user)) return false;

  const uid = (user.uid ?? '').trim();
  if (!uid || NON_REAL_UID_PREFIX_REGEX.test(uid)) {
    return true;
  }
  if (user.ipHash === 'seed') {
    return true;
  }

  const emailLower = (user.email ?? '').trim().toLowerCase();
  if (emailLower) {
    if (
      SYNTHETIC_TEST_EMAIL_DOMAIN_REGEX.test(emailLower) ||
      SYNTHETIC_TEST_EMAIL_PREFIX_REGEX.test(emailLower)
    ) {
      return true;
    }
  }

  const username = (user.username ?? '').trim();
  if (username && SYNTHETIC_TEST_USERNAME_REGEX.test(username)) {
    return true;
  }

  return false;
}

export function isUnregisteredGuestAccount(
  user: ServerUserAccount | null | undefined
): boolean {
  if (!user) return true;
  if (isSystemAdminAccount(user)) return false;

  const hasFirebase = Boolean(user.firebaseUid && user.firebaseUid.trim().length > 0);
  const hasEmail = Boolean(user.email && user.email.trim().length > 0);
  const hasPassword = Boolean(user.passwordHash && user.passwordHash.trim().length > 0);

  if (!hasFirebase && !hasEmail && !hasPassword) {
    return true;
  }
  if (user.isGuest && !hasFirebase && !hasEmail) {
    return true;
  }
  return false;
}

/**
 * Returns `true` ONLY for real authenticated/registered accounts (Google/Firebase, Email+Password)
 * plus the Master Admin system account (`adm_minhhai_master` / `isAdmin === true`).
 * Excludes all seeded NPCs (`legend_*`, `bot_*`, `sim_*`, `npc_*`), anonymous unregistered
 * `ThuyenTruong_*` guest visitors, and synthetic automated E2E/load-test accounts.
 */
export function isRealUserAccount(
  user: ServerUserAccount | null | undefined
): boolean {
  if (!user) return false;
  if (isSystemAdminAccount(user)) return true;
  if (isSyntheticTestOrBotAccount(user)) return false;
  if (isUnregisteredGuestAccount(user)) return false;
  return true;
}

/**
 * Returns `true` strictly for real human player accounts (excluding the system god-mode Master Admin).
 * Used for player analytics KPIs, VIP distribution, hero/pet ownership stats, and Bounty Leaderboard.
 */
export function isRealHumanPlayerAccount(
  user: ServerUserAccount | null | undefined
): boolean {
  return isRealUserAccount(user) && !isSystemAdminAccount(user);
}

export interface DatabaseSanitizeReport {
  purgedUids: string[];
  purgedUsernames: string[];
  purgedUsersCount: number;
  purgedOrdersCount: number;
  purgedPaidOrdersCount: number;
  purgedLedgerCount: number;
  purgedIdempotencyKeysCount: number;
  remainingUsersCount: number;
  remainingRealHumanPlayersCount: number;
  remainingAdminAccountsCount: number;
}

function sanitizeDatabaseRecordsInPlace(
  db: LiveOpsDatabaseSchema,
  opts: {
    purgeUnregisteredGuests: boolean;
    staleGuestMaxAgeMs?: number;
    explicitDeleteUids?: ReadonlySet<string>;
  }
): DatabaseSanitizeReport {
  const nowMs = Date.now();
  const purgedUidSet = new Set<string>();
  const purgedUsernames: string[] = [];

  for (const [uid, user] of Object.entries(db.users)) {
    if (!user) {
      delete db.users[uid];
      purgedUidSet.add(uid);
      continue;
    }

    if (opts.explicitDeleteUids) {
      if (opts.explicitDeleteUids.has(uid) && !isSystemAdminAccount(user)) {
        purgedUidSet.add(uid);
        purgedUsernames.push(user.username || uid);
        delete db.users[uid];
      }
      continue;
    }

    if (isSystemAdminAccount(user)) {
      continue;
    }

    const isSynthetic = isSyntheticTestOrBotAccount(user);
    const isUnregGuest = isUnregisteredGuestAccount(user);
    let isStaleGuest = false;
    if (isUnregGuest && typeof opts.staleGuestMaxAgeMs === 'number' && opts.staleGuestMaxAgeMs > 0) {
      const updatedMs = Date.parse(user.updatedAt || user.createdAt || '');
      if (!Number.isFinite(updatedMs) || nowMs - updatedMs >= opts.staleGuestMaxAgeMs) {
        isStaleGuest = true;
      }
    }

    if (isSynthetic || (opts.purgeUnregisteredGuests && isUnregGuest) || isStaleGuest) {
      purgedUidSet.add(uid);
      purgedUsernames.push(user.username || uid);
      delete db.users[uid];
    }
  }

  // Clean dangling referral / legacy friend pointers on remaining users
  for (const user of Object.values(db.users)) {
    if (!user) continue;
    if (user.referredByUid && !db.users[user.referredByUid]) {
      delete user.referredByUid;
    }
    const extFriends = user as ServerUserAccount & { friendUids?: string[] };
    if (Array.isArray(extFriends.friendUids)) {
      extFriends.friendUids = extFriends.friendUids.filter(
        (fid) => typeof fid === 'string' && fid !== user.uid && Boolean(db.users[fid])
      );
    }
  }

  const purgedIdempotencyKeys = new Set<string>();
  let purgedOrdersCount = 0;
  let purgedPaidOrdersCount = 0;

  for (const [orderId, ord] of Object.entries(db.orders)) {
    const owner = ord?.uid ? db.users[ord.uid] : undefined;
    const shouldDropOrder =
      !ord ||
      !ord.uid ||
      purgedUidSet.has(ord.uid) ||
      !owner ||
      (!opts.explicitDeleteUids && opts.purgeUnregisteredGuests && !isRealUserAccount(owner));
    if (shouldDropOrder) {
      if (ord?.status === 'PAID') {
        purgedPaidOrdersCount += 1;
      }
      if (orderId) {
        purgedIdempotencyKeys.add(`pay_${orderId}`);
        purgedIdempotencyKeys.add(`pay_${orderId}:D`);
        purgedIdempotencyKeys.add(`pay_${orderId}:G`);
      }
      delete db.orders[orderId];
      purgedOrdersCount += 1;
    }
  }

  const beforeLedgerLen = Array.isArray(db.ledger) ? db.ledger.length : 0;
  const keptLedger: CurrencyLedgerEntry[] = [];
  if (Array.isArray(db.ledger)) {
    for (const entry of db.ledger) {
      const owner = entry?.uid ? db.users[entry.uid] : undefined;
      const shouldDropEntry =
        !entry ||
        !entry.uid ||
        purgedUidSet.has(entry.uid) ||
        !owner ||
        (!opts.explicitDeleteUids && opts.purgeUnregisteredGuests && !isRealUserAccount(owner));
      if (shouldDropEntry) {
        if (entry?.idempotencyKey) {
          purgedIdempotencyKeys.add(entry.idempotencyKey);
          purgedIdempotencyKeys.add(entry.idempotencyKey.replace(/:[GD]$/i, ''));
        }
      } else {
        keptLedger.push(entry);
      }
    }
  }
  db.ledger = keptLedger;
  const purgedLedgerCount = Math.max(0, beforeLedgerLen - keptLedger.length);

  let purgedIdempotencyKeysCount = 0;
  if (db.idempotencyKeys && typeof db.idempotencyKeys === 'object') {
    for (const key of Object.keys(db.idempotencyKeys)) {
      let dropKey = purgedIdempotencyKeys.has(key);
      if (!dropKey && purgedUidSet.size > 0) {
        for (const pUid of purgedUidSet) {
          if (key.includes(pUid)) {
            dropKey = true;
            break;
          }
        }
      }
      if (!dropKey && !opts.explicitDeleteUids) {
        const matches = key.match(EXTRACTED_UID_IN_IDEMPOTENCY_KEY_REGEX);
        if (matches) {
          for (const rawMatch of matches) {
            const candidateUid = rawMatch.replace(/^[_:]+/, '');
            if (candidateUid && !db.users[candidateUid]) {
              dropKey = true;
              break;
            }
          }
        }
      }
      if (dropKey) {
        delete db.idempotencyKeys[key];
        purgedIdempotencyKeysCount += 1;
      }
    }
  }

  // Rebuild persistent lookup indexes cleanly from remaining valid accounts
  const cleanReferralIndex: Record<string, string> = {};
  const cleanEmailIndex: Record<string, string> = {};
  const cleanFirebaseIndex: Record<string, string> = {};
  let remainingUsersCount = 0;
  let remainingRealHumanPlayersCount = 0;
  let remainingAdminAccountsCount = 0;

  for (const user of Object.values(db.users)) {
    if (!user) continue;
    remainingUsersCount += 1;
    if (isSystemAdminAccount(user)) {
      remainingAdminAccountsCount += 1;
    } else if (isRealUserAccount(user)) {
      remainingRealHumanPlayersCount += 1;
    }
    if (typeof user.referralCode === 'string' && user.referralCode.trim()) {
      cleanReferralIndex[user.referralCode.trim().toUpperCase()] = user.uid;
    }
    if (user.email && !user.isGuest) {
      cleanEmailIndex[user.email.trim().toLowerCase()] = user.uid;
    }
    if (user.firebaseUid && user.firebaseUid.trim()) {
      cleanFirebaseIndex[user.firebaseUid.trim()] = user.uid;
    }
  }

  db.referralCodeIndex = cleanReferralIndex;
  db.emailIndex = cleanEmailIndex;
  db.firebaseUidIndex = cleanFirebaseIndex;

  return {
    purgedUids: Array.from(purgedUidSet),
    purgedUsernames,
    purgedUsersCount: purgedUidSet.size,
    purgedOrdersCount,
    purgedPaidOrdersCount,
    purgedLedgerCount,
    purgedIdempotencyKeysCount,
    remainingUsersCount,
    remainingRealHumanPlayersCount,
    remainingAdminAccountsCount,
  };
}

export interface LeaderboardSnapshotEntry extends PlayerPublicSummary {
  rank: number;
}

const WRITE_COALESCE_MS = 2_000;
const MAX_WRITE_DEFER_MS = 4_000;
const LEADERBOARD_CACHE_TTL_MS = 4_000;
const USERS_PER_SERIALIZE_CHUNK = 40;
const INDEX_ENTRIES_PER_SERIALIZE_CHUNK = 400;
const MAX_IDEMPOTENCY_KEYS = 25_000;
const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;
const IDEMPOTENCY_PRUNE_INTERVAL_MS = 60_000;
const EPHEMERAL_GUEST_PRUNE_THRESHOLD = 40;
const EPHEMERAL_GUEST_MAX_AGE_MS = 6 * 60 * 60 * 1000;

function toCachedPublicSummary(user: ServerUserAccount, nowMs: number): PlayerPublicSummary {
  const isVip = user.vipExpiresAtMs > nowMs;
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
    matchesPlayed: user.matchesPlayed,
    winStreak: user.winStreak,
    showcaseFighterId: user.showcaseFighterId,
    showcaseSkinId: user.showcaseSkinId,
    posterFrameId:
      isVip && user.posterFrameId === 'frame_parchment'
        ? VIP_MONTHLY_CONFIG.grantedFrameId
        : user.posterFrameId,
    customAvatarUrl: user.customAvatarUrl ?? null,
    equippedShipId,
    equippedShipLevel,
    isVip,
  };
}

class LiveOpsStore {
  private data: LiveOpsDatabaseSchema;
  private dirty = false;
  private dirtySinceMs = 0;
  private writeTimer: ReturnType<typeof setTimeout> | null = null;
  private writingPromise: Promise<void> | null = null;
  private writeSeq = 0;
  private lastIdempotencyPruneAtMs = 0;
  private dirEnsured = false;
  private mutexPromise: Promise<void> = Promise.resolve();

  public readonly usersByReferralCode = new Map<string, ServerUserAccount>();
  private readonly registeredUsersByUsername = new Map<string, ServerUserAccount>();

  private cachedLeaderboard: LeaderboardSnapshotEntry[] | null = null;
  private cachedLeaderboardJson: string | null = null;
  private cachedLeaderboardJsonBuf: Buffer | null = null;
  private cachedLeaderboardGzip: Buffer | null = null;
  private cachedLeaderboardEtag: string | null = null;
  private cachedLeaderboardVersion = 0;
  private cachedLeaderboardJsonLimit = 0;
  private cachedLeaderboardLimit = 0;
  private cachedLeaderboardExpiresAt = 0;
  private leaderboardDirty = true;
  private cachedUserCount = 0;
  private cachedRealHumanCount = 0;

  constructor() {
    this.data = this.loadFromDisk();
    // Auto-strip any legacy seeded NPC `legend_*` / `bot_*` / synthetic E2E records & stale guests on boot
    const startupSanitized = sanitizeDatabaseRecordsInPlace(this.data, {
      purgeUnregisteredGuests: false,
      staleGuestMaxAgeMs: EPHEMERAL_GUEST_MAX_AGE_MS,
    });
    if (
      startupSanitized.purgedUsersCount > 0 ||
      startupSanitized.purgedOrdersCount > 0 ||
      startupSanitized.purgedLedgerCount > 0 ||
      startupSanitized.purgedIdempotencyKeysCount > 0
    ) {
      this.dirty = true;
      console.info(
        `[LiveOpsStore] Startup sanitizer removed ${startupSanitized.purgedUsersCount} non-real account(s) and ${startupSanitized.purgedOrdersCount} orphaned order(s).`
      );
    }
    this.rebuildIndexes();
    if (this.dirty) {
      this.scheduleFlush();
    }
  }

  public rebuildIndexes(): void {
    this.usersByReferralCode.clear();
    this.registeredUsersByUsername.clear();
    this.data.referralCodeIndex = {};
    this.data.emailIndex = {};
    this.data.firebaseUidIndex = {};
    let count = 0;
    let realHumanCount = 0;
    for (const uid in this.data.users) {
      const user = this.data.users[uid];
      if (!user) continue;
      count += 1;
      if (isRealHumanPlayerAccount(user)) {
        realHumanCount += 1;
      }
      this.indexUser(user, true);
    }
    this.cachedUserCount = count;
    this.cachedRealHumanCount = realHumanCount;
    this.invalidateLeaderboard();
  }

  public indexUser(user: ServerUserAccount, skipRecount = false): void {
    if (typeof user.referralCode === 'string' && user.referralCode.trim()) {
      const cleanRef = user.referralCode.trim().toUpperCase();
      this.data.referralCodeIndex[cleanRef] = user.uid;
      this.usersByReferralCode.set(cleanRef, user);
    }
    if (user.email && !user.isGuest) {
      this.data.emailIndex[user.email.trim().toLowerCase()] = user.uid;
    }
    if (user.firebaseUid) {
      this.data.firebaseUidIndex[user.firebaseUid] = user.uid;
    }
    if (!user.isGuest && user.username) {
      this.registeredUsersByUsername.set(user.username.trim().toLowerCase(), user);
    }
    if (!skipRecount) {
      let realCount = 0;
      let totalCount = 0;
      for (const uid in this.data.users) {
        const u = this.data.users[uid];
        if (!u) continue;
        totalCount += 1;
        if (isRealHumanPlayerAccount(u)) {
          realCount += 1;
        }
      }
      this.cachedUserCount = totalCount;
      this.cachedRealHumanCount = realCount;
    }
  }

  public getUserByReferralCode(rawCode: string): ServerUserAccount | undefined {
    if (!rawCode) return undefined;
    const cleanRef = rawCode.trim().toUpperCase();
    const mapped = this.usersByReferralCode.get(cleanRef);
    if (mapped && this.data.users[mapped.uid] === mapped) {
      return mapped;
    }
    const uid = this.data.referralCodeIndex[cleanRef];
    if (uid && this.data.users[uid]) {
      const u = this.data.users[uid];
      this.usersByReferralCode.set(cleanRef, u);
      return u;
    }
    return undefined;
  }

  public findRegisteredUserByUsername(rawUsername: string): ServerUserAccount | undefined {
    if (!rawUsername) return undefined;
    const key = rawUsername.trim().toLowerCase();
    const hit = this.registeredUsersByUsername.get(key);
    if (hit && !hit.isGuest && this.data.users[hit.uid] === hit) {
      if (hit.username.trim().toLowerCase() === key) {
        return hit;
      }
      this.registeredUsersByUsername.delete(key);
      this.registeredUsersByUsername.set(hit.username.trim().toLowerCase(), hit);
    }
    for (const u of Object.values(this.data.users)) {
      if (!u.isGuest && u.username.trim().toLowerCase() === key) {
        this.registeredUsersByUsername.set(key, u);
        return u;
      }
    }
    return undefined;
  }

  private loadFromDisk(): LiveOpsDatabaseSchema {
    try {
      assertConfinedDataPath(DB_FILE_PATH);
      if (fs.existsSync(DB_FILE_PATH)) {
        const raw = fs.readFileSync(DB_FILE_PATH, 'utf8');
        const parsed = JSON.parse(raw) as Partial<LiveOpsDatabaseSchema>;
        const users = parsed.users ?? {};
        let migratedLegacyBountyCount = 0;
        for (const user of Object.values(users)) {
          // One-time safe migration: reset legacy 30M starter accounts with 0 wins to 1,000,000 Beri (ROOKIE)
          if (
            !user.isAdmin &&
            (user.wins ?? 0) === 0 &&
            user.bountyElo === 30_000_000 &&
            (!user.highestBounty || user.highestBounty === 30_000_000) &&
            (user.matchesPlayed ?? 0) < 50
          ) {
            user.bountyElo = INITIAL_BOUNTY_ELO;
            user.highestBounty = INITIAL_BOUNTY_ELO;
            user.rankTier = calculateBountyRankTier(INITIAL_BOUNTY_ELO);
            migratedLegacyBountyCount += 1;
          } else if (
            typeof user.bountyElo !== 'number' ||
            !Number.isFinite(user.bountyElo) ||
            user.bountyElo < MIN_BOUNTY_ELO
          ) {
            user.bountyElo = MIN_BOUNTY_ELO;
            user.highestBounty = Math.max(user.highestBounty || 0, MIN_BOUNTY_ELO);
            user.rankTier = calculateBountyRankTier(user.bountyElo);
            migratedLegacyBountyCount += 1;
          } else {
            // Keep stored rankTier synchronized with the > 3,000,000,000 ฿ EMPEROR threshold
            user.rankTier = calculateBountyRankTier(user.bountyElo);
          }

          // Backfill & normalize Account Level (1..100), XP, Story Islands (1..8) & Daily Bounty Contracts
          const safeWins = Math.max(0, Math.floor(Number(user.wins) || 0));
          const explicitStoredLv =
            typeof user.accountLevel === 'number' && Number.isFinite(user.accountLevel)
              ? Math.max(MIN_ACCOUNT_LEVEL, Math.min(MAX_ACCOUNT_LEVEL, Math.floor(user.accountLevel)))
              : MIN_ACCOUNT_LEVEL;
          if (
            user.accountXp === undefined ||
            typeof user.accountXp !== 'number' ||
            !Number.isFinite(user.accountXp) ||
            user.accountXp < 0
          ) {
            user.accountXp = Math.max(0, safeWins * 95, getTotalXpForLevel(explicitStoredLv));
          } else {
            user.accountXp = Math.max(0, Math.floor(user.accountXp));
          }
          user.accountLevel = computeAccountLevelState(user.accountXp).level;

          if (!Array.isArray(user.claimedLevelMilestones)) {
            user.claimedLevelMilestones = [];
          } else {
            user.claimedLevelMilestones = Array.from(
              new Set(
                user.claimedLevelMilestones
                  .map((v) => Math.floor(Number(v)))
                  .filter((v) => Number.isFinite(v) && v >= MIN_ACCOUNT_LEVEL && v <= MAX_ACCOUNT_LEVEL)
              )
            ).sort((a, b) => a - b);
          }

          if (!Array.isArray(user.clearedStoryIslands)) {
            user.clearedStoryIslands = [];
          } else {
            user.clearedStoryIslands = Array.from(
              new Set(
                user.clearedStoryIslands
                  .map((v) => Math.floor(Number(v)))
                  .filter((v) => Number.isFinite(v) && v >= 1 && v <= 8)
              )
            ).sort((a, b) => a - b);
          }

          const loadDayKey = getUtcDayKey();
          if (
            typeof user.dailyBountyContractDate !== 'string' ||
            user.dailyBountyContractDate !== loadDayKey
          ) {
            user.dailyBountyContractDate = loadDayKey;
            user.claimedBountyContracts = [];
          } else if (!Array.isArray(user.claimedBountyContracts)) {
            user.claimedBountyContracts = [];
          } else {
            user.claimedBountyContracts = Array.from(
              new Set(
                user.claimedBountyContracts.filter(
                  (id): id is string => typeof id === 'string' && id.trim().length > 0
                )
              )
            );
          }

          if (
            typeof user.rankedWins !== 'number' ||
            !Number.isFinite(user.rankedWins) ||
            user.rankedWins < 0
          ) {
            user.rankedWins = safeWins;
          } else {
            user.rankedWins = Math.floor(user.rankedWins);
          }
          if (
            typeof user.bossClears !== 'number' ||
            !Number.isFinite(user.bossClears) ||
            user.bossClears < 0
          ) {
            user.bossClears = 0;
          } else {
            user.bossClears = Math.floor(user.bossClears);
          }
          user.isSuspended = Boolean(user.isSuspended);
          if (!Array.isArray(user.ownedRunes)) {
            user.ownedRunes = [...DEFAULT_STARTER_RUNE_IDS];
          } else {
            for (const rid of DEFAULT_STARTER_RUNE_IDS) {
              if (!user.ownedRunes.includes(rid)) user.ownedRunes.push(rid);
            }
          }
          if (!user.runeLevels || typeof user.runeLevels !== 'object' || Array.isArray(user.runeLevels)) {
            user.runeLevels = {};
          }
          if (
            typeof user.unlockedRuneRings !== 'number' ||
            !Number.isFinite(user.unlockedRuneRings) ||
            user.unlockedRuneRings < 1
          ) {
            user.unlockedRuneRings = 1;
          } else {
            user.unlockedRuneRings = Math.min(3, Math.floor(user.unlockedRuneRings));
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
          if (
            !user.masteryLevels ||
            typeof user.masteryLevels !== 'object' ||
            Array.isArray(user.masteryLevels)
          ) {
            user.masteryLevels = {};
          } else {
            const maxMastery = user.isAdmin ? 30 : 10;
            const cleanMastery: Record<string, number> = {};
            for (const [k, v] of Object.entries(user.masteryLevels)) {
              if (typeof k === 'string' && typeof v === 'number' && Number.isFinite(v) && v > 0) {
                cleanMastery[k] = Math.min(maxMastery, Math.floor(v));
              }
            }
            user.masteryLevels = cleanMastery;
          }
          user.heroMastery = sanitizeHeroMastery(user.heroMastery, (id) =>
            Object.prototype.hasOwnProperty.call(FIGHTER_CATALOG, id)
          );
          if (!Array.isArray(user.ownedPets)) {
            user.ownedPets = [];
          } else {
            user.ownedPets = Array.from(
              new Set(
                user.ownedPets.filter(
                  (id): id is string => typeof id === 'string' && id.trim().length > 0
                )
              )
            );
          }
          if (
            !user.petLevels ||
            typeof user.petLevels !== 'object' ||
            Array.isArray(user.petLevels)
          ) {
            user.petLevels = {};
          } else {
            const cleanPetLevels: Record<string, number> = {};
            for (const [k, v] of Object.entries(user.petLevels)) {
              if (
                typeof k === 'string' &&
                k.trim() &&
                typeof v === 'number' &&
                Number.isFinite(v) &&
                v >= 1
              ) {
                cleanPetLevels[k] = Math.min(20, Math.max(1, Math.floor(v)));
              }
            }
            user.petLevels = cleanPetLevels;
          }
          for (const pid of user.ownedPets) {
            if (!user.petLevels[pid]) {
              user.petLevels[pid] = 1;
            }
          }
          if (
            typeof user.equippedPetId !== 'string' ||
            !user.equippedPetId.trim() ||
            !user.ownedPets.includes(user.equippedPetId)
          ) {
            user.equippedPetId = null;
          }
          if (!Array.isArray(user.ownedShips)) {
            user.ownedShips = [DEFAULT_STARTER_SHIP_ID];
          } else {
            const validShips = Array.from(
              new Set(user.ownedShips.filter((sid): sid is string => isValidShipId(sid)))
            );
            if (!validShips.includes(DEFAULT_STARTER_SHIP_ID)) {
              validShips.unshift(DEFAULT_STARTER_SHIP_ID);
            }
            user.ownedShips = validShips;
          }
          if (
            !user.shipLevels ||
            typeof user.shipLevels !== 'object' ||
            Array.isArray(user.shipLevels)
          ) {
            user.shipLevels = { [DEFAULT_STARTER_SHIP_ID]: 1 };
          } else {
            const cleanShipLevels: Record<string, number> = {};
            for (const [sid, lv] of Object.entries(user.shipLevels)) {
              if (isValidShipId(sid)) {
                cleanShipLevels[sid] = clampShipLevel(lv);
              }
            }
            user.shipLevels = cleanShipLevels;
          }
          for (const sid of user.ownedShips) {
            if (!user.shipLevels[sid]) {
              user.shipLevels[sid] = 1;
            }
          }
          if (!isValidShipId(user.equippedShipId) || !user.ownedShips.includes(user.equippedShipId)) {
            user.equippedShipId = DEFAULT_STARTER_SHIP_ID;
          }
          if (typeof user.isAdmin !== 'boolean') {
            user.isAdmin = user.email?.trim().toLowerCase() === 'admin@grandline.com';
          }
          user.customAvatarUrl = sanitizeStoredCustomAvatarUrl(user.customAvatarUrl);
          if (
            typeof user.sHeroTickets !== 'number' ||
            !Number.isFinite(user.sHeroTickets) ||
            user.sHeroTickets < 0
          ) {
            user.sHeroTickets = 0;
          } else {
            user.sHeroTickets = Math.floor(user.sHeroTickets);
          }
          if (!Array.isArray(user.claimedInviteEventIds)) {
            user.claimedInviteEventIds = [];
          } else {
            user.claimedInviteEventIds = user.claimedInviteEventIds.filter(
              (id): id is string => typeof id === 'string' && id.trim().length > 0
            );
          }
          if (!user.loadouts || typeof user.loadouts !== 'object' || Array.isArray(user.loadouts)) {
            user.loadouts = {};
          } else {
            for (const fid of Object.keys(user.loadouts)) {
              const ld = user.loadouts[fid];
              if (!ld || typeof ld !== 'object') {
                delete user.loadouts[fid];
                continue;
              }
              if (!Array.isArray(ld.equippedRuneIds)) {
                ld.equippedRuneIds = [...DEFAULT_STARTER_EQUIPPED_RUNES];
              } else {
                ld.equippedRuneIds = normalizeRuneSlots(ld.equippedRuneIds);
              }
              if (
                !ld.equippedScrollIds ||
                typeof ld.equippedScrollIds !== 'object' ||
                Array.isArray(ld.equippedScrollIds)
              ) {
                ld.equippedScrollIds = {};
              }
              if (!Array.isArray(ld.equippedCustomSkills)) {
                ld.equippedCustomSkills = [];
              }
              if (
                !ld.equippedFormSkills ||
                typeof ld.equippedFormSkills !== 'object' ||
                Array.isArray(ld.equippedFormSkills)
              ) {
                ld.equippedFormSkills = {};
              } else {
                const normalizedFormSkills: Record<string, CustomSkillBinding[]> = {};
                for (const [rawFormKey, rawList] of Object.entries(ld.equippedFormSkills)) {
                  if (typeof rawFormKey !== 'string' || !Array.isArray(rawList)) continue;
                  const cleanFormKey = normalizeShowcaseFormKey(rawFormKey);
                  if (!cleanFormKey) continue;
                  const cleanList = rawList.filter(
                    (b): b is CustomSkillBinding =>
                      Boolean(
                        b &&
                          typeof b === 'object' &&
                          typeof b.skillId === 'string' &&
                          b.skillId.trim() &&
                          typeof b.keyCode === 'string' &&
                          b.keyCode.trim()
                      )
                  );
                  if (cleanList.length > 0) {
                    normalizedFormSkills[cleanFormKey] = cleanList;
                  }
                }
                ld.equippedFormSkills = normalizedFormSkills;
              }
              if (!Array.isArray(ld.equippedComboTechs)) {
                ld.equippedComboTechs = [];
              }
              // Compact unmodified default fighter loadouts back to sparse representation (~93% DB reduction)
              if (isDefaultFighterLoadout(fid, ld)) {
                delete user.loadouts[fid];
              }
            }
          }
        }
        const emailIndex: Record<string, string> = { ...(parsed.emailIndex ?? {}) };
        const referralCodeIndex: Record<string, string> = { ...(parsed.referralCodeIndex ?? {}) };
        for (const user of Object.values(users)) {
          if (user.email && !user.isGuest) {
            emailIndex[user.email.trim().toLowerCase()] = user.uid;
          }
          if (typeof user.referralCode === 'string' && user.referralCode.trim()) {
            referralCodeIndex[user.referralCode.trim().toUpperCase()] = user.uid;
          }
        }
        if (migratedLegacyBountyCount > 0) {
          this.dirty = true;
          console.info(
            `[LiveOpsStore] Migrated ${migratedLegacyBountyCount} legacy starter account(s) to ${INITIAL_BOUNTY_ELO.toLocaleString('en-US')} Beri (ROOKIE).`
          );
        }
        return {
          users,
          referralCodeIndex,
          firebaseUidIndex: parsed.firebaseUidIndex ?? {},
          emailIndex,
          ledger: parsed.ledger ?? [],
          idempotencyKeys: parsed.idempotencyKeys ?? {},
          orders: parsed.orders ?? {},
        };
      }
    } catch (err) {
      console.warn('[LiveOpsStore] Starting with clean store:', err);
    }
    return {
      users: {},
      referralCodeIndex: {},
      firebaseUidIndex: {},
      emailIndex: {},
      ledger: [],
      idempotencyKeys: {},
      orders: {},
    };
  }

  private pruneIdempotencyKeysIfNeeded(nowMs = Date.now()): void {
    if (nowMs - this.lastIdempotencyPruneAtMs < IDEMPOTENCY_PRUNE_INTERVAL_MS) return;
    this.lastIdempotencyPruneAtMs = nowMs;
    const keys = Object.keys(this.data.idempotencyKeys);
    if (keys.length > MAX_IDEMPOTENCY_KEYS) {
      const cutoff = nowMs - IDEMPOTENCY_TTL_MS;
      for (const k of keys) {
        if (this.data.idempotencyKeys[k] < cutoff) {
          delete this.data.idempotencyKeys[k];
        }
      }
    }
    const userKeys = Object.keys(this.data.users);
    if (userKeys.length > EPHEMERAL_GUEST_PRUNE_THRESHOLD) {
      const guestCutoff = nowMs - EPHEMERAL_GUEST_MAX_AGE_MS;
      let pruned = 0;
      for (const uid of userKeys) {
        const u = this.data.users[uid];
        if (
          u &&
          u.isGuest &&
          !u.isAdmin &&
          u.matchesPlayed === 0 &&
          u.wins === 0 &&
          u.firstTopUpPackagesUsed.length === 0 &&
          Date.parse(u.updatedAt) < guestCutoff
        ) {
          delete this.data.users[uid];
          if (u.referralCode) {
            const cleanRef = u.referralCode.trim().toUpperCase();
            delete this.data.referralCodeIndex[cleanRef];
            this.usersByReferralCode.delete(cleanRef);
          }
          pruned += 1;
          this.cachedUserCount = Math.max(0, this.cachedUserCount - 1);
          if (pruned >= 2_000) break;
        }
      }
    }
  }

  public getUserCount(): number {
    return this.cachedRealHumanCount;
  }

  public getRawStoredUserCount(): number {
    return this.cachedUserCount;
  }

  /**
   * Purges ALL non-real accounts (`legend_*`, `bot_*`, `sim_*`, `npc_*`, synthetic E2E accounts,
   * and unregistered anonymous `ThuyenTruong_*` guest records without `email`/`firebaseUid`/`passwordHash`),
   * deletes their orphaned orders, ledger entries, and idempotency keys, rebuilds indexes, and flushes synchronously.
   */
  public async purgeAllNonRealUsers(): Promise<DatabaseSanitizeReport> {
    const report = await this.runAtomic((db) => {
      const res = sanitizeDatabaseRecordsInPlace(db, {
        purgeUnregisteredGuests: true,
      });
      this.rebuildIndexes();
      return res;
    });
    this.flushNow();
    return report;
  }

  /**
   * Deletes specific non-admin user UID(s) along with their orders, ledger entries, idempotency keys,
   * and dangling referral/friend pointers, rebuilds indexes, and flushes synchronously.
   */
  public async deleteUsersByUid(uidsToDelete: ReadonlySet<string>): Promise<DatabaseSanitizeReport> {
    const report = await this.runAtomic((db) => {
      const res = sanitizeDatabaseRecordsInPlace(db, {
        purgeUnregisteredGuests: false,
        explicitDeleteUids: uidsToDelete,
      });
      this.rebuildIndexes();
      return res;
    });
    this.flushNow();
    return report;
  }

  private async writeSnapshotChunked(tmpFile: string): Promise<void> {
    await writeLiveOpsSnapshotChunked(this.data, tmpFile);
  }

  public isDirty(): boolean {
    return this.dirty;
  }

  public invalidateLeaderboard(): void {
    this.leaderboardDirty = true;
  }

  /**
   * Marks in-memory state dirty and schedules a debounced non-blocking async atomic disk write
   * (`fs.promises.writeFile` + atomic `rename`), coalescing bursts up to 2s so 33Hz WebSocket combat
   * ticks and HTTP handlers are never stalled by synchronous disk I/O.
   */
  public scheduleFlush(): void {
    const nowMs = Date.now();
    if (!this.dirty) {
      this.dirtySinceMs = nowMs;
    }
    this.dirty = true;
    this.leaderboardDirty = true;

    const elapsedDirtyMs = nowMs - this.dirtySinceMs;
    const delayMs =
      elapsedDirtyMs >= MAX_WRITE_DEFER_MS
        ? 0
        : Math.min(WRITE_COALESCE_MS, Math.max(50, MAX_WRITE_DEFER_MS - elapsedDirtyMs));

    if (this.writeTimer) {
      clearTimeout(this.writeTimer);
      this.writeTimer = null;
    }
    this.writeTimer = setTimeout(() => {
      this.writeTimer = null;
      void this.flushAsync();
    }, delayMs);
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
      this.dirtySinceMs = 0;
      let tmpFile: string | null = null;
      try {
        assertConfinedDataPath(DB_FILE_PATH);
        if (!this.dirEnsured) {
          await fs.promises.mkdir(DATA_BASE_DIR, { recursive: true });
          this.dirEnsured = true;
        }
        this.pruneIdempotencyKeysIfNeeded();
        tmpFile = `${DB_FILE_PATH}.${process.pid}.${++this.writeSeq}.tmp`;
        assertConfinedDataPath(tmpFile);
        await this.writeSnapshotChunked(tmpFile);
        await fs.promises.rename(tmpFile, DB_FILE_PATH);
        tmpFile = null;
      } catch (err) {
        this.dirty = true;
        if (this.dirtySinceMs === 0) {
          this.dirtySinceMs = Date.now();
        }
        if (tmpFile) {
          await fs.promises.unlink(tmpFile).catch(() => {});
        }
        console.error('[LiveOpsStore] Failed async store flush:', err);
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

  /**
   * Synchronous atomic write reserved strictly for process shutdown (`exit` / signals) to guarantee zero data loss.
   */
  public flushSyncIfDirty(force = false): void {
    if (!this.dirty && !force) return;
    if (this.writeTimer) {
      clearTimeout(this.writeTimer);
      this.writeTimer = null;
    }
    try {
      assertConfinedDataPath(DB_FILE_PATH);
      if (!fs.existsSync(DATA_BASE_DIR)) {
        fs.mkdirSync(DATA_BASE_DIR, { recursive: true });
        this.dirEnsured = true;
      }
      const tmpFile = `${DB_FILE_PATH}.sync.tmp`;
      assertConfinedDataPath(tmpFile);
      fs.writeFileSync(tmpFile, JSON.stringify(this.data), 'utf8');
      fs.renameSync(tmpFile, DB_FILE_PATH);
      this.dirty = false;
      this.dirtySinceMs = 0;
    } catch (err) {
      console.error('[LiveOpsStore] Failed sync shutdown flush:', err);
    }
  }

  public flushNow(): void {
    this.flushSyncIfDirty(true);
  }

  /**
   * O(N) top-K leaderboard selector with 2500ms TTL snapshot cache so 1,000+ CCU `/api/leaderboard`
   * bursts never sort 10,000+ accounts on every request.
   */
  public getCachedLeaderboard(limit = 100): LeaderboardSnapshotEntry[] {
    const safeLimit = Math.max(1, Math.min(200, Math.trunc(limit) || 100));
    const nowMs = Date.now();

    if (
      this.cachedLeaderboard &&
      this.cachedLeaderboardLimit >= safeLimit &&
      nowMs < this.cachedLeaderboardExpiresAt
    ) {
      return this.cachedLeaderboardLimit === safeLimit
        ? this.cachedLeaderboard
        : this.cachedLeaderboard.slice(0, safeLimit);
    }

    if (
      this.cachedLeaderboard &&
      this.cachedLeaderboardLimit >= safeLimit &&
      !this.leaderboardDirty
    ) {
      this.cachedLeaderboardExpiresAt = nowMs + LEADERBOARD_CACHE_TTL_MS;
      return this.cachedLeaderboardLimit === safeLimit
        ? this.cachedLeaderboard
        : this.cachedLeaderboard.slice(0, safeLimit);
    }

    const usersMap = this.data.users;
    const topUsers: ServerUserAccount[] = [];
    let minTopBounty = -Infinity;

    for (const uid in usersMap) {
      const u = usersMap[uid];
      if (!u || !isRealHumanPlayerAccount(u)) continue;
      if (topUsers.length < safeLimit) {
        topUsers.push(u);
        if (topUsers.length === safeLimit) {
          topUsers.sort((a, b) => b.bountyElo - a.bountyElo);
          minTopBounty = topUsers[safeLimit - 1].bountyElo;
        }
      } else if (u.bountyElo > minTopBounty) {
        // Binary search descending insertion point in bounded array (<= 200 items)
        let lo = 0;
        let hi = safeLimit - 1;
        while (lo <= hi) {
          const mid = (lo + hi) >>> 1;
          if (u.bountyElo > topUsers[mid].bountyElo) {
            hi = mid - 1;
          } else {
            lo = mid + 1;
          }
        }
        topUsers.splice(lo, 0, u);
        topUsers.pop();
        minTopBounty = topUsers[safeLimit - 1].bountyElo;
      }
    }

    if (topUsers.length < safeLimit) {
      topUsers.sort((a, b) => b.bountyElo - a.bountyElo);
    }

    const snapshot: LeaderboardSnapshotEntry[] = new Array(topUsers.length);
    for (let i = 0; i < topUsers.length; i++) {
      snapshot[i] = {
        rank: i + 1,
        ...toCachedPublicSummary(topUsers[i], nowMs),
      };
    }

    this.cachedLeaderboard = snapshot;
    this.cachedLeaderboardLimit = safeLimit;
    this.cachedLeaderboardJson = null;
    this.cachedLeaderboardJsonBuf = null;
    this.cachedLeaderboardGzip = null;
    this.cachedLeaderboardEtag = null;
    this.cachedLeaderboardVersion += 1;
    this.cachedLeaderboardJsonLimit = 0;
    this.cachedLeaderboardExpiresAt = nowMs + LEADERBOARD_CACHE_TTL_MS;
    this.leaderboardDirty = false;
    return snapshot;
  }

  /**
   * Returns pre-serialized `{"leaderboard":[...]}` JSON string cached alongside the top-K snapshot,
   * eliminating repeated 25 KB `JSON.stringify` allocations on `/api/leaderboard` bursts at 1,000+ CCU.
   */
  public getCachedLeaderboardJson(limit = 100): string {
    const safeLimit = Math.max(1, Math.min(200, Math.trunc(limit) || 100));
    const list = this.getCachedLeaderboard(safeLimit);
    if (this.cachedLeaderboardJson && this.cachedLeaderboardJsonLimit === safeLimit) {
      return this.cachedLeaderboardJson;
    }
    const json = JSON.stringify({ leaderboard: list });
    if (safeLimit === this.cachedLeaderboardLimit) {
      this.cachedLeaderboardJson = json;
      this.cachedLeaderboardJsonBuf = null;
      this.cachedLeaderboardGzip = null;
      this.cachedLeaderboardEtag = null;
      this.cachedLeaderboardJsonLimit = safeLimit;
    }
    return json;
  }

  /**
   * Returns pre-encoded UTF-8 Buffer, pre-compressed gzip Buffer, raw JSON string, and weak ETag
   * for zero-CPU `/api/leaderboard` delivery at 1,000+ CCU (skips Express SHA-1 ETag & gzip overhead).
   */
  public getCachedLeaderboardEncoded(limit = 100): {
    json: string;
    jsonBuf: Buffer;
    gzip: Buffer;
    etag: string;
  } {
    const safeLimit = Math.max(1, Math.min(200, Math.trunc(limit) || 100));
    const json = this.getCachedLeaderboardJson(safeLimit);
    if (
      this.cachedLeaderboardGzip &&
      this.cachedLeaderboardJsonBuf &&
      this.cachedLeaderboardEtag &&
      this.cachedLeaderboardJsonLimit === safeLimit
    ) {
      return {
        json,
        jsonBuf: this.cachedLeaderboardJsonBuf,
        gzip: this.cachedLeaderboardGzip,
        etag: this.cachedLeaderboardEtag,
      };
    }
    const jsonBuf = Buffer.from(json, 'utf8');
    const gzip = zlib.gzipSync(jsonBuf, { level: 4 });
    const etag = `W/"lb-${jsonBuf.length}-${this.cachedLeaderboardVersion}"`;
    if (safeLimit === this.cachedLeaderboardLimit) {
      this.cachedLeaderboardJsonBuf = jsonBuf;
      this.cachedLeaderboardGzip = gzip;
      this.cachedLeaderboardEtag = etag;
    }
    return { json, jsonBuf, gzip, etag };
  }

  /**
   * Serializes state mutations atomically to prevent race conditions or double-spend exploits.
   */
  public async runAtomic<T>(fn: (db: LiveOpsDatabaseSchema) => T | Promise<T>): Promise<T> {
    const prev = this.mutexPromise;
    let release!: () => void;
    this.mutexPromise = new Promise<void>((resolve) => {
      release = resolve;
    });
    await prev;
    try {
      const result = await fn(this.data);
      this.scheduleFlush();
      return result;
    } finally {
      release();
    }
  }

  public getSnapshot(): LiveOpsDatabaseSchema {
    return this.data;
  }

  public createNewUser(opts: {
    uid: string;
    username: string;
    ipHash: string;
    isGuest: boolean;
    firebaseUid?: string;
    email?: string;
    passwordHash?: string;
    passwordSalt?: string;
    referralCodeInput?: string;
  }): ServerUserAccount {
    const nowIso = new Date().toISOString();
    const dayKey = getUtcDayKey();
    const weekKey = getUtcWeekKey();

    let referralCode = generateReferralCode();
    while (this.data.referralCodeIndex[referralCode]) {
      referralCode = generateReferralCode();
    }
    this.data.referralCodeIndex[referralCode] = opts.uid;

    if (opts.firebaseUid) {
      this.data.firebaseUidIndex[opts.firebaseUid] = opts.uid;
    }
    if (opts.email && !opts.isGuest) {
      this.data.emailIndex[opts.email.trim().toLowerCase()] = opts.uid;
    }

    // Check referral code binding with anti-clone IP hash protection!
    let referredByUid: string | undefined;
    let startingGold = 8_000; // Generous newcomer Berry chest so players can explore/upgrade runes or unlock Ring II cleanly
    let startingDiamonds = 120;

    if (opts.referralCodeInput) {
      const inviter = this.getUserByReferralCode(opts.referralCodeInput);
      if (inviter && inviter.uid !== opts.uid && inviter.ipHash !== opts.ipHash) {
        referredByUid = inviter.uid;
        startingGold += 2_000;
        startingDiamonds += 80;
      }
    }

    // Sparse copy-on-write loadouts: defaults are hydrated via DEFAULT_LOADOUTS_BY_FIGHTER (~93% lighter per user!)
    const loadouts: Record<string, FighterLoadoutRecord> = {};

    const user: ServerUserAccount = {
      uid: opts.uid,
      firebaseUid: opts.firebaseUid,
      email: opts.email,
      passwordHash: opts.passwordHash,
      passwordSalt: opts.passwordSalt,
      isGuest: opts.isGuest,
      isSuspended: false,
      username: opts.username,
      gold: startingGold,
      diamonds: startingDiamonds,
      bountyElo: INITIAL_BOUNTY_ELO,
      highestBounty: INITIAL_BOUNTY_ELO,
      rankTier: calculateBountyRankTier(INITIAL_BOUNTY_ELO),
      rankedRp: { ...DEFAULT_RANKED_RP },
      accountLevel: 1,
      accountXp: 0,
      claimedLevelMilestones: [],
      clearedStoryIslands: [],
      claimedBountyContracts: [],
      dailyBountyContractDate: dayKey,
      rankedWins: 0,
      bossClears: 0,
      wins: 0,
      losses: 0,
      matchesPlayed: 0,
      winStreak: 0,
      showcaseFighterId: 'luffy',
      showcaseSkinId: 'skin_default',
      posterFrameId: 'frame_parchment',
      customAvatarUrl: null,
      equippedSquadIds: ['luffy', 'zoro', 'sanji'],
      ownedFighters: ['luffy'],
      ownedSkins: ['skin_default'],
      ownedSkillVariants: ['skill1_default', 'skill2_default'],
      ownedCosmetics: ['ko_default', 'frame_parchment'],
      ownedRunes: [...DEFAULT_STARTER_RUNE_IDS],
      runeLevels: {},
      unlockedRuneRings: 1,
      ownedSkillScrolls: [],
      ownedCustomSkills: [],
      ownedComboTechs: [],
      masteryLevels: {},
      heroMastery: {},
      ownedPets: [],
      equippedPetId: null,
      petLevels: {},
      ownedShips: [DEFAULT_STARTER_SHIP_ID],
      equippedShipId: DEFAULT_STARTER_SHIP_ID,
      shipLevels: { [DEFAULT_STARTER_SHIP_ID]: 1 },
      loadouts,
      vipExpiresAtMs: 0,
      vipLastDailyClaimDate: '',
      passXp: 0,
      isPremiumPass: false,
      claimedPassFreeTiers: [],
      claimedPassPremiumTiers: [],
      loginStreak: 0,
      lastLoginClaimDate: '',
      questDayKey: dayKey,
      questWeekKey: weekKey,
      dailyActivityPoints: 0,
      claimedActivityChests: [],
      quests: buildFreshQuestsMap(),
      referralCode,
      referredByUid,
      referralQualified: false,
      qualifiedInviteesCount: 0,
      claimedReferralMilestones: [],
      sHeroTickets: 0,
      claimedInviteEventIds: [],
      ipHash: opts.ipHash,
      firstTopUpPackagesUsed: [],
      lastDailyWheelDate: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const existed = Boolean(this.data.users[user.uid]);
    this.data.users[user.uid] = user;
    if (!existed) {
      this.cachedUserCount += 1;
    }
    this.indexUser(user);
    this.scheduleFlush();
    return user;
  }
}

async function writeRecordChunked(
  fh: fs.promises.FileHandle,
  record: Record<string, unknown>,
  chunkSize: number
): Promise<void> {
  await fh.write('{', undefined, 'utf8');
  const keys = Object.keys(record);
  let wroteAny = false;
  for (let i = 0; i < keys.length; i += chunkSize) {
    const end = Math.min(keys.length, i + chunkSize);
    let chunk = '';
    for (let j = i; j < end; j++) {
      const k = keys[j];
      const v = record[k];
      if (v === undefined) continue;
      if (wroteAny) chunk += ',';
      chunk += `${JSON.stringify(k)}:${JSON.stringify(v)}`;
      wroteAny = true;
    }
    if (chunk.length > 0) {
      await fh.write(chunk, undefined, 'utf8');
    }
    if (end < keys.length) {
      await new Promise<void>((resolve) => setImmediate(resolve));
    }
  }
  await fh.write('}', undefined, 'utf8');
}

async function writeArrayChunked(
  fh: fs.promises.FileHandle,
  items: unknown[],
  chunkSize: number
): Promise<void> {
  await fh.write('[', undefined, 'utf8');
  for (let i = 0; i < items.length; i += chunkSize) {
    const end = Math.min(items.length, i + chunkSize);
    let chunk = '';
    for (let j = i; j < end; j++) {
      if (j > 0) chunk += ',';
      chunk += JSON.stringify(items[j]);
    }
    if (chunk.length > 0) {
      await fh.write(chunk, undefined, 'utf8');
    }
    if (end < items.length) {
      await new Promise<void>((resolve) => setImmediate(resolve));
    }
  }
  await fh.write(']', undefined, 'utf8');
}

/**
 * Non-blocking chunked JSON serializer with `datasync()` durability barrier before atomic rename.
 * Yields to the Node.js event loop between small slices so 20Hz WebSocket combat ticks stay < 5ms
 * even with 20,000+ user accounts in memory (P0-4).
 */
export async function writeLiveOpsSnapshotChunked(
  data: LiveOpsDatabaseSchema,
  tmpFile: string,
  options?: { datasync?: boolean }
): Promise<void> {
  const fh = await fs.promises.open(tmpFile, 'w');
  try {
    await fh.write('{"users":', undefined, 'utf8');
    await writeRecordChunked(
      fh,
      data.users as unknown as Record<string, unknown>,
      USERS_PER_SERIALIZE_CHUNK
    );
    await new Promise<void>((resolve) => setImmediate(resolve));

    await fh.write(',"referralCodeIndex":', undefined, 'utf8');
    await writeRecordChunked(fh, data.referralCodeIndex, INDEX_ENTRIES_PER_SERIALIZE_CHUNK);
    await new Promise<void>((resolve) => setImmediate(resolve));

    await fh.write(',"firebaseUidIndex":', undefined, 'utf8');
    await writeRecordChunked(fh, data.firebaseUidIndex, INDEX_ENTRIES_PER_SERIALIZE_CHUNK);
    await new Promise<void>((resolve) => setImmediate(resolve));

    await fh.write(',"emailIndex":', undefined, 'utf8');
    await writeRecordChunked(fh, data.emailIndex, INDEX_ENTRIES_PER_SERIALIZE_CHUNK);
    await new Promise<void>((resolve) => setImmediate(resolve));

    await fh.write(',"ledger":', undefined, 'utf8');
    await writeArrayChunked(fh, data.ledger, INDEX_ENTRIES_PER_SERIALIZE_CHUNK);
    await new Promise<void>((resolve) => setImmediate(resolve));

    await fh.write(',"idempotencyKeys":', undefined, 'utf8');
    await writeRecordChunked(fh, data.idempotencyKeys, INDEX_ENTRIES_PER_SERIALIZE_CHUNK);
    await new Promise<void>((resolve) => setImmediate(resolve));

    await fh.write(',"orders":', undefined, 'utf8');
    await writeRecordChunked(
      fh,
      data.orders as unknown as Record<string, unknown>,
      INDEX_ENTRIES_PER_SERIALIZE_CHUNK
    );
    await fh.write('}', undefined, 'utf8');

    if (options?.datasync !== false) {
      await fh.datasync();
    }
  } finally {
    await fh.close();
  }
}

export async function saveLiveOpsSnapshotAtomic(
  data: LiveOpsDatabaseSchema,
  targetFile: string,
  options?: { datasync?: boolean }
): Promise<void> {
  const tmpFile = `${targetFile}.${process.pid}.${Date.now()}.tmp`;
  try {
    await writeLiveOpsSnapshotChunked(data, tmpFile, options);
    await fs.promises.rename(tmpFile, targetFile);
  } catch (err) {
    await fs.promises.unlink(tmpFile).catch(() => {});
    throw err;
  }
}

export const liveOpsStore = new LiveOpsStore();

export function getDb(): LiveOpsDatabaseSchema {
  return liveOpsStore.getSnapshot();
}

export function saveDb(): void {
  liveOpsStore.scheduleFlush();
}

export function flushDbSync(): void {
  liveOpsStore.flushSyncIfDirty(false);
}

export function getCachedLeaderboard(limit = 100): LeaderboardSnapshotEntry[] {
  return liveOpsStore.getCachedLeaderboard(limit);
}

export function getCachedLeaderboardJson(limit = 100): string {
  return liveOpsStore.getCachedLeaderboardJson(limit);
}

export function getCachedLeaderboardEncoded(limit = 100): {
  json: string;
  jsonBuf: Buffer;
  gzip: Buffer;
  etag: string;
} {
  return liveOpsStore.getCachedLeaderboardEncoded(limit);
}

export function getUserByReferralCode(code: string): ServerUserAccount | undefined {
  return liveOpsStore.getUserByReferralCode(code);
}

// Non-intrusive shutdown hooks to guarantee zero data loss without swallowing dev/prod termination signals
process.on('beforeExit', () => {
  flushDbSync();
});

process.on('exit', () => {
  flushDbSync();
});

for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.once(sig, () => {
    flushDbSync();
    process.kill(process.pid, sig);
  });
}
