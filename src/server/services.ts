import crypto from 'node:crypto';
import {
  ACTIVITY_CHEST_THRESHOLDS,
  ALL_FIGHTER_IDS,
  BOUNTY_PASS_CONFIG,
  BOUNTY_PASS_TIERS,
  COSMETIC_ITEMS,
  DEFAULT_STARTER_RUNE_IDS,
  FIGHTER_CATALOG,
  getAwakenTierUnlockCost,
  getRuneById,
  getRuneUpgradeCost,
  getScrollById,
  GUEST_TRAINING_FIGHTERS,
  normalizeRuneSlots,
  QUEST_TEMPLATES,
  REFERRAL_CONFIG,
  resolvePlayerVipStatus,
  RUNE_BOARD_SLOTS,
  RUNE_CATALOG,
  RUNE_MAX_LEVEL,
  RUNE_RING_CONFIG,
  RUNE_SLOT_COUNT,
  SKILL_SCROLL_CATALOG,
  SKILL_VARIANTS,
  SKIN_CATALOG,
  THIRTY_DAY_LOGIN_REWARDS,
  TOPUP_PACKAGES,
  VIP_MONTHLY_CONFIG,
  type FighterId,
  type LoginDayReward,
  type ScrollSlot,
} from '../../shared/economyCatalog.ts';
import { currentSeaEvent, isStarHero, treasureWeekend } from '../../shared/seaEvents.ts';
import { priceAfter, shopDiscount } from '../../shared/shopPrice.ts';
import { earnShells, publicSea, seaRecord } from './seaService.ts';
import { publicSpins } from './spinService.ts';
import { noteRankedMatch, publicRankChests } from './rankChestService.ts';
import {
  calculateBountyEloDelta,
  calculateBountyRankTier,
  calculateOfflineMatchBountyGain,
  calculateRankedStatBountyReward,
  INITIAL_BOUNTY_ELO,
  MIN_BOUNTY_ELO,
} from '../../shared/combatConstants.ts';
import {
  applyRankedMatchOutcome,
  getRankPromotionBountyBonus,
  normalizeRankedRp,
  type RankedQueueMode,
} from '../../shared/rankedLadder.ts';
import {
  calculateMatchInfamyBonus,
  computeAccountLevelState,
  getAccountLevelMilestoneForLevel,
  getDailyBountyContractById,
  getLevelUpInstantBountySum,
  getStoryIslandConquestReward,
  getTotalXpForLevel,
  HERO_UNLOCK_ACCOUNT_XP,
  HERO_UNLOCK_BOUNTY_BONUS,
  MAX_ACCOUNT_LEVEL,
  MIN_ACCOUNT_LEVEL,
  SHIP_UPGRADE_ACCOUNT_XP,
  SHIP_UPGRADE_BOUNTY_BONUS,
} from '../../shared/accountProgressionCatalog.ts';
import {
  computeExtendedQuestProgress,
  computeSingleEventTierProgress,
  EXTENDED_DAILY_WEEKLY_QUESTS,
  getExtendedQuestById,
  getGrandLineEventTierById,
} from '../../shared/eventsAndQuestsCatalog.ts';
import {
  buildVietQrInstructions,
  extractVietQrOrderCode,
  VIETQR_MB_CONFIG,
} from '../../shared/vietqrConfig.ts';
import {
  COMBO_TECHNIQUE_CATALOG,
  CUSTOM_SKILL_CATALOG,
  getComboTechById,
  getCustomSkillById,
  isValidKeyCodeString,
  normalizeCustomKeyCode,
  normalizeShowcaseFormKey,
  type CustomSkillBinding,
} from '../../shared/customSkillsCatalog.ts';
import {
  ALL_PET_IDS,
  isValidPetId,
} from '../../shared/petsCatalog.ts';
import {
  ALL_SHIP_IDS,
  clampShipLevel,
  DEFAULT_STARTER_SHIP_ID,
  getShipUpgradeCost,
  isValidShipId,
  MAX_SHIP_LEVEL,
  SHIPS_CATALOG,
} from '../../shared/shipsCatalog.ts';
import type {
  MatchSettlementPayload,
  OnlineQueueMode,
  PlayerPublicSummary,
} from '../../shared/protocol.ts';
import type { PublicRankFields } from '../../shared/leaderboards.ts';
import { hashPassword, verifyPassword } from './auth.ts';
import { publicHeroMastery } from './heroMastery.ts';
import { getTopRankPlace } from './playerBoards.ts';
import {
  buildHydratedLoadoutsView,
  createDefaultLoadout,
  getUtcDayKey,
  getUtcWeekKey,
  isSyntheticTestOrBotAccount,
  isUnregisteredGuestAccount,
  liveOpsStore,
  type LiveOpsDatabaseSchema,
  type PaymentOrderRecord,
  type ServerUserAccount,
} from './store.ts';

const QUEST_TEMPLATE_BY_ID = new Map(QUEST_TEMPLATES.map((q) => [q.id, q]));
const DAILY_EXTENDED_QUEST_ID_SET: ReadonlySet<string> = new Set(
  EXTENDED_DAILY_WEEKLY_QUESTS.filter((q) => q.period === 'DAILY').map((q) => q.id)
);
const WEEKLY_EXTENDED_QUEST_ID_SET: ReadonlySet<string> = new Set(
  EXTENDED_DAILY_WEEKLY_QUESTS.filter((q) => q.period === 'WEEKLY').map((q) => q.id)
);
const STORY_ISLAND_REPEAT_COOLDOWN_MS = 25_000;
const lastStoryIslandRepeatClaimByUid = new Map<string, number>();


const MASTERY_UNLOCK_BOUNTY = 100_000_000;
const MASTERY_MAX_LEVEL = 10;
const PET_MAX_LEVEL = 20;

export type PetUnlockMethod = 'GOLD' | 'DIAMONDS' | 'EVENT' | 'VIP';

export interface ServerPetRule {
  id: string;
  nameVi: string;
  allowedMethods: readonly PetUnlockMethod[];
  goldPrice: number | null;
  diamondPrice: number | null;
  minVipLevel?: number;
  allowTwoTopUpsUnlock?: boolean;
  validateEventCondition?: (user: ServerUserAccount) => string | null;
}

export const SERVER_PETS_RULES: Readonly<Record<string, ServerPetRule>> = {
  pet_karoo: {
    id: 'pet_karoo',
    nameVi: 'Vịt Siêu Thanh Karoo',
    allowedMethods: ['GOLD', 'DIAMONDS'],
    goldPrice: 3_500,
    diamondPrice: 120,
  },
  pet_kungfu_dugong: {
    id: 'pet_kungfu_dugong',
    nameVi: 'Hải Cẩu Kung-Fu Dugong',
    allowedMethods: ['EVENT'],
    goldPrice: null,
    diamondPrice: null,
    validateEventCondition: (user) =>
      user.wins >= 3
        ? null
        : 'Cần thắng 3 trận để thu phục Hải Cẩu Kung-Fu Dugong tại Võ Đường Alabasta!',
  },
  pet_laboon: {
    id: 'pet_laboon',
    nameVi: 'Cá Voi Laboon',
    allowedMethods: ['EVENT'],
    goldPrice: null,
    diamondPrice: null,
    validateEventCondition: (user) =>
      user.loginStreak >= 3
        ? null
        : 'Cần điểm danh 3 ngày trong Sự Kiện Lời Hứa Brook để nhận Cá Voi Laboon!',
  },
  pet_bepo: {
    id: 'pet_bepo',
    nameVi: 'Hoa Tiêu Gấu Trắng Bepo',
    allowedMethods: ['EVENT'],
    goldPrice: null,
    diamondPrice: null,
    validateEventCondition: (user) =>
      Boolean(user.referredByUid) || user.qualifiedInviteesCount >= 1
        ? null
        : 'Cần nhập mã đồng đội hoặc mời 1 bạn trong Sự Kiện Liên Minh để nhận Bepo!',
  },
  pet_denden_gold: {
    id: 'pet_denden_gold',
    nameVi: 'Ốc Sên Truyền Tin Vàng',
    allowedMethods: ['EVENT'],
    goldPrice: null,
    diamondPrice: null,
    validateEventCondition: (user) =>
      Math.max(user.bountyElo, user.highestBounty) >= 30_000_000
        ? null
        : 'Cần đạt Truy Nã 30,000,000 Beri để mở khóa Ốc Sên Truyền Tin Vàng!',
  },
  pet_chopper_chibi: {
    id: 'pet_chopper_chibi',
    nameVi: 'Tuần Lộc Chopper Chibi',
    allowedMethods: ['VIP', 'DIAMONDS'],
    goldPrice: null,
    diamondPrice: 480,
    minVipLevel: 1,
  },
  pet_zeus: {
    id: 'pet_zeus',
    nameVi: 'Thần Mây Sấm Sét Zeus',
    allowedMethods: ['VIP', 'DIAMONDS'],
    goldPrice: null,
    diamondPrice: 880,
    minVipLevel: 2,
  },
  pet_prometheus: {
    id: 'pet_prometheus',
    nameVi: 'Mặt Trời Rực Lửa Prometheus',
    allowedMethods: ['VIP', 'DIAMONDS'],
    goldPrice: null,
    diamondPrice: 1_280,
    minVipLevel: 3,
  },
  pet_ragnir_squirrel: {
    id: 'pet_ragnir_squirrel',
    nameVi: 'Sóc Thần Sấm Ragnir Elbaf',
    allowedMethods: ['VIP', 'DIAMONDS'],
    goldPrice: null,
    diamondPrice: 1_880,
    minVipLevel: 4,
    allowTwoTopUpsUnlock: true,
  },
  pet_sunny_spirit: {
    id: 'pet_sunny_spirit',
    nameVi: 'Tinh Linh Tàu Thousand Sunny',
    allowedMethods: ['VIP', 'DIAMONDS'],
    goldPrice: null,
    diamondPrice: 2_680,
    minVipLevel: 5,
  },
};

const BATTLE_ITEM_PRICE_MAP: Readonly<Record<string, { gold: number; diamonds: number }>> = {
  item_sanji_meat: { gold: 220, diamonds: 8 },
  item_chopper_elixir: { gold: 280, diamonds: 10 },
  item_haki_surge: { gold: 350, diamonds: 12 },
  item_seaprism_aegis: { gold: 340, diamonds: 12 },
  item_pirate_overdrive: { gold: 420, diamonds: 15 },
  item_marco_phoenix: { gold: 780, diamonds: 25 },
};

const BUILTIN_ALLIANCE_CODES: ReadonlySet<string> = new Set([
  'NAKAMA',
  'GRANDLINE',
  'ONEPIECE',
  'LUFFYS',
]);

const FORBIDDEN_HIGHER_TIER_GACHA_IDS: ReadonlySet<FighterId> = new Set<FighterId>([
  'kaido',
  'shanks_crimson',
  'roger_king',
  'loki_elbaf',
  'whitebeard_quake',
  'garp_fist',
  'bigmom_soul',
  'akainu_magma',
  'kizaru_light',
  'aokiji_frost',
  'marco_phoenix',
  'doflamingo_string',
  'luffy_post_ts' as FighterId,
]);

const FALLBACK_S_TIER_HERO_GACHA_POOL: readonly FighterId[] = [
  'zoro',
  'law_surgeon',
  'boa_empress',
  'jinbe_tide',
];

function resolveSTierHeroGachaPool(): FighterId[] {
  const dynamicPool = ALL_FIGHTER_IDS.filter(
    (id) =>
      id !== 'luffy' &&
      !FORBIDDEN_HIGHER_TIER_GACHA_IDS.has(id) &&
      (FIGHTER_CATALOG[id]?.tier === 'S' || FALLBACK_S_TIER_HERO_GACHA_POOL.includes(id))
  );
  return dynamicPool.length > 0 ? dynamicPool : [...FALLBACK_S_TIER_HERO_GACHA_POOL];
}

interface InviteEventSpec {
  eventId: string;
  requiredInvitees: number;
  requiresPartnerCode?: boolean;
  tickets: number;
  gold: number;
  diamonds: number;
}

const INVITE_EVENT_SPECS: Readonly<Record<string, InviteEventSpec>> = {
  inv_enter_partner_code: {
    eventId: 'inv_enter_partner_code',
    requiredInvitees: 0,
    requiresPartnerCode: true,
    tickets: 1,
    gold: 800,
    diamonds: 0,
  },
  inv_friend_1: {
    eventId: 'inv_friend_1',
    requiredInvitees: 1,
    tickets: 1,
    gold: 1_000,
    diamonds: 12,
  },
  inv_friend_2: {
    eventId: 'inv_friend_2',
    requiredInvitees: 2,
    tickets: 1,
    gold: 1_800,
    diamonds: 20,
  },
  inv_friend_3: {
    eventId: 'inv_friend_3',
    requiredInvitees: 3,
    tickets: 1,
    gold: 2_800,
    diamonds: 30,
  },
  inv_friend_5: {
    eventId: 'inv_friend_5',
    requiredInvitees: 5,
    tickets: 2,
    gold: 5_000,
    diamonds: 50,
  },
  inv_friend_10: {
    eventId: 'inv_friend_10',
    requiredInvitees: 10,
    tickets: 3,
    gold: 10_000,
    diamonds: 100,
  },
};

export function isUserVipActive(user: ServerUserAccount, nowMs = Date.now()): boolean {
  return user.vipExpiresAtMs > nowMs;
}

export function syncUserPeriodicResets(user: ServerUserAccount, now = new Date()): void {
  // First of all: it reads the day of the last visit, which is overwritten below.
  seaRecord(user, now.getTime());
  const dayKey = getUtcDayKey(now);
  const weekKey = getUtcWeekKey(now);

  if (user.questDayKey !== dayKey) {
    user.questDayKey = dayKey;
    user.dailyActivityPoints = 0;
    user.claimedActivityChests = [];
    for (const q of QUEST_TEMPLATES) {
      if (q.period === 'DAILY') {
        user.quests[q.id] = { questId: q.id, progress: 0, claimed: false };
      }
    }
    if (Array.isArray(user.claimedInviteEventIds) && user.claimedInviteEventIds.length > 0) {
      user.claimedInviteEventIds = user.claimedInviteEventIds.filter(
        (id) => !DAILY_EXTENDED_QUEST_ID_SET.has(id)
      );
    }
  }

  if (user.questWeekKey !== weekKey) {
    user.questWeekKey = weekKey;
    for (const q of QUEST_TEMPLATES) {
      if (q.period === 'WEEKLY') {
        user.quests[q.id] = { questId: q.id, progress: 0, claimed: false };
      }
    }
    if (Array.isArray(user.claimedInviteEventIds) && user.claimedInviteEventIds.length > 0) {
      user.claimedInviteEventIds = user.claimedInviteEventIds.filter(
        (id) => !WEEKLY_EXTENDED_QUEST_ID_SET.has(id)
      );
    }
  }

  if (user.dailyBountyContractDate !== dayKey) {
    user.dailyBountyContractDate = dayKey;
    user.claimedBountyContracts = [];
  } else if (!Array.isArray(user.claimedBountyContracts)) {
    user.claimedBountyContracts = [];
  }

  for (const q of QUEST_TEMPLATES) {
    if (!user.quests[q.id]) {
      user.quests[q.id] = { questId: q.id, progress: 0, claimed: false };
    }
  }
}

export function toPublicSummary(user: ServerUserAccount): PlayerPublicSummary & PublicRankFields {
  const isVip = user.vipExpiresAtMs > Date.now();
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
    posterFrameId: isVip && user.posterFrameId === 'frame_parchment'
      ? VIP_MONTHLY_CONFIG.grantedFrameId
      : user.posterFrameId,
    avatarFrameId:
      user.avatarFrameId ??
      (isVip ? 'avatar_frame_emperor_gold' : 'avatar_frame_starter'),
    profileBannerTheme:
      user.profileBannerTheme ??
      (isVip ? 'banner_emperor_gold' : 'banner_east_blue'),
    profileBio: user.profileBio ?? '',
    customAvatarUrl: user.customAvatarUrl ?? null,
    equippedShipId,
    equippedShipLevel,
    isVip,
    rankedRp: normalizeRankedRp(user.rankedRp),
    topRank: getTopRankPlace(user.uid),
  };
}

