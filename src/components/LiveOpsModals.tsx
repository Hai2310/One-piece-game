import { MixedPackShop } from './MouseComboPanel';
import { HeroGems } from './HeroGems';
import { eventGiftsReady } from './events/ready';
import { comboSteps, fillKeys } from '../game/GameSettings';
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  Anchor,
  Award,
  BookOpen,
  Calendar,
  Check,
  Coins,
  Compass,
  Copy,
  CreditCard,
  Crown,
  Eye,
  Flame,
  Gem,
  Gift,
  Lock,
  Percent,
  Play,
  QrCode,
  RefreshCw,
  RotateCw,
  Shield,
  Sparkles,
  Swords,
  Target,
  Ticket,
  TrendingUp,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { CoinMark, GemMark } from './CurrencyVisuals';
import { RosterShelf } from './heroes/RosterShelf';
import { EventDoors, EventHarbor } from './events/EventHarbor';
import { BountyRoad } from './events/BountyRoad';
import { HeroSpin } from './events/HeroSpin';
import { WeeklyDeals } from './events/WeeklyDeals';
import { GROWTH_FUND_PACK } from '../../shared/bountyRoad';
import { pay, payHeroGems } from '../network/shopPrice';
import {
  ACTIVITY_CHEST_THRESHOLDS,
  ADVANCED_OBSERVATION_HAKI_DIAMOND_PRICE,
  ADVANCED_OBSERVATION_HAKI_GOLD_PRICE,
  ADVANCED_OBSERVATION_HAKI_ITEM_ID,
  ALL_FIGHTER_IDS,
  BOUNTY_PASS_CONFIG,
  BOUNTY_PASS_TIERS,
  COSMETIC_ITEMS,
  EXCITEMENT_TIER_ORDER,
  FIGHTER_CATALOG,
  QUEST_TEMPLATES,
  REFERRAL_CONFIG,
  RUNE_CATALOG,
  RUNE_MAX_LEVEL,
  SEVEN_DAY_LOGIN_REWARDS,
  SKILL_SCROLL_CATALOG,
  SKILL_VARIANTS,
  SKIN_CATALOG,
  THIRTY_DAY_LOGIN_REWARDS,
  TOPUP_PACKAGES,
  VIP_MONTHLY_CONFIG,
  VIP_TIERS_CATALOG,
  MAX_VIP_LEVEL,
  getAwakenTierUnlockCost,
  getRuneById,
  getRuneLevelMultiplier,
  getRuneUpgradeCost,
  getSkinsForFighter,
  isAdvancedObservationHakiOwned,
  normalizeRuneSlots,
  resolvePlayerVipStatus,
  type ExcitementTier,
  type FighterId,
  type LoginDayReward,
  type RuneColor,
  type ScrollSlot,
  type CosmeticItemEntry,
} from '../../shared/economyCatalog';
import {
  COMBO_TECHNIQUE_CATALOG,
  CUSTOM_SKILL_CATALOG,
  type CustomSkillSpec,
} from '../../shared/customSkillsCatalog';
import {
  LUFFY_ROSTER_FORM_CARDS,
  isRosterFormCardUnlocked,
} from '../../shared/masteryAndFormsCatalog';
import {
  INITIAL_BOUNTY_ELO,
  formatBountyCompact,
} from '../../shared/combatConstants';
import {
  EXTENDED_DAILY_WEEKLY_QUESTS,
  GRAND_LINE_LIVE_EVENTS,
  RANKED_BOUNTY_QUESTS,
  computeEventTierProgress,
  computeExtendedQuestProgress,
  countClaimableEventsAndQuests,
  type ExtendedQuestDefinition,
  type ExtendedQuestPeriod,
  type QuestActionRouteTarget,
} from '../../shared/eventsAndQuestsCatalog';
import {
  liveOpsClient,
  readStoredGuestClaimedMilestones,
  type ClientUserProfile,
  type CreatedPaymentOrderResponse,
  type CreatedPayPalOrderResponse,
} from '../network/LiveOpsClient';
import { dispatchOpenAccountProgression } from '../network/progressionApi';
import { CharacterPortrait, getCharacterPortraitSrc } from './FighterEmblem';
import { LeaderboardPanel } from './LeaderboardPanel';
import { SkillPicture } from './SkillIcon';
import { shopSkillArt } from '../game/skillArt';
import { VipBadgeArtwork } from './GameItemArtwork';
import { SkinVisualThumbnail } from './SkinVisualThumbnail';
import { getAppLanguage, useI18n } from '../i18n';
import {
  getLocalizedFighterArchetype,
  getLocalizedFighterEpithet,
  getLocalizedFighterName,
  getLocalizedRuneName,
  getLocalizedServerNotice,
  getLocalizedSkillName,
  getLocalizedSkinArcLabel,
  getLocalizedSkinName,
  getShortSkinName,
  type CatalogLang,
  getCallName,
  isYoungerEdition,
} from '../i18n/catalogLocalization';
import {
  DiamondChestArt,
  ShopPackageArtwork,
  TopUpCheckoutModal,
  getTopUpPackageTheme,
  type PayPalPublicConfigExtended,
} from './TopUpCheckoutModal';
import { toast } from 'sonner';
import { fireJackpotConfetti, firePirateCelebration } from '../utils/celebrationFx';

export type ActiveLiveOpsModal =
  | null
  | 'ROSTER'
  | 'SHOP_VIP'
  | 'BOUNTY_PASS'
  | 'QUESTS_LOGIN'
  | 'LEADERBOARD';

type ShopTabId =
  | 'TOPUP'
  | 'SKINS'
  | 'VIP_CENTER'
  | 'RUNES'
  | 'SCROLLS'
  | 'FLASH_EVENTS'
  | 'COSMETICS'
  | 'WHEEL';

type ScrollSubTabId = 'ALL' | 'CUSTOM_SKILL' | 'SKILL_SCROLL' | 'COMBO_TECH';

export type QuestTabId = 'EVENTS' | 'SPIN' | 'BOUNTY_ROAD' | 'QUESTS' | 'LOGIN7' | 'REFERRAL';

type VipTierNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

const BASE_STARTING_BOUNTY = INITIAL_BOUNTY_ELO;

// ==================== MUTUAL INVITE EVENTS, S-HERO GACHA & ROSTER FORM CARDS ====================

type ExtendedClientProfile = ClientUserProfile & {
  sHeroTickets?: number;
  claimedInviteEventIds?: string[];
  masteryLevels?: Record<string, number>;
  mutualInviteCount?: number;
  appliedFriendCodes?: string[];
};

interface RollRandomSHeroResponse {
  rolledFighterId: FighterId;
  fighterName: string;
  wasDuplicate: boolean;
  bonusGold: number;
  bonusDiamonds: number;
  profile: ClientUserProfile;
}

interface ReferralActionResponse {
  profile?: ClientUserProfile;
  message?: string;
  ticketsGranted?: number;
  bonusGold?: number;
  bonusDiamonds?: number;
}

interface ExtendedLiveOpsReferralApi {
  applyFriendReferralCode?: (
    code: string
  ) => Promise<ClientUserProfile | ReferralActionResponse>;
  claimInviteEvent?: (
    eventId: string
  ) => Promise<ClientUserProfile | ReferralActionResponse>;
  rollRandomSHero?: () => Promise<RollRandomSHeroResponse>;
}

function extractReturnedProfile(
  raw: ClientUserProfile | ReferralActionResponse | null | undefined
): { profile: ClientUserProfile | null; message?: string } {
  if (!raw || typeof raw !== 'object') {
    return { profile: liveOpsClient.getProfile() };
  }
  if ('uid' in raw && typeof raw.uid === 'string') {
    return { profile: raw };
  }
  const wrapped = raw as ReferralActionResponse;
  return {
    profile: wrapped.profile ?? liveOpsClient.getProfile(),
    message:
      typeof wrapped.message === 'string'
        ? getLocalizedServerNotice(wrapped.message, getAppLanguage())
        : undefined,
  };
}

async function applyFriendReferralCodeSafe(
  rawCode: string,
  lang: CatalogLang = 'vi'
): Promise<{ profile: ClientUserProfile | null; message?: string }> {
  const cleanCode = rawCode.trim().toUpperCase();
  if (!cleanCode) {
    throw new Error(
      lang === 'en'
        ? 'Please enter a nakama invite code or community code NAKAMA.'
        : 'Vui lòng nhập mã mời của đồng đội hoặc mã cộng đồng NAKAMA.'
    );
  }
  const api = liveOpsClient as unknown as ExtendedLiveOpsReferralApi;
  if (typeof api.applyFriendReferralCode === 'function') {
    const res = await api.applyFriendReferralCode.call(liveOpsClient, cleanCode);
    return extractReturnedProfile(res);
  }
  const resp = await fetch('/api/referral/apply-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ code: cleanCode, referralCode: cleanCode }),
  });
  const payload = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  if (!resp.ok) {
    throw new Error(
      typeof payload.error === 'string'
        ? getLocalizedServerNotice(payload.error, lang)
        : lang === 'en'
          ? 'Could not verify nakama invite code right now.'
          : 'Không thể xác nhận mã đồng đội lúc này.'
    );
  }
  const refreshed = await liveOpsClient.refreshProfile().catch(() => null);
  return {
    profile: (payload.profile as ClientUserProfile | undefined) ?? refreshed,
    message: typeof payload.message === 'string' ? getLocalizedServerNotice(payload.message, lang) : undefined,
  };
}

async function claimInviteEventSafe(
  eventId: string,
  lang: CatalogLang = 'vi'
): Promise<{ profile: ClientUserProfile | null; message?: string }> {
  const api = liveOpsClient as unknown as ExtendedLiveOpsReferralApi;
  if (typeof api.claimInviteEvent === 'function') {
    const res = await api.claimInviteEvent.call(liveOpsClient, eventId);
    return extractReturnedProfile(res);
  }
  const resp = await fetch('/api/referral/claim-event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ eventId }),
  });
  const payload = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  if (!resp.ok) {
    throw new Error(
      typeof payload.error === 'string'
        ? getLocalizedServerNotice(payload.error, lang)
        : lang === 'en'
          ? 'Not eligible to claim this Alliance milestone yet.'
          : 'Chưa đủ điều kiện nhận mốc Liên Minh.'
    );
  }
  const refreshed = await liveOpsClient.refreshProfile().catch(() => null);
  return {
    profile: (payload.profile as ClientUserProfile | undefined) ?? refreshed,
    message: typeof payload.message === 'string' ? getLocalizedServerNotice(payload.message, lang) : undefined,
  };
}

async function rollRandomSHeroSafe(lang: CatalogLang = 'vi'): Promise<RollRandomSHeroResponse> {
  const api = liveOpsClient as unknown as ExtendedLiveOpsReferralApi;
  if (typeof api.rollRandomSHero === 'function') {
    return api.rollRandomSHero.call(liveOpsClient);
  }
  const resp = await fetch('/api/referral/roll-s-hero', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({}),
  });
  const payload = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  if (!resp.ok) {
    throw new Error(
      typeof payload.error === 'string'
        ? getLocalizedServerNotice(payload.error, lang)
        : lang === 'en'
          ? 'Could not summon an S-Tier Hero right now.'
          : 'Không thể quay Tướng Hạng S lúc này.'
    );
  }
  const refreshed = await liveOpsClient.refreshProfile().catch(() => null);
  const rolledFighterId =
    typeof payload.rolledFighterId === 'string' && FIGHTER_CATALOG[payload.rolledFighterId as FighterId]
      ? (payload.rolledFighterId as FighterId)
      : 'zoro';
  return {
    rolledFighterId,
    fighterName:
      lang === 'en'
        ? getLocalizedFighterName(rolledFighterId, 'en')
        : typeof payload.fighterName === 'string'
          ? payload.fighterName
          : FIGHTER_CATALOG[rolledFighterId].commercialName,
    wasDuplicate: Boolean(payload.wasDuplicate),
    bonusGold: Number(payload.bonusGold ?? 0),
    bonusDiamonds: Number(payload.bonusDiamonds ?? 0),
    profile:
      (payload.profile as ClientUserProfile | undefined) ??
      refreshed ??
      (liveOpsClient.getProfile() as ClientUserProfile),
  };
}

interface MutualInviteMilestoneDef {
  id: 'inv_friend_1' | 'inv_friend_2' | 'inv_friend_3' | 'inv_friend_5';
  count: number;
  title: string;
  titleEn: string;
  subtitle: string;
  subtitleEn: string;
  tickets: number;
  gold: number;
  diamonds: number;
  accentHex: string;
}

const MUTUAL_INVITE_EVENTS: readonly MutualInviteMilestoneDef[] = [
  {
    id: 'inv_friend_1',
    count: 1,
    title: 'Mốc 1 Đồng Đội',
    titleEn: '1 Nakama Milestone',
    subtitle: 'Kết giao chiến hữu đầu tiên',
    subtitleEn: 'Recruit your first battle ally',
    tickets: 1,
    gold: 1_000,
    diamonds: 12,
    accentHex: '#38bdf8',
  },
  {
    id: 'inv_friend_2',
    count: 2,
    title: 'Mốc 2 Đồng Đội',
    titleEn: '2 Nakama Milestone',
    subtitle: 'Song kiếm hợp bích Đại Hải Trình',
    subtitleEn: 'Twin blades across the Grand Line',
    tickets: 1,
    gold: 1_800,
    diamonds: 20,
    accentHex: '#10b981',
  },
  {
    id: 'inv_friend_3',
    count: 3,
    title: 'Mốc 3 Đồng Đội',
    titleEn: '3 Nakama Milestone',
    subtitle: 'Bộ ba Siêu Tân Tinh đột phá',
    subtitleEn: 'Supernova Trio breakthrough',
    tickets: 1,
    gold: 2_800,
    diamonds: 30,
    accentHex: '#a855f7',
  },
  {
    id: 'inv_friend_5',
    count: 5,
    title: 'Mốc 5 Đồng Đội',
    titleEn: '5 Nakama Milestone',
    subtitle: 'Đại Liên Minh Hải Tặc Hạng S',
    subtitleEn: 'Grand S-Tier Pirate Alliance',
    tickets: 2,
    gold: 5_000,
    diamonds: 50,
    accentHex: '#fbbf24',
  },
] as const;

const CANONICAL_S_HERO_POOL_IDS: readonly FighterId[] = [
  'zoro',
  'law_surgeon',
  'boa_empress',
  'jinbe_tide',
] as const;

// ==================== 12-TIER ONE PIECE VIP CATALOG (VIP 1 -> VIP 12) ====================

interface VipTierDefinition {
  tier: VipTierNumber;
  shortLabel: string;
  title: string;
  titleEn: string;
  epithet: string;
  epithetEn: string;
  requiredPoints: number;
  accentHex: string;
  glowClass: string;
  recommendedPackId: string;
  perksVi: readonly string[];
  perksEn: readonly string[];
  perks: {
    dailyFreeGold: number;
    dailyFreeDiamonds: number;
    bountyGrindBoostPct: number;
    matchGoldBonusPct: number;
    shopDiscountPct: number;
    extraWheelSpins: number;
    auraFrameName: string;
    auraFrameNameEn: string;
  };
}

const VIP_TIERS_DATA: readonly VipTierDefinition[] = [
  {
    tier: 1,
    shortLabel: 'VIP 1',
    title: 'VIP 1 · Tân Tinh',
    titleEn: 'VIP 1 · Rising Rookie',
    epithet: 'Tân Tinh Ra Khơi · Mở Khóa Tiếp Tế Hàng Ngày',
    epithetEn: 'East Blue Rising Star · Core Daily Supply Unlocked',
    requiredPoints: 100,
    accentHex: '#38bdf8',
    glowClass: 'from-sky-500/25 via-cyan-500/10 to-slate-950',
    recommendedPackId: 'pack_diamonds_120',
    perksVi: VIP_TIERS_CATALOG[1].perksVi,
    perksEn: VIP_TIERS_CATALOG[1].perksEn,
    perks: {
      dailyFreeGold: 500,
      dailyFreeDiamonds: 8,
      bountyGrindBoostPct: 10,
      matchGoldBonusPct: 15,
      shopDiscountPct: 5,
      extraWheelSpins: 1,
      auraFrameName: 'Huy Hiệu Tân Tinh',
      auraFrameNameEn: 'Rising Rookie Emblem',
    },
  },
  {
    tier: 2,
    shortLabel: 'VIP 2',
    title: 'VIP 2 · Siêu Tân Tinh',
    titleEn: 'VIP 2 · Supernova',
    epithet: 'Thế Hệ Tồi Tệ Sabaody · Khung Truy Nã Hoàng Kim',
    epithetEn: 'Sabaody Worst Generation · 24K Gold Wanted Frame',
    requiredPoints: 300,
    accentHex: '#22d3ee',
    glowClass: 'from-cyan-500/25 via-teal-500/10 to-slate-950',
    recommendedPackId: 'pack_vip_monthly',
    perksVi: VIP_TIERS_CATALOG[2].perksVi,
    perksEn: VIP_TIERS_CATALOG[2].perksEn,
    perks: {
      dailyFreeGold: 900,
      dailyFreeDiamonds: 15,
      bountyGrindBoostPct: 20,
      matchGoldBonusPct: 30,
      shopDiscountPct: 8,
      extraWheelSpins: 2,
      auraFrameName: 'Khung Truy Nã Hoàng Kim',
      auraFrameNameEn: 'Imperial 24K Wanted Frame',
    },
  },
  {
    tier: 3,
    shortLabel: 'VIP 3',
    title: 'VIP 3 · Thất Vũ Hải',
    titleEn: 'VIP 3 · Warlord',
    epithet: 'Lãnh Chúa Đại Hải Trình · Giảm 12% Toàn Cửa Hàng',
    epithetEn: 'Grand Line Warlord · 12% Off The Whole Shop',
    requiredPoints: 700,
    accentHex: '#a855f7',
    glowClass: 'from-purple-500/25 via-fuchsia-500/10 to-slate-950',
    recommendedPackId: 'pack_diamonds_680',
    perksVi: VIP_TIERS_CATALOG[3].perksVi,
    perksEn: VIP_TIERS_CATALOG[3].perksEn,
    perks: {
      dailyFreeGold: 1_500,
      dailyFreeDiamonds: 25,
      bountyGrindBoostPct: 30,
      matchGoldBonusPct: 45,
      shopDiscountPct: 12,
      extraWheelSpins: 2,
      auraFrameName: 'Ấn Thất Vũ Hải',
      auraFrameNameEn: 'Warlord Violet Crest',
    },
  },
  {
    tier: 4,
    shortLabel: 'VIP 4',
    title: 'VIP 4 · Tư Lệnh Hoàng Đế',
    titleEn: 'VIP 4 · Yonko Commander',
    epithet: 'Cánh Tay Phải Hoàng Đế · Hào Quang Hỏa Diệm 3D',
    epithetEn: 'Right Hand of the Emperor · Blazing 3D Aura',
    requiredPoints: 1_400,
    accentHex: '#f97316',
    glowClass: 'from-orange-500/25 via-amber-500/10 to-slate-950',
    recommendedPackId: 'pack_diamonds_1980',
    perksVi: VIP_TIERS_CATALOG[4].perksVi,
    perksEn: VIP_TIERS_CATALOG[4].perksEn,
    perks: {
      dailyFreeGold: 2_400,
      dailyFreeDiamonds: 40,
      bountyGrindBoostPct: 42,
      matchGoldBonusPct: 60,
      shopDiscountPct: 15,
      extraWheelSpins: 3,
      auraFrameName: 'Hào Quang Tư Lệnh Lửa',
      auraFrameNameEn: 'Blazing Commander Aura',
    },
  },
  {
    tier: 5,
    shortLabel: 'VIP 5',
    title: 'VIP 5 · Đô Đốc Hải Quân',
    titleEn: 'VIP 5 · Marine Admiral',
    epithet: 'Công Lý Tuyệt Đối · Chiến Lực Tổng Bộ Marineford',
    epithetEn: 'Absolute Justice · Marineford HQ Supremacy',
    requiredPoints: 2_600,
    accentHex: '#eab308',
    glowClass: 'from-yellow-400/25 via-sky-500/10 to-slate-950',
    recommendedPackId: 'pack_diamonds_1980',
    perksVi: VIP_TIERS_CATALOG[5].perksVi,
    perksEn: VIP_TIERS_CATALOG[5].perksEn,
    perks: {
      dailyFreeGold: 3_600,
      dailyFreeDiamonds: 60,
      bountyGrindBoostPct: 55,
      matchGoldBonusPct: 80,
      shopDiscountPct: 18,
      extraWheelSpins: 3,
      auraFrameName: 'Áo Choàng Công Lý Vàng',
      auraFrameNameEn: 'Golden Justice Mantle',
    },
  },
  {
    tier: 6,
    shortLabel: 'VIP 6',
    title: 'VIP 6 · Thủy Sư Đô Đốc',
    titleEn: 'VIP 6 · Fleet Admiral',
    epithet: 'Thống Soái Tổng Bộ Hải Quân · X2 Vàng Sau Trận',
    epithetEn: 'Supreme Fleet Commander · 2X Match Gold Bonus',
    requiredPoints: 4_200,
    accentHex: '#f59e0b',
    glowClass: 'from-amber-500/30 via-yellow-500/12 to-slate-950',
    recommendedPackId: 'pack_diamonds_6480',
    perksVi: VIP_TIERS_CATALOG[6].perksVi,
    perksEn: VIP_TIERS_CATALOG[6].perksEn,
    perks: {
      dailyFreeGold: 5_200,
      dailyFreeDiamonds: 85,
      bountyGrindBoostPct: 68,
      matchGoldBonusPct: 100,
      shopDiscountPct: 21,
      extraWheelSpins: 4,
      auraFrameName: 'Ấn Thủy Sư Đô Đốc',
      auraFrameNameEn: 'Fleet Admiral Seal',
    },
  },
  {
    tier: 7,
    shortLabel: 'VIP 7',
    title: 'VIP 7 · Ngũ Hoàng Tân Thế Giới',
    titleEn: 'VIP 7 · Fifth Emperor',
    epithet: 'Tân Hoàng Đế Trỗi Dậy · Hào Quang Ngọc Lục Bảo',
    epithetEn: 'Rising New World Sovereign · Emerald-Cyan Crown',
    requiredPoints: 6_500,
    accentHex: '#10b981',
    glowClass: 'from-emerald-500/30 via-teal-500/12 to-slate-950',
    recommendedPackId: 'pack_diamonds_6480',
    perksVi: VIP_TIERS_CATALOG[7].perksVi,
    perksEn: VIP_TIERS_CATALOG[7].perksEn,
    perks: {
      dailyFreeGold: 7_200,
      dailyFreeDiamonds: 115,
      bountyGrindBoostPct: 82,
      matchGoldBonusPct: 120,
      shopDiscountPct: 24,
      extraWheelSpins: 4,
      auraFrameName: 'Vương Miện Ngọc Lục Bảo',
      auraFrameNameEn: 'Emerald Sovereign Crown',
    },
  },
  {
    tier: 8,
    shortLabel: 'VIP 8',
    title: 'VIP 8 · Tứ Hoàng Bá Chủ',
    titleEn: 'VIP 8 · Supreme Yonko',
    epithet: 'Bá Chủ Tân Thế Giới · Sét Đỏ Haki Bá Vương Chẻ Trời',
    epithetEn: 'New World Hegemon · Sky-Splitting Crimson Haki',
    requiredPoints: 9_500,
    accentHex: '#ef4444',
    glowClass: 'from-red-500/32 via-amber-500/12 to-slate-950',
    recommendedPackId: 'pack_diamonds_6480',
    perksVi: VIP_TIERS_CATALOG[8].perksVi,
    perksEn: VIP_TIERS_CATALOG[8].perksEn,
    perks: {
      dailyFreeGold: 9_800,
      dailyFreeDiamonds: 150,
      bountyGrindBoostPct: 96,
      matchGoldBonusPct: 145,
      shopDiscountPct: 27,
      extraWheelSpins: 5,
      auraFrameName: 'Sét Hắc Hỏa Tứ Hoàng',
      auraFrameNameEn: 'Crimson Yonko Lightning',
    },
  },
  {
    tier: 9,
    shortLabel: 'VIP 9',
    title: 'VIP 9 · Huyền Thoại God Valley',
    titleEn: 'VIP 9 · God Valley Legend',
    epithet: 'Chiến Thần Thung Lũng Thần · Tinh Vân Thạch Anh Tím',
    epithetEn: 'Myth of God Valley · Amethyst Starlight Nebula',
    requiredPoints: 13_500,
    accentHex: '#c084fc',
    glowClass: 'from-purple-500/35 via-indigo-500/15 to-slate-950',
    recommendedPackId: 'pack_diamonds_6480',
    perksVi: VIP_TIERS_CATALOG[9].perksVi,
    perksEn: VIP_TIERS_CATALOG[9].perksEn,
    perks: {
      dailyFreeGold: 13_000,
      dailyFreeDiamonds: 195,
      bountyGrindBoostPct: 110,
      matchGoldBonusPct: 170,
      shopDiscountPct: 30,
      extraWheelSpins: 5,
      auraFrameName: 'Tinh Vân God Valley',
      auraFrameNameEn: 'God Valley Starlight',
    },
  },
  {
    tier: 10,
    shortLabel: 'VIP 10',
    title: 'VIP 10 · Vua Hải Tặc Laugh Tale',
    titleEn: 'VIP 10 · Pirate King of Laugh Tale',
    epithet: 'Chủ Nhân Kho Báu One Piece · Vương Miện Kim Cương Ngũ Sắc',
    epithetEn: 'Master of Laugh Tale · Diamond-Iridescent Crown',
    requiredPoints: 18_500,
    accentHex: '#67e8f9',
    glowClass: 'from-cyan-300/35 via-blue-500/15 to-slate-950',
    recommendedPackId: 'pack_diamonds_6480',
    perksVi: VIP_TIERS_CATALOG[10].perksVi,
    perksEn: VIP_TIERS_CATALOG[10].perksEn,
    perks: {
      dailyFreeGold: 16_800,
      dailyFreeDiamonds: 245,
      bountyGrindBoostPct: 125,
      matchGoldBonusPct: 195,
      shopDiscountPct: 33,
      extraWheelSpins: 6,
      auraFrameName: 'Vương Miện Kim Cương Laugh Tale',
      auraFrameNameEn: 'Laugh Tale Diamond Crown',
    },
  },
  {
    tier: 11,
    shortLabel: 'VIP 11',
    title: 'VIP 11 · Thần Mặt Trời Nika',
    titleEn: 'VIP 11 · Sun God Nika',
    epithet: 'Nhịp Trống Giải Phóng · Hào Quang Bạch Kim Mặt Trời',
    epithetEn: 'Drums of Liberation · Solar-White Nika Gold Halo',
    requiredPoints: 25_000,
    accentHex: '#fde047',
    glowClass: 'from-yellow-300/38 via-amber-400/16 to-slate-950',
    recommendedPackId: 'pack_diamonds_6480',
    perksVi: VIP_TIERS_CATALOG[11].perksVi,
    perksEn: VIP_TIERS_CATALOG[11].perksEn,
    perks: {
      dailyFreeGold: 21_500,
      dailyFreeDiamonds: 310,
      bountyGrindBoostPct: 140,
      matchGoldBonusPct: 220,
      shopDiscountPct: 36,
      extraWheelSpins: 7,
      auraFrameName: 'Mây Trắng Thần Mặt Trời Nika',
      auraFrameNameEn: 'Solar-White Nika Halo',
    },
  },
  {
    tier: 12,
    shortLabel: 'VIP 12',
    title: 'VIP 12 · Bá Vương Thế Giới Tối Thượng',
    titleEn: 'VIP 12 · Supreme World Sovereign',
    epithet: 'Đỉnh Cao Độc Tôn Toàn Máy Chủ · Ngai Vàng Hồng Ngọc Vũ Trụ',
    epithetEn: 'Server-Wide Pinnacle · Cosmic Ruby-Gold Sovereign Throne',
    requiredPoints: 34_000,
    accentHex: '#f43f5e',
    glowClass: 'from-rose-500/40 via-amber-500/20 to-slate-950',
    recommendedPackId: 'pack_diamonds_6480',
    perksVi: VIP_TIERS_CATALOG[12].perksVi,
    perksEn: VIP_TIERS_CATALOG[12].perksEn,
    perks: {
      dailyFreeGold: 28_000,
      dailyFreeDiamonds: 400,
      bountyGrindBoostPct: 160,
      matchGoldBonusPct: 250,
      shopDiscountPct: 40,
      extraWheelSpins: 8,
      auraFrameName: 'Ngai Vàng Bá Vương Hồng Ngọc',
      auraFrameNameEn: 'Cosmic Ruby-Gold Throne',
    },
  },
] as const;

/** What the monthly card really adds up to: the diamonds at once and the ones of every day. */
const MONTHLY_CARD_GEMS =
  VIP_MONTHLY_CONFIG.instantDiamonds + VIP_MONTHLY_CONFIG.dailyDiamonds * VIP_MONTHLY_CONFIG.durationDays;

const TOPUP_PACKAGE_EN: Record<string, { nameEn: string; badgeEn: string }> = {
  pack_vip_monthly: {
    nameEn: 'VIP Monthly Pass (30 Days · Instant VIP 2)',
    badgeEn: 'BEST VALUE · VIP 2 +25 GEMS/DAY',
  },
  pack_diamonds_120: {
    nameEn: 'Rookie First Top-Up Pack (Unlock VIP 1)',
    badgeEn: '2X FIRST TOP-UP · VIP 1',
  },
  pack_bounty_growth_fund: {
    nameEn: 'Bounty Growth Fund (3,520 Gems Over Time)',
    badgeEn: 'PAID OUT AT BOUNTY STEPS',
  },
  pack_diamonds_680: {
    nameEn: 'Supernova Gem Chest',
    badgeEn: '2X FIRST TOP-UP · BOUNTY PASS',
  },
  pack_diamonds_1980: {
    nameEn: 'Emperor Treasure Vault (Unlock VIP 4)',
    badgeEn: 'INSTANT VIP 4 · 2X FIRST TOP-UP',
  },
  pack_diamonds_6480: {
    nameEn: 'Laugh Tale Supreme Hoard (Unlock VIP 6)',
    badgeEn: 'MEGA 2X · PIRATE KING VIP',
  },
};

const BOUNTY_PASS_LABEL_EN: Record<string, string> = {
  'Hiệu ứng K.O. Sét Bá Vương': "Conqueror's Haki K.O. Finisher",
  'Khung Truy Nã Tứ Hoàng': 'Emperor Crimson Wanted Frame',
  'Skin Mythic Hoàng Kim Đế Vương': 'Mythic Golden Sovereign Skin',
};

const LOGIN_DAY_EN: Record<number, string> = {
  1: 'East Blue Departure (1,000,000 ฿)',
  2: 'Grand Line Resupply',
  3: 'Pirate Loot Chest',
  4: 'Skypiea Sky Island Treasure',
  5: 'Supernova Wanted Poster',
  6: 'Onigashima Battle Garb',
  7: 'Grand Weekly Jackpot!',
};

const QUEST_TITLE_EN: Record<string, string> = {
  dq_play_1: 'Complete 1 match in any mode (Ranked / Boss / 2v2 / AI)',
  dq_win_1: 'Win 1 match today (Boost your Bounty!)',
  dq_combo_15: 'Reach a 15+ Hit Combo in a match',
  dq_damage_2500: 'Deal 2,500 total damage to rivals / Bosses',
  wq_matches_5: 'Complete 5 battles this week',
  wq_boss_or_rush_2: 'Play 2 Emperor Boss Hunts or 2v2 Treasure Rush matches',
};

const REFERRAL_MILESTONE_EN: Record<number, string> = {
  1: '1 Qualified Nakama',
  3: '3 Nakama · Azure Cyber Flame Skin!',
  5: '5 Sailing Nakama',
  10: '10 Nakama · Grand Pirate Fleet!',
};

const PACK_VIP_POINTS: Record<string, number> = {
  pack_diamonds_120: 140,
  pack_vip_monthly: 350,
  pack_bounty_growth_fund: 620,
  pack_diamonds_680: 680,
  pack_diamonds_1980: 1_980,
  pack_diamonds_6480: 4_500,
};

function computePlayerVipProgress(profile: ClientUserProfile | null): {
  currentTier: 0 | VipTierNumber;
  vipPoints: number;
  nextTier: VipTierDefinition | null;
  currentMeta: VipTierDefinition | null;
  progressPct: number;
  isMonthlyActive: boolean;
} {
  if (!profile) {
    return {
      currentTier: 0,
      vipPoints: 0,
      nextTier: VIP_TIERS_DATA[0],
      currentMeta: null,
      progressPct: 0,
      isMonthlyActive: false,
    };
  }

  const extProfile = profile as ClientUserProfile & { vipPoints?: number };
  const resolved = resolvePlayerVipStatus({
    vipPoints: extProfile.vipPoints,
    vipActive: profile.vipActive,
    vipExpiresAtMs: profile.vipExpiresAtMs,
    isPremiumPass: profile.isPremiumPass,
    firstTopUpPackagesUsed: profile.firstTopUpPackagesUsed,
    ownedSkins: profile.ownedSkins,
    ownedFighters: profile.ownedFighters,
  });

  const clampedTier = Math.max(0, Math.min(MAX_VIP_LEVEL, resolved.vipLevel)) as 0 | VipTierNumber;
  const currentMeta =
    clampedTier > 0 ? (VIP_TIERS_DATA.find((t) => t.tier === clampedTier) ?? null) : null;
  const nextTier =
    clampedTier < MAX_VIP_LEVEL
      ? (VIP_TIERS_DATA.find((t) => t.tier === ((clampedTier + 1) as VipTierNumber)) ?? null)
      : null;

  const progressPct = nextTier
    ? Math.max(4, Math.min(100, Math.round(resolved.progressPct)))
    : 100;

  return {
    currentTier: clampedTier,
    vipPoints: resolved.vipPoints,
    nextTier,
    currentMeta,
    progressPct,
    isMonthlyActive: resolved.subscriptionActive,
  };
}

// ==================== INLINE VISUAL GAME ARTWORK SVGs (100% SELF-CONTAINED) ====================

const FacetedRuneGemArt: React.FC<{
  color: RuneColor;
  tierLevel: number;
  isMythic?: boolean;
  accentHex: string;
}> = ({ color, tierLevel, isMythic = false, accentHex }) => {
  const uid = useId().replace(/:/g, '');
  const palette =
    color === 'RED'
      ? { top: '#fecdd3', mid: accentHex || '#ef4444', deep: '#7f1d1d', rim: '#fbbf24' }
      : color === 'PURPLE'
        ? { top: '#f5d0fe', mid: accentHex || '#a855f7', deep: '#3b0764', rim: '#38bdf8' }
        : { top: '#bbf7d0', mid: accentHex || '#10b981', deep: '#064e3b', rim: '#fde047' };

  return (
    <svg viewBox="0 0 88 88" className="h-20 w-20 drop-shadow-[0_6px_18px_rgba(0,0,0,0.65)]">
      <defs>
        <radialGradient id={`rg-glow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={isMythic ? '#fde047' : palette.mid} stopOpacity="0.65" />
          <stop offset="65%" stopColor={palette.mid} stopOpacity="0.18" />
          <stop offset="100%" stopColor={palette.deep} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`rg-body-${uid}`} x1="15%" y1="10%" x2="85%" y2="90%">
          <stop offset="0%" stopColor={palette.top} />
          <stop offset="45%" stopColor={palette.mid} />
          <stop offset="100%" stopColor={palette.deep} />
        </linearGradient>
        <linearGradient id={`rg-rim-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="50%" stopColor={isMythic ? '#f59e0b' : palette.rim} />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
      </defs>

      <circle cx="44" cy="44" r="40" fill={`url(#rg-glow-${uid})`} />

      {/* Outer Resonance Ring for Tier 2+ */}
      {tierLevel >= 2 && (
        <circle
          cx="44"
          cy="44"
          r="33"
          fill="none"
          stroke={isMythic ? '#fbbf24' : palette.mid}
          strokeWidth={tierLevel >= 4 ? '2' : '1.2'}
          strokeDasharray={tierLevel >= 3 ? '6 3' : '3 5'}
          opacity="0.75"
        />
      )}

      {/* Mythic / Tier 4 Golden Sovereign Wings / Star Points */}
      {(isMythic || tierLevel >= 4) && (
        <g fill={`url(#rg-rim-${uid})`} opacity="0.95">
          <polygon points="44,4 48,14 40,14" />
          <polygon points="44,84 48,74 40,74" />
          <polygon points="4,44 14,40 14,48" />
          <polygon points="84,44 74,40 74,48" />
          <polygon points="15,15 24,19 19,24" />
          <polygon points="73,15 64,19 69,24" />
          <polygon points="15,73 24,69 19,64" />
          <polygon points="73,73 64,69 69,64" />
        </g>
      )}

      {/* Ornate Bezel Frame */}
      <polygon
        points="44,11 68,25 68,63 44,77 20,63 20,25"
        fill="#0f172a"
        stroke={`url(#rg-rim-${uid})`}
        strokeWidth={tierLevel >= 3 ? '2.6' : '1.8'}
      />

      {/* Faceted Gemstone Cut */}
      {color === 'RED' && (
        <g>
          <polygon
            points="44,15 64,28 64,60 44,73 24,60 24,28"
            fill={`url(#rg-body-${uid})`}
            stroke="#ffffff"
            strokeOpacity="0.45"
            strokeWidth="0.9"
          />
          <polygon points="44,15 64,28 53,34 35,34 24,28" fill="#ffffff" fillOpacity="0.32" />
          <polygon points="24,28 35,34 35,54 24,60" fill="#ffffff" fillOpacity="0.16" />
          <polygon points="64,28 64,60 53,54 53,34" fill="#000000" fillOpacity="0.26" />
          <polygon points="35,54 53,54 64,60 44,73 24,60" fill="#000000" fillOpacity="0.35" />
          <polygon
            points="44,26 55,36 55,52 44,62 33,52 33,36"
            fill={palette.top}
            fillOpacity="0.3"
            stroke="#ffffff"
            strokeOpacity="0.6"
            strokeWidth="0.9"
          />
        </g>
      )}

      {color === 'PURPLE' && (
        <g>
          <polygon
            points="44,14 65,30 58,64 30,64 23,30"
            fill={`url(#rg-body-${uid})`}
            stroke="#ffffff"
            strokeOpacity="0.45"
            strokeWidth="0.9"
          />
          <polygon points="44,14 65,30 52,36 36,36 23,30" fill="#ffffff" fillOpacity="0.34" />
          <polygon points="30,64 58,64 44,74" fill="#000000" fillOpacity="0.38" />
          <polygon
            points="44,25 56,37 51,55 37,55 32,37"
            fill={palette.top}
            fillOpacity="0.28"
            stroke="#ffffff"
            strokeOpacity="0.65"
            strokeWidth="0.9"
          />
        </g>
      )}

      {color === 'GREEN' && (
        <g>
          <polygon
            points="34,16 54,16 65,31 65,57 54,72 34,72 23,57 23,31"
            fill={`url(#rg-body-${uid})`}
            stroke="#ffffff"
            strokeOpacity="0.45"
            strokeWidth="0.9"
          />
          <polygon points="34,16 54,16 50,29 38,29" fill="#ffffff" fillOpacity="0.36" />
          <polygon points="23,31 34,16 38,29 33,44" fill="#ffffff" fillOpacity="0.2" />
          <polygon points="54,72 34,72 38,59 50,59" fill="#000000" fillOpacity="0.34" />
          <rect
            x="35"
            y="30"
            width="18"
            height="28"
            rx="2"
            fill={palette.top}
            fillOpacity="0.26"
            stroke="#ffffff"
            strokeOpacity="0.6"
            strokeWidth="0.9"
          />
        </g>
      )}

      {/* Specular Star Glint */}
      <path d="M36 27 L38 32 L43 34 L38 36 L36 41 L34 36 L29 34 L34 32 Z" fill="#ffffff" opacity="0.92" />
    </svg>
  );
};

type SkillVisualTheme =
  | 'DEVIL_FRUIT'
  | 'HAKI'
  | 'SWORDSMANSHIP'
  | 'FIRE'
  | 'LIGHTNING'
  | 'ICE'
  | 'LASER'
  | 'QUAKE'
  | 'ROKUSHIKI'
  | 'COMBO';

function resolveScrollTheme(scrollType: string, burn?: boolean, haki?: boolean): SkillVisualTheme {
  const s = scrollType.toLowerCase();
  if (s.includes('ice') || s.includes('frost') || s.includes('blizzard')) return 'ICE';
  if (s.includes('laser') || s.includes('beam_cannon')) return 'LASER';
  if (s.includes('lightning') || s.includes('thunder')) return 'LIGHTNING';
  if (s.includes('slash') || s.includes('crescent') || s.includes('iaijutsu')) return 'SWORDSMANSHIP';
  if (s.includes('fire') || s.includes('flame') || burn) return 'FIRE';
  if (s.includes('ground_slam') || s.includes('quake')) return 'QUAKE';
  if (s.includes('soru') || s.includes('teleport')) return 'ROKUSHIKI';
  if (haki) return 'HAKI';
  return 'DEVIL_FRUIT';
}

function resolveCustomSkillTheme(skill: CustomSkillSpec): SkillVisualTheme {
  const vfx = skill.vfxArchetype;
  if (vfx === 'glacial_ice_age') return 'ICE';
  if (vfx === 'kizaru_laser_rain') return 'LASER';
  if (vfx === 'ragnir_thunder_fall') return 'LIGHTNING';
  if (vfx === 'quake_sea_shatter') return 'QUAKE';
  if (vfx === 'meteor_volcano' || vfx === 'red_hawk_meteor' || vfx === 'ifrit_hell_spiral' || vfx === 'phoenix_blue_nova') {
    return 'FIRE';
  }
  if (skill.category === 'SWORDSMANSHIP') return 'SWORDSMANSHIP';
  if (skill.category === 'HAKI') return 'HAKI';
  if (skill.category === 'ROKUSHIKI') return 'ROKUSHIKI';
  return 'DEVIL_FRUIT';
}

/** Blurred copy of a move's picture behind its shop card. */
const SkillBackdrop = ({ id }: { id: string }) => {
  const art = shopSkillArt(id);
  return art ? (
    <span aria-hidden="true" className="absolute inset-0 overflow-hidden opacity-55">
      <img src={art} alt="" loading="lazy" decoding="async" className="h-full w-full scale-125 object-cover blur-[5px]" />
    </span>
  ) : null;
};

/** The painted picture of a move in the shop; `children` stand in where there is none. */
const SkillCardArt = ({ id, accentHex, children }: { id: string; accentHex: string; children: React.ReactNode }) => {
  const art = shopSkillArt(id);
  if (!art) return <>{children}</>;
  return (
    <span
      className="relative z-10 block h-[104px] w-[104px] shrink-0 overflow-hidden rounded-xl border-2 transition-transform duration-200 group-hover:scale-105"
      style={{ borderColor: `${accentHex}d0`, boxShadow: `0 6px 18px rgba(2,6,23,.75), 0 0 16px ${accentHex}66` }}
    >
      <SkillPicture art={art} lazy>{children}</SkillPicture>
    </span>
  );
};

/** Head of a skill card in the shop: the picture on the left, its labels in a column on the right. */
const SkillCardBanner = ({ id, accentHex, rarity, tag, fighter, children }: {
  id: string;
  accentHex: string;
  rarity: string;
  tag: string;
  fighter?: { id: FighterId; name: string };
  children: React.ReactNode;
}) => (
  <div
    className="relative flex h-32 items-center gap-3 overflow-hidden px-3"
    style={{ background: `radial-gradient(circle at 25% 50%, ${accentHex}48 0%, #090e1c 85%)` }}
  >
    <SkillBackdrop id={id} />
    <SkillCardArt id={id} accentHex={accentHex}>{children}</SkillCardArt>
    <div className="relative z-10 ml-auto flex h-full min-w-0 flex-col items-end justify-between py-3">
      <span className="max-w-full truncate rounded-md bg-slate-950/85 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-200">
        {tag}
      </span>
      <span
        className="max-w-full truncate rounded-md border bg-slate-950/85 px-2 py-0.5 text-[10px] font-black"
        style={{ borderColor: `${accentHex}90`, color: `color-mix(in srgb, ${accentHex} 50%, white)` }}
      >
        {rarity}
      </span>
      {fighter ? (
        <span className="flex max-w-full items-center gap-1 rounded-full border border-white/20 bg-slate-950/90 py-0.5 pl-0.5 pr-2">
          <span className="block h-5 w-5 shrink-0 overflow-hidden rounded-full">
            <CharacterPortrait id={fighter.id} className="h-full w-full" />
          </span>
          <span title={fighter.name} className="min-w-0 truncate text-[10px] font-bold text-slate-200">
            {fighter.name}
          </span>
        </span>
      ) : (
        <span />
      )}
    </div>
  </div>
);

const SkillEmblemArt: React.FC<{
  theme: SkillVisualTheme;
  accentHex: string;
  secondaryHex?: string;
}> = ({ theme, accentHex, secondaryHex = '#fef08a' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 88 88" className="h-20 w-20 drop-shadow-[0_6px_16px_rgba(0,0,0,0.7)]">
      <defs>
        <radialGradient id={`sk-glow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={secondaryHex} stopOpacity="0.65" />
          <stop offset="55%" stopColor={accentHex} stopOpacity="0.28" />
          <stop offset="100%" stopColor="#090d16" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`sk-main-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={secondaryHex} />
          <stop offset="55%" stopColor={accentHex} />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
      </defs>

      <circle cx="44" cy="44" r="41" fill={`url(#sk-glow-${uid})`} />
      <circle
        cx="44"
        cy="44"
        r="31"
        fill="#0b1120"
        fillOpacity="0.72"
        stroke={accentHex}
        strokeWidth="2"
      />
      <circle
        cx="44"
        cy="44"
        r="26"
        fill="none"
        stroke={secondaryHex}
        strokeOpacity="0.4"
        strokeWidth="1"
        strokeDasharray="4 3"
      />

      {theme === 'DEVIL_FRUIT' && (
        <g>
          <path
            d="M44 21 C51 15, 58 17, 54 23 C49 24, 46 22, 44 25 Z"
            fill="#4ade80"
            stroke="#dcfce7"
            strokeWidth="0.9"
          />
          <circle
            cx="44"
            cy="48"
            r="18"
            fill={`url(#sk-main-${uid})`}
            stroke="#ffffff"
            strokeOpacity="0.5"
            strokeWidth="1.2"
          />
          <path
            d="M36 42 C36 37, 43 37, 43 42 C43 46, 38 47, 39 51 M49 44 C49 39, 55 40, 54 45 C53 49, 48 50, 49 54 M38 56 C41 53, 47 53, 49 57"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      )}

      {theme === 'HAKI' && (
        <g>
          <polygon
            points="44,14 51,33 71,26 57,43 74,56 52,55 48,75 40,56 19,63 32,45 16,31 37,34"
            fill={`url(#sk-main-${uid})`}
            stroke="#ffffff"
            strokeOpacity="0.65"
            strokeWidth="1.1"
          />
          <path
            d="M24 22 L38 41 L32 45 L58 67 M63 23 L48 42 L55 45 L30 66"
            fill="none"
            stroke="#fef08a"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="44" cy="44" r="7.5" fill="#ffffff" />
        </g>
      )}

      {theme === 'SWORDSMANSHIP' && (
        <g>
          <path
            d="M20 62 C25 32, 55 20, 71 29 C56 31, 36 44, 31 66 Z"
            fill={`url(#sk-main-${uid})`}
            opacity="0.92"
          />
          <line x1="23" y1="65" x2="65" y2="23" stroke="#f8fafc" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="29" y1="53" x2="37" y2="61" stroke="#fbbf24" strokeWidth="3" strokeLinecap="round" />
          <line x1="65" y1="65" x2="23" y2="23" stroke={secondaryHex} strokeWidth="2.6" strokeLinecap="round" />
          <line x1="51" y1="61" x2="59" y2="53" stroke="#fbbf24" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}

      {theme === 'FIRE' && (
        <g>
          <path
            d="M44 16 C56 28, 65 39, 61 54 C58 65, 49 70, 44 70 C35 70, 26 62, 27 49 C28 39, 36 35, 35 26 C39 30, 42 33, 44 16 Z"
            fill={`url(#sk-main-${uid})`}
            stroke="#fef9c3"
            strokeOpacity="0.65"
            strokeWidth="1.2"
          />
          <path
            d="M44 34 C50 41, 53 48, 50 57 C48 62, 42 64, 38 59 C35 54, 38 46, 44 34 Z"
            fill="#fef08a"
          />
        </g>
      )}

      {theme === 'LIGHTNING' && (
        <g>
          <polygon
            points="49,14 26,46 42,46 36,74 63,40 46,40"
            fill={`url(#sk-main-${uid})`}
            stroke="#ffffff"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="26" cy="28" r="2.5" fill="#fef08a" />
          <circle cx="63" cy="58" r="3" fill="#38bdf8" />
        </g>
      )}

      {theme === 'ICE' && (
        <g stroke="#e0f2fe" strokeWidth="1.2">
          <polygon points="44,14 51,36 44,74 37,36" fill={`url(#sk-main-${uid})`} />
          <polygon points="22,30 41,40 34,63 26,46" fill="#38bdf8" fillOpacity="0.85" />
          <polygon points="66,30 62,46 54,63 47,40" fill="#7dd3fc" fillOpacity="0.85" />
        </g>
      )}

      {theme === 'LASER' && (
        <g stroke="#fef9c3" strokeLinecap="round">
          <circle cx="44" cy="44" r="9" fill="#fef08a" />
          <line x1="44" y1="12" x2="44" y2="76" strokeWidth="3.2" />
          <line x1="12" y1="44" x2="76" y2="44" strokeWidth="3.2" />
          <line x1="22" y1="22" x2="66" y2="66" stroke={accentHex} strokeWidth="2.4" />
          <line x1="66" y1="22" x2="22" y2="66" stroke={accentHex} strokeWidth="2.4" />
        </g>
      )}

      {theme === 'QUAKE' && (
        <g>
          <circle
            cx="44"
            cy="44"
            r="17"
            fill={`url(#sk-main-${uid})`}
            fillOpacity="0.45"
            stroke="#f8fafc"
            strokeWidth="2"
          />
          <path
            d="M44 44 L26 24 M44 44 L65 27 M44 44 L67 57 M44 44 L31 67 M26 24 L19 29 M65 27 L71 21"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="44" cy="44" r="5" fill="#ffffff" />
        </g>
      )}

      {theme === 'ROKUSHIKI' && (
        <g fill="none" strokeLinecap="round">
          <path d="M21 52 C30 25, 58 22, 68 40" stroke={secondaryHex} strokeWidth="3.5" />
          <path d="M20 62 C34 38, 56 36, 69 52" stroke={accentHex} strokeWidth="3.5" />
          <circle cx="46" cy="44" r="6" fill="#ffffff" />
        </g>
      )}

      {theme === 'COMBO' && (
        <g>
          <rect
            x="19"
            y="28"
            width="22"
            height="22"
            rx="5"
            fill="#1e293b"
            stroke={secondaryHex}
            strokeWidth="2"
          />
          <rect
            x="45"
            y="37"
            width="24"
            height="24"
            rx="5"
            fill={`url(#sk-main-${uid})`}
            stroke="#ffffff"
            strokeWidth="2"
          />
          <path d="M35 23 L53 23 L48 33 L60 33 L41 53 L45 39 L35 39 Z" fill="#fde047" />
        </g>
      )}
    </svg>
  );
};

const VipPirateCrownArt: React.FC<{
  tier: 0 | VipTierNumber;
  className?: string;
}> = ({ tier, className = 'h-16 w-16' }) => (
  <VipBadgeArtwork
    vipLevel={tier}
    className={`${className} drop-shadow-[0_6px_18px_rgba(0,0,0,0.65)]`}
  />
);

const CosmeticPreviewArt: React.FC<{
  itemId: string;
  category: CosmeticItemEntry['category'];
  accentHex: string;
  fighterId?: FighterId;
  large?: boolean;
}> = ({ itemId, category, accentHex, fighterId = 'luffy', large = false }) => {
  const uid = useId().replace(/:/g, '');

  if (category === 'POSTER_FRAME') {
    const isParchment = itemId === 'frame_parchment' || itemId === 'frame_classic_parchment';
    const isYonko = itemId === 'frame_yonko_crimson' || itemId === 'frame_yonko_flame';
    const isVipGold = itemId === 'frame_vip_gold';
    const isNikaCloud = itemId === 'frame_nika_cloud';
    const isElbafRunes = itemId === 'frame_elbaf_runes';
    const isMarineJustice = itemId === 'frame_marine_justice';

    const outerFrameClass = isVipGold
      ? 'border-[3px] border-amber-300 bg-gradient-to-b from-[#fef08a] via-[#f59e0b] to-[#92400e] shadow-[0_0_24px_rgba(251,191,36,0.55)]'
      : isYonko
        ? 'border-[3px] border-red-500 bg-gradient-to-b from-[#450a0a] via-[#991b1b] to-[#090d16] shadow-[0_0_24px_rgba(220,38,38,0.6)]'
        : isNikaCloud
          ? 'border-[3px] border-yellow-100 bg-gradient-to-b from-[#fef9c3] via-[#fde047] to-[#f59e0b] shadow-[0_0_24px_rgba(254,240,138,0.55)]'
          : isElbafRunes
            ? 'border-[3px] border-purple-400 bg-gradient-to-b from-[#1e1b4b] via-[#3b0764] to-[#090d16] shadow-[0_0_24px_rgba(168,85,247,0.6)]'
            : isMarineJustice
              ? 'border-[3px] border-sky-300 bg-gradient-to-b from-[#0f294a] via-[#1d4ed8] to-[#0b132b] shadow-[0_0_22px_rgba(96,165,250,0.55)]'
              : 'border-[3px] border-[#78350f] bg-gradient-to-b from-[#f3e3c3] via-[#dfc08d] to-[#b8925a] shadow-[0_8px_20px_rgba(0,0,0,0.6)]';

    const innerPaperClass = isYonko
      ? 'bg-gradient-to-b from-[#2b0c12] via-[#1c0a12] to-[#09090b] text-amber-200 border-red-400/60'
      : isElbafRunes
        ? 'bg-gradient-to-b from-[#15122b] via-[#1f133b] to-[#0c0a1d] text-purple-100 border-purple-400/55'
        : isMarineJustice
          ? 'bg-gradient-to-b from-[#f8fafc] via-[#e2e8f0] to-[#cbd5e1] text-slate-900 border-amber-400/80'
          : isVipGold
            ? 'bg-gradient-to-b from-[#fbf0cf] via-[#f1d58c] to-[#d9aa47] text-[#3a1f07] border-[#78350f]/70'
            : isNikaCloud
              ? 'bg-gradient-to-b from-[#fffbeb] via-[#fef3c7] to-[#fde68a] text-[#451a03] border-amber-500/70'
              : 'bg-gradient-to-b from-[#f5e7cb] via-[#e8cfa1] to-[#cba76f] text-[#291811] border-[#451a0a]/60';

    return (
      <div className="relative flex items-center justify-center py-1 select-none">
        {/* Bespoke Animated Back-Aura per Frame */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-3 rounded-2xl blur-xl opacity-65 ${
            isYonko || isNikaCloud || isElbafRunes ? 'animate-pulse' : ''
          }`}
          style={{ background: `radial-gradient(circle, ${accentHex}66 0%, transparent 72%)` }}
        />

        {/* Yonko Blazing Flame Tongues */}
        {isYonko && (
          <svg
            viewBox="0 0 100 126"
            className="pointer-events-none absolute -inset-2.5 h-[126px] w-[100px] animate-pulse"
          >
            <path
              d="M12,115 C2,90 10,68 4,48 C14,56 16,32 24,14 C30,28 38,16 50,4 C62,16 70,28 76,14 C84,32 86,56 96,48 C90,68 98,90 88,115 Z"
              fill="none"
              stroke="#ef4444"
              strokeWidth="2"
              strokeOpacity="0.85"
            />
          </svg>
        )}

        {/* Nika White-Gold Hagoromo Cloud Halo */}
        {isNikaCloud && (
          <svg
            viewBox="0 0 116 128"
            className="pointer-events-none absolute -inset-3 h-[124px] w-[112px]"
          >
            <path
              d="M16,66 C6,54 12,34 26,32 C28,16 44,8 58,14 C72,8 88,16 90,32 C104,34 110,54 100,66 C106,82 94,98 80,96"
              fill="none"
              stroke="#fef9c3"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray="6 4"
            >
              <animate
                attributeName="stroke-dashoffset"
                values="0;-20"
                dur="3s"
                repeatCount="indefinite"
              />
            </path>
          </svg>
        )}

        {/* Miniature Ornate WANTED Poster */}
        <div
          className={`relative w-[86px] h-[112px] rounded-lg p-[3px] transition-transform duration-300 group-hover:scale-105 ${outerFrameClass}`}
        >
          {/* Corner Ornaments */}
          {isParchment && (
            <>
              <span className="absolute left-1 top-1 h-1.5 w-1.5 rounded-full bg-amber-200 border border-amber-950" />
              <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-amber-200 border border-amber-950" />
              <span className="absolute left-1 bottom-1 h-1.5 w-1.5 rounded-full bg-amber-200 border border-amber-950" />
              <span className="absolute right-1 bottom-1 h-1.5 w-1.5 rounded-full bg-amber-200 border border-amber-950" />
            </>
          )}

          {isVipGold && (
            <div className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 drop-shadow">
              <svg width="26" height="14" viewBox="0 0 26 14">
                <polygon
                  points="2,13 5,3 10,8 13,1 16,8 21,3 24,13"
                  fill="#fde047"
                  stroke="#78350f"
                  strokeWidth="1.2"
                />
              </svg>
            </div>
          )}

          {isMarineJustice && (
            <div className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 z-20 rounded bg-sky-500 border border-amber-300 px-1.5 py-[1px] text-[6px] font-black tracking-widest text-white shadow">
              JUSTICE
            </div>
          )}

          {isElbafRunes && (
            <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-0.5 text-[7px] font-black text-purple-300 drop-shadow-[0_0_5px_rgba(192,132,252,0.95)]">
              <div className="flex justify-between">
                <span>ᛟ</span>
                <span>ᛏ</span>
              </div>
              <div className="flex justify-between">
                <span>ᚱ</span>
                <span>ᚲ</span>
              </div>
            </div>
          )}

          <div
            className={`relative flex h-full w-full flex-col items-center justify-between rounded-[5px] border px-1.5 py-1 ${innerPaperClass}`}
          >
            <div className="text-[8px] font-black tracking-[0.18em] leading-none">
              WANTED
            </div>

            <div className="relative my-0.5 h-[56px] w-[64px] overflow-hidden rounded-[3px] border border-black/45 bg-slate-900 shadow-inner">
              <CharacterPortrait
                id={fighterId}
                className="h-full w-full"
                imgClassName="h-full w-full object-cover object-[50%_15%]"
              />
              {isNikaCloud && (
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-amber-300/20 via-transparent to-white/30" />
              )}
              {isYonko && (
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-red-600/35 via-transparent to-transparent" />
              )}
            </div>

            <div className="w-full text-center leading-none">
              <div className="text-[5.5px] font-black tracking-widest opacity-85">
                DEAD OR ALIVE
              </div>
              <div className="mt-[1px] font-mono text-[6.5px] font-black tracking-tight">
                ฿ 3,000,000,000
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---- BESPOKE ANIMATED K.O. FINISHER ARTWORK (6 ICONIC VFX) ----
  const sizeClass = large
    ? 'h-56 w-56 sm:h-64 sm:w-64 drop-shadow-[0_14px_36px_rgba(0,0,0,0.85)]'
    : 'h-28 w-28 drop-shadow-[0_8px_20px_rgba(0,0,0,0.75)]';

  return (
    <svg viewBox="0 0 120 120" className={`${sizeClass} overflow-visible select-none`}>
      <defs>
        <radialGradient id={`cos-glow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={accentHex} stopOpacity="0.82" />
          <stop offset="55%" stopColor={accentHex} stopOpacity="0.25" />
          <stop offset="100%" stopColor="#090e1c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`cos-magma-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="45%" stopColor="#f97316" />
          <stop offset="100%" stopColor="#991b1b" />
        </linearGradient>
        <linearGradient id={`cos-ice-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="50%" stopColor="#7dd3fc" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
      </defs>

      <circle cx="60" cy="60" r="54" fill={`url(#cos-glow-${uid})`} />

      {itemId === 'ko_conqueror_lightning' && (
        <g>
          <circle
            cx="60"
            cy="60"
            r="46"
            fill="#19050b"
            fillOpacity="0.7"
            stroke="#ef4444"
            strokeWidth="2"
            strokeDasharray="10 6"
          >
            <animateTransform
              attributeName="transform"
              type="rotate"
              from="0 60 60"
              to="360 60 60"
              dur="8s"
              repeatCount="indefinite"
            />
          </circle>
          <circle cx="60" cy="60" r="24" fill="none" stroke="#dc2626" strokeWidth="2.5" opacity="0.8">
            <animate attributeName="r" values="18;50" dur="1.4s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.9;0" dur="1.4s" repeatCount="indefinite" />
          </circle>
          {/* Jagged Black-Crimson Conqueror Haki Lightning Arcs */}
          <g strokeLinecap="round" strokeLinejoin="round" fill="none">
            <polyline points="60,60 44,36 52,28 24,10" stroke="#09090b" strokeWidth="6" />
            <polyline points="60,60 44,36 52,28 24,10" stroke="#ef4444" strokeWidth="2.4">
              <animate attributeName="opacity" values="1;0.35;1" dur="0.55s" repeatCount="indefinite" />
            </polyline>
            <polyline points="60,60 80,40 72,30 98,12" stroke="#09090b" strokeWidth="6" />
            <polyline points="60,60 80,40 72,30 98,12" stroke="#f43f5e" strokeWidth="2.4">
              <animate attributeName="opacity" values="0.4;1;0.4" dur="0.65s" repeatCount="indefinite" />
            </polyline>
            <polyline points="60,60 36,78 42,88 18,108" stroke="#09090b" strokeWidth="6" />
            <polyline points="60,60 36,78 42,88 18,108" stroke="#ef4444" strokeWidth="2.4" />
            <polyline points="60,60 86,74 78,86 102,106" stroke="#09090b" strokeWidth="6" />
            <polyline points="60,60 86,74 78,86 102,106" stroke="#fb7185" strokeWidth="2.4" />
            <polyline points="60,60 12,56 26,48 6,38" stroke="#dc2626" strokeWidth="2" />
            <polyline points="60,60 108,64 94,54 114,44" stroke="#dc2626" strokeWidth="2" />
          </g>
        </g>
      )}

      {itemId === 'ko_sun_nika_drums' && (
        <g>
          {/* Rotating Sun Rays */}
          <g>
            <animateTransform
              attributeName="transform"
              type="rotate"
              from="0 60 60"
              to="360 60 60"
              dur="14s"
              repeatCount="indefinite"
            />
            {Array.from({ length: 12 }).map((_, i) => {
              const angle = i * 30;
              return (
                <polygon
                  key={angle}
                  points="60,8 65,28 55,28"
                  fill="#fde047"
                  fillOpacity="0.85"
                  transform={`rotate(${angle} 60 60)`}
                />
              );
            })}
          </g>
          {/* Drumbeat Liberation Shockwave Rings */}
          <circle cx="60" cy="60" r="26" fill="none" stroke="#ffffff" strokeWidth="3">
            <animate attributeName="r" values="24;54" dur="1.3s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.95;0" dur="1.3s" repeatCount="indefinite" />
          </circle>
          {/* White Hagoromo Cloud Ring */}
          <path
            d="M28,74 C16,66 18,46 32,42 C34,24 54,18 66,26 C80,18 98,28 96,46 C108,52 104,72 90,76 C84,90 66,94 56,88 C42,96 28,88 28,74 Z"
            fill="#ffffff"
            fillOpacity="0.18"
            stroke="#fef9c3"
            strokeWidth="2.5"
          />
          <circle cx="60" cy="60" r="24" fill="#f59e0b" fillOpacity="0.85" stroke="#ffffff" strokeWidth="2" />
        </g>
      )}

      {itemId === 'ko_magma_meteor' && (
        <g>
          {/* Molten Volcanic Crater Floor */}
          <ellipse
            cx="60"
            cy="98"
            rx="44"
            ry="12"
            fill={`url(#cos-magma-${uid})`}
            stroke="#fef08a"
            strokeWidth="1.5"
          />
          <ellipse cx="60" cy="96" rx="28" ry="6" fill="#fef08a" fillOpacity="0.65" />
          {/* Blazing Magma Meteors */}
          <g>
            <line x1="26" y1="16" x2="48" y2="54" stroke="#f97316" strokeWidth="6" strokeLinecap="round" opacity="0.65" />
            <circle cx="48" cy="54" r="7" fill={`url(#cos-magma-${uid})`} stroke="#fef9c3" strokeWidth="1.5" />
            <line x1="94" y1="14" x2="72" y2="52" stroke="#ef4444" strokeWidth="6" strokeLinecap="round" opacity="0.65" />
            <circle cx="72" cy="52" r="8" fill={`url(#cos-magma-${uid})`} stroke="#fef9c3" strokeWidth="1.5" />
            <line x1="60" y1="6" x2="60" y2="48" stroke="#fb923c" strokeWidth="7" strokeLinecap="round" opacity="0.7" />
          </g>
          {/* Rising Embers */}
          <circle cx="32" cy="80" r="2.5" fill="#fde047">
            <animate attributeName="cy" values="92;30" dur="1.6s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="1;0" dur="1.6s" repeatCount="indefinite" />
          </circle>
          <circle cx="88" cy="84" r="2.2" fill="#fb923c">
            <animate attributeName="cy" values="94;24" dur="1.9s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="1;0" dur="1.9s" repeatCount="indefinite" />
          </circle>
          <circle cx="60" cy="60" r="23" fill="#dc2626" fillOpacity="0.8" stroke="#fde047" strokeWidth="2" />
        </g>
      )}

      {itemId === 'ko_ice_age_shatter' && (
        <g>
          {/* Frost Nova Ring */}
          <circle cx="60" cy="60" r="44" fill="none" stroke="#7dd3fc" strokeWidth="1.8" strokeDasharray="5 4">
            <animateTransform
              attributeName="transform"
              type="rotate"
              from="360 60 60"
              to="0 60 60"
              dur="12s"
              repeatCount="indefinite"
            />
          </circle>
          {/* Crystalline Ice Shards Exploding Outward */}
          {Array.from({ length: 8 }).map((_, i) => {
            const angle = i * 45;
            return (
              <polygon
                key={angle}
                points="60,8 67,34 60,40 53,34"
                fill={`url(#cos-ice-${uid})`}
                stroke="#e0f2fe"
                strokeWidth="1.1"
                transform={`rotate(${angle} 60 60)`}
              />
            );
          })}
          <polygon
            points="60,30 84,45 84,75 60,90 36,75 36,45"
            fill="#0284c7"
            fillOpacity="0.72"
            stroke="#ffffff"
            strokeWidth="2"
          />
        </g>
      )}

      {itemId === 'ko_ragnarok_nidhoggr' && (
        <g>
          {/* Rotating Elbaf Nordic Runic Ring */}
          <g>
            <animateTransform
              attributeName="transform"
              type="rotate"
              from="0 60 60"
              to="360 60 60"
              dur="10s"
              repeatCount="indefinite"
            />
            <circle cx="60" cy="60" r="48" fill="none" stroke="#c084fc" strokeWidth="2.2" strokeDasharray="8 5" />
            <circle cx="60" cy="60" r="39" fill="none" stroke="#7e22ce" strokeWidth="1.5" />
            {['ᛟ', 'ᛏ', 'ᚱ', 'ᚲ', 'ᚦ', 'ᚨ'].map((rune, i) => {
              const deg = i * 60;
              return (
                <text
                  key={rune}
                  x="60"
                  y="16"
                  textAnchor="middle"
                  fill="#e9d5ff"
                  fontSize="9"
                  fontWeight="900"
                  transform={`rotate(${deg} 60 60)`}
                >
                  {rune}
                </text>
              );
            })}
          </g>
          {/* Black-Violet Nidhoggr Dragon Lightning */}
          <polyline points="60,60 38,34 46,24 22,12" fill="none" stroke="#09090b" strokeWidth="5.5" />
          <polyline points="60,60 38,34 46,24 22,12" fill="none" stroke="#c084fc" strokeWidth="2.2" />
          <polyline points="60,60 84,36 74,24 98,12" fill="none" stroke="#09090b" strokeWidth="5.5" />
          <polyline points="60,60 84,36 74,24 98,12" fill="none" stroke="#d946ef" strokeWidth="2.2" />
          <circle cx="60" cy="60" r="23" fill="#3b0764" fillOpacity="0.9" stroke="#e9d5ff" strokeWidth="2" />
        </g>
      )}

      {(itemId === 'ko_default' ||
        itemId === 'ko_classic_impact' ||
        (itemId !== 'ko_conqueror_lightning' &&
          itemId !== 'ko_sun_nika_drums' &&
          itemId !== 'ko_magma_meteor' &&
          itemId !== 'ko_ice_age_shatter' &&
          itemId !== 'ko_ragnarok_nidhoggr')) && (
        <g>
          <circle cx="60" cy="60" r="44" fill="none" stroke="#38bdf8" strokeWidth="2" strokeDasharray="12 6">
            <animateTransform
              attributeName="transform"
              type="rotate"
              from="0 60 60"
              to="360 60 60"
              dur="12s"
              repeatCount="indefinite"
            />
          </circle>
          <circle cx="60" cy="60" r="24" fill="none" stroke="#fbbf24" strokeWidth="2.5">
            <animate attributeName="r" values="22;50" dur="1.7s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.85;0" dur="1.7s" repeatCount="indefinite" />
          </circle>
          <polygon
            points="60,14 70,40 98,32 80,56 102,76 72,76 64,104 52,78 22,86 40,60 18,40 48,44"
            fill={accentHex}
            stroke="#fef9c3"
            strokeWidth="2"
          />
        </g>
      )}

      {/* Center Bold K.O.! Impact Badge */}
      <text
        x="60"
        y="66"
        textAnchor="middle"
        fill="#ffffff"
        stroke="#090d16"
        strokeWidth="4"
        paintOrder="stroke fill"
        fontSize="20"
        fontWeight="900"
        fontFamily="monospace"
      >
        K.O.!
      </text>
    </svg>
  );
};

const PirateTreasureWheelArt: React.FC<{ rotationDeg: number; isEn?: boolean }> = ({
  rotationDeg,
  isEn = false,
}) => {
  const gemUnit = isEn ? 'Gems' : 'KC';
  const goldUnit = isEn ? 'Gold' : 'Vàng';
  const slices = [
    { label: `+40 ${gemUnit}`, color: '#0e7490', text: '#67e8f9' },
    { label: `1.2K ${goldUnit}`, color: '#78350f', text: '#fde047' },
    { label: `+15 ${gemUnit}`, color: '#1e1b4b', text: '#c084fc' },
    { label: `500 ${goldUnit}`, color: '#1e293b', text: '#fbbf24' },
    { label: `+25 ${gemUnit}`, color: '#064e3b', text: '#6ee7b7' },
    { label: `800 ${goldUnit}`, color: '#7f1d1d', text: '#fecaca' },
    { label: `+30 ${gemUnit}`, color: '#0c4a6e', text: '#7dd3fc' },
    { label: `1.0K ${goldUnit}`, color: '#4c1d95', text: '#fef08a' },
  ];

  return (
    <div className="relative mx-auto h-64 w-64 select-none">
      {/* Top Golden Pointer */}
      <div className="absolute left-1/2 -top-3 z-20 -translate-x-1/2 drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)]">
        <svg width="32" height="34" viewBox="0 0 32 34">
          <polygon
            points="16,32 3,6 29,6"
            fill="#fbbf24"
            stroke="#fef9c3"
            strokeWidth="2"
          />
        </svg>
      </div>

      {/* Spinning Wheel SVG */}
      <svg
        viewBox="0 0 220 220"
        style={{
          transform: `rotate(${rotationDeg}deg)`,
        }}
        className="h-full w-full drop-shadow-[0_12px_30px_rgba(245,158,11,0.3)] transition-transform duration-[2200ms] ease-[cubic-bezier(0.15,0.85,0.22,1)]"
      >
        <circle cx="110" cy="110" r="102" fill="#090d16" stroke="#fbbf24" strokeWidth="5" />
        {slices.map((sl, idx) => {
          const startDeg = idx * 45 - 90;
          const endDeg = startDeg + 45;
          const r = 95;
          const rad1 = (startDeg * Math.PI) / 180;
          const rad2 = (endDeg * Math.PI) / 180;
          const x1 = 110 + r * Math.cos(rad1);
          const y1 = 110 + r * Math.sin(rad1);
          const x2 = 110 + r * Math.cos(rad2);
          const y2 = 110 + r * Math.sin(rad2);
          const midDeg = startDeg + 22.5;
          const midRad = (midDeg * Math.PI) / 180;
          const tx = 110 + 63 * Math.cos(midRad);
          const ty = 110 + 63 * Math.sin(midRad);

          return (
            <g key={sl.label}>
              <path
                d={`M110,110 L${x1},${y1} A${r},${r} 0 0,1 ${x2},${y2} Z`}
                fill={sl.color}
                stroke="#fbbf24"
                strokeOpacity="0.45"
                strokeWidth="1.5"
              />
              <text
                x={tx}
                y={ty}
                fill={sl.text}
                fontSize="10"
                fontWeight="900"
                fontFamily="monospace"
                textAnchor="middle"
                dominantBaseline="middle"
                transform={`rotate(${midDeg + 90}, ${tx}, ${ty})`}
              >
                {sl.label}
              </text>
            </g>
          );
        })}
        <circle cx="110" cy="110" r="22" fill="#0f172a" stroke="#fbbf24" strokeWidth="3.5" />
        <polygon points="110,96 118,110 110,124 102,110" fill="#22d3ee" stroke="#ffffff" strokeWidth="1" />
      </svg>
    </div>
  );
};

const PetSanctuaryEmblemArt: React.FC<{ className?: string }> = ({ className = 'h-20 w-20' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 96 96"
      className={`${className} shrink-0 drop-shadow-[0_8px_20px_rgba(244,114,182,0.45)]`}
    >
      <defs>
        <radialGradient id={`pet-glow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fde047" stopOpacity="0.65" />
          <stop offset="55%" stopColor="#f472b6" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#090d16" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`pet-mane-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#ea580c" />
        </linearGradient>
        <linearGradient id={`pet-core-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fbcfe8" />
          <stop offset="55%" stopColor="#ec4899" />
          <stop offset="100%" stopColor="#831843" />
        </linearGradient>
      </defs>

      <circle cx="48" cy="48" r="44" fill={`url(#pet-glow-${uid})`} />

      {/* Sunny Lion Sunburst Petals */}
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
        <ellipse
          key={deg}
          cx="48"
          cy="14"
          rx="7"
          ry="11"
          fill={`url(#pet-mane-${uid})`}
          stroke="#fef9c3"
          strokeWidth="1"
          transform={`rotate(${deg} 48 48)`}
        />
      ))}

      {/* Inner Sanctuary Medallion */}
      <circle
        cx="48"
        cy="48"
        r="27"
        fill="#0f172a"
        stroke="#fbbf24"
        strokeWidth="2.6"
      />
      <circle
        cx="48"
        cy="48"
        r="22"
        fill="none"
        stroke="#38bdf8"
        strokeOpacity="0.55"
        strokeWidth="1.1"
        strokeDasharray="4 3"
      />

      {/* Anime Companion Golden Sakura Paw */}
      <ellipse
        cx="48"
        cy="54"
        rx="10"
        ry="8.5"
        fill={`url(#pet-core-${uid})`}
        stroke="#ffffff"
        strokeWidth="1.2"
      />
      <circle cx="35" cy="42" r="4.3" fill={`url(#pet-core-${uid})`} stroke="#ffffff" strokeWidth="1" />
      <circle cx="43.5" cy="36.5" r="4.5" fill={`url(#pet-core-${uid})`} stroke="#ffffff" strokeWidth="1" />
      <circle cx="52.5" cy="36.5" r="4.5" fill={`url(#pet-core-${uid})`} stroke="#ffffff" strokeWidth="1" />
      <circle cx="61" cy="42" r="4.3" fill={`url(#pet-core-${uid})`} stroke="#ffffff" strokeWidth="1" />

      {/* Zeus Lightning & Prometheus Sparkles */}
      <path d="M22 24 L24 29 L29 31 L24 33 L22 38 L20 33 L15 31 L20 29 Z" fill="#38bdf8" />
      <path d="M74 62 L76 66 L80 68 L76 70 L74 74 L72 70 L68 68 L72 66 Z" fill="#fef08a" />
    </svg>
  );
};

// ==================== PAYPAL SDK LOADER (PRESERVED 100%) ====================

interface PayPalButtonsInstance {
  render: (container: HTMLElement) => Promise<void>;
  close?: () => Promise<void> | void;
}

interface PayPalButtonsNamespace {
  Buttons: (options: {
    style?: {
      layout?: 'vertical' | 'horizontal';
      color?: 'gold' | 'blue' | 'silver' | 'white' | 'black';
      shape?: 'rect' | 'pill';
      label?: 'paypal' | 'checkout' | 'buynow' | 'pay';
      tagline?: boolean;
      height?: number;
    };
    createOrder: () => Promise<string>;
    onApprove: (data: { orderID?: string }) => Promise<void>;
    onCancel?: () => void;
    onError?: (err: unknown) => void;
  }) => PayPalButtonsInstance;
}

function getWindowPayPal(): PayPalButtonsNamespace | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { paypal?: PayPalButtonsNamespace }).paypal;
}

let paypalScriptPromise: Promise<boolean> | null = null;
let loadedPayPalClientId: string | null = null;

function ensurePayPalJsSdk(clientId: string): Promise<boolean> {
  if (typeof window === 'undefined' || !clientId) {
    return Promise.resolve(false);
  }
  if (getWindowPayPal() && loadedPayPalClientId === clientId) {
    return Promise.resolve(true);
  }
  if (paypalScriptPromise && loadedPayPalClientId === clientId) {
    return paypalScriptPromise;
  }

  loadedPayPalClientId = clientId;
  paypalScriptPromise = new Promise<boolean>((resolve) => {
    const existing = document.getElementById('paypal-js-sdk-script') as HTMLScriptElement | null;
    if (existing) {
      existing.remove();
    }
    const script = document.createElement('script');
    script.id = 'paypal-js-sdk-script';
    script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=USD&intent=capture`;
    script.async = true;
    script.onload = () => resolve(Boolean(getWindowPayPal()));
    script.onerror = () => {
      paypalScriptPromise = null;
      resolve(false);
    };
    document.head.appendChild(script);
  });

  return paypalScriptPromise;
}

interface LiveOpsModalsProps {
  activeModal: ActiveLiveOpsModal;
  /** The tab the events window opens on. */
  openOn?: QuestTabId;
  onClose: () => void;
  onSwitchModal?: (modal: ActiveLiveOpsModal) => void;
  profile: ClientUserProfile | null;
  selectedFighter: FighterId;
  onRequireAuth?: (reasonVi: string, reasonEn: string, afterAuth: () => void) => void;
  onSelectShowcaseFighter: (id: FighterId, skinId?: string) => void;
  onInspectHero?: (id: FighterId) => void;
  onTestShowcaseAwaken?: () => void;
}

function stripRunePrefix(rawName: string): string {
  const parts = rawName.split('·');
  return parts.length > 1 ? parts.slice(1).join('·').trim() : rawName;
}

const SKILL_VARIANT_PLAYSTYLE_EN: Record<string, string> = {
  'Cân Bằng': 'Balanced',
  'Áp Sát Nhanh': 'Fast Gap-Close',
  'Cấu Rỉa Xa': 'Long-Range Poke',
  'Phá Khiên': 'Guard Break',
  'Diện Rộng': 'Wide AoE',
};

interface LiveOpsRosterCardProps {
  fid: FighterId;
  displayName: string;
  tierBadge: string;
  accentColor: string;
  footerText: string;
  isLockedBadge: boolean;
  active: boolean;
  onFocus: (fid: FighterId) => void;
}

const LiveOpsRosterCard = React.memo(function LiveOpsRosterCard({
  fid,
  displayName,
  tierBadge,
  accentColor,
  footerText,
  isLockedBadge,
  active,
  onFocus,
}: LiveOpsRosterCardProps) {
  return (
    <button
      type="button"
      style={{
        contentVisibility: 'auto',
        containIntrinsicSize: '140px 186px',
        contain: 'layout style paint',
      }}
      onClick={() => onFocus(fid)}
      className={`group relative aspect-[3/4] w-full overflow-hidden rounded-xl border text-left transition-colors duration-100 cursor-pointer ${
        active
          ? 'border-amber-400 ring-2 ring-amber-400/50'
          : 'border-white/15 bg-[#10182b] hover:border-white/35'
      }`}
    >
      <CharacterPortrait
        id={fid}
        className="h-full w-full"
        imgClassName="h-full w-full object-cover object-[50%_18%]"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-transparent" />
      <div className="absolute inset-x-0 top-0 flex items-center justify-between px-2.5 pt-2 text-[10px] font-bold">
        <span
          className="rounded-md bg-black/75 border border-white/15 px-1.5 py-0.5 font-mono font-black"
          style={{ color: accentColor }}
        >
          {tierBadge}
        </span>
        {isLockedBadge && (
          <span className="rounded bg-black/75 p-1 text-amber-300">
            <Lock className="h-3 w-3" />
          </span>
        )}
      </div>
      <div className="absolute inset-x-0 bottom-0 p-2.5">
        <div className="text-xs sm:text-[13px] leading-tight font-bold text-white text-balance">{displayName}</div>
        <div className="mt-0.5 text-[11px] leading-tight font-semibold tabular-nums text-slate-300">{footerText}</div>
      </div>
    </button>
  );
});

export const LiveOpsModals: React.FC<LiveOpsModalsProps> = ({
  activeModal,
  openOn = 'EVENTS',
  onClose,
  onSwitchModal,
  profile,
  selectedFighter,
  onRequireAuth,
  onSelectShowcaseFighter,
  onInspectHero,
  onTestShowcaseAwaken,
}) => {
  const { t, isEn, lang } = useI18n();
  const isEnRef = useRef(isEn);
  isEnRef.current = isEn;
  const [tierFilter, setTierFilter] = useState<ExcitementTier | 'ALL'>('ALL');
  const [focusedFighter, setFocusedFighter] = useState<FighterId>(selectedFighter);
  const handleFocusRosterFighter = useCallback((fid: FighterId) => {
    setFocusedFighter(fid);
  }, []);
  const [skinShopFighterId, setSkinShopFighterId] = useState<FighterId>(selectedFighter);
  const [shopTab, setShopTab] = useState<ShopTabId>('TOPUP');
  const [scrollSubTab, setScrollSubTab] = useState<ScrollSubTabId>('ALL');
  const [runeColorFilter, setRuneColorFilter] = useState<RuneColor | 'ALL'>('ALL');
  const [scrollFighterFilter, setScrollFighterFilter] = useState<FighterId | 'ALL'>('ALL');
  const [questTab, setQuestTab] = useState<QuestTabId>(openOn);
  const [extendedQuestFilter, setExtendedQuestFilter] = useState<
    'ALL' | 'RANKED_BOUNTY' | ExtendedQuestPeriod
  >('ALL');
  const [loginWeekFilter, setLoginWeekFilter] = useState<'ALL' | 'W1' | 'W2' | 'W3' | 'W4'>('ALL');
  const [selectedVipTier, setSelectedVipTier] = useState<VipTierNumber>(1);
  const [wheelRotation, setWheelRotation] = useState(0);
  const [wheelSpinning, setWheelSpinning] = useState(false);
  const [wheelRewardModal, setWheelRewardModal] = useState<{
    title: string;
    label: string;
    gold: number;
    diamonds: number;
    isDiamond: boolean;
  } | null>(null);
  const [koPreviewItem, setKoPreviewItem] = useState<CosmeticItemEntry | null>(null);
  const [koPreviewBurstKey, setKoPreviewBurstKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [activeOrder, setActiveOrder] = useState<CreatedPaymentOrderResponse | null>(null);
  const [activePayPalOrder, setActivePayPalOrder] = useState<CreatedPayPalOrderResponse | null>(
    null
  );
  const [paypalConfig, setPaypalConfig] = useState<PayPalPublicConfigExtended | null>(null);
  const [paypalSdkReady, setPaypalSdkReady] = useState(false);
  const [checkoutModalState, setCheckoutModalState] = useState<{
    open: boolean;
    provider: 'PAYPAL' | 'VIETQR';
    packageId: string | null;
  }>({ open: false, provider: 'PAYPAL', packageId: null });
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [copiedOwnCode, setCopiedOwnCode] = useState(false);
  const [isRollingSHero, setIsRollingSHero] = useState(false);
  const [rollingPoolIndex, setRollingPoolIndex] = useState<number | null>(null);
  const [lastRolledSHero, setLastRolledSHero] = useState<RollRandomSHeroResponse | null>(null);
  const [localProfilePatch, setLocalProfilePatch] = useState<ClientUserProfile | null>(null);
  const [postTsLuffyImgFallback, setPostTsLuffyImgFallback] = useState<
    'primary' | 'secondary' | 'emblem'
  >('primary');
  const [failedMiniFormImgs, setFailedMiniFormImgs] = useState<Record<string, boolean>>({});

  const paypalButtonsContainerRef = useRef<HTMLDivElement | null>(null);
  const sHeroSpinIntervalRef = useRef<number | null>(null);
  const sHeroSpinTimeoutRef = useRef<number | null>(null);
  const wheelRewardTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    setLocalProfilePatch(null);
  }, [profile]);

  useEffect(() => {
    return () => {
      if (sHeroSpinIntervalRef.current !== null) {
        window.clearInterval(sHeroSpinIntervalRef.current);
      }
      if (sHeroSpinTimeoutRef.current !== null) {
        window.clearTimeout(sHeroSpinTimeoutRef.current);
      }
      if (wheelRewardTimeoutRef.current !== null) {
        window.clearTimeout(wheelRewardTimeoutRef.current);
      }
    };
  }, []);

  const effectiveProfile = (localProfilePatch ?? profile) as ExtendedClientProfile | null;

  const vipState = computePlayerVipProgress(effectiveProfile);
  /** Diamonds of today's VIP gift, by the same rule as the server: the monthly card raises them to its own share. */
  const vipDailyGems = Math.max(
    vipState.isMonthlyActive ? VIP_MONTHLY_CONFIG.dailyDiamonds : 0,
    vipState.currentMeta?.perks.dailyFreeDiamonds ?? 0
  );
  const currentBounty = Math.max(
    BASE_STARTING_BOUNTY,
    effectiveProfile?.bountyElo ?? BASE_STARTING_BOUNTY
  );

  useEffect(() => {
    setFocusedFighter(selectedFighter);
    setSkinShopFighterId(selectedFighter);
  }, [selectedFighter]);

  useEffect(() => {
    if (vipState.currentTier >= 1) {
      setSelectedVipTier(vipState.currentTier as VipTierNumber);
    }
  }, [vipState.currentTier]);

  useEffect(() => {
    setFeedback(null);
    if (activeModal === 'SHOP_VIP' || checkoutModalState.open) {
      void liveOpsClient
        .fetchPayPalConfig()
        .then((cfg) => {
          setPaypalConfig(cfg as PayPalPublicConfigExtended);
          if (cfg.configured && cfg.clientId) {
            void ensurePayPalJsSdk(cfg.clientId).then(setPaypalSdkReady);
          } else {
            setPaypalSdkReady(false);
          }
        })
        .catch(() => setPaypalConfig(null));
    }
  }, [activeModal, checkoutModalState.open]);

  // Mount Official PayPal Smart Buttons whenever a live PayPal order is created
  useEffect(() => {
    const container = paypalButtonsContainerRef.current;
    if (
      !container ||
      !checkoutModalState.open ||
      checkoutModalState.provider !== 'PAYPAL' ||
      checkoutLoading ||
      !activePayPalOrder ||
      !activePayPalOrder.livePayPalConfigured ||
      !activePayPalOrder.paypalOrderId ||
      !paypalSdkReady
    ) {
      if (container) {
        container.replaceChildren();
      }
      return;
    }

    const paypalNs = getWindowPayPal();
    if (!paypalNs) return;

    container.replaceChildren();
    const remoteOrderId = activePayPalOrder.paypalOrderId;
    const internalOrderId = activePayPalOrder.order.orderId;

    const buttons = paypalNs.Buttons({
      style: {
        layout: 'horizontal',
        color: 'gold',
        shape: 'rect',
        label: 'paypal',
        tagline: false,
        height: 42,
      },
      createOrder: async () => remoteOrderId,
      onApprove: async (data) => {
        setBusy(true);
        setFeedback(null);
        setCheckoutError(null);
        try {
          await liveOpsClient.capturePayPalOrder(internalOrderId, data.orderID ?? remoteOrderId);
          setActivePayPalOrder(null);
          setCheckoutModalState((prev) => ({ ...prev, open: false }));
          const okMsg = isEnRef.current
            ? 'PayPal payment successful! Gems / VIP perks credited to your account!'
            : 'Thanh toán PayPal thành công! Đã cộng Kim Cương / Đặc quyền VIP vào tài khoản!';
          setFeedback(okMsg);
          fireJackpotConfetti();
          toast.success(okMsg);
        } catch (err) {
          const msg =
            err instanceof Error
              ? err.message
              : isEnRef.current
                ? 'Could not verify PayPal payment right now.'
                : 'Không thể xác nhận giao dịch PayPal lúc này.';
          setCheckoutError(msg);
          setFeedback(msg);
          toast.error(msg);
        } finally {
          setBusy(false);
        }
      },
      onCancel: () => {
        const msg = isEnRef.current
          ? 'PayPal checkout cancelled. Your order can still be resumed.'
          : 'Bạn đã hủy cửa sổ thanh toán PayPal. Đơn hàng vẫn có thể thanh toán lại.';
        setCheckoutError(msg);
        setFeedback(msg);
      },
      onError: () => {
        const msg = isEnRef.current
          ? 'Could not initialize direct PayPal checkout.'
          : 'Không thể khởi tạo phiên thanh toán PayPal trực tiếp.';
        setCheckoutError(msg);
        setFeedback(msg);
        toast.error(msg);
      },
    });

    void buttons.render(container);

    return () => {
      if (buttons.close) {
        void buttons.close();
      }
      container.replaceChildren();
    };
  }, [
    activePayPalOrder,
    paypalSdkReady,
    activeModal,
    shopTab,
    checkoutModalState.open,
    checkoutModalState.provider,
    checkoutLoading,
  ]);

  // Poll VietQR order payment status automatically every 6s when an active VietQR order is displayed
  useEffect(() => {
    if (!activeOrder || !checkoutModalState.open || checkoutModalState.provider !== 'VIETQR') return;
    const timer = window.setInterval(() => {
      void liveOpsClient
        .verifyVietQrOrder(activeOrder.order.orderId)
        .then((res) => {
          if (res.status === 'PAID') {
            setActiveOrder(null);
            setCheckoutModalState((prev) => ({ ...prev, open: false }));
            setFeedback(res.message);
            fireJackpotConfetti();
            toast.success(res.message);
          }
        })
        .catch(() => {
          // Ignore background poll errors
        });
    }, 6000);
    return () => window.clearInterval(timer);
  }, [activeOrder, checkoutModalState.open, checkoutModalState.provider]);

  if (!activeModal) return null;

  const tr = (vi: string, en: string) => (isEn ? en : vi);
  /** Diamonds inside a message; nothing at all when there are none. */
  const kc = (n: number) => (n > 0 ? tr(` +${n} KC`, ` +${n} Gems`) : '');

  const runAction = async (
    fn: () => Promise<void>,
    successMessage?: string,
    celebration?: 'pirate' | 'jackpot'
  ) => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await fn();
      if (successMessage) {
        setFeedback(successMessage);
        toast.success(successMessage);
      }
      if (celebration === 'jackpot') {
        fireJackpotConfetti();
      } else if (celebration === 'pirate') {
        firePirateCelebration();
      }
    } catch (err) {
      const errMsg =
        err instanceof Error
          ? err.message
          : tr('Thao tác chưa hoàn tất.', 'Action could not be completed.');
      setFeedback(errMsg);
      toast.error(errMsg);
    } finally {
      setBusy(false);
    }
  };

  const handleSpinWheel = async () => {
    if (busy || wheelSpinning || !profile?.canSpinDailyWheel) return;
    if (wheelRewardTimeoutRef.current !== null) {
      window.clearTimeout(wheelRewardTimeoutRef.current);
      wheelRewardTimeoutRef.current = null;
    }
    setWheelSpinning(true);
    setBusy(true);
    setFeedback(null);
    setWheelRotation((prev) => prev + 1440 + Math.floor(Math.random() * 360));
    try {
      const prize = await liveOpsClient.claimRewardedAd('DAILY_PIRATE_WHEEL');
      const isJackpot =
        prize.bonusDiamonds >= 15 || prize.label.toLowerCase().includes('độc đắc');
      const displayLabel = isEn
        ? isJackpot
          ? `JACKPOT: +${prize.bonusGold.toLocaleString('en-US')} Gold + ${prize.bonusDiamonds} Gems!`
          : `+${prize.bonusGold.toLocaleString('en-US')} Gold + ${prize.bonusDiamonds} Gems`
        : prize.label;

      wheelRewardTimeoutRef.current = window.setTimeout(() => {
        wheelRewardTimeoutRef.current = null;
        setWheelSpinning(false);
        setBusy(false);
        setWheelRewardModal({
          title: isEn
            ? '🎉 CONGRATULATIONS! YOU WON'
            : '🎉 CHÚC MỪNG! BẠN NHẬN ĐƯỢC',
          label: displayLabel,
          gold: prize.bonusGold,
          diamonds: prize.bonusDiamonds,
          isDiamond: prize.bonusDiamonds > 0,
        });
        const wheelSuccessMsg = isEn
          ? `🎉 Congratulations! Treasure Wheel reward: ${displayLabel}`
          : `🎉 Chúc mừng! Vòng Quay Kho Báu trúng: ${prize.label}`;
        setFeedback(wheelSuccessMsg);
        fireJackpotConfetti();
        toast.success(wheelSuccessMsg);
      }, 2100);
    } catch (err) {
      setWheelSpinning(false);
      setBusy(false);
      const errMsg =
        err instanceof Error
          ? err.message
          : tr(
              'Không thể quay Vòng Quay Kho Báu lúc này.',
              'Could not spin the Treasure Wheel right now.'
            );
      setFeedback(errMsg);
      toast.error(errMsg);
    }
  };

  const openShopAtTab = (targetTab: ShopTabId) => {
    setShopTab(targetTab);
    if (activeModal !== 'SHOP_VIP') {
      onSwitchModal?.('SHOP_VIP');
    }
  };

  const openQuestsAtTab = (targetTab: QuestTabId) => {
    setQuestTab(targetTab);
    if (activeModal !== 'QUESTS_LOGIN') {
      onSwitchModal?.('QUESTS_LOGIN');
    }
  };

  const handleClaimDailyLogin30 = () => {
    const preClaimOwned = new Set<FighterId>([
      'luffy',
      ...(effectiveProfile?.ownedFighters ?? []),
    ]);
    void runAction(async () => {
      const r = await liveOpsClient.claimDailyLogin();
      if (r.profile) {
        setLocalProfilePatch(r.profile);
      }
      const catalogDay: LoginDayReward =
        THIRTY_DAY_LOGIN_REWARDS.find((d) => d.day === r.reward.day) ??
        (r.reward as LoginDayReward);
      const extRes = r as typeof r & {
        unlockedFighterId?: FighterId | null;
        wasDuplicateHero?: boolean;
        bonusGold?: number;
        bonusDiamonds?: number;
      };
      const heroId = catalogDay.rewardFighterId;
      const heroMeta = heroId ? FIGHTER_CATALOG[heroId] : null;
      const wasDup =
        typeof extRes.wasDuplicateHero === 'boolean'
          ? extRes.wasDuplicateHero
          : Boolean(heroId && preClaimOwned.has(heroId));
      const bountyPart =
        catalogDay.bountyBonus && catalogDay.bountyBonus > 0
          ? ` · +${formatBountyCompact(catalogDay.bountyBonus, lang)}`
          : '';

      const heroName = heroId ? getLocalizedFighterName(heroId, lang) : '';
      let msg: string;
      if (heroMeta) {
        msg = wasDup
          ? tr(
              `🎉 Điểm danh Ngày ${catalogDay.day}: +${r.reward.gold.toLocaleString('en-US')} Vàng${kc(r.reward.diamonds)}${bountyPart}! Tướng ${heroName} (Hạng ${heroMeta.tier}) đã sở hữu → Quy đổi thưởng trùng!`,
              `🎉 Day ${catalogDay.day} Login: +${r.reward.gold.toLocaleString('en-US')} Gold${kc(r.reward.diamonds)}${bountyPart}! Duplicate ${heroName} (Tier ${heroMeta.tier}) converted to bonus currency!`
            )
          : tr(
              `🎉 NỔ HŨ ĐIỂM DANH NGÀY ${catalogDay.day}: Nhận Tướng Vĩnh Viễn ${heroName} (Hạng ${heroMeta.tier}) +${r.reward.gold.toLocaleString('en-US')} Vàng${kc(r.reward.diamonds)}${bountyPart}!`,
              `🎉 DAY ${catalogDay.day} MILESTONE: Unlocked Permanent Hero ${heroName} (Tier ${heroMeta.tier}) +${r.reward.gold.toLocaleString('en-US')} Gold${kc(r.reward.diamonds)}${bountyPart}!`
            );
      } else if (catalogDay.rewardRuneId) {
        const runeMeta = getRuneById(catalogDay.rewardRuneId);
        const runeName = runeMeta
          ? stripRunePrefix(getLocalizedRuneName(runeMeta.id, runeMeta.name, lang))
          : catalogDay.rewardRuneId;
        msg = tr(
          `🎁 Điểm danh Ngày ${catalogDay.day} thành công: +${r.reward.gold.toLocaleString('en-US')} Vàng${kc(r.reward.diamonds)}${bountyPart} + Ngọc "${runeName}"!`,
          `🎁 Day ${catalogDay.day} Login claimed: +${r.reward.gold.toLocaleString('en-US')} Gold${kc(r.reward.diamonds)}${bountyPart} + Rune "${runeName}"!`
        );
      } else {
        msg = tr(
          `Điểm danh Ngày ${r.reward.day} thành công: +${r.reward.gold.toLocaleString('en-US')} Vàng${kc(r.reward.diamonds)}${bountyPart}!`,
          `Day ${r.reward.day} Login claimed: +${r.reward.gold.toLocaleString('en-US')} Gold${kc(r.reward.diamonds)}${bountyPart}!`
        );
      }

      setFeedback(msg);
      toast.success(msg);
      if (catalogDay.isMajorMilestone || heroMeta || r.reward.day === 7 || r.reward.day === 30) {
        fireJackpotConfetti();
      } else {
        firePirateCelebration();
      }
    });
  };

  const startPayPalOrderDirect = async (packageId: string) => {
    setCheckoutModalState({ open: true, provider: 'PAYPAL', packageId });
    setCheckoutLoading(true);
    setCheckoutError(null);
    setActiveOrder(null);
    setActivePayPalOrder(null);
    setBusy(true);
    setFeedback(null);
    try {
      const created = await liveOpsClient.createPayPalOrder(packageId);
      setActivePayPalOrder(created);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : tr('Không thể khởi tạo đơn PayPal lúc này.', 'Could not create PayPal order right now.');
      setCheckoutError(msg);
      setFeedback(msg);
      toast.error(msg);
    } finally {
      setCheckoutLoading(false);
      setBusy(false);
    }
  };

  const startVietQrOrderDirect = async (packageId: string) => {
    setCheckoutModalState({ open: true, provider: 'VIETQR', packageId });
    setCheckoutLoading(true);
    setCheckoutError(null);
    setActivePayPalOrder(null);
    setActiveOrder(null);
    setBusy(true);
    setFeedback(null);
    try {
      const ord = await liveOpsClient.createTopUpOrder(packageId, 'VIETQR');
      setActiveOrder(ord);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : tr('Không thể khởi tạo đơn VietQR lúc này.', 'Could not create VietQR order right now.');
      setCheckoutError(msg);
      setFeedback(msg);
      toast.error(msg);
    } finally {
      setCheckoutLoading(false);
      setBusy(false);
    }
  };

  const handleStartPayPalCheckout = (packageId: string) => {
    setCheckoutError(null);
    setCheckoutModalState({ open: true, provider: 'PAYPAL', packageId });
    if (profile?.isGuest !== false) {
      setCheckoutLoading(false);
      setActiveOrder(null);
      setActivePayPalOrder(null);
      return;
    }
    void startPayPalOrderDirect(packageId);
  };

  const handleStartVietQrCheckout = (packageId: string) => {
    setCheckoutError(null);
    setCheckoutModalState({ open: true, provider: 'VIETQR', packageId });
    if (profile?.isGuest !== false) {
      setCheckoutLoading(false);
      setActiveOrder(null);
      setActivePayPalOrder(null);
      return;
    }
    void startVietQrOrderDirect(packageId);
  };

  const ownedFighters = new Set<FighterId>(['luffy', ...(effectiveProfile?.ownedFighters ?? [])]);
  const weeklyFree = new Set<FighterId>(effectiveProfile?.weeklyFreeFighters ?? []);
  const fMeta = FIGHTER_CATALOG[focusedFighter] ?? FIGHTER_CATALOG.luffy;
  const rawLoadout = effectiveProfile?.loadouts?.[focusedFighter];
  const fLoadout = {
    fighterId: focusedFighter,
    equippedSkinId: rawLoadout?.equippedSkinId ?? 'skin_default',
    equippedSkill1Id: rawLoadout?.equippedSkill1Id ?? 'skill1_default',
    equippedSkill2Id: rawLoadout?.equippedSkill2Id ?? 'skill2_default',
    equippedKoEffectId: rawLoadout?.equippedKoEffectId ?? 'ko_default',
    unlockedMaxAwakenTier:
      rawLoadout?.unlockedMaxAwakenTier ?? (focusedFighter === 'luffy' ? 2 : 1),
    equippedRuneIds: normalizeRuneSlots(
      rawLoadout?.equippedRuneIds ?? [
        'rune_red_starter',
        null,
        'rune_purple_starter',
        null,
        'rune_green_starter',
        null,
      ]
    ),
    equippedScrollIds: rawLoadout?.equippedScrollIds ?? {},
  };

  const sHeroPoolIds = Array.from(
    new Set<FighterId>([
      ...CANONICAL_S_HERO_POOL_IDS,
      ...ALL_FIGHTER_IDS.filter(
        (fid) => FIGHTER_CATALOG[fid].tier === 'S' && !FIGHTER_CATALOG[fid].isFreeStarter
      ),
    ])
  );
  const sHeroTickets = Math.max(0, effectiveProfile?.sHeroTickets ?? 0);
  const claimedInviteEventIds = effectiveProfile?.claimedInviteEventIds ?? [];
  const mutualInviteCount = Math.max(
    effectiveProfile?.qualifiedInviteesCount ?? 0,
    effectiveProfile?.mutualInviteCount ?? 0
  );
  const readyInviteEventsCount = MUTUAL_INVITE_EVENTS.filter(
    (ev) => mutualInviteCount >= ev.count && !claimedInviteEventIds.includes(ev.id)
  ).length;

  const handleApplyFriendCode = () => {
    const trimmed = friendCodeInput.trim();
    if (!trimmed) {
      const warnMsg = tr(
        'Vui lòng nhập mã đồng đội hoặc mã cộng đồng NAKAMA trước khi xác nhận!',
        'Please enter a friend code or community code NAKAMA before confirming!'
      );
      setFeedback(warnMsg);
      toast.error(warnMsg);
      return;
    }
    void runAction(async () => {
      const res = await applyFriendReferralCodeSafe(trimmed, lang);
      if (res.profile) {
        setLocalProfilePatch(res.profile);
      }
      setFriendCodeInput('');
      const okMsg =
        res.message ??
        tr(
          `🎉 Xác nhận mã "${trimmed.toUpperCase()}" thành công! Đã nhận +1 Vé Triệu Hồi Tướng Hạng S!`,
          `🎉 Code "${trimmed.toUpperCase()}" applied! Received +1 S-Tier Hero Summon Ticket!`
        );
      setFeedback(okMsg);
      firePirateCelebration();
      toast.success(okMsg);
    });
  };

  const handleClaimMutualInviteEvent = (ev: MutualInviteMilestoneDef) => {
    void runAction(async () => {
      const res = await claimInviteEventSafe(ev.id, lang);
      if (res.profile) {
        setLocalProfilePatch(res.profile);
      }
      const evTitle = isEn ? ev.titleEn : ev.title;
      const okMsg =
        res.message ??
        tr(
          `🎁 Đã nhận ${evTitle}: +${ev.tickets} Vé Tướng S + ${ev.gold.toLocaleString('en-US')} Vàng + ${ev.diamonds} KC!`,
          `🎁 Claimed ${evTitle}: +${ev.tickets} S-Ticket(s) + ${ev.gold.toLocaleString('en-US')} Gold + ${ev.diamonds} Gems!`
        );
      setFeedback(okMsg);
      firePirateCelebration();
      toast.success(okMsg);
    });
  };

  const handleRollRandomSHero = async () => {
    if (busy || isRollingSHero || sHeroTickets <= 0) return;
    setBusy(true);
    setIsRollingSHero(true);
    setLastRolledSHero(null);
    setFeedback(null);

    let spinCursor = 0;
    setRollingPoolIndex(0);
    if (sHeroSpinIntervalRef.current !== null) {
      window.clearInterval(sHeroSpinIntervalRef.current);
    }
    sHeroSpinIntervalRef.current = window.setInterval(() => {
      spinCursor = (spinCursor + 1) % Math.max(1, sHeroPoolIds.length);
      setRollingPoolIndex(spinCursor);
    }, 90);

    try {
      const result = await rollRandomSHeroSafe(lang);
      if (sHeroSpinIntervalRef.current !== null) {
        window.clearInterval(sHeroSpinIntervalRef.current);
        sHeroSpinIntervalRef.current = null;
      }

      const targetIdx = Math.max(0, sHeroPoolIds.indexOf(result.rolledFighterId));
      const poolLen = Math.max(1, sHeroPoolIds.length);
      const totalSteps = poolLen + ((targetIdx - spinCursor + poolLen) % poolLen);

      await new Promise<void>((resolve) => {
        let step = 0;
        const stepSlowdown = () => {
          step += 1;
          const idx = (spinCursor + step) % poolLen;
          setRollingPoolIndex(idx);
          if (step >= totalSteps) {
            resolve();
            return;
          }
          const delay = 115 + step * 28;
          sHeroSpinTimeoutRef.current = window.setTimeout(stepSlowdown, delay);
        };
        sHeroSpinTimeoutRef.current = window.setTimeout(stepSlowdown, 110);
      });

      setRollingPoolIndex(targetIdx);
      if (result.profile) {
        setLocalProfilePatch(result.profile);
      }
      setLastRolledSHero(result);
      const summonedName = getLocalizedFighterName(result.rolledFighterId, lang);
      const summonMsg = result.wasDuplicate
        ? tr(
            `✨ Quay trúng Tướng Hạng S ${summonedName} (Đã sở hữu) → Quy đổi +${result.bonusGold.toLocaleString('en-US')} Vàng + ${result.bonusDiamonds} KC!`,
            `✨ Rolled S-Tier ${summonedName} (Duplicate) → Converted to +${result.bonusGold.toLocaleString('en-US')} Gold + ${result.bonusDiamonds} Gems!`
          )
        : tr(
            `🎉 CHÚC MỪNG! Triệu hồi thành công Tướng Hạng S vĩnh viễn: ${summonedName}!`,
            `🎉 CONGRATULATIONS! Permanently summoned S-Tier Hero: ${summonedName}!`
          );
      setFeedback(summonMsg);
      if (result.wasDuplicate) {
        firePirateCelebration();
      } else {
        fireJackpotConfetti();
      }
      toast.success(summonMsg);
    } catch (err) {
      if (sHeroSpinIntervalRef.current !== null) {
        window.clearInterval(sHeroSpinIntervalRef.current);
        sHeroSpinIntervalRef.current = null;
      }
      setRollingPoolIndex(null);
      const errMsg =
        err instanceof Error
          ? err.message
          : tr('Không thể quay Tướng Hạng S lúc này.', 'Could not summon S-Tier Hero right now.');
      setFeedback(errMsg);
      toast.error(errMsg);
    } finally {
      setIsRollingSHero(false);
      setBusy(false);
    }
  };

  const renderMutualFriendSHeroSection = () => {
    const ownCode = effectiveProfile?.referralCode ?? 'GLD777';
    const hasEnteredPartnerCode =
      Boolean(effectiveProfile?.referredByUid) ||
      claimedInviteEventIds.includes('inv_enter_partner_code');
    const rolledMeta = lastRolledSHero
      ? (FIGHTER_CATALOG[lastRolledSHero.rolledFighterId] ?? FIGHTER_CATALOG.zoro)
      : null;

    return (
      <div
        data-testid="mutual-friend-s-hero-section"
        className="space-y-4 overflow-hidden rounded-2xl border-2 border-amber-400/55 bg-gradient-to-br from-[#1b142d] via-[#101c36] to-[#0a1224] p-4 sm:p-5 shadow-2xl"
      >
        {/* Top Title Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
          <div className="min-w-0 flex-1">
            <div className="inline-flex max-w-full flex-wrap items-center gap-2 rounded-full border border-amber-400/50 bg-amber-400/15 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-amber-300">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span className="break-words">
                {tr(
                  'SỰ KIỆN LIÊN MINH ĐẶC BIỆT · CHỈ RANDOM TƯỚNG HẠNG S',
                  'SPECIAL ALLIANCE EVENT · 100% S-TIER HERO SUMMON'
                )}
              </span>
            </div>
            <h3 className="mt-1.5 break-words font-display text-lg sm:text-xl font-black text-white">
              {tr(
                'Sự Kiện Nhập Mã Chéo & Vòng Quay Triệu Hồi Tướng Hạng S',
                'Mutual Friend Code Exchange & S-Tier Hero Summon Wheel'
              )}
            </h3>
            <p className="mt-0.5 break-words text-xs text-slate-300">
              {tr(
                'Mời đồng đội nhập mã của nhau để tích Vé Triệu Hồi & mở ngẫu nhiên 100% tướng bậc S (bảo toàn độ hiếm các bậc SS / SSS / SSS+)!',
                'Exchange friend codes to earn Summon Tickets & roll 100% S-Tier Fighters (preserving SS / SSS / SSS+ rarity prestige)!'
              )}
            </p>
          </div>

          <div className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-amber-400/60 bg-slate-950/90 px-3.5 py-2 shadow-lg">
            <Ticket className="h-4 w-4 shrink-0 text-amber-400" />
            <span
              data-testid="s-hero-ticket-counter"
              className="font-mono text-xs sm:text-sm font-black text-amber-300 tabular-nums"
            >
              {tr('Vé Tướng S Đang Có:', 'S-Hero Tickets:')} {sHeroTickets}
            </span>
          </div>
        </div>

        {/* 1. Nhập Mã Đồng Đội Nhận Ngay Vé Quay Tướng S + Own Code Card */}
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
          {/* Friend Code Input Box */}
          <div className="min-w-0 overflow-hidden lg:col-span-7 rounded-xl border border-cyan-400/35 bg-slate-950/80 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 break-words text-xs font-black uppercase tracking-wide text-cyan-300">
                {tr(
                  '1. Nhập Mã Đồng Đội Nhận Ngay Vé Quay Tướng S',
                  '1. Enter Friend Code for an Instant S-Hero Ticket'
                )}
              </div>
              {hasEnteredPartnerCode ? (
                <span className="shrink-0 rounded-md border border-emerald-400/45 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                  {tr('✓ Đã nhận +1 Vé Tướng S nhập mã', '✓ Claimed +1 Code S-Ticket')}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setFriendCodeInput('NAKAMA')}
                  className="shrink-0 rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                >
                  {tr('Điền nhanh: NAKAMA', 'Quick Fill: NAKAMA')}
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 min-w-0">
              <input
                type="text"
                data-testid="friend-referral-code-input"
                value={friendCodeInput}
                disabled={hasEnteredPartnerCode}
                onChange={(e) => setFriendCodeInput(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !hasEnteredPartnerCode) {
                    e.preventDefault();
                    handleApplyFriendCode();
                  }
                }}
                maxLength={20}
                placeholder={
                  hasEnteredPartnerCode
                    ? tr('Đã xác nhận mã đồng đội (+1 Vé Tướng S)', 'Friend code applied (+1 S-Hero Ticket)')
                    : tr('VD: mã của bạn bè hoặc mã cộng đồng NAKAMA', 'e.g., friend code or community code NAKAMA')
                }
                className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-[#070b16] px-3.5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-white placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-slate-400 focus:border-amber-400 focus:outline-none disabled:opacity-65"
              />
              <button
                type="button"
                disabled={busy || hasEnteredPartnerCode}
                data-testid="apply-friend-code-btn"
                onClick={handleApplyFriendCode}
                className="inline-flex shrink-0 max-w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 px-3.5 py-2.5 text-xs font-black text-slate-950 cursor-pointer disabled:opacity-50 shadow-lg shadow-amber-500/20"
              >
                <Gift className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  {hasEnteredPartnerCode
                    ? tr('✓ Đã Nhận +1 Vé Tướng S', '✓ Claimed +1 S-Ticket')
                    : tr('Xác Nhận Nhập Mã (+1 Vé Tướng S)', 'Confirm Code (+1 S-Ticket)')}
                </span>
              </button>
            </div>

            <p className="break-words text-[11px] text-slate-400">
              {isEn ? (
                <>
                  Enter a friend&apos;s invite code or community code to activate your bond bonus
                  and get <strong className="text-amber-300">+1 S-Tier Hero Summon Ticket</strong>!
                </>
              ) : (
                <>
                  Nhập mã mời của bạn bè hoặc mã cộng đồng để kích hoạt quà kết nghĩa và nhận ngay{' '}
                  <strong className="text-amber-300">+1 Vé Triệu Hồi Tướng Hạng S</strong>!
                </>
              )}
            </p>
          </div>

          {/* Own Referral Code Card */}
          <div className="min-w-0 overflow-hidden lg:col-span-5 flex flex-col justify-between rounded-xl border border-amber-400/45 bg-gradient-to-br from-amber-500/15 via-slate-950/85 to-slate-950/90 p-4 gap-2.5">
            <div className="min-w-0">
              <div className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                {tr('Mã Mời Cá Nhân Của Bạn', 'Your Personal Invite Code')}
              </div>
              <div className="mt-1.5 flex min-w-0 items-center justify-between gap-2 overflow-hidden rounded-lg border border-amber-400/40 bg-black/55 px-3 py-2">
                <span
                  data-testid="own-referral-code-value"
                  title={ownCode}
                  className="min-w-0 flex-1 truncate font-mono text-base sm:text-lg font-black tracking-widest text-amber-300 select-all"
                >
                  {ownCode}
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="copy-own-referral-code-btn"
                    onClick={async () => {
                      try {
                        await navigator.clipboard?.writeText(ownCode);
                        setCopiedOwnCode(true);
                        window.setTimeout(() => setCopiedOwnCode(false), 2000);
                      } catch {
                        // Ignore clipboard failures
                      }
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-400 hover:bg-amber-300 px-3 py-1.5 text-xs font-black text-slate-950 whitespace-nowrap cursor-pointer"
                  >
                    {copiedOwnCode ? (
                      <>
                        <Check className="h-3.5 w-3.5 shrink-0" />
                        <span>{tr('Đã Chép Mã', 'Copied')}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 shrink-0" />
                        <span>{tr('Sao Chép Mã', 'Copy Code')}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <p className="break-words text-[11px] leading-relaxed text-amber-100/90">
              {tr(
                'Gửi mã này cho bạn bè nhập chéo: Cả 2 cùng nhận tiến độ Vé Triệu Hồi Tướng Hạng S!',
                'Share this code with friends: both captains advance toward bonus S-Hero Summon Tickets!'
              )}
            </p>
          </div>
        </div>

        {/* 2. Chuỗi Sự Kiện Liên Minh Hải Tặc (4 Mốc Mời Chéo) */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-300">
              <Users className="h-4 w-4" />
              <span>
                {tr(
                  '2. Chuỗi Sự Kiện Liên Minh Hải Tặc (4 Mốc Mời Chéo)',
                  '2. Pirate Alliance Event Chain (4 Referral Milestones)'
                )}
              </span>
            </div>
            <span className="rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-cyan-200">
              {tr('Tiến độ hiện tại:', 'Current Progress:')} {mutualInviteCount}{' '}
              {tr('Đồng Đội', 'Nakama')}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {MUTUAL_INVITE_EVENTS.map((ev) => {
              const claimed = claimedInviteEventIds.includes(ev.id);
              const ready = mutualInviteCount >= ev.count;
              const pct = Math.min(100, Math.round((mutualInviteCount / ev.count) * 100));

              return (
                <div
                  key={ev.id}
                  data-testid={`invite-event-card-${ev.id}`}
                  className={`flex flex-col justify-between rounded-xl border p-3.5 transition-all ${
                    claimed
                      ? 'border-emerald-500/35 bg-emerald-950/20'
                      : ready
                        ? 'border-amber-400 bg-amber-500/15 shadow-lg shadow-amber-500/15'
                        : 'border-white/12 bg-slate-950/80'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="rounded px-2 py-0.5 text-[10px] font-black uppercase"
                        style={{
                          backgroundColor: `${ev.accentHex}28`,
                          color: ev.accentHex,
                        }}
                      >
                        {isEn ? ev.titleEn : ev.title}
                      </span>
                      <span className="font-mono text-[11px] font-bold text-slate-300">
                        {Math.min(mutualInviteCount, ev.count)}/{ev.count}
                      </span>
                    </div>

                    <div className="mt-1.5 text-xs font-bold text-white">
                      {isEn ? ev.subtitleEn : ev.subtitle}
                    </div>

                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-400 to-cyan-400 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="mt-2.5 space-y-1 font-mono text-[11px] font-bold">
                      <div className="inline-flex items-center gap-1 rounded bg-amber-400/20 border border-amber-400/40 px-2 py-0.5 text-amber-200">
                        🎫 +{ev.tickets} {tr('Vé Tướng S', 'S-Ticket(s)')}
                      </div>
                      <div className="text-cyan-200">
                        <CoinMark /> +{ev.gold.toLocaleString('en-US')} {tr('Vàng', 'Gold')} + <GemMark /> {ev.diamonds}{' '}
                        {tr('KC', 'Gems')}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busy || !ready || claimed}
                    data-testid={`claim-invite-event-${ev.id}`}
                    onClick={() => handleClaimMutualInviteEvent(ev)}
                    className={`mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-lg py-2 px-2 text-xs font-black cursor-pointer transition-colors ${
                      claimed
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : ready
                          ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                          : 'bg-slate-900 text-slate-500'
                    }`}
                  >
                    {claimed ? (
                      <>
                        <Check className="h-3.5 w-3.5 shrink-0" />
                        <span>{tr('Đã Nhận Mốc', 'Claimed')}</span>
                      </>
                    ) : ready ? (
                      <>
                        <Gift className="h-3.5 w-3.5 shrink-0" />
                        <span>{tr(`Nhận Ngay (+${ev.tickets} Vé S)`, `Claim (+${ev.tickets} S-Tix)`)}</span>
                      </>
                    ) : (
                      <span>{tr(`Cần ${ev.count} Đồng Đội`, `Need ${ev.count} Nakama`)}</span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* 3. Rương / Vòng Quay Ngẫu Nhiên Tướng Hạng S (100% CHỈ RA TƯỚNG HẠNG S) */}
        <div className="overflow-hidden rounded-2xl border border-amber-400/50 bg-[#090f1f]/95 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <span className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-md border border-amber-300/60 bg-gradient-to-r from-amber-400/25 via-yellow-400/20 to-amber-500/25 px-2.5 py-1 text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-amber-200">
                <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span className="break-words">
                  {tr(
                    'CHỈ RANDOM TƯỚNG HẠNG S · BẢO TOÀN ĐỘ HIẾM SS / SSS / SSS+',
                    'S-TIER ONLY SUMMON · PROTECTS SS / SSS / SSS+ RARITY'
                  )}
                </span>
              </span>
              <h4 className="mt-1.5 break-words font-display text-base sm:text-lg font-black text-white">
                {tr(
                  '3. Rương / Vòng Quay Ngẫu Nhiên Tướng Hạng S (100% CHỈ RA TƯỚNG HẠNG S)',
                  '3. S-Tier Hero Random Summon Chest (100% Guaranteed S-Tier)'
                )}
              </h4>
            </div>

            <div className="flex min-w-0 max-w-full flex-col sm:items-end gap-1">
              <button
                type="button"
                disabled={busy || isRollingSHero || sHeroTickets <= 0}
                data-testid="roll-random-s-hero-btn"
                onClick={() => void handleRollRandomSHero()}
                className="inline-flex max-w-full items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-400 hover:bg-amber-300 px-5 py-2.5 text-xs sm:text-sm font-black text-stone-950 cursor-pointer disabled:opacity-45 shadow-lg shadow-amber-500/20 transition-all"
              >
                <Sparkles className={`h-4 w-4 shrink-0 ${isRollingSHero ? 'animate-spin' : ''}`} />
                <span className="truncate">
                  {isRollingSHero
                    ? tr('Đang Triệu Hồi Tướng Hạng S...', 'Summoning S-Tier Hero...')
                    : tr('Quay Ngẫu Nhiên Tướng Hạng S (1 Vé)', 'Summon Random S-Tier Hero (1 Ticket)')}
                </span>
              </button>
              <span className="break-words text-[11px] font-mono text-slate-400">
                {sHeroTickets > 0
                  ? tr(
                      `Sẵn sàng triệu hồi (${sHeroTickets} vé khả dụng)`,
                      `Ready to summon (${sHeroTickets} ticket(s) available)`
                    )
                  : tr(
                      'Nhập mã đồng đội hoặc nhận mốc Liên Minh để lấy Vé Tướng S!',
                      'Enter a friend code or claim Alliance milestones to earn S-Hero Tickets!'
                    )}
              </span>
            </div>
          </div>

          {/* S-Tier Hero Pool Portraits Slot Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {sHeroPoolIds.map((fid, idx) => {
              const hero = FIGHTER_CATALOG[fid] ?? FIGHTER_CATALOG.zoro;
              const isHeroOwned = ownedFighters.has(fid);
              const isHighlighted = rollingPoolIndex === idx;
              const isJustWon =
                !isRollingSHero && lastRolledSHero?.rolledFighterId === fid;

              return (
                <div
                  key={fid}
                  data-testid={`s-hero-pool-card-${fid}`}
                  className={`relative overflow-hidden rounded-xl border-2 transition-all duration-150 ${
                    isHighlighted
                      ? 'scale-[1.03] border-amber-300 ring-4 ring-amber-400/60 shadow-[0_0_26px_rgba(251,191,36,0.55)]'
                      : isJustWon
                        ? 'border-emerald-400 ring-2 ring-emerald-400/50'
                        : 'border-amber-400/25 bg-[#10182b]'
                  }`}
                >
                  <div className="relative aspect-[3/4] w-full">
                    <CharacterPortrait
                      id={fid}
                      alt={getLocalizedFighterName(fid, lang)}
                      className="h-full w-full"
                      imgClassName="h-full w-full object-cover object-[50%_15%]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-transparent" />
                    {isHighlighted && (
                      <div className="absolute inset-0 bg-amber-400/20 pointer-events-none animate-pulse" />
                    )}
                    <div className="absolute inset-x-0 top-0 flex items-center justify-between px-2.5 pt-2 text-[10px] font-black">
                      <span className="rounded bg-amber-400 px-1.5 py-0.5 font-mono text-stone-950 shadow">
                        {tr('HẠNG S', 'S-TIER')}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 ${
                          isHeroOwned
                            ? 'bg-emerald-500/85 text-stone-950'
                            : 'bg-slate-950/85 text-amber-300 border border-amber-400/40'
                        }`}
                      >
                        {isHeroOwned ? tr('✓ Đã Có', '✓ Owned') : tr('Chưa Sở Hữu', 'Unowned')}
                      </span>
                    </div>
                    <div className="absolute inset-x-0 bottom-0 p-2.5">
                      <div className="truncate text-sm font-black text-white">
                        {getLocalizedFighterName(fid, lang)}
                      </div>
                      <div className="truncate text-[10px] text-amber-200/90">
                        {getLocalizedFighterEpithet(fid, lang)}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Celebration Reveal Card on Won S-Tier Hero */}
          {lastRolledSHero && rolledMeta && (
            <div
              data-testid="s-hero-roll-celebration-card"
              className="flex flex-col sm:flex-row items-center justify-between gap-4 overflow-hidden rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-amber-500/25 via-emerald-500/15 to-cyan-500/20 p-4 shadow-2xl"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3.5">
                <div className="h-20 w-16 shrink-0 overflow-hidden rounded-xl border-2 border-amber-300 shadow-lg">
                  <CharacterPortrait
                    id={lastRolledSHero.rolledFighterId}
                    className="h-full w-full"
                    imgClassName="h-full w-full object-cover object-[50%_15%]"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-black uppercase text-stone-950">
                    <span className="truncate">
                      {lastRolledSHero.wasDuplicate
                        ? tr(
                            '✨ TƯỚNG S TRÙNG · NHẬN BÙ VÀNG & KIM CƯƠNG',
                            '✨ DUPLICATE S-HERO · CONVERTED TO GOLD & GEMS'
                          )
                        : tr(
                            '🎉 NỔ HŨ TRIỆU HỒI TƯỚNG HẠNG S VĨNH VIỄN!',
                            '🎉 JACKPOT! PERMANENT S-TIER HERO SUMMONED!'
                          )}
                    </span>
                  </div>
                  <div className="mt-1 break-words font-display text-lg sm:text-xl font-black text-white">
                    {getLocalizedFighterName(lastRolledSHero.rolledFighterId, lang)} · {tr('Hạng S', 'S-Tier')}
                  </div>
                  <div className="break-words text-xs text-amber-100">
                    {lastRolledSHero.wasDuplicate
                      ? tr(
                          `Bạn đã sở hữu ${getLocalizedFighterName(lastRolledSHero.rolledFighterId, lang)} → Nhận thưởng quy đổi +${lastRolledSHero.bonusGold.toLocaleString('en-US')} Vàng & +${lastRolledSHero.bonusDiamonds} KC!`,
                          `You already own ${getLocalizedFighterName(lastRolledSHero.rolledFighterId, lang)} → Converted into +${lastRolledSHero.bonusGold.toLocaleString('en-US')} Gold & +${lastRolledSHero.bonusDiamonds} Gems!`
                        )
                      : tr(
                          `Đã mở khóa vĩnh viễn ${getLocalizedFighterName(lastRolledSHero.rolledFighterId, lang)} vào Kho Tướng của bạn!`,
                          `Permanently unlocked ${getLocalizedFighterName(lastRolledSHero.rolledFighterId, lang)} in your Fighter Roster!`
                        )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 max-w-full shrink-0">
                {onInspectHero && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectShowcaseFighter(lastRolledSHero.rolledFighterId);
                      onInspectHero(lastRolledSHero.rolledFighterId);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-2 text-xs font-black text-stone-950 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    {tr('Xem & Biến Hình 3D Ngay', 'Inspect & 3D Transform')}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const postTsLuffyFighterId = 'luffy_post_ts' as FighterId;
  const hasPostTsLuffy = Boolean(
    profile?.ownedFighters?.includes('luffy_post_ts' as FighterId) ||
      effectiveProfile?.ownedFighters?.includes(postTsLuffyFighterId)
  );

  const handleOpenPetSanctuary = () => {
    onClose();
    window.dispatchEvent(new CustomEvent('gld:open-pet-sanctuary'));
  };

  const renderFirstTopUpPostTsLuffyBanner = (inTopUpTab: boolean) => {
    const formHighlights = [
      {
        key: 'haki',
        label: tr('⚡ Tam Đại Haki & Red Hawk (SS)', '⚡ Triple Haki & Red Hawk (SS)'),
        imgSrc: '/assets/portraits/luffy_post_ts.jpg?v=wano2',
        tone: 'border-rose-400/50 bg-rose-500/15 text-rose-200',
      },
      {
        key: 'boundman',
        label: '🦍 Gear 4: Boundman (SS)',
        imgSrc: '/assets/portraits/forms/luffy_gear4_boundman.jpg',
        tone: 'border-orange-400/50 bg-orange-500/15 text-orange-200',
      },
      {
        key: 'snakeman',
        label: '🐍 Gear 4: Snakeman (SS)',
        imgSrc: '/assets/portraits/forms/luffy_gear4_snakeman.jpg',
        tone: 'border-purple-400/50 bg-purple-500/15 text-purple-200',
      },
      {
        key: 'nika',
        label: tr('☀️ Gear 5: Thần Mặt Trời Nika (SSS+)', '☀️ Gear 5: Sun God Nika (SSS+)'),
        imgSrc: '/assets/portraits/luffy_gear5_portrait_1796452155469.jpg',
        tone: 'border-amber-300/70 bg-amber-400/20 text-amber-200',
      },
    ];

    const resolvedPortraitSrc =
      postTsLuffyImgFallback === 'primary'
        ? '/assets/portraits/luffy_post_ts.jpg?v=wano2'
        : '/assets/portraits/luffy_anime_portrait_1796452148649.jpg';

    return (
      <div
        data-testid="first-topup-luffy-banner"
        className="relative overflow-hidden rounded-2xl border-2 border-amber-400/70 bg-gradient-to-br from-[#2a0f22] via-[#171836] to-[#0c162b] p-4 sm:p-5 shadow-[0_0_36px_rgba(251,191,36,0.18)]"
      >
        {/* Subtle Conqueror Haki & Sun God Nika Radial Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-60 w-60 rounded-full bg-amber-400/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -left-12 h-52 w-52 rounded-full bg-rose-500/15 blur-3xl"
        />

        <div className="relative flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
          {/* Anime Portrait Showcase + SS -> SSS+ Details */}
          <div className="flex min-w-0 flex-1 flex-col sm:flex-row items-start sm:items-center gap-4">
            {/* Anime-Illustrated Luffy Post-TS Portrait Frame with Graceful onError Fallback */}
            <div className="relative mx-auto sm:mx-0 h-44 w-36 sm:h-48 sm:w-38 shrink-0 overflow-hidden rounded-2xl border-2 border-amber-300 bg-slate-950 shadow-[0_0_24px_rgba(251,191,36,0.4)]">
              {postTsLuffyImgFallback !== 'emblem' ? (
                <img
                  src={resolvedPortraitSrc}
                  alt="Monkey D. Luffy (Timeskip · SS → Gear 5 Nika SSS+)"
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setPostTsLuffyImgFallback((prev) =>
                      prev === 'primary' ? 'secondary' : 'emblem'
                    )
                  }
                  className="h-full w-full object-cover object-[50%_15%]"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-amber-500/30 via-rose-900/40 to-slate-950 p-2 text-center">
                  <VipPirateCrownArt tier={6} className="h-16 w-16" />
                  <span className="mt-1 font-display text-xs font-black text-amber-200">
                    LUFFY SS → SSS+
                  </span>
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
              <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-1 px-2 pt-2">
                <span className="rounded-md bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 px-1.5 py-0.5 font-mono text-[10px] font-black text-stone-950 shadow">
                  SS → NIKA SSS+
                </span>
                <span className="rounded-md border border-rose-400/60 bg-rose-600/85 px-1.5 py-0.5 text-[9px] font-black text-white">
                  {tr('NẠP ĐẦU', '1ST TOP-UP')}
                </span>
              </div>
              <div className="absolute inset-x-0 bottom-0 p-2 text-center">
                <div className="truncate text-[11px] font-black text-amber-200">
                  {tr('Tam Đại Haki Cấp Cao', 'Advanced Triple Haki')}
                </div>
                <div className="font-mono text-[10px] font-bold text-white/90">
                  3,000,000,000 ฿
                </div>
              </div>
            </div>

            {/* Heroic Headline & Feature Highlights */}
            <div className="min-w-0 flex-1 space-y-2">
              <div className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-full border border-amber-300/60 bg-gradient-to-r from-rose-500/30 via-amber-400/25 to-orange-500/30 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-amber-200">
                <Zap className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span className="break-words">
                  {tr(
                    'ĐẶC QUYỀN NẠP LẦN ĐẦU — LUFFY TIMESKIP (SS) & TIẾN HÓA NIKA (SSS+)',
                    'FIRST TOP-UP BONUS — LUFFY TIMESKIP (SS) & NIKA AWAKENING (SSS+)'
                  )}
                </span>
              </div>

              <h3 className="break-words font-display text-lg sm:text-xl font-black leading-snug text-white">
                {isEn ? (
                  <>
                    Unlock{' '}
                    <span className="text-amber-300">Monkey D. Luffy (Timeskip)</span> Permanently
                    on Your Very First Top-Up!
                  </>
                ) : (
                  <>
                    Tặng Vĩnh Viễn{' '}
                    <span className="text-amber-300">Monkey D. Luffy (Timeskip)</span> Ngay Ở Bất
                    Kỳ Gói Nạp Đầu Tiên!
                  </>
                )}
              </h3>

              <ul className="space-y-1 text-xs leading-relaxed text-slate-200">
                <li className="flex items-start gap-2 min-w-0">
                  <span className="mt-0.5 shrink-0 text-amber-300">★</span>
                  <span className="min-w-0 break-words">
                    {isEn ? (
                      <>
                        <strong className="text-white">
                          Permanently unlock Triple-Haki Luffy Timeskip (SS)
                        </strong>{' '}
                        — evolve into{' '}
                        <strong className="text-orange-300">Gear 4 Boundman / Snakeman (SS)</strong>{' '}
                        &amp;{' '}
                        <strong className="text-amber-300">Gear 5 Sun God Nika (SSS+)</strong> with
                        any first top-up pack!
                      </>
                    ) : (
                      <>
                        <strong className="text-white">
                          Mở khóa vĩnh viễn Luffy Timeskip Tam Đại Haki (SS)
                        </strong>{' '}
                        — tiến hóa thẳng lên{' '}
                        <strong className="text-orange-300">Gear 4 Boundman / Snakeman (SS)</strong>{' '}
                        &amp;{' '}
                        <strong className="text-amber-300">
                          Gear 5 Thần Mặt Trời Nika (SSS+)
                        </strong>{' '}
                        ngay ở bất kỳ gói nạp đầu tiên!
                      </>
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2 min-w-0">
                  <span className="mt-0.5 shrink-0 text-cyan-300"><GemMark /></span>
                  <span className="min-w-0 break-words">
                    {isEn ? (
                      <>
                        <strong className="text-cyan-200">Plus 2X First Top-Up Gems</strong> +
                        cumulative VIP Points unlocking{' '}
                        <strong className="text-amber-300">VIP Tiers 1–6</strong>!
                      </>
                    ) : (
                      <>
                        <strong className="text-cyan-200">
                          Nhận thêm X2 Kim Cương lần đầu
                        </strong>{' '}
                        + Điểm VIP tích lũy mở khóa{' '}
                        <strong className="text-amber-300">Đặc Quyền VIP 1–12</strong>!
                      </>
                    )}
                  </span>
                </li>
              </ul>

              {/* Awakening Form Visual Strip */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {formHighlights.map((fh) => (
                  <span
                    key={fh.key}
                    className={`inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-black ${fh.tone}`}
                  >
                    {!failedMiniFormImgs[fh.key] && (
                      <img
                        src={fh.imgSrc}
                        alt={fh.label}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedMiniFormImgs((prev) => ({ ...prev, [fh.key]: true }))
                        }
                        className="h-4 w-4 shrink-0 rounded-full border border-white/40 object-cover"
                      />
                    )}
                    <span className="truncate">{fh.label}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Right Status Badge / Glowing CTA */}
          <div className="flex w-full xl:w-auto shrink-0 flex-col items-stretch sm:items-end justify-center gap-2 border-t border-white/10 pt-3 xl:border-t-0 xl:pt-0">
            {hasPostTsLuffy ? (
              <>
                <div
                  data-testid="first-topup-luffy-claimed"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-emerald-400/70 bg-emerald-500/20 px-4 py-2.5 text-xs sm:text-sm font-black text-emerald-200 shadow-lg"
                >
                  <Check className="h-4 w-4 shrink-0 text-emerald-300" />
                  <span>{tr('ĐÃ NHẬN LUFFY SAU TIME-SKIP', 'POST-TIMESKIP LUFFY CLAIMED')}</span>
                </div>
                {onInspectHero && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectShowcaseFighter(postTsLuffyFighterId);
                      onInspectHero(postTsLuffyFighterId);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-2 text-xs font-black text-stone-950 cursor-pointer transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {tr('Biến Hình Gear 4 & Gear 5 Ngay', 'Transform Gear 4 & Gear 5 Now')}
                    </span>
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  data-testid="first-topup-luffy-cta"
                  onClick={() => {
                    if (!inTopUpTab) {
                      openShopAtTab('TOPUP');
                    } else {
                      const pkgGrid = document.getElementById('topup-packages-grid');
                      if (pkgGrid) {
                        pkgGrid.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                      } else {
                        handleStartVietQrCheckout('pack_diamonds_120');
                      }
                    }
                  }}
                  className="inline-flex max-w-full items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-400 hover:bg-amber-300 px-5 py-3 text-xs sm:text-sm font-black text-stone-950 shadow-[0_6px_22px_rgba(251,191,36,0.35)] transition-all cursor-pointer"
                >
                  <Zap className="h-4 w-4 shrink-0" />
                  <span className="truncate">
                    {tr('Nạp Bất Kỳ Gói Nào Để Nhận Ngay', 'Top Up Any Pack to Claim Now')}
                  </span>
                </button>
                {inTopUpTab ? (
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleStartVietQrCheckout('pack_diamonds_120')}
                      className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/50 bg-cyan-500/20 hover:bg-cyan-500/30 px-3 py-1.5 text-[11px] font-bold text-cyan-200 cursor-pointer"
                    >
                      <QrCode className="h-3.5 w-3.5 shrink-0" />
                      <span>{tr('Gói Khởi Điểm 25,000đ', 'Starter Pack 25,000đ')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleStartPayPalCheckout('pack_diamonds_120')}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#ffc439] hover:bg-[#f4b728] px-3 py-1.5 text-[11px] font-black text-slate-950 cursor-pointer"
                    >
                      <CreditCard className="h-3.5 w-3.5 shrink-0" />
                      <span>PayPal $0.99</span>
                    </button>
                  </div>
                ) : (
                  <span className="text-center sm:text-right font-mono text-[11px] text-amber-200/90">
                    {tr(
                      'Áp dụng cho mọi gói từ 25,000đ ($0.99) · Nhận vĩnh viễn!',
                      'Applies to any pack from $0.99 · Permanent unlock!'
                    )}
                  </span>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderPetSanctuaryPromoCard = () => {
    const companionBadges = [
      { label: '🦌 Chopper Chibi', tag: tr('Sự Kiện Free', 'Free Event'), cls: 'border-pink-400/45 bg-pink-500/15 text-pink-200' },
      { label: tr('🦭 Hải Cẩu Kung-Fu Dugong', '🦭 Kung-Fu Dugong'), tag: tr('Cày Free', 'Free Grind'), cls: 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200' },
      { label: '🐳 Laboon', tag: tr('Sự Kiện', 'Event'), cls: 'border-sky-400/45 bg-sky-500/15 text-sky-200' },
      { label: '🐻‍❄️ Bepo', tag: tr('Liên Minh', 'Alliance'), cls: 'border-orange-400/45 bg-orange-500/15 text-orange-200' },
      { label: '🐤 Karoo', tag: tr('Tốc Chiến', 'Blitz'), cls: 'border-yellow-400/45 bg-yellow-500/15 text-yellow-200' },
      { label: '⚡ Zeus', tag: tr('Thần Thú KC', 'Gem Beast'), cls: 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200' },
      { label: '🔥 Prometheus', tag: tr('Thần Thú KC', 'Gem Beast'), cls: 'border-rose-400/50 bg-rose-500/15 text-rose-200' },
      { label: '🦁 Sunny Spirit', tag: tr('Thần Thú VIP', 'VIP Beast'), cls: 'border-amber-300/65 bg-amber-400/20 text-amber-200' },
    ];

    return (
      <div
        data-testid="pet-sanctuary-promo-card"
        className="relative overflow-hidden rounded-2xl border-2 border-pink-400/50 bg-gradient-to-r from-[#241332] via-[#13203b] to-[#12262e] p-4 sm:p-5 shadow-xl"
      >
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex min-w-0 flex-1 flex-col sm:flex-row items-start sm:items-center gap-4">
            <PetSanctuaryEmblemArt className="h-20 w-20 mx-auto sm:mx-0" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-full border border-pink-400/50 bg-pink-500/20 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-pink-200">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span className="break-words">
                  {tr('🐾 VƯỜN THÚ CƯNG & LINH VẬT ĐỒNG HÀNH 3D', '🐾 3D COMPANION PETS & SPIRIT SANCTUARY')}
                </span>
              </div>
              <h3 className="break-words font-display text-lg sm:text-xl font-black text-white">
                {tr('🐾 Khu Bảo Tồn Thú Cưng & Linh Vật Anime', '🐾 Anime Companion Pet & Mascot Sanctuary')}
              </h3>
              <p className="break-words text-xs leading-relaxed text-slate-200">
                {isEn ? (
                  <>
                    Collect &amp; summon companions that follow your fighter in the 3D Lobby &amp;
                    Arena:{' '}
                    <strong className="text-emerald-300">free event-earnable pets</strong> alongside{' '}
                    <strong className="text-amber-300">VIP / Gem Mythic Spirits</strong> with
                    legendary auras!
                  </>
                ) : (
                  <>
                    Sưu tầm &amp; triệu hồi bạn đồng hành bước theo Đấu Sĩ ngoài Sảnh 3D &amp; Đấu
                    Trường:{' '}
                    <strong className="text-emerald-300">
                      vừa có thú cưng cày Sự Kiện miễn phí
                    </strong>
                    , vừa có{' '}
                    <strong className="text-amber-300">Thần Thú VIP / Kim Cương</strong> tỏa hào
                    quang huyền thoại!
                  </>
                )}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {companionBadges.map((pet) => (
                  <span
                    key={pet.label}
                    className={`inline-flex max-w-full items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${pet.cls}`}
                  >
                    <span className="truncate">{pet.label}</span>
                    <span className="shrink-0 rounded bg-black/40 px-1 py-0.2 font-mono text-[9px] uppercase">
                      {pet.tag}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-stretch sm:items-end gap-1.5">
            <button
              type="button"
              data-testid="open-pet-sanctuary-promo-btn"
              onClick={handleOpenPetSanctuary}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-400 hover:bg-amber-300 px-5 py-3 text-xs sm:text-sm font-black text-stone-950 shadow-lg shadow-amber-500/20 transition-all cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>{tr('Vườn Thú Cưng & Linh Vật →', 'Pet & Spirit Sanctuary →')}</span>
            </button>
            <span className="text-center sm:text-right font-mono text-[10px] text-slate-300">
              {tr('Cày Sự Kiện Free · Đặc Quyền VIP & KC', 'Free Event Grind · VIP & Gem Exclusives')}
            </span>
          </div>
        </div>
      </div>
    );
  };

  const eventGifts = eventGiftsReady(profile);
  const askSignIn = () =>
    onRequireAuth?.('Đăng ký miễn phí để nhận quà sự kiện', 'Sign up free to collect event rewards', () => {});
  const eventProps = {
    profile,
    busy,
    run: (fn: () => Promise<void>, done?: string, party?: 'pirate' | 'jackpot') => void runAction(fn, done, party),
    onPlay: () => {
      onClose();
      window.dispatchEvent(new CustomEvent('gld:switch-hub-screen', { detail: { screen: 'MODES' } }));
    },
    onSignIn: askSignIn,
    onHero: (id: FighterId) => onInspectHero?.(id),
    onTopUp: () => openShopAtTab('TOPUP'),
  };
  const guestFallbackClaimedIds = readStoredGuestClaimedMilestones()?.claimedIds ?? [];
  const mergedClaimedMilestoneIds = Array.from(
    new Set<string>([
      ...(effectiveProfile?.claimedInviteEventIds ?? []),
      ...(effectiveProfile?.isGuest !== false ? guestFallbackClaimedIds : []),
    ])
  );
  const coreReadyQuestsList = QUEST_TEMPLATES.filter((qt) => {
    const st = effectiveProfile?.quests?.[qt.id];
    return Boolean(st && st.progress >= qt.target && !st.claimed);
  });
  const extendedClaimableCounts = countClaimableEventsAndQuests(
    effectiveProfile,
    mergedClaimedMilestoneIds
  );
  const readyQuestsCount =
    coreReadyQuestsList.length + extendedClaimableCounts.totalClaimable;
  const readyChestsCount = ACTIVITY_CHEST_THRESHOLDS.filter(
    (ch) =>
      (effectiveProfile?.dailyActivityPoints ?? 0) >= ch.threshold &&
      !effectiveProfile?.claimedActivityChests?.includes(ch.threshold)
  ).length;

  const claimableEventTierIds: string[] = [];
  let pendingClaimableGold = 0;
  let pendingClaimableDiamonds = 0;
  let pendingClaimablePassXp = 0;
  let pendingClaimableBounty = 0;
  let pendingClaimableAccountXp = 0;

  for (const evt of GRAND_LINE_LIVE_EVENTS) {
    const evSummary = computeEventTierProgress(evt, effectiveProfile, mergedClaimedMilestoneIds);
    for (const tState of evSummary.tiers) {
      if (tState.claimable) {
        claimableEventTierIds.push(tState.tierId);
        pendingClaimableGold += tState.tier.rewardGold;
        pendingClaimableDiamonds += tState.tier.rewardDiamonds;
        pendingClaimablePassXp += tState.tier.rewardPassXp;
      }
    }
  }

  const claimableExtendedQuestIds: string[] = [];
  const claimableByPeriod: Record<ExtendedQuestPeriod, number> = {
    DAILY: 0,
    WEEKLY: 0,
    ACHIEVEMENT: 0,
  };
  let claimableRankedBountyCount = 0;
  for (const eq of EXTENDED_DAILY_WEEKLY_QUESTS) {
    const eqState = computeExtendedQuestProgress(eq, effectiveProfile, mergedClaimedMilestoneIds);
    if (eqState.claimable) {
      claimableExtendedQuestIds.push(eq.id);
      claimableByPeriod[eq.period] += 1;
      if (eq.category === 'RANKED_BOUNTY') {
        claimableRankedBountyCount += 1;
      }
      pendingClaimableGold += eq.rewardGold;
      pendingClaimableDiamonds += eq.rewardDiamonds;
      pendingClaimablePassXp += eq.rewardPassXp;
      pendingClaimableBounty += eq.rewardBounty ?? 0;
      pendingClaimableAccountXp += eq.rewardAccountXp ?? 0;
    }
  }

  for (const cq of coreReadyQuestsList) {
    pendingClaimableGold += cq.rewardGold;
    pendingClaimableDiamonds += cq.rewardDiamonds;
    pendingClaimablePassXp += cq.rewardPassXp;
  }

  const allClaimableMilestoneIds = [
    ...claimableEventTierIds,
    ...claimableExtendedQuestIds,
  ];
  const totalReadyRewardsCount =
    allClaimableMilestoneIds.length + coreReadyQuestsList.length;

  const formatMilestoneProgressPair = (current: number, target: number): string => {
    if (target >= 1_000_000) {
      return `${formatBountyCompact(current, lang)} / ${formatBountyCompact(target, lang)}`;
    }
    return `${current.toLocaleString('en-US')} / ${target.toLocaleString('en-US')}`;
  };

  const handleQuestActionRoute = (actionTarget: QuestActionRouteTarget) => {
    switch (actionTarget) {
      case 'OPEN_ROSTER_MASTERY':
        if (onSwitchModal) {
          onSwitchModal('ROSTER');
        } else {
          onClose();
          window.dispatchEvent(
            new CustomEvent('gld:switch-hub-screen', { detail: { screen: 'FIGHTERS' } })
          );
        }
        break;
      case 'OPEN_SHIP_DOCK':
        onClose();
        window.dispatchEvent(new CustomEvent('gld:open-ship-dock'));
        break;
      case 'PLAY_BOSS_RAID':
      case 'PLAY_STORY_SAGA':
        onClose();
        window.dispatchEvent(
          new CustomEvent('gld:switch-hub-screen', { detail: { screen: 'MODES' } })
        );
        break;
      case 'PLAY_RANKED_1V1':
      case 'PLAY_SQUAD_3V3':
      default:
        onClose();
        window.dispatchEvent(
          new CustomEvent('gld:switch-hub-screen', { detail: { screen: 'RANKED' } })
        );
        break;
    }
  };

  const handleClaimSingleMilestone = (milestoneId: string, labelText: string) => {
    void runAction(async () => {
      const res = await liveOpsClient.claimMilestoneReward(milestoneId);
      if (res.profile) {
        setLocalProfilePatch(res.profile);
      }
      const firstRuneId = res.unlockedRuneIds?.[0];
      const unlockedRune = firstRuneId ? getRuneById(firstRuneId) : null;
      const msg = unlockedRune
        ? tr(
            `🎁 Đã nhận "${labelText}": +${res.totalGold.toLocaleString('en-US')} Vàng${kc(res.totalDiamonds)} · +${res.totalPassXp} XP Pass · Ngọc "${stripRunePrefix(getLocalizedRuneName(unlockedRune.id, unlockedRune.name, lang))}"!`,
            `🎁 Claimed "${labelText}": +${res.totalGold.toLocaleString('en-US')} Gold${kc(res.totalDiamonds)} · +${res.totalPassXp} Pass XP · Rune "${stripRunePrefix(getLocalizedRuneName(unlockedRune.id, unlockedRune.name, lang))}"!`
          )
        : tr(
            `🎁 Đã nhận "${labelText}": +${res.totalGold.toLocaleString('en-US')} Vàng${kc(res.totalDiamonds)} · +${res.totalPassXp} XP Pass!`,
            `🎁 Claimed "${labelText}": +${res.totalGold.toLocaleString('en-US')} Gold${kc(res.totalDiamonds)} · +${res.totalPassXp} Pass XP!`
          );
      setFeedback(msg);
      firePirateCelebration();
      toast.success(msg);
    });
  };

  const handleClaimAllReadyRewards = () => {
    if (busy || totalReadyRewardsCount <= 0) return;
    void runAction(async () => {
      let earnedGold = 0;
      let earnedDiamonds = 0;
      let earnedPassXp = 0;
      let claimedCount = 0;
      let latestProfile: ClientUserProfile | null = null;

      if (allClaimableMilestoneIds.length > 0) {
        const batchRes = await liveOpsClient.claimMilestoneReward(allClaimableMilestoneIds);
        earnedGold += batchRes.totalGold;
        earnedDiamonds += batchRes.totalDiamonds;
        earnedPassXp += batchRes.totalPassXp;
        claimedCount += batchRes.claimedIds.length;
        latestProfile = batchRes.profile;
      }

      for (const cq of coreReadyQuestsList) {
        const cqRes = await liveOpsClient.claimQuest(cq.id);
        earnedGold += cq.rewardGold;
        earnedDiamonds += cq.rewardDiamonds;
        earnedPassXp += cq.rewardPassXp;
        claimedCount += 1;
        latestProfile = cqRes.profile;
      }

      if (latestProfile) {
        setLocalProfilePatch(latestProfile);
      }

      const summaryMsg = tr(
        `⚡ Đã nhận tất cả ${claimedCount} phần thưởng: +${earnedGold.toLocaleString('en-US')} Vàng${kc(earnedDiamonds)} · +${earnedPassXp} XP Pass!`,
        `⚡ Claimed all ${claimedCount} ready rewards: +${earnedGold.toLocaleString('en-US')} Gold${kc(earnedDiamonds)} · +${earnedPassXp} Pass XP!`
      );
      setFeedback(summaryMsg);
      firePirateCelebration();
      toast.success(summaryMsg);
    });
  };

  const renderExtendedQuestIcon = (
    iconKey: ExtendedQuestDefinition['iconKey'],
    colorHex: string
  ) => {
    const iconStyle = { color: colorHex };
    const cls = 'h-4 w-4 shrink-0';
    switch (iconKey) {
      case 'FLAME':
        return <Flame className={cls} style={iconStyle} />;
      case 'ZAP':
        return <Zap className={cls} style={iconStyle} />;
      case 'CROWN':
        return <Crown className={cls} style={iconStyle} />;
      case 'ANCHOR':
        return <Anchor className={cls} style={iconStyle} />;
      case 'SHIELD':
        return <Shield className={cls} style={iconStyle} />;
      case 'TARGET':
        return <Target className={cls} style={iconStyle} />;
      case 'SPARKLES':
        return <Sparkles className={cls} style={iconStyle} />;
      case 'TROPHY':
        return <Trophy className={cls} style={iconStyle} />;
      case 'COMPASS':
        return <Compass className={cls} style={iconStyle} />;
      case 'SWORD':
      default:
        return <Swords className={cls} style={iconStyle} />;
    }
  };

  const renderGrandLineStoryEventsShowcase = () => (
    <div
      data-testid="grand-line-story-events-showcase"
      className="space-y-4 rounded-2xl border-2 border-amber-400/50 bg-gradient-to-br from-[#17122c] via-[#0e1930] to-[#0a1222] p-4 sm:p-5 shadow-2xl"
    >
      {/* Top Showcase Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-white/10 pb-3.5 lg:flex-row lg:items-center">
        <div className="min-w-0 flex-1">
          <div className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-full border border-amber-400/55 bg-amber-400/15 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-amber-300">
            <Flame className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span className="break-words">
              {tr(
                'Thử thách một lần · không hết hạn',
                'One-time challenges · no time limit'
              )}
            </span>
          </div>
          <h3 className="mt-1.5 break-words font-display text-lg sm:text-xl font-black text-white">
            {tr(
              'Thử Thách Cốt Truyện: 5 chương, tổng 410 KC và 12,900 Vàng',
              'Story Challenges: 5 chapters, 410 Gems and 12,900 Gold in all'
            )}
          </h3>
          <p className="mt-0.5 break-words text-xs text-slate-300">
            {tr(
              'Mỗi chương có ba rương. Làm xong tới đâu nhận tới đó, mỗi rương nhận một lần.',
              'Every chapter has three chests. Collect each one once, as soon as its step is done.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 max-w-full shrink-0">
          {claimableEventTierIds.length > 0 && (
            <button
              type="button"
              disabled={busy}
              data-testid="claim-all-events-btn"
              onClick={handleClaimAllReadyRewards}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 px-4 py-2.5 text-xs font-black text-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.4)] cursor-pointer disabled:opacity-50"
            >
              <Zap className="h-4 w-4 shrink-0" />
              <span>
                {tr(
                  `⚡ Nhận Tất Cả (${totalReadyRewardsCount})`,
                  `⚡ Claim All (${totalReadyRewardsCount})`
                )}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setQuestTab('QUESTS')}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-400/45 bg-cyan-500/15 hover:bg-cyan-500/25 px-3.5 py-2.5 text-xs font-black text-cyan-200 cursor-pointer"
          >
            <Swords className="h-3.5 w-3.5 shrink-0" />
            <span>
              {tr('14 Nhiệm Vụ & Thành Tựu →', '14 Missions & Achievements →')}
            </span>
          </button>
        </div>
      </div>

      {/* 5 Live Story Event Cards */}
      <div className="space-y-4">
        {GRAND_LINE_LIVE_EVENTS.map((evt) => {
          const summary = computeEventTierProgress(
            evt,
            effectiveProfile,
            mergedClaimedMilestoneIds
          );
          const sagaBadge = isEn ? evt.sagaBadgeEn : evt.sagaBadgeVi;
          const evTitle = isEn ? evt.titleEn : evt.titleVi;
          const evSubtitle = isEn ? evt.subtitleEn : evt.subtitleVi;
          const evLoreBanner = isEn ? evt.loreBannerEn : evt.loreBannerVi;
          const evCta = isEn ? evt.ctaEn : evt.ctaVi;

          return (
            <div
              key={evt.id}
              data-testid={`live-story-event-${evt.id}`}
              className="overflow-hidden rounded-2xl border bg-[#0c1427]/95 p-4 sm:p-5 transition-all"
              style={{
                borderColor:
                  summary.claimableCount > 0 ? '#fbbf24' : `${evt.accentHex}66`,
                boxShadow:
                  summary.claimableCount > 0
                    ? '0 0 26px rgba(251, 191, 36, 0.2)'
                    : `0 8px 24px -12px ${evt.accentHex}40`,
              }}
            >
              {/* Event Theme Header */}
              <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-start">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="inline-flex items-center rounded-md border px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider"
                      style={{
                        backgroundColor: `${evt.accentHex}26`,
                        borderColor: `${evt.accentHex}70`,
                        color: '#f8fafc',
                      }}
                    >
                      {sagaBadge}
                    </span>
                    <span className="rounded-md border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-200">
                      {evLoreBanner}
                    </span>
                    {summary.claimableCount > 0 && (
                      <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-black text-slate-950 animate-pulse">
                        {tr(
                          `🎁 ${summary.claimableCount} Rương Sẵn Sàng!`,
                          `🎁 ${summary.claimableCount} Chest(s) Ready!`
                        )}
                      </span>
                    )}
                  </div>

                  <h4 className="break-words font-display text-base sm:text-lg font-black text-white">
                    {evTitle}
                  </h4>

                  <p className="break-words text-xs leading-relaxed text-slate-300">
                    {evSubtitle}
                  </p>
                </div>

                {/* Featured Fighter Portraits + Route CTA */}
                <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 max-w-full shrink-0">
                  <div className="flex items-center -space-x-2">
                    {evt.featuredFighterIds.map((fid) => (
                      <div
                        key={fid}
                        title={getLocalizedFighterName(fid, lang)}
                        className="h-10 w-10 overflow-hidden rounded-full border-2 bg-slate-950 shadow-md"
                        style={{ borderColor: evt.accentHex }}
                      >
                        <CharacterPortrait
                          id={fid}
                          className="h-full w-full"
                          imgClassName="h-full w-full object-cover object-[50%_15%]"
                        />
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleQuestActionRoute(evt.actionTarget)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-black text-white hover:brightness-110 transition-all cursor-pointer"
                    style={{
                      backgroundColor: `${evt.accentHex}33`,
                      borderColor: `${evt.accentHex}88`,
                    }}
                  >
                    <Play className="h-3.5 w-3.5 shrink-0" />
                    <span>{evCta}</span>
                  </button>
                </div>
              </div>

              {/* Overall Event Progress Bar */}
              <div className="mt-3.5 rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                  <span className="text-slate-300">
                    {tr('Tiến Độ Toàn Sự Kiện:', 'Overall Event Progress:')}{' '}
                    <strong className="font-mono text-white">
                      {summary.completedCount}/{summary.totalTiers}
                    </strong>{' '}
                    {tr('Mốc Hoàn Thành', 'Tiers Completed')} ·{' '}
                    <span className="text-emerald-300">
                      {summary.claimedCount}/{summary.totalTiers}{' '}
                      {tr('Đã Nhận', 'Claimed')}
                    </span>
                  </span>
                  <span className="font-mono font-black text-amber-300">
                    {summary.overallProgressPct}%
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-900">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${summary.overallProgressPct}%`,
                      background: `linear-gradient(90deg, ${evt.accentHex}, ${evt.secondaryHex})`,
                    }}
                  />
                </div>
              </div>

              {/* 3 Interactive Milestone Chest Cards */}
              <div className="mt-3.5 grid grid-cols-1 gap-3 md:grid-cols-3">
                {summary.tiers.map((tierProg) => {
                  const { tier } = tierProg;
                  const tierTitle = isEn ? tier.titleEn : tier.titleVi;
                  const tierReq = isEn ? tier.requirementEn : tier.requirementVi;

                  return (
                    <div
                      key={tier.tierId}
                      data-testid={`event-tier-card-${tier.tierId}`}
                      className={`flex flex-col justify-between rounded-xl border p-3.5 transition-all ${
                        tierProg.claimed
                          ? 'border-emerald-500/35 bg-emerald-950/20'
                          : tierProg.claimable
                            ? 'border-amber-400 bg-gradient-to-b from-amber-500/20 via-amber-500/10 to-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.22)]'
                            : 'border-white/12 bg-slate-950/85'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-black uppercase"
                            style={{
                              backgroundColor: `${evt.accentHex}28`,
                              color: '#f8fafc',
                            }}
                          >
                            <Gift className="h-3 w-3 shrink-0 text-amber-300" />
                            <span>
                              {tr(`Rương Mốc ${tier.step}`, `Chest Tier ${tier.step}`)}
                            </span>
                          </span>
                          <span className="font-mono text-[11px] font-bold text-slate-200 tabular-nums">
                            {formatMilestoneProgressPair(tierProg.current, tierProg.target)}
                          </span>
                        </div>

                        <div className="mt-2 break-words text-xs sm:text-sm font-black text-white">
                          {tierTitle}
                        </div>
                        <div className="mt-1 break-words text-[11px] leading-relaxed text-slate-300">
                          {tierReq}
                        </div>

                        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${tierProg.progressPct}%`,
                              backgroundColor: tierProg.completed
                                ? '#fbbf24'
                                : evt.accentHex,
                            }}
                          />
                        </div>

                        {/* Rewards (+Gold, +KC, +XP) */}
                        <div className="mt-2.5 flex flex-wrap gap-1.5 font-mono text-[11px] font-bold">
                          <span className="rounded bg-amber-500/15 border border-amber-400/30 px-2 py-0.5 text-amber-200">
                            <CoinMark /> +{tier.rewardGold.toLocaleString('en-US')}
                          </span>
                          {tier.rewardDiamonds > 0 && (
                            <span className="rounded bg-cyan-500/15 border border-cyan-400/30 px-2 py-0.5 text-cyan-200">
                              <GemMark /> +{tier.rewardDiamonds} {tr('KC', 'Gems')}
                            </span>
                          )}
                          <span className="rounded bg-purple-500/15 border border-purple-400/30 px-2 py-0.5 text-purple-200">
                            ⚡ +{tier.rewardPassXp} XP
                          </span>
                        </div>
                      </div>

                      <div className="mt-3">
                        {tierProg.claimed ? (
                          <button
                            type="button"
                            disabled
                            data-testid={`claim-milestone-${tier.tierId}`}
                            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/35 py-2 px-3 text-xs font-black text-emerald-300 opacity-90"
                          >
                            <Check className="h-3.5 w-3.5 shrink-0" />
                            <span>{tr('Đã Nhận Thưởng', 'Claimed')}</span>
                          </button>
                        ) : tierProg.claimable ? (
                          <button
                            type="button"
                            disabled={busy}
                            data-testid={`claim-milestone-${tier.tierId}`}
                            onClick={() => handleClaimSingleMilestone(tier.tierId, tierTitle)}
                            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-200 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 py-2 px-3 text-xs font-black text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.45)] cursor-pointer disabled:opacity-50"
                          >
                            <Gift className="h-3.5 w-3.5 shrink-0" />
                            <span>{tr('Nhận Thưởng', 'Claim')}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleQuestActionRoute(evt.actionTarget)}
                            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 hover:bg-slate-800 py-2 px-3 text-xs font-bold text-slate-200 cursor-pointer"
                          >
                            <Play className="h-3 w-3 shrink-0 text-amber-300" />
                            <span>
                              {evCta} ({tierProg.progressPct}%)
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const selectedVipDef =
    VIP_TIERS_DATA.find((tDef) => tDef.tier === selectedVipTier) ?? VIP_TIERS_DATA[0];
  const selectedVipPack =
    TOPUP_PACKAGES.find((p) => p.id === selectedVipDef.recommendedPackId) ?? TOPUP_PACKAGES[0];

  const totalSkillsAndScrollsCount =
    CUSTOM_SKILL_CATALOG.length + SKILL_SCROLL_CATALOG.length + COMBO_TECHNIQUE_CATALOG.length;

  const futureSightOwned = isAdvancedObservationHakiOwned(profile);

  const renderAdvancedObservationHakiBanner = () => (
    <div
      data-testid="featured-future-sight-haki-card"
      className="relative overflow-hidden rounded-2xl border-2 border-rose-500/75 bg-gradient-to-r from-[#240714] via-[#12162f] to-[#1a1308] p-4 sm:p-5 shadow-[0_0_36px_rgba(225,29,72,0.32)]"
    >
      <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-rose-500/15 blur-2xl" />
      <div className="pointer-events-none absolute -left-10 -bottom-10 h-36 w-36 rounded-full bg-amber-400/15 blur-2xl" />

      <div className="relative flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 items-start sm:items-center gap-4">
          {/* Golden/Crimson Katakuri Future Sight Eye Emblem */}
          <div className="relative flex h-16 w-16 sm:h-20 sm:w-20 shrink-0 items-center justify-center rounded-2xl border-2 border-amber-400/80 bg-gradient-to-br from-rose-950 via-[#120718] to-amber-950 shadow-[0_0_24px_rgba(244,63,94,0.55)]">
            <svg viewBox="0 0 80 80" className="h-14 w-14 sm:h-16 sm:w-16" aria-hidden="true">
              <circle
                cx="40"
                cy="40"
                r="34"
                fill="none"
                stroke="#fbbf24"
                strokeWidth="1.6"
                strokeDasharray="5 3"
                opacity="0.75"
              />
              <path
                d="M10 40 C22 21, 58 21, 70 40 C58 59, 22 59, 10 40 Z"
                fill="#1a0510"
                stroke="#f43f5e"
                strokeWidth="2.8"
              />
              <circle cx="40" cy="40" r="13" fill="#e11d48" />
              <circle cx="40" cy="40" r="7.5" fill="#22d3ee" />
              <ellipse cx="40" cy="40" rx="2.6" ry="8.5" fill="#090612" />
              <circle cx="36" cy="35.5" r="2.2" fill="#ffffff" />
            </svg>
          </div>

          <div className="min-w-0 flex-1">
            <div className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-full border border-amber-400/55 bg-rose-500/20 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-amber-200">
              <Eye className="h-3.5 w-3.5 shrink-0 text-rose-300" />
              <span>
                {tr(
                  'BÍ KÍP ĐẶC QUYỀN TÀI KHOẢN · KATAKURI KENBUNSHOKU',
                  'GLOBAL ACCOUNT MASTERY · KATAKURI FUTURE SIGHT'
                )}
              </span>
            </div>

            <h3 className="mt-1.5 break-words font-display text-base sm:text-xl font-black text-white">
              {tr(
                '👁️ Haki Quan Sát Cấp Cao · Thấu Thị Tương Lai',
                '👁️ Advanced Observation Haki · Future Sight'
              )}
            </h3>

            <p className="mt-1 break-words text-xs sm:text-[13px] leading-relaxed text-slate-200">
              {tr(
                'Mở khóa khả năng nhìn trước tương lai trong đấu 1v1: Khi đối thủ tung Chiêu Cuối (Ultimate) và bạn đủ ≥ 150 Nộ, cho phép kích hoạt QTE Thấu Thị Tương Lai để né hoàn toàn sát thương Chiêu Cuối!',
                'Unlocks Future Sight in 1v1 duels: When your opponent unleashes their Ultimate and you have ≥ 150 Rage, trigger Future Sight QTE to completely evade their Ultimate!'
              )}
            </p>

            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-mono font-bold">
              <span className="rounded-md border border-rose-400/40 bg-rose-500/20 px-2 py-0.5 text-rose-200">
                ⚡ {fillKeys(tr('[{kenbunshoku}] · -150 Nộ', '[{kenbunshoku}] · -150 Rage'), isEn)}
              </span>
              <span className="rounded-md border border-cyan-400/40 bg-cyan-500/20 px-2 py-0.5 text-cyan-200">
                🛡 {tr('Né 100% Sát Thương Ultimate', '100% Ultimate Evasion')}
              </span>
              <span className="rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-amber-200">
                ♾ {tr('Mở 1 Lần Dùng Cho Mọi Tướng', 'One-Time Unlock for All Fighters')}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 max-w-full shrink-0">
          {futureSightOwned ? (
            <span
              data-testid="future-sight-owned-badge"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-4 py-2.5 text-xs sm:text-sm font-black text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.28)]"
            >
              <Check className="h-4 w-4 shrink-0" />
              <span>{tr('✓ Đã Lĩnh Hội Vĩnh Viễn', '✓ Permanently Mastered')}</span>
            </span>
          ) : (
            <>
              <button
                type="button"
                data-testid="buy-future-sight-gold-btn"
                disabled={busy}
                onClick={() =>
                  void runAction(
                    async () => {
                      await liveOpsClient.purchaseItem({
                        itemType: 'SKILL_SCROLL',
                        itemId: ADVANCED_OBSERVATION_HAKI_ITEM_ID,
                        currency: 'GOLD',
                      });
                    },
                    tr(
                      'Đã lĩnh hội vĩnh viễn Haki Quan Sát Cấp Cao · Thấu Thị Tương Lai!',
                      'Permanently mastered Advanced Observation Haki · Future Sight!'
                    ),
                    'jackpot'
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 px-4 py-2.5 text-xs sm:text-sm font-black text-slate-950 shadow-lg shadow-amber-500/25 cursor-pointer disabled:opacity-50"
              >
                <span>
                  <CoinMark /> {ADVANCED_OBSERVATION_HAKI_GOLD_PRICE.toLocaleString('en-US')}{' '}
                  {tr('Vàng', 'Gold')}
                </span>
              </button>
              <button
                type="button"
                data-testid="buy-future-sight-diamonds-btn"
                disabled={busy}
                onClick={() =>
                  void runAction(
                    async () => {
                      await liveOpsClient.purchaseItem({
                        itemType: 'SKILL_SCROLL',
                        itemId: ADVANCED_OBSERVATION_HAKI_ITEM_ID,
                        currency: 'DIAMONDS',
                      });
                    },
                    tr(
                      'Đã lĩnh hội vĩnh viễn Haki Quan Sát Cấp Cao · Thấu Thị Tương Lai!',
                      'Permanently mastered Advanced Observation Haki · Future Sight!'
                    ),
                    'jackpot'
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 hover:from-cyan-300 hover:to-sky-300 px-4 py-2.5 text-xs sm:text-sm font-black text-slate-950 shadow-lg shadow-cyan-500/25 cursor-pointer disabled:opacity-50"
              >
                <span>
                  <GemMark /> {ADVANCED_OBSERVATION_HAKI_DIAMOND_PRICE} {tr('KC', 'Gems')}
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="sea-overlay sea-ops fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2 sm:p-4 short:p-1.5 pointer-events-auto">
      <div className={`relative flex max-h-[92vh] short:h-full short:max-h-full w-full max-w-[1240px] ${activeModal === 'QUESTS_LOGIN' && questTab === 'SPIN' ? 'xl:max-w-[min(1680px,95vw)]' : '2xl:max-w-[1360px]'} flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0a0f1d] text-slate-100 shadow-2xl`}>
        {/* ==================== TOP MODAL HEADER + VIP BADGE + CURRENCIES ==================== */}
        <div className="border-b border-white/10 bg-gradient-to-r from-[#0e1629] via-[#131d36] to-[#0e1629] px-3.5 py-3 lp:py-1.5 short:pt-2 short:pb-1.5 sm:px-5">
          <div className="flex flex-wrap lp:flex-nowrap items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <h2 className="min-w-0 truncate font-display text-base sm:text-xl lp:text-sm font-bold text-white">
                {activeModal === 'ROSTER' &&
                  tr(
                    `Kho Tướng ${ALL_FIGHTER_IDS.length} Đấu Sĩ · Skin & Thức Tỉnh`,
                    `Fighter Roster (${ALL_FIGHTER_IDS.length} Fighters) · Skins & Awakening`
                  )}
                {activeModal === 'SHOP_VIP' &&
                  tr(
                    'Cửa Hàng Đại Hải Trình',
                    'Grand Line Shop'
                  )}
                {activeModal === 'BOUNTY_PASS' &&
                  `Bounty Pass · ${tr(BOUNTY_PASS_CONFIG.seasonName, 'Season 1: Dawn of Elbaf & Marineford')}`}
                {activeModal === 'QUESTS_LOGIN' &&
                  tr(
                    'Sự Kiện · Lịch Hải Trình & Con Đường Truy Nã',
                    'Events · This Week & Bounty Road'
                  )}
                {activeModal === 'LEADERBOARD' &&
                  tr('Bảng Xếp Hạng: Đấu Hạng, Thông Thạo & Truy Nã', 'Leaderboards: Rank, Mastery & Bounty')}
              </h2>
            </div>

            <div className="flex max-w-full flex-wrap items-center gap-1.5 sm:gap-2.5">
              {/* Live Bounty Pill -> Jumps to Bounty Road */}
              <button
                type="button"
                onClick={() => openQuestsAtTab('BOUNTY_ROAD')}
                title={tr('Xem Con Đường Truy Nã', 'View Bounty Road')}
                className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1 text-xs font-bold text-amber-200 hover:bg-amber-500/20 transition-colors cursor-pointer"
              >
                <Trophy className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span className="font-mono tabular-nums">{formatBountyCompact(currentBounty, lang)}</span>
              </button>

              {/* Dynamic VIP 0-6 Crown Header Badge -> Jumps straight to VIP_CENTER */}
              <button
                type="button"
                onClick={() => openShopAtTab('VIP_CENTER')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-gradient-to-r from-amber-500/20 via-yellow-500/15 to-amber-500/20 px-2.5 py-1 text-xs font-black text-amber-300 hover:border-amber-300 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Crown className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>
                  {vipState.currentTier > 0
                    ? `VIP ${vipState.currentTier}`
                    : tr('VIP 0 · Nâng VIP', 'VIP 0 · Upgrade')}
                </span>
              </button>

              {effectiveProfile && (
                <div className="flex max-w-full flex-wrap items-center gap-1.5 sm:gap-2 font-mono text-xs sm:text-sm font-bold tabular-nums">
                  <button
                    type="button"
                    onClick={() => openQuestsAtTab('REFERRAL')}
                    title={tr('Vé Triệu Hồi Tướng Hạng S', 'S-Tier Hero Summon Tickets')}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-400/45 bg-amber-500/15 px-2.5 py-1 text-amber-200 hover:bg-amber-500/25 whitespace-nowrap cursor-pointer"
                  >
                    <Ticket className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                    <span>{sHeroTickets} {tr('Vé S', 'S-Tix')}</span>
                  </button>
                  <span className="inline-flex items-center gap-1 rounded-lg border border-amber-400/25 bg-slate-950/80 px-2.5 py-1 text-amber-300 whitespace-nowrap">
                    <Coins className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                    {effectiveProfile.gold.toLocaleString('en-US')}
                  </span>
                  <button
                    type="button"
                    onClick={() => openShopAtTab('TOPUP')}
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-950/40 px-2.5 py-1 text-cyan-300 hover:bg-cyan-900/50 whitespace-nowrap cursor-pointer"
                  >
                    <Gem className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                    <span>{effectiveProfile.diamonds.toLocaleString('en-US')} {tr('KC', 'Gems')}</span>
                    <span className="ml-0.5 rounded bg-amber-400 px-1 text-[10px] font-black text-slate-950">
                      +
                    </span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label={tr('Đóng cửa sổ', 'Close modal')}
                className="shrink-0 rounded-lg border border-white/15 bg-slate-900 p-2 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {onSwitchModal && (
            <div className="mt-2.5 short:mt-1.5 flex max-w-full items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {[
                { id: 'ROSTER' as const, label: t('shop.navRoster'), Icon: Users },
                { id: 'SHOP_VIP' as const, label: tr('Cửa Hàng & VIP 1–12', 'Shop & VIP 1–12'), Icon: Gem },
                { id: 'BOUNTY_PASS' as const, label: t('shop.navPass'), Icon: Award },
                {
                  id: 'QUESTS_LOGIN' as const,
                  label: tr('Sự Kiện & Truy Nã', 'Events & Bounty'),
                  Icon: Flame,
                  badge:
                    (effectiveProfile?.canClaimLoginToday ? 1 : 0) +
                    readyQuestsCount +
                    readyChestsCount +
                    readyInviteEventsCount +
                    eventGifts.total +
                    (sHeroTickets > 0 ? 1 : 0) +
                    (effectiveProfile?.canSpinDailyWheel ? 1 : 0),
                },
                { id: 'LEADERBOARD' as const, label: t('shop.navTop100'), Icon: Trophy },
              ].map((nav) => {
                const isCurrent = activeModal === nav.id;
                const NavIcon = nav.Icon;
                return (
                  <button
                    key={nav.id}
                    type="button"
                    onClick={() => onSwitchModal(nav.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/20'
                        : 'bg-slate-900/90 text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <NavIcon className="h-3.5 w-3.5 shrink-0" />
                    <span>{nav.label}</span>
                    {nav.badge && nav.badge > 0 ? (
                      <span className="rounded-full bg-rose-500 px-1.5 py-0.2 text-[10px] font-black text-white">
                        {nav.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={handleOpenPetSanctuary}
                className="inline-flex items-center gap-1.5 rounded-lg border border-pink-400/45 bg-pink-500/15 px-3 py-1.5 text-xs font-bold text-pink-200 hover:bg-pink-500/25 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span>{tr('Vườn Thú Cưng & Linh Vật', 'Pet & Spirit Sanctuary')}</span>
              </button>
            </div>
          )}
        </div>

        {/* Action Feedback Toast Bar */}
        {feedback && (
          <div className="border-b border-amber-500/35 bg-amber-500/15 px-4 sm:px-5 py-2.5 text-xs font-bold text-amber-200 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 min-w-0 flex-1">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span className="break-words">{feedback}</span>
            </span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label={tr('Đóng thông báo', 'Dismiss notice')}
              className="shrink-0 text-amber-300/80 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden scroll-smooth p-3.5 sm:p-5 short:p-3 pb-6">
          {/* ==================== 1. FIGHTER ROSTER & CUSTOMIZATION ==================== */}
          {activeModal === 'ROSTER' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="min-w-0 lg:col-span-7">
                <div className="mb-3.5 flex max-w-full items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setTierFilter('ALL')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      tierFilter === 'ALL'
                        ? 'bg-amber-500 text-slate-950 font-bold'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {tr('Tất Cả', 'All')} ({ALL_FIGHTER_IDS.length + LUFFY_ROSTER_FORM_CARDS.length})
                  </button>
                  {[...EXCITEMENT_TIER_ORDER].reverse().map((tierKey) => {
                    const baseCount = ALL_FIGHTER_IDS.filter(
                      (fid) => FIGHTER_CATALOG[fid].tier === tierKey
                    ).length;
                    const formCount = LUFFY_ROSTER_FORM_CARDS.filter(
                      (fc) => fc.tier === tierKey
                    ).length;
                    if (baseCount + formCount === 0) return null;
                    return (
                      <button
                        key={tierKey}
                        type="button"
                        onClick={() => setTierFilter(tierKey)}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          tierFilter === tierKey
                            ? 'bg-amber-500 text-slate-950 font-bold'
                            : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {tr(`Hạng ${tierKey}`, `Tier ${tierKey}`)} ({baseCount + formCount})
                      </button>
                    );
                  })}
                </div>

                {(() => {
                  /* Luffy's gears in their own tier (SSS+ Nika, SS Boundman and Snakeman) */
                  const formCard = (fc: (typeof LUFFY_ROSTER_FORM_CARDS)[number]) => {
                    const isBaseOwned = ownedFighters.has(fc.baseFighterId);
                    const maxUnlockedTier =
                      effectiveProfile?.loadouts?.[fc.baseFighterId]?.unlockedMaxAwakenTier ??
                      (fc.baseFighterId === 'luffy' ? 2 : 1);
                    const isFormUnlocked = isRosterFormCardUnlocked(
                      fc,
                      isBaseOwned,
                      maxUnlockedTier
                    );

                    return (
                      <button
                        key={fc.id}
                        type="button"
                        data-testid={`roster-form-card-${fc.formId}`}
                        style={{ contentVisibility: 'auto', containIntrinsicSize: '140px 186px' }}
                        onClick={() => {
                          setFocusedFighter(fc.baseFighterId);
                          window.dispatchEvent(
                            new CustomEvent('gld:inspect-hero-form', {
                              detail: {
                                fighterId: fc.baseFighterId,
                                formTier: fc.formTierIndex,
                                subMode: fc.subMode ?? 'boundman',
                                formId: fc.formId,
                              },
                            })
                          );
                          onInspectHero?.(fc.baseFighterId);
                        }}
                        className={`group relative aspect-[3/4] w-full overflow-hidden rounded-xl border text-left transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer ${
                          isFormUnlocked
                            ? 'border-emerald-400/60 bg-[#101c2e] hover:border-emerald-300'
                            : 'border-amber-400/50 bg-[#121629] hover:border-amber-300'
                        }`}
                      >
                        <CharacterPortrait
                          id={fc.baseFighterId}
                          formId={fc.formId}
                          isGear5={fc.formId === 'luffy_gear5'}
                          alt={isEn ? fc.displayNameEn : fc.displayNameVi}
                          className="h-full w-full"
                          imgClassName="h-full w-full object-cover object-[50%_15%] transition-transform duration-200 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-transparent" />

                        <div className="absolute inset-x-0 top-0 flex flex-col gap-1 px-2 pt-2">
                          <div className="flex items-center justify-between gap-1 text-[10px] font-black">
                            <span
                              className="rounded-md bg-black/75 border border-white/20 px-1.5 py-0.5 font-mono"
                              style={{ color: fc.accentColor }}
                            >
                              {tr(`Hạng ${fc.tier}`, `Tier ${fc.tier}`)}
                            </span>
                            {(!isBaseOwned || !isFormUnlocked) && (
                              <span className="rounded bg-black/75 p-1 text-amber-300">
                                <Lock className="h-3 w-3" />
                              </span>
                            )}
                          </div>
                          <span className="inline-block self-start rounded bg-gradient-to-r from-rose-950/90 to-amber-950/90 border border-amber-400/45 px-1.5 py-0.5 text-[10px] leading-tight font-bold text-amber-200">
                            {tr('Dạng của Luffy (Sau 2 Năm)', 'Form of Luffy (Post-TS)')}
                          </span>
                        </div>

                        <div className="absolute inset-x-0 bottom-0 p-2.5 space-y-0.5">
                          <div className="text-xs font-black text-white leading-tight text-balance">
                            {isEn ? fc.displayNameEn : fc.displayNameVi}
                          </div>
                          {!isBaseOwned ? (
                            <div
                              data-testid={`roster-form-prereq-${fc.formId}`}
                              className="text-[11px] leading-tight font-semibold tabular-nums text-amber-200"
                            >
                              {fc.upgradeGoldCost.toLocaleString('en-US')} {tr('Vàng', 'Gold')} ·{' '}
                              {fc.upgradeDiamondCost.toLocaleString('en-US')} {tr('KC', 'Gems')}
                            </div>
                          ) : isFormUnlocked ? (
                            <div className="truncate text-[10px] font-bold text-emerald-300">
                              {tr('✓ Đã mở dạng · Xem 3D', '✓ Unlocked · View 3D')}
                            </div>
                          ) : (
                            <div className="text-[11px] leading-tight font-bold tabular-nums text-amber-300">
                              {tr('Nâng cấp:', 'Upgrade:')} {fc.upgradeGoldCost.toLocaleString('en-US')}{' '}
                              {tr('Vàng', 'Gold')} / {fc.upgradeDiamondCost} {tr('KC', 'Gems')}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  };
                  const heroCard = (fid: FighterId) => {
                    const entry = FIGHTER_CATALOG[fid];
                    const isOwned = ownedFighters.has(fid);
                    const isFreeRot = weeklyFree.has(fid) && !isOwned;
                    const active = focusedFighter === fid;
                    const footerText = isOwned
                      ? tr('✓ Đã sở hữu', '✓ Owned')
                      : fid === postTsLuffyFighterId
                        ? tr(`Tặng Nạp Đầu · ${pay(entry.goldPrice).toLocaleString('en-US')} Vàng`, `1st Top-Up · ${pay(entry.goldPrice).toLocaleString('en-US')} Gold`)
                        : isFreeRot
                          ? tr('Xoay tua tuần', 'Weekly Free')
                          : `${pay(entry.goldPrice).toLocaleString('en-US')} ${tr('Vàng', 'Gold')} / ${payHeroGems(fid, entry.diamondPrice).toLocaleString('en-US')} ${tr('KC', 'Gems')}`;

                    return (
                      <LiveOpsRosterCard
                        key={fid}
                        fid={fid}
                        displayName={getLocalizedFighterName(fid, lang)}
                        tierBadge={tr(`Hạng ${entry.tier}`, `Tier ${entry.tier}`)}
                        accentColor={entry.accentColor}
                        footerText={footerText}
                        isLockedBadge={!isOwned && !isFreeRot}
                        active={active}
                        onFocus={handleFocusRosterFighter}
                      />
                    );
                  };
                  const inTier = (tier: string) => tierFilter === 'ALL' || tier === tierFilter;
                  const heroes = ALL_FIGHTER_IDS.filter((fid) => inTier(FIGHTER_CATALOG[fid].tier));
                  const forms = LUFFY_ROSTER_FORM_CARDS.filter((fc) => inTier(fc.tier));
                  const opened = (fc: (typeof LUFFY_ROSTER_FORM_CARDS)[number]) =>
                    isRosterFormCardUnlocked(
                      fc,
                      ownedFighters.has(fc.baseFighterId),
                      effectiveProfile?.loadouts?.[fc.baseFighterId]?.unlockedMaxAwakenTier ??
                        (fc.baseFighterId === 'luffy' ? 2 : 1)
                    );
                  const shelves = [
                    { id: 'MINE' as const, heroes: heroes.filter((id) => ownedFighters.has(id)), forms: forms.filter(opened) },
                    { id: 'LOCKED' as const, heroes: heroes.filter((id) => !ownedFighters.has(id)), forms: forms.filter((fc) => !opened(fc)) },
                  ];
                  return (
                    <div className="flex flex-col gap-3.5">
                      {shelves
                        .filter((shelf) => shelf.heroes.length + shelf.forms.length > 0)
                        .map((shelf) => (
                          <RosterShelf
                            key={shelf.id}
                            id={shelf.id}
                            isEn={isEn}
                            isGuest={!effectiveProfile || effectiveProfile.isGuest}
                            count={shelf.heroes.length + shelf.forms.length}
                            owned={shelf.id === 'MINE' ? ownedFighters.size : undefined}
                            total={shelf.id === 'MINE' ? ALL_FIGHTER_IDS.length : undefined}
                            grid="grid grid-cols-2 gap-3 sm:grid-cols-4"
                          >
                            {shelf.id === 'MINE' && shelf.heroes.map(heroCard)}
                            {shelf.forms.map(formCard)}
                            {shelf.id === 'LOCKED' && shelf.heroes.map(heroCard)}
                          </RosterShelf>
                        ))}
                    </div>
                  );
                })()}
              </div>

              <div className="min-w-0 overflow-hidden flex flex-col gap-3.5 rounded-xl border border-white/10 bg-[#10182b] p-4 lg:col-span-5">
                <div className="flex items-start justify-between gap-3 min-w-0">
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className="h-22 w-18 shrink-0 overflow-hidden rounded-lg border border-amber-400/40 bg-slate-950">
                      <CharacterPortrait id={focusedFighter} className="h-full w-full" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div
                        title={`${tr('Bậc', 'Tier')} ${fMeta.tier} · ${getLocalizedFighterArchetype(focusedFighter, lang)}`}
                        className="text-xs leading-snug font-semibold text-amber-400"
                      >
                        {tr('Bậc', 'Tier')} {fMeta.tier} · {getLocalizedFighterArchetype(focusedFighter, lang)}
                      </div>
                      <h3
                        title={getLocalizedFighterName(focusedFighter, lang)}
                        className="font-display text-xl leading-tight font-bold text-white text-balance"
                      >
                        {getLocalizedFighterName(focusedFighter, lang)}
                      </h3>
                      <p title={getLocalizedFighterEpithet(focusedFighter, lang)} className="line-clamp-2 text-xs text-slate-400">
                        {getLocalizedFighterEpithet(focusedFighter, lang)}
                      </p>
                    </div>
                  </div>
                  {onTestShowcaseAwaken && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!ownedFighters.has(focusedFighter) && !weeklyFree.has(focusedFighter)) {
                          onInspectHero?.(focusedFighter);
                          return;
                        }
                        onSelectShowcaseFighter(focusedFighter, fLoadout.equippedSkinId);
                        onTestShowcaseAwaken();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5 shrink-0" />
                      {tr('Biến Hình 3D', '3D Transform')}
                    </button>
                  )}
                </div>

                {!ownedFighters.has(focusedFighter) ? (
                  <div className="rounded-xl border border-amber-500/30 bg-slate-950/85 p-3 space-y-2.5">
                    {weeklyFree.has(focusedFighter) ? (
                      <button
                        type="button"
                        data-testid="liveops-roster-select-weekly-btn"
                        onClick={() => {
                          onSelectShowcaseFighter(focusedFighter, 'skin_default');
                          onClose();
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-3 py-2 text-xs font-black text-slate-950 cursor-pointer"
                      >
                        <Swords className="h-3.5 w-3.5 shrink-0" />
                        <span>{tr('Chọn (Xoay Tua Tuần)', 'Select (Weekly Free)')}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        data-testid="liveops-roster-select-locked-btn"
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-400 opacity-75 cursor-not-allowed"
                      >
                        <Lock className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {tr('Chọn Tướng (Đã Khóa · Chưa Mua)', 'Select Hero (Locked)')}
                        </span>
                      </button>
                    )}
                    {focusedFighter === postTsLuffyFighterId && (
                      <button
                        type="button"
                        onClick={() => openShopAtTab('TOPUP')}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-200 bg-amber-400 hover:bg-amber-300 px-3 py-2 text-xs font-black text-stone-950 shadow-md cursor-pointer"
                      >
                        <Flame className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {tr(
                            'Tặng Vĩnh Viễn Ngay Khi Nạp Gói Đầu Tiên →',
                            'Free Permanent Unlock on Any First Top-Up →'
                          )}
                        </span>
                      </button>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runAction(
                            async () => {
                              await liveOpsClient.purchaseItem({
                                itemType: 'FIGHTER',
                                itemId: focusedFighter,
                                currency: 'GOLD',
                              });
                              onSelectShowcaseFighter(focusedFighter, 'skin_default');
                            },
                            tr(
                              `Đã mở khóa ${getLocalizedFighterName(focusedFighter, lang)} bằng Vàng!`,
                              `Unlocked ${getLocalizedFighterName(focusedFighter, lang)} with Gold!`
                            ),
                            'pirate'
                          )
                        }
                        className="min-w-0 flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap cursor-pointer"
                      >
                        <Coins className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">
                          {pay(fMeta.goldPrice).toLocaleString('en-US')} {tr('Vàng', 'Gold')}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runAction(
                            async () => {
                              await liveOpsClient.purchaseItem({
                                itemType: 'FIGHTER',
                                itemId: focusedFighter,
                                currency: 'DIAMONDS',
                              });
                              onSelectShowcaseFighter(focusedFighter, 'skin_default');
                            },
                            tr(
                              `Đã mở nhanh ${getLocalizedFighterName(focusedFighter, lang)} bằng Kim Cương!`,
                              `Unlocked ${getLocalizedFighterName(focusedFighter, lang)} with Gems!`
                            ),
                            'pirate'
                          )
                        }
                        className="min-w-0 flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 whitespace-nowrap cursor-pointer"
                      >
                        <Gem className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">
                          <HeroGems id={focusedFighter} base={fMeta.diamondPrice} /> {tr('KC', 'Gems')}
                        </span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-3.5 py-2 text-xs text-emerald-200">
                    <span>{tr('✓ Đã sở hữu vĩnh viễn', '✓ Permanently Owned')}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        data-testid="liveops-roster-select-btn"
                        onClick={() => {
                          onSelectShowcaseFighter(focusedFighter, fLoadout.equippedSkinId);
                          onClose();
                        }}
                        className="rounded-md bg-amber-400 hover:bg-amber-300 px-3 py-1 font-bold text-stone-950 whitespace-nowrap cursor-pointer"
                      >
                        {tr('Chọn Tướng', 'Select Hero')}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runAction(async () => {
                            await liveOpsClient.equipLoadout({ showcaseFighterId: focusedFighter });
                            onSelectShowcaseFighter(focusedFighter, fLoadout.equippedSkinId);
                          }, tr(`Đã chọn ${getLocalizedFighterName(focusedFighter, lang)} đứng Sảnh 3D!`, `Set ${getLocalizedFighterName(focusedFighter, lang)} as 3D Lobby Hero!`))
                        }
                        className="rounded-md bg-emerald-500 px-3 py-1 font-bold text-slate-950 hover:bg-emerald-400 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {tr('Đặt Đại Diện', 'Set Showcase')}
                      </button>
                    </div>
                  </div>
                )}

                <div className="rounded-lg border border-amber-400/25 bg-slate-950/75 p-3 text-xs space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5 font-mono">
                    <span className="rounded bg-rose-500/15 px-2 py-0.5 text-rose-200">
                      ❤️ {fMeta.combatStats.baseHp}
                    </span>
                    <span className="rounded bg-amber-500/15 px-2 py-0.5 text-amber-200">
                      ⚔ {fMeta.combatStats.attackPower}
                    </span>
                    <span className="rounded bg-purple-500/15 px-2 py-0.5 text-purple-200">
                      🎯 {fMeta.combatStats.critRatePct}% {tr('CM', 'CRIT')}
                    </span>
                    <span className="ml-auto text-cyan-300">
                      🔮 {normalizeRuneSlots(fLoadout.equippedRuneIds).filter(Boolean).length}/18
                    </span>
                  </div>
                  {onInspectHero && (
                    <button
                      type="button"
                      onClick={() => onInspectHero(focusedFighter)}
                      className="w-full rounded-lg bg-amber-400 hover:bg-amber-300 py-2 px-3 text-xs font-black text-stone-950 cursor-pointer"
                    >
                      {tr(
                        'Mở Giao Diện Tướng · Biến Hình, Gắn Chiêu & Lắp Ngọc',
                        'Open Fighter Mastery · Transform, Skills & Runes'
                      )}
                    </button>
                  )}
                </div>

                {/* Awakening Tier Progression */}
                {(() => {
                  const isFocusedBaseOwned = ownedFighters.has(focusedFighter);
                  const nextTier = fLoadout.unlockedMaxAwakenTier + 1;
                  const nextCost = getAwakenTierUnlockCost(focusedFighter, nextTier);
                  return (
                    <div className="rounded-lg border border-white/10 bg-slate-950/60 p-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-white">
                          {tr('Thức Tỉnh: Cấp', 'Awakening: Tier')}{' '}
                          {Math.max(1, fLoadout.unlockedMaxAwakenTier)}
                        </span>
                        {!isFocusedBaseOwned ? (
                          <span className="text-rose-300 font-bold">
                            {tr('🔒 Cần sở hữu nhân vật gốc trước', '🔒 Unlock base fighter first')}
                          </span>
                        ) : !nextCost ? (
                          <span className="text-emerald-300 font-semibold">
                            {tr('Đã Mở Tối Đa', 'Max Tier Unlocked')}
                          </span>
                        ) : null}
                      </div>
                      {!isFocusedBaseOwned ? (
                        <div className="mt-1 text-[11px] font-semibold text-amber-200/90">
                          {tr(`Cần sở hữu ${getLocalizedFighterName(focusedFighter, lang)} trước`, `Requires ${getLocalizedFighterName(focusedFighter, lang)}`)}
                        </div>
                      ) : (
                        nextCost && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void runAction(
                                  async () => {
                                    await liveOpsClient.purchaseItem({
                                      itemType: 'AWAKEN_TIER',
                                      itemId: `tier_${nextTier}`,
                                      fighterId: focusedFighter,
                                      currency: 'GOLD',
                                    });
                                  },
                                  tr(
                                    `Đã mở khóa Bậc Thức Tỉnh ${nextTier}!`,
                                    `Unlocked Awakening Tier ${nextTier}!`
                                  ),
                                  'pirate'
                                )
                              }
                              className="flex-1 rounded-md bg-amber-500/20 border border-amber-400/40 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/30 whitespace-nowrap cursor-pointer"
                            >
                              <CoinMark /> {nextCost.gold.toLocaleString('en-US')} {tr('Vàng', 'Gold')}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void runAction(
                                  async () => {
                                    await liveOpsClient.purchaseItem({
                                      itemType: 'AWAKEN_TIER',
                                      itemId: `tier_${nextTier}`,
                                      fighterId: focusedFighter,
                                      currency: 'DIAMONDS',
                                    });
                                  },
                                  tr(
                                    `Đã mở nhanh Bậc Thức Tỉnh ${nextTier}!`,
                                    `Unlocked Awakening Tier ${nextTier}!`
                                  ),
                                  'pirate'
                                )
                              }
                              className="flex-1 rounded-md bg-cyan-500/20 border border-cyan-400/40 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30 whitespace-nowrap cursor-pointer"
                            >
                              <GemMark /> {nextCost.diamonds} {tr('KC', 'Gems')}
                            </button>
                          </div>
                        )
                      )}
                    </div>
                  );
                })()}

                {/* Visual Hero-Scoped 3D Skins Grid */}
                {(() => {
                  const heroSkins = getSkinsForFighter(focusedFighter);
                  return (
                    <div>
                      <div className="mb-2 flex items-center justify-between gap-2 text-xs font-bold text-slate-200">
                        <span>
                          {tr('Trang Phục', 'Outfits')} · {getLocalizedFighterName(focusedFighter, lang)}
                        </span>
                        <span className="rounded-full border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-black text-amber-200">
                          {heroSkins.length}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 max-h-80 min-h-0 overflow-y-auto pr-1">
                        {heroSkins.map((sk) => {
                          const owned =
                            profile?.ownedSkins.includes(sk.id) || sk.id === 'skin_default';
                          const equipped = fLoadout.equippedSkinId === sk.id;
                          const skinFullName = getLocalizedSkinName(sk.id, sk.name, lang);
                          const shortName = getShortSkinName(sk, lang);
                          const localizedArcLabel = getLocalizedSkinArcLabel(sk.id, sk.arcLabel, lang);

                          return (
                            <div
                              key={sk.id}
                              className={`flex flex-col justify-between gap-2 rounded-xl border p-2 text-xs transition-colors ${
                                equipped
                                  ? 'border-emerald-400/70 bg-emerald-950/25 ring-1 ring-emerald-400/40'
                                  : 'border-white/10 bg-slate-950/80 hover:border-amber-400/45'
                              }`}
                            >
                              <div className="space-y-1.5">
                                <div className="relative">
                                  <SkinVisualThumbnail
                                    skin={sk}
                                    fighterId={focusedFighter}
                                    size="md"
                                    active={equipped}
                                    className="!w-full !h-24"
                                  />
                                  {equipped && (
                                    <span className="absolute top-1.5 left-1.5 z-20 inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400 text-stone-950 shadow">
                                      <Check className="h-3 w-3 stroke-[3]" />
                                    </span>
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div
                                    title={skinFullName}
                                    className="line-clamp-1 font-bold text-[11px] text-white"
                                  >
                                    {shortName}
                                  </div>
                                  {localizedArcLabel && (
                                    <div className="text-[10px] text-slate-400 truncate">
                                      {localizedArcLabel}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1">
                                {owned ? (
                                  <button
                                    type="button"
                                    disabled={busy || equipped}
                                    onClick={() =>
                                      void runAction(async () => {
                                        await liveOpsClient.equipLoadout({
                                          fighterLoadout: {
                                            fighterId: focusedFighter,
                                            equippedSkinId: sk.id,
                                          },
                                        });
                                        onSelectShowcaseFighter(focusedFighter, sk.id);
                                      }, tr(`Đã trang bị ${skinFullName}!`, `Equipped ${skinFullName}!`))
                                    }
                                    className={`w-full rounded-lg px-2 py-1 text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                                      equipped
                                        ? 'bg-emerald-500/25 text-emerald-300'
                                        : 'bg-slate-800 text-white hover:bg-slate-700'
                                    }`}
                                  >
                                    {equipped ? tr('✓ Đang Dùng', '✓ Equipped') : tr('Trang Bị', 'Equip')}
                                  </button>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => onSelectShowcaseFighter(focusedFighter, sk.id)}
                                      className="rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 px-1.5 py-1 text-[10px] font-bold text-slate-200 cursor-pointer"
                                      title={tr('Xem Thử 3D', '3D Preview')}
                                    >
                                      <Eye className="h-3 w-3" />
                                    </button>
                                    {sk.goldPrice !== null && (
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() =>
                                          void runAction(async () => {
                                            await liveOpsClient.purchaseItem({
                                              itemType: 'SKIN',
                                              itemId: sk.id,
                                              currency: 'GOLD',
                                            });
                                            onSelectShowcaseFighter(focusedFighter, sk.id);
                                          }, tr(`Đã sở hữu ${skinFullName}!`, `Unlocked ${skinFullName}!`), 'pirate')
                                        }
                                        className="flex-1 rounded-lg bg-amber-500 px-1.5 py-1 text-[10px] font-black text-slate-950 hover:bg-amber-400 whitespace-nowrap cursor-pointer"
                                      >
                                        <CoinMark /> {pay(sk.goldPrice).toLocaleString('en-US')}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() =>
                                        void runAction(async () => {
                                          await liveOpsClient.purchaseItem({
                                            itemType: 'SKIN',
                                            itemId: sk.id,
                                            currency: 'DIAMONDS',
                                          });
                                          onSelectShowcaseFighter(focusedFighter, sk.id);
                                        }, tr(`Đã sở hữu ${skinFullName}!`, `Unlocked ${skinFullName}!`), 'pirate')
                                      }
                                      className="flex-1 rounded-lg bg-cyan-500 px-1.5 py-1 text-[10px] font-black text-slate-950 hover:bg-cyan-400 whitespace-nowrap cursor-pointer"
                                    >
                                      <GemMark /> {pay(sk.diamondPrice).toLocaleString('en-US')}
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* Sidegrade Skill Variants */}
                <div>
                  <div className="mb-1.5 text-xs font-bold text-slate-200">
                    {tr('Biến Thể Kỹ Năng U / I:', 'Skill Variants U / I:')}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {SKILL_VARIANTS.map((sv) => {
                      const owned =
                        profile?.ownedSkillVariants.includes(sv.id) || sv.goldPrice === 0;
                      const equipped =
                        sv.slot === 1
                          ? fLoadout.equippedSkill1Id === sv.id
                          : fLoadout.equippedSkill2Id === sv.id;

                      const variantName = getLocalizedSkillName(sv.id, sv.name, lang);
                      const variantTag = isEn
                        ? (SKILL_VARIANT_PLAYSTYLE_EN[sv.playstyleTag] ?? sv.playstyleTag)
                        : sv.playstyleTag;

                      return (
                        <div
                          key={sv.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-950/70 px-3 py-1.5 text-xs"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-1.5">
                            <span className="truncate font-semibold text-white">
                              [{sv.slot === 1 ? 'U' : 'I'}] {variantName}
                            </span>
                            <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-amber-300">
                              {variantTag}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {owned ? (
                              <button
                                type="button"
                                disabled={busy || equipped}
                                onClick={() =>
                                  void runAction(async () => {
                                    await liveOpsClient.equipLoadout({
                                      fighterLoadout: {
                                        fighterId: focusedFighter,
                                        ...(sv.slot === 1
                                          ? { equippedSkill1Id: sv.id }
                                          : { equippedSkill2Id: sv.id }),
                                      },
                                    });
                                  }, tr(`Đã đổi lối đánh ${variantName}!`, `Equipped ${variantName}!`))
                                }
                                className={`rounded px-2.5 py-1 font-semibold whitespace-nowrap cursor-pointer ${
                                  equipped
                                    ? 'bg-emerald-500/25 text-emerald-300'
                                    : 'bg-slate-800 text-white hover:bg-slate-700'
                                }`}
                              >
                                {equipped ? tr('Đang Dùng', 'Equipped') : tr('Chọn', 'Select')}
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void runAction(async () => {
                                      await liveOpsClient.purchaseItem({
                                        itemType: 'SKILL_VARIANT',
                                        itemId: sv.id,
                                        currency: 'GOLD',
                                      });
                                    }, tr(`Đã mở khóa ${variantName}!`, `Unlocked ${variantName}!`), 'pirate')
                                  }
                                  className="rounded bg-amber-500/25 px-2 py-1 font-semibold text-amber-200 hover:bg-amber-500/35 whitespace-nowrap cursor-pointer"
                                >
                                  {pay(sv.goldPrice).toLocaleString('en-US')} {tr('Vàng', 'Gold')}
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void runAction(async () => {
                                      await liveOpsClient.purchaseItem({
                                        itemType: 'SKILL_VARIANT',
                                        itemId: sv.id,
                                        currency: 'DIAMONDS',
                                      });
                                    }, tr(`Đã mở khóa ${variantName}!`, `Unlocked ${variantName}!`), 'pirate')
                                  }
                                  className="rounded bg-cyan-500/25 px-2 py-1 font-semibold text-cyan-200 hover:bg-cyan-500/35 whitespace-nowrap cursor-pointer"
                                >
                                  {pay(sv.diamondPrice).toLocaleString('en-US')} {tr('KC', 'Gems')}
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 2. VISUAL-FIRST SHOP & FULL VIP 1-6 CENTER ==================== */}
          {activeModal === 'SHOP_VIP' && (
            <div className="space-y-5 short:space-y-3">
              {/* Shop Visual Navigation Tabs: one row, the pets are one click away in the row above */}
              <div className="min-w-0">
                <div className="flex max-w-full items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {(
                    [
                      { id: 'TOPUP', label: tr('Nạp KC X2', '2X Gem Top-Up'), Icon: Gem },
                      {
                        id: 'SKINS',
                        label: `${tr('Trang Phục', 'Outfits')} (${SKIN_CATALOG.length - 1})`,
                        Icon: Sparkles,
                      },
                      { id: 'VIP_CENTER', label: tr('Đặc Quyền VIP 1–12', 'VIP 1–12 Center'), Icon: Crown },
                      {
                        id: 'RUNES',
                        label: `${tr('Ngọc Bổ Trợ', 'Runes')} (${RUNE_CATALOG.length})`,
                        Icon: Sparkles,
                      },
                      {
                        id: 'SCROLLS',
                        label: `${tr('Chiêu Thức & Bí Kíp', 'Skills & Scrolls')} (${totalSkillsAndScrollsCount})`,
                        Icon: BookOpen,
                      },
                      { id: 'FLASH_EVENTS', label: tr('Ưu Đãi Tuần', 'Weekly Deals'), Icon: Flame },
                      { id: 'COSMETICS', label: tr('K.O. & Khung', 'K.O. & Frames'), Icon: Award },
                      {
                        id: 'WHEEL',
                        label: profile?.wheelSpinsLeft
                          ? tr(`Vòng Quay (${profile.wheelSpinsLeft} lượt)`, `Wheel (${profile.wheelSpinsLeft} free)`)
                          : tr('Vòng Quay Kho Báu', 'Treasure Wheel'),
                        Icon: RotateCw,
                      },
                    ] as const
                  ).map((tb) => {
                    const TabIcon = tb.Icon;
                    return (
                      <button
                        key={tb.id}
                        type="button"
                        onClick={() => setShopTab(tb.id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 xl:px-3 py-2 short:py-1.5 text-xs font-black whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                          shopTab === tb.id
                            ? 'bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20'
                            : 'border border-white/10 bg-slate-900/90 text-slate-300 hover:bg-slate-800 hover:text-white'
                        }`}
                      >
                        <TabIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>{tb.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ---------- TAB 1: TOPUP (FIRST TOP-UP SSS+ LUFFY + DIAMOND CHEST CARDS + PET SANCTUARY) ---------- */}
              {shopTab === 'TOPUP' && (
                <div className="space-y-4">
                  {/* Heroic First Top-Up Banner: Unlock Post-Timeskip Luffy (SSS+) */}
                  {renderFirstTopUpPostTsLuffyBanner(true)}

                  {/* First Top-Up X2 + VIP Monthly Hero Banner */}
                  <div className="relative overflow-hidden rounded-2xl border border-amber-400/45 bg-gradient-to-r from-[#18122b] via-[#12203d] to-[#1a1528] p-4 sm:p-5">
                    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                      <div className="flex min-w-0 flex-1 items-center gap-4">
                        <div className="shrink-0">
                          <DiamondChestArt packId="pack_vip_monthly" isVipCard />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-400/40 px-2.5 py-0.5 text-[11px] font-black text-amber-300">
                            <Crown className="h-3.5 w-3.5 shrink-0" />
                            <span className="break-words">
                              {tr(
                                `THẺ THÁNG HẢI TẶC VIP · TỔNG ${MONTHLY_CARD_GEMS.toLocaleString('en-US')} KC TRONG ${VIP_MONTHLY_CONFIG.durationDays} NGÀY`,
                                `PIRATE VIP MONTHLY PASS · ${MONTHLY_CARD_GEMS.toLocaleString('en-US')} GEMS OVER ${VIP_MONTHLY_CONFIG.durationDays} DAYS`
                              )}
                            </span>
                          </div>
                          <h3 className="mt-1 break-words font-display text-lg sm:text-xl font-bold text-white">
                            {isEn
                              ? `+${VIP_MONTHLY_CONFIG.instantDiamonds} Gems Instant · +${VIP_MONTHLY_CONFIG.dailyDiamonds} Gems/Day · +30% Gold · Instant VIP 2`
                              : `+${VIP_MONTHLY_CONFIG.instantDiamonds} KC Ngay · +${VIP_MONTHLY_CONFIG.dailyDiamonds} KC/Ngày · +30% Vàng · Lên Thẳng VIP 2`}
                          </h3>
                          <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-bold">
                            <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-cyan-200">
                              {tr('−8% toàn cửa hàng', '8% off the whole shop')}
                            </span>
                            <span className="rounded bg-amber-500/15 px-2 py-0.5 text-amber-200">
                              {tr('Khung truy nã Hoàng Kim', '24K gold poster frame')}
                            </span>
                            <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-200">
                              {tr('2 lượt vòng quay/ngày', '2 wheel turns a day')}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 max-w-full shrink-0">
                        {profile?.vipActive ? (
                          <button
                            type="button"
                            disabled={busy || !profile.vipCanClaimDaily}
                            onClick={() =>
                              void runAction(
                                async () => {
                                  await liveOpsClient.claimVipDaily();
                                },
                                tr(
                                  `Đã nhận +${vipDailyGems} Kim Cương đặc quyền VIP hôm nay!`,
                                  `Claimed +${vipDailyGems} daily VIP Gems!`
                                ),
                                'pirate'
                              )
                            }
                            className="rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
                          >
                            {profile.vipCanClaimDaily
                              ? tr(
                                  `🎁 Nhận +${vipDailyGems} KC Hôm Nay`,
                                  `🎁 Claim +${vipDailyGems} Daily Gems`
                                )
                              : tr('✓ Đã Nhận KC VIP Hôm Nay', '✓ Claimed Today')}
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleStartPayPalCheckout('pack_vip_monthly')}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#ffc439] px-4 py-2.5 text-xs font-black text-slate-950 hover:bg-[#f4b728] cursor-pointer"
                            >
                              <CreditCard className="h-4 w-4 shrink-0" />
                              PayPal · ${VIP_MONTHLY_CONFIG.priceUsd.toFixed(2)}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleStartVietQrCheckout('pack_vip_monthly')}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/50 bg-cyan-500/20 px-4 py-2.5 text-xs font-black text-cyan-200 hover:bg-cyan-500/30 cursor-pointer"
                            >
                              <QrCode className="h-4 w-4 shrink-0" />
                              VietQR · {VIP_MONTHLY_CONFIG.priceVnd.toLocaleString('en-US')}
                              {isEn ? ' VND' : 'đ'}
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => setShopTab('VIP_CENTER')}
                          className="rounded-xl border border-amber-400/40 bg-slate-900/90 px-3 py-2.5 text-xs font-bold text-amber-300 hover:bg-slate-800 cursor-pointer"
                        >
                          {tr('Xem VIP 1–12 →', 'View VIP 1–12 →')}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Visual Diamond Chest Cards Grid (Balanced 3-Column Layout) */}
                  <div
                    id="topup-packages-grid"
                    className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
                  >
                    {TOPUP_PACKAGES.map((pkg) => {
                      const firstTimeAvailable =
                        pkg.bonusDiamondsFirstTime > 0 &&
                        !profile?.firstTopUpPackagesUsed?.includes(pkg.id);
                      const vipPts =
                        PACK_VIP_POINTS[pkg.id] ?? pkg.vipPointsGranted ?? 200;
                      const theme = getTopUpPackageTheme(pkg.id);
                      const totalFirstTimeDiamonds =
                        pkg.diamonds + pkg.bonusDiamondsFirstTime;

                      return (
                        <div
                          key={pkg.id}
                          className={`group min-w-0 flex flex-col justify-between overflow-hidden rounded-2xl border-2 ${theme.borderCls} bg-[#0f172a] transition-all duration-200 hover:-translate-y-1`}
                        >
                          {/* Rich 16:9 Artwork Header with Instant SVG Fallback */}
                          <div
                            className={`relative aspect-video w-full overflow-hidden bg-gradient-to-b ${theme.headerBgCls}`}
                          >
                            <ShopPackageArtwork
                              packId={pkg.id}
                              packName={isEn ? (TOPUP_PACKAGE_EN[pkg.id]?.nameEn ?? pkg.name) : pkg.name}
                              isVipCard={pkg.kind === 'VIP_MONTHLY'}
                              className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                            />
                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0f172a] via-transparent to-slate-950/50" />

                            <span
                              className={`absolute left-2.5 top-2.5 max-w-[65%] truncate rounded-md px-2 py-0.5 text-[10px] font-black shadow ${theme.badgeCls}`}
                            >
                              {firstTimeAvailable
                                ? tr('🔥 X2 NẠP ĐẦU', '🔥 2X FIRST TOP-UP')
                                : pkg.kind === 'VIP_MONTHLY'
                                  ? tr('👑 THẺ THÁNG VIP', '👑 VIP MONTHLY PASS')
                                  : isEn
                                    ? (TOPUP_PACKAGE_EN[pkg.id]?.badgeEn ?? pkg.badge ?? theme.tierLabel)
                                    : (pkg.badge ?? theme.tierLabel)}
                            </span>
                            <span className="absolute right-2.5 top-2.5 rounded-md border border-amber-400/45 bg-slate-950/85 px-2 py-0.5 font-mono text-[10px] font-black text-amber-300 shadow">
                              +{vipPts.toLocaleString('en-US')} VIP
                            </span>
                            <span className="absolute bottom-2 left-3 rounded bg-slate-950/75 px-2 py-0.5 font-mono text-[9px] font-black tracking-wider text-slate-200 border border-white/10">
                              {theme.tierLabel}
                            </span>
                          </div>

                          {/* Card Body & Dual Checkout CTAs */}
                          <div className="flex min-w-0 flex-1 flex-col justify-between p-4 pt-3">
                            <div className="min-w-0 text-center space-y-1.5">
                              <h4 className="line-clamp-2 min-h-[2.5rem] text-sm font-black leading-snug text-white">
                                {isEn ? (TOPUP_PACKAGE_EN[pkg.id]?.nameEn ?? pkg.name) : pkg.name}
                              </h4>

                              <div className="font-mono text-2xl sm:text-3xl font-black tracking-tight text-cyan-300 tabular-nums">
                                +{pkg.diamonds.toLocaleString('en-US')} {tr('KC', 'Gems')}
                              </div>

                              {firstTimeAvailable ? (
                                <div className="space-y-1">
                                  <div className="inline-flex max-w-full items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/45 px-2.5 py-0.5 font-mono text-[11px] font-black text-emerald-300">
                                    <span>
                                      {isEn
                                        ? `🎁 +${pkg.bonusDiamondsFirstTime.toLocaleString('en-US')} 1st Top-Up Bonus`
                                        : `🎁 +${pkg.bonusDiamondsFirstTime.toLocaleString('en-US')} KC Nạp Đầu`}
                                    </span>
                                  </div>
                                  <div className="text-[11px] font-black text-amber-300">
                                    {isEn
                                      ? `Total ${totalFirstTimeDiamonds.toLocaleString('en-US')} Gems on 1st top-up!`
                                      : `Tổng nhận ${totalFirstTimeDiamonds.toLocaleString('en-US')} KC lần đầu!`}
                                  </div>
                                </div>
                              ) : pkg.kind === 'VIP_MONTHLY' ? (
                                <div className="inline-flex max-w-full items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/45 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                                  +{VIP_MONTHLY_CONFIG.dailyDiamonds} {tr('KC', 'Gems')} ×{' '}
                                  {VIP_MONTHLY_CONFIG.durationDays} {tr('Ngày', 'Days')}
                                </div>
                              ) : (
                                <div className="text-[11px] font-semibold text-slate-400">
                                  {tr('Cộng tức thì vào tài khoản', 'Instant account delivery')}
                                </div>
                              )}
                            </div>

                            <div className="mt-4 grid grid-cols-1 gap-2 min-w-0">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleStartPayPalCheckout(pkg.id)}
                                className="inline-flex w-full min-w-0 items-center justify-center gap-2 rounded-xl bg-[#ffc439] px-3 py-2.5 text-xs font-black text-slate-950 hover:bg-[#f4b728] shadow-md shadow-amber-500/15 transition-colors cursor-pointer"
                              >
                                <CreditCard className="h-4 w-4 shrink-0" />
                                <span>PayPal · ${pkg.priceUsd.toFixed(2)}</span>
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleStartVietQrCheckout(pkg.id)}
                                className="inline-flex w-full min-w-0 items-center justify-center gap-2 rounded-xl border border-cyan-400/50 bg-cyan-500/20 px-3 py-2 text-xs font-black text-cyan-200 hover:bg-cyan-500/30 transition-colors cursor-pointer"
                              >
                                <QrCode className="h-4 w-4 shrink-0" />
                                <span>
                                  VietQR · {pkg.priceVnd.toLocaleString('en-US')}
                                  {isEn ? ' VND' : 'đ'}
                                </span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Companion Pet Sanctuary Visual Shortcut Card */}
                  {renderPetSanctuaryPromoCard()}
                </div>
              )}

              {/* ---------- TAB 1B: HERO-SCOPED VISUAL OUTFIT WARDROBE (CLICK HERO PORTRAIT → VIEW HERO'S SKINS) ---------- */}
              {shopTab === 'SKINS' && (() => {
                const activeHeroMeta = FIGHTER_CATALOG[skinShopFighterId] ?? FIGHTER_CATALOG.luffy;
                const activeHeroSkins = getSkinsForFighter(skinShopFighterId);
                const activeHeroLoadout = effectiveProfile?.loadouts?.[skinShopFighterId];
                const equippedSkinId = activeHeroLoadout?.equippedSkinId ?? 'skin_default';
                const ownedHeroSkinsCount = activeHeroSkins.filter(
                  (sk) => sk.id === 'skin_default' || Boolean(profile?.ownedSkins.includes(sk.id))
                ).length;

                return (
                  <div className="space-y-4">
                    {/* Hero Portrait Selector Strip */}
                    <div className="rounded-2xl border border-amber-400/30 bg-[#0b1224] p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Crown className="h-4 w-4 text-amber-300 shrink-0" />
                          <h3 className="font-display text-sm sm:text-base font-black text-white truncate">
                            {tr('Chọn Tướng Xem Trang Phục', 'Pick a Hero to Browse Outfits')}
                          </h3>
                        </div>
                        <span className="rounded-full border border-white/10 bg-slate-900 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-200 shrink-0">
                          {ALL_FIGHTER_IDS.length} {tr('Tướng', 'Heroes')}
                        </span>
                      </div>

                      <div
                        data-testid="shop-skins-hero-strip"
                        className="flex items-stretch gap-2 overflow-x-auto pb-1.5 no-scrollbar"
                      >
                        {ALL_FIGHTER_IDS.map((fid) => {
                          const cat = FIGHTER_CATALOG[fid];
                          const heroSkinList = getSkinsForFighter(fid);
                          const nonDefaultCount = Math.max(0, heroSkinList.length - 1);
                          const isSelected = skinShopFighterId === fid;

                          return (
                            <button
                              key={fid}
                              type="button"
                              onClick={() => {
                                setSkinShopFighterId(fid);
                                setFocusedFighter(fid);
                                onSelectShowcaseFighter(
                                  fid,
                                  effectiveProfile?.loadouts?.[fid]?.equippedSkinId ?? 'skin_default'
                                );
                              }}
                              className={`group relative w-[78px] sm:w-[86px] shrink-0 aspect-[3/4] overflow-hidden rounded-xl border text-left transition-all duration-150 cursor-pointer ${
                                isSelected
                                  ? 'border-amber-400 ring-2 ring-amber-400/75 shadow-[0_0_16px_rgba(251,191,36,0.4)]'
                                  : 'border-white/12 bg-slate-900 hover:-translate-y-0.5 hover:border-amber-300/60'
                              }`}
                            >
                              <CharacterPortrait
                                id={fid}
                                className="h-full w-full"
                                imgClassName="h-full w-full object-cover object-[50%_15%] transition-transform duration-200 group-hover:scale-105"
                              />
                              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/25 to-transparent" />
                              <span className="absolute top-1 right-1 rounded-md border border-amber-400/50 bg-slate-950/85 px-1.5 py-0.5 font-mono text-[9.5px] font-black text-amber-300">
                                {nonDefaultCount}
                              </span>
                              {isSelected && (
                                <span className="absolute top-1 left-1 inline-flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-stone-950 shadow">
                                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                                </span>
                              )}
                              <div className="absolute inset-x-0 bottom-0 p-1.5 leading-tight" title={getLocalizedFighterName(fid, lang)}>
                                <div className="text-[11px] font-black text-white">{getCallName(fid, lang)}</div>
                                {isYoungerEdition(fid) && (
                                  <div className="text-[9.5px] font-semibold text-amber-200">{tr('Trước 2 năm', 'Pre-TS')}</div>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Selected Hero Banner + Visual Outfits Grid */}
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="h-10 w-10 rounded-xl overflow-hidden border-2 border-amber-400/70 bg-slate-950 shrink-0">
                            <CharacterPortrait id={skinShopFighterId} className="h-full w-full" />
                          </div>
                          <div className="min-w-0">
                            <h4 className="font-display text-base sm:text-lg font-black text-white truncate">
                              {getLocalizedFighterName(skinShopFighterId, lang)}
                            </h4>
                            <div className="text-[11px] font-bold text-amber-300">
                              {tr('Bậc', 'Tier')} {activeHeroMeta.tier} · {ownedHeroSkinsCount}/
                              {activeHeroSkins.length} {tr('Trang Phục', 'Outfits')}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div
                        data-testid="shop-skins-hero-grid"
                        className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3"
                      >
                        {activeHeroSkins.map((sk) => {
                          const owned =
                            sk.id === 'skin_default' || Boolean(profile?.ownedSkins.includes(sk.id));
                          const equipped = equippedSkinId === sk.id;
                          const shortName = getShortSkinName(sk, lang);

                          return (
                            <div
                              key={sk.id}
                              className={`flex flex-col justify-between gap-3 rounded-2xl border p-3 transition-all duration-150 ${
                                equipped
                                  ? 'border-emerald-400/70 bg-[#0d1f24] ring-1 ring-emerald-400/35'
                                  : 'border-white/12 bg-[#0f172a] hover:-translate-y-0.5 hover:border-amber-400/50'
                              }`}
                            >
                              <div className="space-y-2.5">
                                <SkinVisualThumbnail
                                  skin={sk}
                                  fighterId={skinShopFighterId}
                                  size="lg"
                                  active={equipped}
                                />
                                <div className="flex items-center justify-between gap-2 min-w-0 px-0.5">
                                  <h5
                                    title={getLocalizedSkinName(sk.id, sk.name, lang)}
                                    className="truncate text-sm font-black text-white"
                                  >
                                    {shortName}
                                  </h5>
                                  {equipped ? (
                                    <span className="shrink-0 rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black text-emerald-300">
                                      {tr('Đang Mặc', 'Equipped')}
                                    </span>
                                  ) : owned ? (
                                    <span className="shrink-0 rounded-full border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-black text-cyan-200">
                                      {tr('Đã Sở Hữu', 'Owned')}
                                    </span>
                                  ) : null}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                                {!owned && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onSelectShowcaseFighter(skinShopFighterId, sk.id)
                                    }
                                    className="inline-flex items-center gap-1 rounded-xl border border-slate-600 bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs font-bold text-slate-200 cursor-pointer"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                    <span>{tr('Xem Thử', 'Preview')}</span>
                                  </button>
                                )}

                                {owned ? (
                                  <button
                                    type="button"
                                    disabled={busy || equipped}
                                    onClick={() =>
                                      void runAction(async () => {
                                        await liveOpsClient.equipLoadout({
                                          fighterLoadout: {
                                            fighterId: skinShopFighterId,
                                            equippedSkinId: sk.id,
                                          },
                                        });
                                        onSelectShowcaseFighter(skinShopFighterId, sk.id);
                                      }, tr(`Đã trang bị ${shortName}!`, `Equipped ${shortName}!`))
                                    }
                                    className={`flex-1 rounded-xl px-4 py-2 text-xs font-black cursor-pointer transition-colors ${
                                      equipped
                                        ? 'border border-emerald-400/40 bg-emerald-500/20 text-emerald-300'
                                        : 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                                    }`}
                                  >
                                    {equipped
                                      ? tr('✓ Đang Sử Dụng', '✓ Equipped')
                                      : tr('Trang Bị Ngay', 'Equip Now')}
                                  </button>
                                ) : (
                                  <>
                                    {sk.goldPrice !== null && (
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() =>
                                          void runAction(async () => {
                                            await liveOpsClient.purchaseItem({
                                              itemType: 'SKIN',
                                              itemId: sk.id,
                                              currency: 'GOLD',
                                            });
                                            onSelectShowcaseFighter(skinShopFighterId, sk.id);
                                          }, tr(`Đã mở khóa ${shortName}!`, `Unlocked ${shortName}!`), 'pirate')
                                        }
                                        className="flex-1 rounded-xl bg-amber-500 px-3 py-2 text-xs font-black text-slate-950 hover:bg-amber-400 whitespace-nowrap cursor-pointer"
                                      >
                                        <CoinMark /> {pay(sk.goldPrice).toLocaleString('en-US')}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() =>
                                        void runAction(async () => {
                                          await liveOpsClient.purchaseItem({
                                            itemType: 'SKIN',
                                            itemId: sk.id,
                                            currency: 'DIAMONDS',
                                          });
                                          onSelectShowcaseFighter(skinShopFighterId, sk.id);
                                        }, tr(`Đã mở khóa ${shortName}!`, `Unlocked ${shortName}!`), 'pirate')
                                      }
                                      className="flex-1 rounded-xl bg-cyan-500 px-3 py-2 text-xs font-black text-slate-950 hover:bg-cyan-400 whitespace-nowrap cursor-pointer"
                                    >
                                      <GemMark /> {pay(sk.diamondPrice).toLocaleString('en-US')} {tr('KC', 'Gems')}
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* ---------- TAB 2: FULL 12-TIER ONE PIECE VIP PRESTIGE HUB (VIP 1 -> VIP 12) ---------- */}
              {shopTab === 'VIP_CENTER' && (
                <div className="space-y-4">
                  {/* Player Live VIP 0 -> VIP 12 Progress Card */}
                  <div className="overflow-hidden rounded-2xl border border-amber-400/45 bg-gradient-to-r from-[#141a30] via-[#1c1632] to-[#11192e] p-4 sm:p-5 shadow-xl">
                    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                      <div className="flex min-w-0 flex-1 items-center gap-4">
                        <VipPirateCrownArt
                          tier={vipState.currentTier}
                          className="h-20 w-20 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md bg-amber-400 px-2 py-0.5 text-xs font-black text-slate-950">
                              {vipState.currentTier > 0
                                ? isEn
                                  ? vipState.currentMeta?.titleEn
                                  : vipState.currentMeta?.title
                                : tr('VIP 0 · Tân Binh Hải Tặc', 'VIP 0 · East Blue Sailor')}
                            </span>
                            <span
                              className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                                vipState.isMonthlyActive
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {vipState.isMonthlyActive
                                ? tr('✓ Thẻ Tháng VIP Đang Bật', '✓ Monthly VIP Active')
                                : tr('Thẻ Tháng Chưa Kích Hoạt', 'Monthly Pass Inactive')}
                            </span>
                            <span className="rounded-md border border-rose-400/35 bg-rose-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-rose-200">
                              {tr(
                                `Cấp tối đa: VIP ${MAX_VIP_LEVEL}`,
                                `Max Prestige: VIP ${MAX_VIP_LEVEL}`
                              )}
                            </span>
                          </div>

                          <div className="mt-2.5 max-w-2xl min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                              <span className="text-amber-200">
                                {tr('Tiến Độ VIP (0 → 12):', 'VIP Progress (0 → 12):')}{' '}
                                {vipState.vipPoints.toLocaleString('en-US')} /{' '}
                                {(
                                  vipState.nextTier?.requiredPoints ??
                                  VIP_TIERS_DATA[VIP_TIERS_DATA.length - 1].requiredPoints
                                ).toLocaleString('en-US')}{' '}
                                {tr('Điểm', 'PTS')}
                              </span>
                              {vipState.nextTier ? (
                                <span className="text-cyan-300">
                                  {tr('Tiếp theo:', 'Next:')}{' '}
                                  {isEn ? vipState.nextTier.titleEn : vipState.nextTier.title}
                                </span>
                              ) : (
                                <span className="text-amber-300">
                                  {tr(
                                    '👑 Đạt Đỉnh Bá Vương Thế Giới VIP 12!',
                                    '👑 VIP 12 Supreme World Sovereign Reached!'
                                  )}
                                </span>
                              )}
                            </div>
                            <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full border border-white/15 bg-slate-950">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-rose-400 transition-all duration-500"
                                style={{ width: `${vipState.progressPct}%` }}
                              />
                            </div>
                            {/* 12-Step Milestone Progress Strip to VIP 12 */}
                            <div className="mt-2 flex flex-wrap items-center gap-1">
                              {VIP_TIERS_DATA.map((m) => {
                                const reached = vipState.currentTier >= m.tier;
                                const active = selectedVipTier === m.tier;
                                return (
                                  <button
                                    key={`track-${m.tier}`}
                                    type="button"
                                    onClick={() => setSelectedVipTier(m.tier)}
                                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold transition-colors cursor-pointer ${
                                      active
                                        ? 'bg-amber-400 text-slate-950'
                                        : reached
                                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                                          : 'bg-slate-900 text-slate-400 border border-white/10 hover:text-white'
                                    }`}
                                  >
                                    V{m.tier}
                                  </button>
                                );
                              })}
                            </div>
                            <p className="mt-1.5 break-words text-[11px] text-slate-300">
                              {vipState.currentMeta
                                ? tr(
                                    `Tiếp tế VIP hiện tại mỗi ngày: +${vipState.currentMeta.perks.dailyFreeGold.toLocaleString('en-US')} Vàng & +${vipDailyGems} Kim Cương · Giảm -${vipState.currentMeta.perks.shopDiscountPct}% Cửa Hàng.`,
                                    `Current Daily VIP Supply: +${vipState.currentMeta.perks.dailyFreeGold.toLocaleString('en-US')} Gold & +${vipDailyGems} Gems · -${vipState.currentMeta.perks.shopDiscountPct}% Shop Discount.`
                                  )
                                : tr(
                                    'Nạp thêm Kim Cương hoặc kích hoạt Thẻ Tháng VIP để mở khóa đặc quyền VIP 1 → VIP 12!',
                                    'Top up Gems or activate the VIP Monthly Pass to unlock VIP 1 → VIP 12 prestige perks!'
                                  )}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 max-w-full shrink-0">
                        {profile?.vipCanClaimDaily ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              const claimGems = vipDailyGems;
                              const claimGold = vipState.currentMeta?.perks.dailyFreeGold ?? 0;
                              void runAction(
                                async () => {
                                  await liveOpsClient.claimVipDaily();
                                },
                                tr(
                                  `Đã nhận tiếp tế VIP: +${claimGems} KC${claimGold > 0 ? ` & +${claimGold.toLocaleString('en-US')} Vàng` : ''}!`,
                                  `Claimed VIP Supply: +${claimGems} Gems${claimGold > 0 ? ` & +${claimGold.toLocaleString('en-US')} Gold` : ''}!`
                                ),
                                'pirate'
                              );
                            }}
                            className="rounded-xl bg-emerald-400 px-4 py-2.5 text-xs font-black text-slate-950 hover:bg-emerald-300 cursor-pointer"
                          >
                            {tr(
                              `🎁 Nhận +${vipDailyGems} KC${vipState.currentMeta?.perks.dailyFreeGold ? ` & +${vipState.currentMeta.perks.dailyFreeGold.toLocaleString('en-US')} Vàng` : ''}`,
                              `🎁 Claim +${vipDailyGems} Gems${vipState.currentMeta?.perks.dailyFreeGold ? ` & +${vipState.currentMeta.perks.dailyFreeGold.toLocaleString('en-US')} Gold` : ''}`
                            )}
                          </button>
                        ) : !vipState.isMonthlyActive ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleStartVietQrCheckout('pack_vip_monthly')}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/60 bg-amber-500/20 px-4 py-2.5 text-xs font-black text-amber-200 hover:bg-amber-500/30 cursor-pointer"
                          >
                            <Crown className="h-4 w-4 shrink-0 text-amber-300" />
                            {tr(
                              `Bật Thẻ Tháng (${VIP_MONTHLY_CONFIG.priceVnd.toLocaleString('en-US')}đ)`,
                              `Activate Pass ($${VIP_MONTHLY_CONFIG.priceUsd.toFixed(2)})`
                            )}
                          </button>
                        ) : null}

                        <button
                          type="button"
                          onClick={() => setShopTab('TOPUP')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-4 py-2.5 text-xs font-black text-slate-950 hover:from-amber-300 hover:to-amber-400 cursor-pointer shadow-lg shadow-amber-500/20"
                        >
                          <Gem className="h-4 w-4 shrink-0" />
                          {tr('Nạp Kim Cương Lên VIP', 'Top Up Gems for VIP')}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Interactive VIP 1 -> VIP 12 Responsive Tier Grid Selector (2x6 on Desktop) */}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                    {VIP_TIERS_DATA.map((v) => {
                      const isSelected = selectedVipTier === v.tier;
                      const isUnlocked = vipState.currentTier >= v.tier;
                      return (
                        <button
                          key={v.tier}
                          type="button"
                          onClick={() => setSelectedVipTier(v.tier)}
                          className={`min-w-0 overflow-hidden flex flex-col items-center rounded-xl border p-2.5 text-center transition-all cursor-pointer ${
                            isSelected
                              ? 'border-amber-400 bg-amber-500/15 ring-2 ring-amber-400/40'
                              : isUnlocked
                                ? 'border-emerald-400/35 bg-[#101c2e] hover:border-emerald-400/60'
                                : 'border-white/10 bg-[#0d1424] hover:border-white/25'
                          }`}
                        >
                          <VipPirateCrownArt tier={v.tier} className="h-11 w-11" />
                          <span
                            className="mt-1 text-xs font-black"
                            style={{ color: v.accentHex }}
                          >
                            {v.shortLabel}
                          </span>
                          <span className="w-full truncate text-[11px] font-bold text-white">
                            {(isEn ? v.titleEn : v.title).split('·')[1]?.trim()}
                          </span>
                          <span className="mt-0.5 font-mono text-[10px] text-slate-400">
                            {isUnlocked
                              ? tr('✓ Đã Đạt', '✓ Unlocked')
                              : `${v.requiredPoints.toLocaleString('en-US')} PTS`}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected VIP Tier Visual Perk Showcase + Daily Supply Preview */}
                  <div
                    className={`overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br ${selectedVipDef.glowClass} p-4 sm:p-5`}
                  >
                    <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-4 lg:flex-row lg:items-center">
                      <div className="flex min-w-0 flex-1 items-center gap-4">
                        <VipPirateCrownArt
                          tier={selectedVipDef.tier}
                          className="h-20 w-20 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3
                              className="break-words font-display text-xl sm:text-2xl font-black"
                              style={{ color: selectedVipDef.accentHex }}
                            >
                              {isEn ? selectedVipDef.titleEn : selectedVipDef.title}
                            </h3>
                            {vipState.currentTier >= selectedVipDef.tier ? (
                              <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                                {tr('✓ Đang Sở Hữu', '✓ Active')}
                              </span>
                            ) : (
                              <span className="rounded-full bg-slate-900/90 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                                {tr(
                                  `Mốc ${selectedVipDef.requiredPoints.toLocaleString('en-US')} Điểm VIP`,
                                  `Requires ${selectedVipDef.requiredPoints.toLocaleString('en-US')} VIP PTS`
                                )}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 break-words text-xs text-slate-300">
                            {isEn ? selectedVipDef.epithetEn : selectedVipDef.epithet}
                          </p>
                          {/* Daily Supply Preview Pill */}
                          <div className="mt-2 inline-flex flex-wrap items-center gap-2 rounded-lg border border-amber-400/35 bg-slate-950/80 px-3 py-1 text-[11px] font-bold">
                            <span className="text-amber-300">
                              {tr('🎁 Tiếp Tế Hàng Ngày:', '🎁 Daily VIP Supply:')}
                            </span>
                            <span className="font-mono text-yellow-300">
                              +{selectedVipDef.perks.dailyFreeGold.toLocaleString('en-US')}{' '}
                              {tr('Vàng', 'Gold')}
                            </span>
                            <span className="text-slate-500">·</span>
                            <span className="font-mono text-cyan-300">
                              +{selectedVipDef.perks.dailyFreeDiamonds} {tr('Kim Cương', 'Gems')}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* 1-Click Direct Checkout to Reach Selected VIP Tier */}
                      <div className="flex flex-wrap items-center gap-2 max-w-full shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleStartPayPalCheckout(selectedVipPack.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#ffc439] px-4 py-2.5 text-xs font-black text-slate-950 hover:bg-[#f4b728] cursor-pointer"
                        >
                          <CreditCard className="h-4 w-4 shrink-0" />
                          {tr(
                            `PayPal Lên ${selectedVipDef.shortLabel} ($${selectedVipPack.priceUsd.toFixed(2)})`,
                            `PayPal for ${selectedVipDef.shortLabel} ($${selectedVipPack.priceUsd.toFixed(2)})`
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleStartVietQrCheckout(selectedVipPack.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/50 bg-cyan-500/20 px-4 py-2.5 text-xs font-black text-cyan-200 hover:bg-cyan-500/30 cursor-pointer"
                        >
                          <QrCode className="h-4 w-4 shrink-0" />
                          VietQR MB ({selectedVipPack.priceVnd.toLocaleString('en-US')}
                          {isEn ? ' VND' : 'đ'})
                        </button>
                      </div>
                    </div>

                    {/* 6 Visual Perk Stat Cards (Crisp SVG Icons + Tabular Values) */}
                    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                      {[
                        {
                          Icon: Gem,
                          val: `+${selectedVipDef.perks.dailyFreeDiamonds} ${tr('KC', 'Gems')} · +${selectedVipDef.perks.dailyFreeGold.toLocaleString('en-US')}G`,
                          label: tr('Tiếp Tế Mỗi Ngày', 'Daily VIP Supply'),
                          tone: 'text-cyan-300',
                          badgeBg: 'border-cyan-400/35 bg-cyan-500/15 text-cyan-300',
                        },
                        {
                          Icon: Trophy,
                          val: `+${selectedVipDef.perks.bountyGrindBoostPct}%`,
                          label: tr('Cày Truy Nã (Beri)', 'Bounty Boost'),
                          tone: 'text-amber-300',
                          badgeBg: 'border-amber-400/35 bg-amber-500/15 text-amber-300',
                        },
                        {
                          Icon: Coins,
                          val: `+${selectedVipDef.perks.matchGoldBonusPct}%`,
                          label: tr('Vàng Sau Trận', 'Match Gold'),
                          tone: 'text-yellow-300',
                          badgeBg: 'border-yellow-400/35 bg-yellow-500/15 text-yellow-300',
                        },
                        {
                          Icon: Percent,
                          val: `-${selectedVipDef.perks.shopDiscountPct}%`,
                          label: tr('Ưu Đãi Cửa Hàng', 'Shop Discount'),
                          tone: 'text-emerald-300',
                          badgeBg: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300',
                        },
                        {
                          Icon: RotateCw,
                          val: `${selectedVipDef.perks.extraWheelSpins} ${tr('Lượt/Ngày', 'Spins/Day')}`,
                          label: tr('Vòng Quay Kho Báu', 'Treasure Wheel'),
                          tone: 'text-purple-300',
                          badgeBg: 'border-purple-400/35 bg-purple-500/15 text-purple-300',
                        },
                        {
                          Icon: Crown,
                          val: isEn
                            ? selectedVipDef.perks.auraFrameNameEn
                            : selectedVipDef.perks.auraFrameName,
                          label: tr('Khung & Hào Quang', 'Frame & Aura'),
                          tone: 'text-rose-300',
                          badgeBg: 'border-rose-400/35 bg-rose-500/15 text-rose-300',
                        },
                      ].map((pk) => {
                        const PerkIcon = pk.Icon;
                        return (
                          <div
                            key={pk.label}
                            title={String(pk.val)}
                            className="min-w-0 overflow-hidden rounded-xl border border-white/10 bg-slate-950/75 p-3 text-center flex flex-col items-center justify-between"
                          >
                            <span
                              className={`h-9 w-9 rounded-lg border inline-flex items-center justify-center ${pk.badgeBg}`}
                            >
                              <PerkIcon className="h-4 w-4" />
                            </span>
                            <div
                              className={`mt-2 break-words leading-tight text-xs sm:text-sm font-black tabular-nums ${pk.tone}`}
                            >
                              {pk.val}
                            </div>
                            <div className="mt-0.5 text-[11px] font-semibold text-slate-400">
                              {pk.label}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Full Bilingual VIP Tier Perks List */}
                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {(isEn ? selectedVipDef.perksEn : selectedVipDef.perksVi).map((perkText) => (
                        <div
                          key={perkText}
                          className="flex items-start gap-2 rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-xs text-slate-200"
                        >
                          <Check
                            className="mt-0.5 h-3.5 w-3.5 shrink-0"
                            style={{ color: selectedVipDef.accentHex }}
                          />
                          <span className="min-w-0 break-words">{perkText}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Companion Pet Sanctuary Promo Card in VIP Center */}
                  {renderPetSanctuaryPromoCard()}
                </div>
              )}

              {/* ---------- TAB 3: VISUAL RUNE GEM SHOP ---------- */}
              {shopTab === 'RUNES' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                    <div className="flex max-w-full items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap no-scrollbar">
                      {(
                        [
                          { id: 'ALL', label: `🔮 ${tr('Tất Cả', 'All')} (${RUNE_CATALOG.length})` },
                          { id: 'RED', label: tr('🔴 Hồng Ngọc (Công · CM)', '🔴 Crimson (ATK · CRIT)') },
                          {
                            id: 'PURPLE',
                            label: tr('🟣 Tử Ngọc (ST CM · Tốc · Nộ)', '🟣 Violet (CDMG · SPD · Rage)'),
                          },
                          {
                            id: 'GREEN',
                            label: tr('🟢 Lục Bảo (HP · Giáp · Hồi)', '🟢 Emerald (HP · DEF · CDR)'),
                          },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setRuneColorFilter(f.id)}
                          className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                            runeColorFilter === f.id
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                    {onInspectHero && (
                      <button
                        type="button"
                        onClick={() => onInspectHero(focusedFighter)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {tr('Mở Thiên Bàn Ngọc 18 Ô', 'Open 18-Slot Rune Board')}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                    {RUNE_CATALOG.filter(
                      (r) => runeColorFilter === 'ALL' || r.color === runeColorFilter
                    ).map((rune) => {
                      const owned = profile?.ownedRunes?.includes(rune.id) ?? false;
                      const runeLv = owned
                        ? Math.max(
                            1,
                            Math.min(RUNE_MAX_LEVEL, profile?.runeLevels?.[rune.id] ?? 1)
                          )
                        : 1;
                      const mult = getRuneLevelMultiplier(runeLv);
                      const fmtPct = (v?: number) => (v ? Math.round(v * mult * 10) / 10 : 0);
                      const fmtInt = (v?: number) => (v ? Math.round(v * mult) : 0);
                      const isMythic = rune.rarity === 'MYTHIC_QUEST';
                      const upgCost =
                        owned && runeLv < RUNE_MAX_LEVEL
                          ? getRuneUpgradeCost(rune, runeLv + 1)
                          : null;

                      const statPills: Array<{ text: string; cls: string }> = [];
                      if (rune.bonuses.attackPct) {
                        statPills.push({
                          text: `⚔ +${fmtPct(rune.bonuses.attackPct)}% ${tr('Công', 'ATK')}`,
                          cls: 'bg-rose-500/20 text-rose-200 border-rose-400/35',
                        });
                      }
                      if (rune.bonuses.critRatePct) {
                        statPills.push({
                          text: `🎯 +${fmtPct(rune.bonuses.critRatePct)}% ${tr('CM', 'CRIT')}`,
                          cls: 'bg-amber-500/20 text-amber-200 border-amber-400/35',
                        });
                      }
                      if (rune.bonuses.critDamagePct) {
                        statPills.push({
                          text: `💥 +${fmtPct(rune.bonuses.critDamagePct)}% ${tr('ST CM', 'CDMG')}`,
                          cls: 'bg-purple-500/20 text-purple-200 border-purple-400/35',
                        });
                      }
                      if (rune.bonuses.hpBonus) {
                        statPills.push({
                          text: `❤️ +${fmtInt(rune.bonuses.hpBonus)} HP`,
                          cls: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35',
                        });
                      }
                      if (rune.bonuses.defensePct) {
                        statPills.push({
                          text: `🛡 +${fmtPct(rune.bonuses.defensePct)}% ${tr('Giáp', 'DEF')}`,
                          cls: 'bg-teal-500/20 text-teal-200 border-teal-400/35',
                        });
                      }
                      if (rune.bonuses.moveSpeedPct) {
                        statPills.push({
                          text: `💨 +${fmtPct(rune.bonuses.moveSpeedPct)}% ${tr('Tốc', 'SPD')}`,
                          cls: 'bg-sky-500/20 text-sky-200 border-sky-400/35',
                        });
                      }
                      if (rune.bonuses.rageGainPct) {
                        statPills.push({
                          text: `⚡ +${fmtPct(rune.bonuses.rageGainPct)}% ${tr('Nộ', 'Rage')}`,
                          cls: 'bg-yellow-500/20 text-yellow-200 border-yellow-400/35',
                        });
                      }
                      if (rune.bonuses.cooldownHastePct) {
                        statPills.push({
                          text: `⏱ +${fmtPct(rune.bonuses.cooldownHastePct)}% ${tr('Hồi', 'CDR')}`,
                          cls: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/35',
                        });
                      }
                      if (rune.bonuses.lifestealPct) {
                        statPills.push({
                          text: `🩸 +${fmtPct(rune.bonuses.lifestealPct)}% ${tr('Hút', 'Leech')}`,
                          cls: 'bg-pink-500/20 text-pink-200 border-pink-400/35',
                        });
                      }

                      return (
                        <div
                          key={rune.id}
                          className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/12 bg-[#0f172a] transition-transform duration-150 hover:-translate-y-0.5 hover:border-white/30"
                        >
                          {/* Glowing Gemstone Banner Header */}
                          <div
                            className="relative flex h-28 items-center justify-center p-3"
                            style={{
                              background: `radial-gradient(circle at 50% 45%, ${rune.accentHex}38 0%, #0b1120 78%)`,
                            }}
                          >
                            <span
                              className="absolute left-2.5 top-2.5 rounded-md px-2 py-0.5 text-[10px] font-black uppercase tracking-wide"
                              style={{
                                backgroundColor: `${rune.accentHex}28`,
                                color: isMythic ? '#fde047' : rune.accentHex,
                                border: `1px solid ${rune.accentHex}55`,
                              }}
                            >
                              {isMythic
                                ? tr('★ THẦN THOẠI', '★ MYTHIC')
                                : `${rune.rarity} · ${tr('BẬC', 'TIER')} ${rune.tierLevel}`}
                            </span>
                            <span className="absolute right-2.5 top-2.5 rounded-md bg-slate-950/80 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-200">
                              {owned
                                ? `Lv ${runeLv}/${RUNE_MAX_LEVEL}`
                                : rune.color === 'RED'
                                  ? tr('NGỌC ĐỎ', 'RED RUNE')
                                  : rune.color === 'PURPLE'
                                    ? tr('NGỌC TÍM', 'VIOLET RUNE')
                                    : tr('NGỌC XANH', 'GREEN RUNE')}
                            </span>
                            <FacetedRuneGemArt
                              color={rune.color}
                              tierLevel={rune.tierLevel}
                              isMythic={isMythic}
                              accentHex={rune.accentHex}
                            />
                          </div>

                          {/* Compact Title + Icon Stat Pills (No Wall of Text!) */}
                          <div className="flex flex-1 flex-col justify-between p-3.5 pt-2.5">
                            <div>
                              <h4 className="truncate text-sm font-black text-white">
                                {stripRunePrefix(getLocalizedRuneName(rune.id, rune.name, lang))}
                              </h4>
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {statPills.map((sp) => (
                                  <span
                                    key={sp.text}
                                    className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold ${sp.cls}`}
                                  >
                                    {sp.text}
                                  </span>
                                ))}
                              </div>
                            </div>

                            <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between gap-2">
                              {owned ? (
                                <>
                                  <span className="rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-xs font-bold text-emerald-300">
                                    ✓ Lv {runeLv}/{RUNE_MAX_LEVEL}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    {upgCost && (
                                        <button
                                          type="button"
                                          disabled={busy}
                                          onClick={() =>
                                            void runAction(async () => {
                                              await liveOpsClient.upgradeRune(rune.id, 'DIAMONDS');
                                            }, tr(
                                              `Đã cường hóa ${stripRunePrefix(getLocalizedRuneName(rune.id, rune.name, lang))} lên Lv ${runeLv + 1}!`,
                                              `Upgraded ${stripRunePrefix(getLocalizedRuneName(rune.id, rune.name, lang))} to Lv ${runeLv + 1}!`
                                            ), 'pirate')
                                          }
                                          className="rounded-lg bg-cyan-500/25 border border-cyan-400/40 px-2.5 py-1.5 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/35 cursor-pointer"
                                        >
                                          ⬆ {upgCost.diamonds} {tr('KC', 'Gems')}
                                        </button>
                                      )}
                                      {onInspectHero && (
                                        <button
                                          type="button"
                                          onClick={() => onInspectHero(focusedFighter)}
                                          className="rounded-lg bg-amber-500/20 px-2.5 py-1.5 text-[11px] font-bold text-amber-300 hover:bg-amber-500/30 cursor-pointer"
                                        >
                                          {tr('Lắp →', 'Equip →')}
                                        </button>
                                      )}
                                    </div>
                                  </>
                                ) : rune.questUnlockId ? (
                                  <button
                                    type="button"
                                    onClick={() => openQuestsAtTab('QUESTS')}
                                    className="w-full rounded-lg bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-500 hover:to-fuchsia-500 px-3 py-2 text-xs font-black text-white cursor-pointer"
                                  >
                                    {tr('🎁 Nhận Miễn Phí Qua Nhiệm Vụ →', '🎁 Unlock Free via Quests →')}
                                  </button>
                                ) : (
                                  <>
                                    {rune.goldPrice !== null && (
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() =>
                                          void runAction(async () => {
                                            await liveOpsClient.purchaseItem({
                                              itemType: 'RUNE',
                                              itemId: rune.id,
                                              currency: 'GOLD',
                                            });
                                          }, tr(`Đã mua ${getLocalizedRuneName(rune.id, rune.name, lang)}!`, `Purchased ${getLocalizedRuneName(rune.id, rune.name, lang)}!`), 'pirate')
                                        }
                                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1.5 text-xs font-black text-slate-950 hover:bg-amber-400 cursor-pointer"
                                      >
                                        <CoinMark /> {pay(rune.goldPrice).toLocaleString('en-US')}
                                      </button>
                                    )}
                                    {rune.diamondPrice !== null && (
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() =>
                                          void runAction(async () => {
                                            await liveOpsClient.purchaseItem({
                                              itemType: 'RUNE',
                                              itemId: rune.id,
                                              currency: 'DIAMONDS',
                                            });
                                          }, tr(`Đã mua ${getLocalizedRuneName(rune.id, rune.name, lang)}!`, `Purchased ${getLocalizedRuneName(rune.id, rune.name, lang)}!`), 'pirate')
                                        }
                                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-cyan-500 px-2.5 py-1.5 text-xs font-black text-slate-950 hover:bg-cyan-400 cursor-pointer"
                                      >
                                        <GemMark /> {pay(rune.diamondPrice).toLocaleString('en-US')} {tr('KC', 'Gems')}
                                      </button>
                                    )}
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ---------- TAB 4: VISUAL SKILLS, SCROLLS & COMBO TECHNIQUES VAULT ---------- */}
              {shopTab === 'SCROLLS' && (
                <div className="space-y-4">
                  {/* Featured Account Mastery: Katakuri Advanced Observation Haki · Future Sight */}
                  {renderAdvancedObservationHakiBanner()}

                  {/* Category Pills + Fighter Filter */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 min-w-0">
                    <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: 'ALL', label: `🔥 ${tr('Tất Cả', 'All')} (${totalSkillsAndScrollsCount})` },
                          {
                            id: 'CUSTOM_SKILL',
                            label: `⚡ ${tr('Tuyệt Kỹ Mới', 'Custom Skills')} (${CUSTOM_SKILL_CATALOG.length})`,
                          },
                          {
                            id: 'SKILL_SCROLL',
                            label: `📜 ${tr('Bí Kíp Tướng', 'Hero Scrolls')} (${SKILL_SCROLL_CATALOG.length})`,
                          },
                          {
                            id: 'COMBO_TECH',
                            label: `🥊 ${tr('Liên Chiêu', 'Combo Techs')} (${COMBO_TECHNIQUE_CATALOG.length})`,
                          },
                        ] as const
                      ).map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setScrollSubTab(st.id)}
                          className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                            scrollSubTab === st.id
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}

                      {scrollSubTab !== 'COMBO_TECH' && (
                        <select
                          value={scrollFighterFilter}
                          onChange={(e) =>
                            setScrollFighterFilter(e.target.value as FighterId | 'ALL')
                          }
                          aria-label={tr('Lọc bí kíp theo tướng', 'Filter scrolls by fighter')}
                          className="min-w-0 max-w-full sm:max-w-[240px] truncate rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 focus:outline-none focus:border-amber-400"
                        >
                          <option value="ALL">
                            {tr(`Mọi Đấu Sĩ (${ALL_FIGHTER_IDS.length})`, `All Fighters (${ALL_FIGHTER_IDS.length})`)}
                          </option>
                          {ALL_FIGHTER_IDS.map((fid) => (
                            <option key={fid} value={fid}>
                              {getLocalizedFighterName(fid, lang)}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    {onInspectHero && (
                      <button
                        type="button"
                        onClick={() =>
                          onInspectHero(
                            scrollFighterFilter === 'ALL' ? focusedFighter : scrollFighterFilter
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        {tr('Gắn Phím & Lắp Bí Kíp', 'Bind Keys & Equip Scrolls')}
                      </button>
                    )}
                  </div>

                  {/* Unified Visual Cards Grid */}
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                    {(scrollSubTab === 'ALL' || scrollSubTab === 'CUSTOM_SKILL') &&
                      <MixedPackShop en={isEn} owned={new Set(profile?.ownedCustomSkills ?? [])} busy={busy}
                        buy={(pack,currency)=>void runAction(async()=>{
                          await liveOpsClient.purchaseItem({itemType:'CUSTOM_SKILL',itemId:pack.id,currency});
                        },tr('Đã mở '+pack.name,'Unlocked '+pack.nameEn),'pirate')}/>}
                    {/* 1. CUSTOM SKILLS (`CUSTOM_SKILL_CATALOG`) */}
                    {(scrollSubTab === 'ALL' || scrollSubTab === 'CUSTOM_SKILL') &&
                      CUSTOM_SKILL_CATALOG.filter(sk=>!sk.packTier).filter(
                        (cs) =>
                          scrollFighterFilter === 'ALL' ||
                          !cs.recommendedFighters ||
                          cs.recommendedFighters.includes(scrollFighterFilter)
                      ).map((skill) => {
                        const owned = profile?.ownedCustomSkills?.includes(skill.id) ?? false;
                        const recFighter = skill.recommendedFighters?.[0];
                        const theme = resolveCustomSkillTheme(skill);

                        return (
                          <div
                            key={skill.id}
                            className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/12 bg-[#0f172a] transition-transform duration-150 hover:-translate-y-0.5 hover:border-amber-400/50"
                          >
                            {/* Visual Skill Crest Banner */}
                            <SkillCardBanner
                              id={skill.id}
                              accentHex={skill.accentHex}
                              rarity={skill.rarity === 'MYTHIC' ? '★ MYTHIC' : skill.rarity}
                              tag={(skill.route || skill.packTier) ? tr('COMBO CHUỘT', 'MOUSE CHAIN') : tr('GÁN PHÍM TỰ DO', 'FREE KEYBIND')}
                              fighter={recFighter ? { id: recFighter, name: getLocalizedFighterName(recFighter, lang) } : undefined}
                            >
                              <SkillEmblemArt
                                theme={theme}
                                accentHex={skill.accentHex}
                                secondaryHex={skill.secondaryHex}
                              />
                            </SkillCardBanner>

                            {/* Short Name + Compact Icon Stat Pills */}
                            <div className="flex flex-1 flex-col justify-between p-3.5 pt-2.5">
                              <div>
                                <h4 className="truncate text-sm font-black text-white">
                                  {isEn ? skill.nameEn : skill.name}
                                </h4>
                                <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[11px] font-bold">
                                  <span className="rounded bg-rose-500/20 border border-rose-400/30 px-2 py-0.5 text-rose-200">
                                    ⚔ {skill.damage}
                                  </span>
                                  {skill.hits > 1 && (
                                    <span className="rounded bg-amber-500/20 border border-amber-400/30 px-2 py-0.5 text-amber-200">
                                      💥 {skill.hits} Hits
                                    </span>
                                  )}
                                  <span className="rounded bg-sky-500/20 border border-sky-400/30 px-2 py-0.5 text-sky-200">
                                    ⏱ {skill.cd}s
                                  </span>
                                  {skill.unblockable ? (
                                    <span className="rounded bg-fuchsia-500/25 border border-fuchsia-400/40 px-2 py-0.5 text-fuchsia-200">
                                      🚫 {tr('Xuyên Thủ', 'Unblockable')}
                                    </span>
                                  ) : skill.guardBreak ? (
                                    <span className="rounded bg-orange-500/20 border border-orange-400/30 px-2 py-0.5 text-orange-200">
                                      🔨 {tr('Phá Giáp', 'Guard Break')}
                                    </span>
                                  ) : null}
                                </div>
                              </div>

                              <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between gap-2">
                                {owned ? (
                                  <>
                                    <span className="rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-xs font-bold text-emerald-300">
                                      {tr('✓ Đã Sở Hữu', '✓ Owned')}
                                    </span>
                                    {onInspectHero && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onInspectHero(recFighter ?? focusedFighter)
                                        }
                                        className="rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-500/30 cursor-pointer"
                                      >
                                        {(skill.route || skill.packTier) ? tr('Xem thử →', 'Preview →') : tr('Gắn Phím →', 'Bind Key →')}
                                      </button>
                                    )}
                                  </>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() =>
                                        void runAction(async () => {
                                          await liveOpsClient.purchaseItem({
                                            itemType: 'CUSTOM_SKILL',
                                            itemId: skill.id,
                                            currency: 'GOLD',
                                          });
                                        }, tr(`Đã mở khóa tuyệt kỹ "${skill.name}"!`, `Unlocked skill "${skill.nameEn}"!`), 'pirate')
                                      }
                                      className="flex-1 rounded-lg bg-amber-500 px-2.5 py-1.5 text-xs font-black text-slate-950 hover:bg-amber-400 cursor-pointer"
                                    >
                                      <CoinMark /> {pay(skill.goldPrice).toLocaleString('en-US')}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() =>
                                        void runAction(async () => {
                                          await liveOpsClient.purchaseItem({
                                            itemType: 'CUSTOM_SKILL',
                                            itemId: skill.id,
                                            currency: 'DIAMONDS',
                                          });
                                        }, tr(`Đã mở khóa tuyệt kỹ "${skill.name}"!`, `Unlocked skill "${skill.nameEn}"!`), 'pirate')
                                      }
                                      className="flex-1 rounded-lg bg-cyan-500 px-2.5 py-1.5 text-xs font-black text-slate-950 hover:bg-cyan-400 cursor-pointer"
                                    >
                                      <GemMark /> {pay(skill.diamondPrice).toLocaleString('en-US')} {tr('KC', 'Gems')}
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}

                    {/* 2. COMBO TECHNIQUES (`COMBO_TECHNIQUE_CATALOG`) */}
                    {(scrollSubTab === 'ALL' || scrollSubTab === 'COMBO_TECH') &&
                      COMBO_TECHNIQUE_CATALOG.map((combo) => {
                        const owned = profile?.ownedComboTechs?.includes(combo.id) ?? false;
                        return (
                          <div
                            key={combo.id}
                            className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/12 bg-[#0f172a] transition-transform duration-150 hover:-translate-y-0.5 hover:border-purple-400/50"
                          >
                            <SkillCardBanner
                              id={combo.id}
                              accentHex={combo.accentHex}
                              rarity={`${tr('LIÊN CHIÊU', 'COMBO')} · ${combo.rarity}`}
                              tag={tr('MỌI TƯỚNG', 'ALL HEROES')}
                            >
                              <SkillEmblemArt
                                theme="COMBO"
                                accentHex={combo.accentHex}
                                secondaryHex="#fde047"
                              />
                            </SkillCardBanner>

                            <div className="flex flex-1 flex-col justify-between p-3.5 pt-2.5">
                              <div>
                                <h4 className="truncate text-sm font-black text-white">
                                  {isEn ? combo.nameEn : combo.name}
                                </h4>
                                <div className="mt-2 flex flex-wrap items-center gap-1">
                                  {comboSteps(combo.keys, isEn).map((k, kIdx, steps) => (
                                    <React.Fragment key={`${combo.id}-${kIdx}`}>
                                      <span className="rounded border border-amber-400/40 bg-slate-950 px-1.5 py-0.5 font-mono text-[11px] font-black text-amber-300">
                                        {k}
                                      </span>
                                      {kIdx < steps.length - 1 && (
                                        <span className="text-[10px] text-slate-500">▸</span>
                                      )}
                                    </React.Fragment>
                                  ))}
                                  <span className="ml-auto rounded bg-rose-500/20 border border-rose-400/35 px-2 py-0.5 font-mono text-[11px] font-bold text-rose-200">
                                    ⚔ +{combo.bonusDamage}
                                  </span>
                                </div>
                              </div>

                              <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between gap-2">
                                {owned ? (
                                  <>
                                    <span className="rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-xs font-bold text-emerald-300">
                                      {tr('✓ Đã Mở Chuỗi', '✓ Unlocked')}
                                    </span>
                                    {onInspectHero && (
                                      <button
                                        type="button"
                                        onClick={() => onInspectHero(focusedFighter)}
                                        className="rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-500/30 cursor-pointer"
                                      >
                                        {tr('Trang Bị →', 'Equip →')}
                                      </button>
                                    )}
                                  </>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() =>
                                        void runAction(async () => {
                                          await liveOpsClient.purchaseItem({
                                            itemType: 'COMBO_TECH',
                                            itemId: combo.id,
                                            currency: 'GOLD',
                                          });
                                        }, tr(`Đã mở khóa chuỗi "${combo.name}"!`, `Unlocked combo "${combo.nameEn}"!`), 'pirate')
                                      }
                                      className="flex-1 rounded-lg bg-amber-500 px-2.5 py-1.5 text-xs font-black text-slate-950 hover:bg-amber-400 cursor-pointer"
                                    >
                                      <CoinMark /> {pay(combo.goldPrice).toLocaleString('en-US')}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() =>
                                        void runAction(async () => {
                                          await liveOpsClient.purchaseItem({
                                            itemType: 'COMBO_TECH',
                                            itemId: combo.id,
                                            currency: 'DIAMONDS',
                                          });
                                        }, tr(`Đã mở khóa chuỗi "${combo.name}"!`, `Unlocked combo "${combo.nameEn}"!`), 'pirate')
                                      }
                                      className="flex-1 rounded-lg bg-cyan-500 px-2.5 py-1.5 text-xs font-black text-slate-950 hover:bg-cyan-400 cursor-pointer"
                                    >
                                      <GemMark /> {pay(combo.diamondPrice).toLocaleString('en-US')} {tr('KC', 'Gems')}
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}

                    {/* 3. HERO SKILL SCROLLS (`SKILL_SCROLL_CATALOG`) */}
                    {(scrollSubTab === 'ALL' || scrollSubTab === 'SKILL_SCROLL') &&
                      SKILL_SCROLL_CATALOG.filter(
                        (sc) =>
                          scrollFighterFilter === 'ALL' || sc.fighterId === scrollFighterFilter
                      ).map((scroll) => {
                        const owned = profile?.ownedSkillScrolls?.includes(scroll.id) ?? false;
                        const fighterMeta = FIGHTER_CATALOG[scroll.fighterId];
                        const slotMap: Record<ScrollSlot, string> = {
                          W_U: 'W + Q',
                          S_U: 'S + Q',
                          S_I: 'S + E',
                        };
                        const theme = resolveScrollTheme(
                          scroll.type,
                          scroll.burn,
                          scroll.hakiLightning
                        );

                        return (
                          <div
                            key={scroll.id}
                            className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/12 bg-[#0f172a] transition-transform duration-150 hover:-translate-y-0.5 hover:border-cyan-400/50"
                          >
                            <SkillCardBanner
                              id={scroll.id}
                              accentHex={scroll.accentHex}
                              rarity={scroll.rarity}
                              tag={`[${slotMap[scroll.slot]}]`}
                              fighter={{
                                id: scroll.fighterId,
                                name: fighterMeta
                                  ? getLocalizedFighterName(scroll.fighterId, lang)
                                  : scroll.fighterId,
                              }}
                            >
                              <SkillEmblemArt
                                theme={theme}
                                accentHex={scroll.accentHex}
                                secondaryHex="#fef08a"
                              />
                            </SkillCardBanner>

                            <div className="flex flex-1 flex-col justify-between p-3.5 pt-2.5">
                              <div>
                                <h4 className="truncate text-sm font-black text-white">
                                  {getLocalizedSkillName(scroll.id, scroll.name, lang)}
                                </h4>
                                <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[11px] font-bold">
                                  <span className="rounded bg-rose-500/20 border border-rose-400/30 px-2 py-0.5 text-rose-200">
                                    ⚔ {scroll.damage}
                                  </span>
                                  <span className="rounded bg-sky-500/20 border border-sky-400/30 px-2 py-0.5 text-sky-200">
                                    ⏱ {scroll.cd}s
                                  </span>
                                  <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-200">
                                    📏 {scroll.range}m
                                  </span>
                                  {scroll.hits ? (
                                    <span className="rounded bg-amber-500/20 px-2 py-0.5 text-amber-200">
                                      💥 {scroll.hits}x
                                    </span>
                                  ) : null}
                                  {scroll.guardBreak ? (
                                    <span className="rounded bg-orange-500/20 px-2 py-0.5 text-orange-200">
                                      🔨 {tr('Phá Giáp', 'Guard Break')}
                                    </span>
                                  ) : null}
                                </div>
                              </div>

                              <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between gap-2">
                                {owned ? (
                                  <>
                                    <span className="rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-xs font-bold text-emerald-300">
                                      {tr('✓ Đã Lĩnh Hội', '✓ Learned')}
                                    </span>
                                    {onInspectHero && (
                                      <button
                                        type="button"
                                        onClick={() => onInspectHero(scroll.fighterId)}
                                        className="rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-500/30 cursor-pointer"
                                      >
                                        {tr('Lắp →', 'Equip →')}
                                      </button>
                                    )}
                                  </>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() =>
                                        void runAction(async () => {
                                          await liveOpsClient.purchaseItem({
                                            itemType: 'SKILL_SCROLL',
                                            itemId: scroll.id,
                                            fighterId: scroll.fighterId,
                                            currency: 'GOLD',
                                          });
                                        }, tr(`Đã lĩnh hội Bí Kíp "${getLocalizedSkillName(scroll.id, scroll.name, lang)}"!`, `Learned Scroll "${getLocalizedSkillName(scroll.id, scroll.name, lang)}"!`), 'pirate')
                                      }
                                      className="flex-1 rounded-lg bg-amber-500 px-2.5 py-1.5 text-xs font-black text-slate-950 hover:bg-amber-400 cursor-pointer"
                                    >
                                      <CoinMark /> {pay(scroll.goldPrice).toLocaleString('en-US')}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() =>
                                        void runAction(async () => {
                                          await liveOpsClient.purchaseItem({
                                            itemType: 'SKILL_SCROLL',
                                            itemId: scroll.id,
                                            fighterId: scroll.fighterId,
                                            currency: 'DIAMONDS',
                                          });
                                        }, tr(`Đã lĩnh hội Bí Kíp "${getLocalizedSkillName(scroll.id, scroll.name, lang)}"!`, `Learned Scroll "${getLocalizedSkillName(scroll.id, scroll.name, lang)}"!`), 'pirate')
                                      }
                                      className="flex-1 rounded-lg bg-cyan-500 px-2.5 py-1.5 text-xs font-black text-slate-950 hover:bg-cyan-400 cursor-pointer"
                                    >
                                      <GemMark /> {pay(scroll.diamondPrice).toLocaleString('en-US')} {tr('KC', 'Gems')}
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* ---------- TAB 5: OFFERS OF THE WEEK ---------- */}
              {shopTab === 'FLASH_EVENTS' && (
                <WeeklyDeals
                  {...eventProps}
                  onPack={isEn ? handleStartPayPalCheckout : handleStartVietQrCheckout}
                  onWheel={() => setShopTab('WHEEL')}
                  onRoad={() => openQuestsAtTab('BOUNTY_ROAD')}
                />
              )}

              {/* ---------- TAB 6: VISUAL COSMETICS (12 ICONIC K.O. FINISHERS & WANTED FRAMES) ---------- */}
              {shopTab === 'COSMETICS' && (() => {
                const koItems = COSMETIC_ITEMS.filter((c) => c.category === 'KO_EFFECT');
                const frameItems = COSMETIC_ITEMS.filter((c) => c.category === 'POSTER_FRAME');

                const renderCosmeticCard = (item: CosmeticItemEntry) => {
                  const owned =
                    profile?.ownedCosmetics.includes(item.id) ||
                    item.diamondPrice === 0 ||
                    Boolean(item.vipIncluded && vipState.isMonthlyActive);
                  const equipped =
                    item.category === 'POSTER_FRAME'
                      ? profile?.posterFrameId === item.id
                      : profile?.loadouts[focusedFighter]?.equippedKoEffectId === item.id;
                  const displayName = isEn ? item.nameEn : item.name;
                  const displayDesc = isEn ? item.descriptionEn : item.description;

                  return (
                    <div
                      key={item.id}
                      className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/12 bg-[#0f172a] transition-all duration-150 hover:-translate-y-0.5 hover:border-white/30"
                    >
                      <div
                        className="relative flex h-36 items-center justify-center overflow-hidden p-3"
                        style={{
                          background: `radial-gradient(circle at 50% 45%, ${item.accentHex}38 0%, #090e1c 82%)`,
                        }}
                      >
                        <span
                          className="absolute left-2.5 top-2.5 z-10 rounded-md px-2 py-0.5 text-[10px] font-black"
                          style={{
                            backgroundColor: `${item.accentHex}28`,
                            color: item.accentHex,
                            border: `1px solid ${item.accentHex}55`,
                          }}
                        >
                          {item.category === 'KO_EFFECT'
                            ? '💥 K.O. FINISHER'
                            : tr('🖼 KHUNG TRUY NÃ', '🖼 WANTED FRAME')}
                        </span>

                        {item.vipIncluded && (
                          <span className="absolute right-2.5 top-2.5 z-10 rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950 shadow">
                            {tr('👑 TẶNG VIP', '👑 VIP INCLUDED')}
                          </span>
                        )}

                        <CosmeticPreviewArt
                          itemId={item.id}
                          category={item.category}
                          accentHex={item.accentHex}
                          fighterId={focusedFighter}
                        />

                        {item.category === 'KO_EFFECT' && (
                          <button
                            type="button"
                            onClick={() => {
                              setKoPreviewBurstKey((k) => k + 1);
                              setKoPreviewItem(item);
                            }}
                            className="absolute bottom-2.5 right-2.5 z-10 inline-flex items-center gap-1 rounded-lg border border-white/25 bg-slate-950/85 px-2.5 py-1 text-[10px] font-black text-amber-200 hover:border-amber-300 hover:bg-slate-900 cursor-pointer shadow"
                          >
                            <Play className="h-3 w-3 shrink-0 text-amber-300" />
                            <span>{tr('Xem Hiệu Ứng', 'Preview VFX')}</span>
                          </button>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-3.5 pt-3">
                        <div className="min-w-0">
                          <h4 className="text-sm leading-tight font-black text-white">{displayName}</h4>
                          <p className="mt-1 text-[11.5px] leading-snug text-slate-300">
                            {displayDesc}
                          </p>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-wrap gap-2">
                          {owned ? (
                            <button
                              type="button"
                              disabled={busy || equipped}
                              onClick={() =>
                                void runAction(async () => {
                                  if (item.category === 'POSTER_FRAME') {
                                    await liveOpsClient.equipLoadout({ posterFrameId: item.id });
                                  } else {
                                    await liveOpsClient.equipLoadout({
                                      fighterLoadout: {
                                        fighterId: focusedFighter,
                                        equippedKoEffectId: item.id,
                                      },
                                    });
                                  }
                                }, tr(`Đã trang bị ${displayName}!`, `Equipped ${displayName}!`))
                              }
                              className={`w-full rounded-lg px-4 py-2 text-xs font-bold cursor-pointer transition-colors ${
                                equipped
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                                  : 'bg-slate-800 text-white hover:bg-slate-700'
                              }`}
                            >
                              {equipped
                                ? tr('✓ Đang Sử Dụng', '✓ Equipped')
                                : tr('Trang Bị Ngay', 'Equip Now')}
                            </button>
                          ) : (
                            <>
                              {item.goldPrice !== null && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void runAction(async () => {
                                      await liveOpsClient.purchaseItem({
                                        itemType: 'COSMETIC',
                                        itemId: item.id,
                                        currency: 'GOLD',
                                      });
                                    }, tr(`Đã mở khóa ${displayName}!`, `Unlocked ${displayName}!`), 'pirate')
                                  }
                                  className="flex-1 rounded-lg bg-amber-500 px-3 py-2 text-xs font-black text-slate-950 hover:bg-amber-400 cursor-pointer"
                                >
                                  <CoinMark /> {pay(item.goldPrice).toLocaleString('en-US')}
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(async () => {
                                    await liveOpsClient.purchaseItem({
                                      itemType: 'COSMETIC',
                                      itemId: item.id,
                                      currency: 'DIAMONDS',
                                    });
                                  }, tr(`Đã mở khóa ${displayName}!`, `Unlocked ${displayName}!`), 'pirate')
                                }
                                className="flex-1 rounded-lg bg-cyan-500 px-3 py-2 text-xs font-black text-slate-950 hover:bg-cyan-400 cursor-pointer"
                              >
                                <GemMark /> {pay(item.diamondPrice).toLocaleString('en-US')} {tr('KC', 'Gems')}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                };

                return (
                  <div className="space-y-6">
                    {/* Subsection 1: 6 K.O. Finishers */}
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <h3 className="font-display text-base sm:text-lg font-black text-white">
                            {tr(
                              `💥 Hiệu Ứng K.O. (${koItems.length})`,
                              `💥 K.O. Finishers (${koItems.length})`
                            )}
                          </h3>
                          <span className="rounded-md border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-200">
                            {getLocalizedFighterName(focusedFighter, lang)}
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                        {koItems.map(renderCosmeticCard)}
                      </div>
                    </div>

                    {/* Subsection 2: 6 Wanted Poster Frames */}
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-display text-base sm:text-lg font-black text-white">
                          {tr(
                            `🖼️ Khung Truy Nã (${frameItems.length})`,
                            `🖼️ Wanted Frames (${frameItems.length})`
                          )}
                        </h3>
                      </div>
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                        {frameItems.map(renderCosmeticCard)}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* ---------- TAB 7: INTERACTIVE PIRATE TREASURE WHEEL ---------- */}
              {shopTab === 'WHEEL' && (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
                  <div className="lg:col-span-6 flex flex-col items-center rounded-2xl border border-amber-400/35 bg-gradient-to-b from-[#131d36] to-[#0b101e] p-6">
                    <PirateTreasureWheelArt rotationDeg={wheelRotation} isEn={isEn} />
                    <button
                      type="button"
                      disabled={busy || wheelSpinning || !profile?.canSpinDailyWheel}
                      onClick={() => void handleSpinWheel()}
                      className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-6 py-3 text-sm font-black text-slate-950 hover:from-amber-300 hover:to-amber-400 disabled:opacity-50 cursor-pointer shadow-lg shadow-amber-500/25"
                    >
                      <Play className={`h-4 w-4 ${wheelSpinning ? 'animate-spin' : ''}`} />
                      {wheelSpinning
                        ? tr('Đang Quay Kho Báu...', 'Spinning the Wheel...')
                        : profile?.canSpinDailyWheel
                          ? tr('Quay Kho Báu Miễn Phí Hôm Nay!', 'Spin Free Daily Treasure Wheel!')
                          : tr('Đã Quay Hôm Nay · Quay Lại Ngày Mai', 'Already Spun Today · Come Back Tomorrow')}
                    </button>
                  </div>

                  <div className="lg:col-span-6 space-y-3.5">
                    <div className="rounded-2xl border border-white/12 bg-[#10182b] p-5">
                      <span className="rounded-md bg-amber-400/20 px-2 py-0.5 text-[11px] font-black text-amber-300">
                        {tr('VÒNG QUAY ĐẠI HẢI TRÌNH', 'GRAND LINE LUCKY WHEEL')}
                      </span>
                      <h3 className="mt-1.5 font-display text-xl font-black text-white">
                        {tr(
                          'Quay Miễn Phí Mỗi Ngày · Săn Vàng & Kim Cương',
                          'Free Daily Spin · Win Gold & Gems'
                        )}
                      </h3>
                      <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs font-bold">
                        <div className="rounded-xl border border-amber-400/25 bg-slate-950/70 p-3">
                          <div className="text-amber-300">
                            <CoinMark /> {tr('Kho Vàng Berry', 'Berry Gold Hoard')}
                          </div>
                          <div className="mt-0.5 font-mono text-base text-white">500 – 1,600</div>
                        </div>
                        <div className="rounded-xl border border-cyan-400/25 bg-slate-950/70 p-3">
                          <div className="text-cyan-300">
                            <GemMark /> {tr('Hải Lâu Thạch KC', 'Sea Prism Gems')}
                          </div>
                          <div className="mt-0.5 font-mono text-base text-white">
                            {tr('+8 – +40 KC', '+8 – +40 Gems')}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* VIP x2 / Extra Spin Upsell Callout */}
                    <div className="overflow-hidden rounded-2xl border border-amber-400/45 bg-gradient-to-r from-amber-500/15 via-purple-500/15 to-cyan-500/15 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="break-words text-xs font-black text-amber-300">
                            {tr(
                              '👑 MỞ KHÓA VIP NHẬN X2 ĐẶC QUYỀN MỖI NGÀY!',
                              '👑 UNLOCK VIP FOR 2X DAILY REWARDS!'
                            )}
                          </div>
                          <div className="mt-0.5 break-words text-xs text-slate-200">
                            {isEn ? (
                              <>
                                VIP Monthly Pass grants <strong>+300 Gems</strong> immediately +{' '}
                                <strong>+25 Gems every day</strong> guaranteed!
                              </>
                            ) : (
                              <>
                                Thẻ Tháng VIP tặng thẳng <strong>+300 KC</strong> ngay lập tức +{' '}
                                <strong>+25 KC mỗi ngày</strong> không cần chờ may mắn!
                              </>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShopTab('VIP_CENTER')}
                          className="shrink-0 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
                        >
                          {tr('Mở VIP →', 'Open VIP →')}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================== 3. 30-TIER BOUNTY PASS ==================== */}
          {activeModal === 'BOUNTY_PASS' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-2xl border border-amber-500/40 bg-gradient-to-r from-[#10182b] via-[#191530] to-[#10182b] p-4 sm:p-5">
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-black text-amber-300">
                    {tr('CẤP HIỆN TẠI: TIER', 'CURRENT TIER:')}{' '}
                    {profile?.currentPassTier ?? 1} / {BOUNTY_PASS_CONFIG.maxTier} ·{' '}
                    {profile?.passXp ?? 0} XP
                  </div>
                  <h3 className="break-words font-display text-xl font-bold text-white">
                    {tr(BOUNTY_PASS_CONFIG.seasonName, 'Season 1: Dawn of Elbaf & Marineford')}
                  </h3>
                  <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-bold">
                    <span className="rounded bg-amber-500/20 px-2 py-0.5 text-amber-200">
                      {tr('Tier 10: K.O. Sét Bá Vương', "Tier 10: Conqueror's Haki K.O.")}
                    </span>
                    <span className="rounded bg-rose-500/20 px-2 py-0.5 text-rose-200">
                      {tr('Tier 20: Khung Tứ Hoàng', 'Tier 20: Emperor Flame Frame')}
                    </span>
                    <span className="rounded bg-yellow-400/20 px-2 py-0.5 text-yellow-200">
                      {tr('Tier 30: Skin Hoàng Kim Đế Vương', 'Tier 30: Golden Sovereign Skin')}
                    </span>
                  </div>
                </div>

                {!profile?.isPremiumPass ? (
                  <div className="flex max-w-full flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void runAction(
                          async () => {
                            await liveOpsClient.unlockPremiumPass();
                          },
                          tr(
                            'Đã nâng cấp Bounty Pass Cao Cấp (+2 Cấp Tức Thì)!',
                            'Upgraded to Premium Bounty Pass (+2 Instant Tiers)!'
                          ),
                          'pirate'
                        )
                      }
                      className="inline-flex max-w-full items-center gap-2 rounded-xl bg-amber-500 px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-black text-slate-950 hover:bg-amber-400 cursor-pointer"
                    >
                      <Award className="h-4 w-4 shrink-0" />
                      <span className="truncate">
                        {tr(
                          `Mở Nhánh Cao Cấp (${BOUNTY_PASS_CONFIG.premiumDiamondCost} KC · +2 Cấp)`,
                          `Unlock Premium Track (${BOUNTY_PASS_CONFIG.premiumDiamondCost} Gems · +2 Tiers)`
                        )}
                      </span>
                    </button>
                    {(profile?.diamonds ?? 0) < BOUNTY_PASS_CONFIG.premiumDiamondCost && (
                      <button
                        type="button"
                        onClick={() => openShopAtTab('TOPUP')}
                        className="rounded-xl border border-cyan-400/50 bg-cyan-500/20 px-3.5 py-2.5 text-xs font-black text-cyan-200 hover:bg-cyan-500/30 cursor-pointer whitespace-nowrap"
                      >
                        <GemMark /> {tr('Nạp X2 KC', '2X Gem Top-Up')}
                      </button>
                    )}
                  </div>
                ) : (
                  <span className="rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-4 py-2 text-xs font-black text-emerald-300">
                    {tr('✓ Đã Kích Hoạt Nhánh Cao Cấp', '✓ Premium Track Active')}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
                {BOUNTY_PASS_TIERS.map((row) => {
                  const unlocked = (profile?.currentPassTier ?? 1) >= row.tier;
                  const freeClaimed = profile?.claimedPassFreeTiers.includes(row.tier);
                  const premClaimed = profile?.claimedPassPremiumTiers.includes(row.tier);

                  return (
                    <div
                      key={row.tier}
                      className={`min-w-0 overflow-hidden rounded-xl border p-3.5 ${
                        unlocked
                          ? 'border-amber-400/40 bg-[#111a2f]'
                          : 'border-white/10 bg-[#0d1323] opacity-80'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-black">
                        <span className="text-amber-300">
                          {tr('CẤP', 'TIER')} {row.tier}
                        </span>
                        {!unlocked && <Lock className="h-3.5 w-3.5 text-slate-500" />}
                      </div>

                      <div className="mt-2 rounded-lg border border-white/10 bg-slate-950/70 p-2.5 text-xs">
                        <div className="text-[10px] font-bold uppercase text-slate-400">
                          {tr('Miễn Phí', 'Free Track')}
                        </div>
                        <div className="mt-0.5 font-mono font-bold text-white">
                          <CoinMark /> +{row.freeGold.toLocaleString('en-US')}
                          {row.freeDiamonds > 0 && <> · <GemMark /> +{row.freeDiamonds}</>}
                        </div>
                        <button
                          type="button"
                          disabled={busy || !unlocked || freeClaimed}
                          onClick={() =>
                            void runAction(
                              async () => {
                                await liveOpsClient.claimPassTier(row.tier, 'FREE');
                              },
                              tr(
                                `Đã nhận quà Pass Miễn Phí Cấp ${row.tier}!`,
                                `Claimed Free Pass Tier ${row.tier} reward!`
                              )
                            )
                          }
                          className="mt-1.5 w-full rounded bg-slate-800 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-45 cursor-pointer"
                        >
                          {freeClaimed ? tr('Đã Nhận', 'Claimed') : tr('Nhận Free', 'Claim Free')}
                        </button>
                      </div>

                      <div className="mt-2 rounded-lg border border-amber-500/30 bg-amber-950/25 p-2.5 text-xs">
                        <div className="text-[10px] font-bold uppercase text-amber-300">
                          {tr('👑 Cao Cấp', '👑 Premium')}
                        </div>
                        <div className="mt-0.5 font-mono font-bold text-white">
                          <CoinMark /> +{row.premiumGold.toLocaleString('en-US')} · <GemMark /> +{row.premiumDiamonds}
                        </div>
                        {row.premiumLabel && (
                          <div className="mt-0.5 text-[11px] leading-tight font-bold text-amber-300">
                            ★{' '}
                            {isEn
                              ? (BOUNTY_PASS_LABEL_EN[row.premiumLabel] ?? row.premiumLabel)
                              : row.premiumLabel}
                          </div>
                        )}
                        <button
                          type="button"
                          disabled={busy || !unlocked || !profile?.isPremiumPass || premClaimed}
                          onClick={() =>
                            void runAction(
                              async () => {
                                await liveOpsClient.claimPassTier(row.tier, 'PREMIUM');
                              },
                              tr(
                                `Đã nhận quà Pass Cao Cấp Cấp ${row.tier}!`,
                                `Claimed Premium Pass Tier ${row.tier} reward!`
                              )
                            )
                          }
                          className="mt-1.5 w-full rounded bg-amber-500 py-1 text-[11px] font-black text-slate-950 hover:bg-amber-400 disabled:opacity-40 cursor-pointer"
                        >
                          {premClaimed ? tr('Đã Nhận', 'Claimed') : tr('Nhận VIP', 'Claim VIP')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==================== 4. EVENTS HUB, BOUNTY ROAD (1M ฿+), QUESTS & 7-DAY LOGIN ==================== */}
          {activeModal === 'QUESTS_LOGIN' && (
            <div className="space-y-5">
              <div className="flex max-w-full items-center gap-1.5 overflow-x-auto pb-1 lg:flex-wrap no-scrollbar">
                {(
                  [
                    {
                      id: 'EVENTS',
                      label: `${tr('Lịch Hải Trình', 'Event Of The Week')}${eventGifts.week + extendedClaimableCounts.claimableEventTiers > 0 ? ` (${eventGifts.week + extendedClaimableCounts.claimableEventTiers})` : ''}`,
                      Icon: Flame,
                    },
                    {
                      id: 'SPIN',
                      label: `${tr('Vòng Quay Tướng', 'Hero Wheels')}${eventGifts.spin ? ` (${eventGifts.spin})` : ''}`,
                      Icon: Sparkles,
                    },
                    {
                      id: 'BOUNTY_ROAD',
                      label: `${tr('Con Đường Truy Nã', 'Bounty Road')}${eventGifts.road ? ` (${eventGifts.road})` : ''}`,
                      Icon: Compass,
                    },
                    {
                      id: 'QUESTS',
                      label: `${tr('Nhiệm Vụ', 'Quests')}${readyQuestsCount + readyChestsCount > 0 ? ` (${readyQuestsCount + readyChestsCount})` : ''}`,
                      Icon: Swords,
                    },
                    {
                      id: 'LOGIN7',
                      label: `${tr('Quà 30 Ngày', '30-Day Gifts')}${effectiveProfile?.canClaimLoginToday ? ' (1)' : ''}`,
                      Icon: Calendar,
                    },
                    {
                      id: 'REFERRAL',
                      label: `${tr('Mời Bạn & Vé S', 'Friends & S Tickets')}${sHeroTickets + readyInviteEventsCount > 0 ? ` (${sHeroTickets + readyInviteEventsCount})` : ''}`,
                      Icon: Users,
                    },
                  ] as const
                ).map((qt) => {
                  const QuestIcon = qt.Icon;
                  return (
                    <button
                      key={qt.id}
                      type="button"
                      onClick={() => setQuestTab(qt.id)}
                      className={`inline-flex items-center gap-1.5 shrink-0 rounded-xl px-3.5 py-2 text-xs font-black whitespace-nowrap cursor-pointer transition-all ${
                        questTab === qt.id
                          ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                          : 'border border-white/10 bg-slate-900 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <QuestIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>{qt.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  data-testid="liveops-open-account-progression-btn"
                  onClick={() => {
                    onClose();
                    dispatchOpenAccountProgression('LEVELS');
                  }}
                  className="inline-flex items-center gap-1.5 shrink-0 rounded-xl border border-rose-400/55 bg-gradient-to-r from-rose-600/25 via-amber-500/20 to-amber-400/25 hover:border-amber-300 px-3.5 py-2 text-xs font-black text-amber-200 whitespace-nowrap cursor-pointer transition-all"
                >
                  <Crown className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                  <span>{tr('Cấp & Truy Nã', 'Level & Bounty')}</span>
                </button>
              </div>

              {/* ---------- QUEST TAB 1: EVENT OF THE WEEK (shared/seaEvents.ts) ---------- */}
              {questTab === 'EVENTS' && (
                <div className="space-y-4">
                  <EventHarbor {...eventProps} onSpin={() => setQuestTab('SPIN')} />
                  <EventDoors
                    doors={[
                      {
                        id: 'login',
                        art: <img src={getCharacterPortraitSrc('law_surgeon')} alt="" />,
                        title: tr('Điểm danh 30 ngày', '30-day login'),
                        line: tr('Tặng Robin, Zoro, Sanji và Law', 'Gives Robin, Zoro, Sanji and Law'),
                        badge: effectiveProfile?.canClaimLoginToday ? tr('Nhận', 'Ready') : null,
                        onOpen: () => setQuestTab('LOGIN7'),
                      },
                      {
                        id: 'road',
                        art: <span className="eh-door-art"><Compass /></span>,
                        title: tr('Con đường truy nã', 'Bounty road'),
                        line: tr(`Truy nã của bạn: ${formatBountyCompact(currentBounty, lang)}`, `Your bounty: ${formatBountyCompact(currentBounty, lang)}`),
                        badge: eventGifts.road ? String(eventGifts.road) : null,
                        onOpen: () => setQuestTab('BOUNTY_ROAD'),
                      },
                      {
                        id: 'daily',
                        art: <span className="eh-door-art"><Swords /></span>,
                        title: tr('Nhiệm vụ mỗi ngày', 'Daily missions'),
                        line: tr(`Năng động ${profile?.dailyActivityPoints ?? 0}/100, mở 4 rương`, `Activity ${profile?.dailyActivityPoints ?? 0}/100, 4 chests`),
                        badge: readyQuestsCount + readyChestsCount > 0 ? String(readyQuestsCount + readyChestsCount) : null,
                        onOpen: () => setQuestTab('QUESTS'),
                      },
                      {
                        id: 'wheel',
                        art: <span className="eh-door-art"><RotateCw /></span>,
                        title: tr('Vòng quay miễn phí', 'Free wheel'),
                        line: tr('Vàng và Kim Cương mỗi ngày', 'Gold and gems every day'),
                        badge: profile?.wheelSpinsLeft ? String(profile.wheelSpinsLeft) : null,
                        onOpen: () => openShopAtTab('WHEEL'),
                      },
                      {
                        id: 'friends',
                        art: <img src={getCharacterPortraitSrc('ace_flame')} alt="" />,
                        title: tr('Mời bạn, nhận tướng S', 'Invite friends for S heroes'),
                        line: tr('Mỗi bạn mới cho cả hai cùng có quà', 'Both of you get a gift for every new friend'),
                        badge: sHeroTickets + readyInviteEventsCount > 0 ? String(sHeroTickets + readyInviteEventsCount) : null,
                        onOpen: () => setQuestTab('REFERRAL'),
                      },
                    ]}
                  />
                  {renderGrandLineStoryEventsShowcase()}
                </div>
              )}

              {/* ---------- QUEST TAB: HERO SPINS FOR GOLD (shared/heroSpin.ts) ---------- */}
              {questTab === 'SPIN' && <HeroSpin {...eventProps} />}

              {/* ---------- QUEST TAB 2: BOUNTY ROAD (shared/bountyRoad.ts) ---------- */}
              {questTab === 'BOUNTY_ROAD' && (
                <BountyRoad
                  profile={profile}
                  busy={busy}
                  run={eventProps.run}
                  onSignIn={askSignIn}
                  onFund={() => handleStartVietQrCheckout(GROWTH_FUND_PACK)}
                />
              )}

              {/* ---------- QUEST TAB 3: DAILY SEA KING HUNT & ACTIVITY CHESTS ---------- */}
              {questTab === 'QUESTS' && (
                <div className="space-y-4">
                  {/* Prominent 1-Click Claim All Ready Rewards Banner */}
                  {totalReadyRewardsCount >= 1 && (
                    <div
                      data-testid="claim-all-ready-banner"
                      className="flex flex-col justify-between gap-3 rounded-2xl border-2 border-amber-400 bg-gradient-to-r from-amber-500/25 via-[#16223d] to-cyan-500/20 p-4 shadow-[0_0_28px_rgba(251,191,36,0.25)] sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-black uppercase text-slate-950">
                          <Zap className="h-3 w-3 shrink-0" />
                          <span>
                            {tr(
                              `${totalReadyRewardsCount} PHẦN THƯỞNG ĐỦ ĐIỀU KIỆN ĐANG CHỜ NHẬN`,
                              `${totalReadyRewardsCount} COMPLETED REWARD(S) READY TO COLLECT`
                            )}
                          </span>
                        </div>
                        <div className="mt-1.5 break-words font-mono text-xs sm:text-sm font-black text-white">
                          {pendingClaimableBounty > 0 && (
                            <span className="text-amber-300">
                              👑 +{formatBountyCompact(pendingClaimableBounty, lang)} ·{' '}
                            </span>
                          )}
                          {pendingClaimableAccountXp > 0 && (
                            <span className="text-violet-300">
                              ⭐ +{pendingClaimableAccountXp.toLocaleString('en-US')} Account XP ·{' '}
                            </span>
                          )}
                          <CoinMark /> +{pendingClaimableGold.toLocaleString('en-US')} {tr('Vàng', 'Gold')} · <GemMark /> +
                          {pendingClaimableDiamonds} {tr('KC', 'Gems')} · ⚡ +{pendingClaimablePassXp}{' '}
                          XP Pass
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={busy}
                        data-testid="claim-all-ready-rewards-btn"
                        onClick={handleClaimAllReadyRewards}
                        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-amber-200 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 px-5 py-3 text-xs sm:text-sm font-black text-slate-950 shadow-[0_0_22px_rgba(251,191,36,0.45)] cursor-pointer disabled:opacity-50"
                      >
                        <Gift className="h-4 w-4 shrink-0" />
                        <span>
                          {tr(
                            '⚡ Nhận Tất Cả Quà Đủ Điều Kiện',
                            '⚡ Claim All Ready Rewards'
                          )}
                        </span>
                      </button>
                    </div>
                  )}

                  {/* Activity Chests 25 / 50 / 75 / 100 */}
                  <div className="rounded-2xl border border-amber-400/35 bg-[#10182b] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-black text-amber-300">
                          {tr(
                            `🔥 NĂNG ĐỘNG SĂN HẢI VƯƠNG HÔM NAY: ${effectiveProfile?.dailyActivityPoints ?? 0} / 100`,
                            `🔥 DAILY SEA KING ACTIVITY: ${effectiveProfile?.dailyActivityPoints ?? 0} / 100`
                          )}
                        </div>
                        <div className="mt-1 text-xs text-slate-300">
                          {tr(
                            'Mở 4 Rương Năng Động nhận Vàng + Kim Cương lẻ mỗi ngày ·',
                            'Open 4 daily Activity Chests for Gold & Gems ·'
                          )}{' '}
                          <button
                            type="button"
                            onClick={() => openShopAtTab('VIP_CENTER')}
                            className="font-bold text-cyan-300 hover:underline cursor-pointer"
                          >
                            {tr(
                              '👑 Thẻ Tháng VIP: +30% Vàng mỗi trận & +25 KC/ngày',
                              '👑 VIP Monthly Pass: +30% match Gold & +25 Gems/day'
                            )}
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {ACTIVITY_CHEST_THRESHOLDS.map((ch) => {
                          const claimed = effectiveProfile?.claimedActivityChests?.includes(
                            ch.threshold
                          );
                          const ready = (effectiveProfile?.dailyActivityPoints ?? 0) >= ch.threshold;
                          return (
                            <button
                              key={ch.threshold}
                              type="button"
                              disabled={busy || !ready || claimed}
                              onClick={() =>
                                void runAction(
                                  async () => {
                                    await liveOpsClient.claimActivityChest(ch.threshold);
                                  },
                                  tr(
                                    `Đã mở Rương Năng Động mốc ${ch.threshold}: +${ch.gold} Vàng${kc(ch.diamonds)}!`,
                                    `Opened Activity Chest ${ch.threshold}: +${ch.gold} Gold${kc(ch.diamonds)}!`
                                  )
                                )
                              }
                              className={`rounded-xl border px-3.5 py-2 text-xs font-black tabular-nums whitespace-nowrap cursor-pointer ${
                                claimed
                                  ? 'border-emerald-500/30 bg-emerald-950/30 text-emerald-300'
                                  : ready
                                    ? 'border-amber-400 bg-amber-500 text-slate-950 animate-pulse'
                                    : 'border-white/10 bg-slate-950 text-slate-400'
                              }`}
                            >
                              🎁 {tr('Mốc', 'Chest')} {ch.threshold} ·{' '}
                              {claimed ? tr('Đã Mở', 'Opened') : ch.diamonds > 0 ? `+${ch.diamonds} ${tr('KC', 'Gems')}` : `+${ch.gold.toLocaleString('en-US')} ${tr('Vàng', 'Gold')}`}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* ==================== 24 EXTENDED DAILY / WEEKLY / RANKED & BOUNTY / ACHIEVEMENT MISSIONS ==================== */}
                  <div
                    data-testid="extended-quests-section"
                    className="space-y-3.5 rounded-2xl border border-cyan-400/35 bg-[#0c1427] p-4 sm:p-5"
                  >
                    <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-black uppercase tracking-wider text-cyan-300">
                          {tr(
                            `⚔️ HỆ THỐNG ${EXTENDED_DAILY_WEEKLY_QUESTS.length} NHIỆM VỤ CÀY RANK · TRUY NÃ & ĐẠI HẢI TRÌNH`,
                            `⚔️ ${EXTENDED_DAILY_WEEKLY_QUESTS.length} RANKED BOUNTY · DAILY · WEEKLY · ACHIEVEMENT MISSIONS`
                          )}
                        </div>
                        <p className="mt-0.5 break-words text-xs text-slate-300">
                          {tr(
                            'Mọi nhiệm vụ đều cộng Beri Truy Nã (+XXM ฿), Account XP lên Lv.100, Vàng, Kim Cương & Ngọc Thần Thoại!',
                            'Every mission awards Wanted Beri (+XXM ฿), Account XP toward Lv.100, Gold, Gems & Mythic Runes!'
                          )}
                        </p>
                      </div>

                      {/* RANKED_BOUNTY / DAILY / WEEKLY / ACHIEVEMENT Sub-Filter Pills */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            {
                              id: 'ALL' as const,
                              label: tr(
                                `Tất Cả (${EXTENDED_DAILY_WEEKLY_QUESTS.length})`,
                                `All (${EXTENDED_DAILY_WEEKLY_QUESTS.length})`
                              ),
                              ready: extendedClaimableCounts.claimableQuests,
                              isRankedAccent: false,
                            },
                            {
                              id: 'RANKED_BOUNTY' as const,
                              label: tr(
                                `👑 Cày Rank & Truy Nã (${RANKED_BOUNTY_QUESTS.length})`,
                                `👑 Ranked & Bounty (${RANKED_BOUNTY_QUESTS.length})`
                              ),
                              ready: claimableRankedBountyCount,
                              isRankedAccent: true,
                            },
                            {
                              id: 'DAILY' as const,
                              label: tr('Hàng Ngày (Daily)', 'Daily'),
                              ready: claimableByPeriod.DAILY,
                              isRankedAccent: false,
                            },
                            {
                              id: 'WEEKLY' as const,
                              label: tr('Hàng Tuần (Weekly)', 'Weekly'),
                              ready: claimableByPeriod.WEEKLY,
                              isRankedAccent: false,
                            },
                            {
                              id: 'ACHIEVEMENT' as const,
                              label: tr('Thành Tựu', 'Achievements'),
                              ready: claimableByPeriod.ACHIEVEMENT,
                              isRankedAccent: false,
                            },
                          ]
                        ).map((pill) => {
                          const isSelected = extendedQuestFilter === pill.id;
                          return (
                            <button
                              key={pill.id}
                              type="button"
                              data-testid={`extended-quest-filter-${pill.id}`}
                              onClick={() => setExtendedQuestFilter(pill.id)}
                              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-black transition-all cursor-pointer ${
                                isSelected
                                  ? pill.isRankedAccent
                                    ? 'bg-gradient-to-r from-amber-400 via-orange-400 to-rose-500 text-slate-950 shadow-md shadow-rose-500/25'
                                    : 'bg-cyan-400 text-slate-950 shadow-md shadow-cyan-500/20'
                                  : pill.isRankedAccent
                                    ? 'border border-amber-400/50 bg-gradient-to-r from-rose-950/60 to-amber-950/50 text-amber-200 hover:border-amber-300'
                                    : 'border border-white/12 bg-slate-900 text-slate-200 hover:bg-slate-800'
                              }`}
                            >
                              <span>{pill.label}</span>
                              {pill.ready > 0 && (
                                <span
                                  className={`rounded-full px-1.5 py-0.2 text-[10px] font-black ${
                                    isSelected
                                      ? 'bg-slate-950 text-amber-300'
                                      : 'bg-amber-400 text-slate-950'
                                  }`}
                                >
                                  {pill.ready}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {EXTENDED_DAILY_WEEKLY_QUESTS.filter((eq) =>
                        extendedQuestFilter === 'ALL'
                          ? true
                          : extendedQuestFilter === 'RANKED_BOUNTY'
                            ? eq.category === 'RANKED_BOUNTY'
                            : eq.period === extendedQuestFilter
                      ).map((eq) => {
                        const eqProg = computeExtendedQuestProgress(
                          eq,
                          effectiveProfile,
                          mergedClaimedMilestoneIds
                        );
                        const qBadge = isEn ? eq.badgeEn : eq.badgeVi;
                        const qTitle = isEn ? eq.titleEn : eq.titleVi;
                        const qDesc = isEn ? eq.descriptionEn : eq.descriptionVi;
                        const qCta = isEn ? eq.ctaEn : eq.ctaVi;
                        const rwRune = eq.rewardRuneId ? getRuneById(eq.rewardRuneId) : null;

                        return (
                          <div
                            key={eq.id}
                            data-testid={`extended-quest-card-${eq.id}`}
                            className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition-all ${
                              eqProg.claimed
                                ? 'border-emerald-500/30 bg-emerald-950/15'
                                : eqProg.claimable
                                  ? 'border-amber-400 bg-gradient-to-br from-amber-500/15 via-[#111c35] to-[#0f172a] shadow-[0_0_20px_rgba(251,191,36,0.18)]'
                                  : 'border-white/12 bg-[#0f172a]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-black">
                                <span
                                  className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5"
                                  style={{
                                    backgroundColor: `${eq.accentHex}24`,
                                    color: eq.accentHex,
                                  }}
                                >
                                  {renderExtendedQuestIcon(eq.iconKey, eq.accentHex)}
                                  <span>{qBadge}</span>
                                </span>
                                <span className="font-mono text-slate-200 tabular-nums">
                                  {formatMilestoneProgressPair(eqProg.current, eqProg.target)}
                                </span>
                              </div>

                              <div className="mt-2 break-words text-sm font-black text-white">
                                {qTitle}
                              </div>
                              <p className="mt-1 break-words text-xs leading-relaxed text-slate-300">
                                {qDesc}
                              </p>

                              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
                                <div
                                  className="h-full rounded-full transition-all duration-300"
                                  style={{
                                    width: `${eqProg.progressPct}%`,
                                    backgroundColor: eqProg.completed ? '#fbbf24' : eq.accentHex,
                                  }}
                                />
                              </div>

                              <div className="mt-2.5 flex flex-wrap gap-1.5 font-mono text-[11px] font-bold">
                                {(eq.rewardBounty ?? 0) > 0 && (
                                  <span
                                    data-testid={`quest-bounty-badge-${eq.id}`}
                                    className="inline-flex items-center gap-1 rounded border border-amber-400/55 bg-gradient-to-r from-rose-500/25 via-amber-500/25 to-yellow-500/20 px-2 py-0.5 text-amber-200 shadow-[0_0_10px_rgba(251,191,36,0.22)]"
                                  >
                                    <span>👑</span>
                                    <span>+{formatBountyCompact(eq.rewardBounty ?? 0, lang)}</span>
                                  </span>
                                )}
                                {(eq.rewardAccountXp ?? 0) > 0 && (
                                  <span
                                    data-testid={`quest-xp-badge-${eq.id}`}
                                    className="inline-flex items-center gap-1 rounded border border-violet-400/45 bg-violet-500/20 px-2 py-0.5 text-violet-200"
                                  >
                                    <span>⭐</span>
                                    <span>+{eq.rewardAccountXp} XP</span>
                                  </span>
                                )}
                                <span className="rounded bg-amber-500/15 px-2 py-0.5 text-amber-200">
                                  <CoinMark /> +{eq.rewardGold.toLocaleString('en-US')}
                                </span>
                                {eq.rewardDiamonds > 0 && (
                                  <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-cyan-200">
                                    <GemMark /> +{eq.rewardDiamonds} {tr('KC', 'Gems')}
                                  </span>
                                )}
                                <span className="rounded bg-sky-500/15 px-2 py-0.5 text-sky-200">
                                  ⚡ +{eq.rewardPassXp} Pass XP
                                </span>
                                {eq.activityPoints > 0 && (
                                  <span className="rounded bg-orange-500/15 px-2 py-0.5 text-orange-200">
                                    🔥 +{eq.activityPoints} {tr('Năng Động', 'Act')}
                                  </span>
                                )}
                                {rwRune && (
                                  <span className="rounded bg-purple-500/20 border border-purple-400/35 px-2 py-0.5 text-purple-200">
                                    🔮 {stripRunePrefix(getLocalizedRuneName(rwRune.id, rwRune.name, lang))}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center justify-end pt-1">
                              {eqProg.claimed ? (
                                <button
                                  type="button"
                                  disabled
                                  data-testid={`claim-milestone-${eq.id}`}
                                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/35 px-4 py-2 text-xs font-black text-emerald-300"
                                >
                                  <Check className="h-3.5 w-3.5 shrink-0" />
                                  <span>{tr('✓ Đã Nhận', '✓ Claimed')}</span>
                                </button>
                              ) : eqProg.claimable ? (
                                <button
                                  type="button"
                                  disabled={busy}
                                  data-testid={`claim-milestone-${eq.id}`}
                                  onClick={() => handleClaimSingleMilestone(eq.id, qTitle)}
                                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 px-4 py-2 text-xs font-black text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.4)] cursor-pointer disabled:opacity-50"
                                >
                                  <Gift className="h-3.5 w-3.5 shrink-0" />
                                  <span>{tr('Nhận Thưởng', 'Claim')}</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleQuestActionRoute(eq.actionTarget)}
                                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 hover:bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-200 cursor-pointer"
                                >
                                  <Play className="h-3 w-3 shrink-0 text-cyan-300" />
                                  <span>{qCta}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Core Visual Quest Cards (Preserved 100%) */}
                  <div className="space-y-2.5">
                    <div className="text-xs font-black uppercase tracking-wider text-amber-300">
                      {tr(
                        '🐉 NHIỆM VỤ CỐT LÕI SĂN HẢI VƯƠNG',
                        '🐉 CORE SEA KING DAILY & WEEKLY HUNTS'
                      )}
                    </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {QUEST_TEMPLATES.map((qt) => {
                      const state = effectiveProfile?.quests?.[qt.id] ?? {
                        questId: qt.id,
                        progress: 0,
                        claimed: false,
                      };
                      const done = state.progress >= qt.target;
                      const pct = Math.min(100, Math.round((state.progress / qt.target) * 100));
                      const rwRune = qt.rewardRuneId ? getRuneById(qt.rewardRuneId) : null;

                      return (
                        <div
                          key={qt.id}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-white/12 bg-[#0f172a] p-4"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 text-[11px] font-black">
                              <span
                                className={`rounded px-2 py-0.5 ${
                                  qt.period === 'DAILY'
                                    ? 'bg-amber-500/20 text-amber-300'
                                    : 'bg-purple-500/20 text-purple-300'
                                }`}
                              >
                                {qt.period === 'DAILY'
                                  ? tr('NGÀY', 'DAILY')
                                  : tr('TUẦN', 'WEEKLY')}
                              </span>
                              <span className="font-mono text-slate-300">
                                {state.progress}/{qt.target}
                              </span>
                            </div>

                            <div className="mt-1 truncate text-sm font-bold text-white">
                              {isEn ? (QUEST_TITLE_EN[qt.id] ?? qt.title) : qt.title}
                            </div>

                            <div className="mt-1.5 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-slate-900">
                              <div
                                className="h-full rounded-full bg-amber-400"
                                style={{ width: `${pct}%` }}
                              />
                            </div>

                            <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[11px] font-bold">
                              {(() => {
                                const coreExt = qt as typeof qt & {
                                  rewardBounty?: number;
                                  rewardAccountXp?: number;
                                };
                                const coreBounty =
                                  coreExt.rewardBounty ??
                                  (qt.period === 'WEEKLY' ? 18_000_000 : 5_000_000);
                                const coreAccXp =
                                  coreExt.rewardAccountXp ??
                                  (qt.period === 'WEEKLY' ? 140 : 65);
                                return (
                                  <>
                                    <span className="inline-flex items-center gap-1 rounded border border-amber-400/50 bg-gradient-to-r from-rose-500/25 via-amber-500/25 to-yellow-500/20 px-2 py-0.5 text-amber-200">
                                      <span>👑</span>
                                      <span>+{formatBountyCompact(coreBounty, lang)}</span>
                                    </span>
                                    <span className="inline-flex items-center gap-1 rounded border border-violet-400/40 bg-violet-500/20 px-2 py-0.5 text-violet-200">
                                      <span>⭐</span>
                                      <span>+{coreAccXp} XP</span>
                                    </span>
                                  </>
                                );
                              })()}
                              <span className="rounded bg-amber-500/15 px-2 py-0.5 text-amber-200">
                                <CoinMark /> +{qt.rewardGold}
                              </span>
                              {qt.rewardDiamonds > 0 && (
                                <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-cyan-200">
                                  <GemMark /> +{qt.rewardDiamonds} {tr('KC', 'Gems')}
                                </span>
                              )}
                              {rwRune && (
                                <span className="rounded bg-purple-500/20 border border-purple-400/35 px-2 py-0.5 text-purple-200">
                                  🔮 {stripRunePrefix(getLocalizedRuneName(rwRune.id, rwRune.name, lang))}
                                </span>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={busy || !done || state.claimed}
                            onClick={() =>
                              void runAction(async () => {
                                const res = await liveOpsClient.claimQuest(qt.id);
                                const unlockedRune = res.unlockedRuneId
                                  ? getRuneById(res.unlockedRuneId)
                                  : null;
                                const msg = unlockedRune
                                  ? tr(
                                      `Đã nhận: +${qt.rewardGold} Vàng${kc(qt.rewardDiamonds)} + Ngọc "${getLocalizedRuneName(unlockedRune.id, unlockedRune.name, lang)}"!`,
                                      `Claimed: +${qt.rewardGold} Gold${kc(qt.rewardDiamonds)} + Rune "${getLocalizedRuneName(unlockedRune.id, unlockedRune.name, lang)}"!`
                                    )
                                  : tr(
                                      `Đã nhận nhiệm vụ: +${qt.rewardGold} Vàng${kc(qt.rewardDiamonds)}!`,
                                      `Quest claimed: +${qt.rewardGold} Gold${kc(qt.rewardDiamonds)}!`
                                    );
                                setFeedback(msg);
                                toast.success(msg);
                                if (unlockedRune) {
                                  firePirateCelebration();
                                }
                              })
                            }
                            className={`rounded-xl px-4 py-2.5 text-xs font-black whitespace-nowrap shrink-0 cursor-pointer ${
                              state.claimed
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : done
                                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                                  : 'bg-slate-900 text-slate-500'
                            }`}
                          >
                            {state.claimed
                              ? tr('✓ Đã Nhận', '✓ Claimed')
                              : done
                                ? tr('Nhận Quà', 'Claim')
                                : tr('Đang Làm', 'In Progress')}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  </div>
                </div>
              )}

              {/* ---------- QUEST TAB 4: 30-DAY GRAND LINE TREASURE & TIER-S HERO LOGIN CALENDAR ---------- */}
              {questTab === 'LOGIN7' &&
                (() => {
                  const rawStreak = Math.max(
                    0,
                    effectiveProfile?.loginStreak ?? profile?.loginStreak ?? 0
                  );
                  const canClaimToday = Boolean(
                    effectiveProfile?.canClaimLoginToday ?? profile?.canClaimLoginToday
                  );
                  const currentCycleDay = (rawStreak % 30) + 1;
                  const claimedDaysInCycle = canClaimToday
                    ? rawStreak % 30
                    : rawStreak > 0
                      ? rawStreak % 30 || 30
                      : 0;
                  const cycleNumber = Math.floor(Math.max(0, rawStreak - (canClaimToday ? 0 : 1)) / 30) + 1;

                  const totalCycleGold = THIRTY_DAY_LOGIN_REWARDS.reduce(
                    (acc, d) => acc + d.gold,
                    0
                  );
                  const totalCycleDiamonds = THIRTY_DAY_LOGIN_REWARDS.reduce(
                    (acc, d) => acc + d.diamonds,
                    0
                  );
                  const totalCycleBounty = THIRTY_DAY_LOGIN_REWARDS.reduce(
                    (acc, d) => acc + (d.bountyBonus ?? 0),
                    0
                  );

                  const sTierSpotlightDays = THIRTY_DAY_LOGIN_REWARDS.filter(
                    (d) => d.rewardFighterId && [7, 30].includes(d.day)
                  );
                  const intermediateMilestones = THIRTY_DAY_LOGIN_REWARDS.filter((d) =>
                    [3, 14, 21].includes(d.day)
                  );

                  const filteredCalendarDays = THIRTY_DAY_LOGIN_REWARDS.filter((d) => {
                    if (loginWeekFilter === 'W1') return d.day >= 1 && d.day <= 7;
                    if (loginWeekFilter === 'W2') return d.day >= 8 && d.day <= 14;
                    if (loginWeekFilter === 'W3') return d.day >= 15 && d.day <= 21;
                    if (loginWeekFilter === 'W4') return d.day >= 22 && d.day <= 30;
                    return true;
                  });

                  const getMilestoneStatus = (dayNum: number) => {
                    const isClaimed = dayNum <= claimedDaysInCycle;
                    const isClaimableNow = canClaimToday && dayNum === currentCycleDay;
                    const daysLeft = Math.max(1, dayNum - claimedDaysInCycle);
                    return { isClaimed, isClaimableNow, daysLeft };
                  };

                  return (
                    <div
                      data-testid="thirty-day-login-calendar"
                      className="space-y-4"
                    >
                      {/* 1. Top Header Banner: Streak Progress + Fair Ranked Tier-S Cap Guarantee + Quick Claim CTA */}
                      <div className="overflow-hidden rounded-2xl border-2 border-amber-400/55 bg-gradient-to-r from-[#17132e] via-[#101e38] to-[#0f2429] p-4 sm:p-5 shadow-xl">
                        <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-0.5 text-[10px] sm:text-[11px] font-black uppercase text-slate-950">
                                <Calendar className="h-3.5 w-3.5 shrink-0" />
                                <span>
                                  {tr(
                                    `HẢI TRÌNH ĐIỂM DANH 30 NGÀY · CHU KỲ #${cycleNumber}`,
                                    `30-DAY GRAND LINE CHECK-IN · CYCLE #${cycleNumber}`
                                  )}
                                </span>
                              </span>
                              <span
                                data-testid="login-max-tier-s-cap-badge"
                                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/55 bg-emerald-950/90 px-3 py-0.5 text-[10px] sm:text-[11px] font-black text-emerald-300"
                              >
                                <Shield className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                                <span>
                                  {tr(
                                    '4 tướng miễn phí trong 30 ngày',
                                    '4 free heroes in 30 days'
                                  )}
                                </span>
                              </span>
                            </div>

                            <h3 className="break-words font-display text-lg sm:text-xl font-black text-white">
                              {tr(
                                'Điểm Danh 7 & 30 Ngày Tặng 2 Tướng Xịn: Roronoa Zoro & Trafalgar Law!',
                                'Day 7 & Day 30 Hero Gifts: Roronoa Zoro & Trafalgar Law!'
                              )}
                            </h3>

                            <p className="break-words text-xs text-slate-300">
                              {tr(
                                'Ngày 3 tặng Nico Robin, ngày 7 tặng Zoro, ngày 14 tặng Đại Rương Ngọc Enma, ngày 21 tặng Sanji và ngày 30 tặng Trafalgar Law.',
                                'Day 3 gives Nico Robin, day 7 Zoro, day 14 the Legendary Enma Rune Chest, day 21 Sanji and day 30 Trafalgar Law.'
                              )}
                            </p>

                            {/* 30-Day Progress Bar + Cycle Reward Totals */}
                            <div className="pt-1 space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                                <span className="text-amber-300 font-mono">
                                  {tr(
                                    `Tiến độ tháng: ${claimedDaysInCycle} / 30 Ngày (Tổng tích lũy: ${rawStreak} ngày)`,
                                    `Monthly Progress: ${claimedDaysInCycle} / 30 Days (Total Streak: ${rawStreak})`
                                  )}
                                </span>
                                <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                                  <span className="rounded bg-amber-500/20 px-2 py-0.5 text-amber-200">
                                    <CoinMark /> +{totalCycleGold.toLocaleString('en-US')} {tr('Vàng', 'Gold')}
                                  </span>
                                  <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-cyan-200">
                                    <GemMark /> +{totalCycleDiamonds} {tr('KC', 'Gems')}
                                  </span>
                                  <span className="rounded bg-rose-500/20 px-2 py-0.5 text-rose-200">
                                    👑 +{formatBountyCompact(totalCycleBounty, lang)}
                                  </span>
                                </div>
                              </div>
                              <div className="h-2.5 w-full overflow-hidden rounded-full border border-white/10 bg-slate-950">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-yellow-300 transition-all"
                                  style={{
                                    width: `${Math.min(100, Math.round((claimedDaysInCycle / 30) * 100))}%`,
                                  }}
                                />
                              </div>
                            </div>
                          </div>

                          {/* Prominent Pulsing Today Claim CTA */}
                          <div className="shrink-0">
                            {canClaimToday ? (
                              <button
                                type="button"
                                disabled={busy}
                                data-testid="claim-today-30d-login-header-btn"
                                onClick={handleClaimDailyLogin30}
                                className="w-full xl:w-auto inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-amber-200 bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 hover:from-amber-300 hover:to-amber-400 px-5 py-3.5 text-xs sm:text-sm font-black text-slate-950 shadow-[0_0_26px_rgba(251,191,36,0.5)] animate-pulse cursor-pointer disabled:opacity-50"
                              >
                                <Gift className="h-4 w-4 shrink-0" />
                                <span>
                                  {tr(
                                    `Điểm Danh Nhận Quà Ngày ${currentCycleDay}!`,
                                    `Claim Day ${currentCycleDay} Login Gift!`
                                  )}
                                </span>
                              </button>
                            ) : (
                              <div className="rounded-2xl border border-emerald-400/45 bg-emerald-950/60 px-4 py-3 text-center">
                                <div className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-300">
                                  <Check className="h-4 w-4 shrink-0" />
                                  <span>
                                    {tr(
                                      `✓ Đã Nhận Quà Ngày ${claimedDaysInCycle}`,
                                      `✓ Claimed Day ${claimedDaysInCycle} Gift`
                                    )}
                                  </span>
                                </div>
                                <div className="mt-0.5 text-[11px] text-slate-300">
                                  {tr(
                                    `Quay lại ngày mai mở mốc Ngày ${currentCycleDay}!`,
                                    `Come back tomorrow for Day ${currentCycleDay}!`
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* 2. Top Tier-S Milestone Hero Spotlight Strip (day 7 and day 30) */}
                      <div
                        data-testid="tier-s-login-hero-spotlight"
                        className="grid grid-cols-1 gap-3.5 lg:grid-cols-2"
                      >
                        {sTierSpotlightDays.map((spot) => {
                          const fid = spot.rewardFighterId!;
                          const hero = FIGHTER_CATALOG[fid];
                          const portraitSrc = getCharacterPortraitSrc(fid);
                          const isHeroOwned = ownedFighters.has(fid);
                          const st = getMilestoneStatus(spot.day);
                          const isDay30 = spot.day === 30;

                          return (
                            <div
                              key={spot.day}
                              data-testid={`login-spotlight-day-${spot.day}`}
                              className={`relative overflow-hidden rounded-2xl border-2 p-4 transition-all ${
                                st.isClaimableNow
                                  ? 'border-amber-300 bg-gradient-to-br from-amber-500/25 via-[#171d38] to-[#0d1428] ring-2 ring-amber-400/50 shadow-[0_0_28px_rgba(251,191,36,0.35)]'
                                  : isDay30
                                    ? 'border-amber-400/65 bg-gradient-to-br from-[#231636] via-[#131d36] to-[#0c1324] shadow-[0_0_22px_rgba(251,191,36,0.18)]'
                                    : 'border-emerald-400/55 bg-gradient-to-br from-[#102728] via-[#121c34] to-[#0c1324]'
                              }`}
                            >
                              <div className="flex flex-col sm:flex-row items-center sm:items-stretch gap-4">
                                {/* Crisp Anime Portrait Frame */}
                                <div className="relative h-36 w-28 sm:h-40 sm:w-32 shrink-0 overflow-hidden rounded-xl border-2 border-amber-300 bg-slate-950 shadow-lg">
                                  <img
                                    src={portraitSrc}
                                    alt={getLocalizedFighterName(fid, lang)}
                                    referrerPolicy="no-referrer"
                                    className="h-full w-full object-cover object-[50%_14%]"
                                  />
                                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                                  <span className="absolute left-1.5 top-1.5 rounded bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 px-1.5 py-0.5 font-mono text-[9px] font-black text-slate-950 shadow">
                                    {tr(`HẠNG ${hero.tier}`, `TIER ${hero.tier}`)}
                                  </span>
                                  <span
                                    className={`absolute right-1.5 top-1.5 rounded px-1.5 py-0.5 text-[9px] font-black ${
                                      isHeroOwned
                                        ? 'bg-emerald-500 text-slate-950'
                                        : 'border border-amber-300/60 bg-slate-950/90 text-amber-200'
                                    }`}
                                  >
                                    {isHeroOwned ? tr('✓ Đã Có', '✓ Owned') : 'FREE'}
                                  </span>
                                  <div className="absolute inset-x-0 bottom-0 p-1.5 text-center font-mono text-[10px] font-black text-amber-300">
                                    {tr(`MỐC NGÀY ${spot.day}`, `DAY ${spot.day}`)}
                                  </div>
                                </div>

                                {/* Hero Spotlight Details & Countdown / Claim Button */}
                                <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5 text-center sm:text-left">
                                  <div className="space-y-1">
                                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                                      <span className="rounded-md bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 px-2 py-0.5 text-[10px] font-black uppercase text-slate-950">
                                        {tr(`HẠNG ${hero.tier} · TẶNG MIỄN PHÍ`, `TIER ${hero.tier} · FREE GIFT`)}
                                      </span>
                                      <span
                                        className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-black ${
                                          st.isClaimed
                                            ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/40'
                                            : st.isClaimableNow
                                              ? 'bg-amber-400 text-slate-950 animate-pulse'
                                              : 'bg-slate-900 text-cyan-300 border border-cyan-400/30'
                                        }`}
                                      >
                                        {st.isClaimed
                                          ? tr('✓ Đã Nhận', '✓ Claimed')
                                          : st.isClaimableNow
                                            ? tr('🎁 NHẬN NGAY HÔM NAY!', '🎁 CLAIM TODAY!')
                                            : tr(`⏳ Còn ${st.daysLeft} ngày`, `⏳ ${st.daysLeft}d left`)}
                                      </span>
                                    </div>

                                    <div className="font-display text-base sm:text-lg font-black text-white">
                                      {getLocalizedFighterName(fid, lang)}
                                    </div>
                                    <div className="line-clamp-1 text-xs text-amber-200/90">
                                      {getLocalizedFighterEpithet(fid, lang)}
                                    </div>

                                    <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-1.5 font-mono text-[11px] font-bold">
                                      <span className="rounded bg-amber-500/20 px-2 py-0.5 text-amber-200">
                                        <CoinMark /> +{spot.gold.toLocaleString('en-US')}
                                      </span>
                                      {spot.diamonds > 0 && (
                                        <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-cyan-200">
                                          <GemMark /> +{spot.diamonds} {tr('KC', 'Gems')}
                                        </span>
                                      )}
                                      {spot.bountyBonus && (
                                        <span className="rounded bg-rose-500/20 px-2 py-0.5 text-rose-200">
                                          👑 +{formatBountyCompact(spot.bountyBonus, lang)}
                                        </span>
                                      )}
                                    </div>

                                    {spot.duplicateHeroGold && (
                                      <div className="text-[11px] text-slate-400">
                                        {tr(
                                          `Bảo hiểm trùng tướng: quy đổi +${spot.duplicateHeroGold.toLocaleString('en-US')} Vàng & +${spot.duplicateHeroDiamonds ?? 0} KC`,
                                          `Duplicate protection: converts to +${spot.duplicateHeroGold.toLocaleString('en-US')} Gold & +${spot.duplicateHeroDiamonds ?? 0} Gems`
                                        )}
                                      </div>
                                    )}
                                  </div>

                                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                                    {st.isClaimableNow ? (
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={handleClaimDailyLogin30}
                                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 px-3.5 py-2 text-xs font-black text-slate-950 shadow-lg animate-pulse cursor-pointer"
                                      >
                                        <Gift className="h-3.5 w-3.5 shrink-0" />
                                        <span>
                                          {tr(
                                            `Nhận Tướng Ngày ${spot.day}!`,
                                            `Claim Day ${spot.day} Hero!`
                                          )}
                                        </span>
                                      </button>
                                    ) : null}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onSelectShowcaseFighter(fid);
                                        onInspectHero?.(fid);
                                      }}
                                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900/95 hover:bg-slate-800 px-3 py-1.5 text-xs font-bold text-amber-200 cursor-pointer"
                                    >
                                      <Eye className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                                      <span>{tr('Xem Tướng 3D', 'Inspect 3D Hero')}</span>
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* 3. Intermediate Major Milestones Strip (day 3 Robin · day 14 Enma rune · day 21 Sanji) */}
                      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                        {intermediateMilestones.map((ms) => {
                          const msHero = ms.rewardFighterId
                            ? FIGHTER_CATALOG[ms.rewardFighterId]
                            : null;
                          const msRune = ms.rewardRuneId ? getRuneById(ms.rewardRuneId) : null;
                          const st = getMilestoneStatus(ms.day);

                          return (
                            <div
                              key={ms.day}
                              className="flex items-center gap-3 rounded-xl border border-white/12 bg-[#0d1527] p-3"
                            >
                              {msHero && ms.rewardFighterId ? (
                                <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded-lg border border-cyan-400/55 bg-slate-950">
                                  <img
                                    src={getCharacterPortraitSrc(ms.rewardFighterId)}
                                    alt={getLocalizedFighterName(ms.rewardFighterId, lang)}
                                    referrerPolicy="no-referrer"
                                    className="h-full w-full object-cover object-[50%_14%]"
                                  />
                                  <span className="absolute bottom-0 inset-x-0 bg-cyan-500 text-center font-mono text-[9px] font-black text-slate-950">
                                    {tr(`HẠNG ${msHero.tier}`, `TIER ${msHero.tier}`)}
                                  </span>
                                </div>
                              ) : (
                                <div className="flex h-14 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-rose-400/50 bg-slate-950">
                                  <div className="scale-50">
                                    <FacetedRuneGemArt
                                      color={msRune?.color ?? 'RED'}
                                      tierLevel={msRune?.tierLevel ?? 3}
                                      accentHex={msRune?.accentHex ?? '#ef4444'}
                                    />
                                  </div>
                                </div>
                              )}

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-1 text-[10px] font-black">
                                  <span className="text-amber-300">
                                    {tr(`MỐC NGÀY ${ms.day}`, `DAY ${ms.day} BONUS`)}
                                  </span>
                                  <span
                                    className={
                                      st.isClaimed
                                        ? 'text-emerald-300'
                                        : st.isClaimableNow
                                          ? 'text-amber-300'
                                          : 'text-slate-400'
                                    }
                                  >
                                    {st.isClaimed
                                      ? tr('✓ Đã Nhận', '✓ Claimed')
                                      : st.isClaimableNow
                                        ? tr('NHẬN HÔM NAY!', 'CLAIM TODAY!')
                                        : tr(`Còn ${st.daysLeft} ngày`, `${st.daysLeft}d left`)}
                                  </span>
                                </div>
                                <div className="truncate text-xs font-black text-white">
                                  {msHero && ms.rewardFighterId
                                    ? `${getLocalizedFighterName(ms.rewardFighterId, lang)} (${tr(`Hạng ${msHero.tier}`, `Tier ${msHero.tier}`)})`
                                    : msRune
                                      ? stripRunePrefix(getLocalizedRuneName(msRune.id, msRune.name, lang))
                                      : isEn
                                        ? (ms.labelEn ?? ms.label)
                                        : ms.label}
                                </div>
                                <div className="mt-0.5 font-mono text-[10px] font-bold text-cyan-200">
                                  <CoinMark /> +{ms.gold.toLocaleString('en-US')}
                                  {ms.diamonds > 0 && <> · <GemMark /> +{ms.diamonds} {tr('KC', 'Gems')}</>}
                                  {ms.bountyBonus
                                    ? ` · 👑 +${formatBountyCompact(ms.bountyBonus, lang)}`
                                    : ''}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* 4. Interactive Week Filter Tabs */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(
                            [
                              {
                                id: 'ALL' as const,
                                label: tr('Tất Cả 30 Ngày', 'All 30 Days'),
                              },
                              {
                                id: 'W1' as const,
                                label: tr('Tuần 1 (1–7 · Zoro S)', 'Week 1 (1–7 · Zoro S)'),
                              },
                              {
                                id: 'W2' as const,
                                label: tr('Tuần 2 (8–14 · Ngọc Enma)', 'Week 2 (8–14 · Enma Rune)'),
                              },
                              {
                                id: 'W3' as const,
                                label: tr('Tuần 3 (15–21 · Sanji A)', 'Week 3 (15–21 · Sanji A)'),
                              },
                              {
                                id: 'W4' as const,
                                label: tr('Tuần 4+ (22–30 · Law S)', 'Week 4+ (22–30 · Law S)'),
                              },
                            ]
                          ).map((wt) => {
                            const active = loginWeekFilter === wt.id;
                            return (
                              <button
                                key={wt.id}
                                type="button"
                                data-testid={`login-week-tab-${wt.id}`}
                                onClick={() => setLoginWeekFilter(wt.id)}
                                className={`rounded-xl px-3 py-1.5 text-xs font-black transition-all cursor-pointer ${
                                  active
                                    ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20'
                                    : 'border border-white/12 bg-slate-900 text-slate-300 hover:bg-slate-800'
                                }`}
                              >
                                {wt.label}
                              </button>
                            );
                          })}
                        </div>
                        <span className="font-mono text-[11px] font-bold text-slate-400">
                          {tr(
                            'Chu kỳ tự động làm mới sau Ngày 30',
                            'Calendar cycles seamlessly after Day 30'
                          )}
                        </span>
                      </div>

                      {/* 5. Responsive 6-Column 30-Day Treasure & Hero Calendar Grid */}
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
                        {filteredCalendarDays.map((item) => {
                          const isTodayClaimable = canClaimToday && item.day === currentCycleDay;
                          const alreadyClaimedInCycle = item.day <= claimedDaysInCycle;
                          const rewardHero = item.rewardFighterId
                            ? FIGHTER_CATALOG[item.rewardFighterId]
                            : null;
                          const isTierSHero = rewardHero?.tier === 'S';
                          const rewardRune = item.rewardRuneId
                            ? getRuneById(item.rewardRuneId)
                            : null;
                          const dayTitle = isEn
                            ? (item.labelEn ?? LOGIN_DAY_EN[item.day] ?? item.label)
                            : item.label;

                          return (
                            <div
                              key={item.day}
                              data-testid={`login-day-card-${item.day}`}
                              className={`relative min-w-0 overflow-hidden flex flex-col justify-between rounded-2xl border p-3 text-center transition-all ${
                                isTodayClaimable
                                  ? 'border-2 border-amber-300 bg-gradient-to-b from-amber-500/25 via-[#17203a] to-[#0f172a] ring-2 ring-amber-400/45 shadow-[0_0_24px_rgba(251,191,36,0.3)]'
                                  : isTierSHero
                                    ? 'border-2 border-amber-400/70 bg-gradient-to-b from-[#231938] via-[#151e38] to-[#0d1426] shadow-[0_0_18px_rgba(251,191,36,0.16)]'
                                    : rewardHero
                                      ? 'border border-emerald-400/55 bg-gradient-to-b from-[#0f262a] to-[#0e1629]'
                                      : item.isMajorMilestone || rewardRune
                                        ? 'border border-purple-400/45 bg-gradient-to-b from-[#1a1633] to-[#0f172a]'
                                        : alreadyClaimedInCycle
                                          ? 'border border-emerald-500/30 bg-[#0c1626]'
                                          : 'border border-white/10 bg-[#10182b]'
                              }`}
                            >
                              {/* Claimed Checkmark Overlay Badge */}
                              {alreadyClaimedInCycle && (
                                <span
                                  data-testid={`login-day-claimed-${item.day}`}
                                  className="absolute right-2 top-2 z-10 inline-flex items-center gap-0.5 rounded-full border border-emerald-300/60 bg-emerald-500 px-1.5 py-0.5 text-[9px] font-black text-slate-950 shadow"
                                >
                                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                                  <span>{tr('ĐÃ NHẬN', 'CLAIMED')}</span>
                                </span>
                              )}

                              <div className="flex flex-col items-center">
                                <div className="flex items-center justify-center gap-1.5">
                                  <span
                                    className={`font-mono text-xs font-black ${
                                      isTierSHero
                                        ? 'text-amber-300'
                                        : rewardHero
                                          ? 'text-emerald-300'
                                          : 'text-amber-200'
                                    }`}
                                  >
                                    {tr('NGÀY', 'DAY')} {item.day}
                                  </span>
                                  {rewardHero && (
                                    <span
                                      className={`rounded px-1.5 py-0.2 font-mono text-[9px] font-black ${
                                        isTierSHero
                                          ? 'bg-amber-400 text-slate-950'
                                          : 'bg-emerald-400 text-slate-950'
                                      }`}
                                    >
                                      {tr(`HẠNG ${rewardHero.tier}`, `TIER ${rewardHero.tier}`)}
                                    </span>
                                  )}
                                </div>

                                {/* Visual Centerpiece: Anime Hero Portrait / Faceted Rune Gem / Treasure Chest */}
                                <div className="my-2 flex h-20 w-full items-center justify-center">
                                  {rewardHero && item.rewardFighterId ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onSelectShowcaseFighter(item.rewardFighterId!);
                                        onInspectHero?.(item.rewardFighterId!);
                                      }}
                                      title={getLocalizedFighterName(item.rewardFighterId, lang)}
                                      className={`relative h-20 w-16 overflow-hidden rounded-xl border-2 bg-slate-950 shadow-md cursor-pointer ${
                                        isTierSHero ? 'border-amber-300' : 'border-emerald-400'
                                      }`}
                                    >
                                      <img
                                        src={getCharacterPortraitSrc(item.rewardFighterId)}
                                        alt={getLocalizedFighterName(item.rewardFighterId, lang)}
                                        referrerPolicy="no-referrer"
                                        loading="lazy"
                                        className="h-full w-full object-cover object-[50%_14%]"
                                      />
                                      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/80 px-1 py-0.5 text-[8px] font-black text-amber-200 truncate">
                                        {getLocalizedFighterName(item.rewardFighterId, lang)}
                                      </div>
                                    </button>
                                  ) : rewardRune ? (
                                    <div className="scale-75">
                                      <FacetedRuneGemArt
                                        color={rewardRune.color}
                                        tierLevel={rewardRune.tierLevel}
                                        accentHex={rewardRune.accentHex}
                                      />
                                    </div>
                                  ) : (
                                    <div className="scale-75">
                                      <DiamondChestArt
                                        packId={
                                          item.diamonds >= 35
                                            ? 'pack_diamonds_1980'
                                            : item.diamonds >= 20
                                              ? 'pack_diamonds_680'
                                              : 'pack_diamonds_120'
                                        }
                                      />
                                    </div>
                                  )}
                                </div>

                                <div
                                  title={dayTitle}
                                  className="line-clamp-2 min-h-[28px] w-full text-[11px] font-bold leading-tight text-white"
                                >
                                  {rewardHero && item.rewardFighterId
                                    ? `${getLocalizedFighterName(item.rewardFighterId, lang)} (${tr(`Tướng Hạng ${rewardHero.tier}`, `Tier-${rewardHero.tier} Hero`)})`
                                    : rewardRune
                                      ? `🔮 ${stripRunePrefix(getLocalizedRuneName(rewardRune.id, rewardRune.name, lang))}`
                                      : dayTitle}
                                </div>

                                {/* Reward Breakdown Pills */}
                                <div className="mt-1.5 flex flex-col items-center gap-0.5 font-mono text-[11px] tabular-nums">
                                  <div className="font-bold text-amber-200">
                                    <CoinMark /> +{item.gold.toLocaleString('en-US')}
                                  {item.diamonds > 0 && <> · <GemMark /> +{item.diamonds} {tr('KC', 'Gems')}</>}
                                  </div>
                                  {item.bountyBonus && item.bountyBonus > 0 && (
                                    <div className="rounded bg-rose-500/15 px-1.5 py-0.2 text-[10px] font-black text-rose-200">
                                      👑 +{formatBountyCompact(item.bountyBonus, lang)}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <button
                                type="button"
                                disabled={busy || !isTodayClaimable}
                                data-testid={`login-claim-btn-day-${item.day}`}
                                onClick={handleClaimDailyLogin30}
                                className={`mt-2.5 rounded-xl py-1.5 px-2 text-[11px] font-black transition-all cursor-pointer ${
                                  isTodayClaimable
                                    ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-slate-950 hover:brightness-105 shadow-md shadow-amber-500/30 animate-pulse'
                                    : alreadyClaimedInCycle
                                      ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                                      : 'bg-slate-900 text-slate-500 cursor-default'
                                }`}
                              >
                                {isTodayClaimable
                                  ? tr(
                                      `Điểm Danh Nhận Quà Ngày ${item.day}`,
                                      `Claim Day ${item.day} Gift`
                                    )
                                  : alreadyClaimedInCycle
                                    ? tr('✓ Đã Nhận', '✓ Claimed')
                                    : tr(`Mở Ngày ${item.day}`, `Day ${item.day}`)}
                              </button>
                            </div>
                          );
                        })}
                      </div>

                      {/* 6. VIP Double Daily Bonus Callout */}
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/45 bg-gradient-to-r from-amber-500/15 via-cyan-500/10 to-purple-500/15 p-4">
                        <div className="text-xs text-slate-200">
                          {isEn ? (
                            <>
                              <strong className="text-amber-300">
                                👑 Unlock VIP Monthly Pass for 2X Daily Gems:
                              </strong>{' '}
                              Get <strong>+300 Gems</strong> immediately plus{' '}
                              <strong>+25 Gems every day</strong> for 30 days alongside your free
                              login heroes!
                            </>
                          ) : (
                            <>
                              <strong className="text-amber-300">
                                👑 Mở khóa Thẻ Tháng VIP nhận X2 nguồn Kim Cương mỗi ngày:
                              </strong>{' '}
                              Cộng ngay <strong>+300 KC</strong> khi kích hoạt và thêm{' '}
                              <strong>+25 KC mỗi ngày</strong> suốt 30 ngày song hành cùng lịch
                              tặng tướng!
                            </>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => openShopAtTab('VIP_CENTER')}
                          className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
                        >
                          {tr('Kích Hoạt VIP Ngay →', 'Activate VIP Now →')}
                        </button>
                      </div>
                    </div>
                  );
                })()}

              {/* ---------- QUEST TAB 5: REFERRAL FLEET & MUTUAL S-HERO GACHA ---------- */}
              {questTab === 'REFERRAL' && (
                <div className="space-y-4">
                  {renderMutualFriendSHeroSection()}

                  <div className="overflow-hidden rounded-2xl border border-amber-500/35 bg-[#10182b] p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-4 min-w-0">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-xs font-black text-amber-300">
                          <Users className="h-4 w-4 shrink-0" />
                          <span className="break-words">
                            {tr(
                              `CHIÊU MỘ HẠM ĐỘI · ĐÃ ĐỦ ĐIỀU KIỆN: ${profile?.qualifiedInviteesCount ?? 0} ĐỒNG ĐỘI`,
                              `FLEET RECRUITMENT · QUALIFIED NAKAMA: ${profile?.qualifiedInviteesCount ?? 0}`
                            )}
                          </span>
                        </div>
                        <p className="mt-1 break-words text-xs text-slate-300">
                          {isEn ? (
                            <>
                              Invite friends via link to earn{' '}
                              <strong>
                                +{REFERRAL_CONFIG.inviterPerQualifiedGold.toLocaleString('en-US')}{' '}
                                Gold + {REFERRAL_CONFIG.inviterPerQualifiedDiamonds} Gems
                              </strong>{' '}
                              for every ally who finishes {REFERRAL_CONFIG.matchesRequiredToQualify}{' '}
                              matches &amp; unlock the Azure Cyber Flame Skin!
                            </>
                          ) : (
                            <>
                              Mời bạn qua link nhận ngay{' '}
                              <strong>
                                +{REFERRAL_CONFIG.inviterPerQualifiedGold.toLocaleString('en-US')}{' '}
                                Vàng + {REFERRAL_CONFIG.inviterPerQualifiedDiamonds} KC
                              </strong>{' '}
                              mỗi đồng đội hoàn thành {REFERRAL_CONFIG.matchesRequiredToQualify}{' '}
                              trận &amp; mở khóa Skin Lửa Xanh Cyber!
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    {/* Overflow-Safe Copy Referral Link Box */}
                    {(() => {
                      const shareUrl = `${typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : 'https://grandline.voxadub.indevs.in/'}?ref=${effectiveProfile?.referralCode ?? profile?.referralCode ?? 'GLD777'}`;
                      return (
                        <div className="flex min-w-0 flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 overflow-hidden rounded-xl border border-amber-400/35 bg-slate-950/90 px-3.5 py-2.5">
                          <span
                            title={shareUrl}
                            className="min-w-0 flex-1 truncate font-mono text-xs text-cyan-200 select-all"
                          >
                            {shareUrl}
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(shareUrl);
                                setCopiedRef(true);
                                window.setTimeout(() => setCopiedRef(false), 2000);
                              } catch {
                                // Ignore
                              }
                            }}
                            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-black text-slate-950 hover:bg-amber-400 whitespace-nowrap cursor-pointer"
                          >
                            {copiedRef ? (
                              <Check className="h-4 w-4 shrink-0" />
                            ) : (
                              <Copy className="h-4 w-4 shrink-0" />
                            )}
                            <span>
                              {copiedRef
                                ? tr('Đã Sao Chép Link Mời', 'Invite Link Copied')
                                : tr('Sao Chép Link Chiêu Mộ', 'Copy Invite Link')}
                            </span>
                          </button>
                        </div>
                      );
                    })()}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {REFERRAL_CONFIG.milestones.map((ms) => {
                      const claimed = profile?.claimedReferralMilestones.includes(ms.count);
                      const ready = (profile?.qualifiedInviteesCount ?? 0) >= ms.count;

                      return (
                        <div
                          key={ms.count}
                          className="min-w-0 overflow-hidden flex flex-col justify-between rounded-2xl border border-white/10 bg-[#10182b] p-4"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-black text-amber-300">
                              {tr(`⚓ MỐC ${ms.count} ĐỒNG ĐỘI`, `⚓ ${ms.count} NAKAMA`)}
                            </div>
                            <div className="mt-1 break-words text-sm font-bold text-white">
                              {isEn ? (REFERRAL_MILESTONE_EN[ms.count] ?? ms.label) : ms.label}
                            </div>
                            <div className="mt-2 font-mono text-xs font-bold text-cyan-300 tabular-nums">
                              <CoinMark /> +{ms.gold.toLocaleString('en-US')}
                                  {ms.diamonds > 0 && <> · <GemMark /> +{ms.diamonds} {tr('KC', 'Gems')}</>}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={busy || !ready || claimed}
                            onClick={() =>
                              void runAction(
                                async () => {
                                  await liveOpsClient.claimReferralMilestone(ms.count);
                                },
                                tr(
                                  `Đã nhận thưởng Mốc Chiêu Mộ ${ms.count} Đồng Đội!`,
                                  `Claimed ${ms.count} Nakama milestone reward!`
                                )
                              )
                            }
                            className={`mt-4 rounded-lg py-2 text-xs font-black cursor-pointer ${
                              claimed
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : ready
                                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                                  : 'bg-slate-900 text-slate-500'
                            }`}
                          >
                            {claimed
                              ? tr('✓ Đã Nhận', '✓ Claimed')
                              : ready
                                ? tr('Nhận Thưởng Mốc', 'Claim Reward')
                                : tr(`Cần ${ms.count} người`, `Need ${ms.count}`)}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================== 5. LEADERBOARDS: RANK, HERO MASTERY, BOUNTY ==================== */}
          {activeModal === 'LEADERBOARD' && (
            <div className="h-[calc(92vh-172px)] min-h-[420px]">
              <LeaderboardPanel profile={effectiveProfile} isEn={isEn} />
            </div>
          )}
        </div>
      </div>

      {/* Centered High-Z Instant Checkout Modal (PayPal + VietQR MB) */}
      <TopUpCheckoutModal
        isOpen={checkoutModalState.open}
        provider={checkoutModalState.provider}
        selectedPackage={
          TOPUP_PACKAGES.find((p) => p.id === checkoutModalState.packageId) ?? null
        }
        isEn={isEn}
        isGuest={profile?.isGuest !== false}
        busy={busy}
        loadingOrder={checkoutLoading}
        errorMessage={checkoutError}
        paypalConfig={paypalConfig}
        paypalSdkReady={paypalSdkReady}
        paypalButtonsContainerRef={paypalButtonsContainerRef}
        activePayPalOrder={activePayPalOrder}
        activeVietQrOrder={activeOrder}
        firstTimeBonusAvailable={(() => {
          const pkg = TOPUP_PACKAGES.find(
            (p) => p.id === checkoutModalState.packageId
          );
          if (!pkg) return false;
          return (
            pkg.bonusDiamondsFirstTime > 0 &&
            !profile?.firstTopUpPackagesUsed?.includes(pkg.id)
          );
        })()}
        vipPointsGranted={
          checkoutModalState.packageId
            ? (PACK_VIP_POINTS[checkoutModalState.packageId] ??
              TOPUP_PACKAGES.find((p) => p.id === checkoutModalState.packageId)
                ?.vipPointsGranted ??
              200)
            : undefined
        }
        onSwitchProvider={(nextProvider) => {
          const pkgId = checkoutModalState.packageId;
          if (!pkgId) return;
          setCheckoutError(null);
          setCheckoutModalState((prev) => ({
            ...prev,
            provider: nextProvider,
          }));
          if (profile?.isGuest !== false) {
            return;
          }
          if (nextProvider === 'PAYPAL') {
            if (activePayPalOrder?.order.packageId !== pkgId) {
              void startPayPalOrderDirect(pkgId);
            }
          } else if (activeOrder?.order.packageId !== pkgId) {
            void startVietQrOrderDirect(pkgId);
          }
        }}
        onCapturePayPal={() => {
          if (!activePayPalOrder) return;
          void (async () => {
            setBusy(true);
            setCheckoutError(null);
            setFeedback(null);
            try {
              await liveOpsClient.capturePayPalOrder(
                activePayPalOrder.order.orderId,
                activePayPalOrder.paypalOrderId
              );
              setActivePayPalOrder(null);
              setCheckoutModalState((prev) => ({ ...prev, open: false }));
              const okMsg = isEn
                ? 'PayPal payment verified! Gems / VIP credited!'
                : 'Xác nhận thanh toán PayPal thành công! Đã cộng Kim Cương / VIP vào tài khoản!';
              setFeedback(okMsg);
              fireJackpotConfetti();
              toast.success(okMsg);
            } catch (err) {
              const msg =
                err instanceof Error
                  ? err.message
                  : tr('Không thể xác nhận thanh toán PayPal lúc này.', 'Could not verify PayPal payment right now.');
              setCheckoutError(msg);
              setFeedback(msg);
              toast.error(msg);
            } finally {
              setBusy(false);
            }
          })();
        }}
        onVerifyVietQr={(txRef) => {
          if (!activeOrder) return;
          void (async () => {
            setBusy(true);
            setCheckoutError(null);
            setFeedback(null);
            try {
              const res = await liveOpsClient.verifyVietQrOrder(
                activeOrder.order.orderId,
                txRef
              );
              if (res.status === 'PAID') {
                setActiveOrder(null);
                setCheckoutModalState((prev) => ({ ...prev, open: false }));
                fireJackpotConfetti();
                toast.success(res.message);
              } else {
                setCheckoutError(res.message);
                toast.error(res.message);
              }
              setFeedback(res.message);
            } catch (err) {
              const msg =
                err instanceof Error
                  ? err.message
                  : tr('Không thể kiểm tra giao dịch VietQR lúc này.', 'Could not verify VietQR transaction right now.');
              setCheckoutError(msg);
              setFeedback(msg);
              toast.error(msg);
            } finally {
              setBusy(false);
            }
          })();
        }}
        onCompleteSandbox={(orderId) => {
          void (async () => {
            setBusy(true);
            setCheckoutError(null);
            setFeedback(null);
            try {
              await liveOpsClient.completeSandboxOrder(orderId);
              setActiveOrder(null);
              setActivePayPalOrder(null);
              setCheckoutModalState((prev) => ({ ...prev, open: false }));
              const okMsg = tr(
                'Thanh toán thử nghiệm (Sandbox) thành công!',
                'Sandbox test payment completed!'
              );
              setFeedback(okMsg);
              fireJackpotConfetti();
              toast.success(okMsg);
            } catch (err) {
              const msg =
                err instanceof Error
                  ? err.message
                  : tr('Không thể hoàn tất giao dịch Sandbox.', 'Could not complete Sandbox transaction.');
              setCheckoutError(msg);
              setFeedback(msg);
              toast.error(msg);
            } finally {
              setBusy(false);
            }
          })();
        }}
        onRequireAuth={() => {
          const pkgId = checkoutModalState.packageId;
          const prov = checkoutModalState.provider;
          if (!pkgId || !onRequireAuth) return;
          onRequireAuth(
            prov === 'PAYPAL'
              ? 'Vui lòng Đăng nhập hoặc Đăng ký tài khoản Hải Tặc trước khi thanh toán PayPal để bảo vệ Kim Cương & VIP vĩnh viễn!'
              : 'Vui lòng Đăng nhập hoặc Đăng ký tài khoản Hải Tặc trước khi quét mã VietQR MB Bank để lưu Kim Cương vĩnh viễn!',
            prov === 'PAYPAL'
              ? 'Please Sign In or Register your Pirate Account before PayPal checkout so your Gems & VIP are permanently protected!'
              : 'Please Sign In or Register your Pirate Account before VietQR MB Bank transfer so your Gems are permanently saved!',
            () => {
              if (prov === 'PAYPAL') {
                void startPayPalOrderDirect(pkgId);
              } else {
                void startVietQrOrderDirect(pkgId);
              }
            }
          );
        }}
        onClose={() => {
          setCheckoutModalState((prev) => ({ ...prev, open: false }));
          setCheckoutLoading(false);
          setCheckoutError(null);
          setActiveOrder(null);
          setActivePayPalOrder(null);
        }}
      />

      {/* ==================== K.O. FINISHER LIVE ANIMATED VFX PREVIEW OVERLAY (z-[135]) ==================== */}
      {koPreviewItem && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setKoPreviewItem(null)}
          className="fixed inset-0 z-[135] flex items-center justify-center bg-black/92 p-4 pointer-events-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ borderColor: koPreviewItem.accentHex }}
            className="relative flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border-2 bg-[#090e1c] text-slate-100 shadow-[0_0_60px_rgba(0,0,0,0.9)]"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="h-4 w-4 shrink-0 text-amber-300" />
                <span className="truncate font-display text-base font-black text-white">
                  {tr('Xem Trước Hiệu Ứng K.O.', 'Live K.O. Finisher Preview')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setKoPreviewItem(null)}
                aria-label={tr('Đóng xem trước', 'Close preview')}
                className="rounded-lg border border-white/15 bg-slate-900 p-1.5 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 overflow-y-auto p-5 sm:p-6 space-y-4 text-center">
              <div
                key={`${koPreviewItem.id}-${koPreviewBurstKey}`}
                className="relative flex h-64 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-[#050811]"
                style={{
                  background: `radial-gradient(circle at 50% 50%, ${koPreviewItem.accentHex}44 0%, #070b16 65%, #02040a 100%)`,
                }}
              >
                {/* Target Fighter Silhouette Backdrop */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-25">
                  <div className="h-36 w-28 overflow-hidden rounded-xl border border-white/20">
                    <CharacterPortrait
                      id={focusedFighter}
                      className="h-full w-full"
                      imgClassName="h-full w-full object-cover object-[50%_15%]"
                    />
                  </div>
                </div>
                {/* Expanding Shockwave Pulse */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute h-40 w-40 rounded-full border-2 animate-ping"
                  style={{ borderColor: koPreviewItem.accentHex, opacity: 0.4 }}
                />
                <div className="relative z-10 flex items-center justify-center">
                  <CosmeticPreviewArt
                    itemId={koPreviewItem.id}
                    category="KO_EFFECT"
                    accentHex={koPreviewItem.accentHex}
                    fighterId={focusedFighter}
                    large
                  />
                </div>
                <span className="absolute bottom-2.5 left-3 rounded-md bg-black/75 border border-white/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-slate-200">
                  {getLocalizedFighterName(focusedFighter, lang)} · K.O. VFX
                </span>
              </div>

              <div>
                <h4 className="font-display text-xl font-black text-white">
                  {isEn ? koPreviewItem.nameEn : koPreviewItem.name}
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {isEn ? koPreviewItem.descriptionEn : koPreviewItem.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setKoPreviewBurstKey((k) => k + 1)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/20 px-4 py-2.5 text-xs font-black text-amber-200 hover:bg-amber-500/30 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                  <span>{tr('Phát Lại Hiệu Ứng', 'Replay VFX')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setKoPreviewItem(null)}
                  className="flex-1 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
                >
                  {tr('Đóng', 'Close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== LUCKY WHEEL CELEBRATORY REWARD POPUP (z-[135]) ==================== */}
      {wheelRewardModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setWheelRewardModal(null)}
          className="fixed inset-0 z-[135] flex items-center justify-center bg-black/92 p-4 pointer-events-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border-2 border-amber-400/80 bg-gradient-to-b from-[#23153c] via-[#121b33] to-[#090e1c] text-slate-100 shadow-[0_0_70px_rgba(251,191,36,0.42)]"
          >
            {/* Radial Golden Celebration Glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-amber-400/25 blur-3xl animate-pulse"
            />

            <div className="relative min-h-0 overflow-y-auto p-6 sm:p-7 text-center space-y-4">
              {/* Large Diamond or Gold Badge */}
              <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full border-2 border-amber-300 bg-gradient-to-br from-amber-400/30 via-cyan-400/20 to-purple-500/30 shadow-[0_0_32px_rgba(251,191,36,0.5)]">
                <span className="text-5xl drop-shadow">
                  {wheelRewardModal.isDiamond ? <GemMark /> : <CoinMark />}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-black uppercase tracking-widest text-amber-300">
                  {wheelRewardModal.title}
                </div>
                <div className="inline-block rounded-2xl border border-amber-300/60 bg-amber-400/15 px-4 py-2.5 font-display text-lg sm:text-xl font-black text-white shadow-inner">
                  {wheelRewardModal.label}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5 font-mono text-xs font-black">
                {wheelRewardModal.gold > 0 && (
                  <span className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-amber-200">
                    <CoinMark /> +{wheelRewardModal.gold.toLocaleString('en-US')} {tr('Vàng', 'Gold')}
                  </span>
                )}
                {wheelRewardModal.diamonds > 0 && (
                  <span className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-cyan-200">
                    <GemMark /> +{wheelRewardModal.diamonds} {tr('Kim Cương', 'Gems')}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setWheelRewardModal(null)}
                className="w-full rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 py-3 text-sm font-black text-slate-950 hover:brightness-105 shadow-lg shadow-amber-500/30 cursor-pointer"
              >
                {tr('Nhận & Đóng', 'Claim & Close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
