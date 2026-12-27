// Lazy-load Firebase SDK (~424 KB / 128 KB gzip) strictly on demand when linking Google or syncing verified accounts!
let firebaseModPromise: Promise<typeof import('../lib/firebase')> | null = null;
function loadFirebaseModule(): Promise<typeof import('../lib/firebase')> {
  if (!firebaseModPromise) {
    firebaseModPromise = import('../lib/firebase');
  }
  return firebaseModPromise;
}
import {
  BOUNTY_PASS_CONFIG,
  DEFAULT_STARTER_RUNE_IDS,
  FIGHTER_CATALOG,
  getRuneById,
  type FighterId,
  type LoginDayReward,
  type ScrollSlot,
} from '../../shared/economyCatalog';
import {
  computeAccountLevelState,
  getLevelUpInstantBountySum,
  getTotalXpForLevel,
  MAX_ACCOUNT_LEVEL,
  MIN_ACCOUNT_LEVEL,
} from '../../shared/accountProgressionCatalog';
import {
  computeExtendedQuestProgress,
  computeSingleEventTierProgress,
  getExtendedQuestById,
  getGrandLineEventTierById,
} from '../../shared/eventsAndQuestsCatalog';
import type { CustomSkillBinding } from '../../shared/customSkillsCatalog';
import {
  INITIAL_BOUNTY_ELO,
  MIN_BOUNTY_ELO,
  calculateBountyRankTier,
  type BountyRankTier,
} from '../../shared/combatConstants';
import type { DraftLane } from '../../shared/draftLanes';
import type { SpinDraw, SpinState } from '../../shared/heroSpin';
import type { RankChestRecord } from '../../shared/rankChests';
import type { SeaReward, SeaState } from '../../shared/seaEvents';
import type { RankedQueueMode } from '../../shared/rankedLadder';
import type { HeroMasteryRecord } from '../../shared/heroMastery';
import type { MasteryBoard, RankBoard, TopRankPlace } from '../../shared/leaderboards';
import {
  buildSortedTeamShipPool,
  clampShipLevel,
  DEFAULT_STARTER_SHIP_ID,
  isValidShipId,
} from '../../shared/shipsCatalog';
import {
  normalizeOnlineQueueMode,
  type ClientWsPacket,
  type FriendPresenceStatus,
  type MatchSettlementPayload,
  type MatchSlot,
  type MobaPingType,
  type MobaSurrenderVoteState,
  type OnlineQueueMode,
  type PlayerPublicSummary,
  type PrivateRoomParticipant,
  type PrivateRoomState,
  type RelayBattleNetState,
  type RoomInvitePayload,
  type RoomShipChatMessage,
  type ServerWsPacket,
  type SocialCaptainEntry,
  type UltimateCastNetPayload,
  type VoicePeerNetSummary,
  MobaSummonerSpellId,
} from '../../shared/protocol';

export type {
  FriendPresenceStatus,
  PrivateRoomParticipant,
  PrivateRoomState,
  RoomInvitePayload,
  RoomShipChatMessage,
  SocialCaptainEntry,
  VoicePeerNetSummary,
};

export type VoiceServerWsPacket = Extract<
  ServerWsPacket,
  { type: 'voice_room_peers' | 'voice_peer_update' | 'voice_signal' }
>;
export type VoicePacketListener = (pkt: VoiceServerWsPacket) => void;
import {
  computeReconnectBackoffMs,
  type LocalCombatSyncInput,
} from './MultiplayerClient';
import { getAppLanguage } from '../i18n';
import { getLocalizedServerNotice } from '../i18n/catalogLocalization';
import { RegionTransport } from './regionTransport';
import { selectGameRoute } from './gameRoute';
import { mobaNet } from './netTiming';
import { installNetStatsOverlay } from './netStatsOverlay';
import { createMobaSnapshotMerger } from '../../shared/mobaSnapshotDelta';

export interface CombatInputSyncPayload extends Omit<LocalCombatSyncInput, 'attackEvent'> {
  seq?: number;
  attackEvent?: {
    targetUid?: string;
    /** Optional client display hint only; server computes authoritative damage (P0-2). */
    damage?: number;
    skillId?: string;
    directionX?: number;
    directionZ?: number;
    comboCount: number;
    moveName: string;
    ultimateCast?: UltimateCastNetPayload;
    ultimateDodged?: boolean;
  };
  ultimateCast?: UltimateCastNetPayload;
  ultimateDodged?: boolean;
}

// Continuous movement cadence. The server hard-caps combat inputs at 30/s (MAX_COMBAT_INPUTS_PER_SEC, fixed
// 1s window), so the real limiter is the sliding-window budget below; the time gate only has to be a hair
// under 2 frames @60fps (33.3ms) so frames are not skipped (the old 35ms gate quantised 60fps to 50ms = 20 Hz).
const COMBAT_SYNC_THROTTLE_MS = 30;
const COMBAT_BUDGET_WINDOW_MS = 1000;
const COMBAT_BUDGET_CONTINUOUS = 28; // continuous movement may use at most 28 of the 30 slots / second
const COMBAT_BUDGET_DISCRETE = 29; // discrete actions may use one more; 1 slot is always spare
const COMBAT_IDLE_HEARTBEAT_MS = 350;
const WS_VOLATILE_MAX_BUFFERED = 65_536;
const WS_CRITICAL_MAX_BUFFERED = 524_288;
const WS_PING_INTERVAL_MS = 2_000; // real game-socket RTT + jitter sampling (tiny frame, 0.5 pkt/s)

const INSTANT_DISCRETE_COMBAT_STATES: ReadonlySet<string> = new Set([
  'attack',
  'attack_light',
  'attack_heavy',
  'light',
  'heavy',
  'skill1',
  'skill2',
  'skill_1',
  'skill_2',
  'custom_skill',
  'ultimate',
  'dash',
  'air_dash',
  'jump',
  'double_jump',
  'guard',
  'parry',
  'transform',
  'awaken',
  'hitstun',
  'knockdown',
  'ko',
]);

function round2Combat(v: number): number {
  return Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;
}

function round1Combat(v: number): number {
  return Math.round((Number.isFinite(v) ? v : 0) * 10) / 10;
}

function isInstantDiscreteCombatState(state: string): boolean {
  return (
    INSTANT_DISCRETE_COMBAT_STATES.has(state) ||
    state.startsWith('skill') ||
    state.startsWith('attack')
  );
}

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
  equippedFormSkills?: Record<string, CustomSkillBinding[]>;
  equippedComboTechs?: string[];
}

export interface ClientUserProfile {
  uid: string;
  firebaseUid: string | null;
  email: string | null;
  isGuest: boolean;
  isAdmin?: boolean;
  isSuspended?: boolean;
  username: string;
  gold: number;
  diamonds: number;
  bountyElo: number;
  highestBounty: number;
  rankTier: BountyRankTier;
  rankedRp?: Record<RankedQueueMode, number>;
  /** Place among the first 50 of the rank board ("Hải Thần"), with the queue it was won in. */
  topRank?: TopRankPlace | null;
  /** "Thông Thạo" per hero, earned by playing; see getHeroMasteryState(). `masteryLevels` is the bought upgrade. */
  heroMastery?: Record<string, Pick<HeroMasteryRecord, 'points' | 'matches' | 'wins'>>;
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
  /** The two heroes of the week; for somebody who has not signed in, the one lent for training. */
  weeklyFreeFighters: FighterId[];
  ownedSkins: string[];
  ownedSkillVariants: string[];
  ownedCosmetics: string[];
  ownedRunes: string[];
  runeLevels: Record<string, number>;
  unlockedRuneRings: number;
  ownedSkillScrolls: string[];
  ownedCustomSkills?: string[];
  ownedComboTechs?: string[];
  masteryLevels: Record<string, number>;
  ownedPets: string[];
  equippedPetId: string | null;
  petLevels: Record<string, number>;
  ownedShips: string[];
  equippedShipId: string;
  shipLevels: Record<string, number>;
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
  sHeroTickets: number;
  claimedInviteEventIds: string[];
  firstTopUpPackagesUsed: string[];
  canSpinDailyWheel: boolean;
  wheelSpinsLeft?: number;
  vipLevel?: number;
  /** The event of the week; missing only while the server cannot be reached. */
  sea?: SeaState;
  /** Hero spins (shared/heroSpin.ts). */
  spins?: SpinState;
  rankChests?: RankChestRecord;
  claimedBountyRoad?: string[];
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
  firstTopUpHeroUnlocked?: string | null;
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

export interface ApplyReferralCodeResponse {
  appliedCode: string;
  partnerName: string;
  ticketsGranted: number;
  bonusGold: number;
  bonusDiamonds: number;
  profile: ClientUserProfile;
}

export interface ClaimInviteEventResponse {
  eventId: string;
  ticketsGranted: number;
  bonusGold: number;
  bonusDiamonds: number;
  profile: ClientUserProfile;
}

export interface ClaimMilestoneRewardResponse {
  ok: boolean;
  claimedIds: string[];
  totalGold: number;
  totalDiamonds: number;
  totalPassXp: number;
  totalBounty?: number;
  totalAccountXp?: number;
  unlockedRuneIds?: string[];
  profile: ClientUserProfile;
}

export interface RollRandomSHeroResponse {
  rolledFighterId: FighterId;
  fighterName: string;
  wasDuplicate: boolean;
  bonusGold: number;
  bonusDiamonds: number;
  profile: ClientUserProfile;
}

export interface UpgradeCharacterMasteryResponse {
  fighterId: FighterId;
  newLevel: number;
  profile: ClientUserProfile;
}

export type PetUnlockMethod = 'GOLD' | 'DIAMONDS' | 'EVENT' | 'VIP';

export interface UnlockPetResponse {
  petId: string;
  profile: ClientUserProfile;
}

export interface FeedPetResponse {
  petId: string;
  newLevel: number;
  profile: ClientUserProfile;
}

export interface EquipPetResponse {
  equippedPetId: string | null;
  profile: ClientUserProfile;
}

export interface RealtimeStateSnapshot {
  wsConnected: boolean;
  pingMs: number;
  onlinePlayers: number;
  queueStatus: {
    mode: OnlineQueueMode;
    elapsedSec: number;
    estimatedBotBackfillSec?: number;
    foundCount?: number;
    requiredCount?: number;
    queueLockRemainingSec?: number;
  } | null;
  readyCheck: Extract<ServerWsPacket, { type: 'match_ready_check' }> | null;
  privateRoom: PrivateRoomState | null;
  privateRoomParticipants: PrivateRoomParticipant[];
  latestRoomInvite: RoomInvitePayload | null;
  draftState: Extract<ServerWsPacket, { type: 'draft_state' }> | null;
  activeMatchStart: Extract<ServerWsPacket, { type: 'match_start' }> | null;
  latestRoomSnapshot: Extract<ServerWsPacket, { type: 'room_snapshot' }> | null;
  latestMobaSnapshot: Extract<ServerWsPacket, { type: 'moba_snapshot' }> | null;
  mobaSurrenderVote: MobaSurrenderVoteState | null;
  relayState: RelayBattleNetState | null;
  latestSettlement: MatchSettlementPayload | null;
  /** A match this player walked out of while it still runs: the lobby leads back into it. */
  leftMatch: { roomCode: string; mode: OnlineQueueMode } | null;
  lastErrorNotice: string | null;
}

/**
 * Session Bearer token is held EXCLUSIVELY in JavaScript memory (never localStorage or sessionStorage).
 */
let inMemorySessionToken: string | null = null;
let capturedReferralCode: string | null = null;
let capturedRoomInviteCode: string | null = null;

const ADMIN_STORAGE_KEYS = ['gld_admin_token', 'gld_admin_token_v1'] as const;

export const CUSTOM_AVATAR_STORAGE_KEY = 'gld3d_custom_avatar_v1' as const;
export const GUEST_CLAIMED_MILESTONES_STORAGE_KEY = 'gld3d_guest_claimed_milestones_v1' as const;
export const MAX_CUSTOM_AVATAR_BYTES = 450_000;
export const CUSTOM_AVATAR_DATA_URL_REGEX =
  /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

interface LocalAvatarFallbackState {
  uid: string | null;
  showcaseFighterId?: FighterId;
  customAvatarUrl: string | null;
  avatarFrameId?: string;
  profileBannerTheme?: string;
  profileBio?: string;
  synced?: boolean;
}

/** A plain error in the language the player reads. */
const noticeError = (message: string): Error =>
  new Error(getLocalizedServerNotice(message, getAppLanguage()));

class ApiRequestError extends Error {
  public readonly status: number;

  constructor(message: string, status: number) {
    // the server answers in Vietnamese; every screen shows `message` as it is
    super(getLocalizedServerNotice(message, getAppLanguage()));
    this.name = 'ApiRequestError';
    this.status = status;
  }
}

export function sanitizeClientCustomAvatarUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_CUSTOM_AVATAR_BYTES) return null;
  return CUSTOM_AVATAR_DATA_URL_REGEX.test(trimmed) ? trimmed : null;
}

function readStoredLocalAvatar(): LocalAvatarFallbackState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CUSTOM_AVATAR_STORAGE_KEY);
    if (!raw) return null;
    if (raw.startsWith('data:image/')) {
      const safeUrl = sanitizeClientCustomAvatarUrl(raw);
      return safeUrl ? { uid: null, customAvatarUrl: safeUrl, synced: false } : null;
    }
    const parsed = JSON.parse(raw) as Partial<LocalAvatarFallbackState>;
    if (!parsed || typeof parsed !== 'object') return null;
    const safeUrl = sanitizeClientCustomAvatarUrl(parsed.customAvatarUrl);
    const safeFighter =
      typeof parsed.showcaseFighterId === 'string' &&
      Object.prototype.hasOwnProperty.call(FIGHTER_CATALOG, parsed.showcaseFighterId)
        ? (parsed.showcaseFighterId as FighterId)
        : undefined;
    return {
      uid: typeof parsed.uid === 'string' ? parsed.uid : null,
      showcaseFighterId: safeFighter,
      customAvatarUrl: safeUrl,
      avatarFrameId: typeof parsed.avatarFrameId === 'string' ? parsed.avatarFrameId : undefined,
      profileBannerTheme:
        typeof parsed.profileBannerTheme === 'string' ? parsed.profileBannerTheme : undefined,
      profileBio: typeof parsed.profileBio === 'string' ? parsed.profileBio : undefined,
      synced: Boolean(parsed.synced),
    };
  } catch {
    return null;
  }
}