function ensureUserRuneState(user: ServerUserAccount): void {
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
    let hasMastery = false;
    for (const _k in user.masteryLevels) {
      hasMastery = true;
      break;
    }
    if (hasMastery) {
      const maxMasteryAllowed = user.isAdmin ? 30 : MASTERY_MAX_LEVEL;
      const cleanMastery: Record<string, number> = {};
      for (const [k, v] of Object.entries(user.masteryLevels)) {
        if (typeof k === 'string' && typeof v === 'number' && Number.isFinite(v) && v > 0) {
          cleanMastery[k] = Math.min(maxMasteryAllowed, Math.floor(v));
        }
      }
      user.masteryLevels = cleanMastery;
    }
  }
  if (!Array.isArray(user.ownedPets)) {
    user.ownedPets = [];
  } else if (user.ownedPets.length > 0) {
    user.ownedPets = Array.from(
      new Set(
        user.ownedPets.filter(
          (id): id is string => typeof id === 'string' && id.trim().length > 0
        )
      )
    );
  }
  if (!user.petLevels || typeof user.petLevels !== 'object' || Array.isArray(user.petLevels)) {
    user.petLevels = {};
  } else if (user.ownedPets.length > 0) {
    const cleanPetLevels: Record<string, number> = {};
    for (const [k, v] of Object.entries(user.petLevels)) {
      if (typeof k === 'string' && k.trim() && typeof v === 'number' && Number.isFinite(v) && v >= 1) {
        cleanPetLevels[k] = Math.min(PET_MAX_LEVEL, Math.max(1, Math.floor(v)));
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
  } else if (
    !(user.ownedShips.length === 1 && user.ownedShips[0] === DEFAULT_STARTER_SHIP_ID)
  ) {
    const cleanOwnedShips = Array.from(
      new Set(user.ownedShips.filter((sid): sid is string => isValidShipId(sid)))
    );
    if (!cleanOwnedShips.includes(DEFAULT_STARTER_SHIP_ID)) {
      cleanOwnedShips.unshift(DEFAULT_STARTER_SHIP_ID);
    }
    user.ownedShips = cleanOwnedShips;
  }
  if (!user.shipLevels || typeof user.shipLevels !== 'object' || Array.isArray(user.shipLevels)) {
    user.shipLevels = { [DEFAULT_STARTER_SHIP_ID]: 1 };
  } else if (
    !(
      user.ownedShips.length === 1 &&
      user.ownedShips[0] === DEFAULT_STARTER_SHIP_ID &&
      user.shipLevels[DEFAULT_STARTER_SHIP_ID] === 1 &&
      Object.keys(user.shipLevels).length === 1
    )
  ) {
    const cleanShipLevels: Record<string, number> = {};
    for (const [sid, lv] of Object.entries(user.shipLevels)) {
      if (isValidShipId(sid)) {
        cleanShipLevels[sid] = clampShipLevel(lv);
      }
    }
    user.shipLevels = cleanShipLevels;
  }
  for (let i = 0; i < user.ownedShips.length; i++) {
    const sid = user.ownedShips[i];
    if (!user.shipLevels[sid]) {
      user.shipLevels[sid] = 1;
    }
  }
  if (!isValidShipId(user.equippedShipId) || !user.ownedShips.includes(user.equippedShipId)) {
    user.equippedShipId = DEFAULT_STARTER_SHIP_ID;
  }
  // Keep Master Admin (`admin@grandline.com`) synced with any newly registered SKIN_CATALOG / SHIPS_CATALOG items on live profile reads
  if (user.isAdmin || user.email?.trim().toLowerCase() === MASTER_ADMIN_EMAIL) {
    user.ownedCustomSkills = Array.from(new Set([...user.ownedCustomSkills, ...CUSTOM_SKILL_CATALOG.map(s => s.id)]));
    user.ownedSkins = Array.from(
      new Set<string>([
        'skin_default',
        ...(Array.isArray(user.ownedSkins) ? user.ownedSkins : []),
        ...SKIN_CATALOG.map((s) => s.id),
      ])
    );
    user.ownedShips = Array.from(new Set<string>([...user.ownedShips, ...ALL_SHIP_IDS]));
    for (const sid of ALL_SHIP_IDS) {
      user.shipLevels[sid] = MAX_SHIP_LEVEL;
    }
  }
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
  } else if (user.claimedInviteEventIds.length > 0) {
    user.claimedInviteEventIds = user.claimedInviteEventIds.filter(
      (id): id is string => typeof id === 'string' && id.trim().length > 0
    );
  }
  // Migrate untouched or 0-win legacy starter accounts (stuck at old 30M default) to the 1,000,000 Berry starting bounty!
  if (
    !user.isAdmin &&
    (user.wins ?? 0) === 0 &&
    user.bountyElo === 30_000_000 &&
    (!user.highestBounty || user.highestBounty === 30_000_000) &&
    (user.matchesPlayed ?? 0) < 50
  ) {
    user.bountyElo = INITIAL_BOUNTY_ELO;
    user.highestBounty = INITIAL_BOUNTY_ELO;
    user.rankTier = calculateBountyRankTier(user.bountyElo);
  } else if (
    typeof user.bountyElo !== 'number' ||
    !Number.isFinite(user.bountyElo) ||
    user.bountyElo < MIN_BOUNTY_ELO
  ) {
    user.bountyElo = MIN_BOUNTY_ELO;
    user.highestBounty = Math.max(user.highestBounty || 0, MIN_BOUNTY_ELO);
    user.rankTier = calculateBountyRankTier(user.bountyElo);
  }
  user.rankedRp = normalizeRankedRp(user.rankedRp);
  user.rankTier = calculateBountyRankTier(user.bountyElo);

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
  } else if (user.claimedLevelMilestones.length > 0) {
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
  } else if (user.clearedStoryIslands.length > 0) {
    user.clearedStoryIslands = Array.from(
      new Set(
        user.clearedStoryIslands
          .map((v) => Math.floor(Number(v)))
          .filter((v) => Number.isFinite(v) && v >= 1 && v <= 8)
      )
    ).sort((a, b) => a - b);
  }

  const todayKey = getUtcDayKey();
  if (user.dailyBountyContractDate !== todayKey) {
    user.dailyBountyContractDate = todayKey;
    user.claimedBountyContracts = [];
  } else if (!Array.isArray(user.claimedBountyContracts)) {
    user.claimedBountyContracts = [];
  } else if (user.claimedBountyContracts.length > 0) {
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
  if (!user.loadouts || typeof user.loadouts !== 'object' || Array.isArray(user.loadouts)) {
    user.loadouts = {};
  } else {
    // Normalize ONLY sparsely stored customized fighter loadouts (defaults are hydrated on read)
    for (const fid of Object.keys(user.loadouts)) {
      const ld = user.loadouts[fid];
      if (!ld || typeof ld !== 'object') {
        delete user.loadouts[fid];
        continue;
      }
      if (!Array.isArray(ld.equippedRuneIds)) {
        ld.equippedRuneIds = createDefaultLoadout(fid as FighterId).equippedRuneIds;
      } else if (ld.equippedRuneIds.length !== RUNE_SLOT_COUNT) {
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
      }
      if (!Array.isArray(ld.equippedComboTechs)) {
        ld.equippedComboTechs = [];
      }
    }
  }
}

function addUserBounty(user: ServerUserAccount, bountyDelta: number): number {
  const prev = Math.max(MIN_BOUNTY_ELO, Math.round(user.bountyElo || INITIAL_BOUNTY_ELO));
  if (!Number.isFinite(bountyDelta) || bountyDelta === 0) {
    user.bountyElo = prev;
    user.highestBounty = Math.max(user.highestBounty || 0, prev);
    user.rankTier = calculateBountyRankTier(prev);
    return 0;
  }
  const next = Math.max(MIN_BOUNTY_ELO, Math.round(prev + bountyDelta));
  user.bountyElo = next;
  user.highestBounty = Math.max(user.highestBounty || 0, next);
  user.rankTier = calculateBountyRankTier(next);
  liveOpsStore.invalidateLeaderboard();
  return next - prev;
}

export function grantAccountXpAndLevelUpBounty(
  user: ServerUserAccount,
  xpAmount: number
): {
  xpGranted: number;
  oldLevel: number;
  newLevel: number;
  leveledUp: boolean;
  levelUpBountyGranted: number;
} {
  ensureUserRuneState(user);
  const safeAdd = Number.isFinite(xpAmount) && xpAmount > 0 ? Math.floor(xpAmount) : 0;
  const prevXp = Math.max(0, Math.floor(user.accountXp ?? 0));
  const oldLevel = computeAccountLevelState(prevXp).level;
  const nextXp = prevXp + safeAdd;
  user.accountXp = nextXp;
  const newLevel = Math.min(MAX_ACCOUNT_LEVEL, computeAccountLevelState(nextXp).level);
  user.accountLevel = newLevel;

  let levelUpBountyGranted = 0;
  if (newLevel > oldLevel) {
    levelUpBountyGranted = getLevelUpInstantBountySum(oldLevel, newLevel);
    if (levelUpBountyGranted > 0) {
      addUserBounty(user, levelUpBountyGranted);
    }
  }
  user.rankTier = calculateBountyRankTier(user.bountyElo);
  return {
    xpGranted: safeAdd,
    oldLevel,
    newLevel,
    leveledUp: newLevel > oldLevel,
    levelUpBountyGranted,
  };
}

export function serializeClientProfile(user: ServerUserAccount) {
  const now = new Date();
  const todayKey = getUtcDayKey(now);
  syncUserPeriodicResets(user, now);
  ensureUserRuneState(user);
  // The star heroes of the week are lent to accounts; a guest trains with Zoro instead.
  const weeklyFree = user.isGuest ? [...GUEST_TRAINING_FIGHTERS] : [...currentSeaEvent(now.getTime()).stars];
  const vipActive = isUserVipActive(user, now.getTime());
  const vipStatus = resolvePlayerVipStatus(user);
  const currentPassTier = Math.min(
    BOUNTY_PASS_CONFIG.maxTier,
    Math.floor(user.passXp / BOUNTY_PASS_CONFIG.xpPerTier) + 1
  );

  return {
    uid: user.uid,
    firebaseUid: user.firebaseUid ?? null,
    email: user.email ?? null,
    isGuest: user.isGuest,
    isAdmin: Boolean(user.isAdmin),
    isSuspended: Boolean(user.isSuspended),
    username: user.username,
    gold: user.gold,
    diamonds: user.diamonds,
    bountyElo: user.bountyElo,
    highestBounty: user.highestBounty,
    rankTier: user.rankTier,
    rankedRp: user.rankedRp,
    accountLevel: user.accountLevel ?? computeAccountLevelState(user.accountXp ?? 0).level,
    accountXp: user.accountXp ?? 0,
    claimedLevelMilestones: user.claimedLevelMilestones ?? [],
    clearedStoryIslands: user.clearedStoryIslands ?? [],
    claimedBountyContracts: user.claimedBountyContracts ?? [],
    dailyBountyContractDate: user.dailyBountyContractDate ?? todayKey,
    rankedWins: user.rankedWins ?? 0,
    bossClears: user.bossClears ?? 0,
    wins: user.wins,
    losses: user.losses,
    matchesPlayed: user.matchesPlayed,
    winStreak: user.winStreak,
    showcaseFighterId: user.showcaseFighterId,
    showcaseSkinId: user.showcaseSkinId,
    posterFrameId: user.posterFrameId,
    avatarFrameId:
      user.avatarFrameId ??
      (vipActive ? 'avatar_frame_emperor_gold' : 'avatar_frame_starter'),
    profileBannerTheme:
      user.profileBannerTheme ??
      (vipActive ? 'banner_emperor_gold' : 'banner_east_blue'),
    profileBio: user.profileBio ?? '',
    customAvatarUrl: user.customAvatarUrl ?? null,
    equippedSquadIds: user.equippedSquadIds,
    ownedFighters: user.ownedFighters,
    weeklyFreeFighters: weeklyFree,
    ownedSkins: user.ownedSkins,
    ownedSkillVariants: user.ownedSkillVariants,
    ownedCosmetics: vipActive && !user.ownedCosmetics.includes('frame_vip_gold')
      ? [...user.ownedCosmetics, 'frame_vip_gold']
      : user.ownedCosmetics,
    ownedRunes: user.ownedRunes,
    runeLevels: user.runeLevels,
    unlockedRuneRings: user.unlockedRuneRings,
    ownedSkillScrolls: user.ownedSkillScrolls,
    ownedCustomSkills: user.ownedCustomSkills,
    ownedComboTechs: user.ownedComboTechs,
    masteryLevels: user.masteryLevels,
    heroMastery: publicHeroMastery(user),
    topRank: getTopRankPlace(user.uid),
    ownedPets: user.ownedPets,
    equippedPetId: user.equippedPetId,
    petLevels: user.petLevels,
    ownedShips: user.ownedShips,
    equippedShipId: user.equippedShipId,
    shipLevels: user.shipLevels,
    loadouts: buildHydratedLoadoutsView(user.loadouts),
    vipActive,
    vipExpiresAtMs: user.vipExpiresAtMs,
    vipCanClaimDaily: vipStatus.vipLevel >= 1 && user.vipLastDailyClaimDate !== todayKey,
    vipLevel: vipStatus.vipLevel,
    passXp: user.passXp,
    currentPassTier,
    isPremiumPass: user.isPremiumPass,
    claimedPassFreeTiers: user.claimedPassFreeTiers,
    claimedPassPremiumTiers: user.claimedPassPremiumTiers,
    loginStreak: user.loginStreak,
    canClaimLoginToday: user.lastLoginClaimDate !== todayKey,
    dailyActivityPoints: user.dailyActivityPoints,
    claimedActivityChests: user.claimedActivityChests,
    quests: user.quests,
    referralCode: user.referralCode,
    referredByUid: user.referredByUid ?? null,
    qualifiedInviteesCount: user.qualifiedInviteesCount,
    claimedReferralMilestones: user.claimedReferralMilestones,
    sHeroTickets: user.sHeroTickets,
    claimedInviteEventIds: user.claimedInviteEventIds,
    firstTopUpPackagesUsed: user.firstTopUpPackagesUsed,
    wheelSpinsLeft: wheelSpinsLeft(user, todayKey),
    canSpinDailyWheel: wheelSpinsLeft(user, todayKey) > 0,
    sea: publicSea(user, now.getTime()),
    spins: publicSpins(user, now.getTime()),
    rankChests: publicRankChests(user, now.getTime()),
    claimedBountyRoad: user.claimedBountyRoad ?? [],
    pendingDoubleGoldMatchId: user.pendingDoubleGoldMatchId ?? null,
    pendingDoubleGoldAmount: user.pendingDoubleGoldAmount ?? 0,
    devSandboxPaymentsEnabled: process.env.DEV_SANDBOX_PAYMENTS !== 'false',
  };
}

function wheelSpinsLeft(user: ServerUserAccount, todayKey: string): number {
  const used = user.lastDailyWheelDate === todayKey ? (user.wheelSpinsUsed ?? 1) : 0;
  return Math.max(0, resolvePlayerVipStatus(user).freeWheelSpinsPerDay - used);
}

export function recordLedgerAndMutate(
  db: LiveOpsDatabaseSchema,
  user: ServerUserAccount,
  opts: {
    goldDelta?: number;
    diamondsDelta?: number;
    reason: string;
    idempotencyKey: string;
  }
): void {
  if (db.idempotencyKeys[opts.idempotencyKey]) {
    throw new Error('Giao dịch này đã được xử lý trước đó.');
  }

  const goldDelta = Math.trunc(opts.goldDelta ?? 0);
  const diamondsDelta = Math.trunc(opts.diamondsDelta ?? 0);

  if (user.gold + goldDelta < 0) {
    throw new Error('Không đủ Vàng (Berry) để thực hiện giao dịch.');
  }
  if (user.diamonds + diamondsDelta < 0) {
    throw new Error('Không đủ Kim Cương để thực hiện giao dịch.');
  }

  db.idempotencyKeys[opts.idempotencyKey] = Date.now();
  const nowIso = new Date().toISOString();

  if (goldDelta !== 0) {
    user.gold += goldDelta;
    db.ledger.push({
      id: `ldg_${crypto.randomUUID().slice(0, 12)}`,
      uid: user.uid,
      currency: 'GOLD',
      delta: goldDelta,
      balanceAfter: user.gold,
      reason: opts.reason,
      idempotencyKey: `${opts.idempotencyKey}:G`,
      createdAt: nowIso,
    });
  }

  if (diamondsDelta !== 0) {
    user.diamonds += diamondsDelta;
    db.ledger.push({
      id: `ldg_${crypto.randomUUID().slice(0, 12)}`,
      uid: user.uid,
      currency: 'DIAMONDS',
      delta: diamondsDelta,
      balanceAfter: user.diamonds,
      reason: opts.reason,
      idempotencyKey: `${opts.idempotencyKey}:D`,
      createdAt: nowIso,
    });
  }

  // Bound ledger memory footprint cleanly
  if (db.ledger.length > 5_000) {
    db.ledger.splice(0, db.ledger.length - 5_000);
  }
  user.updatedAt = nowIso;
}

export function isFighterPlayableByUser(user: ServerUserAccount, fighterId: FighterId): boolean {
  if (user.ownedFighters.includes(fighterId)) return true;
  if (user.isGuest) return GUEST_TRAINING_FIGHTERS.includes(fighterId);
  return isStarHero(fighterId);
}

// ==================== SHOP & LOADOUT SERVICES ====================

