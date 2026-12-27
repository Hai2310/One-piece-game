import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  ALL_FIGHTER_IDS,
  FIGHTER_CATALOG,
  resolvePlayerVipStatus,
  VIP_MONTHLY_CONFIG,
  type FighterId,
} from '../../shared/economyCatalog.ts';
import {
  isAvatarFrameUnlocked,
  isProfileBannerUnlocked,
  resolveAvatarFrameDefinition,
  resolveProfileBannerTheme,
  sanitizeProfileBio,
} from '../../shared/profileCustomization.ts';
import {
  calculateBountyRankTier,
  INITIAL_BOUNTY_ELO,
  type BountyRankTier,
} from '../../shared/combatConstants.ts';
import {
  computeAccountLevelState,
  getTotalXpForLevel,
  MAX_ACCOUNT_LEVEL,
  MIN_ACCOUNT_LEVEL,
} from '../../shared/accountProgressionCatalog.ts';
import {
  normalizeRankedRp,
  type RankedQueueMode,
} from '../../shared/rankedLadder.ts';
import {
  clampShipLevel,
  DEFAULT_STARTER_SHIP_ID,
  isValidShipId,
} from '../../shared/shipsCatalog.ts';
import type { TopRankPlace } from '../../shared/leaderboards.ts';
import { grantHeroMastery } from './heroMastery.ts';
import { getBestRank, getTopRankPlace } from './playerBoards.ts';
import { getUserPresenceSnapshot } from './rooms.ts';
import {
  CUSTOM_AVATAR_DATA_URL_REGEX,
  isRealHumanPlayerAccount,
  isRealUserAccount,
  liveOpsStore,
  MAX_CUSTOM_AVATAR_BYTES,
  type ServerUserAccount,
} from './store.ts';

// ==================== EXPORTED CONTRACTS (MATCHING CLIENT & SERVER) ====================

export type FriendshipStatus =
  | 'SELF'
  | 'FRIEND'
  | 'OUTGOING_PENDING'
  | 'INCOMING_PENDING'
  | 'NONE';

export interface MatchHistoryEntry {
  matchId: string;
  mode: string;
  modeLabelVi: string;
  didWin: boolean;
  isMvp: boolean;
  heroId: string;
  playerFighterId?: string;
  opponentName: string;
  opponentHeroId: string;
  opponentFighterId?: string;
  damageDealt: number;
  maxCombo: number;
  bountyDelta: number;
  playedAt: string;
}

export interface FavoriteHeroStat {
  fighterId: string;
  matches: number;
  matchesPlayed?: number;
  wins: number;
  winRatePct: number;
  masteryLevel: number;
  /** Mastery earned by playing this hero (shared/heroMastery.ts) */
  masteryPoints: number;
  isPinned: boolean;
  isPinnedFavorite?: boolean;
}

export interface FriendSummaryCard {
  uid: string;
  shortId: string;
  username: string;
  referralCode: string;
  bountyElo: number;
  highestBounty?: number;
  rankTier: BountyRankTier;
  rankedRp: number;
  rankedRp1v1: number;
  rp1v1?: number;
  rp2v2?: number;
  rp3v3?: number;
  rankedRpQueues?: Record<RankedQueueMode, number>;
  /** Place among the first 50 of the rank board */
  topRank: TopRankPlace | null;
  accountLevel: number;
  accountXp: number;
  vipLevel: number;
  isVip: boolean;
  showcaseFighterId: string;
  showcaseSkinId: string;
  posterFrameId: string;
  avatarFrameId: string;
  profileBannerTheme?: string;
  profileBio?: string;
  customAvatarUrl: string | null;
  equippedPetId?: string | null;
  equippedPetLevel?: number;
  equippedShipId?: string | null;
  equippedShipLevel?: number;
  ownedFightersCount: number;
  ownedSkinsCount: number;
  clearedStoryIslandsCount: number;
  clearedStoryIslands?: number[];
  matchesPlayed: number;
  wins: number;
  losses: number;
  winStreak: number;
  winRatePct: number;
  presence: string;
  roomCode?: string | null;
  isOnline: boolean;
  isFriend?: boolean;
  friendshipStatus: FriendshipStatus;
}

export type SocialFriendSummary = FriendSummaryCard;

export interface IncomingFriendRequestCard extends FriendSummaryCard {
  sentAt: string;
}

export interface FriendsHubData {
  myProfileCard: FriendSummaryCard;
  friends: FriendSummaryCard[];
  incomingRequests: IncomingFriendRequestCard[];
  outgoingRequests: FriendSummaryCard[];
  suggested: FriendSummaryCard[];
}

export interface PlayerProfileDossier {
  uid: string;
  shortId: string;
  username: string;
  referralCode: string;
  isGuest: boolean;
  isOnline: boolean;
  presence: string;
  roomCode?: string | null;
  bountyElo: number;
  highestBounty: number;
  rankTier: BountyRankTier;
  rankedRp: number;
  rankedRp1v1: number;
  rp1v1: number;
  rp2v2: number;
  rp3v3: number;
  rankedRpQueues: Record<RankedQueueMode, number>;
  topRank: TopRankPlace | null;
  accountLevel: number;
  accountXp: number;
  vipLevel: number;
  isVip: boolean;
  matchesPlayed: number;
  wins: number;
  losses: number;
  winRatePct: number;
  winStreak: number;
  ownedFightersCount: number;
  totalFightersCount: number;
  ownedFighters?: string[];
  ownedSkinsCount: number;
  clearedStoryIslandsCount: number;
  clearedStoryIslands: number[];
  ownedPetsCount: number;
  equippedPetId: string | null;
  equippedPetLevel?: number;
  ownedShipsCount?: number;
  equippedShipId?: string | null;
  equippedShipLevel?: number;
  showcaseFighterId: string;
  showcaseSkinId: string;
  posterFrameId: string;
  avatarFrameId: string;
  profileBannerTheme?: string;
  profileBio?: string;
  customAvatarUrl: string | null;
  favoriteFighterIds?: string[];
  favoriteHeroes: FavoriteHeroStat[];
  allHeroStats: FavoriteHeroStat[];
  matchHistory: MatchHistoryEntry[];
  friendsCount: number;
  isFriend?: boolean;
  friendshipStatus: FriendshipStatus;
  createdAt?: string;
}

export type PublicPirateDossier = PlayerProfileDossier;

export interface FriendMutationResult {
  ok: true;
  action:
    | 'FRIEND_ADDED'
    | 'REQUEST_SENT'
    | 'REQUEST_ACCEPTED'
    | 'REQUEST_DECLINED'
    | 'ALREADY_FRIEND'
    | 'REMOVED';
  status: FriendshipStatus;
  friendshipStatus: FriendshipStatus;
  message: string;
  messageVi: string;
  added?: FriendSummaryCard;
  friend?: FriendSummaryCard;
  target?: FriendSummaryCard;
  addedFriend?: FriendSummaryCard;
  hub: FriendsHubData;
}

export type RecordMatchHistoryInput = Omit<
  MatchHistoryEntry,
  'matchId' | 'playedAt' | 'playerFighterId' | 'opponentFighterId'
> & {
  matchId?: string;
  playedAt?: string;
  playerFighterId?: string;
  opponentFighterId?: string;
  /** Nobody on the other side is human: the match counts half toward hero mastery */
  hasBots?: boolean;
};

// ==================== INTERNAL STORAGE SCHEMA & CONSTANTS ====================

interface HeroCareerAggregate {
  matches: number;
  wins: number;
  maxCombo: number;
  totalDamage: number;
}

interface StoredIncomingRequest {
  fromUid: string;
  sentAt: string;
}

interface UserSocialRecord {
  friendUids: string[];
  incomingRequests: StoredIncomingRequest[];
  outgoingRequests: string[];
  pinnedFavorites: string[];
  heroStats: Record<string, HeroCareerAggregate>;
  matchHistory: MatchHistoryEntry[];
}

interface SocialProfilesDatabaseSchema {
  version: 1;
  users: Record<string, UserSocialRecord>;
}

type UserWithUnifiedFriends = ServerUserAccount & {
  friendUids?: string[];
};

// Same rule as store.ts: a test or a second server with its own folder must never touch the live profiles.
const DATA_BASE_DIR = process.env.GRANDLINE_DATA_DIR
  ? path.resolve(process.env.GRANDLINE_DATA_DIR)
  : path.resolve(process.cwd(), '.data');
const SOCIAL_DB_FILE_PATH = path.resolve(DATA_BASE_DIR, 'social_profiles.json');

const SOCIAL_WRITE_COALESCE_MS = 400;
const MAX_MATCH_HISTORY_PER_USER = 30;
const PROFILE_DOSSIER_HISTORY_LIMIT = 20;
const MAX_SEEDED_HISTORY_ENTRIES = 12;
const MAX_PINNED_FAVORITES = 3;
const MAX_FRIENDS_PER_USER = 250;
const MAX_REQUESTS_PER_USER = 100;
const SEARCH_RESULT_LIMIT = 30;
const SUGGESTED_FRIENDS_LIMIT = 16;

const FALLBACK_RIVALS: ReadonlyArray<{ username: string; heroId: FighterId }> = [
  { username: 'MatDiem_Mihawk', heroId: 'zoro' },
  { username: 'KuroHige_Teach', heroId: 'blackbeard_dark' },
  { username: 'PhuongHoang_Marco', heroId: 'marco_phoenix' },
  { username: 'TraiMoChi_Katakuri', heroId: 'katakuri_mochi' },
  { username: 'DoDoc_Sakazuki', heroId: 'akainu_magma' },
  { username: 'BinhMinh_Elbaf', heroId: 'loki_elbaf' },
  { username: 'HoaQuyen_AceVN', heroId: 'ace_flame' },
  { username: 'NuHoang_Hancock', heroId: 'boa_empress' },
  { username: 'ThuyenTruong_Law', heroId: 'law_surgeon' },
  { username: 'ThienDaXoa_Doffy', heroId: 'doflamingo_string' },
];

const SEEDED_MODE_POOL: ReadonlyArray<{ mode: string; weight: number }> = [
  { mode: 'RANKED_1V1', weight: 52 },
  { mode: 'RANKED_3V3', weight: 24 },
  { mode: 'TREASURE_RUSH_2V2', weight: 15 },
  { mode: 'COOP_BOSS_RAID', weight: 9 },
];

function assertConfinedDataPath(targetPath: string): void {
  const normalizedBase = DATA_BASE_DIR.endsWith(path.sep)
    ? DATA_BASE_DIR
    : DATA_BASE_DIR + path.sep;
  if (!targetPath.startsWith(normalizedBase)) {
    throw new Error('Invalid social profile storage path outside confined data directory.');
  }
}

function isValidFighterId(id: string): id is FighterId {
  return Boolean(id && Object.prototype.hasOwnProperty.call(FIGHTER_CATALOG, id));
}