function writeStoredLocalAvatar(state: LocalAvatarFallbackState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_AVATAR_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota or storage restrictions
  }
}

function clearStoredLocalAvatar(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CUSTOM_AVATAR_STORAGE_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

interface GuestClaimedMilestonesFallbackState {
  uid: string | null;
  claimedIds: string[];
  bonusGold: number;
  bonusDiamonds: number;
  bonusPassXp: number;
  bonusActivityPoints: number;
  unlockedRunes: string[];
}

export function readStoredGuestClaimedMilestones(): GuestClaimedMilestonesFallbackState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(GUEST_CLAIMED_MILESTONES_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      const ids = parsed.filter((id): id is string => typeof id === 'string' && id.trim().length > 0);
      return {
        uid: null,
        claimedIds: Array.from(new Set(ids)),
        bonusGold: 0,
        bonusDiamonds: 0,
        bonusPassXp: 0,
        bonusActivityPoints: 0,
        unlockedRunes: [],
      };
    }
    if (!parsed || typeof parsed !== 'object') return null;
    const obj = parsed as Partial<GuestClaimedMilestonesFallbackState>;
    const claimedIds = Array.isArray(obj.claimedIds)
      ? Array.from(
          new Set(obj.claimedIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0))
        )
      : [];
    const unlockedRunes = Array.isArray(obj.unlockedRunes)
      ? Array.from(
          new Set(obj.unlockedRunes.filter((id): id is string => typeof id === 'string' && id.trim().length > 0))
        )
      : [];
    return {
      uid: typeof obj.uid === 'string' ? obj.uid : null,
      claimedIds,
      bonusGold:
        typeof obj.bonusGold === 'number' && Number.isFinite(obj.bonusGold)
          ? Math.max(0, Math.floor(obj.bonusGold))
          : 0,
      bonusDiamonds:
        typeof obj.bonusDiamonds === 'number' && Number.isFinite(obj.bonusDiamonds)
          ? Math.max(0, Math.floor(obj.bonusDiamonds))
          : 0,
      bonusPassXp:
        typeof obj.bonusPassXp === 'number' && Number.isFinite(obj.bonusPassXp)
          ? Math.max(0, Math.floor(obj.bonusPassXp))
          : 0,
      bonusActivityPoints:
        typeof obj.bonusActivityPoints === 'number' && Number.isFinite(obj.bonusActivityPoints)
          ? Math.max(0, Math.floor(obj.bonusActivityPoints))
          : 0,
      unlockedRunes,
    };
  } catch {
    return null;
  }
}

function writeStoredGuestClaimedMilestones(state: GuestClaimedMilestonesFallbackState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GUEST_CLAIMED_MILESTONES_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota or storage restrictions
  }
}