export async function purchaseShopItem(
  uid: string,
  params: {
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
    idempotencyKey: string;
  }
) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    ensureUserRuneState(user);
    // One place for every reduction; the shop shows the same numbers (src/network/shopPrice.ts).
    const off = shopDiscount(resolvePlayerVipStatus(user).vipLevel, {
      type: params.itemType, id: params.itemId, currency: params.currency,
    });
    const price = (base: number) => priceAfter(base, off);

    if (params.itemType === 'FIGHTER') {
      const fid = params.itemId as FighterId;
      const entry = FIGHTER_CATALOG[fid];
      if (!entry) throw new Error('Tướng không tồn tại.');
      if (user.ownedFighters.includes(fid)) throw new Error('Bạn đã sở hữu tướng này.');

      const cost = price(params.currency === 'GOLD' ? entry.goldPrice : entry.diamondPrice);
      recordLedgerAndMutate(db, user, {
        goldDelta: params.currency === 'GOLD' ? -cost : 0,
        diamondsDelta: params.currency === 'DIAMONDS' ? -cost : 0,
        reason: `UNLOCK_FIGHTER:${fid}`,
        idempotencyKey: params.idempotencyKey,
      });
      user.ownedFighters.push(fid);
      addUserBounty(user, HERO_UNLOCK_BOUNTY_BONUS);
      grantAccountXpAndLevelUpBounty(user, HERO_UNLOCK_ACCOUNT_XP);
    } else if (params.itemType === 'SKIN') {
      const skin = SKIN_CATALOG.find((s) => s.id === params.itemId);
      if (!skin) throw new Error('Trang phục không tồn tại.');
      if (user.ownedSkins.includes(skin.id)) throw new Error('Bạn đã sở hữu trang phục này.');

      if (params.currency === 'GOLD') {
        if (skin.goldPrice === null) {
          throw new Error('Trang phục Mythic chỉ mở khóa bằng Kim Cương hoặc Sự Kiện / Pass.');
        }
        recordLedgerAndMutate(db, user, {
          goldDelta: -price(skin.goldPrice),
          reason: `UNLOCK_SKIN:${skin.id}`,
          idempotencyKey: params.idempotencyKey,
        });
      } else {
        recordLedgerAndMutate(db, user, {
          diamondsDelta: -price(skin.diamondPrice),
          reason: `UNLOCK_SKIN:${skin.id}`,
          idempotencyKey: params.idempotencyKey,
        });
      }
      user.ownedSkins.push(skin.id);
    } else if (params.itemType === 'SKILL_VARIANT') {
      const sk = SKILL_VARIANTS.find((v) => v.id === params.itemId);
      if (!sk) throw new Error('Biến thể kỹ năng không tồn tại.');
      if (user.ownedSkillVariants.includes(sk.id)) {
        throw new Error('Bạn đã sở hữu biến thể kỹ năng này.');
      }
      const cost = price(params.currency === 'GOLD' ? sk.goldPrice : sk.diamondPrice);
      recordLedgerAndMutate(db, user, {
        goldDelta: params.currency === 'GOLD' ? -cost : 0,
        diamondsDelta: params.currency === 'DIAMONDS' ? -cost : 0,
        reason: `UNLOCK_SKILL_VARIANT:${sk.id}`,
        idempotencyKey: params.idempotencyKey,
      });
      user.ownedSkillVariants.push(sk.id);
    } else if (params.itemType === 'AWAKEN_TIER') {
      const fid = params.fighterId ?? 'luffy';
      if (!FIGHTER_CATALOG[fid]) throw new Error('Tướng không hợp lệ.');
      if (!user.ownedFighters.includes(fid)) {
        throw new Error('Bạn phải sở hữu nhân vật gốc trước khi nâng cấp dạng biến hình!');
      }
      if (!user.loadouts[fid]) user.loadouts[fid] = createDefaultLoadout(fid);
      const loadout = user.loadouts[fid];
      const nextTier = loadout.unlockedMaxAwakenTier + 1;
      const tierCost = getAwakenTierUnlockCost(fid, nextTier);
      if (!tierCost) throw new Error('Đã mở khóa tối đa mọi bậc Thức Tỉnh!');

      const cost = price(params.currency === 'GOLD' ? tierCost.gold : tierCost.diamonds);
      recordLedgerAndMutate(db, user, {
        goldDelta: params.currency === 'GOLD' ? -cost : 0,
        diamondsDelta: params.currency === 'DIAMONDS' ? -cost : 0,
        reason: `UNLOCK_AWAKEN:${fid}:T${nextTier}`,
        idempotencyKey: params.idempotencyKey,
      });
      loadout.unlockedMaxAwakenTier = nextTier;
    } else if (params.itemType === 'COSMETIC') {
      const item = COSMETIC_ITEMS.find((c) => c.id === params.itemId);
      if (!item) throw new Error('Vật phẩm trang trí không tồn tại.');
      if (user.ownedCosmetics.includes(item.id)) throw new Error('Bạn đã sở hữu vật phẩm này.');

      if (params.currency === 'GOLD') {
        if (item.goldPrice === null) {
          throw new Error('Vật phẩm này chỉ mở bằng Kim Cương hoặc VIP.');
        }
        recordLedgerAndMutate(db, user, {
          goldDelta: -price(item.goldPrice),
          reason: `UNLOCK_COSMETIC:${item.id}`,
          idempotencyKey: params.idempotencyKey,
        });
      } else {
        recordLedgerAndMutate(db, user, {
          diamondsDelta: -price(item.diamondPrice),
          reason: `UNLOCK_COSMETIC:${item.id}`,
          idempotencyKey: params.idempotencyKey,
        });
      }
      user.ownedCosmetics.push(item.id);
    } else if (params.itemType === 'RUNE') {
      const rune = getRuneById(params.itemId);
      if (!rune) throw new Error('Ngọc bổ trợ không tồn tại.');
      if (user.ownedRunes.includes(rune.id)) {
        throw new Error('Bạn đã sở hữu viên ngọc này.');
      }
      if (rune.questUnlockId || (rune.goldPrice === null && rune.diamondPrice === null)) {
        throw new Error(
          `Ngọc Thần Thoại chỉ nhận qua Nhiệm Vụ: ${rune.questHint ?? 'Hoàn thành nhiệm vụ để mở khóa!'}`
        );
      }
      if (params.currency === 'GOLD') {
        if (rune.goldPrice === null) {
          throw new Error('Viên ngọc này chỉ mở khóa bằng Kim Cương hoặc Nhiệm Vụ.');
        }
        recordLedgerAndMutate(db, user, {
          goldDelta: -price(rune.goldPrice),
          reason: `UNLOCK_RUNE:${rune.id}`,
          idempotencyKey: params.idempotencyKey,
        });
      } else {
        if (rune.diamondPrice === null) {
          throw new Error('Viên ngọc này chỉ nhận qua Nhiệm Vụ.');
        }
        recordLedgerAndMutate(db, user, {
          diamondsDelta: -price(rune.diamondPrice),
          reason: `UNLOCK_RUNE:${rune.id}`,
          idempotencyKey: params.idempotencyKey,
        });
      }
      user.ownedRunes.push(rune.id);
      user.runeLevels[rune.id] ??= 1;
    } else if (params.itemType === 'SKILL_SCROLL') {
      const scroll = getScrollById(params.itemId);
      if (!scroll) throw new Error('Bí Kíp Kỹ Năng không tồn tại.');
      if (user.ownedSkillScrolls.includes(scroll.id)) {
        throw new Error('Bạn đã sở hữu Bí Kíp Kỹ Năng này.');
      }
      const cost = price(params.currency === 'GOLD' ? scroll.goldPrice : scroll.diamondPrice);
      recordLedgerAndMutate(db, user, {
        goldDelta: params.currency === 'GOLD' ? -cost : 0,
        diamondsDelta: params.currency === 'DIAMONDS' ? -cost : 0,
        reason: `UNLOCK_SKILL_SCROLL:${scroll.id}`,
        idempotencyKey: params.idempotencyKey,
      });
      user.ownedSkillScrolls.push(scroll.id);
    } else if (params.itemType === 'CUSTOM_SKILL') {
      const skill = getCustomSkillById(params.itemId);
      if (!skill) throw new Error('Tuyệt kỹ mở rộng không tồn tại.');
      if (skill.packTier && skill.packTier > 2 && !user.ownedCustomSkills.includes('mixed_pack_' + (skill.packTier - 1))) {
        throw new Error('Hãy mở liên chiêu cấp ' + (skill.packTier - 1) + ' trước.');
      }
      if (user.ownedCustomSkills.includes(skill.id)) {
        throw new Error('Bạn đã sở hữu tuyệt kỹ này rồi.');
      }
      const cost = price(params.currency === 'GOLD' ? skill.goldPrice : skill.diamondPrice);
      recordLedgerAndMutate(db, user, {
        goldDelta: params.currency === 'GOLD' ? -cost : 0,
        diamondsDelta: params.currency === 'DIAMONDS' ? -cost : 0,
        reason: `UNLOCK_CUSTOM_SKILL:${skill.id}`,
        idempotencyKey: params.idempotencyKey,
      });
      user.ownedCustomSkills.push(skill.id);
    } else if (params.itemType === 'COMBO_TECH') {
      const combo = getComboTechById(params.itemId);
      if (!combo) throw new Error('Bí kíp chuỗi Combo không tồn tại.');
      if (user.ownedComboTechs.includes(combo.id)) {
        throw new Error('Bạn đã sở hữu chuỗi Combo này rồi.');
      }
      const cost = price(params.currency === 'GOLD' ? combo.goldPrice : combo.diamondPrice);
      recordLedgerAndMutate(db, user, {
        goldDelta: params.currency === 'GOLD' ? -cost : 0,
        diamondsDelta: params.currency === 'DIAMONDS' ? -cost : 0,
        reason: `UNLOCK_COMBO_TECH:${combo.id}`,
        idempotencyKey: params.idempotencyKey,
      });
      user.ownedComboTechs.push(combo.id);
    } else if (params.itemType === 'BATTLE_ITEM') {
      const itemPrice = Object.prototype.hasOwnProperty.call(BATTLE_ITEM_PRICE_MAP, params.itemId)
        ? BATTLE_ITEM_PRICE_MAP[params.itemId]
        : undefined;
      if (!itemPrice) {
        throw new Error('Vật phẩm chiến thuật không tồn tại.');
      }
      const cost = price(params.currency === 'GOLD' ? itemPrice.gold : itemPrice.diamonds);
      if (!Number.isFinite(cost) || cost < 0) {
        throw new Error('Vật phẩm chiến thuật không tồn tại.');
      }
      recordLedgerAndMutate(db, user, {
        goldDelta: params.currency === 'GOLD' ? -cost : 0,
        diamondsDelta: params.currency === 'DIAMONDS' ? -cost : 0,
        reason: `BUY_BATTLE_ITEM:${params.itemId}`,
        idempotencyKey: params.idempotencyKey,
      });
    }

    return serializeClientProfile(user);
  });
}

export async function upgradeRune(
  uid: string,
  runeId: string,
  currency: 'GOLD' | 'DIAMONDS'
) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    ensureUserRuneState(user);

    if (currency !== 'GOLD' && currency !== 'DIAMONDS') {
      throw new Error('Loại tiền tệ không hợp lệ.');
    }

    const rune = getRuneById(runeId);
    if (!rune) throw new Error('Ngọc bổ trợ không tồn tại.');
    if (!user.ownedRunes.includes(runeId)) {
      throw new Error(`Bạn chưa sở hữu ngọc "${rune.name}".`);
    }

    const currentLevel = Math.max(1, Math.floor(user.runeLevels[runeId] ?? 1));
    if (currentLevel >= RUNE_MAX_LEVEL) {
      throw new Error(`Ngọc "${rune.name}" đã đạt cấp tối đa (${RUNE_MAX_LEVEL}).`);
    }

    const nextLevel = currentLevel + 1;
    const cost = getRuneUpgradeCost(rune, nextLevel);
    if (!cost) {
      throw new Error('Không thể nâng cấp ngọc lên cấp tiếp theo.');
    }

    recordLedgerAndMutate(db, user, {
      goldDelta: currency === 'GOLD' ? -cost.gold : 0,
      diamondsDelta: currency === 'DIAMONDS' ? -cost.diamonds : 0,
      reason: `UPGRADE_RUNE:${runeId}:L${nextLevel}`,
      idempotencyKey: `rune_up_${uid}_${runeId}_L${nextLevel}_${crypto.randomUUID().slice(0, 8)}`,
    });

    user.runeLevels[runeId] = nextLevel;
    return { profile: serializeClientProfile(user) };
  });
}

export async function unlockRuneRing(
  uid: string,
  currency: 'GOLD' | 'DIAMONDS'
) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    ensureUserRuneState(user);

    if (currency !== 'GOLD' && currency !== 'DIAMONDS') {
      throw new Error('Loại tiền tệ không hợp lệ.');
    }

    const unlocked = user.unlockedRuneRings ?? 1;
    if (unlocked >= 3) {
      throw new Error('Đã mở khóa tối đa cả 3 Vòng Ngọc.');
    }

    const nextRingCfg = RUNE_RING_CONFIG[unlocked];
    if (!nextRingCfg) {
      throw new Error('Cấu hình Vòng Ngọc không hợp lệ.');
    }

    recordLedgerAndMutate(db, user, {
      goldDelta: currency === 'GOLD' ? -nextRingCfg.unlockGold : 0,
      diamondsDelta: currency === 'DIAMONDS' ? -nextRingCfg.unlockDiamonds : 0,
      reason: `UNLOCK_RUNE_RING:${nextRingCfg.ring + 1}`,
      idempotencyKey: `rune_ring_${uid}_R${nextRingCfg.ring + 1}_${crypto.randomUUID().slice(0, 8)}`,
    });

    user.unlockedRuneRings = unlocked + 1;
    return { profile: serializeClientProfile(user) };
  });
}

export async function upgradeCharacterMastery(
  uid: string,
  fighterId: FighterId,
  currency: 'GOLD' | 'DIAMONDS'
) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    ensureUserRuneState(user);

    if (currency !== 'GOLD' && currency !== 'DIAMONDS') {
      throw new Error('Loại tiền tệ không hợp lệ.');
    }
    if (!FIGHTER_CATALOG[fighterId]) {
      throw new Error('Nhân vật không tồn tại.');
    }
    if (Math.max(user.bountyElo, user.highestBounty) < MASTERY_UNLOCK_BOUNTY) {
      throw new Error(
        'Cần đạt mức Truy Nã 100,000,000 Beri để mở khóa Tinh Luyện Trái Ác Quỷ & Haki!'
      );
    }
    if (!user.ownedFighters.includes(fighterId)) {
      throw new Error('Bạn cần sở hữu nhân vật gốc trước khi tinh luyện!');
    }

    const cur = Math.max(0, Math.floor(user.masteryLevels[fighterId] ?? 0));
    if (cur >= MASTERY_MAX_LEVEL) {
      throw new Error(`Nhân vật đã đạt cấp Tinh Luyện tối đa (Lv.${MASTERY_MAX_LEVEL})!`);
    }

    const nextLevel = cur + 1;
    const goldCost = 3_500 + cur * 2_800;
    const diamondCost = 35 + cur * 25;

    recordLedgerAndMutate(db, user, {
      goldDelta: currency === 'GOLD' ? -goldCost : 0,
      diamondsDelta: currency === 'DIAMONDS' ? -diamondCost : 0,
      reason: `UPGRADE_MASTERY:${fighterId}:L${nextLevel}`,
      idempotencyKey: `mastery_up_${uid}_${fighterId}_L${nextLevel}_${crypto.randomUUID().slice(0, 8)}`,
    });

    user.masteryLevels[fighterId] = nextLevel;
    return {
      fighterId,
      newLevel: nextLevel,
      profile: serializeClientProfile(user),
    };
  });
}

// ==================== COMPANION PET SANCTUARY SERVICES ====================

export async function unlockPet(
  uid: string,
  petId: string,
  method: PetUnlockMethod
) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    syncUserPeriodicResets(user);
    ensureUserRuneState(user);

    const cleanPetId = typeof petId === 'string' ? petId.trim() : '';
    const rule = SERVER_PETS_RULES[cleanPetId];
    if (!rule) {
      throw new Error('Thú cưng đồng hành không tồn tại.');
    }
    if (!['GOLD', 'DIAMONDS', 'EVENT', 'VIP'].includes(method)) {
      throw new Error('Phương thức mở khóa thú cưng không hợp lệ.');
    }
    if (user.ownedPets.includes(rule.id)) {
      throw new Error(`Bạn đã sở hữu ${rule.nameVi} rồi!`);
    }

    if (!rule.allowedMethods.includes(method)) {
      if (rule.allowedMethods.includes('EVENT')) {
        throw new Error(
          `${rule.nameVi} là Thú Cưng Sự Kiện độc quyền — không thể mua trực tiếp bằng Vàng hay Kim Cương!`
        );
      }
      if (method === 'GOLD' && rule.goldPrice === null) {
        throw new Error(
          `${rule.nameVi} chỉ có thể mở khóa miễn phí qua đặc quyền VIP hoặc bằng Kim Cương!`
        );
      }
      throw new Error(`Phương thức mở khóa không hợp lệ cho ${rule.nameVi}.`);
    }

    if (method === 'EVENT') {
      const eventErr = rule.validateEventCondition ? rule.validateEventCondition(user) : null;
      if (eventErr) {
        throw new Error(eventErr);
      }
      user.updatedAt = new Date().toISOString();
    } else if (method === 'VIP') {
      const vipStatus = resolvePlayerVipStatus(user);
      const minVip = rule.minVipLevel ?? 99;
      const meetsVip =
        vipStatus.vipLevel >= minVip ||
        (Boolean(rule.allowTwoTopUpsUnlock) && user.firstTopUpPackagesUsed.length >= 2);
      if (!meetsVip) {
        if (rule.allowTwoTopUpsUnlock) {
          throw new Error(
            `Cần đạt VIP ${minVip} hoặc tích lũy ít nhất 2 gói Nạp Đầu (hoặc dùng ${rule.diamondPrice ?? 0} KC) để nhận ${rule.nameVi}!`
          );
        }
        throw new Error(
          `Cần đạt đặc quyền VIP ${minVip} trở lên (hoặc dùng ${rule.diamondPrice ?? 0} KC) để nhận miễn phí ${rule.nameVi}!`
        );
      }
      user.updatedAt = new Date().toISOString();
    } else if (method === 'GOLD') {
      if (rule.goldPrice === null) {
        throw new Error(`${rule.nameVi} không mở bán bằng Vàng.`);
      }
      recordLedgerAndMutate(db, user, {
        goldDelta: -rule.goldPrice,
        reason: `UNLOCK_PET:${rule.id}`,
        idempotencyKey: `pet_unlock_${uid}_${rule.id}_${crypto.randomUUID().slice(0, 8)}`,
      });
    } else if (method === 'DIAMONDS') {
      if (rule.diamondPrice === null) {
        throw new Error(`${rule.nameVi} không mở bán bằng Kim Cương.`);
      }
      recordLedgerAndMutate(db, user, {
        diamondsDelta: -rule.diamondPrice,
        reason: `UNLOCK_PET:${rule.id}`,
        idempotencyKey: `pet_unlock_${uid}_${rule.id}_${crypto.randomUUID().slice(0, 8)}`,
      });
    }

    user.ownedPets.push(rule.id);
    user.petLevels[rule.id] = 1;
    if (user.equippedPetId === null) {
      user.equippedPetId = rule.id;
    }

    return {
      petId: rule.id,
      profile: serializeClientProfile(user),
    };
  });
}