function hashString32(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function createDeterministicRng(seedStr: string): () => number {
  let state = hashString32(seedStr) || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function computeWinRatePct(wins: number, matches: number): number {
  if (matches <= 0 || wins <= 0) return 0;
  const clampedWins = Math.min(wins, matches);
  return Math.round((clampedWins / matches) * 1000) / 10;
}

export function formatPlayerShortId(uid: string): string {
  const cleanUid = (uid || '').trim();
  if (!cleanUid) return '#00000000';

  const strippedPrefix = cleanUid.replace(/^(cap_|usr_|uid_|legend_)/i, '');
  const alphaNum = strippedPrefix.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  if (alphaNum.length >= 8) {
    return `#${alphaNum.slice(0, 8)}`;
  }
  const padHex = hashString32(cleanUid).toString(16).toUpperCase().padStart(8, '0');
  return `#${(alphaNum + padHex).slice(0, 8)}`;
}

export function formatMatchModeLabelVi(mode: string): string {
  switch ((mode || '').trim().toUpperCase()) {
    case 'RANKED_1V1':
      return 'Đấu Hạng 1v1';
    case 'RANKED_3V3':
    case 'RANKED_TAG_3V3':
      return 'Đấu Hạng 5v5 Grand Line Rift';
    case 'TREASURE_RUSH_2V2':
      return 'Cướp Rương 2v2';
    case 'COOP_BOSS_RAID':
      return 'Săn Boss Tứ Hoàng';
    case 'SOLO':
    case 'OFFLINE':
    case 'OFFLINE_PVE':
    case 'STORY':
      return 'Ải Đại Hải Trình';
    case 'TRAINING':
      return 'Phòng Tập Haki';
    default:
      return mode && mode.trim() ? mode.trim() : 'Đấu Trường Đại Hải Trình';
  }
}

function createEmptySocialRecord(): UserSocialRecord {
  return {
    friendUids: [],
    incomingRequests: [],
    outgoingRequests: [],
    pinnedFavorites: [],
    heroStats: {},
    matchHistory: [],
  };
}

function sanitizeSocialRecord(raw: Partial<UserSocialRecord> | undefined | null): UserSocialRecord {
  if (!raw || typeof raw !== 'object') {
    return createEmptySocialRecord();
  }

  const friendUids = Array.isArray(raw.friendUids)
    ? Array.from(
        new Set(
          raw.friendUids.filter(
            (id): id is string => typeof id === 'string' && id.trim().length > 0
          )
        )
      ).slice(0, MAX_FRIENDS_PER_USER)
    : [];

  const seenIncoming = new Set<string>();
  const incomingRequests: StoredIncomingRequest[] = [];
  if (Array.isArray(raw.incomingRequests)) {
    for (const item of raw.incomingRequests) {
      if (
        item &&
        typeof item === 'object' &&
        typeof item.fromUid === 'string' &&
        item.fromUid.trim().length > 0 &&
        !seenIncoming.has(item.fromUid) &&
        !friendUids.includes(item.fromUid)
      ) {
        seenIncoming.add(item.fromUid);
        incomingRequests.push({
          fromUid: item.fromUid.trim(),
          sentAt:
            typeof item.sentAt === 'string' && item.sentAt.trim()
              ? item.sentAt
              : new Date().toISOString(),
        });
        if (incomingRequests.length >= MAX_REQUESTS_PER_USER) break;
      }
    }
  }

  const outgoingRequests = Array.isArray(raw.outgoingRequests)
    ? Array.from(
        new Set(
          raw.outgoingRequests.filter(
            (id): id is string =>
              typeof id === 'string' && id.trim().length > 0 && !friendUids.includes(id)
          )
        )
      ).slice(0, MAX_REQUESTS_PER_USER)
    : [];

  const pinnedFavorites = Array.isArray(raw.pinnedFavorites)
    ? Array.from(
        new Set(
          raw.pinnedFavorites.filter(
            (id): id is string => typeof id === 'string' && isValidFighterId(id)
          )
        )
      ).slice(0, MAX_PINNED_FAVORITES)
    : [];

  const heroStats: Record<string, HeroCareerAggregate> = {};
  if (raw.heroStats && typeof raw.heroStats === 'object' && !Array.isArray(raw.heroStats)) {
    for (const [heroId, stat] of Object.entries(raw.heroStats)) {
      if (!isValidFighterId(heroId) || !stat || typeof stat !== 'object') continue;
      const matches = Math.max(0, Math.floor(Number(stat.matches) || 0));
      const wins = Math.min(matches, Math.max(0, Math.floor(Number(stat.wins) || 0)));
      const maxCombo = Math.max(0, Math.floor(Number(stat.maxCombo) || 0));
      const totalDamage = Math.max(0, Math.round(Number(stat.totalDamage) || 0));
      if (matches > 0 || wins > 0 || maxCombo > 0 || totalDamage > 0) {
        heroStats[heroId] = { matches, wins, maxCombo, totalDamage };
      }
    }
  }

  const matchHistory: MatchHistoryEntry[] = [];
  if (Array.isArray(raw.matchHistory)) {
    for (const entry of raw.matchHistory) {
      if (!entry || typeof entry !== 'object') continue;
      const heroId =
        typeof entry.heroId === 'string' && isValidFighterId(entry.heroId)
          ? entry.heroId
          : 'luffy';
      const opponentHeroId =
        typeof entry.opponentHeroId === 'string' && isValidFighterId(entry.opponentHeroId)
          ? entry.opponentHeroId
          : 'zoro';
      const mode =
        typeof entry.mode === 'string' && entry.mode.trim()
          ? entry.mode.trim()
          : 'RANKED_1V1';
      matchHistory.push({
        matchId:
          typeof entry.matchId === 'string' && entry.matchId.trim()
            ? entry.matchId.trim()
            : `m_${crypto.randomUUID().slice(0, 10)}`,
        mode,
        modeLabelVi:
          typeof entry.modeLabelVi === 'string' && entry.modeLabelVi.trim()
            ? entry.modeLabelVi.trim()
            : formatMatchModeLabelVi(mode),
        didWin: Boolean(entry.didWin),
        isMvp: Boolean(entry.isMvp),
        heroId,
        playerFighterId: heroId,
        opponentName:
          typeof entry.opponentName === 'string' && entry.opponentName.trim()
            ? entry.opponentName.trim()
            : 'Hải Tặc Bí Ẩn',
        opponentHeroId,
        opponentFighterId: opponentHeroId,
        damageDealt: Math.max(0, Math.round(Number(entry.damageDealt) || 0)),
        maxCombo: Math.max(0, Math.floor(Number(entry.maxCombo) || 0)),
        bountyDelta: Math.round(Number(entry.bountyDelta) || 0),
        playedAt:
          typeof entry.playedAt === 'string' && entry.playedAt.trim()
            ? entry.playedAt
            : new Date().toISOString(),
      });
      if (matchHistory.length >= MAX_MATCH_HISTORY_PER_USER) break;
    }
  }

  return {
    friendUids,
    incomingRequests,
    outgoingRequests,
    pinnedFavorites,
    heroStats,
    matchHistory,
  };
}

// ==================== COALESCED NON-BLOCKING PERSISTENCE STORE ====================

class SocialProfilesStore {
  private data: SocialProfilesDatabaseSchema;
  private dirty = false;
  private writeTimer: ReturnType<typeof setTimeout> | null = null;
  private writingPromise: Promise<void> | null = null;
  private dirEnsured = false;

  constructor() {
    this.data = this.loadFromDisk();
  }

  private loadFromDisk(): SocialProfilesDatabaseSchema {
    try {
      assertConfinedDataPath(SOCIAL_DB_FILE_PATH);
      if (fs.existsSync(SOCIAL_DB_FILE_PATH)) {
        const raw = fs.readFileSync(SOCIAL_DB_FILE_PATH, 'utf8');
        const parsed = JSON.parse(raw) as Partial<SocialProfilesDatabaseSchema>;
        const users: Record<string, UserSocialRecord> = {};
        if (parsed.users && typeof parsed.users === 'object' && !Array.isArray(parsed.users)) {
          for (const [uid, rec] of Object.entries(parsed.users)) {
            if (
              typeof uid === 'string' &&
              uid.trim() &&
              !/^(?:legend_|bot_|sim_|npc_|test_|e2e_|loadtest_)/i.test(uid.trim())
            ) {
              users[uid] = sanitizeSocialRecord(rec);
            }
          }
        }
        return { version: 1, users };
      }
    } catch (err) {
      console.warn('[SocialProfilesStore] Starting with fresh social store:', err);
    }
    return { version: 1, users: {} };
  }

  public getOrCreateRecord(uid: string): UserSocialRecord {
    let rec = this.data.users[uid];
    if (!rec) {
      rec = createEmptySocialRecord();
      this.data.users[uid] = rec;
    }
    return rec;
  }

  public purgeProfilesNotInSet(validUids: ReadonlySet<string>): {
    purgedProfilesCount: number;
    cleanedFriendLinksCount: number;
  } {
    let purgedProfilesCount = 0;
    let cleanedFriendLinksCount = 0;

    for (const uid of Object.keys(this.data.users)) {
      if (!validUids.has(uid)) {
        delete this.data.users[uid];
        purgedProfilesCount += 1;
      }
    }

    for (const [uid, rec] of Object.entries(this.data.users)) {
      if (!rec) continue;
      const beforeFriends = rec.friendUids.length;
      rec.friendUids = rec.friendUids.filter((fid) => fid !== uid && validUids.has(fid));
      cleanedFriendLinksCount += Math.max(0, beforeFriends - rec.friendUids.length);

      const beforeIncoming = rec.incomingRequests.length;
      rec.incomingRequests = rec.incomingRequests.filter(
        (r) => r.fromUid !== uid && validUids.has(r.fromUid)
      );
      cleanedFriendLinksCount += Math.max(0, beforeIncoming - rec.incomingRequests.length);

      const beforeOutgoing = rec.outgoingRequests.length;
      rec.outgoingRequests = rec.outgoingRequests.filter((fid) => fid !== uid && validUids.has(fid));
      cleanedFriendLinksCount += Math.max(0, beforeOutgoing - rec.outgoingRequests.length);
    }

    if (purgedProfilesCount > 0 || cleanedFriendLinksCount > 0) {
      this.flushSyncIfDirty(true);
    }
    return { purgedProfilesCount, cleanedFriendLinksCount };
  }

  public deleteProfileByUid(deletedUid: string): boolean {
    const cleanUid = (deletedUid ?? '').trim();
    if (!cleanUid) return false;
    let mutated = false;

    if (this.data.users[cleanUid]) {
      delete this.data.users[cleanUid];
      mutated = true;
    }

    for (const rec of Object.values(this.data.users)) {
      if (!rec) continue;
      const prevF = rec.friendUids.length;
      rec.friendUids = rec.friendUids.filter((fid) => fid !== cleanUid);
      if (rec.friendUids.length !== prevF) mutated = true;

      const prevIn = rec.incomingRequests.length;
      rec.incomingRequests = rec.incomingRequests.filter((r) => r.fromUid !== cleanUid);
      if (rec.incomingRequests.length !== prevIn) mutated = true;

      const prevOut = rec.outgoingRequests.length;
      rec.outgoingRequests = rec.outgoingRequests.filter((fid) => fid !== cleanUid);
      if (rec.outgoingRequests.length !== prevOut) mutated = true;
    }

    if (mutated) {
      this.flushSyncIfDirty(true);
    }
    return mutated;
  }

  public scheduleFlush(): void {
    this.dirty = true;
    if (this.writeTimer) return;
    this.writeTimer = setTimeout(() => {
      this.writeTimer = null;
      void this.flushAsync();
    }, SOCIAL_WRITE_COALESCE_MS);
    this.writeTimer.unref();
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
        assertConfinedDataPath(SOCIAL_DB_FILE_PATH);
        if (!this.dirEnsured) {
          await fs.promises.mkdir(DATA_BASE_DIR, { recursive: true });
          this.dirEnsured = true;
        }
        const tmpFile = `${SOCIAL_DB_FILE_PATH}.tmp`;
        assertConfinedDataPath(tmpFile);
        const payload = JSON.stringify(this.data);
        await fs.promises.writeFile(tmpFile, payload, 'utf8');
        await fs.promises.rename(tmpFile, SOCIAL_DB_FILE_PATH);
      } catch (err) {
        this.dirty = true;
        console.error('[SocialProfilesStore] Failed async flush:', err);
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

  public flushSyncIfDirty(force = false): void {
    if (!this.dirty && !force) return;
    if (this.writeTimer) {
      clearTimeout(this.writeTimer);
      this.writeTimer = null;
    }
    try {
      assertConfinedDataPath(SOCIAL_DB_FILE_PATH);
      if (!this.dirEnsured && !fs.existsSync(DATA_BASE_DIR)) {
        fs.mkdirSync(DATA_BASE_DIR, { recursive: true });
        this.dirEnsured = true;
      }
      const tmpFile = `${SOCIAL_DB_FILE_PATH}.sync.tmp`;
      assertConfinedDataPath(tmpFile);
      fs.writeFileSync(tmpFile, JSON.stringify(this.data), 'utf8');
      fs.renameSync(tmpFile, SOCIAL_DB_FILE_PATH);
      this.dirty = false;
    } catch (err) {
      console.error('[SocialProfilesStore] Failed sync shutdown flush:', err);
    }
  }
}

const socialStore = new SocialProfilesStore();

export function flushSocialProfilesSync(): void {
  socialStore.flushSyncIfDirty(false);
}

export function flushSocialProfilesAsync(): Promise<void> {
  return socialStore.flushAsync();
}

export function purgeNonRealSocialProfiles(validRealUids: ReadonlySet<string>): {
  purgedProfilesCount: number;
  cleanedFriendLinksCount: number;
} {
  return socialStore.purgeProfilesNotInSet(validRealUids);
}

export function deleteSocialProfileForUid(deletedUid: string): boolean {
  return socialStore.deleteProfileByUid(deletedUid);
}

process.on('beforeExit', () => {
  flushSocialProfilesSync();
});

process.on('exit', () => {
  flushSocialProfilesSync();
});

// ==================== UNIFIED FRIEND SYNC & CAREER SEEDING ====================

function syncUnifiedFriendUids(user: ServerUserAccount, record: UserSocialRecord): void {
  const dbUsers = liveOpsStore.getSnapshot().users;
  const legacyUser = user as UserWithUnifiedFriends;
  const legacyFriends = Array.isArray(legacyUser.friendUids) ? legacyUser.friendUids : [];

  let socialChanged = false;
  let liveOpsChanged = false;

  const mergedSet = new Set<string>();
  for (const id of record.friendUids) {
    if (typeof id === 'string' && id !== user.uid && dbUsers[id]) {
      mergedSet.add(id);
    } else {
      socialChanged = true;
    }
  }

  for (const id of legacyFriends) {
    if (typeof id === 'string' && id !== user.uid && dbUsers[id]) {
      if (!mergedSet.has(id)) {
        mergedSet.add(id);
        socialChanged = true;
      }
    }
  }

  const mergedList = Array.from(mergedSet).slice(0, MAX_FRIENDS_PER_USER);

  if (
    socialChanged ||
    mergedList.length !== record.friendUids.length ||
    mergedList.some((uid, idx) => record.friendUids[idx] !== uid)
  ) {
    record.friendUids = mergedList;
    record.incomingRequests = record.incomingRequests.filter((r) => !mergedSet.has(r.fromUid));
    record.outgoingRequests = record.outgoingRequests.filter((id) => !mergedSet.has(id));
    socialChanged = true;
  }

  if (
    mergedList.length > 0 ||
    (Array.isArray(legacyUser.friendUids) && legacyUser.friendUids.length > 0)
  ) {
    const prevLegacy = Array.isArray(legacyUser.friendUids) ? legacyUser.friendUids : [];
    if (
      prevLegacy.length !== mergedList.length ||
      mergedList.some((uid, idx) => prevLegacy[idx] !== uid)
    ) {
      legacyUser.friendUids = [...mergedList];
      liveOpsChanged = true;
    }
  }

  if (socialChanged) {
    socialStore.scheduleFlush();
  }
  if (liveOpsChanged) {
    liveOpsStore.scheduleFlush();
  }
}

function collectPlayerHeroPool(user: ServerUserAccount, maxHeroes: number): FighterId[] {
  const pool: FighterId[] = [];
  const pushUnique = (id: string | undefined) => {
    if (id && isValidFighterId(id) && !pool.includes(id)) {
      pool.push(id);
    }
  };

  pushUnique(user.showcaseFighterId);
  if (Array.isArray(user.ownedFighters)) {
    for (const fid of user.ownedFighters) {
      pushUnique(fid);
    }
  }
  if (Array.isArray(user.equippedSquadIds)) {
    for (const fid of user.equippedSquadIds) {
      pushUnique(fid);
    }
  }
  if (pool.length === 0) {
    pool.push('luffy');
  }
  return pool.slice(0, Math.max(1, maxHeroes));
}

function synthesizeSeededCareer(
  user: ServerUserAccount,
  record: UserSocialRecord,
  totalMatchesToSeed: number,
  totalWinsToSeed: number
): void {
  if (totalMatchesToSeed <= 0 || record.matchHistory.length > 0) return;

  const rng = createDeterministicRng(`gld_career_v1:${user.uid}`);
  const safeMatches = Math.max(1, Math.floor(totalMatchesToSeed));
  const safeWins = Math.min(safeMatches, Math.max(0, Math.floor(totalWinsToSeed)));

  const maxDistinctHeroes = Math.min(5, safeMatches);
  const heroPool = collectPlayerHeroPool(user, maxDistinctHeroes);
  const heroWeights = [0.58, 0.22, 0.11, 0.06, 0.03].slice(0, heroPool.length);
  const weightSum = heroWeights.reduce((acc, w) => acc + w, 0) || 1;

  const pickWeightedHero = (): FighterId => {
    let roll = rng() * weightSum;
    for (let i = 0; i < heroPool.length; i++) {
      roll -= heroWeights[i];
      if (roll <= 0) return heroPool[i];
    }
    return heroPool[0];
  };

  const pickMode = (): string => {
    let roll = rng() * 100;
    for (const item of SEEDED_MODE_POOL) {
      roll -= item.weight;
      if (roll <= 0) return item.mode;
    }
    return 'RANKED_1V1';
  };

  // Gather realistic opponents from liveOpsStore + fallback Grand Line rivals
  const dbUsers = liveOpsStore.getSnapshot().users;
  const rivalCandidates: Array<{ username: string; heroId: FighterId }> = [];
  for (const candidate of Object.values(dbUsers)) {
    if (!candidate || candidate.uid === user.uid) continue;
    rivalCandidates.push({
      username: candidate.username,
      heroId: isValidFighterId(candidate.showcaseFighterId)
        ? candidate.showcaseFighterId
        : 'luffy',
    });
    if (rivalCandidates.length >= 24) break;
  }
  for (const fallback of FALLBACK_RIVALS) {
    rivalCandidates.push(fallback);
  }

  const historyCount = Math.min(MAX_SEEDED_HISTORY_ENTRIES, safeMatches);
  const remainingMatchesAfterHistory = safeMatches - historyCount;

  // Compute how many wins appear inside the visible recent historyCount entries
  let historyWinsTarget: number;
  if (remainingMatchesAfterHistory === 0) {
    historyWinsTarget = safeWins;
  } else {
    const rawTarget = Math.round((safeWins / safeMatches) * historyCount);
    const minWinsNeededInHistory = Math.max(0, safeWins - remainingMatchesAfterHistory);
    historyWinsTarget = Math.min(
      historyCount,
      Math.min(safeWins, Math.max(minWinsNeededInHistory, rawTarget))
    );
  }

  // Respect active winStreak on the newest matches for 100% profile consistency
  const leadingStreakWins = Math.min(
    historyWinsTarget,
    historyCount,
    Math.max(0, Math.floor(user.winStreak || 0))
  );
  const winFlags: boolean[] = new Array(historyCount).fill(false);
  let winsAssigned = 0;

  for (let i = 0; i < leadingStreakWins; i++) {
    winFlags[i] = true;
    winsAssigned += 1;
  }

  // If winStreak === 0 and not 100% wins, keep slot 0 as a defeat so streak=0 matches history
  const startFillIdx =
    leadingStreakWins > 0 ? leadingStreakWins : historyWinsTarget < historyCount ? 1 : 0;

  const candidateIndices: number[] = [];
  for (let i = startFillIdx; i < historyCount; i++) {
    candidateIndices.push(i);
  }
  // Deterministic Fisher-Yates shuffle for remaining win slots
  for (let i = candidateIndices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = candidateIndices[i];
    candidateIndices[i] = candidateIndices[j];
    candidateIndices[j] = tmp;
  }
  for (let i = 0; i < candidateIndices.length && winsAssigned < historyWinsTarget; i++) {
    winFlags[candidateIndices[i]] = true;
    winsAssigned += 1;
  }
  for (let i = 0; i < historyCount && winsAssigned < historyWinsTarget; i++) {
    if (!winFlags[i]) {
      winFlags[i] = true;
      winsAssigned += 1;
    }
  }

  const nowMs = Date.now();
  const parsedAnchor = Date.parse(user.updatedAt || user.createdAt || '');
  let cursorMs =
    Number.isFinite(parsedAnchor) && parsedAnchor <= nowMs
      ? parsedAnchor - Math.floor(rng() * 15 * 60_000)
      : nowMs - Math.floor((8 + rng() * 35) * 60_000);
  if (cursorMs > nowMs - 60_000) {
    cursorMs = nowMs - 60_000;
  }

  const shortHash = hashString32(user.uid).toString(16).slice(0, 6);
  const statsMap: Record<string, HeroCareerAggregate> = {};
  const ensureHeroAgg = (fid: FighterId): HeroCareerAggregate => {
    if (!statsMap[fid]) {
      statsMap[fid] = { matches: 0, wins: 0, maxCombo: 0, totalDamage: 0 };
    }
    return statsMap[fid];
  };

  const generatedHistory: MatchHistoryEntry[] = [];

  for (let i = 0; i < historyCount; i++) {
    const didWin = winFlags[i];
    const heroId = i === 0 ? heroPool[0] : pickWeightedHero();
    const mode = pickMode();
    const rival = rivalCandidates[Math.floor(rng() * rivalCandidates.length)] ?? FALLBACK_RIVALS[0];
    const isMvp = didWin ? rng() < 0.58 : rng() < 0.14;
    const damageDealt = Math.round(
      (didWin ? 2150 : 1420) + rng() * (didWin ? 2350 : 1480) + (isMvp ? 420 : 0)
    );
    const maxCombo = Math.floor((didWin ? 14 : 7) + rng() * (didWin ? 24 : 13));

    const bountyScale =
      user.bountyElo >= 1_000_000_000
        ? 18_500_000
        : user.bountyElo >= 100_000_000
          ? 9_200_000
          : 3_800_000;
    const rawDelta = Math.round(bountyScale * (0.65 + rng() * 0.75) / 10_000) * 10_000;
    const bountyDelta =
      mode === 'COOP_BOSS_RAID'
        ? Math.round(rawDelta * 0.35)
        : didWin
          ? rawDelta
          : -Math.round(rawDelta * 0.48);

    const playedAt = new Date(cursorMs).toISOString();
    cursorMs -= Math.floor((22 + rng() * 165) * 60_000);

    generatedHistory.push({
      matchId: `hist_${shortHash}_${historyCount - i}`,
      mode,
      modeLabelVi: formatMatchModeLabelVi(mode),
      didWin,
      isMvp,
      heroId,
      playerFighterId: heroId,
      opponentName: rival.username,
      opponentHeroId: rival.heroId,
      opponentFighterId: rival.heroId,
      damageDealt,
      maxCombo,
      bountyDelta,
      playedAt,
    });

    const agg = ensureHeroAgg(heroId);
    agg.matches += 1;
    if (didWin) agg.wins += 1;
    agg.maxCombo = Math.max(agg.maxCombo, maxCombo);
    agg.totalDamage += damageDealt;
  }

  // Distribute remaining historical matches & wins across the hero pool so totals match 100%
  let remMatches = remainingMatchesAfterHistory;
  let remWins = Math.max(0, safeWins - winsAssigned);

  if (remMatches > 0) {
    const extraMatchesPerHero = new Array<number>(heroPool.length).fill(0);
    let allocated = 0;
    for (let i = 0; i < heroPool.length; i++) {
      if (i === heroPool.length - 1) {
        extraMatchesPerHero[i] = Math.max(0, remMatches - allocated);
      } else {
        const share = Math.floor((remMatches * heroWeights[i]) / weightSum);
        extraMatchesPerHero[i] = share;
        allocated += share;
      }
    }

    const overallWinRatio = remMatches > 0 ? remWins / remMatches : 0;
    for (let i = 0; i < heroPool.length; i++) {
      const fid = heroPool[i];
      const mCount = extraMatchesPerHero[i];
      if (mCount <= 0) continue;

      let wCount: number;
      if (i === heroPool.length - 1) {
        wCount = Math.min(mCount, Math.max(0, remWins));
      } else {
        const restCapacity = extraMatchesPerHero
          .slice(i + 1)
          .reduce((sum, n) => sum + n, 0);
        const minNeededHere = Math.max(0, remWins - restCapacity);
        const slightBias = i === 0 ? 1.03 : 0.98;
        const proposed = Math.round(mCount * overallWinRatio * slightBias);
        wCount = Math.min(mCount, Math.min(remWins, Math.max(minNeededHere, proposed)));
      }
      remWins -= wCount;

      const agg = ensureHeroAgg(fid);
      agg.matches += mCount;
      agg.wins += wCount;
      agg.maxCombo = Math.max(agg.maxCombo, Math.floor(18 + rng() * 22));
      agg.totalDamage += Math.round(mCount * (2250 + rng() * 750));
    }
  }

  record.matchHistory = generatedHistory;
  if (Object.keys(record.heroStats).length === 0) {
    record.heroStats = statsMap;
  } else {
    for (const [fid, agg] of Object.entries(statsMap)) {
      const existing = record.heroStats[fid];
      if (!existing) {
        record.heroStats[fid] = agg;
      } else {
        existing.matches += agg.matches;
        existing.wins = Math.min(existing.matches, existing.wins + agg.wins);
        existing.maxCombo = Math.max(existing.maxCombo, agg.maxCombo);
        existing.totalDamage += agg.totalDamage;
      }
    }
  }

  socialStore.scheduleFlush();
}

export function ensureSeededCareerIfEmpty(_uidOrUser: string | ServerUserAccount): void {
  // Disabled synthetic rival career seeding so `social_profiles.json` only stores authentic match history.
}

// ==================== PRESENCE, RESOLUTION & CARD SERIALIZATION ====================

function resolveUserPresenceString(
  uid: string,
  getPresence?: (uid: string) => string
): { presence: string; roomCode: string | null; isOnline: boolean } {
  const snapshot = getUserPresenceSnapshot(uid);
  const rawPresence = getPresence ? getPresence(uid) : snapshot.presence;
  const presence = rawPresence && rawPresence.trim() ? rawPresence.trim() : 'OFFLINE';
  const isOnline = presence.toUpperCase() !== 'OFFLINE';
  return {
    presence,
    roomCode: isOnline ? snapshot.roomCode : null,
    isOnline,
  };
}

function resolveUserPosterFrame(user: ServerUserAccount, vipSubscriptionActive: boolean): string {
  const isVipActive = user.vipExpiresAtMs > Date.now() || vipSubscriptionActive;
  return isVipActive && user.posterFrameId === 'frame_parchment'
    ? VIP_MONTHLY_CONFIG.grantedFrameId
    : user.posterFrameId || 'frame_parchment';
}

function resolveFriendshipStatus(
  viewerUid: string | null,
  targetUid: string
): FriendshipStatus {
  if (!viewerUid) return 'NONE';
  if (viewerUid === targetUid) return 'SELF';

  const dbUsers = liveOpsStore.getSnapshot().users;
  const viewerUser = dbUsers[viewerUid];
  const viewerRecord = socialStore.getOrCreateRecord(viewerUid);
  if (viewerUser) {
    syncUnifiedFriendUids(viewerUser, viewerRecord);
  }

  if (viewerRecord.friendUids.includes(targetUid)) {
    return 'FRIEND';
  }
  if (viewerRecord.incomingRequests.some((req) => req.fromUid === targetUid)) {
    return 'INCOMING_PENDING';
  }
  if (viewerRecord.outgoingRequests.includes(targetUid)) {
    return 'OUTGOING_PENDING';
  }
  return 'NONE';
}

type UserWithExtendedProgression = ServerUserAccount & {
  accountXp?: number;
  accountLevel?: number;
  clearedStoryIslands?: number[];
  avatarFrameId?: string;
  profileBannerTheme?: string;
  profileBio?: string;
};

/** Saved ranked points only: the rank others see is never guessed from bounty or wins. */
function resolvePlayerRankedTelemetry(user: ServerUserAccount): {
  rankedRp: number;
  rankedRpQueues: Record<RankedQueueMode, number>;
} {
  return {
    rankedRp: getBestRank(user).rp,
    rankedRpQueues: normalizeRankedRp(user.rankedRp),
  };
}

function resolvePlayerProgressionAndCollection(user: ServerUserAccount): {
  bountyElo: number;
  rankTier: BountyRankTier;
  accountLevel: number;
  accountXp: number;
  ownedFighters: FighterId[];
  ownedFightersCount: number;
  ownedSkinsCount: number;
  clearedStoryIslands: number[];
  clearedStoryIslandsCount: number;
} {
  const ext = user as UserWithExtendedProgression;
  const bountyElo = Math.max(
    INITIAL_BOUNTY_ELO,
    Math.floor(Number(user.bountyElo) || INITIAL_BOUNTY_ELO)
  );
  const rankTier = calculateBountyRankTier(bountyElo);

  const wins = Math.max(0, Math.floor(Number(user.wins) || 0));
  const rawStoredXp =
    typeof ext.accountXp === 'number' && Number.isFinite(ext.accountXp) && ext.accountXp >= 0
      ? Math.floor(ext.accountXp)
      : wins * 95;
  const rawStoredLevel =
    typeof ext.accountLevel === 'number' && Number.isFinite(ext.accountLevel)
      ? Math.max(MIN_ACCOUNT_LEVEL, Math.min(MAX_ACCOUNT_LEVEL, Math.floor(ext.accountLevel)))
      : MIN_ACCOUNT_LEVEL;
  const accountXp = Math.max(rawStoredXp, getTotalXpForLevel(rawStoredLevel));
  const levelState = computeAccountLevelState(accountXp);
  const accountLevel = Math.max(
    MIN_ACCOUNT_LEVEL,
    Math.min(MAX_ACCOUNT_LEVEL, levelState.level)
  );

  const ownedFighters = Array.isArray(user.ownedFighters)
    ? Array.from(new Set(user.ownedFighters.filter(isValidFighterId)))
    : (['luffy'] as FighterId[]);
  if (ownedFighters.length === 0) {
    ownedFighters.push('luffy');
  }
  const showcaseId = isValidFighterId(user.showcaseFighterId) ? user.showcaseFighterId : 'luffy';
  if (!ownedFighters.includes(showcaseId)) {
    ownedFighters.unshift(showcaseId);
  }
  const ownedFightersCount = Math.min(ALL_FIGHTER_IDS.length, ownedFighters.length);

  const ownedSkinsCount = Array.isArray(user.ownedSkins)
    ? Math.max(1, new Set(user.ownedSkins.filter((s) => typeof s === 'string' && s.trim())).size)
    : 1;

  const explicitIslands = Array.isArray(ext.clearedStoryIslands)
    ? Array.from(
        new Set(
          ext.clearedStoryIslands
            .map((n) => Math.floor(Number(n)))
            .filter((n) => Number.isFinite(n) && n >= 1 && n <= 8)
        )
      ).sort((a, b) => a - b)
    : [];

  let clearedStoryIslands = explicitIslands;
  const isSeededCaptain = user.ipHash === 'seed' || user.uid.startsWith('legend_');
  if (clearedStoryIslands.length === 0 && isSeededCaptain && wins > 0) {
    const derivedCount =
      bountyElo >= 3_000_000_000
        ? 8
        : bountyElo >= 2_000_000_000
          ? 7
          : bountyElo >= 1_200_000_000
            ? 6
            : bountyElo >= 700_000_000
              ? 5
              : bountyElo >= 300_000_000
                ? 4
                : Math.min(3, Math.max(1, Math.floor(wins / 15)));
    clearedStoryIslands = Array.from({ length: derivedCount }, (_, i) => i + 1);
  }

  return {
    bountyElo,
    rankTier,
    accountLevel,
    accountXp,
    ownedFighters,
    ownedFightersCount,
    ownedSkinsCount,
    clearedStoryIslands,
    clearedStoryIslandsCount: clearedStoryIslands.length,
  };
}

function toFriendSummaryCard(
  user: ServerUserAccount,
  viewerUid: string | null,
  getPresence?: (uid: string) => string,
  explicitStatus?: FriendshipStatus
): FriendSummaryCard {
  const vipStatus = resolvePlayerVipStatus(user);
  const { presence, roomCode, isOnline } = resolveUserPresenceString(user.uid, getPresence);
  const friendshipStatus = explicitStatus ?? resolveFriendshipStatus(viewerUid, user.uid);
  const { rankedRp, rankedRpQueues } = resolvePlayerRankedTelemetry(user);
  const prog = resolvePlayerProgressionAndCollection(user);
  const posterFrameId = resolveUserPosterFrame(user, vipStatus.subscriptionActive);
  const ext = user as UserWithExtendedProgression;
  const avatarFrameId = resolveAvatarFrameDefinition(
    ext.avatarFrameId,
    vipStatus.vipLevel,
    vipStatus.subscriptionActive
  ).id;
  const profileBannerTheme = resolveProfileBannerTheme(
    ext.profileBannerTheme,
    vipStatus.vipLevel,
    vipStatus.subscriptionActive
  ).id;
  const profileBio = sanitizeProfileBio(
    ext.profileBio,
    vipStatus.vipLevel,
    vipStatus.subscriptionActive
  );
  const isVip = vipStatus.vipLevel > 0 || vipStatus.subscriptionActive;
  const equippedPetId = user.equippedPetId ?? null;
  const equippedPetLevel = equippedPetId
    ? Math.max(1, Math.floor(Number(user.petLevels?.[equippedPetId]) || 1))
    : 1;
  const equippedShipId = isValidShipId(user.equippedShipId)
    ? user.equippedShipId
    : DEFAULT_STARTER_SHIP_ID;
  const equippedShipLevel = clampShipLevel(user.shipLevels?.[equippedShipId] ?? 1);
  const losses = Math.max(
    0,
    typeof user.losses === 'number' && Number.isFinite(user.losses)
      ? user.losses
      : Math.max(0, user.matchesPlayed - user.wins)
  );

  return {
    uid: user.uid,
    shortId: formatPlayerShortId(user.uid),
    username: user.username,
    referralCode: user.referralCode || '',
    bountyElo: prog.bountyElo,
    highestBounty: Math.max(user.highestBounty || 0, prog.bountyElo),
    rankTier: prog.rankTier,
    rankedRp,
    rankedRp1v1: rankedRpQueues.RANKED_1V1,
    rp1v1: rankedRpQueues.RANKED_1V1,
    rp2v2: rankedRpQueues.TREASURE_RUSH_2V2,
    rp3v3: rankedRpQueues.RANKED_3V3,
    rankedRpQueues,
    topRank: getTopRankPlace(user.uid),
    accountLevel: prog.accountLevel,
    accountXp: prog.accountXp,
    vipLevel: vipStatus.vipLevel,
    isVip,
    showcaseFighterId: user.showcaseFighterId || 'luffy',
    showcaseSkinId: user.showcaseSkinId || 'skin_default',
    posterFrameId,
    avatarFrameId,
    profileBannerTheme,
    profileBio,
    customAvatarUrl: user.customAvatarUrl ?? null,
    equippedPetId,
    equippedPetLevel,
    equippedShipId,
    equippedShipLevel,
    ownedFightersCount: prog.ownedFightersCount,
    ownedSkinsCount: prog.ownedSkinsCount,
    clearedStoryIslandsCount: prog.clearedStoryIslandsCount,
    clearedStoryIslands: prog.clearedStoryIslands,
    matchesPlayed: user.matchesPlayed,
    wins: user.wins,
    losses,
    winStreak: user.winStreak || 0,
    winRatePct: computeWinRatePct(user.wins, user.matchesPlayed),
    presence,
    roomCode,
    isOnline,
    isFriend: friendshipStatus === 'FRIEND',
    friendshipStatus,
  };
}

function resolveTargetUser(rawTarget: string): ServerUserAccount | undefined {
  if (!rawTarget || typeof rawTarget !== 'string') return undefined;
  let decoded = rawTarget.trim();
  try {
    decoded = decodeURIComponent(decoded).trim();
  } catch {
    // Keep raw trimmed string if malformed URI component
  }
  if (!decoded) return undefined;

  const db = liveOpsStore.getSnapshot();
  if (db.users[decoded]) {
    return db.users[decoded];
  }

  const clean = decoded.replace(/^[@#]+/, '').trim();
  if (!clean) return undefined;

  if (db.users[clean]) {
    return db.users[clean];
  }

  const byRef = liveOpsStore.getUserByReferralCode(clean);
  if (byRef) {
    return byRef;
  }

  const byRegUsername = liveOpsStore.findRegisteredUserByUsername(clean);
  if (byRegUsername) {
    return byRegUsername;
  }

  const cleanUpper = clean.toUpperCase();
  const cleanLower = clean.toLowerCase();

  let shortIdHit: ServerUserAccount | undefined;
  let usernameHit: ServerUserAccount | undefined;
  let prefixUidHit: ServerUserAccount | undefined;

  for (const user of Object.values(db.users)) {
    if (!user || !isRealUserAccount(user)) continue;

    if (user.uid.toLowerCase() === cleanLower) {
      return user;
    }

    const userShortNoHash = formatPlayerShortId(user.uid).slice(1);
    const clientFallbackShort = user.uid
      .replace(/^(pir_|cap_|usr_|guest_|bot_)/i, '')
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
      .slice(0, 8);
    const rawUidPrefix8 = user.uid.slice(0, 8).toUpperCase();
    if (
      !shortIdHit &&
      (userShortNoHash === cleanUpper ||
        clientFallbackShort === cleanUpper ||
        rawUidPrefix8 === cleanUpper)
    ) {
      shortIdHit = user;
    }

    if (!usernameHit && user.username.trim().toLowerCase() === cleanLower) {
      usernameHit = user;
    }

    if (!prefixUidHit && cleanLower.length >= 6 && user.uid.toLowerCase().startsWith(cleanLower)) {
      prefixUidHit = user;
    }
  }

  return shortIdHit ?? usernameHit ?? prefixUidHit;
}

function resolveHeroMasteryLevel(
  user: ServerUserAccount,
  fighterId: string,
  matchesPlayedWithHero: number
): number {
  const explicit = Math.max(0, Math.floor(Number(user.masteryLevels?.[fighterId]) || 0));
  if (matchesPlayedWithHero <= 0) {
    return Math.min(10, explicit);
  }
  const combatDerived = Math.min(10, 1 + Math.floor(matchesPlayedWithHero / 18));
  return Math.min(10, Math.max(explicit, combatDerived));
}

function buildHeroCareerLists(
  user: ServerUserAccount,
  record: UserSocialRecord
): {
  favoriteHeroes: FavoriteHeroStat[];
  allHeroStats: FavoriteHeroStat[];
} {
  const pinnedList = record.pinnedFavorites.filter(isValidFighterId).slice(0, MAX_PINNED_FAVORITES);
  const pinnedSet = new Set<string>(pinnedList);

  const candidateHeroIds = new Set<string>();
  for (const fid of pinnedList) {
    candidateHeroIds.add(fid);
  }
  for (const [fid, stat] of Object.entries(record.heroStats)) {
    if (isValidFighterId(fid) && stat && stat.matches > 0) {
      candidateHeroIds.add(fid);
    }
  }

  // Ensure brand-new 0-match accounts still display their starter/showcase trio cleanly
  if (candidateHeroIds.size < 3) {
    for (const fallbackHeroId of collectPlayerHeroPool(user, 3)) {
      candidateHeroIds.add(fallbackHeroId);
      if (candidateHeroIds.size >= 3) break;
    }
  }

  const statsByHero = new Map<string, FavoriteHeroStat>();
  for (const fid of candidateHeroIds) {
    const raw = record.heroStats[fid];
    const matches = raw ? Math.max(0, Math.floor(raw.matches)) : 0;
    const wins = raw ? Math.min(matches, Math.max(0, Math.floor(raw.wins))) : 0;
    const isPinned = pinnedSet.has(fid);
    statsByHero.set(fid, {
      fighterId: fid,
      matches,
      matchesPlayed: matches,
      wins,
      winRatePct: computeWinRatePct(wins, matches),
      masteryLevel: resolveHeroMasteryLevel(user, fid, matches),
      masteryPoints: user.heroMastery?.[fid]?.points ?? 0,
      isPinned,
      isPinnedFavorite: isPinned,
    });
  }

  const allHeroStats = Array.from(statsByHero.values()).sort((a, b) => {
    if (b.matches !== a.matches) return b.matches - a.matches;
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.winRatePct !== a.winRatePct) return b.winRatePct - a.winRatePct;
    if (b.isPinned !== a.isPinned) return Number(b.isPinned) - Number(a.isPinned);
    if (a.fighterId === user.showcaseFighterId) return -1;
    if (b.fighterId === user.showcaseFighterId) return 1;
    return b.masteryLevel - a.masteryLevel;
  });

  const favoriteHeroes: FavoriteHeroStat[] = [];
  const chosenFavSet = new Set<string>();

  for (const pinnedId of pinnedList) {
    const stat = statsByHero.get(pinnedId);
    if (stat && !chosenFavSet.has(pinnedId)) {
      favoriteHeroes.push(stat);
      chosenFavSet.add(pinnedId);
      if (favoriteHeroes.length >= 3) break;
    }
  }

  for (const stat of allHeroStats) {
    if (favoriteHeroes.length >= 3) break;
    if (!chosenFavSet.has(stat.fighterId)) {
      favoriteHeroes.push(stat);
      chosenFavSet.add(stat.fighterId);
    }
  }

  return { favoriteHeroes, allHeroStats };
}

// ==================== EXPORTED SOCIAL & PROFILE ENGINE APIS ====================

/**
 * 1. Searches players by `uid`, `#shortId` (with or without `#`), `username` (case-insensitive substring),
 *    and `referralCode`. When `rawQuery` is empty, returns Top Online + Active Registered Captains!
 */
export function searchPlayers(
  viewerUid: string | null,
  rawQuery: string,
  getPresence?: (uid: string) => string
): FriendSummaryCard[] {
  const db = liveOpsStore.getSnapshot();
  const trimmed = (rawQuery ?? '').trim();

  if (!trimmed) {
    const candidates: Array<{ user: ServerUserAccount; isOnline: boolean }> = [];
    for (const user of Object.values(db.users)) {
      if (!user || user.uid === viewerUid || !isRealHumanPlayerAccount(user)) continue;
      const { isOnline } = resolveUserPresenceString(user.uid, getPresence);
      candidates.push({ user, isOnline });
    }

    candidates.sort((a, b) => {
      if (b.isOnline !== a.isOnline) return Number(b.isOnline) - Number(a.isOnline);
      const regDiff = Number(!b.user.isGuest) - Number(!a.user.isGuest);
      if (regDiff !== 0) return regDiff;
      return b.user.bountyElo - a.user.bountyElo;
    });

    return candidates
      .slice(0, SEARCH_RESULT_LIMIT)
      .map((item) => toFriendSummaryCard(item.user, viewerUid, getPresence));
  }

  const qLower = trimmed.toLowerCase();
  const qClean = trimmed.replace(/^[@#]+/, '').trim();
  if (!qClean) return [];

  const qCleanLower = qClean.toLowerCase();
  const qCleanUpper = qClean.toUpperCase();

  const scored: Array<{
    user: ServerUserAccount;
    score: number;
    isOnline: boolean;
  }> = [];

  for (const user of Object.values(db.users)) {
    if (!user || !isRealUserAccount(user)) continue;

    const uidLower = user.uid.toLowerCase();
    const shortNoHash = formatPlayerShortId(user.uid).slice(1);
    const clientFallbackShort = user.uid
      .replace(/^(pir_|cap_|usr_|guest_|bot_)/i, '')
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
      .slice(0, 8);
    const rawUid8 = user.uid.slice(0, 8).toUpperCase();
    const usernameLower = user.username.trim().toLowerCase();
    const refUpper = (user.referralCode || '').trim().toUpperCase();

    let score = 0;
    if (uidLower === qLower || uidLower === qCleanLower) {
      score = 1000;
    } else if (
      shortNoHash === qCleanUpper ||
      clientFallbackShort === qCleanUpper ||
      rawUid8 === qCleanUpper
    ) {
      score = 980;
    } else if (refUpper && refUpper === qCleanUpper) {
      score = 960;
    } else if (usernameLower === qLower || usernameLower === qCleanLower) {
      score = 940;
    } else if (usernameLower.startsWith(qCleanLower)) {
      score = 800;
    } else if (qCleanUpper.length >= 2 && shortNoHash.startsWith(qCleanUpper)) {
      score = 760;
    } else if (qCleanUpper.length >= 3 && refUpper.startsWith(qCleanUpper)) {
      score = 720;
    } else if (usernameLower.includes(qCleanLower)) {
      score = 650;
    } else if (uidLower.includes(qCleanLower)) {
      score = 600;
    } else if (qCleanUpper.length >= 3 && shortNoHash.includes(qCleanUpper)) {
      score = 580;
    }

    if (score > 0) {
      const { isOnline } = resolveUserPresenceString(user.uid, getPresence);
      scored.push({ user, score, isOnline });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.isOnline !== a.isOnline) return Number(b.isOnline) - Number(a.isOnline);
    return b.user.bountyElo - a.user.bountyElo;
  });

  return scored
    .slice(0, SEARCH_RESULT_LIMIT)
    .map((item) => toFriendSummaryCard(item.user, viewerUid, getPresence));
}

/**
 * 2. Returns complete Friends Hub payload for `viewerUid`:
 *    `myProfileCard`, `friends`, `incomingRequests`, `outgoingRequests`, and `suggested`.
 */
export function getFriendsHubData(
  viewerUid: string,
  getPresence?: (uid: string) => string
): FriendsHubData {
  const db = liveOpsStore.getSnapshot();
  const viewerUser = db.users[viewerUid];
  if (!viewerUser) {
    throw new Error('Không tìm thấy hồ sơ Thuyền Trưởng của bạn.');
  }

  const viewerRecord = socialStore.getOrCreateRecord(viewerUid);
  syncUnifiedFriendUids(viewerUser, viewerRecord);
  ensureSeededCareerIfEmpty(viewerUser);

  const myProfileCard = toFriendSummaryCard(viewerUser, viewerUid, getPresence, 'SELF');

  const excludedFromSuggested = new Set<string>([viewerUid]);

  const friends: FriendSummaryCard[] = [];
  for (const friendUid of viewerRecord.friendUids) {
    const friendUser = db.users[friendUid];
    if (!friendUser || friendUid === viewerUid) continue;
    excludedFromSuggested.add(friendUid);
    friends.push(toFriendSummaryCard(friendUser, viewerUid, getPresence, 'FRIEND'));
  }
  friends.sort((a, b) => {
    if (b.isOnline !== a.isOnline) return Number(b.isOnline) - Number(a.isOnline);
    return b.bountyElo - a.bountyElo;
  });

  const incomingRequests: IncomingFriendRequestCard[] = [];
  for (const req of viewerRecord.incomingRequests) {
    const senderUser = db.users[req.fromUid];
    if (!senderUser || excludedFromSuggested.has(req.fromUid)) continue;
    excludedFromSuggested.add(req.fromUid);
    incomingRequests.push({
      ...toFriendSummaryCard(senderUser, viewerUid, getPresence, 'INCOMING_PENDING'),
      sentAt: req.sentAt,
    });
  }
  incomingRequests.sort((a, b) => b.sentAt.localeCompare(a.sentAt));

  const outgoingRequests: FriendSummaryCard[] = [];
  for (const outUid of viewerRecord.outgoingRequests) {
    const outUser = db.users[outUid];
    if (!outUser || excludedFromSuggested.has(outUid)) continue;
    excludedFromSuggested.add(outUid);
    outgoingRequests.push(toFriendSummaryCard(outUser, viewerUid, getPresence, 'OUTGOING_PENDING'));
  }
  outgoingRequests.sort((a, b) => {
    if (b.isOnline !== a.isOnline) return Number(b.isOnline) - Number(a.isOnline);
    return b.bountyElo - a.bountyElo;
  });

  const suggestedCandidates: Array<{
    user: ServerUserAccount;
    isOnline: boolean;
    isCrewmate: boolean;
  }> = [];

  for (const candidate of Object.values(db.users)) {
    if (
      !candidate ||
      excludedFromSuggested.has(candidate.uid) ||
      !isRealHumanPlayerAccount(candidate)
    ) {
      continue;
    }
    const isCrewmate =
      candidate.referredByUid === viewerUid || viewerUser.referredByUid === candidate.uid;
    const { isOnline } = resolveUserPresenceString(candidate.uid, getPresence);
    suggestedCandidates.push({ user: candidate, isOnline, isCrewmate });
  }

  suggestedCandidates.sort((a, b) => {
    if (b.isCrewmate !== a.isCrewmate) return Number(b.isCrewmate) - Number(a.isCrewmate);
    if (b.isOnline !== a.isOnline) return Number(b.isOnline) - Number(a.isOnline);
    const regDiff = Number(!b.user.isGuest) - Number(!a.user.isGuest);
    if (regDiff !== 0) return regDiff;
    return b.user.bountyElo - a.user.bountyElo;
  });

  const suggested = suggestedCandidates
    .slice(0, SUGGESTED_FRIENDS_LIMIT)
    .map((item) => toFriendSummaryCard(item.user, viewerUid, getPresence, 'NONE'));

  return {
    myProfileCard,
    friends,
    incomingRequests,
    outgoingRequests,
    suggested,
  };
}

function linkMutualFriendsInternal(
  viewerUser: ServerUserAccount,
  targetUser: ServerUserAccount
): void {
  const viewerRecord = socialStore.getOrCreateRecord(viewerUser.uid);
  const targetRecord = socialStore.getOrCreateRecord(targetUser.uid);

  syncUnifiedFriendUids(viewerUser, viewerRecord);
  syncUnifiedFriendUids(targetUser, targetRecord);

  const prependUnique = (list: string[], id: string) => {
    const filtered = list.filter((x) => x !== id);
    filtered.unshift(id);
    if (filtered.length > MAX_FRIENDS_PER_USER) {
      filtered.length = MAX_FRIENDS_PER_USER;
    }
    return filtered;
  };

  viewerRecord.friendUids = prependUnique(viewerRecord.friendUids, targetUser.uid);
  targetRecord.friendUids = prependUnique(targetRecord.friendUids, viewerUser.uid);

  viewerRecord.incomingRequests = viewerRecord.incomingRequests.filter(
    (r) => r.fromUid !== targetUser.uid
  );
  viewerRecord.outgoingRequests = viewerRecord.outgoingRequests.filter(
    (id) => id !== targetUser.uid
  );
  targetRecord.incomingRequests = targetRecord.incomingRequests.filter(
    (r) => r.fromUid !== viewerUser.uid
  );
  targetRecord.outgoingRequests = targetRecord.outgoingRequests.filter(
    (id) => id !== viewerUser.uid
  );

  // Synchronize onto liveOpsStore user objects so `/api/social/friends` shares 100% unified state
  (viewerUser as UserWithUnifiedFriends).friendUids = [...viewerRecord.friendUids];
  (targetUser as UserWithUnifiedFriends).friendUids = [...targetRecord.friendUids];

  socialStore.scheduleFlush();
  liveOpsStore.scheduleFlush();
}

/**
 * 3. Adds or requests a friend by `UID`, `#shortId`, `username`, or `referralCode`.
 *    - Defaults to smooth mutual friend linking (`autoAcceptMutual = true` when omitted) so searching
 *      any captain and clicking "➕ Kết Bạn" immediately links both captains in "Bạn Bè Của Tôi"!
 *    - Also auto-accepts incoming requests and seeded captains when `autoAcceptMutual === false`,
 *      while creating real `incomingRequests` / `outgoingRequests` if `autoAcceptMutual === false`
 *      is explicitly passed for human-to-human pending invite flows.
 */
export function addOrRequestFriend(
  viewerUid: string,
  targetQueryOrUid: string,
  autoAcceptMutual = false,
  getPresence?: (uid: string) => string
): FriendMutationResult {
  const db = liveOpsStore.getSnapshot();
  const viewerUser = db.users[viewerUid];
  if (!viewerUser) {
    throw new Error('Không tìm thấy hồ sơ Thuyền Trưởng của bạn.');
  }

  const rawQuery = (targetQueryOrUid ?? '').trim();
  const cleanQuery = rawQuery.replace(/^[@#]+/, '').trim();
  if (cleanQuery.length < 2 || cleanQuery.length > 64) {
    throw new Error(
      'Vui lòng nhập ID, #ShortID, Tên Thuyền Trưởng hoặc Mã Đồng Đội (tối thiểu 2 ký tự).'
    );
  }

  const targetUser = resolveTargetUser(rawQuery);
  if (!targetUser) {
    throw new Error('Không tìm thấy Thuyền Trưởng khớp với ID, Tên hoặc Mã Đồng Đội này.');
  }

  if (targetUser.uid === viewerUser.uid) {
    throw new Error('Bạn không thể tự kết bạn với chính mình!');
  }

  const viewerRecord = socialStore.getOrCreateRecord(viewerUser.uid);
  const targetRecord = socialStore.getOrCreateRecord(targetUser.uid);
  syncUnifiedFriendUids(viewerUser, viewerRecord);
  syncUnifiedFriendUids(targetUser, targetRecord);

  // Already friends
  if (viewerRecord.friendUids.includes(targetUser.uid)) {
    linkMutualFriendsInternal(viewerUser, targetUser);
    const targetCard = toFriendSummaryCard(targetUser, viewerUid, getPresence, 'FRIEND');
    const messageVi = `${targetUser.username} đã có trong danh sách bạn bè của bạn!`;
    return {
      ok: true,
      action: 'ALREADY_FRIEND',
      status: 'FRIEND',
      friendshipStatus: 'FRIEND',
      message: messageVi,
      messageVi,
      added: targetCard,
      friend: targetCard,
      target: targetCard,
      addedFriend: targetCard,
      hub: getFriendsHubData(viewerUid, getPresence),
    };
  }

  const hadIncomingFromTarget = viewerRecord.incomingRequests.some(
    (req) => req.fromUid === targetUser.uid
  );
  const shouldInstantAccept = Boolean(autoAcceptMutual) || hadIncomingFromTarget;

  if (shouldInstantAccept) {
    linkMutualFriendsInternal(viewerUser, targetUser);
    const targetCard = toFriendSummaryCard(targetUser, viewerUid, getPresence, 'FRIEND');
    const action = hadIncomingFromTarget ? 'REQUEST_ACCEPTED' : 'FRIEND_ADDED';
    const messageVi = hadIncomingFromTarget
      ? `Đã chấp nhận lời mời kết bạn của ${targetUser.username}!`
      : `Đã kết bạn thành công với ${targetUser.username} (${formatPlayerShortId(targetUser.uid)})!`;

    return {
      ok: true,
      action,
      status: 'FRIEND',
      friendshipStatus: 'FRIEND',
      message: messageVi,
      messageVi,
      added: targetCard,
      friend: targetCard,
      target: targetCard,
      addedFriend: targetCard,
      hub: getFriendsHubData(viewerUid, getPresence),
    };
  }

  // Pending request flow when `autoAcceptMutual === false` is explicitly requested
  const nowIso = new Date().toISOString();
  if (!viewerRecord.outgoingRequests.includes(targetUser.uid)) {
    viewerRecord.outgoingRequests.unshift(targetUser.uid);
    if (viewerRecord.outgoingRequests.length > MAX_REQUESTS_PER_USER) {
      viewerRecord.outgoingRequests.length = MAX_REQUESTS_PER_USER;
    }
  }
  if (!targetRecord.incomingRequests.some((req) => req.fromUid === viewerUser.uid)) {
    targetRecord.incomingRequests.unshift({
      fromUid: viewerUser.uid,
      sentAt: nowIso,
    });
    if (targetRecord.incomingRequests.length > MAX_REQUESTS_PER_USER) {
      targetRecord.incomingRequests.length = MAX_REQUESTS_PER_USER;
    }
  }
  socialStore.scheduleFlush();

  const targetCard = toFriendSummaryCard(targetUser, viewerUid, getPresence, 'OUTGOING_PENDING');
  const messageVi = `Đã gửi lời mời kết bạn tới ${targetUser.username}!`;
  return {
    ok: true,
    action: 'REQUEST_SENT',
    status: 'OUTGOING_PENDING',
    friendshipStatus: 'OUTGOING_PENDING',
    message: messageVi,
    messageVi,
    added: targetCard,
    friend: targetCard,
    target: targetCard,
    hub: getFriendsHubData(viewerUid, getPresence),
  };
}

export function acceptFriendRequest(
  viewerUid: string,
  fromUidOrQuery: string,
  getPresence?: (uid: string) => string
): FriendMutationResult {
  const targetUser = resolveTargetUser(fromUidOrQuery);
  if (!targetUser) {
    throw new Error('Không tìm thấy Thuyền Trưởng đang gửi lời mời kết bạn này.');
  }
  const viewerRecord = socialStore.getOrCreateRecord(viewerUid);
  const hasIncoming = viewerRecord.incomingRequests.some((req) => req.fromUid === targetUser.uid);
  if (!hasIncoming) {
    throw new Error('Không tìm thấy lời mời kết bạn đang chờ từ người chơi này.');
  }
  return addOrRequestFriend(viewerUid, targetUser.uid, true, getPresence);
}

export function declineFriendRequest(
  viewerUid: string,
  targetUidOrQuery: string,
  getPresence?: (uid: string) => string
): FriendMutationResult {
  const db = liveOpsStore.getSnapshot();
  const viewerUser = db.users[viewerUid];
  if (!viewerUser) {
    throw new Error('Không tìm thấy hồ sơ Thuyền Trưởng của bạn.');
  }

  const resolvedTarget = resolveTargetUser(targetUidOrQuery);
  const resolvedUid = resolvedTarget?.uid ?? targetUidOrQuery.trim();

  const viewerRecord = socialStore.getOrCreateRecord(viewerUid);
  viewerRecord.incomingRequests = viewerRecord.incomingRequests.filter(
    (r) => r.fromUid !== resolvedUid
  );
  viewerRecord.outgoingRequests = viewerRecord.outgoingRequests.filter((id) => id !== resolvedUid);

  if (db.users[resolvedUid]) {
    const targetRecord = socialStore.getOrCreateRecord(resolvedUid);
    targetRecord.incomingRequests = targetRecord.incomingRequests.filter(
      (r) => r.fromUid !== viewerUid
    );
    targetRecord.outgoingRequests = targetRecord.outgoingRequests.filter((id) => id !== viewerUid);
  }
  socialStore.scheduleFlush();

  const targetCard = resolvedTarget
    ? toFriendSummaryCard(resolvedTarget, viewerUid, getPresence, 'NONE')
    : undefined;
  const messageVi = 'Đã hủy lời mời kết bạn.';
  return {
    ok: true,
    action: 'REQUEST_DECLINED',
    status: 'NONE',
    friendshipStatus: 'NONE',
    message: messageVi,
    messageVi,
    target: targetCard,
    hub: getFriendsHubData(viewerUid, getPresence),
  };
}

/**
 * 4. Removes mutual friend link (and any pending requests) between `viewerUid` and `targetUid`,
 *    keeping both `social_profiles.json` and `liveOpsStore` friend arrays 100% synchronized.
 */
export function removeFriendLink(
  viewerUid: string,
  targetUid: string,
  getPresence?: (uid: string) => string
): FriendMutationResult {
  const db = liveOpsStore.getSnapshot();
  const viewerUser = db.users[viewerUid];
  if (!viewerUser) {
    throw new Error('Không tìm thấy hồ sơ Thuyền Trưởng của bạn.');
  }

  const resolvedTarget = resolveTargetUser(targetUid);
  const cleanTargetUid = resolvedTarget?.uid ?? (targetUid ?? '').trim();
  if (!cleanTargetUid) {
    throw new Error('Thiếu thông tin bạn bè cần xóa.');
  }

  const viewerRecord = socialStore.getOrCreateRecord(viewerUid);
  syncUnifiedFriendUids(viewerUser, viewerRecord);

  viewerRecord.friendUids = viewerRecord.friendUids.filter((id) => id !== cleanTargetUid);
  viewerRecord.incomingRequests = viewerRecord.incomingRequests.filter(
    (r) => r.fromUid !== cleanTargetUid
  );
  viewerRecord.outgoingRequests = viewerRecord.outgoingRequests.filter(
    (id) => id !== cleanTargetUid
  );
  (viewerUser as UserWithUnifiedFriends).friendUids = [...viewerRecord.friendUids];

  const targetUser = db.users[cleanTargetUid];
  if (targetUser) {
    const targetRecord = socialStore.getOrCreateRecord(cleanTargetUid);
    syncUnifiedFriendUids(targetUser, targetRecord);
    targetRecord.friendUids = targetRecord.friendUids.filter((id) => id !== viewerUid);
    targetRecord.incomingRequests = targetRecord.incomingRequests.filter(
      (r) => r.fromUid !== viewerUid
    );
    targetRecord.outgoingRequests = targetRecord.outgoingRequests.filter((id) => id !== viewerUid);
    (targetUser as UserWithUnifiedFriends).friendUids = [...targetRecord.friendUids];
  }

  socialStore.scheduleFlush();
  liveOpsStore.scheduleFlush();

  const targetCard = targetUser
    ? toFriendSummaryCard(targetUser, viewerUid, getPresence, 'NONE')
    : undefined;
  const messageVi = targetUser
    ? `Đã xóa ${targetUser.username} khỏi danh sách bạn bè.`
    : 'Đã xóa khỏi danh sách bạn bè.';

  return {
    ok: true,
    action: 'REMOVED',
    status: 'NONE',
    friendshipStatus: 'NONE',
    message: messageVi,
    messageVi,
    target: targetCard,
    hub: getFriendsHubData(viewerUid, getPresence),
  };
}

/**
 * 5. Builds the full `PlayerProfileDossier` for any captain by `uid`, `#shortId`, `username`, or `referralCode`,
 *    including Favorite Heroes (top 3), per-hero career win rates, and recent Match History (latest 20).
 */
export function getPlayerProfileDossier(
  viewerUid: string | null,
  targetIdOrUsername: string,
  getPresence?: (uid: string) => string
): PlayerProfileDossier | null {
  const db = liveOpsStore.getSnapshot();
  const cleanInput = (targetIdOrUsername ?? '').trim();

  const targetUser =
    (!cleanInput ||
      cleanInput.toLowerCase() === 'me' ||
      cleanInput.toLowerCase() === 'self') &&
    viewerUid
      ? db.users[viewerUid]
      : resolveTargetUser(cleanInput);

  if (!targetUser) {
    return null;
  }

  const record = socialStore.getOrCreateRecord(targetUser.uid);
  syncUnifiedFriendUids(targetUser, record);
  ensureSeededCareerIfEmpty(targetUser);

  const vipStatus = resolvePlayerVipStatus(targetUser);
  const { presence, roomCode, isOnline } = resolveUserPresenceString(targetUser.uid, getPresence);
  const friendshipStatus = resolveFriendshipStatus(viewerUid, targetUser.uid);
  const { favoriteHeroes, allHeroStats } = buildHeroCareerLists(targetUser, record);

  const posterFrameId = resolveUserPosterFrame(targetUser, vipStatus.subscriptionActive);
  const ext = targetUser as UserWithExtendedProgression;
  const avatarFrameId = resolveAvatarFrameDefinition(
    ext.avatarFrameId,
    vipStatus.vipLevel,
    vipStatus.subscriptionActive
  ).id;
  const profileBannerTheme = resolveProfileBannerTheme(
    ext.profileBannerTheme,
    vipStatus.vipLevel,
    vipStatus.subscriptionActive
  ).id;
  const profileBio = sanitizeProfileBio(
    ext.profileBio,
    vipStatus.vipLevel,
    vipStatus.subscriptionActive
  );
  const { rankedRp, rankedRpQueues } = resolvePlayerRankedTelemetry(targetUser);
  const prog = resolvePlayerProgressionAndCollection(targetUser);
  const isVip = vipStatus.vipLevel > 0 || vipStatus.subscriptionActive;
  const equippedPetId = targetUser.equippedPetId ?? null;
  const equippedPetLevel = equippedPetId
    ? Math.max(1, Math.floor(Number(targetUser.petLevels?.[equippedPetId]) || 1))
    : 1;
  const equippedShipId = isValidShipId(targetUser.equippedShipId)
    ? targetUser.equippedShipId
    : DEFAULT_STARTER_SHIP_ID;
  const equippedShipLevel = clampShipLevel(targetUser.shipLevels?.[equippedShipId] ?? 1);

  const losses = Math.max(
    0,
    typeof targetUser.losses === 'number' && Number.isFinite(targetUser.losses)
      ? targetUser.losses
      : Math.max(0, targetUser.matchesPlayed - targetUser.wins)
  );

  return {
    uid: targetUser.uid,
    shortId: formatPlayerShortId(targetUser.uid),
    username: targetUser.username,
    referralCode: targetUser.referralCode || '',
    isGuest: Boolean(targetUser.isGuest),
    isOnline,
    presence,
    roomCode,
    bountyElo: prog.bountyElo,
    highestBounty: Math.max(targetUser.highestBounty || 0, prog.bountyElo),
    rankTier: prog.rankTier,
    rankedRp,
    rankedRp1v1: rankedRpQueues.RANKED_1V1,
    rp1v1: rankedRpQueues.RANKED_1V1,
    rp2v2: rankedRpQueues.TREASURE_RUSH_2V2,
    rp3v3: rankedRpQueues.RANKED_3V3,
    rankedRpQueues,
    topRank: getTopRankPlace(targetUser.uid),
    accountLevel: prog.accountLevel,
    accountXp: prog.accountXp,
    vipLevel: vipStatus.vipLevel,
    isVip,
    matchesPlayed: targetUser.matchesPlayed,
    wins: targetUser.wins,
    losses,
    winRatePct: computeWinRatePct(targetUser.wins, targetUser.matchesPlayed),
    winStreak: targetUser.winStreak || 0,
    ownedFightersCount: prog.ownedFightersCount,
    totalFightersCount: ALL_FIGHTER_IDS.length,
    ownedFighters: prog.ownedFighters,
    ownedSkinsCount: prog.ownedSkinsCount,
    clearedStoryIslandsCount: prog.clearedStoryIslandsCount,
    clearedStoryIslands: prog.clearedStoryIslands,
    ownedPetsCount: Array.isArray(targetUser.ownedPets) ? targetUser.ownedPets.length : 0,
    equippedPetId,
    equippedPetLevel,
    ownedShipsCount: Array.isArray(targetUser.ownedShips) ? targetUser.ownedShips.length : 1,
    equippedShipId,
    equippedShipLevel,
    showcaseFighterId: targetUser.showcaseFighterId || 'luffy',
    showcaseSkinId: targetUser.showcaseSkinId || 'skin_default',
    posterFrameId,
    avatarFrameId,
    profileBannerTheme,
    profileBio,
    customAvatarUrl: targetUser.customAvatarUrl ?? null,
    favoriteFighterIds: record.pinnedFavorites.filter(isValidFighterId).slice(0, MAX_PINNED_FAVORITES),
    favoriteHeroes,
    allHeroStats,
    matchHistory: record.matchHistory.slice(0, PROFILE_DOSSIER_HISTORY_LIMIT),
    friendsCount: record.friendUids.length,
    isFriend: friendshipStatus === 'FRIEND',
    friendshipStatus,
    createdAt: targetUser.createdAt,
  };
}

/**
 * 6. Pins up to 3 `FighterId`s as the player's Favorite Heroes on their public profile dossier.
 */
export function setPlayerFavoriteHeroes(
  uid: string,
  fighterIds: string[],
  getPresence?: (uid: string) => string
): PlayerProfileDossier | null {
  const user = liveOpsStore.getSnapshot().users[uid];
  if (!user) return null;

  const cleanPinned: FighterId[] = [];
  if (Array.isArray(fighterIds)) {
    for (const rawId of fighterIds) {
      if (typeof rawId !== 'string') continue;
      const trimmed = rawId.trim();
      if (isValidFighterId(trimmed) && !cleanPinned.includes(trimmed)) {
        cleanPinned.push(trimmed);
        if (cleanPinned.length >= MAX_PINNED_FAVORITES) break;
      }
    }
  }

  const record = socialStore.getOrCreateRecord(uid);
  record.pinnedFavorites = cleanPinned;
  socialStore.scheduleFlush();

  return getPlayerProfileDossier(uid, uid, getPresence);
}

/**
 * 7. Prepends a live completed match onto `uid`'s career history (capped at 30) and increments
 *    authoritative per-hero stats (`matches`, `wins`, `maxCombo`, `totalDamage`) and the hero's mastery.
 */
export function recordMatchHistoryForUser(
  uid: string,
  entry: RecordMatchHistoryInput
): number {
  const user = liveOpsStore.getSnapshot().users[uid];
  if (!user) return 0;

  const record = socialStore.getOrCreateRecord(uid);

  const matchId =
    typeof entry.matchId === 'string' && entry.matchId.trim()
      ? entry.matchId.trim()
      : `m_${crypto.randomUUID().slice(0, 12)}`;

  if (record.matchHistory.some((existing) => existing.matchId === matchId)) {
    return 0;
  }

  const heroCandidate = entry.heroId || entry.playerFighterId || '';
  const heroId: FighterId = isValidFighterId(heroCandidate)
    ? heroCandidate
    : isValidFighterId(user.showcaseFighterId)
      ? user.showcaseFighterId
      : 'luffy';

  const oppHeroCandidate = entry.opponentHeroId || entry.opponentFighterId || '';
  const opponentHeroId: FighterId = isValidFighterId(oppHeroCandidate)
    ? oppHeroCandidate
    : 'zoro';

  const mode = entry.mode && entry.mode.trim() ? entry.mode.trim() : 'RANKED_1V1';
  const modeLabelVi =
    entry.modeLabelVi && entry.modeLabelVi.trim()
      ? entry.modeLabelVi.trim()
      : formatMatchModeLabelVi(mode);

  const damageDealt = Math.max(0, Math.round(Number(entry.damageDealt) || 0));
  const maxCombo = Math.max(0, Math.floor(Number(entry.maxCombo) || 0));
  const bountyDelta = Math.round(Number(entry.bountyDelta) || 0);
  const playedAt =
    typeof entry.playedAt === 'string' && entry.playedAt.trim()
      ? entry.playedAt
      : new Date().toISOString();

  const normalizedEntry: MatchHistoryEntry = {
    matchId,
    mode,
    modeLabelVi,
    didWin: Boolean(entry.didWin),
    isMvp: Boolean(entry.isMvp),
    heroId,
    playerFighterId: heroId,
    opponentName:
      entry.opponentName && entry.opponentName.trim()
        ? entry.opponentName.trim()
        : 'Đối Thủ Đại Hải Trình',
    opponentHeroId,
    opponentFighterId: opponentHeroId,
    damageDealt,
    maxCombo,
    bountyDelta,
    playedAt,
  };

  record.matchHistory.unshift(normalizedEntry);
  if (record.matchHistory.length > MAX_MATCH_HISTORY_PER_USER) {
    record.matchHistory.length = MAX_MATCH_HISTORY_PER_USER;
  }

  const prevAgg = record.heroStats[heroId] ?? {
    matches: 0,
    wins: 0,
    maxCombo: 0,
    totalDamage: 0,
  };
  prevAgg.matches += 1;
  if (normalizedEntry.didWin) {
    prevAgg.wins = Math.min(prevAgg.matches, prevAgg.wins + 1);
  }
  prevAgg.maxCombo = Math.max(prevAgg.maxCombo, maxCombo);
  prevAgg.totalDamage += damageDealt;
  record.heroStats[heroId] = prevAgg;

  // Mastery only for matches this server refereed: the result of an offline match is the browser's word.
  let masteryGain = 0;
  if (mode !== 'PVE_OFFLINE') {
    masteryGain = grantHeroMastery(user, {
      matchId,
      heroId: heroCandidate,
      didWin: normalizedEntry.didWin,
      isMvp: normalizedEntry.isMvp,
      isPve: entry.hasBots || mode === 'COOP_BOSS_RAID',
    });
    liveOpsStore.scheduleFlush();
  }

  socialStore.scheduleFlush();
  return masteryGain;
}

export interface UpdatePlayerAvatarInput {
  showcaseFighterId?: string;
  customAvatarUrl?: string | null;
  avatarFrameId?: string;
  profileBannerTheme?: string;
  profileBio?: string;
}

export interface UpdatePlayerAvatarResult {
  ok: true;
  showcaseFighterId: FighterId;
  customAvatarUrl: string | null;
  avatarFrameId: string;
  profileBannerTheme: string;
  profileBio: string;
  user: ServerUserAccount;
}

/**
 * Validates an uploaded avatar image data URL (`null` clears back to hero portrait;
 * otherwise strictly `data:image/(png|jpeg|jpg|webp);base64,...` within `MAX_CUSTOM_AVATAR_BYTES`).
 */
export function validateCustomAvatarUrlInput(raw: unknown): string | null {
  if (raw === null) return null;
  if (typeof raw !== 'string') {
    throw new Error('Định dạng ảnh đại diện không hợp lệ (chỉ hỗ trợ PNG, JPEG hoặc WebP).');
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error('Dữ liệu ảnh đại diện rỗng hoặc không hợp lệ.');
  }
  if (
    trimmed.length > MAX_CUSTOM_AVATAR_BYTES ||
    Buffer.byteLength(trimmed, 'utf8') > MAX_CUSTOM_AVATAR_BYTES
  ) {
    throw new Error(
      'Ảnh đại diện vượt quá giới hạn dung lượng (~400KB). Vui lòng chọn ảnh nhỏ hơn.'
    );
  }
  if (!CUSTOM_AVATAR_DATA_URL_REGEX.test(trimmed)) {
    throw new Error(
      'Định dạng ảnh không được hỗ trợ. Chỉ chấp nhận data:image/(png|jpeg|webp);base64,...'
    );
  }
  return trimmed;
}

/**
 * 8. Updates the authenticated captain's `showcaseFighterId` and/or sanitized `customAvatarUrl`
 *    and flushes cleanly to persistent disk storage.
 */
export async function updatePlayerAvatar(
  uid: string,
  input: UpdatePlayerAvatarInput
): Promise<UpdatePlayerAvatarResult> {
  const hasFighterUpdate = input.showcaseFighterId !== undefined;
  const hasCustomUrlUpdate = input.customAvatarUrl !== undefined;
  const hasFrameUpdate = input.avatarFrameId !== undefined;
  const hasBannerUpdate = input.profileBannerTheme !== undefined;
  const hasBioUpdate = input.profileBio !== undefined;

  if (
    !hasFighterUpdate &&
    !hasCustomUrlUpdate &&
    !hasFrameUpdate &&
    !hasBannerUpdate &&
    !hasBioUpdate
  ) {
    throw new Error('Vui lòng chọn tướng đại diện, ảnh tải lên hoặc tuỳ chỉnh hồ sơ cần lưu.');
  }

  let nextFighterId: FighterId | undefined;
  if (hasFighterUpdate) {
    const trimmedFighter =
      typeof input.showcaseFighterId === 'string' ? input.showcaseFighterId.trim() : '';
    if (!isValidFighterId(trimmedFighter)) {
      throw new Error('Tướng đại diện không hợp lệ trong danh sách 43 nhân vật.');
    }
    nextFighterId = trimmedFighter;
  }

  let nextCustomAvatarUrl: string | null | undefined;
  if (hasCustomUrlUpdate) {
    nextCustomAvatarUrl = validateCustomAvatarUrlInput(input.customAvatarUrl);
  }

  const updatedUser = await liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) {
      throw new Error('Không tìm thấy tài khoản Thuyền Trưởng.');
    }

    const vipStatus = resolvePlayerVipStatus(user);
    if (nextFighterId !== undefined) {
      user.showcaseFighterId = nextFighterId;
      const fighterSkin = user.loadouts?.[nextFighterId]?.equippedSkinId;
      user.showcaseSkinId =
        typeof fighterSkin === 'string' && fighterSkin.trim() ? fighterSkin.trim() : 'skin_default';
    }

    if (nextCustomAvatarUrl !== undefined) {
      user.customAvatarUrl = nextCustomAvatarUrl;
    }

    if (hasFrameUpdate && typeof input.avatarFrameId === 'string') {
      const requestedFrame = input.avatarFrameId.trim();
      if (!isAvatarFrameUnlocked(requestedFrame, vipStatus.vipLevel, vipStatus.subscriptionActive)) {
        throw new Error('Viền Avatar VIP này yêu cầu cấp VIP cao hơn để mở khóa!');
      }
      user.avatarFrameId = requestedFrame;
    }

    if (hasBannerUpdate && typeof input.profileBannerTheme === 'string') {
      const requestedBanner = input.profileBannerTheme.trim();
      if (!isProfileBannerUnlocked(requestedBanner, vipStatus.vipLevel, vipStatus.subscriptionActive)) {
        throw new Error('Hình nền Hồ Sơ VIP này yêu cầu cấp VIP cao hơn để mở khóa!');
      }
      user.profileBannerTheme = requestedBanner;
    }

    if (hasBioUpdate) {
      user.profileBio = sanitizeProfileBio(
        input.profileBio,
        vipStatus.vipLevel,
        vipStatus.subscriptionActive
      );
    }

    user.updatedAt = new Date().toISOString();
    return user;
  });

  await liveOpsStore.flushAsync();

  const resolvedVip = resolvePlayerVipStatus(updatedUser);
  return {
    ok: true,
    showcaseFighterId: updatedUser.showcaseFighterId,
    customAvatarUrl: updatedUser.customAvatarUrl ?? null,
    avatarFrameId: resolveAvatarFrameDefinition(
      updatedUser.avatarFrameId,
      resolvedVip.vipLevel,
      resolvedVip.subscriptionActive
    ).id,
    profileBannerTheme: resolveProfileBannerTheme(
      updatedUser.profileBannerTheme,
      resolvedVip.vipLevel,
      resolvedVip.subscriptionActive
    ).id,
    profileBio: sanitizeProfileBio(
      updatedUser.profileBio,
      resolvedVip.vipLevel,
      resolvedVip.subscriptionActive
    ),
    user: updatedUser,
  };
}