function clearStoredGuestClaimedMilestones(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(GUEST_CLAIMED_MILESTONES_STORAGE_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

function buildOfflineGuestFallbackProfile(): ClientUserProfile {
  const defaultLoadouts = {} as Record<FighterId, ClientFighterLoadout>;
  for (const fid of Object.keys(FIGHTER_CATALOG) as FighterId[]) {
    defaultLoadouts[fid] = {
      fighterId: fid,
      equippedSkinId: 'skin_default',
      equippedSkill1Id: 'skill1_default',
      equippedSkill2Id: 'skill2_default',
      equippedKoEffectId: 'ko_default',
      unlockedMaxAwakenTier: fid === 'luffy' ? 2 : 1,
      equippedRuneIds: [
        'rune_red_starter',
        null,
        'rune_purple_starter',
        null,
        'rune_green_starter',
        null,
      ],
      equippedScrollIds: {},
      equippedCustomSkills: [],
      equippedFormSkills: {},
      equippedComboTechs: [],
    };
  }
  return {
    uid: 'guest_local',
    firebaseUid: null,
    email: null,
    isGuest: true,
    isAdmin: false,
    username: 'Thuyền Trưởng Khách',
    gold: 8_000,
    diamonds: 120,
    bountyElo: INITIAL_BOUNTY_ELO,
    highestBounty: INITIAL_BOUNTY_ELO,
    rankTier: calculateBountyRankTier(INITIAL_BOUNTY_ELO),
    accountLevel: 1,
    accountXp: 0,
    claimedLevelMilestones: [],
    clearedStoryIslands: [],
    claimedBountyContracts: [],
    dailyBountyContractDate: new Date().toISOString().slice(0, 10),
    rankedWins: 0,
    bossClears: 0,
    isSuspended: false,
    wins: 0,
    losses: 0,
    matchesPlayed: 0,
    winStreak: 0,
    showcaseFighterId: 'luffy',
    showcaseSkinId: 'skin_default',
    posterFrameId: 'frame_parchment',
    avatarFrameId: 'avatar_frame_starter',
    profileBannerTheme: 'banner_east_blue',
    profileBio: '',
    customAvatarUrl: null,
    equippedSquadIds: ['luffy', 'zoro', 'sanji'],
    ownedFighters: ['luffy'],
    weeklyFreeFighters: ['zoro'],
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
    ownedPets: [],
    equippedPetId: null,
    petLevels: {},
    ownedShips: [DEFAULT_STARTER_SHIP_ID],
    equippedShipId: DEFAULT_STARTER_SHIP_ID,
    shipLevels: { [DEFAULT_STARTER_SHIP_ID]: 1 },
    loadouts: defaultLoadouts,
    vipActive: false,
    vipExpiresAtMs: 0,
    vipCanClaimDaily: false,
    passXp: 0,
    currentPassTier: 1,
    isPremiumPass: false,
    claimedPassFreeTiers: [],
    claimedPassPremiumTiers: [],
    loginStreak: 0,
    canClaimLoginToday: true,
    dailyActivityPoints: 0,
    claimedActivityChests: [],
    quests: {},
    referralCode: 'GLDGUEST',
    referredByUid: null,
    qualifiedInviteesCount: 0,
    claimedReferralMilestones: [],
    sHeroTickets: 0,
    claimedInviteEventIds: [],
    firstTopUpPackagesUsed: [],
    canSpinDailyWheel: true,
    pendingDoubleGoldMatchId: null,
    pendingDoubleGoldAmount: 0,
    devSandboxPaymentsEnabled: true,
  };
}

function persistAdminTokenFromAuth(adminToken?: string | null): void {
  if (typeof window === 'undefined' || !adminToken || !adminToken.trim()) return;
  const clean = adminToken.trim();
  for (const key of ADMIN_STORAGE_KEYS) {
    try {
      window.sessionStorage.setItem(key, clean);
    } catch {
      // Ignore storage restrictions
    }
    try {
      window.localStorage.setItem(key, clean);
    } catch {
      // Ignore storage restrictions
    }
  }
}

function clearStoredAdminTokens(): void {
  if (typeof window === 'undefined') return;
  for (const key of ADMIN_STORAGE_KEYS) {
    try {
      window.sessionStorage.removeItem(key);
    } catch {
      // Ignore storage restrictions
    }
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore storage restrictions
    }
  }
}

function normalizeClientProfile(raw: ClientUserProfile): ClientUserProfile {
  const rawOwnedShips = Array.isArray(raw.ownedShips)
    ? raw.ownedShips.filter((sid): sid is string => isValidShipId(sid))
    : [];
  const ownedShips = Array.from(new Set<string>([DEFAULT_STARTER_SHIP_ID, ...rawOwnedShips]));

  const shipLevels: Record<string, number> = { [DEFAULT_STARTER_SHIP_ID]: 1 };
  if (raw.shipLevels && typeof raw.shipLevels === 'object' && !Array.isArray(raw.shipLevels)) {
    for (const [sid, lv] of Object.entries(raw.shipLevels)) {
      if (isValidShipId(sid)) {
        shipLevels[sid] = clampShipLevel(lv);
      }
    }
  }
  for (const sid of ownedShips) {
    if (!shipLevels[sid]) {
      shipLevels[sid] = 1;
    }
  }

  const equippedShipId =
    isValidShipId(raw.equippedShipId) && ownedShips.includes(raw.equippedShipId)
      ? raw.equippedShipId
      : DEFAULT_STARTER_SHIP_ID;

  let customAvatarUrl = sanitizeClientCustomAvatarUrl(raw.customAvatarUrl);
  let showcaseFighterId = raw.showcaseFighterId;
  let avatarFrameId = raw.avatarFrameId;
  let profileBannerTheme = raw.profileBannerTheme;
  let profileBio = raw.profileBio;
  const storedLocal = readStoredLocalAvatar();
  if (
    storedLocal &&
    !storedLocal.synced &&
    (storedLocal.uid === raw.uid || (raw.isGuest && (!storedLocal.uid || storedLocal.uid === 'guest_local')))
  ) {
    if (!customAvatarUrl && storedLocal.customAvatarUrl) {
      customAvatarUrl = storedLocal.customAvatarUrl;
    }
    if (storedLocal.showcaseFighterId && raw.isGuest) {
      showcaseFighterId = storedLocal.showcaseFighterId;
    }
    if (!avatarFrameId && storedLocal.avatarFrameId) {
      avatarFrameId = storedLocal.avatarFrameId;
    }
    if (!profileBannerTheme && storedLocal.profileBannerTheme) {
      profileBannerTheme = storedLocal.profileBannerTheme;
    }
    if (!profileBio && storedLocal.profileBio) {
      profileBio = storedLocal.profileBio;
    }
  }

  const hasValidBounty =
    typeof raw.bountyElo === 'number' &&
    Number.isFinite(raw.bountyElo) &&
    raw.bountyElo >= MIN_BOUNTY_ELO;
  const bountyElo = hasValidBounty ? Math.round(raw.bountyElo) : INITIAL_BOUNTY_ELO;
  const highestBounty = Math.max(
    bountyElo,
    typeof raw.highestBounty === 'number' && Number.isFinite(raw.highestBounty)
      ? Math.round(raw.highestBounty)
      : bountyElo
  );
  const rankTier: BountyRankTier = calculateBountyRankTier(bountyElo);

  const safeWins =
    typeof raw.wins === 'number' && Number.isFinite(raw.wins)
      ? Math.max(0, Math.floor(raw.wins))
      : 0;
  const rawStoredLevel =
    typeof raw.accountLevel === 'number' && Number.isFinite(raw.accountLevel)
      ? Math.max(MIN_ACCOUNT_LEVEL, Math.min(MAX_ACCOUNT_LEVEL, Math.floor(raw.accountLevel)))
      : MIN_ACCOUNT_LEVEL;
  const accountXp =
    typeof raw.accountXp === 'number' && Number.isFinite(raw.accountXp) && raw.accountXp >= 0
      ? Math.floor(raw.accountXp)
      : Math.max(0, safeWins * 95, getTotalXpForLevel(rawStoredLevel));
  const accountLevel = computeAccountLevelState(accountXp).level;

  const claimedLevelMilestones = Array.isArray(raw.claimedLevelMilestones)
    ? Array.from(
        new Set(
          raw.claimedLevelMilestones
            .map((v) => Math.floor(Number(v)))
            .filter((v) => Number.isFinite(v) && v >= MIN_ACCOUNT_LEVEL && v <= MAX_ACCOUNT_LEVEL)
        )
      ).sort((a, b) => a - b)
    : [];

  const clearedStoryIslands = Array.isArray(raw.clearedStoryIslands)
    ? Array.from(
        new Set(
          raw.clearedStoryIslands
            .map((v) => Math.floor(Number(v)))
            .filter((v) => Number.isFinite(v) && v >= 1 && v <= 8)
        )
      ).sort((a, b) => a - b)
    : [];

  const todayKey = new Date().toISOString().slice(0, 10);
  const dailyBountyContractDate =
    typeof raw.dailyBountyContractDate === 'string' && raw.dailyBountyContractDate === todayKey
      ? raw.dailyBountyContractDate
      : todayKey;
  const claimedBountyContracts =
    raw.dailyBountyContractDate === todayKey && Array.isArray(raw.claimedBountyContracts)
      ? Array.from(
          new Set(
            raw.claimedBountyContracts.filter(
              (id): id is string => typeof id === 'string' && id.trim().length > 0
            )
          )
        )
      : [];

  const rankedWins =
    typeof raw.rankedWins === 'number' && Number.isFinite(raw.rankedWins) && raw.rankedWins >= 0
      ? Math.floor(raw.rankedWins)
      : safeWins;
  const bossClears =
    typeof raw.bossClears === 'number' && Number.isFinite(raw.bossClears) && raw.bossClears >= 0
      ? Math.floor(raw.bossClears)
      : 0;

  let claimedInviteEventIds = Array.isArray(raw.claimedInviteEventIds)
    ? Array.from(new Set(raw.claimedInviteEventIds))
    : [];
  if (raw.isGuest) {
    const guestMilestones = readStoredGuestClaimedMilestones();
    if (
      guestMilestones &&
      guestMilestones.claimedIds.length > 0 &&
      (guestMilestones.uid === raw.uid ||
        !guestMilestones.uid ||
        guestMilestones.uid === 'guest_local')
    ) {
      claimedInviteEventIds = Array.from(
        new Set([...claimedInviteEventIds, ...guestMilestones.claimedIds])
      );
    }
  }

  return {
    ...raw,
    bountyElo,
    highestBounty,
    rankTier,
    accountLevel,
    accountXp,
    claimedLevelMilestones,
    clearedStoryIslands,
    claimedBountyContracts,
    dailyBountyContractDate,
    rankedWins,
    bossClears,
    isSuspended: Boolean(raw.isSuspended),
    showcaseFighterId,
    customAvatarUrl,
    avatarFrameId,
    profileBannerTheme,
    profileBio,
    isAdmin: Boolean(raw.isAdmin),
    ownedShips,
    equippedShipId,
    shipLevels,
    claimedInviteEventIds,
  };
}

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
  private voicePacketListeners = new Set<VoicePacketListener>();

  private ws: WebSocket | null = null;
  private choosingRoute = false;
  private primaryOnlyUntil = 0;
  private wsAuthenticated = false;
  private authenticatedUid?: string;
  private pendingPostAuthPacket: ClientWsPacket | null = null;
  private pendingVoiceStatePacket: Extract<ClientWsPacket, { type: 'voice_state' }> | null = null;
  private pendingVoiceSignals: Array<Extract<ClientWsPacket, { type: 'voice_signal' }>> = [];
  private reconnectTimer: number | null = null;
  private reconnectAttempts = 0;
  private lifecycleBound = false;
  private pingInterval: number | null = null;
  /** performance.now()-domain arrival time of the WS message being handled (before main-thread queueing). */
  private wsMsgArrivalMs = 0;
  /** Last few RTT samples: the HUD shows their median so one-off tunnel/GC spikes don't make it jump. */
  private rttSamples: number[] = [];
  private firestoreSyncTimer: number | null = null;
  private booted = false;
  private authEpoch = 0;
  private bootstrapPromise: Promise<ClientUserProfile | null> | null = null;
  private lastEmittedPetKey = '';
  private lastEmittedShipKey = '';

  // Compact zero-GC 30ms combat input dispatcher state (0ms immediate flush for discrete attacks/ults/dodges)
  private combatSeq = 0;
  private lastCombatSentAtMs = 0;
  private combatSentTimes: number[] = [];
  private readonly mobaSnapshotMerger = createMobaSnapshotMerger();
  private lastCombatX = Number.NaN;
  private lastCombatY = Number.NaN;
  private lastCombatZ = Number.NaN;
  private lastCombatYaw = Number.NaN;
  private lastCombatState = '';
  private lastCombatFormIndex = -1;
  private lastCombatEnergy = -1;
  private lastCombatRage = -1;
  private lastCombatReviveUid: string | undefined = undefined;
  private readonly combatScratchPacket: Extract<ClientWsPacket, { type: 'combat_input' }> = {
    type: 'combat_input',
    seq: 0,
    x: 0,
    y: 0,
    z: 0,
    facingYaw: 0,
    state: 'idle',
    formIndex: 0,
    skillEnergy: 100,
    rage: 100,
  };

  private resetCombatSyncState(): void {
    this.combatSeq = 0;
    this.lastCombatSentAtMs = 0;
    this.combatSentTimes.length = 0;
    this.lastCombatX = Number.NaN;
    this.lastCombatY = Number.NaN;
    this.lastCombatZ = Number.NaN;
    this.lastCombatYaw = Number.NaN;
    this.lastCombatState = '';
    this.lastCombatFormIndex = -1;
    this.lastCombatEnergy = -1;
    this.lastCombatRage = -1;
    this.lastCombatReviveUid = undefined;
  }

  private regions = new RegionTransport(
    () => this.ws,
    (packet, arrival) => {
      const now = performance.now();
      this.wsMsgArrivalMs = arrival > 0 && arrival <= now && now - arrival < 2000 ? arrival : now;
      this.handleServerWsPacket(packet);
    },
    () => {
      this.mobaSnapshotMerger.reset();
      this.resetCombatSyncState();
      this.rttSamples = [];
      mobaNet.resetConnection();
    }
  );

  private sendWsPingNow(): void {
    const ws = this.regions.gameSocket;
    if (
      !ws ||
      ws.readyState !== WebSocket.OPEN ||
      ws.bufferedAmount >= WS_VOLATILE_MAX_BUFFERED
    ) {
      return;
    }
    const t =
      typeof performance !== 'undefined'
        ? Math.round(performance.now() * 10) / 10
        : Date.now();
    ws.send(`{"type":"ws_ping","t":${t}}`);
  }

  private rtState: RealtimeStateSnapshot = {
    wsConnected: false,
    pingMs: 18,
    onlinePlayers: 1,
    queueStatus: null,
    readyCheck: null,
    privateRoom: null,
    privateRoomParticipants: [],
    latestRoomInvite: null,
    draftState: null,
    activeMatchStart: null,
    latestRoomSnapshot: null,
    latestMobaSnapshot: null,
    mobaSurrenderVote: null,
    relayState: null,
    latestSettlement: null,
    leftMatch: null,
    lastErrorNotice: null,
  };

  getProfile(): ClientUserProfile | null {
    return this.profile;
  }

  getAuthToken(): string | null {
    return inMemorySessionToken;
  }

  getRealtimeState(): RealtimeStateSnapshot {
    return this.rtState;
  }

  consumePendingRoomInvite(): string | null {
    const code = capturedRoomInviteCode;
    capturedRoomInviteCode = null;
    return code;
  }

  dismissRoomInvite(): void {
    this.updateRt({ latestRoomInvite: null });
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

  onVoicePacket(
    cb: (
      pkt: Extract<
        ServerWsPacket,
        { type: 'voice_room_peers' | 'voice_peer_update' | 'voice_signal' }
      >
    ) => void
  ): () => void {
    this.voicePacketListeners.add(cb);
    return () => {
      this.voicePacketListeners.delete(cb);
    };
  }

  ensureWsConnected(): void {
    if (typeof window === 'undefined') return;
    if (!inMemorySessionToken) {
      void this.bootstrapSession().catch(() => null);
      return;
    }
    this.connectWebSocket();
  }

  private emitProfile(): void {
    for (const cb of this.profileListeners) cb(this.profile);
    if (typeof window !== 'undefined') {
      const petId = this.profile?.equippedPetId ?? null;
      const level = petId ? (this.profile?.petLevels?.[petId] ?? 1) : 1;
      const petKey = `${petId ?? ''}:${level}`;
      if (petKey !== this.lastEmittedPetKey) {
        this.lastEmittedPetKey = petKey;
        (
          window as Window & {
            __gldEquippedPetSync?: { petId: string | null; level: number };
            __gldEquippedShipSync?: { shipId: string; level: number };
          }
        ).__gldEquippedPetSync = { petId, level };
        window.dispatchEvent(
          new CustomEvent('gld:pet-equipped', {
            detail: { petId, level },
          })
        );
      }

      const shipId = this.profile?.equippedShipId ?? DEFAULT_STARTER_SHIP_ID;
      const shipLevel = this.profile?.shipLevels?.[shipId] ?? 1;
      const shipKey = `${shipId}:${shipLevel}`;
      if (shipKey !== this.lastEmittedShipKey) {
        this.lastEmittedShipKey = shipKey;
        (
          window as Window & {
            __gldEquippedShipSync?: { shipId: string; level: number };
          }
        ).__gldEquippedShipSync = { shipId, level: shipLevel };
        window.dispatchEvent(
          new CustomEvent('gld:ship-equipped', {
            detail: { shipId, level: shipLevel },
          })
        );
      }
    }
    this.scheduleVerifiedFirestoreSync();
  }

  private updateRt(patch: Partial<RealtimeStateSnapshot>): void {
    this.rtState = { ...this.rtState, ...patch };
    for (const cb of this.rtListeners) cb(this.rtState);
  }

  private gameRoutes = '';

  private async apiRequest<T>(
    path: string,
    method: 'GET' | 'POST',
    body?: unknown,
    timeoutMs = 12_000
  ): Promise<T> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (inMemorySessionToken) {
      headers.Authorization = `Bearer ${inMemorySessionToken}`;
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    if (controller && timeoutMs > 0) {
      timeoutId = setTimeout(() => {
        controller.abort();
      }, timeoutMs);
    }

    let res: Response;
    try {
      res = await fetch(path, {
        method,
        headers,
        credentials: 'same-origin',
        body: body !== undefined ? JSON.stringify(body) : undefined,
        ...(controller ? { signal: controller.signal } : {}),
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new ApiRequestError(
          'Máy chủ phản hồi chậm. Vui lòng thử lại sau giây lát.',
          408
        );
      }
      throw new ApiRequestError('Không thể kết nối máy chủ. Vui lòng kiểm tra mạng.', 0);
    } finally {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
    }

    const payload = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      const msg = typeof payload.error === 'string' ? payload.error : 'Kết nối máy chủ thất bại.';
      throw new ApiRequestError(msg, res.status);
    }
    if (path.startsWith('/api/auth/') && !res.redirected && res.url && new URL(res.url).origin === location.origin) {
      this.gameRoutes = res.headers.get('X-Grandline-Routes') ?? '';
    }
    return payload as T;
  }

  async bootstrapSession(): Promise<ClientUserProfile | null> {
    if (this.booted && this.profile) return this.profile;
    if (this.bootstrapPromise) return this.bootstrapPromise;
    this.booted = true;
    const startEpoch = this.authEpoch;

    let task: Promise<ClientUserProfile | null> | null = null;
    task = (async (): Promise<ClientUserProfile | null> => {
      try {
        const data = await this.apiRequest<{
          token: string;
          adminToken?: string;
          profile: ClientUserProfile;
        }>(
          '/api/auth/guest',
          'POST',
          { referralCode: capturedReferralCode ?? undefined }
        );
        // Prevent a slow initial guest bootstrap from overwriting an explicit login/register
        if (this.authEpoch !== startEpoch) {
          return this.profile;
        }
        inMemorySessionToken = data.token;
        if (data.adminToken) {
          persistAdminTokenFromAuth(data.adminToken);
        }
        this.profile = normalizeClientProfile(data.profile);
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
        if (this.authEpoch === startEpoch) {
          this.booted = false;
        }
        console.warn('[LiveOpsClient] Offline fallback active:', err);
        return this.profile;
      } finally {
        if (this.bootstrapPromise === task) {
          this.bootstrapPromise = null;
        }
      }
    })();

    this.bootstrapPromise = task;
    return task;
  }

  adoptAuthenticatedSession(token: string, profile: ClientUserProfile): ClientUserProfile {
    this.authEpoch += 1;
    if (token && token.trim()) {
      inMemorySessionToken = token.trim();
    }
    this.booted = true;
    this.profile = normalizeClientProfile(profile);
    this.emitProfile();
    this.connectWebSocket();
    if (inMemorySessionToken) {
      this.sendWs({ type: 'auth', token: inMemorySessionToken });
    }
    return this.profile;
  }

  async registerAccount(params: {
    email: string;
    username: string;
    password: string;
  }): Promise<ClientUserProfile> {
    const data = await this.apiRequest<{
      token: string;
      adminToken?: string;
      profile: ClientUserProfile;
    }>(
      '/api/auth/register',
      'POST',
      {
        email: params.email,
        username: params.username,
        password: params.password,
        referralCode: capturedReferralCode ?? undefined,
      }
    );
    this.authEpoch += 1;
    this.booted = true;
    inMemorySessionToken = data.token;
    if (data.adminToken) {
      persistAdminTokenFromAuth(data.adminToken);
    }
    this.profile = normalizeClientProfile(data.profile);
    this.emitProfile();
    this.connectWebSocket();
    this.sendWs({ type: 'auth', token: data.token });
    return this.profile;
  }

  async loginAccount(params: {
    identifier: string;
    password: string;
  }): Promise<ClientUserProfile> {
    const data = await this.apiRequest<{
      token: string;
      adminToken?: string;
      profile: ClientUserProfile;
    }>(
      '/api/auth/login',
      'POST',
      {
        identifier: params.identifier,
        password: params.password,
      }
    );
    this.authEpoch += 1;
    this.booted = true;
    inMemorySessionToken = data.token;
    if (data.adminToken) {
      persistAdminTokenFromAuth(data.adminToken);
    }
    this.profile = normalizeClientProfile(data.profile);
    this.emitProfile();
    this.connectWebSocket();
    this.sendWs({ type: 'auth', token: data.token });
    return this.profile;
  }

  async loginWithAccount(params: {
    identifier: string;
    password: string;
  }): Promise<ClientUserProfile> {
    return this.loginAccount(params);
  }

  async logoutToGuest(): Promise<ClientUserProfile> {
    clearStoredAdminTokens();
    clearStoredLocalAvatar();
    clearStoredGuestClaimedMilestones();
    const data = await this.apiRequest<{ token: string; profile: ClientUserProfile }>(
      '/api/auth/logout',
      'POST',
      {}
    );
    this.authEpoch += 1;
    this.booted = true;
    inMemorySessionToken = data.token;
    this.profile = normalizeClientProfile(data.profile);
    this.emitProfile();
    this.connectWebSocket();
    this.sendWs({ type: 'auth', token: data.token });
    return this.profile;
  }

  async linkGoogleAccount(): Promise<ClientUserProfile> {
    const { auth, googleAuthProvider, signInWithPopup } = await loadFirebaseModule();
    const cred = await signInWithPopup(auth, googleAuthProvider);
    const idToken = await cred.user.getIdToken();
    const data = await this.apiRequest<{
      token: string;
      adminToken?: string;
      profile: ClientUserProfile;
    }>(
      '/api/auth/google-link',
      'POST',
      {
        idToken,
        referralCode: capturedReferralCode ?? undefined,
      }
    );
    this.authEpoch += 1;
    this.booted = true;
    inMemorySessionToken = data.token;
    if (data.adminToken) {
      persistAdminTokenFromAuth(data.adminToken);
    }
    this.profile = normalizeClientProfile(data.profile);
    this.emitProfile();
    this.connectWebSocket();
    this.sendWs({ type: 'auth', token: data.token });
    return this.profile;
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
    const p = this.profile;
    // Fast exit without downloading Firebase SDK (424 KB) for guest or non-Google accounts!
    if (!p || p.isGuest || !firebaseModPromise) return;
    const {
      auth,
      db,
      doc,
      getDoc,
      handleFirestoreError,
      OperationType,
      serverTimestamp,
      setDoc,
      updateDoc,
    } = await loadFirebaseModule();
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.emailVerified) return;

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
      | 'COMBO_TECH'
      | 'BATTLE_ITEM';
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

  async purchaseBattleItem(
    itemId: string,
    currency: 'GOLD' | 'DIAMONDS'
  ): Promise<ClientUserProfile> {
    return this.purchaseItem({
      itemType: 'BATTLE_ITEM',
      itemId,
      currency,
    });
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

  async upgradeCharacterMastery(
    fighterId: FighterId,
    currency: 'GOLD' | 'DIAMONDS'
  ): Promise<UpgradeCharacterMasteryResponse> {
    const res = await this.apiRequest<UpgradeCharacterMasteryResponse>(
      '/api/mastery/upgrade',
      'POST',
      { fighterId, currency }
    );
    this.profile = res.profile;
    this.emitProfile();
    return res;
  }

  async unlockPet(
    petId: string,
    method: 'GOLD' | 'DIAMONDS' | 'EVENT' | 'VIP'
  ): Promise<UnlockPetResponse> {
    const res = await this.apiRequest<UnlockPetResponse>('/api/pets/unlock', 'POST', {
      petId,
      method,
    });
    this.profile = res.profile;
    this.emitProfile();
    return res;
  }

  async feedPet(
    petId: string,
    currency: 'GOLD' | 'DIAMONDS'
  ): Promise<FeedPetResponse> {
    const res = await this.apiRequest<FeedPetResponse>('/api/pets/feed', 'POST', {
      petId,
      currency,
    });
    this.profile = res.profile;
    this.emitProfile();
    return res;
  }

  async equipPet(petId: string | null): Promise<EquipPetResponse> {
    const res = await this.apiRequest<EquipPetResponse>('/api/pets/equip', 'POST', {
      petId,
    });
    this.profile = normalizeClientProfile(res.profile);
    this.emitProfile();
    return {
      ...res,
      profile: this.profile,
    };
  }

  async unlockShip(
    shipId: string,
    currency: 'GOLD' | 'DIAMONDS' = 'GOLD'
  ): Promise<ClientUserProfile> {
    const res = await this.apiRequest<{ ok: boolean; profile: ClientUserProfile }>(
      '/api/ships/unlock',
      'POST',
      { shipId, currency }
    );
    this.profile = normalizeClientProfile(res.profile);
    this.emitProfile();
    return this.profile;
  }

  async equipShip(shipId: string): Promise<ClientUserProfile> {
    const res = await this.apiRequest<{
      ok: boolean;
      equippedShipId: string;
      profile: ClientUserProfile;
    }>('/api/ships/equip', 'POST', { shipId });
    this.profile = normalizeClientProfile(res.profile);
    this.emitProfile();
    return this.profile;
  }

  async upgradeShip(
    shipId: string
  ): Promise<ClientUserProfile & { newLevel?: number; shipId?: string; profile?: ClientUserProfile }> {
    const res = await this.apiRequest<{
      ok: boolean;
      shipId: string;
      newLevel: number;
      profile: ClientUserProfile;
    }>('/api/ships/upgrade', 'POST', { shipId });
    this.profile = normalizeClientProfile(res.profile);
    this.emitProfile();
    return Object.assign({}, this.profile, {
      newLevel: res.newLevel,
      shipId: res.shipId,
      profile: this.profile,
    });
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
      equippedFormSkills?: Record<string, CustomSkillBinding[]>;
      equippedComboTechs?: string[];
    };
  }): Promise<ClientUserProfile> {
    const data = await this.apiRequest<{ profile: ClientUserProfile }>('/api/loadout/equip', 'POST', params);
    this.profile = data.profile;
    this.emitProfile();
    return data.profile;
  }

  async claimDailyLogin(): Promise<{
    reward: LoginDayReward;
    unlockedFighterId?: FighterId | null;
    wasDuplicateHero?: boolean;
    bonusGold?: number;
    bonusDiamonds?: number;
    unlockedRuneId?: string | null;
    bountyGranted?: number;
    accountXpGranted?: number;
    profile: ClientUserProfile;
  }> {
    const res = await this.apiRequest<{
      reward: LoginDayReward;
      unlockedFighterId?: FighterId | null;
      wasDuplicateHero?: boolean;
      bonusGold?: number;
      bonusDiamonds?: number;
      unlockedRuneId?: string | null;
      bountyGranted?: number;
      accountXpGranted?: number;
      profile: ClientUserProfile;
    }>('/api/login-reward/claim', 'POST', {});
    this.profile = normalizeClientProfile(res.profile);
    this.emitProfile();
    return {
      ...res,
      profile: this.profile,
    };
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

  /** Rewards of the event of the week and of the bounty road (src/server/seaService.ts). */
  async seaAction(
    action: 'track' | 'offer' | 'mate' | 'comeback' | 'road' | 'spin' | 'spin-pick' | 'rank-chests',
    id = '',
    /** The caller shows the prize first and brings the account up to date with `apply`. */
    hold = false
  ): Promise<{ rewards: SeaReward[]; heroId?: FighterId | null; draws?: SpinDraw[]; apply: () => void }> {
    const res = await this.apiRequest<{ rewards: SeaReward[]; heroId?: FighterId | null; draws?: SpinDraw[]; profile: ClientUserProfile }>(
      `/api/sea/${action}`,
      'POST',
      { id }
    );
    const apply = () => {
      this.profile = normalizeClientProfile(res.profile);
      this.emitProfile();
    };
    if (!hold) apply();
    return { ...res, apply };
  }

  async claimMilestoneReward(
    milestoneId: string | readonly string[]
  ): Promise<ClaimMilestoneRewardResponse> {
    const rawList = typeof milestoneId === 'string' ? [milestoneId] : Array.from(milestoneId);
    const requestedIds = Array.from(
      new Set(rawList.map((id) => String(id).trim()).filter((id) => id.length > 0))
    );
    if (requestedIds.length === 0) {
      throw noticeError('Vui lòng chọn ít nhất 1 mốc sự kiện hoặc nhiệm vụ cần nhận thưởng.');
    }

    const applyGuestLocalFallback = (): ClaimMilestoneRewardResponse => {
      const base = this.profile ? { ...this.profile } : buildOfflineGuestFallbackProfile();
      const stored = readStoredGuestClaimedMilestones();
      const existingClaimed = new Set<string>([
        ...(base.claimedInviteEventIds ?? []),
        ...(stored?.claimedIds ?? []),
      ]);
      const isSingle = requestedIds.length === 1;

      const claimedIds: string[] = [];
      const unlockedRuneIds: string[] = [];
      let totalGold = 0;
      let totalDiamonds = 0;
      let totalPassXp = 0;
      let totalBounty = 0;
      let totalAccountXp = 0;
      let totalActivityPoints = 0;
      const nextQuests = { ...(base.quests ?? {}) };
      const ownedRunesSet = new Set<string>(base.ownedRunes ?? []);
      const nextRuneLevels: Record<string, number> = { ...(base.runeLevels ?? {}) };

      for (const id of requestedIds) {
        const eventTierMatch = getGrandLineEventTierById(id);
        const extQuestMatch = eventTierMatch ? null : getExtendedQuestById(id);

        if (!eventTierMatch && !extQuestMatch) {
          throw noticeError('Mốc sự kiện hoặc nhiệm vụ không tồn tại.');
        }

        const claimedSnapshot = Array.from(existingClaimed);

        if (eventTierMatch) {
          const tierState = computeSingleEventTierProgress(
            eventTierMatch.tier,
            base,
            claimedSnapshot
          );
          if (tierState.claimed) {
            if (isSingle) {
              throw noticeError('Mốc sự kiện này đã được nhận thưởng trước đó.');
            }
            continue;
          }
          if (!tierState.completed) {
            if (isSingle) {
              throw noticeError('Chưa đủ tiến độ để nhận mốc sự kiện này.');
            }
            continue;
          }
          existingClaimed.add(id);
          claimedIds.push(id);
          totalGold += eventTierMatch.tier.rewardGold;
          totalDiamonds += eventTierMatch.tier.rewardDiamonds;
          totalPassXp += eventTierMatch.tier.rewardPassXp;
        } else if (extQuestMatch) {
          const questState = computeExtendedQuestProgress(
            extQuestMatch,
            base,
            claimedSnapshot
          );
          if (questState.claimed) {
            if (isSingle) {
              throw noticeError('Nhiệm vụ này đã được nhận thưởng trước đó.');
            }
            continue;
          }
          if (!questState.completed) {
            if (isSingle) {
              throw noticeError('Chưa hoàn thành tiến độ nhiệm vụ này.');
            }
            continue;
          }
          existingClaimed.add(id);
          if (nextQuests[id]) {
            nextQuests[id] = { ...nextQuests[id], claimed: true };
          }
          claimedIds.push(id);
          totalGold += extQuestMatch.rewardGold;
          totalDiamonds += extQuestMatch.rewardDiamonds;
          totalPassXp += extQuestMatch.rewardPassXp;
          totalBounty += extQuestMatch.rewardBounty ?? 0;
          totalAccountXp += extQuestMatch.rewardAccountXp ?? 0;
          totalActivityPoints += extQuestMatch.activityPoints;

          if (
            extQuestMatch.rewardRuneId &&
            getRuneById(extQuestMatch.rewardRuneId) &&
            !ownedRunesSet.has(extQuestMatch.rewardRuneId)
          ) {
            ownedRunesSet.add(extQuestMatch.rewardRuneId);
            nextRuneLevels[extQuestMatch.rewardRuneId] ??= 1;
            unlockedRuneIds.push(extQuestMatch.rewardRuneId);
          }
        }
      }

      if (claimedIds.length === 0) {
        throw noticeError('Chưa có mốc sự kiện hoặc nhiệm vụ nào đủ điều kiện nhận thưởng.');
      }

      const nextClaimedPool = Array.from(existingClaimed);
      writeStoredGuestClaimedMilestones({
        uid: base.uid || 'guest_local',
        claimedIds: nextClaimedPool,
        bonusGold: (stored?.bonusGold ?? 0) + totalGold,
        bonusDiamonds: (stored?.bonusDiamonds ?? 0) + totalDiamonds,
        bonusPassXp: (stored?.bonusPassXp ?? 0) + totalPassXp,
        bonusActivityPoints: (stored?.bonusActivityPoints ?? 0) + totalActivityPoints,
        unlockedRunes: Array.from(new Set([...(stored?.unlockedRunes ?? []), ...unlockedRuneIds])),
      });

      const nextPassXp = (base.passXp || 0) + totalPassXp;
      const nextPassTier = Math.min(
        BOUNTY_PASS_CONFIG.maxTier,
        Math.floor(nextPassXp / BOUNTY_PASS_CONFIG.xpPerTier) + 1
      );

      const prevXp = Math.max(0, Math.floor(base.accountXp ?? 0));
      const oldLv = computeAccountLevelState(prevXp).level;
      const nextAccountXp = prevXp + totalAccountXp;
      const newLv = computeAccountLevelState(nextAccountXp).level;
      const levelUpBounty = newLv > oldLv ? getLevelUpInstantBountySum(oldLv, newLv) : 0;
      const totalBountyGranted = totalBounty + levelUpBounty;
      const nextBountyElo = Math.max(
        MIN_BOUNTY_ELO,
        (base.bountyElo || INITIAL_BOUNTY_ELO) + totalBountyGranted
      );

      this.profile = normalizeClientProfile({
        ...base,
        gold: (base.gold || 0) + totalGold,
        diamonds: (base.diamonds || 0) + totalDiamonds,
        bountyElo: nextBountyElo,
        highestBounty: Math.max(base.highestBounty || 0, nextBountyElo),
        rankTier: calculateBountyRankTier(nextBountyElo),
        accountXp: nextAccountXp,
        accountLevel: newLv,
        passXp: nextPassXp,
        currentPassTier: nextPassTier,
        dailyActivityPoints: Math.min(100, (base.dailyActivityPoints || 0) + totalActivityPoints),
        ownedRunes: Array.from(ownedRunesSet),
        runeLevels: nextRuneLevels,
        quests: nextQuests,
        claimedInviteEventIds: nextClaimedPool,
      });
      this.emitProfile();

      return {
        ok: true,
        claimedIds,
        totalGold,
        totalDiamonds,
        totalPassXp,
        totalBounty: totalBountyGranted,
        totalAccountXp,
        unlockedRuneIds,
        profile: this.profile,
      };
    };

    if (!inMemorySessionToken) {
      await this.bootstrapSession().catch(() => null);
    }

    if (!inMemorySessionToken) {
      return applyGuestLocalFallback();
    }

    const requestBody =
      typeof milestoneId === 'string'
        ? { milestoneId: requestedIds[0] }
        : { milestoneIds: requestedIds };

    try {
      const res = await this.apiRequest<ClaimMilestoneRewardResponse>(
        '/api/liveops/claim-milestone',
        'POST',
        requestBody
      );
      this.profile = normalizeClientProfile(res.profile);
      this.emitProfile();
      return {
        ...res,
        profile: this.profile,
      };
    } catch (err) {
      if (err instanceof ApiRequestError && err.status >= 400 && err.status < 500 && err.status !== 401) {
        throw err;
      }
      if (!this.profile || this.profile.isGuest) {
        return applyGuestLocalFallback();
      }
      throw err;
    }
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

  async applyFriendReferralCode(code: string): Promise<ApplyReferralCodeResponse> {
    const res = await this.apiRequest<ApplyReferralCodeResponse>(
      '/api/referral/apply-code',
      'POST',
      { code }
    );
    this.profile = res.profile;
    this.emitProfile();
    return res;
  }

  async claimInviteEvent(eventId: string): Promise<ClaimInviteEventResponse> {
    const res = await this.apiRequest<ClaimInviteEventResponse>(
      '/api/referral/claim-event',
      'POST',
      { eventId }
    );
    this.profile = res.profile;
    this.emitProfile();
    return res;
  }

  async rollRandomSHero(): Promise<RollRandomSHeroResponse> {
    const res = await this.apiRequest<RollRandomSHeroResponse>(
      '/api/referral/roll-s-hero',
      'POST',
      {}
    );
    this.profile = res.profile;
    this.emitProfile();
    return res;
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
    const res = await this.apiRequest<{
      profile: ClientUserProfile;
      firstTopUpHeroUnlocked?: string | null;
    }>(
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
    const res = await this.apiRequest<{
      profile: ClientUserProfile;
      firstTopUpHeroUnlocked?: string | null;
    }>(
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

  /** The first 50 players by ranked points. */
  async fetchRankBoard(): Promise<RankBoard> {
    return this.apiRequest<RankBoard>('/api/leaderboards/rank', 'GET');
  }

  /** The first 50 players by mastery of one hero. */
  async fetchMasteryBoard(heroId: FighterId): Promise<MasteryBoard> {
    return this.apiRequest<MasteryBoard>(`/api/leaderboards/mastery?hero=${encodeURIComponent(heroId)}`, 'GET');
  }

  async fetchSocialCaptains(): Promise<SocialCaptainEntry[]> {
    const res = await this.apiRequest<{
      ok?: boolean;
      friends?: SocialCaptainEntry[];
      captains?: SocialCaptainEntry[];
    }>('/api/social/friends', 'GET');
    return res.friends ?? res.captains ?? [];
  }

  async addFriendByQuery(
    query: string
  ): Promise<{
    addedCaptain: SocialCaptainEntry;
    friends: SocialCaptainEntry[];
    friendshipStatus?: string;
    messageVi?: string;
  }> {
    const res = await this.apiRequest<{
      ok: boolean;
      addedCaptain: SocialCaptainEntry;
      friends: SocialCaptainEntry[];
      friendshipStatus?: string;
      messageVi?: string;
    }>('/api/social/friends/add', 'POST', { query: query.trim() });
    return {
      addedCaptain: res.addedCaptain,
      friends: res.friends ?? [],
      friendshipStatus: res.friendshipStatus,
      messageVi: res.messageVi,
    };
  }

  async sendRoomInvite(
    targetUid: string,
    roomCode: string,
    mode: OnlineQueueMode
  ): Promise<{ deliveredOnline: boolean; shareUrl: string }> {
    const cleanCode = roomCode.trim().toUpperCase();
    const res = await this.apiRequest<{
      ok: boolean;
      deliveredOnline: boolean;
      shareUrl: string;
    }>('/api/social/invite-room', 'POST', {
      targetUid,
      roomCode: cleanCode,
      mode: normalizeOnlineQueueMode(mode),
    });
    return {
      deliveredOnline: Boolean(res.deliveredOnline),
      shareUrl: res.shareUrl || `/play?room=${cleanCode}`,
    };
  }

  async settleOfflineMatch(params: {
    didWin: boolean;
    damageDealt: number;
    maxCombo: number;
    playerFighterId?: string;
    opponentFighterId?: string;
    opponentName?: string;
    isBossRaid?: boolean;
    storyIslandIndex?: number;
    usedUltimate?: boolean;
    usedAwakening?: boolean;
  }): Promise<MatchSettlementPayload | null> {
    if (!inMemorySessionToken) return null;
    const res = await this.apiRequest<{
      settlement: MatchSettlementPayload | null;
      profile: ClientUserProfile;
    }>('/api/matches/offline-settle', 'POST', params);
    if (res.profile) {
      this.profile = normalizeClientProfile(res.profile);
      this.emitProfile();
    }
    if (res.settlement) {
      this.updateRt({ latestSettlement: res.settlement });
    }
    return res.settlement;
  }

  async refreshProfile(): Promise<ClientUserProfile | null> {
    if (!inMemorySessionToken) {
      await this.bootstrapSession().catch(() => null);
      if (!inMemorySessionToken) return this.profile;
    }
    const res = await this.apiRequest<{ profile: ClientUserProfile }>('/api/profile', 'GET');
    this.profile = normalizeClientProfile(res.profile);
    this.emitProfile();
    return this.profile;
  }

  public getLocalAvatarFallback(): {
    showcaseFighterId?: FighterId;
    customAvatarUrl: string | null;
  } {
    const stored = readStoredLocalAvatar();
    if (!stored) {
      return { customAvatarUrl: null };
    }
    return {
      showcaseFighterId: stored.showcaseFighterId,
      customAvatarUrl: stored.customAvatarUrl,
    };
  }

  public async updateAvatar(payload: {
    showcaseFighterId?: FighterId;
    fighterId?: FighterId;
    customAvatarUrl?: string | null;
    avatarFrameId?: string;
    profileBannerTheme?: string;
    profileBio?: string;
  }): Promise<{
    ok: boolean;
    showcaseFighterId: FighterId;
    customAvatarUrl: string | null;
    avatarFrameId?: string;
    profileBannerTheme?: string;
    profileBio?: string;
    profile?: ClientUserProfile | null;
  }> {
    const requestedFighterId = payload.showcaseFighterId ?? payload.fighterId;
    const hasFighterUpdate = requestedFighterId !== undefined;
    const hasCustomUrlUpdate =
      Object.prototype.hasOwnProperty.call(payload, 'customAvatarUrl') &&
      payload.customAvatarUrl !== undefined;
    const hasFrameUpdate = typeof payload.avatarFrameId === 'string' && payload.avatarFrameId.trim().length > 0;
    const hasBannerUpdate =
      typeof payload.profileBannerTheme === 'string' && payload.profileBannerTheme.trim().length > 0;
    const hasBioUpdate = payload.profileBio !== undefined;

    if (
      hasFighterUpdate &&
      (!requestedFighterId ||
        !Object.prototype.hasOwnProperty.call(FIGHTER_CATALOG, requestedFighterId))
    ) {
      throw noticeError('Tướng đại diện không hợp lệ.');
    }

    let validatedCustomUrl: string | null | undefined;
    if (hasCustomUrlUpdate) {
      if (payload.customAvatarUrl === null) {
        validatedCustomUrl = null;
      } else {
        const clean = sanitizeClientCustomAvatarUrl(payload.customAvatarUrl);
        if (!clean) {
          throw noticeError(
            'Ảnh đại diện không hợp lệ hoặc vượt quá ~400KB (chỉ hỗ trợ PNG, JPEG, WebP).'
          );
        }
        validatedCustomUrl = clean;
      }
    }

    const fallbackFighter: FighterId =
      requestedFighterId ?? this.profile?.showcaseFighterId ?? 'luffy';
    const fallbackCustomUrl: string | null =
      validatedCustomUrl !== undefined
        ? validatedCustomUrl
        : (this.profile?.customAvatarUrl ?? null);
    const fallbackFrameId = hasFrameUpdate
      ? payload.avatarFrameId!.trim()
      : this.profile?.avatarFrameId;
    const fallbackBannerTheme = hasBannerUpdate
      ? payload.profileBannerTheme!.trim()
      : this.profile?.profileBannerTheme;
    const fallbackBio = hasBioUpdate ? payload.profileBio : this.profile?.profileBio;

    const applyLocalUpdate = (
      nextFighterId: FighterId,
      nextCustomAvatarUrl: string | null,
      serverProfile: ClientUserProfile | null,
      synced: boolean,
      nextFrameId?: string,
      nextBannerTheme?: string,
      nextBio?: string
    ) => {
      const uid = serverProfile?.uid ?? this.profile?.uid ?? 'guest_local';
      writeStoredLocalAvatar({
        uid,
        showcaseFighterId: nextFighterId,
        customAvatarUrl: nextCustomAvatarUrl,
        avatarFrameId: nextFrameId,
        profileBannerTheme: nextBannerTheme,
        profileBio: nextBio,
        synced,
      });

      if (serverProfile) {
        this.profile = normalizeClientProfile({
          ...serverProfile,
          showcaseFighterId: nextFighterId,
          customAvatarUrl: nextCustomAvatarUrl,
          ...(nextFrameId ? { avatarFrameId: nextFrameId } : {}),
          ...(nextBannerTheme ? { profileBannerTheme: nextBannerTheme } : {}),
          ...(nextBio !== undefined ? { profileBio: nextBio } : {}),
        });
      } else if (this.profile) {
        const fighterSkin =
          this.profile.loadouts?.[nextFighterId]?.equippedSkinId ?? 'skin_default';
        this.profile = normalizeClientProfile({
          ...this.profile,
          showcaseFighterId: nextFighterId,
          showcaseSkinId: fighterSkin,
          customAvatarUrl: nextCustomAvatarUrl,
          ...(nextFrameId ? { avatarFrameId: nextFrameId } : {}),
          ...(nextBannerTheme ? { profileBannerTheme: nextBannerTheme } : {}),
          ...(nextBio !== undefined ? { profileBio: nextBio } : {}),
        });
      }

      this.emitProfile();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('gld:avatar-updated', {
            detail: {
              showcaseFighterId: nextFighterId,
              customAvatarUrl: nextCustomAvatarUrl,
              avatarFrameId: nextFrameId,
              profileBannerTheme: nextBannerTheme,
              profileBio: nextBio,
            },
          })
        );
      }
    };

    if (!inMemorySessionToken) {
      await this.bootstrapSession().catch(() => null);
    }

    if (!inMemorySessionToken) {
      applyLocalUpdate(
        fallbackFighter,
        fallbackCustomUrl,
        null,
        false,
        fallbackFrameId,
        fallbackBannerTheme,
        fallbackBio
      );
      return {
        ok: true,
        showcaseFighterId: fallbackFighter,
        customAvatarUrl: fallbackCustomUrl,
        avatarFrameId: fallbackFrameId,
        profileBannerTheme: fallbackBannerTheme,
        profileBio: fallbackBio,
        profile: this.profile,
      };
    }

    const requestBody: Record<string, unknown> = {};
    if (hasFighterUpdate) requestBody.showcaseFighterId = requestedFighterId;
    if (hasCustomUrlUpdate) requestBody.customAvatarUrl = validatedCustomUrl;
    if (hasFrameUpdate) requestBody.avatarFrameId = payload.avatarFrameId!.trim();
    if (hasBannerUpdate) requestBody.profileBannerTheme = payload.profileBannerTheme!.trim();
    if (hasBioUpdate) requestBody.profileBio = payload.profileBio;

    try {
      const res = await this.apiRequest<{
        ok: boolean;
        showcaseFighterId: FighterId;
        customAvatarUrl: string | null;
        avatarFrameId?: string;
        profileBannerTheme?: string;
        profileBio?: string;
        profile?: ClientUserProfile;
      }>('/api/profile/avatar', 'POST', requestBody);

      const finalFighterId: FighterId =
        res.showcaseFighterId &&
        Object.prototype.hasOwnProperty.call(FIGHTER_CATALOG, res.showcaseFighterId)
          ? res.showcaseFighterId
          : fallbackFighter;
      const finalCustomUrl = sanitizeClientCustomAvatarUrl(res.customAvatarUrl);
      const finalFrameId = res.avatarFrameId ?? fallbackFrameId;
      const finalBannerTheme = res.profileBannerTheme ?? fallbackBannerTheme;
      const finalBio = res.profileBio ?? fallbackBio;

      applyLocalUpdate(
        finalFighterId,
        finalCustomUrl,
        res.profile ?? null,
        true,
        finalFrameId,
        finalBannerTheme,
        finalBio
      );

      return {
        ok: Boolean(res.ok ?? true),
        showcaseFighterId: finalFighterId,
        customAvatarUrl: finalCustomUrl,
        avatarFrameId: finalFrameId,
        profileBannerTheme: finalBannerTheme,
        profileBio: finalBio,
        profile: this.profile,
      };
    } catch (err) {
      if (err instanceof ApiRequestError && err.status >= 400 && err.status < 500) {
        throw err;
      }
      applyLocalUpdate(
        fallbackFighter,
        fallbackCustomUrl,
        null,
        false,
        fallbackFrameId,
        fallbackBannerTheme,
        fallbackBio
      );
      return {
        ok: true,
        showcaseFighterId: fallbackFighter,
        customAvatarUrl: fallbackCustomUrl,
        avatarFrameId: fallbackFrameId,
        profileBannerTheme: fallbackBannerTheme,
        profileBio: fallbackBio,
        profile: this.profile,
      };
    }
  }

  // ==================== REALTIME WEBSOCKET MULTIPLAYER ====================

  private bindNetworkLifecycleOnce(): void {
    if (this.lifecycleBound || typeof window === 'undefined') return;
    this.lifecycleBound = true;

    const wakeReconnect = () => {
      if (!inMemorySessionToken) return;
      if (
        this.ws &&
        (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
      ) {
        return;
      }
      this.reconnectAttempts = 0;
      if (this.reconnectTimer !== null) {
        window.clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
      this.connectWebSocket();
    };

    window.addEventListener('online', wakeReconnect);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        wakeReconnect();
      }
    });
  }

  private connectWebSocket(): void {
    if (typeof window === 'undefined' || !inMemorySessionToken) return;
    this.bindNetworkLifecycleOnce();
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    if (this.choosingRoute) return;
    const routes = performance.now() >= this.primaryOnlyUntil && !this.reconnectAttempts
      ? selectGameRoute(wsUrl, this.gameRoutes) : null;
    if (!routes) return this.bindGameSocket(new WebSocket(wsUrl), false);
    this.choosingRoute = true;
    void routes.then(winner => {
      this.choosingRoute = false;
      if (!inMemorySessionToken) { winner?.close(); return; }
      const socket = winner?.readyState === WebSocket.OPEN ? winner : new WebSocket(wsUrl);
      this.bindGameSocket(socket, socket.url !== wsUrl);
    });
  }

  private bindGameSocket(socket: WebSocket, alternate: boolean): void {
    this.ws = socket;

    const opened = () => {
      this.wsAuthenticated = false;
      this.resetCombatSyncState();
      this.mobaSnapshotMerger.reset();
      this.updateRt({ wsConnected: true, lastErrorNotice: null });
      if (inMemorySessionToken) {
        this.sendWs({ type: 'auth', token: inMemorySessionToken });
      }
      this.rttSamples = [];
      mobaNet.resetConnection();
      this.sendWsPingNow();
      if (this.pingInterval !== null) window.clearInterval(this.pingInterval);
      this.pingInterval = window.setInterval(() => {
        this.sendWsPingNow();
      }, WS_PING_INTERVAL_MS);
    };

    socket.onmessage = (ev) => {
      // MessageEvent.timeStamp = when the frame reached the page, not when the busy render loop got to it.
      const nowMs = performance.now();
      const ts = ev.timeStamp;
      this.wsMsgArrivalMs = Number.isFinite(ts) && ts > 0 && ts <= nowMs && nowMs - ts < 2_000 ? ts : nowMs;
      try {
        const packet = JSON.parse(String(ev.data)) as ServerWsPacket;
        this.handleServerWsPacket(packet);
      } catch {
        // Ignore malformed packets
      }
    };

    socket.onerror = () => {
      // Handled cleanly by onclose jittered backoff
    };

    socket.onclose = (event) => {
      if (this.ws !== socket) return;
      if (alternate) this.primaryOnlyUntil = performance.now() + 60_000;
      this.ws = null;
      this.wsAuthenticated = false;
      this.updateRt({ wsConnected: false });
      if (this.pingInterval !== null) {
        window.clearInterval(this.pingInterval);
        this.pingInterval = null;
      }
      if (!inMemorySessionToken) return;
      const delayMs = computeReconnectBackoffMs(this.reconnectAttempts)
        + (event.code === 1013 ? 2000 + Math.random() * 8000 : 0);
      this.reconnectAttempts += 1;
      if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = window.setTimeout(() => {
        this.reconnectTimer = null;
        this.connectWebSocket();
      }, delayMs);
    };
    if (socket.readyState === WebSocket.OPEN) opened();
    else socket.onopen = opened;
  }

  /** Median of the last 5 RTT samples, clamped to 1..999 ms. */
  private smoothedPingMs(rawRtt: number): number {
    if (Number.isFinite(rawRtt) && rawRtt > 0) {
      this.rttSamples.push(rawRtt);
      if (this.rttSamples.length > 5) this.rttSamples.shift();
    }
    if (this.rttSamples.length === 0) return this.rtState.pingMs;
    const sorted = [...this.rttSamples].sort((a, b) => a - b);
    return Math.max(1, Math.min(999, Math.round(sorted[Math.floor(sorted.length / 2)]!)));
  }

  private handleServerWsPacket(rawPacket: ServerWsPacket): void {
    let packet: ServerWsPacket = rawPacket;
    if (packet.type === 'moba_snapshot_delta') {
      // 30 Hz compact stream: rebuild a complete snapshot (null = no base yet, server resends a full)
      const merged = this.mobaSnapshotMerger.apply(packet);
      if (!merged) return;
      packet = merged;
    } else if (packet.type === 'moba_snapshot') {
      this.mobaSnapshotMerger.apply(packet);
    }
    switch (packet.type) {
      case 'region_probe':
        this.regions.configure(packet.nodes);
        if (this.rtState.queueStatus?.mode === 'RANKED_3V3' || this.rtState.draftState?.mode === 'RANKED_3V3') {
          this.regions.probe();
        }
        return;
      case 'region_join':
        this.regions.join(packet);
        return;
      case 'region_stop':
        this.regions.stop(packet.roomCode);
        if (packet.interrupted) {
          this.updateRt({ activeMatchStart:null, draftState:null, latestMobaSnapshot:null,
            lastErrorNotice:'Máy chủ trận đấu mất kết nối. Trận đã huỷ và không trừ điểm.' });
        }
        break;
      case 'auth_ok': {
        if (!packet.uid) {
          this.updateRt({ onlinePlayers: packet.onlinePlayers });
          break;
        }
        this.reconnectAttempts = 0;
        if (this.authenticatedUid && this.authenticatedUid !== packet.uid) this.regions.stop();
        this.authenticatedUid = packet.uid;
        this.wsAuthenticated = true;
        // Opt in to the 30 Hz delta snapshot stream (server falls back to legacy 10 Hz if absent)
        this.sendWs({ type: 'moba_net_caps', delta: true, v: 2 });
        this.updateRt({ onlinePlayers: packet.onlinePlayers });
        if (this.pendingPostAuthPacket) {
          const pending = this.pendingPostAuthPacket;
          this.pendingPostAuthPacket = null;
          this.sendWs(pending);
        }
        if (this.pendingVoiceStatePacket) {
          const pendingVoice = this.pendingVoiceStatePacket;
          this.pendingVoiceStatePacket = null;
          this.sendWs(pendingVoice);
        }
        if (this.pendingVoiceSignals.length > 0) {
          const queuedSignals = this.pendingVoiceSignals.splice(0, this.pendingVoiceSignals.length);
          for (const sig of queuedSignals) {
            this.sendWs(sig);
          }
        }
        break;
      }
      case 'ws_pong': {
        const rawRtt = (this.wsMsgArrivalMs || performance.now()) - packet.t;
        if (Number.isFinite(rawRtt) && rawRtt > 0) mobaNet.noteRtt(rawRtt);
        const measured = this.smoothedPingMs(rawRtt);
        if (Number.isFinite(measured) && measured !== this.rtState.pingMs) {
          this.updateRt({ pingMs: measured });
        }
        break;
      }
      case 'pong': {
        const rawRtt = Date.now() - packet.clientTime;
        if (Number.isFinite(rawRtt) && rawRtt > 0) mobaNet.noteRtt(rawRtt);
        const measured = this.smoothedPingMs(rawRtt);
        if (Number.isFinite(measured) && measured !== this.rtState.pingMs) {
          this.updateRt({ pingMs: measured });
        }
        break;
      }
      case 'queue_status':
        if (packet.mode === 'RANKED_3V3') this.regions.probe();
        this.updateRt({
          queueStatus: {
            mode: normalizeOnlineQueueMode(packet.mode),
            elapsedSec: packet.elapsedSec,
            ...(packet.estimatedBotBackfillSec !== undefined
              ? { estimatedBotBackfillSec: packet.estimatedBotBackfillSec }
              : {}),
            ...(packet.foundCount !== undefined ? { foundCount: packet.foundCount } : {}),
            ...(packet.requiredCount !== undefined ? { requiredCount: packet.requiredCount } : {}),
            ...(packet.queueLockRemainingSec !== undefined
              ? { queueLockRemainingSec: packet.queueLockRemainingSec }
              : {}),
          },
        });
        break;
      case 'match_ready_check':
        if (packet.status === 'ACCEPTED' || packet.status === 'CANCELLED') {
          this.updateRt({
            readyCheck: null,
            ...(packet.status === 'CANCELLED' && packet.reason
              ? { lastErrorNotice: packet.reason }
              : {}),
          });
        } else {
          this.updateRt({
            queueStatus: null,
            readyCheck: packet,
          });
        }
        break;
      case 'private_room_ready': {
        const participants: PrivateRoomParticipant[] =
          packet.participants && packet.participants.length > 0
            ? packet.participants
            : [
                {
                  uid: packet.host.uid,
                  showcaseFighterId: packet.host.showcaseFighterId,
                  customAvatarUrl: packet.host.customAvatarUrl,
                  username: packet.host.username,
                  fighterId: packet.host.showcaseFighterId,
                  skinId: packet.host.showcaseSkinId,
                  bountyElo: packet.host.bountyElo,
                  rankTier: packet.host.rankTier,
                  team: 1,
                  slot: 1,
                  isBot: packet.host.isBot,
                  equippedShipId: packet.host.equippedShipId ?? DEFAULT_STARTER_SHIP_ID,
                  equippedShipLevel: packet.host.equippedShipLevel ?? 1,
                },
              ];
        this.updateRt({
          queueStatus: null,
          readyCheck: null,
          privateRoom: {
            roomCode: packet.roomCode,
            mode: normalizeOnlineQueueMode(packet.mode),
            host: packet.host,
            participants,
            shipVotes: packet.shipVotes ?? {},
            selectedTeamShipId:
              packet.selectedTeamShipId ??
              packet.host.equippedShipId ??
              DEFAULT_STARTER_SHIP_ID,
            selectedTeamShipLevel:
              packet.selectedTeamShipLevel ??
              clampShipLevel(packet.host.equippedShipLevel ?? 1),
            shipChatMessages: packet.shipChatMessages ?? [],
          },
          privateRoomParticipants: participants,
        });
        break;
      }
      case 'room_invite_received':
        this.updateRt({ latestRoomInvite: packet.invite });
        break;
      case 'draft_state':
        if (packet.mode === 'RANKED_3V3') this.regions.probe();
        this.updateRt({
          queueStatus: null,
          readyCheck: null,
          privateRoom: null,
          privateRoomParticipants: [],
          latestRoomInvite: null,
          relayState: null,
          draftState: packet,
        });
        break;
      case 'match_start': {
        this.resetCombatSyncState();
        const localUid = this.profile?.uid ?? '';
        const localMatchPlayer =
          packet.players.find((pl) => pl.profile.uid === localUid) ?? packet.players[0];
        const teamFallbackShipId =
          localMatchPlayer?.team === 2
            ? (packet.team2ShipId ?? packet.selectedTeamShipId)
            : (packet.team1ShipId ?? packet.selectedTeamShipId);
        const teamFallbackShipLevel =
          localMatchPlayer?.team === 2
            ? (packet.team2ShipLevel ?? packet.selectedTeamShipLevel)
            : (packet.team1ShipLevel ?? packet.selectedTeamShipLevel);
        const matchShipId =
          localMatchPlayer?.teamShipId ??
          teamFallbackShipId ??
          localMatchPlayer?.profile.equippedShipId;
        const matchShipLevel = clampShipLevel(
          localMatchPlayer?.teamShipLevel ??
            teamFallbackShipLevel ??
            localMatchPlayer?.profile.equippedShipLevel ??
            1
        );
        if (typeof window !== 'undefined' && matchShipId && isValidShipId(matchShipId)) {
          (
            window as Window & {
              __gldEquippedShipSync?: { shipId: string; level: number };
            }
          ).__gldEquippedShipSync = { shipId: matchShipId, level: matchShipLevel };
          window.dispatchEvent(
            new CustomEvent('gld:ship-equipped', {
              detail: { shipId: matchShipId, level: matchShipLevel },
            })
          );
        }
        this.updateRt({
          queueStatus: null,
          readyCheck: null,
          privateRoom: null,
          privateRoomParticipants: [],
          latestRoomInvite: null,
          draftState: null,
          activeMatchStart: packet,
          leftMatch: null,
          latestMobaSnapshot: null,
          mobaSurrenderVote: null,
          relayState: null,
          latestSettlement: null,
        });
        break;
      }
      case 'room_snapshot':
        // Avoid triggering full React root re-renders 33x/sec during WebGL combat; GameEngine consumes packets directly via onServerPacket
        if (this.rtState.latestRoomSnapshot === null) {
          this.updateRt({ latestRoomSnapshot: packet });
        } else {
          this.rtState.latestRoomSnapshot = packet;
        }
        break;
      case 'moba_snapshot': {
        const nextSurrender = packet.surrender ?? null;
        const prevSurrender = this.rtState.mobaSurrenderVote;
        const surrenderChanged =
          Boolean(prevSurrender?.active) !== Boolean(nextSurrender?.active) ||
          (nextSurrender?.yesUids.length ?? 0) !== (prevSurrender?.yesUids.length ?? 0) ||
          (nextSurrender?.noUids.length ?? 0) !== (prevSurrender?.noUids.length ?? 0);
        if (this.rtState.latestMobaSnapshot === null || surrenderChanged) {
          this.updateRt({
            latestMobaSnapshot: packet,
            mobaSurrenderVote: nextSurrender,
          });
        } else {
          this.rtState.latestMobaSnapshot = packet;
          this.rtState.mobaSurrenderVote = nextSurrender;
        }
        break;
      }
      case 'moba_surrender_vote':
        this.updateRt({ mobaSurrenderVote: packet.state });
        break;
      case 'moba_event':
        if (packet.event.kind === 'surrender_result') {
          this.updateRt({ mobaSurrenderVote: null });
        }
        break;
      case 'moba_ping':
      case 'moba_chat':
        break;
      case 'relay_state':
        this.updateRt({ relayState: packet.relay });
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('gld:relay-state', { detail: packet })
          );
        }
        break;
      case 'relay_solo_switch':
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('gld:relay-solo-switch', { detail: packet })
          );
        }
        break;
      case 'match_settled':
        this.regions.stop();
        this.resetCombatSyncState();
        this.updateRt({
          latestSettlement: packet.settlement,
          readyCheck: null,
          activeMatchStart: null,
          leftMatch: null,
          latestRoomSnapshot: null,
          latestMobaSnapshot: null,
          mobaSurrenderVote: null,
          relayState: null,
        });
        void this.refreshProfile();
        break;
      case 'match_over':
        this.regions.stop();
        this.updateRt({ leftMatch: null, activeMatchStart: null, lastErrorNotice: 'Trận đấu đã kết thúc.' });
        break;
      case 'error_notice':
        this.updateRt({ lastErrorNotice: packet.message });
        break;
      case 'voice_room_peers':
      case 'voice_peer_update':
      case 'voice_signal': {
        for (const listener of this.voicePacketListeners) {
          listener(packet);
        }
        break;
      }
    }

    for (const handler of this.packetHandlers) {
      handler(packet);
    }
  }

  /**
   * Sends compact 2-decimal combat input packets throttled to <= 30ms (~33 Hz) for continuous
   * movement, while discrete attack / Ultimate / Future Sight dodge / transform packets flush
   * IMMEDIATELY (0ms delay) over WebSocket with backpressure protection.
   */
  sendCombatInput(input: CombatInputSyncPayload): boolean {
    const ws = this.regions.gameSocket;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;

    const hasDiscretePayload =
      Boolean(input.attackEvent) ||
      Boolean(input.ultimateCast) ||
      input.ultimateDodged !== undefined;
    const isDiscreteInstant =
      hasDiscretePayload ||
      input.formIndex !== this.lastCombatFormIndex ||
      input.reviveTargetUid !== this.lastCombatReviveUid ||
      (input.state !== this.lastCombatState && isInstantDiscreteCombatState(input.state));

    if (ws.bufferedAmount >= WS_VOLATILE_MAX_BUFFERED) {
      if (!hasDiscretePayload || ws.bufferedAmount >= WS_CRITICAL_MAX_BUFFERED) {
        return false;
      }
    }

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const elapsedMs = nowMs - this.lastCombatSentAtMs;
    // Flush starts/stops on the input frame, still using the continuous budget
    // so the last slot stays available for a skill.
    const movingChanged = this.rtState.latestMobaSnapshot !== null &&
      ((input.state === 'move') !== (this.lastCombatState === 'move'));
    if (!isDiscreteInstant && !movingChanged && elapsedMs < COMBAT_SYNC_THROTTLE_MS) {
      return false;
    }
    // Sliding-window budget: never exceed the server's 30 inputs/s cap, even with discrete bursts.
    const budgetCut = nowMs - COMBAT_BUDGET_WINDOW_MS;
    const sentTimes = this.combatSentTimes;
    while (sentTimes.length > 0 && sentTimes[0] <= budgetCut) sentTimes.shift();
    if (sentTimes.length >= (isDiscreteInstant ? COMBAT_BUDGET_DISCRETE : COMBAT_BUDGET_CONTINUOUS)) {
      return false;
    }

    const qx = round2Combat(input.x);
    const qy = round2Combat(input.y);
    const qz = round2Combat(input.z);
    const qYaw = round2Combat(input.facingYaw);
    const qEnergy = round1Combat(input.skillEnergy);
    const qRage = round1Combat(input.rage);

    if (!isDiscreteInstant && Number.isFinite(this.lastCombatX)) {
      const posUnchanged =
        Math.abs(qx - this.lastCombatX) < 0.01 &&
        Math.abs(qy - this.lastCombatY) < 0.01 &&
        Math.abs(qz - this.lastCombatZ) < 0.01 &&
        Math.abs(qYaw - this.lastCombatYaw) < 0.01;
      const metaUnchanged =
        input.state === this.lastCombatState &&
        Math.abs(qEnergy - this.lastCombatEnergy) < 0.5 &&
        Math.abs(qRage - this.lastCombatRage) < 0.5;

      if (posUnchanged && metaUnchanged && elapsedMs < COMBAT_IDLE_HEARTBEAT_MS) {
        return false;
      }
    }

    this.combatSeq =
      typeof input.seq === 'number' && Number.isFinite(input.seq) && input.seq > this.combatSeq
        ? Math.trunc(input.seq)
        : this.combatSeq + 1;
    this.lastCombatSentAtMs = nowMs;
    this.combatSentTimes.push(nowMs);
    this.lastCombatX = qx;
    this.lastCombatY = qy;
    this.lastCombatZ = qz;
    this.lastCombatYaw = qYaw;
    this.lastCombatState = input.state;
    this.lastCombatFormIndex = input.formIndex;
    this.lastCombatEnergy = qEnergy;
    this.lastCombatRage = qRage;
    this.lastCombatReviveUid = input.reviveTargetUid;

    const pkt = this.combatScratchPacket;
    pkt.seq = this.combatSeq;
    pkt.x = qx;
    pkt.y = qy;
    pkt.z = qz;
    pkt.facingYaw = qYaw;
    pkt.state = input.state;
    pkt.formIndex = input.formIndex;
    pkt.skillEnergy = qEnergy;
    pkt.rage = qRage;
    // Strip client-claimed damage on wire (P0-2: server prices hits from skillId/moveName)
    pkt.attackEvent = input.attackEvent
      ? {
          ...(input.attackEvent.targetUid ? { targetUid: input.attackEvent.targetUid } : {}),
          ...(input.attackEvent.skillId ? { skillId: input.attackEvent.skillId } : {}),
          ...(typeof input.attackEvent.directionX === 'number'
            ? { directionX: input.attackEvent.directionX }
            : {}),
          ...(typeof input.attackEvent.directionZ === 'number'
            ? { directionZ: input.attackEvent.directionZ }
            : {}),
          comboCount: input.attackEvent.comboCount,
          moveName: input.attackEvent.moveName,
          ...(input.attackEvent.ultimateCast
            ? { ultimateCast: input.attackEvent.ultimateCast }
            : {}),
          ...(input.attackEvent.ultimateDodged
            ? { ultimateDodged: input.attackEvent.ultimateDodged }
            : {}),
        }
      : undefined;
    pkt.ultimateCast = input.ultimateCast;
    pkt.ultimateDodged = input.ultimateDodged;
    pkt.reviveTargetUid = input.reviveTargetUid;

    const encoded = JSON.stringify(pkt);
    pkt.attackEvent = undefined;
    pkt.ultimateCast = undefined;
    pkt.ultimateDodged = undefined;
    pkt.reviveTargetUid = undefined;

    ws.send(encoded);
    return true;
  }

  /**
   * Backwards-compatible alias for `sendCombatInput`.
   */
  sendCombatSync(input: CombatInputSyncPayload): boolean {
    return this.sendCombatInput(input);
  }

  sendWs(packet: ClientWsPacket): void {
    const gameplay = packet.type === 'combat_input' || packet.type === 'ws_ping' ||
      (packet.type.startsWith('moba_') && packet.type !== 'moba_net_caps');
    const ws = gameplay ? this.regions.gameSocket : this.ws;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;

    if (packet.type === 'combat_input') {
      this.sendCombatInput(packet);
      return;
    }

    if (packet.type === 'ws_ping' || packet.type === 'ping') {
      if (ws.bufferedAmount < WS_VOLATILE_MAX_BUFFERED) {
        ws.send(JSON.stringify(packet));
      }
      return;
    }

    if (ws.bufferedAmount < WS_CRITICAL_MAX_BUFFERED) {
      ws.send(JSON.stringify(packet));
    }
  }

  joinMatchmakingQueue(
    mode: OnlineQueueMode,
    fighterId?: FighterId,
    squadIds?: [FighterId, FighterId, FighterId],
    autoFillBots?: boolean
  ): void {
    if (mode === 'RANKED_3V3') this.regions.probe();
    const p = this.profile;
    const chosenFighter = fighterId ?? p?.showcaseFighterId ?? 'luffy';
    const chosenSquad = squadIds ?? p?.equippedSquadIds ?? [chosenFighter, 'zoro', 'sanji'];
    const skinId = p?.loadouts[chosenFighter]?.equippedSkinId ?? p?.showcaseSkinId ?? 'skin_default';
    this.sendWs({
      type: 'queue_join',
      mode: normalizeOnlineQueueMode(mode),
      fighterId: chosenFighter,
      squadIds: chosenSquad,
      skinId,
      ...(autoFillBots !== undefined ? { autoFillBots: Boolean(autoFillBots) } : {}),
    });
  }

  joinQueue(
    mode: OnlineQueueMode,
    fighterId?: FighterId,
    squadIds?: [FighterId, FighterId, FighterId],
    autoFillBots?: boolean
  ): void {
    this.joinMatchmakingQueue(mode, fighterId, squadIds, autoFillBots);
  }

  cancelQueue(): void {
    this.sendWs({ type: 'queue_cancel' });
    this.updateRt({ queueStatus: null });
  }

  createPrivateRoom(
    mode: OnlineQueueMode = 'RANKED_1V1',
    fighterId?: FighterId,
    squadIds?: [FighterId, FighterId, FighterId],
    autoFillBots?: boolean
  ): void {
    const p = this.profile;
    const chosenFighter = fighterId ?? p?.showcaseFighterId ?? 'luffy';
    const chosenSquad = squadIds ?? p?.equippedSquadIds ?? [chosenFighter, 'zoro', 'sanji'];
    const skinId = p?.loadouts[chosenFighter]?.equippedSkinId ?? 'skin_default';
    const pkt: ClientWsPacket = {
      type: 'room_create_private',
      mode: normalizeOnlineQueueMode(mode),
      fighterId: chosenFighter,
      squadIds: chosenSquad,
      skinId,
      ...(autoFillBots !== undefined ? { autoFillBots: Boolean(autoFillBots) } : {}),
    };
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.wsAuthenticated) {
      this.pendingPostAuthPacket = pkt;
      this.connectWebSocket();
      return;
    }
    this.sendWs(pkt);
  }

  joinPrivateRoom(
    roomCode: string,
    fighterId?: FighterId,
    squadIds?: [FighterId, FighterId, FighterId]
  ): void {
    const p = this.profile;
    const chosenFighter = fighterId ?? p?.showcaseFighterId ?? 'luffy';
    const chosenSquad = squadIds ?? p?.equippedSquadIds ?? [chosenFighter, 'zoro', 'sanji'];
    const skinId = p?.loadouts[chosenFighter]?.equippedSkinId ?? 'skin_default';
    this.updateRt({ latestRoomInvite: null });
    const pkt: ClientWsPacket = {
      type: 'room_join_private',
      roomCode: roomCode.trim().toUpperCase(),
      fighterId: chosenFighter,
      squadIds: chosenSquad,
      skinId,
    };
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.wsAuthenticated) {
      this.pendingPostAuthPacket = pkt;
      this.connectWebSocket();
      return;
    }
    this.sendWs(pkt);
  }

  startPrivateRoomMatch(opts?: { autoFillBots?: boolean; autoFill?: boolean }): void {
    this.sendWs({
      type: 'start_private_room_match',
      ...(opts?.autoFill !== undefined ? { autoFill: Boolean(opts.autoFill) } : {}),
      ...(opts?.autoFillBots !== undefined ? { autoFillBots: Boolean(opts.autoFillBots) } : {}),
    });
  }

  addPrivateRoomBot(opts?: {
    roomCode?: string;
    slot?: MatchSlot;
    team?: 1 | 2;
    fighterId?: FighterId;
    replace?: boolean;
  }): void {
    const cleanCode = opts?.roomCode ?? this.rtState.privateRoom?.roomCode;
    this.sendWs({
      type: 'room_add_bot',
      ...(cleanCode ? { roomCode: cleanCode } : {}),
      ...(opts?.slot ? { slot: opts.slot } : {}),
      ...(opts?.team ? { team: opts.team } : {}),
      ...(opts?.fighterId ? { fighterId: opts.fighterId } : {}),
      ...(opts?.replace ? { replace: true } : {}),
    });
  }

  removePrivateRoomBot(opts?: {
    roomCode?: string;
    uid?: string;
    slot?: MatchSlot;
    all?: boolean;
  }): void {
    const cleanCode = opts?.roomCode ?? this.rtState.privateRoom?.roomCode;
    this.sendWs({
      type: 'room_remove_bot',
      ...(cleanCode ? { roomCode: cleanCode } : {}),
      ...(opts?.uid ? { uid: opts.uid } : {}),
      ...(opts?.slot ? { slot: opts.slot } : {}),
      ...(opts?.all ? { all: true } : {}),
    });
  }

  fillPrivateRoomBots(roomCode?: string): void {
    const cleanCode = roomCode ?? this.rtState.privateRoom?.roomCode;
    this.sendWs({
      type: 'room_fill_bots',
      ...(cleanCode ? { roomCode: cleanCode } : {}),
    });
  }

  private resolveOptimisticTeamShipSelection(
    members: ReadonlyArray<{
      uid: string;
      username: string;
      ownedShips?: readonly string[];
      shipLevels?: Readonly<Record<string, number>>;
      equippedShipId?: string | null;
      equippedShipLevel?: number;
    }>,
    shipVotes: Readonly<Record<string, string>>,
    hostUid: string
  ): { selectedTeamShipId: string; selectedTeamShipLevel: number } {
    const pool = buildSortedTeamShipPool(members);
    const poolByShipId = new Map(pool.map((item) => [item.shipId as string, item]));
    const counts = new Map<string, number>();
    let maxVotes = 0;

    for (const votedSid of Object.values(shipVotes)) {
      if (!poolByShipId.has(votedSid)) continue;
      const next = (counts.get(votedSid) ?? 0) + 1;
      counts.set(votedSid, next);
      if (next > maxVotes) maxVotes = next;
    }

    if (maxVotes > 0) {
      const tied = pool.filter((item) => (counts.get(item.shipId) ?? 0) === maxVotes);
      const hostVote = shipVotes[hostUid];
      const hostPick =
        tied.length > 1 && hostVote ? tied.find((item) => item.shipId === hostVote) : undefined;
      const winner =
        hostPick ??
        [...tied].sort(
          (a, b) =>
            b.powerRankOrder - a.powerRankOrder ||
            b.level - a.level ||
            b.combatPowerScore - a.combatPowerScore
        )[0];
      if (winner) {
        return {
          selectedTeamShipId: winner.shipId,
          selectedTeamShipLevel: winner.level,
        };
      }
    }

    const fallback = pool[pool.length - 1];
    return {
      selectedTeamShipId: fallback?.shipId ?? DEFAULT_STARTER_SHIP_ID,
      selectedTeamShipLevel: fallback?.level ?? 1,
    };
  }

  voteRoomShip(shipId: string): void {
    const cleanShipId = String(shipId || '').trim();
    if (!isValidShipId(cleanShipId)) return;

    const myUid = this.profile?.uid ?? 'local_captain';
    const curRoom = this.rtState.privateRoom;
    if (curRoom) {
      const baseParticipants =
        curRoom.participants && curRoom.participants.length > 0
          ? curRoom.participants
          : this.rtState.privateRoomParticipants;
      const nextVotes: Record<string, string> = {
        ...(curRoom.shipVotes ?? {}),
        [myUid]: cleanShipId,
      };
      const nextParticipants = baseParticipants.map((pt) =>
        pt.uid === myUid ? { ...pt, votedShipId: cleanShipId } : pt
      );
      const poolInputs =
        nextParticipants.length > 0
          ? nextParticipants
          : [
              {
                uid: myUid,
                username: this.profile?.username ?? 'Thuyền Trưởng',
                ownedShips: this.profile?.ownedShips ?? [DEFAULT_STARTER_SHIP_ID],
                shipLevels: this.profile?.shipLevels ?? { [DEFAULT_STARTER_SHIP_ID]: 1 },
                equippedShipId: this.profile?.equippedShipId ?? DEFAULT_STARTER_SHIP_ID,
                equippedShipLevel:
                  this.profile?.shipLevels?.[this.profile?.equippedShipId ?? ''] ?? 1,
              },
            ];
      const resolved = this.resolveOptimisticTeamShipSelection(
        poolInputs,
        nextVotes,
        curRoom.host.uid
      );
      this.updateRt({
        privateRoom: {
          ...curRoom,
          participants: nextParticipants,
          shipVotes: nextVotes,
          selectedTeamShipId: resolved.selectedTeamShipId,
          selectedTeamShipLevel: resolved.selectedTeamShipLevel,
        },
        privateRoomParticipants: nextParticipants,
      });
    } else if (this.rtState.draftState) {
      const curDraft = this.rtState.draftState;
      const localTeam = curDraft.players.find((pl) => pl.profile.uid === myUid)?.team ?? 1;
      const isTeamLocked =
        localTeam === 2 ? Boolean(curDraft.team2ShipLocked) : Boolean(curDraft.team1ShipLocked);
      if (isTeamLocked) return;

      const baseTeamVotes =
        localTeam === 2
          ? (curDraft.team2ShipVotes ?? curDraft.shipVotes ?? {})
          : (curDraft.team1ShipVotes ?? curDraft.shipVotes ?? {});
      const nextVotes: Record<string, string> = {
        ...baseTeamVotes,
        [myUid]: cleanShipId,
      };
      const nextPlayers = curDraft.players.map((pl) =>
        pl.profile.uid === myUid ? { ...pl, votedShipId: cleanShipId } : pl
      );
      const teamPlayers = nextPlayers.filter((pl) => pl.team === localTeam);
      const hostUid = teamPlayers[0]?.profile.uid ?? nextPlayers[0]?.profile.uid ?? myUid;
      const resolved = this.resolveOptimisticTeamShipSelection(
        (teamPlayers.length > 0 ? teamPlayers : nextPlayers).map((pl) => ({
          uid: pl.profile.uid,
          username: pl.profile.username,
          ownedShips: pl.ownedShips,
          shipLevels: pl.shipLevels,
          equippedShipId: pl.profile.equippedShipId ?? DEFAULT_STARTER_SHIP_ID,
          equippedShipLevel: pl.profile.equippedShipLevel ?? 1,
        })),
        nextVotes,
        hostUid
      );
      this.updateRt({
        draftState: {
          ...curDraft,
          players: nextPlayers,
          shipVotes: nextVotes,
          selectedTeamShipId: resolved.selectedTeamShipId,
          selectedTeamShipLevel: resolved.selectedTeamShipLevel,
          ...(localTeam === 2
            ? {
                team2ShipVotes: nextVotes,
                team2ShipId: resolved.selectedTeamShipId,
                team2ShipLevel: resolved.selectedTeamShipLevel,
              }
            : {
                team1ShipVotes: nextVotes,
                team1ShipId: resolved.selectedTeamShipId,
                team1ShipLevel: resolved.selectedTeamShipLevel,
              }),
        },
      });
    }

    this.sendWs({
      type: 'ROOM_VOTE_SHIP',
      shipId: cleanShipId,
    });
  }

  sendRoomShipChat(text: string, suggestedShipId?: string | null): void {
    const cleanText = String(text ?? '')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/[<>]/g, '')
      .trim()
      .slice(0, 140);
    if (!cleanText) return;

    const cleanSuggested =
      typeof suggestedShipId === 'string' && isValidShipId(suggestedShipId.trim())
        ? suggestedShipId.trim()
        : null;

    const myUid = this.profile?.uid ?? 'local_captain';
    const myName = this.profile?.username ?? 'Thuyền Trưởng';
    const optimisticMsg: RoomShipChatMessage = {
      id: `opt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      senderUid: myUid,
      senderName: myName,
      text: cleanText,
      suggestedShipId: cleanSuggested,
      createdAtMs: Date.now(),
    };

    const curRoom = this.rtState.privateRoom;
    if (curRoom) {
      const nextChat = [...(curRoom.shipChatMessages ?? []), optimisticMsg].slice(-30);
      const baseParticipants =
        curRoom.participants && curRoom.participants.length > 0
          ? curRoom.participants
          : this.rtState.privateRoomParticipants;
      const nextVotes: Record<string, string> = {
        ...(curRoom.shipVotes ?? {}),
        ...(cleanSuggested ? { [myUid]: cleanSuggested } : {}),
      };
      const nextParticipants = cleanSuggested
        ? baseParticipants.map((pt) =>
            pt.uid === myUid ? { ...pt, votedShipId: cleanSuggested } : pt
          )
        : baseParticipants;
      const resolved = cleanSuggested
        ? this.resolveOptimisticTeamShipSelection(
            nextParticipants.length > 0
              ? nextParticipants
              : [
                  {
                    uid: myUid,
                    username: myName,
                    ownedShips: this.profile?.ownedShips ?? [DEFAULT_STARTER_SHIP_ID],
                    shipLevels: this.profile?.shipLevels ?? { [DEFAULT_STARTER_SHIP_ID]: 1 },
                  },
                ],
            nextVotes,
            curRoom.host.uid
          )
        : {
            selectedTeamShipId: curRoom.selectedTeamShipId,
            selectedTeamShipLevel: curRoom.selectedTeamShipLevel,
          };

      this.updateRt({
        privateRoom: {
          ...curRoom,
          participants: nextParticipants,
          shipVotes: nextVotes,
          selectedTeamShipId: resolved.selectedTeamShipId,
          selectedTeamShipLevel: resolved.selectedTeamShipLevel,
          shipChatMessages: nextChat,
        },
        privateRoomParticipants: nextParticipants,
      });
    } else if (this.rtState.draftState) {
      const curDraft = this.rtState.draftState;
      const localTeam = curDraft.players.find((pl) => pl.profile.uid === myUid)?.team ?? 1;
      const isTeamLocked =
        localTeam === 2 ? Boolean(curDraft.team2ShipLocked) : Boolean(curDraft.team1ShipLocked);
      const baseTeamChat =
        localTeam === 2
          ? (curDraft.team2ShipChat ?? curDraft.shipChatMessages ?? [])
          : (curDraft.team1ShipChat ?? curDraft.shipChatMessages ?? []);
      const nextChat = [...baseTeamChat, optimisticMsg].slice(-30);
      const applySuggestedVote = Boolean(cleanSuggested && !isTeamLocked);
      const baseTeamVotes =
        localTeam === 2
          ? (curDraft.team2ShipVotes ?? curDraft.shipVotes ?? {})
          : (curDraft.team1ShipVotes ?? curDraft.shipVotes ?? {});
      const nextVotes: Record<string, string> = {
        ...baseTeamVotes,
        ...(applySuggestedVote && cleanSuggested ? { [myUid]: cleanSuggested } : {}),
      };
      const nextPlayers = applySuggestedVote
        ? curDraft.players.map((pl) =>
            pl.profile.uid === myUid ? { ...pl, votedShipId: cleanSuggested } : pl
          )
        : curDraft.players;
      const teamPlayers = nextPlayers.filter((pl) => pl.team === localTeam);
      const hostUid = teamPlayers[0]?.profile.uid ?? nextPlayers[0]?.profile.uid ?? myUid;
      const currentShipId =
        localTeam === 2
          ? (curDraft.team2ShipId ?? curDraft.selectedTeamShipId)
          : (curDraft.team1ShipId ?? curDraft.selectedTeamShipId);
      const currentShipLevel =
        localTeam === 2
          ? (curDraft.team2ShipLevel ?? curDraft.selectedTeamShipLevel)
          : (curDraft.team1ShipLevel ?? curDraft.selectedTeamShipLevel);
      const resolved = applySuggestedVote
        ? this.resolveOptimisticTeamShipSelection(
            (teamPlayers.length > 0 ? teamPlayers : nextPlayers).map((pl) => ({
              uid: pl.profile.uid,
              username: pl.profile.username,
              ownedShips: pl.ownedShips,
              shipLevels: pl.shipLevels,
              equippedShipId: pl.profile.equippedShipId ?? DEFAULT_STARTER_SHIP_ID,
              equippedShipLevel: pl.profile.equippedShipLevel ?? 1,
            })),
            nextVotes,
            hostUid
          )
        : {
            selectedTeamShipId: currentShipId,
            selectedTeamShipLevel: currentShipLevel,
          };

      this.updateRt({
        draftState: {
          ...curDraft,
          players: nextPlayers,
          shipVotes: nextVotes,
          selectedTeamShipId: resolved.selectedTeamShipId,
          selectedTeamShipLevel: resolved.selectedTeamShipLevel,
          shipChatMessages: nextChat,
          ...(localTeam === 2
            ? {
                team2ShipVotes: nextVotes,
                team2ShipId: resolved.selectedTeamShipId,
                team2ShipLevel: resolved.selectedTeamShipLevel,
                team2ShipChat: nextChat,
              }
            : {
                team1ShipVotes: nextVotes,
                team1ShipId: resolved.selectedTeamShipId,
                team1ShipLevel: resolved.selectedTeamShipLevel,
                team1ShipChat: nextChat,
              }),
        },
      });
    }

    this.sendWs({
      type: 'ROOM_SHIP_CHAT',
      text: cleanText,
      suggestedShipId: cleanSuggested,
    });
  }

  public lockRoomShip(shipId?: string): void {
    const cleanShipId =
      typeof shipId === 'string' && shipId.trim().length > 0 ? shipId.trim() : undefined;
    if (cleanShipId && !isValidShipId(cleanShipId)) return;
    this.sendWs({
      type: 'room_lock_ship',
      ...(cleanShipId ? { shipId: cleanShipId } : {}),
    });
  }

  /** Back into the running match (see `leftMatch`). The server answers with `match_start` or `match_over`. */
  returnToMatch(): void {
    this.sendWs({ type: 'match_return' });
  }

  leaveRoom(): void {
    const running = this.rtState.activeMatchStart;
    const leftMatch = running && !this.rtState.latestSettlement ? { roomCode: running.roomCode, mode: running.mode } : null;
    this.regions.stop();
    this.resetCombatSyncState();
    this.pendingPostAuthPacket = null;
    this.pendingVoiceStatePacket = null;
    this.pendingVoiceSignals.length = 0;
    this.sendWs({ type: 'room_leave' });
    this.updateRt({
      readyCheck: null,
      privateRoom: null,
      privateRoomParticipants: [],
      draftState: null,
      activeMatchStart: null,
      leftMatch,
      latestRoomSnapshot: null,
      latestMobaSnapshot: null,
      mobaSurrenderVote: null,
      relayState: null,
    });
    if (typeof window !== 'undefined' && this.profile) {
      const ownShipId = this.profile.equippedShipId ?? DEFAULT_STARTER_SHIP_ID;
      const ownShipLv = this.profile.shipLevels?.[ownShipId] ?? 1;
      (
        window as Window & {
          __gldEquippedShipSync?: { shipId: string; level: number };
        }
      ).__gldEquippedShipSync = { shipId: ownShipId, level: ownShipLv };
      window.dispatchEvent(
        new CustomEvent('gld:ship-equipped', {
          detail: { shipId: ownShipId, level: ownShipLv },
        })
      );
    }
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

  respondReadyCheck(checkId: string, accept: boolean): void {
    this.sendWs({
      type: 'match_ready_check',
      checkId,
      accept: Boolean(accept),
    });
  }

  /** Lane, spell and pet of the 5v5 draft, shown to everybody in the room. */
  sendDraftSetup(setup: { lane?: DraftLane | null; spellId?: MobaSummonerSpellId; petId?: string | null }): void {
    this.sendWs({ type: 'draft_setup', ...setup });
  }

  sendDraftBan(fighterId: FighterId): void {
    this.sendWs({
      type: 'draft_ban',
      fighterId,
    });
  }

  sendMobaPing(pingType: MobaPingType, x: number, z: number): void {
    this.sendWs({
      type: 'moba_ping',
      pingType,
      x,
      z,
    });
  }

  sendMobaChat(text: string): void {
    this.sendWs({ type: 'moba_chat', text });
  }

  sendMobaRecall(cancel = false): void {
    this.sendWs({
      type: 'moba_recall',
      cancel: Boolean(cancel),
    });
  }

  sendMobaShopBuy(itemId: string, sellSlotIndex?: number): void {
    this.sendWs({
      type: 'moba_shop_buy',
      itemId,
      ...(typeof sellSlotIndex === 'number' ? { sellSlotIndex } : {}),
    });
  }

  sendMobaSurrenderVote(vote: 'yes' | 'no'): void {
    this.sendWs({
      type: 'moba_surrender_vote',
      vote,
    });
  }

  sendMobaAttackEntity(payload: {
    targetKind: 'hero' | 'minion' | 'tower' | 'monster';
    targetId: string;
    damage: number;
    moveName: string;
    skillSlot?: string;
  }): void {
    this.sendWs({
      type: 'moba_attack_entity',
      targetKind: payload.targetKind,
      targetId: payload.targetId,
      damage: payload.damage,
      moveName: payload.moveName,
      ...(payload.skillSlot !== undefined ? { skillSlot: payload.skillSlot } : {}),
    });
  }

  sendRelayTagRequest(): void {
    this.sendWs({ type: 'relay_tag_request' });
  }

  sendRelayTagAccept(opts?: { requesterUid?: string; requestIndex?: 0 | 1 }): void {
    this.sendWs({
      type: 'relay_tag_accept',
      ...(opts?.requesterUid ? { requesterUid: opts.requesterUid } : {}),
      ...(opts?.requestIndex !== undefined ? { requestIndex: opts.requestIndex } : {}),
    });
  }

  sendRelayTagDecline(opts?: { requesterUid?: string; requestIndex?: 0 | 1 }): void {
    this.sendWs({
      type: 'relay_tag_decline',
      ...(opts?.requesterUid ? { requesterUid: opts.requesterUid } : {}),
      ...(opts?.requestIndex !== undefined ? { requestIndex: opts.requestIndex } : {}),
    });
  }

  sendRelaySoloSwitch(benchIndex: 0 | 1 | 2): void {
    this.sendWs({ type: 'relay_solo_switch', benchIndex });
  }

  clearSettlement(): void {
    this.updateRt({ latestSettlement: null });
  }

  sendVoiceState(params: {
    roomCode?: string;
    inCall: boolean;
    muted: boolean;
    speaking?: boolean;
  }): void {
    const cleanCode =
      typeof params.roomCode === 'string' && params.roomCode.trim().length > 0
        ? params.roomCode.trim().toUpperCase()
        : undefined;
    const pkt: Extract<ClientWsPacket, { type: 'voice_state' }> = {
      type: 'voice_state',
      ...(cleanCode ? { roomCode: cleanCode } : {}),
      inCall: Boolean(params.inCall),
      muted: Boolean(params.muted),
      ...(params.speaking !== undefined ? { speaking: Boolean(params.speaking) } : {}),
    };

    if (pkt.inCall) {
      this.ensureWsConnected();
    }

    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.wsAuthenticated) {
      this.pendingVoiceStatePacket = pkt.inCall ? pkt : null;
      if (!pkt.inCall) {
        this.pendingVoiceSignals.length = 0;
      }
      return;
    }

    this.pendingVoiceStatePacket = null;
    this.sendWs(pkt);
  }

  sendVoiceSignal(params: {
    roomCode?: string;
    targetUid: string;
    signalType: 'offer' | 'answer' | 'ice';
    sdp?: string;
    candidate?: unknown;
  }): void {
    const targetUid = typeof params.targetUid === 'string' ? params.targetUid.trim() : '';
    if (!targetUid) return;
    const cleanCode =
      typeof params.roomCode === 'string' && params.roomCode.trim().length > 0
        ? params.roomCode.trim().toUpperCase()
        : undefined;
    const pkt: Extract<ClientWsPacket, { type: 'voice_signal' }> = {
      type: 'voice_signal',
      ...(cleanCode ? { roomCode: cleanCode } : {}),
      targetUid,
      signalType: params.signalType,
      ...(params.sdp !== undefined ? { sdp: params.sdp } : {}),
      ...(params.candidate !== undefined ? { candidate: params.candidate } : {}),
    };

    this.ensureWsConnected();
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.wsAuthenticated) {
      if (this.pendingVoiceSignals.length >= 24) {
        this.pendingVoiceSignals.shift();
      }
      this.pendingVoiceSignals.push(pkt);
      return;
    }

    this.sendWs(pkt);
  }

  public async fetchIpOnboardingStatus(): Promise<{
    isFirstTimeIp: boolean;
    seenScopes: string[];
    botClearedBuckets: string[];
  } | null> {
    try {
      const res = await this.apiRequest<{
        ok: boolean;
        isFirstTimeIp: boolean;
        seenScopes?: string[];
        botClearedBuckets?: string[];
      }>('/api/onboarding/ip-status', 'GET');
      return {
        isFirstTimeIp: Boolean(res.isFirstTimeIp),
        seenScopes: Array.isArray(res.seenScopes) ? res.seenScopes : [],
        botClearedBuckets: Array.isArray(res.botClearedBuckets) ? res.botClearedBuckets : [],
      };
    } catch {
      return null;
    }
  }

  public async ackIpOnboarding(payload: {
    scope?: 'LOBBY' | 'RANKED' | 'MODES' | 'FIGHTERS' | 'COMBAT_1V1' | 'COMBAT_2V2' | 'COMBAT_3V3';
    botBucket?: '1v1' | '2v2' | '3v3';
  }): Promise<void> {
    try {
      await this.apiRequest('/api/onboarding/ip-ack', 'POST', payload);
    } catch {
      // Non-blocking telemetry
    }
  }
}

export const liveOpsClient = new LiveOpsClientController();
installNetStatsOverlay(); // F3 toggles the latency readout (default off)