export async function feedPet(
  uid: string,
  petId: string,
  currency: 'GOLD' | 'DIAMONDS'
) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    ensureUserRuneState(user);

    if (currency !== 'GOLD' && currency !== 'DIAMONDS') {
      throw new Error('Loại tiền tệ cho ăn không hợp lệ.');
    }

    const cleanPetId = typeof petId === 'string' ? petId.trim() : '';
    if (!cleanPetId || !user.ownedPets.includes(cleanPetId)) {
      throw new Error('Bạn chưa sở hữu Thú Cưng này!');
    }

    const curLv = Math.max(1, Math.floor(user.petLevels[cleanPetId] ?? 1));
    if (curLv >= PET_MAX_LEVEL) {
      throw new Error(`Thú cưng đã đạt cấp độ tối đa (Lv.${PET_MAX_LEVEL})!`);
    }

    const goldCost = 800 + curLv * 450;
    const diamondCost = 25 + curLv * 8;
    const levelGain = currency === 'DIAMONDS' ? 3 : 1;
    const newLevel = Math.min(PET_MAX_LEVEL, curLv + levelGain);

    recordLedgerAndMutate(db, user, {
      goldDelta: currency === 'GOLD' ? -goldCost : 0,
      diamondsDelta: currency === 'DIAMONDS' ? -diamondCost : 0,
      reason: `FEED_PET:${cleanPetId}:L${newLevel}`,
      idempotencyKey: `pet_feed_${uid}_${cleanPetId}_L${curLv}_${newLevel}_${crypto.randomUUID().slice(0, 8)}`,
    });

    user.petLevels[cleanPetId] = newLevel;
    return {
      petId: cleanPetId,
      newLevel,
      profile: serializeClientProfile(user),
    };
  });
}

export async function equipPet(uid: string, petId: string | null) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    ensureUserRuneState(user);

    const normalizedPetId =
      petId === null || (typeof petId === 'string' && petId.trim().length === 0)
        ? null
        : typeof petId === 'string'
          ? petId.trim()
          : undefined;

    if (normalizedPetId === undefined) {
      throw new Error('Thông tin trang bị Thú Cưng không hợp lệ.');
    }

    if (normalizedPetId !== null && !user.ownedPets.includes(normalizedPetId)) {
      throw new Error('Bạn chưa sở hữu Thú Cưng này để mang theo đồng hành!');
    }

    user.equippedPetId = normalizedPetId;
    user.updatedAt = new Date().toISOString();

  return {
    equippedPetId: user.equippedPetId,
    profile: serializeClientProfile(user),
  };
  });
}

// ==================== PIRATE SHIP HANGAR & UPGRADE SERVICES ====================

export async function unlockShip(
  uid: string,
  shipIdInput: string,
  currencyInput: 'GOLD' | 'DIAMONDS' = 'GOLD'
) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    ensureUserRuneState(user);

    const cleanShipId = typeof shipIdInput === 'string' ? shipIdInput.trim() : '';
    if (!isValidShipId(cleanShipId)) {
      throw new Error('Chiến hạm không tồn tại trong Xưởng Đóng Tàu.');
    }

    const currency = currencyInput === 'DIAMONDS' ? 'DIAMONDS' : currencyInput === 'GOLD' ? 'GOLD' : null;
    if (!currency) {
      throw new Error('Loại tiền tệ mở khóa chiến hạm không hợp lệ.');
    }

    const entry = SHIPS_CATALOG[cleanShipId];
    if (user.ownedShips.includes(cleanShipId)) {
      throw new Error(`Bạn đã sở hữu chiến hạm "${entry.name}" rồi!`);
    }

    const cost = currency === 'GOLD' ? entry.unlockGold : entry.unlockDiamonds;
    if (cost > 0) {
      recordLedgerAndMutate(db, user, {
        goldDelta: currency === 'GOLD' ? -cost : 0,
        diamondsDelta: currency === 'DIAMONDS' ? -cost : 0,
        reason: `UNLOCK_SHIP:${cleanShipId}`,
        idempotencyKey: `ship_unlock_${uid}_${cleanShipId}_${crypto.randomUUID().slice(0, 8)}`,
      });
    } else {
      user.updatedAt = new Date().toISOString();
    }

    user.ownedShips.push(cleanShipId);
    user.shipLevels[cleanShipId] = clampShipLevel(user.shipLevels[cleanShipId] ?? 1);
    user.equippedShipId = cleanShipId;

    return {
      ok: true as const,
      shipId: cleanShipId,
      equippedShipId: user.equippedShipId,
      profile: serializeClientProfile(user),
    };
  });
}

export async function equipShip(uid: string, shipIdInput: string) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    ensureUserRuneState(user);

    const cleanShipId = typeof shipIdInput === 'string' ? shipIdInput.trim() : '';
    if (!isValidShipId(cleanShipId)) {
      throw new Error('Chiến hạm không hợp lệ.');
    }
    if (!user.ownedShips.includes(cleanShipId)) {
      throw new Error(`Bạn chưa sở hữu chiến hạm "${SHIPS_CATALOG[cleanShipId].name}" để xuất cảng!`);
    }

    user.equippedShipId = cleanShipId;
    user.updatedAt = new Date().toISOString();

    return {
      ok: true as const,
      equippedShipId: user.equippedShipId,
      profile: serializeClientProfile(user),
    };
  });
}

export async function upgradeShip(uid: string, shipIdInput: string) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    ensureUserRuneState(user);

    const cleanShipId = typeof shipIdInput === 'string' ? shipIdInput.trim() : '';
    if (!isValidShipId(cleanShipId)) {
      throw new Error('Chiến hạm không hợp lệ.');
    }
    if (!user.ownedShips.includes(cleanShipId)) {
      throw new Error(`Bạn chưa sở hữu chiến hạm "${SHIPS_CATALOG[cleanShipId].name}" để cường hóa!`);
    }

    const currentLevel = clampShipLevel(user.shipLevels[cleanShipId] ?? 1);
    if (currentLevel >= MAX_SHIP_LEVEL) {
      throw new Error(
        `Chiến hạm "${SHIPS_CATALOG[cleanShipId].name}" đã đạt cấp cường hóa tối đa (Lv.${MAX_SHIP_LEVEL})!`
      );
    }

    const cost = getShipUpgradeCost(cleanShipId, currentLevel);
    if (!cost) {
      throw new Error('Không thể tính chi phí cường hóa chiến hạm lúc này.');
    }

    const newLevel = currentLevel + 1;
    recordLedgerAndMutate(db, user, {
      goldDelta: -cost.gold,
      diamondsDelta: -cost.diamonds,
      reason: `UPGRADE_SHIP:${cleanShipId}:L${newLevel}`,
      idempotencyKey: `ship_up_${uid}_${cleanShipId}_L${currentLevel}_${newLevel}_${crypto.randomUUID().slice(0, 8)}`,
    });

    user.shipLevels[cleanShipId] = newLevel;
    addUserBounty(user, SHIP_UPGRADE_BOUNTY_BONUS);
    grantAccountXpAndLevelUpBounty(user, SHIP_UPGRADE_ACCOUNT_XP);

    return {
      ok: true as const,
      shipId: cleanShipId,
      newLevel,
      bountyGranted: SHIP_UPGRADE_BOUNTY_BONUS,
      accountXpGranted: SHIP_UPGRADE_ACCOUNT_XP,
      profile: serializeClientProfile(user),
    };
  });
}

// ==================== MASTER ADMIN ACCOUNT SEEDING (`admin@grandline.com`) ====================

export const MASTER_ADMIN_EMAIL = 'admin@grandline.com';
// Lấy từ ADMIN_PASSWORD trong .env. Thiếu biến thì dùng chuỗi ngẫu nhiên (không ai đăng nhập được).
export const MASTER_ADMIN_DEFAULT_PASSWORD: string =
  process.env.ADMIN_PASSWORD?.trim() || crypto.randomBytes(32).toString('hex');
export const MASTER_ADMIN_DEFAULT_USERNAME = 'MinhHai_Admin';

export async function ensureMasterAdminAccount(): Promise<ServerUserAccount> {
  return liveOpsStore.runAtomic((db) => {
    const indexedUid = db.emailIndex[MASTER_ADMIN_EMAIL];
    let account: ServerUserAccount | undefined = indexedUid ? db.users[indexedUid] : undefined;

    if (!account) {
      account = Object.values(db.users).find(
        (u) =>
          u &&
          (u.email?.trim().toLowerCase() === MASTER_ADMIN_EMAIL ||
            u.uid === 'adm_minhhai_master')
      );
    }

    let isFreshCreate = false;
    if (!account) {
      isFreshCreate = true;
      const { hash, salt } = hashPassword(MASTER_ADMIN_DEFAULT_PASSWORD);
      account = liveOpsStore.createNewUser({
        uid: 'adm_minhhai_master',
        username: MASTER_ADMIN_DEFAULT_USERNAME,
        email: MASTER_ADMIN_EMAIL,
        passwordHash: hash,
        passwordSalt: salt,
        ipHash: 'master_admin',
        isGuest: false,
      });
    }

    account.isGuest = false;
    account.isAdmin = true;
    account.email = MASTER_ADMIN_EMAIL;
    if (!account.username || account.username.startsWith('ThuyenTruong_')) {
      account.username = MASTER_ADMIN_DEFAULT_USERNAME;
    }

    if (
      !account.passwordHash ||
      !account.passwordSalt ||
      !verifyPassword(MASTER_ADMIN_DEFAULT_PASSWORD, account.passwordHash, account.passwordSalt)
    ) {
      const { hash, salt } = hashPassword(MASTER_ADMIN_DEFAULT_PASSWORD);
      account.passwordHash = hash;
      account.passwordSalt = salt;
    }

    db.emailIndex[MASTER_ADMIN_EMAIL] = account.uid;

    // Massive currencies & max ranked / VIP / Pass progression (never decreases existing balances)
    account.gold = Math.max(account.gold || 0, 99_999_999);
    account.diamonds = Math.max(account.diamonds || 0, 9_999_999);
    account.bountyElo = Math.max(account.bountyElo || 0, 9_999_999_999);
    account.highestBounty = Math.max(
      account.highestBounty || 0,
      account.bountyElo,
      9_999_999_999
    );
    account.rankTier = calculateBountyRankTier(account.bountyElo);
    account.sHeroTickets = Math.max(account.sHeroTickets || 0, 999);
    account.isSuspended = false;
    account.accountXp = Math.max(
      account.accountXp ?? 0,
      getTotalXpForLevel(MAX_ACCOUNT_LEVEL)
    );
    account.accountLevel = MAX_ACCOUNT_LEVEL;
    account.clearedStoryIslands = [1, 2, 3, 4, 5, 6, 7, 8];

    const prevRp = normalizeRankedRp(account.rankedRp);
    // 135,000 internal RP = 225★ Vua Hải Tặc I (exceeds 180★ Vua Hải Tặc threshold!)
    account.rankedRp = {
      RANKED_1V1: Math.max(prevRp.RANKED_1V1, 135_000),
      RANKED_1V1_TEAM_RELAY: Math.max(prevRp.RANKED_1V1_TEAM_RELAY ?? 0, 135_000),
      TREASURE_RUSH_2V2: Math.max(prevRp.TREASURE_RUSH_2V2, 135_000),
      RANKED_3V3: Math.max(prevRp.RANKED_3V3, 135_000),
    };

    account.vipExpiresAtMs = Math.max(
      account.vipExpiresAtMs || 0,
      Date.now() + 3650 * 24 * 60 * 60 * 1000
    );
    account.isPremiumPass = true;
    account.passXp = Math.max(account.passXp || 0, 999_999);
    account.firstTopUpPackagesUsed = Array.from(
      new Set([...(account.firstTopUpPackagesUsed ?? []), ...TOPUP_PACKAGES.map((p) => p.id)])
    );

    // Unlock 100% of EVERY catalog item in the game
    account.ownedFighters = Array.from(
      new Set<FighterId>([...(account.ownedFighters ?? []), ...ALL_FIGHTER_IDS])
    );
    account.ownedSkins = Array.from(
      new Set<string>([
        'skin_default',
        ...(account.ownedSkins ?? []),
        ...SKIN_CATALOG.map((s) => s.id),
      ])
    );
    account.ownedSkillVariants = Array.from(
      new Set<string>([
        ...(account.ownedSkillVariants ?? []),
        ...SKILL_VARIANTS.map((v) => v.id),
      ])
    );
    account.ownedCosmetics = Array.from(
      new Set<string>([
        ...(account.ownedCosmetics ?? []),
        ...COSMETIC_ITEMS.map((c) => c.id),
      ])
    );

    account.ownedRunes = Array.from(
      new Set<string>([...(account.ownedRunes ?? []), ...RUNE_CATALOG.map((r) => r.id)])
    );
    if (!account.runeLevels || typeof account.runeLevels !== 'object' || Array.isArray(account.runeLevels)) {
      account.runeLevels = {};
    }
    for (const r of RUNE_CATALOG) {
      account.runeLevels[r.id] = Math.max(account.runeLevels[r.id] || 0, RUNE_MAX_LEVEL);
    }
    account.unlockedRuneRings = 3;

    account.ownedSkillScrolls = Array.from(
      new Set<string>([
        ...(account.ownedSkillScrolls ?? []),
        ...SKILL_SCROLL_CATALOG.map((s) => s.id),
      ])
    );
    account.ownedCustomSkills = Array.from(
      new Set<string>([
        ...(account.ownedCustomSkills ?? []),
        ...CUSTOM_SKILL_CATALOG.map((s) => s.id),
      ])
    );
    account.ownedComboTechs = Array.from(
      new Set<string>([
        ...(account.ownedComboTechs ?? []),
        ...COMBO_TECHNIQUE_CATALOG.map((c) => c.id),
      ])
    );

    // All 10 Pets unlocked at Lv.10+
    account.ownedPets = Array.from(
      new Set<string>([...(account.ownedPets ?? []), ...ALL_PET_IDS])
    );
    if (!account.petLevels || typeof account.petLevels !== 'object' || Array.isArray(account.petLevels)) {
      account.petLevels = {};
    }
    for (const pid of ALL_PET_IDS) {
      account.petLevels[pid] = Math.max(account.petLevels[pid] || 0, 10);
    }
    if (!account.equippedPetId || !isValidPetId(account.equippedPetId)) {
      account.equippedPetId = 'pet_sunny_spirit';
    }

    // All 8 Pirate Ships unlocked at Lv.10 (MAX_SHIP_LEVEL)
    account.ownedShips = Array.from(
      new Set<string>([...(account.ownedShips ?? []), ...ALL_SHIP_IDS])
    );
    if (!account.shipLevels || typeof account.shipLevels !== 'object' || Array.isArray(account.shipLevels)) {
      account.shipLevels = {};
    }
    for (const sid of ALL_SHIP_IDS) {
      account.shipLevels[sid] = MAX_SHIP_LEVEL;
    }
    if (
      isFreshCreate ||
      !account.equippedShipId ||
      !isValidShipId(account.equippedShipId)
    ) {
      account.equippedShipId = 'ship_thousand_sunny';
    }

    // Every FighterId Mastery Lv.30 & Loadout unlockedMaxAwakenTier = 10
    if (!account.masteryLevels || typeof account.masteryLevels !== 'object' || Array.isArray(account.masteryLevels)) {
      account.masteryLevels = {};
    }
    if (!account.loadouts || typeof account.loadouts !== 'object' || Array.isArray(account.loadouts)) {
      account.loadouts = {};
    }
    for (const fid of ALL_FIGHTER_IDS) {
      account.masteryLevels[fid] = Math.max(account.masteryLevels[fid] || 0, 30);
      if (!account.loadouts[fid]) {
        account.loadouts[fid] = createDefaultLoadout(fid);
      }
      account.loadouts[fid].unlockedMaxAwakenTier = Math.max(
        account.loadouts[fid].unlockedMaxAwakenTier || 0,
        10
      );
    }

    if (isFreshCreate) {
      account.showcaseFighterId = 'luffy_post_ts';
      account.posterFrameId = 'frame_vip_gold';
      account.equippedSquadIds = ['luffy_post_ts', 'roger_king', 'shanks_crimson'];
    }

    account.updatedAt = new Date().toISOString();
    liveOpsStore.indexUser(account);
    liveOpsStore.invalidateLeaderboard();
    return account;
  });
}

export async function updateLoadoutAndShowcase(
  uid: string,
  params: {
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
  }
) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    ensureUserRuneState(user);

    if (params.username) {
      const trimmed = params.username.trim().replace(/[<>]/g, '').slice(0, 24);
      if (trimmed.length >= 2) {
        user.username = trimmed;
      }
    }

    if (params.showcaseFighterId && ALL_FIGHTER_IDS.includes(params.showcaseFighterId)) {
      if (!isFighterPlayableByUser(user, params.showcaseFighterId)) {
        throw new Error('Hãy mở khóa tướng hoặc chọn tướng xoay tua miễn phí tuần này!');
      }
      user.showcaseFighterId = params.showcaseFighterId;
    }

    if (params.posterFrameId) {
      const allowedVip = isUserVipActive(user) && params.posterFrameId === 'frame_vip_gold';
      if (user.ownedCosmetics.includes(params.posterFrameId) || allowedVip) {
        user.posterFrameId = params.posterFrameId;
      }
    }

    if (params.equippedSquadIds && params.equippedSquadIds.length === 3) {
      const valid = params.equippedSquadIds.every((fid) => ALL_FIGHTER_IDS.includes(fid));
      if (valid) {
        user.equippedSquadIds = params.equippedSquadIds;
      }
    }

    if (params.fighterLoadout) {
      const { fighterId } = params.fighterLoadout;
      if (!FIGHTER_CATALOG[fighterId]) throw new Error('Tướng không hợp lệ.');
      if (!user.loadouts[fighterId]) {
        user.loadouts[fighterId] = createDefaultLoadout(fighterId);
      }
      const ld = user.loadouts[fighterId];

      if (
        params.fighterLoadout.equippedSkinId &&
        user.ownedSkins.includes(params.fighterLoadout.equippedSkinId)
      ) {
        ld.equippedSkinId = params.fighterLoadout.equippedSkinId;
        if (user.showcaseFighterId === fighterId) {
          user.showcaseSkinId = params.fighterLoadout.equippedSkinId;
        }
      }
      if (
        params.fighterLoadout.equippedSkill1Id &&
        user.ownedSkillVariants.includes(params.fighterLoadout.equippedSkill1Id)
      ) {
        ld.equippedSkill1Id = params.fighterLoadout.equippedSkill1Id;
      }
      if (
        params.fighterLoadout.equippedSkill2Id &&
        user.ownedSkillVariants.includes(params.fighterLoadout.equippedSkill2Id)
      ) {
        ld.equippedSkill2Id = params.fighterLoadout.equippedSkill2Id;
      }
      if (
        params.fighterLoadout.equippedKoEffectId &&
        user.ownedCosmetics.includes(params.fighterLoadout.equippedKoEffectId)
      ) {
        ld.equippedKoEffectId = params.fighterLoadout.equippedKoEffectId;
      }
      if (Array.isArray(params.fighterLoadout.equippedRuneIds)) {
        const rawLen = params.fighterLoadout.equippedRuneIds.length;
        if (rawLen !== 6 && rawLen !== RUNE_SLOT_COUNT) {
          throw new Error(`Bảng ngọc phải có 6 hoặc ${RUNE_SLOT_COUNT} ô.`);
        }
        const normalized = normalizeRuneSlots(params.fighterLoadout.equippedRuneIds);
        const sanitized: (string | null)[] = new Array(RUNE_SLOT_COUNT).fill(null);
        const seenRunes = new Set<string>();
        const unlockedRings = user.unlockedRuneRings ?? 1;

        for (let i = 0; i < RUNE_SLOT_COUNT; i++) {
          const rid = normalized[i];
          if (!rid) continue;
          const slotDef = RUNE_BOARD_SLOTS[i];
          if (!slotDef) {
            throw new Error(`Ô ngọc số ${i + 1} không hợp lệ.`);
          }
          if (slotDef.ring >= unlockedRings) {
            throw new Error(`Vòng Ngọc ${slotDef.ring + 1} chưa được mở khóa.`);
          }
          const rune = getRuneById(rid);
          if (!rune) throw new Error('Ngọc không hợp lệ.');
          if (!user.ownedRunes.includes(rid)) {
            throw new Error(`Bạn chưa sở hữu ngọc "${rune.name}".`);
          }
          if (rune.color !== slotDef.color) {
            throw new Error(`Ngọc "${rune.name}" không khớp màu với ô ${slotDef.label}.`);
          }
          if (seenRunes.has(rid)) {
            throw new Error(`Không thể lắp trùng cùng một viên ngọc "${rune.name}" hai lần trên một tướng.`);
          }
          seenRunes.add(rid);
          sanitized[i] = rid;
        }
        ld.equippedRuneIds = sanitized;
      }

      if (
        params.fighterLoadout.equippedScrollIds &&
        typeof params.fighterLoadout.equippedScrollIds === 'object' &&
        !Array.isArray(params.fighterLoadout.equippedScrollIds)
      ) {
        const validSlots: readonly ScrollSlot[] = ['W_U', 'S_U', 'S_I'];
        const sanitizedScrolls: Partial<Record<ScrollSlot, string>> = {};
        for (const [slotKey, scrollId] of Object.entries(params.fighterLoadout.equippedScrollIds)) {
          if (!validSlots.includes(slotKey as ScrollSlot)) {
            throw new Error(`Ô Bí Kíp "${slotKey}" không hợp lệ.`);
          }
          if (!scrollId || typeof scrollId !== 'string' || !scrollId.trim()) {
            continue;
          }
          const cleanId = scrollId.trim();
          if (!user.ownedSkillScrolls.includes(cleanId)) {
            throw new Error('Bạn chưa sở hữu Bí Kíp Kỹ Năng này.');
          }
          const scroll = getScrollById(cleanId);
          if (!scroll) {
            throw new Error('Bí Kíp Kỹ Năng không tồn tại.');
          }
          if (scroll.fighterId !== fighterId) {
            throw new Error(`Bí Kíp "${scroll.name}" không dành cho tướng này.`);
          }
          if (scroll.slot !== slotKey) {
            throw new Error(`Bí Kíp "${scroll.name}" không khớp với ô ${slotKey}.`);
          }
          sanitizedScrolls[slotKey as ScrollSlot] = cleanId;
        }
        ld.equippedScrollIds = sanitizedScrolls;
      }

      if (Array.isArray(params.fighterLoadout.equippedCustomSkills)) {
        const sanitizedCustom: CustomSkillBinding[] = [];
        const seenSkillIds = new Set<string>();
        const seenKeys = new Set<string>();
        for (const rawEntry of params.fighterLoadout.equippedCustomSkills) {
          if (!rawEntry || typeof rawEntry !== 'object') continue;
          const sid = typeof rawEntry.skillId === 'string' ? rawEntry.skillId.trim() : '';
          const kcode = typeof rawEntry.keyCode === 'string' ? rawEntry.keyCode.trim() : '';
          if (!sid || !kcode) continue;
          if (!isValidKeyCodeString(kcode)) {
            throw new Error(`Phím "${kcode}" không hợp lệ để gán cho chiêu thức.`);
          }
          const skill = getCustomSkillById(sid);
          if (!skill || skill.packTier) {
            throw new Error('Tuyệt kỹ mở rộng không tồn tại.');
          }
          if (!user.ownedCustomSkills.includes(sid)) {
            throw new Error(`Bạn chưa sở hữu tuyệt kỹ "${skill.name}".`);
          }
          const cleanKcode = normalizeCustomKeyCode(kcode);
          if (seenSkillIds.has(sid)) {
            continue;
          }
          if (seenKeys.has(cleanKcode)) {
            throw new Error(`Phím [${cleanKcode}] đang bị trùng giữa 2 chiêu thức trên cùng nhân vật!`);
          }
          seenSkillIds.add(sid);
          seenKeys.add(cleanKcode);
          sanitizedCustom.push({ skillId: sid, keyCode: cleanKcode });
        }
        ld.equippedCustomSkills = sanitizedCustom;
      }

      if (
        params.fighterLoadout.equippedFormSkills &&
        typeof params.fighterLoadout.equippedFormSkills === 'object' &&
        !Array.isArray(params.fighterLoadout.equippedFormSkills)
      ) {
        const mergedFormSkills: Record<string, CustomSkillBinding[]> = {
          ...(ld.equippedFormSkills ?? {}),
        };
        const rawEntries = Object.entries(params.fighterLoadout.equippedFormSkills);
        if (rawEntries.length > 32) {
          throw new Error('Số lượng dạng trang bị chiêu thức vượt quá giới hạn cho phép.');
        }
        for (const [rawFormKey, rawBindings] of rawEntries) {
          if (
            typeof rawFormKey !== 'string' ||
            rawFormKey.trim().length === 0 ||
            rawFormKey.trim().length > 64 ||
            !/^[A-Za-z0-9_:-]+$/.test(rawFormKey.trim())
          ) {
            throw new Error(`Mã dạng nhân vật "${String(rawFormKey)}" không hợp lệ.`);
          }
          if (!Array.isArray(rawBindings)) {
            throw new Error(`Danh sách chiêu thức của dạng "${rawFormKey}" không hợp lệ.`);
          }
          const cleanFormKey = normalizeShowcaseFormKey(rawFormKey);
          if (!cleanFormKey) continue;

          const sanitizedFormList: CustomSkillBinding[] = [];
          const seenSkillsInForm = new Set<string>();
          const seenKeysInForm = new Set<string>();

          for (const rawEntry of rawBindings) {
            if (!rawEntry || typeof rawEntry !== 'object') continue;
            const sid = typeof rawEntry.skillId === 'string' ? rawEntry.skillId.trim() : '';
            const kcode = typeof rawEntry.keyCode === 'string' ? rawEntry.keyCode.trim() : '';
            if (!sid || !kcode) continue;
            if (!isValidKeyCodeString(kcode)) {
              throw new Error(`Phím "${kcode}" không hợp lệ để gán cho chiêu thức.`);
            }
            const cleanKcode = normalizeCustomKeyCode(kcode);
            const skill = getCustomSkillById(sid);
            if (!skill || skill.packTier) {
              throw new Error('Tuyệt kỹ mở rộng không tồn tại.');
            }
            if (!user.ownedCustomSkills.includes(sid)) {
              throw new Error(`Bạn chưa sở hữu tuyệt kỹ "${skill.name}".`);
            }
            if (seenSkillsInForm.has(sid)) {
              continue;
            }
            if (seenKeysInForm.has(cleanKcode)) {
              throw new Error(
                `Phím [${cleanKcode}] đang bị trùng giữa 2 chiêu thức trong cùng dạng (${cleanFormKey})!`
              );
            }
            seenSkillsInForm.add(sid);
            seenKeysInForm.add(cleanKcode);
            sanitizedFormList.push({ skillId: sid, keyCode: cleanKcode });
          }

          if (rawFormKey.trim() !== cleanFormKey) {
            delete mergedFormSkills[rawFormKey.trim()];
          }
          if (sanitizedFormList.length === 0) {
            delete mergedFormSkills[cleanFormKey];
          } else {
            mergedFormSkills[cleanFormKey] = sanitizedFormList;
          }
        }
        ld.equippedFormSkills = mergedFormSkills;
      }

      if (Array.isArray(params.fighterLoadout.equippedComboTechs)) {
        const sanitizedCombos: string[] = [];
        const seenCombos = new Set<string>();
        for (const rawCid of params.fighterLoadout.equippedComboTechs) {
          if (typeof rawCid !== 'string') continue;
          const cid = rawCid.trim();
          if (!cid || seenCombos.has(cid)) continue;
          const combo = getComboTechById(cid);
          if (!combo) throw new Error('Chuỗi Combo không tồn tại.');
          if (!user.ownedComboTechs.includes(cid)) {
            throw new Error(`Bạn chưa sở hữu chuỗi Combo "${combo.name}".`);
          }
          seenCombos.add(cid);
          sanitizedCombos.push(cid);
        }
        ld.equippedComboTechs = sanitizedCombos;
      }
    }

    user.showcaseSkinId = user.loadouts[user.showcaseFighterId]?.equippedSkinId ?? 'skin_default';

    user.updatedAt = new Date().toISOString();
    return serializeClientProfile(user);
  });
}

// ==================== LOGIN, QUESTS, PASS, VIP, REFERRAL & ADS ====================

export async function claimDailyLoginReward(uid: string) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    syncUserPeriodicResets(user);
    ensureUserRuneState(user);

    const today = getUtcDayKey();
    if (user.lastLoginClaimDate === today) {
      throw new Error('Hôm nay bạn đã điểm danh nhận quà rồi!');
    }

    const nextDayIndex = (user.loginStreak % 30) + 1;
    const reward: LoginDayReward =
      THIRTY_DAY_LOGIN_REWARDS.find((r) => r.day === nextDayIndex) ??
      THIRTY_DAY_LOGIN_REWARDS[0];

    user.loginStreak += 1;
    user.lastLoginClaimDate = today;

    let unlockedRuneId: string | null = null;
    if (reward.rewardRuneId && getRuneById(reward.rewardRuneId)) {
      if (!user.ownedRunes.includes(reward.rewardRuneId)) {
        user.ownedRunes.push(reward.rewardRuneId);
        user.runeLevels[reward.rewardRuneId] ??= 1;
        unlockedRuneId = reward.rewardRuneId;
      }
    }

    let unlockedFighterId: FighterId | null = null;
    let wasDuplicateHero = false;
    let bonusGold = 0;
    let bonusDiamonds = 0;

    if (reward.rewardFighterId) {
      const fid = reward.rewardFighterId;
      // The calendar decides, and a test keeps its tiers in check. Checking the tier again here took
      // gifts away without a word as soon as a hero moved up a tier.
      if (!user.ownedFighters.includes(fid)) {
        user.ownedFighters.push(fid);
        unlockedFighterId = fid;
      } else {
        wasDuplicateHero = true;
        bonusGold = reward.duplicateHeroGold ?? 8_000;
        bonusDiamonds = reward.duplicateHeroDiamonds ?? 50;
      }
    }

    const totalGold = reward.gold + bonusGold;
    const totalDiamonds = reward.diamonds + bonusDiamonds;

    recordLedgerAndMutate(db, user, {
      goldDelta: totalGold,
      diamondsDelta: totalDiamonds,
      reason: `THIRTY_DAY_LOGIN:D${nextDayIndex}`,
      idempotencyKey: `login_${uid}_${today}_S${user.loginStreak}`,
    });

    const directBounty = Math.max(0, Math.floor(reward.bountyBonus ?? 0));
    if (directBounty > 0) {
      addUserBounty(user, directBounty);
    }

    const xpRes = grantAccountXpAndLevelUpBounty(user, reward.accountXp ?? 0);
    user.rankTier = calculateBountyRankTier(user.bountyElo);

    return {
      reward,
      unlockedFighterId,
      wasDuplicateHero,
      bonusGold,
      bonusDiamonds,
      unlockedRuneId,
      bountyGranted: directBounty + xpRes.levelUpBountyGranted,
      accountXpGranted: xpRes.xpGranted,
      leveledUp: xpRes.leveledUp,
      newAccountLevel: user.accountLevel,
      profile: serializeClientProfile(user),
    };
  });
}

export const claimDailyLogin = claimDailyLoginReward;

export async function claimQuestReward(uid: string, questId: string) {
  const cleanId = typeof questId === 'string' ? questId.trim() : '';
  if (cleanId && getExtendedQuestById(cleanId)) {
    const extRes = await claimLiveOpsMilestonesForUser(uid, [cleanId]);
    return {
      profile: extRes.profile,
      unlockedRuneId: extRes.unlockedRuneIds[0] ?? null,
      bountyGranted: extRes.totalBounty,
      accountXpGranted: extRes.totalAccountXp,
    };
  }

  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    syncUserPeriodicResets(user);
    ensureUserRuneState(user);

    const tpl = QUEST_TEMPLATES.find((q) => q.id === questId);
    const prog = user.quests[questId];
    if (!tpl || !prog) throw new Error('Nhiệm vụ không hợp lệ.');
    if (prog.claimed) throw new Error('Nhiệm vụ này đã nhận thưởng.');
    if (prog.progress < tpl.target) throw new Error('Chưa hoàn thành tiến độ nhiệm vụ.');

    prog.claimed = true;
    user.dailyActivityPoints = Math.min(100, user.dailyActivityPoints + tpl.activityPoints);
    user.passXp += tpl.rewardPassXp;

    let unlockedRuneId: string | null = null;
    if (tpl.rewardRuneId && !user.ownedRunes.includes(tpl.rewardRuneId)) {
      user.ownedRunes.push(tpl.rewardRuneId);
      user.runeLevels[tpl.rewardRuneId] ??= 1;
      unlockedRuneId = tpl.rewardRuneId;
    }

    const periodKey = tpl.period === 'DAILY' ? user.questDayKey : user.questWeekKey;
    recordLedgerAndMutate(db, user, {
      goldDelta: tpl.rewardGold,
      diamondsDelta: tpl.rewardDiamonds,
      reason: `QUEST_CLAIM:${questId}`,
      idempotencyKey: `quest_${uid}_${questId}_${periodKey}`,
    });

    const questXp = tpl.period === 'WEEKLY' ? 140 : 65;
    const questBounty = tpl.period === 'WEEKLY' ? 15_000_000 : 5_000_000;
    addUserBounty(user, questBounty);
    grantAccountXpAndLevelUpBounty(user, questXp);

    return {
      profile: serializeClientProfile(user),
      unlockedRuneId,
    };
  });
}

export async function claimLiveOpsMilestonesForUser(uid: string, requestedIds: string[]) {
  const isSingleClaim = requestedIds.length === 1;

  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) {
      throw new Error('Không tìm thấy tài khoản.');
    }

    syncUserPeriodicResets(user);
    ensureUserRuneState(user);

    const claimedIds: string[] = [];
    const unlockedRuneIds: string[] = [];
    let totalGold = 0;
    let totalDiamonds = 0;
    let totalPassXp = 0;
    let totalBounty = 0;
    let totalAccountXp = 0;
    let totalActivityPoints = 0;

    for (const id of requestedIds) {
      const eventTierMatch = getGrandLineEventTierById(id);
      const extQuestMatch = eventTierMatch ? null : getExtendedQuestById(id);

      if (!eventTierMatch && !extQuestMatch) {
        throw new Error('Mốc sự kiện hoặc nhiệm vụ không tồn tại.');
      }

      if (eventTierMatch) {
        const tierProgress = computeSingleEventTierProgress(
          eventTierMatch.tier,
          user,
          user.claimedInviteEventIds
        );
        if (tierProgress.claimed) {
          if (isSingleClaim) {
            throw new Error('Mốc sự kiện này đã được nhận thưởng trước đó.');
          }
          continue;
        }
        if (!tierProgress.completed) {
          if (isSingleClaim) {
            throw new Error('Chưa đủ tiến độ để nhận mốc sự kiện này.');
          }
          continue;
        }

        user.claimedInviteEventIds.push(id);
        claimedIds.push(id);
        totalGold += eventTierMatch.tier.rewardGold;
        totalDiamonds += eventTierMatch.tier.rewardDiamonds;
        totalPassXp += eventTierMatch.tier.rewardPassXp;
      } else if (extQuestMatch) {
        const questProgress = computeExtendedQuestProgress(
          extQuestMatch,
          user,
          user.claimedInviteEventIds
        );
        if (questProgress.claimed) {
          if (isSingleClaim) {
            throw new Error('Nhiệm vụ này đã được nhận thưởng trước đó.');
          }
          continue;
        }
        if (!questProgress.completed) {
          if (isSingleClaim) {
            throw new Error('Chưa hoàn thành tiến độ nhiệm vụ này.');
          }
          continue;
        }

        user.claimedInviteEventIds.push(id);
        if (user.quests && user.quests[id]) {
          user.quests[id].claimed = true;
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
          !user.ownedRunes.includes(extQuestMatch.rewardRuneId)
        ) {
          user.ownedRunes.push(extQuestMatch.rewardRuneId);
          user.runeLevels[extQuestMatch.rewardRuneId] ??= 1;
          unlockedRuneIds.push(extQuestMatch.rewardRuneId);
        }
      }
    }

    if (claimedIds.length === 0) {
      throw new Error('Chưa có mốc sự kiện hoặc nhiệm vụ nào đủ điều kiện nhận thưởng.');
    }

    const nowIso = new Date().toISOString();
    const reasonTag = `MILESTONE_CLAIM:${claimedIds.join(',')}`.slice(0, 120);

    if (totalGold > 0) {
      user.gold += totalGold;
      db.ledger.push({
        id: `ldg_${crypto.randomUUID().slice(0, 12)}`,
        uid: user.uid,
        currency: 'GOLD',
        delta: totalGold,
        balanceAfter: user.gold,
        reason: reasonTag,
        idempotencyKey: `ms_${user.uid}_${claimedIds[0]}_${Date.now()}:G`,
        createdAt: nowIso,
      });
    }

    if (totalDiamonds > 0) {
      user.diamonds += totalDiamonds;
      db.ledger.push({
        id: `ldg_${crypto.randomUUID().slice(0, 12)}`,
        uid: user.uid,
        currency: 'DIAMONDS',
        delta: totalDiamonds,
        balanceAfter: user.diamonds,
        reason: reasonTag,
        idempotencyKey: `ms_${user.uid}_${claimedIds[0]}_${Date.now()}:D`,
        createdAt: nowIso,
      });
    }

    if (db.ledger.length > 5_000) {
      db.ledger.splice(0, db.ledger.length - 5_000);
    }

    if (totalPassXp > 0) {
      user.passXp = (user.passXp || 0) + totalPassXp;
    }
    if (totalActivityPoints > 0) {
      user.dailyActivityPoints = Math.min(
        100,
        (user.dailyActivityPoints || 0) + totalActivityPoints
      );
    }
    if (totalBounty > 0) {
      addUserBounty(user, totalBounty);
    }
    let levelUpBountyGranted = 0;
    if (totalAccountXp > 0) {
      const xpRes = grantAccountXpAndLevelUpBounty(user, totalAccountXp);
      levelUpBountyGranted = xpRes.levelUpBountyGranted;
    }
    user.rankTier = calculateBountyRankTier(user.bountyElo);
    user.updatedAt = nowIso;

    return {
      ok: true as const,
      claimedIds,
      totalGold,
      totalDiamonds,
      totalPassXp,
      totalBounty: totalBounty + levelUpBountyGranted,
      totalAccountXp,
      unlockedRuneIds,
      profile: serializeClientProfile(user),
    };
  });
}

// ==================== ACCOUNT PROGRESSION (LV.1..100, 8 ISLANDS & DAILY CONTRACTS) ====================

export async function claimAccountLevelMilestoneForUser(uid: string, level: number) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    syncUserPeriodicResets(user);
    ensureUserRuneState(user);

    const milestone = getAccountLevelMilestoneForLevel(level);
    if (!milestone) {
      throw new Error('Mốc cấp độ tài khoản không hợp lệ.');
    }

    const currentLevel = Math.max(
      user.accountLevel ?? 1,
      computeAccountLevelState(user.accountXp ?? 0).level
    );
    user.accountLevel = currentLevel;

    if (currentLevel < milestone.level) {
      throw new Error(
        `Cần đạt Cấp Tài Khoản Lv.${milestone.level} để mở Rương Cấp này (hiện tại Lv.${currentLevel})!`
      );
    }

    if (!Array.isArray(user.claimedLevelMilestones)) {
      user.claimedLevelMilestones = [];
    }
    if (user.claimedLevelMilestones.includes(milestone.level)) {
      throw new Error(`Bạn đã nhận Rương Mốc Cấp Lv.${milestone.level} trước đó rồi!`);
    }

    user.claimedLevelMilestones.push(milestone.level);
    user.claimedLevelMilestones.sort((a, b) => a - b);

    recordLedgerAndMutate(db, user, {
      goldDelta: milestone.rewardGold,
      diamondsDelta: milestone.rewardDiamonds,
      reason: `ACCOUNT_LEVEL_MILESTONE:LV${milestone.level}`,
      idempotencyKey: `acct_lv_ms_${uid}_${milestone.level}`,
    });

    addUserBounty(user, milestone.rewardBounty);

    return {
      ok: true as const,
      level: milestone.level,
      milestoneId: milestone.id,
      bountyGranted: milestone.rewardBounty,
      goldGranted: milestone.rewardGold,
      diamondsGranted: milestone.rewardDiamonds,
      accountXpGranted: 0,
      reward: {
        bountyGranted: milestone.rewardBounty,
        goldGranted: milestone.rewardGold,
        diamondsGranted: milestone.rewardDiamonds,
        accountXpGranted: 0,
      },
      profile: serializeClientProfile(user),
    };
  });
}

export async function claimStoryIslandClearForUser(uid: string, islandIndex: number) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    syncUserPeriodicResets(user);
    ensureUserRuneState(user);

    const island = getStoryIslandConquestReward(islandIndex);
    if (!island) {
      throw new Error('Chỉ số Đảo Cốt Truyện không hợp lệ (hợp lệ từ Đảo 1 đến Đảo 8).');
    }

    if (!Array.isArray(user.clearedStoryIslands)) {
      user.clearedStoryIslands = [];
    }

    const isFirstClear = !user.clearedStoryIslands.includes(island.islandIndex);
    if (isFirstClear) {
      user.clearedStoryIslands.push(island.islandIndex);
      user.clearedStoryIslands.sort((a, b) => a - b);

      recordLedgerAndMutate(db, user, {
        goldDelta: island.rewardGold,
        diamondsDelta: island.rewardDiamonds,
        reason: `STORY_ISLAND_FIRST_CLEAR:I${island.islandIndex}`,
        idempotencyKey: `story_island_first_${uid}_${island.islandIndex}`,
      });

      addUserBounty(user, island.firstClearBounty);
      const xpRes = grantAccountXpAndLevelUpBounty(user, island.rewardAccountXp);
      const totalBountyGranted = island.firstClearBounty + xpRes.levelUpBountyGranted;

      const wq = user.quests?.wq_boss_or_rush_2;
      const wqTpl = QUEST_TEMPLATE_BY_ID.get('wq_boss_or_rush_2');
      if (wq && wqTpl && !wq.claimed) {
        wq.progress = Math.min(wqTpl.target, wq.progress + 1);
      }

      return {
        ok: true as const,
        islandIndex: island.islandIndex,
        isFirstClear: true,
        bountyGranted: totalBountyGranted,
        goldGranted: island.rewardGold,
        diamondsGranted: island.rewardDiamonds,
        accountXpGranted: xpRes.xpGranted,
        reward: {
          bountyGranted: totalBountyGranted,
          goldGranted: island.rewardGold,
          diamondsGranted: island.rewardDiamonds,
          accountXpGranted: xpRes.xpGranted,
        },
        profile: serializeClientProfile(user),
      };
    }

    // Repeat Clear: 25s anti-spam cooldown + repeatClearBounty + 50% XP/Gold
    const nowMs = Date.now();
    const lastRepeatMs = lastStoryIslandRepeatClaimByUid.get(uid) ?? 0;
    if (nowMs - lastRepeatMs < STORY_ISLAND_REPEAT_COOLDOWN_MS) {
      const waitSec = Math.max(
        1,
        Math.ceil((STORY_ISLAND_REPEAT_COOLDOWN_MS - (nowMs - lastRepeatMs)) / 1000)
      );
      throw new Error(
        `Vui lòng chờ ${waitSec}s trước khi nhận thưởng Phá Đảo lặp lại!`
      );
    }
    if (lastStoryIslandRepeatClaimByUid.size >= 10_000) {
      for (const [k, ts] of lastStoryIslandRepeatClaimByUid) {
        if (nowMs - ts >= STORY_ISLAND_REPEAT_COOLDOWN_MS) {
          lastStoryIslandRepeatClaimByUid.delete(k);
        }
      }
    }
    lastStoryIslandRepeatClaimByUid.set(uid, nowMs);

    const repeatGold = Math.max(1, Math.round(island.rewardGold * 0.5));
    const repeatXp = Math.max(1, Math.round(island.rewardAccountXp * 0.5));

    recordLedgerAndMutate(db, user, {
      goldDelta: repeatGold,
      diamondsDelta: 0,
      reason: `STORY_ISLAND_REPEAT_CLEAR:I${island.islandIndex}`,
      idempotencyKey: `story_island_rep_${uid}_${island.islandIndex}_${nowMs}_${crypto.randomUUID().slice(0, 6)}`,
    });

    addUserBounty(user, island.repeatClearBounty);
    const xpRes = grantAccountXpAndLevelUpBounty(user, repeatXp);
    const totalBountyGranted = island.repeatClearBounty + xpRes.levelUpBountyGranted;

    return {
      ok: true as const,
      islandIndex: island.islandIndex,
      isFirstClear: false,
      bountyGranted: totalBountyGranted,
      goldGranted: repeatGold,
      diamondsGranted: 0,
      accountXpGranted: xpRes.xpGranted,
      reward: {
        bountyGranted: totalBountyGranted,
        goldGranted: repeatGold,
        diamondsGranted: 0,
        accountXpGranted: xpRes.xpGranted,
      },
      profile: serializeClientProfile(user),
    };
  });
}

export async function claimDailyBountyContractForUser(uid: string, contractId: string) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    const now = new Date();
    const todayKey = getUtcDayKey(now);
    syncUserPeriodicResets(user, now);
    ensureUserRuneState(user);

    const cleanId = typeof contractId === 'string' ? contractId.trim() : '';
    const contract = getDailyBountyContractById(cleanId);
    if (!contract) {
      throw new Error('Hợp đồng truy nã hàng ngày không hợp lệ.');
    }

    if (user.dailyBountyContractDate !== todayKey) {
      user.dailyBountyContractDate = todayKey;
      user.claimedBountyContracts = [];
    } else if (!Array.isArray(user.claimedBountyContracts)) {
      user.claimedBountyContracts = [];
    }

    if (user.claimedBountyContracts.includes(contract.id)) {
      throw new Error('Bạn đã nhận thưởng Hợp Đồng Truy Nã này hôm nay rồi!');
    }

    // Verify contract progress (for STORY_ISLAND_CLEAR, allow clean authoritative daily claim when cleared locally or on server)
    const wins = Math.max(0, Math.floor(user.wins ?? 0));
    const rankedWins = Math.max(0, Math.floor(user.rankedWins ?? wins));
    const winStreak = Math.max(0, Math.floor(user.winStreak ?? 0));
    const bossClears = Math.max(
      Math.floor(user.bossClears ?? 0),
      Math.floor(user.quests?.wq_boss_or_rush_2?.progress ?? 0)
    );
    const maxCombo = Math.max(
      Math.floor(user.quests?.dq_combo_15?.progress ?? 0),
      wins >= 1 ? 15 : 0
    );

    switch (contract.metric) {
      case 'STORY_ISLAND_CLEAR':
        // Story chapters may be cleared locally in browser Story Saga before island first-clear sync; record Island 1 if empty
        if (user.clearedStoryIslands && user.clearedStoryIslands.length === 0 && wins >= 1) {
          user.clearedStoryIslands.push(1);
        }
        break;
      case 'WIN_STREAK':
        if (winStreak < contract.target) {
          throw new Error(
            `Cần đạt chuỗi ${contract.target} trận thắng liên tiếp (hiện tại ${winStreak}/${contract.target}) để nhận Hợp Đồng này!`
          );
        }
        break;
      case 'BOSS_RAID_CLEAR':
        if (bossClears < contract.target) {
          throw new Error(
            `Cần hạ gục ít nhất ${contract.target} Siêu Boss Tứ Hoàng để nhận Hợp Đồng này!`
          );
        }
        break;
      case 'MAX_COMBO':
        if (maxCombo < contract.target) {
          throw new Error(
            `Cần đạt chuỗi liên kích ${contract.target}+ Hits trong trận để nhận Hợp Đồng này!`
          );
        }
        break;
      case 'RANKED_WINS':
        if (Math.max(rankedWins, wins) < contract.target) {
          throw new Error(
            `Cần thắng tối thiểu ${contract.target} trận Đấu Hạng để nhận Hợp Đồng này!`
          );
        }
        break;
    }

    user.claimedBountyContracts.push(contract.id);

    recordLedgerAndMutate(db, user, {
      goldDelta: contract.rewardGold,
      diamondsDelta: contract.rewardDiamonds,
      reason: `DAILY_BOUNTY_CONTRACT:${contract.id}`,
      idempotencyKey: `bounty_contract_${uid}_${contract.id}_${todayKey}`,
    });

    addUserBounty(user, contract.rewardBounty);
    const xpRes = grantAccountXpAndLevelUpBounty(user, contract.rewardAccountXp);
    const totalBountyGranted = contract.rewardBounty + xpRes.levelUpBountyGranted;

    return {
      ok: true as const,
      contractId: contract.id,
      bountyGranted: totalBountyGranted,
      goldGranted: contract.rewardGold,
      diamondsGranted: contract.rewardDiamonds,
      accountXpGranted: xpRes.xpGranted,
      reward: {
        bountyGranted: totalBountyGranted,
        goldGranted: contract.rewardGold,
        diamondsGranted: contract.rewardDiamonds,
        accountXpGranted: xpRes.xpGranted,
      },
      profile: serializeClientProfile(user),
    };
  });
}

export async function claimActivityChest(uid: string, threshold: number) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    syncUserPeriodicResets(user);

    const chest = ACTIVITY_CHEST_THRESHOLDS.find((c) => c.threshold === threshold);
    if (!chest) throw new Error('Mốc rương năng động không hợp lệ.');
    if (user.dailyActivityPoints < chest.threshold) {
      throw new Error('Chưa đủ điểm năng động ngày.');
    }
    if (user.claimedActivityChests.includes(threshold)) {
      throw new Error('Đã mở rương năng động này hôm nay.');
    }

    user.claimedActivityChests.push(threshold);
    recordLedgerAndMutate(db, user, {
      goldDelta: chest.gold,
      diamondsDelta: chest.diamonds,
      reason: `ACTIVITY_CHEST:${threshold}`,
      idempotencyKey: `act_${uid}_${threshold}_${user.questDayKey}`,
    });

    return serializeClientProfile(user);
  });
}

export async function claimVipDailyDiamonds(uid: string) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    // Every VIP level has its daily gift; the monthly card raises the diamonds to at least its own share.
    const vipStatus = resolvePlayerVipStatus(user);
    if (vipStatus.vipLevel < 1) {
      throw new Error('Quà VIP mỗi ngày dành cho tài khoản từ VIP 1.');
    }
    const today = getUtcDayKey();
    if (user.vipLastDailyClaimDate === today) {
      throw new Error('Hôm nay bạn đã nhận Kim Cương VIP rồi.');
    }

    user.vipLastDailyClaimDate = today;
    const dailyDiamonds = Math.max(isUserVipActive(user) ? VIP_MONTHLY_CONFIG.dailyDiamonds : 0, vipStatus.dailyDiamonds);
    const dailyGold = vipStatus.dailyGold;
    recordLedgerAndMutate(db, user, {
      goldDelta: dailyGold,
      diamondsDelta: dailyDiamonds,
      reason: `VIP_DAILY_CLAIM:VIP${vipStatus.vipLevel}`,
      idempotencyKey: `vipdaily_${uid}_${today}`,
    });

    return serializeClientProfile(user);
  });
}

export async function unlockPremiumBountyPass(uid: string, idempotencyKey: string) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    if (user.isPremiumPass) throw new Error('Bạn đã mở khóa Bounty Pass Cao Cấp mùa này!');

    recordLedgerAndMutate(db, user, {
      diamondsDelta: -BOUNTY_PASS_CONFIG.premiumDiamondCost,
      reason: `UNLOCK_BOUNTY_PASS:${BOUNTY_PASS_CONFIG.seasonId}`,
      idempotencyKey,
    });
    user.isPremiumPass = true;
    user.passXp += BOUNTY_PASS_CONFIG.xpPerTier * 2; // Instant +2 Tiers bonus!
    return serializeClientProfile(user);
  });
}

export async function claimBountyPassTier(
  uid: string,
  tier: number,
  track: 'FREE' | 'PREMIUM'
) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');

    const currentTier = Math.min(
      BOUNTY_PASS_CONFIG.maxTier,
      Math.floor(user.passXp / BOUNTY_PASS_CONFIG.xpPerTier) + 1
    );
    if (tier < 1 || tier > currentTier) {
      throw new Error('Chưa đạt cấp Bounty Pass này.');
    }
    const reward = BOUNTY_PASS_TIERS.find((t) => t.tier === tier);
    if (!reward) throw new Error('Cấp thưởng không hợp lệ.');

    if (track === 'FREE') {
      if (user.claimedPassFreeTiers.includes(tier)) {
        throw new Error('Đã nhận mốc Miễn Phí này.');
      }
      user.claimedPassFreeTiers.push(tier);
      recordLedgerAndMutate(db, user, {
        goldDelta: reward.freeGold,
        diamondsDelta: reward.freeDiamonds,
        reason: `PASS_FREE_T${tier}`,
        idempotencyKey: `pass_free_${uid}_${tier}`,
      });
    } else {
      if (!user.isPremiumPass) {
        throw new Error('Hãy mở khóa Bounty Pass Cao Cấp để nhận nhánh này.');
      }
      if (user.claimedPassPremiumTiers.includes(tier)) {
        throw new Error('Đã nhận mốc Cao Cấp này.');
      }
      user.claimedPassPremiumTiers.push(tier);
      recordLedgerAndMutate(db, user, {
        goldDelta: reward.premiumGold,
        diamondsDelta: reward.premiumDiamonds,
        reason: `PASS_PREMIUM_T${tier}`,
        idempotencyKey: `pass_prem_${uid}_${tier}`,
      });
      if (reward.premiumCosmeticId) {
        if (reward.premiumCosmeticId.startsWith('skin_')) {
          if (!user.ownedSkins.includes(reward.premiumCosmeticId)) {
            user.ownedSkins.push(reward.premiumCosmeticId);
          }
        } else if (!user.ownedCosmetics.includes(reward.premiumCosmeticId)) {
          user.ownedCosmetics.push(reward.premiumCosmeticId);
        }
      }
    }

    return serializeClientProfile(user);
  });
}

export async function claimReferralMilestoneReward(uid: string, milestoneCount: number) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    const ms = REFERRAL_CONFIG.milestones.find((m) => m.count === milestoneCount);
    if (!ms) throw new Error('Mốc mời bạn không hợp lệ.');
    if (user.qualifiedInviteesCount < ms.count) {
      throw new Error(
        `Cần ${ms.count} đồng đội hoàn thành ${REFERRAL_CONFIG.matchesRequiredToQualify} trận để mở mốc này.`
      );
    }
    if (user.claimedReferralMilestones.includes(ms.count)) {
      throw new Error('Đã nhận mốc mời bạn này rồi.');
    }

    user.claimedReferralMilestones.push(ms.count);
    recordLedgerAndMutate(db, user, {
      goldDelta: ms.gold,
      diamondsDelta: ms.diamonds,
      reason: `REFERRAL_MILESTONE:${ms.count}`,
      idempotencyKey: `ref_ms_${uid}_${ms.count}`,
    });

    if ('skinId' in ms && ms.skinId && !user.ownedSkins.includes(ms.skinId)) {
      user.ownedSkins.push(ms.skinId);
    }

    return serializeClientProfile(user);
  });
}

export async function applyFriendReferralCode(uid: string, rawCode: string) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    ensureUserRuneState(user);

    const cleanCode = typeof rawCode === 'string' ? rawCode.trim().toUpperCase() : '';
    if (!cleanCode) {
      throw new Error('Vui lòng nhập mã đồng đội hợp lệ!');
    }
    if (user.referredByUid) {
      throw new Error('Bạn đã nhập mã đồng đội nhận thưởng trước đó rồi!');
    }
    if (cleanCode === user.referralCode.trim().toUpperCase()) {
      throw new Error('Không thể tự nhập mã của chính mình!');
    }

    let inviterUid = db.referralCodeIndex[cleanCode];
    if (!inviterUid) {
      const found = Object.values(db.users).find(
        (u) => u.referralCode && u.referralCode.trim().toUpperCase() === cleanCode
      );
      if (found) {
        inviterUid = found.uid;
        db.referralCodeIndex[cleanCode] = found.uid;
      }
    }

    const inviter = inviterUid ? db.users[inviterUid] : undefined;
    if (inviter && inviter.uid === user.uid) {
      throw new Error('Không thể tự nhập mã của chính mình!');
    }

    let partnerName: string;
    if (inviter) {
      user.referredByUid = inviter.uid;
      user.referralQualified = true;
      inviter.qualifiedInviteesCount = (inviter.qualifiedInviteesCount ?? 0) + 1;
      recordLedgerAndMutate(db, inviter, {
        goldDelta: 600,
        diamondsDelta: 10,
        reason: `REFERRAL_MUTUAL_PARTNER:${user.uid}`,
        idempotencyKey: `ref_mutual_friend_${inviter.uid}_${user.uid}`,
      });
      partnerName = inviter.username;
    } else if (BUILTIN_ALLIANCE_CODES.has(cleanCode)) {
      user.referredByUid = `alliance_${cleanCode}`;
      user.referralQualified = true;
      partnerName = `Liên Minh ${cleanCode}`;
    } else {
      throw new Error(
        'Mã đồng đội không tồn tại! Bạn có thể nhập mã bạn bè hoặc mã liên minh NAKAMA / ONEPIECE.'
      );
    }

    user.sHeroTickets += 1;
    if (!user.claimedInviteEventIds.includes('inv_enter_partner_code')) {
      user.claimedInviteEventIds.push('inv_enter_partner_code');
    }

    recordLedgerAndMutate(db, user, {
      goldDelta: 1_200,
      diamondsDelta: 10,
      reason: `APPLY_REFERRAL_CODE:${cleanCode}`,
      idempotencyKey: `ref_apply_${user.uid}`,
    });

    return {
      appliedCode: cleanCode,
      partnerName,
      ticketsGranted: 1,
      bonusGold: 1_200,
      bonusDiamonds: 10,
      profile: serializeClientProfile(user),
    };
  });
}

export async function claimInviteEvent(uid: string, eventId: string) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    ensureUserRuneState(user);

    const cleanEventId = typeof eventId === 'string' ? eventId.trim() : '';
    const spec = INVITE_EVENT_SPECS[cleanEventId];
    if (!spec) {
      throw new Error('Mốc sự kiện mời đồng đội không hợp lệ.');
    }
    if (user.claimedInviteEventIds.includes(spec.eventId)) {
      throw new Error('Bạn đã nhận phần thưởng mốc sự kiện này rồi!');
    }
    if (spec.requiresPartnerCode && !user.referredByUid) {
      throw new Error('Hãy nhập mã đồng đội trước để nhận phần thưởng này!');
    }
    if (user.qualifiedInviteesCount < spec.requiredInvitees) {
      throw new Error(
        `Cần mời tối thiểu ${spec.requiredInvitees} đồng đội nhập mã để mở khóa mốc thưởng này!`
      );
    }

    user.claimedInviteEventIds.push(spec.eventId);
    user.sHeroTickets += spec.tickets;

    recordLedgerAndMutate(db, user, {
      goldDelta: spec.gold,
      diamondsDelta: spec.diamonds,
      reason: `INVITE_EVENT_CLAIM:${spec.eventId}`,
      idempotencyKey: `inv_evt_${uid}_${spec.eventId}`,
    });

    return {
      eventId: spec.eventId,
      ticketsGranted: spec.tickets,
      bonusGold: spec.gold,
      bonusDiamonds: spec.diamonds,
      profile: serializeClientProfile(user),
    };
  });
}

/** A new hero on the account, with the bounty and the experience every unlock brings. */
export function unlockHero(user: ServerUserAccount, id: FighterId): void {
  user.ownedFighters.push(id);
  addUserBounty(user, HERO_UNLOCK_BOUNTY_BONUS);
  grantAccountXpAndLevelUpBounty(user, HERO_UNLOCK_ACCOUNT_XP);
}

export async function rollRandomSHero(uid: string) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    ensureUserRuneState(user);

    if (user.sHeroTickets < 1) {
      throw new Error(
        'Bạn chưa có Vé Quay Tướng Bậc S! Hãy nhập mã đồng đội hoặc mời bạn bè để nhận vé.'
      );
    }

    user.sHeroTickets -= 1;

    const pool = resolveSTierHeroGachaPool();
    const unownedPool = pool.filter((fid) => !user.ownedFighters.includes(fid));

    let rolledFighterId: FighterId;
    let wasDuplicate = false;
    let bonusGold = 0;
    let bonusDiamonds = 0;

    if (unownedPool.length > 0) {
      rolledFighterId = unownedPool[crypto.randomInt(0, unownedPool.length)];
      user.ownedFighters.push(rolledFighterId);
      addUserBounty(user, HERO_UNLOCK_BOUNTY_BONUS);
      grantAccountXpAndLevelUpBounty(user, HERO_UNLOCK_ACCOUNT_XP);
      user.updatedAt = new Date().toISOString();
    } else {
      rolledFighterId = pool[crypto.randomInt(0, pool.length)];
      wasDuplicate = true;
      bonusGold = 8_500;
      bonusDiamonds = 45;
      recordLedgerAndMutate(db, user, {
        goldDelta: bonusGold,
        diamondsDelta: bonusDiamonds,
        reason: `S_HERO_GACHA_DUPLICATE:${rolledFighterId}`,
        idempotencyKey: `s_roll_dup_${uid}_${crypto.randomUUID().slice(0, 10)}`,
      });
    }

    return {
      rolledFighterId,
      fighterName: FIGHTER_CATALOG[rolledFighterId]?.commercialName ?? rolledFighterId,
      wasDuplicate,
      bonusGold,
      bonusDiamonds,
      profile: serializeClientProfile(user),
    };
  });
}

export async function claimAdReward(
  uid: string,
  placement: 'DOUBLE_MATCH_GOLD' | 'DAILY_PIRATE_WHEEL'
) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');

    if (placement === 'DOUBLE_MATCH_GOLD') {
      if (!user.pendingDoubleGoldMatchId || !user.pendingDoubleGoldAmount) {
        throw new Error('Không có phần thưởng trận đấu chờ nhân đôi.');
      }
      const bonus = user.pendingDoubleGoldAmount;
      const matchId = user.pendingDoubleGoldMatchId;
      user.pendingDoubleGoldMatchId = undefined;
      user.pendingDoubleGoldAmount = 0;

      recordLedgerAndMutate(db, user, {
        goldDelta: bonus,
        reason: `AD_DOUBLE_GOLD:${matchId}`,
        idempotencyKey: `ad_2x_${uid}_${matchId}`,
      });
      return {
        bonusGold: bonus,
        bonusDiamonds: 0,
        label: `+${bonus} Vàng (x2 Thưởng Trận)!`,
        profile: serializeClientProfile(user),
      };
    }

    const today = getUtcDayKey();
    if (wheelSpinsLeft(user, today) < 1) {
      throw new Error('Hôm nay bạn đã quay Vòng Quay Hải Tặc miễn phí rồi.');
    }
    const spin = user.lastDailyWheelDate === today ? (user.wheelSpinsUsed ?? 1) + 1 : 1;
    user.lastDailyWheelDate = today;
    user.wheelSpinsUsed = spin;

    const wheelPrizes = [
      { gold: 800, diamonds: 3, label: '800 Vàng + 3 Kim Cương' },
      { gold: 1_250, diamonds: 5, label: '1,250 Vàng + 5 Kim Cương' },
      { gold: 2_000, diamonds: 8, label: 'Độc Đắc: 2,000 Vàng + 8 Kim Cương!' },
    ];
    const roll = crypto.randomInt(0, wheelPrizes.length);
    const prize = wheelPrizes[roll];

    recordLedgerAndMutate(db, user, {
      goldDelta: prize.gold,
      diamondsDelta: prize.diamonds,
      reason: 'AD_DAILY_PIRATE_WHEEL',
      idempotencyKey: `ad_wheel_${uid}_${today}_${spin}`,
    });

    return {
      bonusGold: prize.gold,
      bonusDiamonds: prize.diamonds,
      label: prize.label,
      profile: serializeClientProfile(user),
    };
  });
}

// ==================== TOP-UP & PAYMENT ORDERS (PayPal / VietQR / Stripe + Sandbox) ====================

export async function createPaymentOrder(
  uid: string,
  packageId: string,
  provider: 'PAYPAL' | 'VIETQR' | 'STRIPE' | 'SANDBOX'
) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    if (isUnregisteredGuestAccount(user)) {
      throw new Error(
        'Vui lòng đăng nhập Google hoặc đăng ký tài khoản chính thức trước khi tạo đơn nạp Kim Cương!'
      );
    }
    if (isSyntheticTestOrBotAccount(user)) {
      throw new Error('Tài khoản thử nghiệm tự động không thể tạo đơn thanh toán thật.');
    }
    const pkg = TOPUP_PACKAGES.find((p) => p.id === packageId);
    if (!pkg) throw new Error('Gói nạp không tồn tại.');

    const orderId = `ord_${crypto.randomUUID().slice(0, 12)}`;
    const transferCode = `GLD${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const order: PaymentOrderRecord = {
      orderId,
      uid: user.uid,
      packageId: pkg.id,
      provider,
      amountVnd: pkg.priceVnd,
      amountUsd: pkg.priceUsd,
      status: 'PENDING',
      transferCode,
      createdAt: new Date().toISOString(),
    };
    db.orders[orderId] = order;

    return {
      order,
      pkg,
      vietQrInstructions: buildVietQrInstructions(pkg.priceVnd, transferCode),
      sandboxAvailable: process.env.DEV_SANDBOX_PAYMENTS === 'true',
    };
  });
}

export async function verifyOrReportVietQrOrder(
  uid: string,
  orderId: string,
  txRef?: string
) {
  const snapshot = liveOpsStore.getSnapshot();
  const existing = snapshot.orders[orderId];
  if (!existing || existing.uid !== uid || existing.provider !== 'VIETQR') {
    throw new Error('Không tìm thấy đơn chuyển khoản VietQR của bạn.');
  }

  if (existing.status === 'PAID') {
    const user = snapshot.users[uid];
    return {
      status: 'PAID' as const,
      order: existing,
      profile: user ? serializeClientProfile(user) : null,
      message: 'Đơn VietQR đã được xác nhận thanh toán thành công!',
    };
  }

  // If SEPAY_API_KEY is configured, poll MB Bank 0363688435 incoming transactions automatically!
  const sepayApiKey = process.env.SEPAY_API_KEY?.trim() ?? '';
  if (sepayApiKey.length > 8) {
    try {
      const res = await fetch(
        `https://my.sepay.vn/userapi/transactions/list?account_number=${encodeURIComponent(VIETQR_MB_CONFIG.accountNumber)}&limit=25`,
        {
          headers: {
            Authorization: `Bearer ${sepayApiKey}`,
            Accept: 'application/json',
          },
        }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          transactions?: Array<{
            id?: string | number;
            amount_in?: string | number;
            transaction_content?: string;
          }>;
        };
        const matched = (data.transactions ?? []).find((tx) => {
          const content = String(tx.transaction_content ?? '').toUpperCase();
          const amountIn = Number(tx.amount_in ?? 0);
          return content.includes(existing.transferCode.toUpperCase()) && amountIn >= existing.amountVnd;
        });
        if (matched) {
          const fulfilled = await fulfillPaymentOrder(
            existing.orderId,
            'WEBHOOK',
            `SEPAY_${matched.id ?? Date.now()}`
          );
          return {
            status: 'PAID' as const,
            order: fulfilled.order,
            profile: fulfilled.profile,
            firstTopUpHeroUnlocked: fulfilled.firstTopUpHeroUnlocked,
            message: 'Đã đối soát tự động giao dịch MB Bank thành công! Kim Cương / VIP đã được cộng!',
          };
        }
      }
    } catch (err) {
      console.warn('[VietQR] SePay polling check skipped:', err);
    }
  }

  return liveOpsStore.runAtomic((db) => {
    const ord = db.orders[orderId];
    if (!ord) throw new Error('Không tìm thấy đơn nạp.');
    ord.buyerReportedTransferAt = new Date().toISOString();
    if (txRef && txRef.trim()) {
      ord.externalTxRef = txRef.trim().slice(0, 48);
    }
    const user = db.users[uid];
    return {
      status: 'PENDING_VERIFICATION' as const,
      order: ord,
      profile: user ? serializeClientProfile(user) : null,
      message:
        'Hệ thống đã ghi nhận báo chuyển khoản MB Bank (0363688435 - HOANG MINH HAI) cho mã ' +
        ord.transferCode +
        '. Hệ thống sẽ tự động cộng Kim Cương ngay khi nhận biến động số dư!',
    };
  });
}

export async function fulfillVietQrWebhookTransfer(params: {
  content: string;
  amountVnd: number;
  externalTxId?: string;
}) {
  const code = extractVietQrOrderCode(params.content);
  if (!code) {
    throw new Error('Nội dung chuyển khoản không chứa mã đơn GLD hợp lệ.');
  }
  const snapshot = liveOpsStore.getSnapshot();
  const matchingOrder = Object.values(snapshot.orders).find(
    (o) => o.provider === 'VIETQR' && o.transferCode.toUpperCase() === code
  );
  if (!matchingOrder) {
    throw new Error(`Không tìm thấy đơn VietQR tương ứng với mã ${code}.`);
  }
  if (params.amountVnd < matchingOrder.amountVnd) {
    throw new Error(
      `Số tiền chuyển (${params.amountVnd}đ) thấp hơn mệnh giá gói (${matchingOrder.amountVnd}đ).`
    );
  }
  return fulfillPaymentOrder(matchingOrder.orderId, 'WEBHOOK', params.externalTxId);
}

export async function attachPayPalOrderMetadata(
  orderId: string,
  paypalOrderId: string
): Promise<PaymentOrderRecord | null> {
  return liveOpsStore.runAtomic((db) => {
    const order = db.orders[orderId];
    if (!order) return null;
    order.paypalOrderId = paypalOrderId;
    return order;
  });
}

export async function fulfillPaymentOrder(
  orderId: string,
  triggerSource: 'WEBHOOK' | 'PAYPAL' | 'SANDBOX',
  paypalCaptureId?: string
) {
  return liveOpsStore.runAtomic((db) => {
    const order = db.orders[orderId];
    if (!order) throw new Error('Không tìm thấy đơn thanh toán.');
    if (order.status === 'PAID') {
      const existingUser = db.users[order.uid];
      return {
        alreadyPaid: true,
        order,
        firstTopUpHeroUnlocked: null as 'luffy_post_ts' | null,
        profile: existingUser ? serializeClientProfile(existingUser) : null,
      };
    }

    if (paypalCaptureId && triggerSource !== 'SANDBOX') {
      const txIdemKey = `pay_tx:${triggerSource}:${paypalCaptureId.trim()}`;
      if (db.idempotencyKeys[txIdemKey]) {
        const existingUser = db.users[order.uid];
        return {
          alreadyPaid: true,
          order,
          firstTopUpHeroUnlocked: null as 'luffy_post_ts' | null,
          profile: existingUser ? serializeClientProfile(existingUser) : null,
        };
      }
      db.idempotencyKeys[txIdemKey] = Date.now();
    }

    if (triggerSource === 'SANDBOX' && process.env.DEV_SANDBOX_PAYMENTS !== 'true') {
      throw new Error('Chế độ thanh toán thử nghiệm (Sandbox) đang tắt trên máy chủ chính thức.');
    }

    const user = db.users[order.uid];
    if (!user) throw new Error('Không tìm thấy người nhận.');
    ensureUserRuneState(user);
    const pkg = TOPUP_PACKAGES.find((p) => p.id === order.packageId);
    if (!pkg) throw new Error('Gói nạp không hợp lệ.');

    order.status = 'PAID';
    order.paidAt = new Date().toISOString();
    if (paypalCaptureId) {
      order.paypalCaptureId = paypalCaptureId;
    }

    const isFirstTime = !user.firstTopUpPackagesUsed.includes(pkg.id);
    if (isFirstTime) {
      user.firstTopUpPackagesUsed.push(pkg.id);
    }

    // First Top-Up automatically unlocks Post-Timeskip Luffy ('luffy_post_ts') with Gear 4 (Tier 3) ready immediately!
    const postTsLuffyId = 'luffy_post_ts' as FighterId;
    let firstTopUpHeroUnlocked: 'luffy_post_ts' | null = null;
    if (!user.ownedFighters.includes(postTsLuffyId)) {
      user.ownedFighters.push(postTsLuffyId);
      const baseLoadout =
        'luffy_post_ts' in FIGHTER_CATALOG && user.loadouts[postTsLuffyId]
          ? user.loadouts[postTsLuffyId]
          : createDefaultLoadout(postTsLuffyId);
      user.loadouts[postTsLuffyId] = {
        ...baseLoadout,
        unlockedMaxAwakenTier: Math.max(3, baseLoadout.unlockedMaxAwakenTier ?? 1),
      };
      firstTopUpHeroUnlocked = 'luffy_post_ts';
    } else if (!user.loadouts[postTsLuffyId]) {
      user.loadouts[postTsLuffyId] = {
        ...createDefaultLoadout(postTsLuffyId),
        unlockedMaxAwakenTier: 3,
      };
    }

    if (pkg.kind === 'VIP_MONTHLY') {
      const baseTime = Math.max(Date.now(), user.vipExpiresAtMs);
      user.vipExpiresAtMs = baseTime + VIP_MONTHLY_CONFIG.durationDays * 86_400_000;
      if (!user.ownedCosmetics.includes(VIP_MONTHLY_CONFIG.grantedFrameId)) {
        user.ownedCosmetics.push(VIP_MONTHLY_CONFIG.grantedFrameId);
      }
      user.posterFrameId = VIP_MONTHLY_CONFIG.grantedFrameId;
      if (!user.avatarFrameId || user.avatarFrameId === 'avatar_frame_starter') {
        user.avatarFrameId = 'avatar_frame_emperor_gold';
      }
      if (!user.profileBannerTheme || user.profileBannerTheme === 'banner_east_blue') {
        user.profileBannerTheme = 'banner_emperor_gold';
      }
      recordLedgerAndMutate(db, user, {
        diamondsDelta: VIP_MONTHLY_CONFIG.instantDiamonds,
        reason: `TOPUP_VIP_MONTHLY:${order.orderId}`,
        idempotencyKey: `pay_${order.orderId}`,
      });
    } else {
      const totalDiamonds =
        pkg.diamonds + (isFirstTime ? pkg.bonusDiamondsFirstTime : 0);
      recordLedgerAndMutate(db, user, {
        diamondsDelta: totalDiamonds,
        reason: `TOPUP_DIAMONDS:${pkg.id}:${order.orderId}`,
        idempotencyKey: `pay_${order.orderId}`,
      });
    }

    return {
      alreadyPaid: false,
      order,
      firstTopUpHeroUnlocked,
      profile: serializeClientProfile(user),
    };
  });
}

// ==================== AUTHORITATIVE MATCH SETTLEMENT ====================

export async function settleMatchForPlayer(opts: {
  matchId: string;
  roomCode: string;
  uid: string;
  mode: OnlineQueueMode;
  didWin: boolean;
  opponentBounty: number;
  damageDealt: number;
  maxCombo: number;
  durationSec?: number;
  isMvp?: boolean;
  isBossRaid?: boolean;
  lossMitigationFactor?: number;
  storyIslandIndex?: number;
  usedUltimate?: boolean;
  usedAwakening?: boolean;
  /** False for private rooms and matches with bots: they give gold and bounty but never move ranked stars. */
  ranked?: boolean;
  /** For the event of the week: the hero that was played, the length, and whether the queue made the match. */
  heroId?: FighterId;
  seconds?: number;
  online?: boolean;
}): Promise<MatchSettlementPayload | null> {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[opts.uid];
    if (!user) return null;

    syncUserPeriodicResets(user);
    ensureUserRuneState(user);

    const prevBounty = Math.max(MIN_BOUNTY_ELO, Math.round(user.bountyElo || INITIAL_BOUNTY_ELO));
    const isRankedQueue =
      opts.mode === 'RANKED_1V1' ||
      opts.mode === 'TREASURE_RUSH_2V2' ||
      opts.mode === 'RANKED_3V3' ||
      (opts.mode as string) === 'RANKED_TAG_3V3';
    const countsForRank = opts.ranked ?? isRankedQueue;
    const isBossRaidMatch =
      Boolean(opts.isBossRaid) || (opts.mode === 'COOP_BOSS_RAID' && opts.roomCode !== 'SOLO');

    const baseGold = opts.didWin ? 360 : 180;
    const vipStatus = resolvePlayerVipStatus(user);
    const vipActive = isUserVipActive(user) || vipStatus.vipLevel >= 1;
    const goldBoostRatio = Math.max(
      vipStatus.goldBoostPct / 100,
      isUserVipActive(user) ? VIP_MONTHLY_CONFIG.matchGoldBonusMultiplier - 1 : 0
    );
    const vipBonusGold = vipActive ? Math.round(baseGold * goldBoostRatio) : 0;
    const mvpBonusGold = opts.isMvp ? Math.round(baseGold * 0.25) : 0;
    const weekendGold = opts.online && treasureWeekend().on ? baseGold : 0;
    const totalGold = baseGold + vipBonusGold + mvpBonusGold + weekendGold;
    const passXpEarned = opts.didWin ? 140 : 85;

    if (opts.didWin) {
      user.winStreak = (user.winStreak || 0) + 1;
      user.wins += 1;
      if (countsForRank) {
        user.rankedWins = (user.rankedWins ?? 0) + 1;
      }
      if (isBossRaidMatch) {
        user.bossClears = (user.bossClears ?? 0) + 1;
      }
    } else {
      user.winStreak = 0;
      user.losses += 1;
    }

    // Stat-scaled POSITIVE +Beri reward on EVERY completed Ranked / Online / Arena match!
    const statReward = calculateRankedStatBountyReward({
      didWin: opts.didWin,
      damageDealt: opts.damageDealt,
      maxCombo: opts.maxCombo,
      durationSec: opts.durationSec,
      isMvp: opts.isMvp,
      winStreak: user.winStreak,
      mode: opts.mode,
      playerBounty: prevBounty,
      opponentBounty: opts.opponentBounty,
      vipBountyBoostPct: vipStatus.bountyBoostPct,
    });

    const validIsland =
      typeof opts.storyIslandIndex === 'number'
        ? getStoryIslandConquestReward(opts.storyIslandIndex)
        : null;
    const isFirstStoryClear =
      Boolean(validIsland && opts.didWin) &&
      !(user.clearedStoryIslands ?? []).includes(validIsland!.islandIndex);

    if (validIsland && opts.didWin) {
      if (!Array.isArray(user.clearedStoryIslands)) {
        user.clearedStoryIslands = [];
      }
      if (!user.clearedStoryIslands.includes(validIsland.islandIndex)) {
        user.clearedStoryIslands.push(validIsland.islandIndex);
        user.clearedStoryIslands.sort((a, b) => a - b);
      }
    }

    const infamy = calculateMatchInfamyBonus({
      didWin: opts.didWin,
      isRanked: isRankedQueue,
      winStreak: user.winStreak,
      maxCombo: opts.maxCombo,
      usedUltimate: opts.usedUltimate ?? (opts.didWin && opts.damageDealt >= 900),
      usedAwakening: opts.usedAwakening ?? opts.damageDealt >= 1_200,
      defeatedHigherBounty: opts.didWin && opts.opponentBounty > prevBounty,
      isBossRaid: isBossRaidMatch,
      isStoryClear: Boolean(validIsland && opts.didWin),
      storyIslandIndex: validIsland?.islandIndex,
      isFirstStoryClear,
      baseMatchBounty: statReward.totalBountyGain,
    });

    const specialConquestBounty = infamy.breakdown
      .filter(
        (b) =>
          b.id === 'boss_raid_conquest' ||
          b.id === 'story_island_first_clear' ||
          b.id === 'story_island_clear'
      )
      .reduce((sum, b) => sum + b.bountyBonus, 0);

    let rankedRpDelta: number | undefined;
    let newRankedRp: number | undefined;
    let rankPromoBounty = 0;
    let rankPromoXp = 0;

    if (countsForRank) {
      user.rankedRp = normalizeRankedRp(user.rankedRp);
      const rkMode = opts.mode as RankedQueueMode;
      const prevRp = user.rankedRp[rkMode];
      const rkOutcome = applyRankedMatchOutcome(prevRp, {
        didWin: opts.didWin,
        winStreak: user.winStreak,
        isMvp: opts.isMvp,
        damageDealt: opts.damageDealt,
        mode: rkMode,
      });
      user.rankedRp[rkMode] = rkOutcome.newRp;
      noteRankedMatch(user);
      rankedRpDelta = rkOutcome.delta;
      newRankedRp = rkOutcome.newRp;

      const promo = getRankPromotionBountyBonus(prevRp, rkOutcome.newRp);
      rankPromoBounty = promo.bountyBonus;
      rankPromoXp = promo.accountXpBonus;
    }

    const preLevelBounty = Math.max(
      MIN_BOUNTY_ELO,
      Math.round(
        prevBounty + statReward.totalBountyGain + specialConquestBounty + rankPromoBounty
      )
    );
    user.bountyElo = preLevelBounty;
    user.highestBounty = Math.max(user.highestBounty || 0, user.bountyElo);

    grantAccountXpAndLevelUpBounty(user, infamy.accountXpGain + rankPromoXp);
    user.highestBounty = Math.max(user.highestBounty || 0, user.bountyElo);
    user.rankTier = calculateBountyRankTier(user.bountyElo);
    liveOpsStore.invalidateLeaderboard();

    const bountyDelta = Math.max(statReward.totalBountyGain, user.bountyElo - prevBounty);

    user.matchesPlayed += 1;
    user.passXp += passXpEarned;
    user.pendingDoubleGoldMatchId = opts.matchId;
    user.pendingDoubleGoldAmount = totalGold;

    recordLedgerAndMutate(db, user, {
      goldDelta: totalGold,
      reason: `MATCH_REWARD:${opts.mode}:${opts.matchId}`,
      idempotencyKey: `match_${opts.matchId}_${user.uid}`,
    });

    // Update Daily & Weekly Quests automatically (O(1) template map lookup)!
    const bumpQuest = (qid: string, delta: number) => {
      const q = user.quests[qid];
      const tpl = QUEST_TEMPLATE_BY_ID.get(qid);
      if (q && tpl && !q.claimed) {
        q.progress = Math.min(tpl.target, q.progress + delta);
      }
    };
    const sea = earnShells(user, {
      online: Boolean(opts.online),
      mode: opts.mode,
      heroId: opts.heroId,
      won: opts.didWin,
      seconds: opts.seconds ?? 0,
    });
    bumpQuest('dq_play_1', 1);
    if (opts.didWin) bumpQuest('dq_win_1', 1);
    if (opts.maxCombo >= 15) bumpQuest('dq_combo_15', opts.maxCombo);
    bumpQuest('dq_damage_2500', Math.max(0, Math.round(opts.damageDealt)));
    bumpQuest('wq_matches_5', 1);
    if (opts.mode === 'COOP_BOSS_RAID' || opts.mode === 'TREASURE_RUSH_2V2') {
      bumpQuest('wq_boss_or_rush_2', 1);
    }

    // Anti-clone Referral Qualification: Invitee completes 3 matches -> unlocks Inviter reward!
    if (
      user.referredByUid &&
      !user.referralQualified &&
      user.matchesPlayed >= REFERRAL_CONFIG.matchesRequiredToQualify
    ) {
      user.referralQualified = true;
      const inviter = db.users[user.referredByUid];
      if (inviter && inviter.ipHash !== user.ipHash) {
        inviter.qualifiedInviteesCount += 1;
        recordLedgerAndMutate(db, inviter, {
          goldDelta: REFERRAL_CONFIG.inviterPerQualifiedGold,
          diamondsDelta: REFERRAL_CONFIG.inviterPerQualifiedDiamonds,
          reason: `REFERRAL_QUALIFIED:${user.uid}`,
          idempotencyKey: `ref_qual_${inviter.uid}_${user.uid}`,
        });
      }
    }

    return {
      matchId: opts.matchId,
      roomCode: opts.roomCode,
      mode: opts.mode,
      didWin: opts.didWin,
      mvpUid: opts.isMvp ? user.uid : undefined,
      goldEarned: totalGold,
      vipBonusGold,
      mvpBonusGold,
      weekendGold,
      sea: user.isGuest ? undefined : sea,
      passXpEarned,
      bountyDelta,
      newBountyElo: user.bountyElo,
      newRankTier: user.rankTier,
      rankedRpDelta,
      newRankedRp,
      canDoubleGoldViaAd: true,
      performanceScore: statReward.performanceScore,
      performanceGrade: statReward.performanceGrade,
      statBountyBreakdown: {
        damageBounty: statReward.damageBounty,
        comboBounty: statReward.comboBounty,
        dominanceBounty: statReward.dominanceBounty + specialConquestBounty,
        streakBounty: statReward.streakBounty,
        rankPromotionBounty: rankPromoBounty,
      },
    };
  });
}

export function getTop100Leaderboard() {
  return liveOpsStore.getCachedLeaderboard(100);
}
