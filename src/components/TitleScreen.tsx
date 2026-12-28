import { Search as RosterSearch, SlidersHorizontal as RosterFilter, ArrowLeft as PhoneBack, LayoutGrid as PhoneMenu } from 'lucide-react';
import { useTouchScreen } from './TouchHud';
import { PhoneControls } from './PhoneControls';
import { RiftBuilds } from './RiftBuilds';
import { pay, payHeroGems } from '../network/shopPrice';
import { HeroGems } from './HeroGems';
import { LobbyHud } from './lobby/LobbyHud';
import { useWideScreen } from '../ui/useWideScreen';
import { Suspense, memo, startTransition, useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import {
  Anchor,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  Crown,
  Dices,
  Film,
  Flame,
  Gem,
  Gift,
  Globe,
  Lock,
  LogOut,
  MapPin,
  Play,
  RefreshCw,
  Settings,
  Share2,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  Upload,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
  Ship,
  ScrollText,
} from 'lucide-react';
import { toast } from 'sonner';
import { STAGE_ORDER, STAGE_SUBTITLES } from '../game/combatRules';
import { isOriginalHeroEdition, sanitizeOriginalIpText } from '../../shared/originalHeroEdition';
import {
  GRAND_LINE_SAGA_CHAPTERS,
  MODES_CATEGORY_TABS,
  RAID_BOSS_GAUNTLET_CATALOG,
  STORY_SAGA_STORAGE_KEY,
  STORY_SAGA_UPDATED_EVENT,
  URF_HYPER_HAKI_MODIFIERS,
  dispatchSpecialModeLaunch,
  getStoryChapterStatus,
  loadStorySagaProgress,
  rollMysteryAllRandom3v3,
  setActiveStorySagaChapter,
  type ModesCategoryFilterId,
  type MysteryRoulette3v3Roll,
  type RaidBossCatalogEntry,
  type StorySagaChapterEntry,
  type StorySagaProgressState,
} from '../game/specialModesCatalog';
import {
  getLocalizedCritPassive,
  getLocalizedFighterArchetype,
  getLocalizedFighterEpithet,
  getCallName,
  getLocalizedFighterName,
  getLocalizedFormName,
  getLocalizedPetName,
  getLocalizedServerNotice,
  getLocalizedShipName,
  getLocalizedShipRoleBadge,
  useI18n,
} from '../i18n';
import { fillKeys } from '../game/GameSettings';
import { getCharactersData } from '../game/specsLoader';
import {
  EXCITEMENT_TIER_ORDER,
  FIGHTER_CATALOG,
  getVipTierMeta,
  normalizeRuneSlots,
  resolvePlayerVipStatus,
  type ExcitementTier,
  type FighterId,
} from '../../shared/economyCatalog';
import { LUFFY_ROSTER_FORM_CARDS } from '../../shared/masteryAndFormsCatalog';
import {
  INITIAL_BOUNTY_ELO,
  MOBA_MAP_THEMES,
  formatBountyCompact,
  getBountyTierMeta,
  type MobaMapThemeId,
} from '../../shared/combatConstants';
import { clampPetLevel, getPetById, type PetId } from '../../shared/petsCatalog';
import { SHIPS_CATALOG } from '../../shared/shipsCatalog';
import type { OnlineQueueMode } from '../../shared/protocol';
import {
  liveOpsClient,
  type ClientUserProfile,
  type RealtimeStateSnapshot,
} from '../network/LiveOpsClient';
import {
  OPEN_ACCOUNT_PROGRESSION_EVENT,
  resolveAccountProgressionSummary,
  type AccountProgressionTabId,
  type ProfileWithAccountProgression,
} from '../network/progressionApi';
import { AccountLevelBountyModal } from './AccountLevelBountyModal';
import { BrandEmblem } from './BrandLogo';
import { LobbyMusicToggle } from './LobbyMusicToggle';
import type { ActiveLiveOpsModal, QuestTabId } from './LiveOpsModals';
import { UserAvatarImage } from './AvatarPickerModal';
import { VipAvatarFrame } from './VipAvatarFrame';
import { SpotlightFeatureTour } from './SpotlightFeatureTour';
import { shouldAutoTriggerFirstIpGuide, type OnboardingTourScope } from '../utils/onboardingProgress';
import {
  NavalShipHelmIcon,
  ShipDockModal,
  resolveProfileShipState,
  resolveShipArtworkPath,
  type ProfileWithShips,
} from './ShipDockModal';
import { CharacterPortrait } from './FighterEmblem';
import { HeroRoleBar, RoleBadge } from './heroes/HeroRoles';
import { OwnFilterChips, RosterShelf, type OwnFilter, type RosterShelfId } from './heroes/RosterShelf';
import { MasteryBadge, MasteryProgress } from './heroes/MasteryBadge';
import type { HeroMasteryRecord } from '../../shared/heroMastery';
import { getHeroRole, type HeroRole } from '../../shared/heroRoles';
import {
  CHARACTER_MASTERY_CATALOG,
  CharacterMasteryZoneModal,
  resolveFormUpgradeCost,
  type RosterTransformationFormEntry,
} from './CharacterMasteryZoneModal';

const PetSanctuaryModal = lazyWithRetry(() =>
  import('./PetSanctuaryModal').then((m) => ({ default: m.PetSanctuaryModal }))
);
const RankedArenaScreen = lazyWithRetry(() =>
  import('./RankedArenaScreen').then((m) => ({ default: m.RankedArenaScreen }))
);
import type {
  AIDifficulty,
  CharacterId,
  GameMode,
  GraphicsQuality,
  StageId,
  TeamFormat,
  WeatherId,
} from '../game/types';

function CompanionPawIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="11" cy="4" r="2" />
      <circle cx="18" cy="8" r="2" />
      <circle cx="20" cy="16" r="2" />
      <circle cx="4" cy="8" r="2" />
      <path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z" />
    </svg>
  );
}

const CURATED_LUFFY_ROSTER_FORMS: readonly RosterTransformationFormEntry[] =
  LUFFY_ROSTER_FORM_CARDS.map((card) => ({
    id: card.formId,
    baseId: card.baseFighterId,
    formPortraitId: card.formId,
    formTierIndex: card.formTierIndex,
    subMode: card.subMode,
    requiredAwakenTier: card.requiredUnlockedAwakenTier,
    tier: card.tier,
    displayNameVi: card.displayNameVi,
    displayNameEn: card.displayNameEn,
    formSubtitleVi: card.formSubtitleVi,
    formSubtitleEn: card.formSubtitleEn,
    accentHex: card.accentColor,
    fallbackUpgradeGold: card.upgradeGoldCost,
    fallbackUpgradeKC: card.upgradeDiamondCost,
  }));

type HubScreenId = 'LOBBY_3D' | 'FIGHTERS' | 'RANKED' | 'MODES';
type RosterEraFilter = 'ALL_ERAS' | 'PRE_TS' | 'POST_TS';

const PRE_TS_HERO_IDS: ReadonlySet<string> = new Set([
  'luffy',
  'zoro_pre_ts',
  'sanji_pre_ts',
  'nami_pre_ts',
  'usopp_sogeking',
  'chopper_pre_ts',
  'robin_pre_ts',
  'franky_pre_ts',
  'brook_pre_ts',
  'enel_god',
  'magellan_venom',
  'ace_flame',
  'smoker_white',
]);

const POST_TS_FORM_ID_OVERRIDES: ReadonlySet<string> = new Set([
  'luffy_gear4_boundman',
  'luffy_gear4_snakeman',
  'luffy_gear5',
]);

const STAGE_DOT_COLORS: Record<string, string> = {
  onigashima: '#c084fc',
  marineford: '#f97316',
  dressrosa: '#fbbf24',
  shibuya_neo: '#22d3ee',
  grandline: '#38bdf8',
  enies_lobby: '#38bdf8',
  egghead_island: '#f472b6',
  elbaf_yggdrasil: '#a3e635',
  skypiea_shandora: '#facc15',
  impel_down: '#ef4444',
  whole_cake_mirror: '#e879f9',
};

const LOBBY_STAGE_LIST: readonly StageId[] = Array.from(
  new Set<StageId>([...STAGE_ORDER, 'elbaf_yggdrasil', 'skypiea_shandora'])
);

const LOBBY_STAGE_VISUAL_META: Record<
  StageId,
  {
    arcPillVi: string;
    arcPillEn: string;
    subtitleEn: string;
    artworkPath: string;
    gradient: string;
  }
> = {
  onigashima: {
    arcPillVi: 'Wano · Đảo Quỷ',
    arcPillEn: 'Wano · Skull Dome',
    subtitleEn: 'Full Blood Moon · Giant Skull Dome & Haki Storm',
    artworkPath: '/assets/maps/map_onigashima.jpg',
    gradient: 'from-purple-950 via-fuchsia-900/80 to-slate-950',
  },
  marineford: {
    arcPillVi: 'Tổng Bộ Hải Quân',
    arcPillEn: 'Navy HQ Plaza',
    subtitleEn: 'Blazing Sunset · Naval Cannons & Frozen Tsunami',
    artworkPath: '/assets/maps/map_marineford.jpg',
    gradient: 'from-orange-950 via-red-900/80 to-slate-950',
  },
  enies_lobby: {
    arcPillVi: 'Tháp Tư Pháp',
    arcPillEn: 'Judicial Island',
    subtitleEn: 'Gates of Justice · Eternal Sun & Bottomless Falls',
    artworkPath: '/assets/maps/map_enies_lobby.jpg',
    gradient: 'from-sky-950 via-blue-900/80 to-slate-950',
  },
  egghead_island: {
    arcPillVi: 'Đảo Tương Lai',
    arcPillEn: 'Future Labophase',
    subtitleEn: 'Cloud Labophase · Vegapunk Dome & Neon Holograms',
    artworkPath: '/assets/maps/map_egghead_island.jpg',
    gradient: 'from-pink-950 via-cyan-900/80 to-slate-950',
  },
  elbaf_yggdrasil: {
    arcPillVi: 'Đại Thụ Yggdrasil',
    arcPillEn: 'Warland Elbaf',
    subtitleEn: 'World Tree Yggdrasil · Bifröst Aurora & Giant Blade',
    artworkPath: '/assets/maps/map_elbaf_yggdrasil.jpg',
    gradient: 'from-lime-950 via-emerald-900/80 to-slate-950',
  },
  skypiea_shandora: {
    arcPillVi: 'Đảo Trời · Shandora',
    arcPillEn: 'Sky Island · Shandora',
    subtitleEn: 'White Sea of Clouds · Giant Jack & Golden Bell',
    artworkPath: '/assets/maps/map_skypiea_shandora.jpg',
    gradient: 'from-yellow-950 via-amber-800/80 to-sky-950',
  },
  impel_down: {
    arcPillVi: 'Đại Ngục Ngầm',
    arcPillEn: 'Undersea Prison',
    subtitleEn: 'Crimson Blazing Hell · Seastone Chains & Venom',
    artworkPath: '/assets/maps/map_impel_down.jpg',
    gradient: 'from-red-950 via-rose-900/80 to-stone-950',
  },
  whole_cake_mirror: {
    arcPillVi: 'Thế Giới Gương',
    arcPillEn: 'Mirror World',
    subtitleEn: 'Brûlée Mirror Dimension · Katakuri vs Luffy Stage',
    artworkPath: '/assets/maps/map_whole_cake_mirror.jpg',
    gradient: 'from-fuchsia-950 via-purple-900/80 to-indigo-950',
  },
  dressrosa: {
    arcPillVi: 'Đấu Trường Corrida',
    arcPillEn: 'Corrida Colosseum',
    subtitleEn: 'Mediterranean Sun · Colosseum Ring & Fighting Fish',
    artworkPath: '/assets/maps/map_dressrosa.jpg',
    gradient: 'from-amber-950 via-orange-900/80 to-stone-950',
  },
  grandline: {
    arcPillVi: 'Biển Khơi · Đảo Đá',
    arcPillEn: 'Grand Line Reef',
    subtitleEn: 'Azure Ocean Reef · Pirate Ship & Coastal Falls',
    artworkPath: '/assets/maps/map_grandline.jpg',
    gradient: 'from-cyan-950 via-teal-900/80 to-slate-950',
  },
  shibuya_neo: {
    arcPillVi: 'Jump Force · Neon',
    arcPillEn: 'Neo-Tokyo Nexus',
    subtitleEn: 'Night Crossing · Neon Billboards & Dimensional Rift',
    artworkPath: '/assets/maps/map_shibuya_neo.jpg',
    gradient: 'from-cyan-950 via-indigo-900/80 to-slate-950',
  },
};

function getLobbyPingStyle(pingMs: number): {
  textClass: string;
  pillClass: string;
  dotClass: string;
} {
  const normalized = Number.isFinite(pingMs) ? Math.max(0, Math.round(pingMs)) : 0;
  if (normalized <= 35) {
    return {
      textClass: 'text-emerald-400',
      pillClass: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-400',
      dotClass: 'bg-emerald-400',
    };
  }
  if (normalized <= 85) {
    return {
      textClass: 'text-amber-300',
      pillClass: 'border-amber-400/40 bg-amber-500/10 text-amber-300',
      dotClass: 'bg-amber-300',
    };
  }
  return {
    textClass: 'text-rose-400',
    pillClass: 'border-rose-400/45 bg-rose-500/10 text-rose-400',
    dotClass: 'bg-rose-400',
  };
}

let heroShowcaseModalPrefetched = false;

interface ArmoryBaseHeroCardProps {
  charId: CharacterId;
  displayName: string;
  tierLabel: string;
  accentColor: string;
  formsCount: number;
  goldPrice: number;
  diamondPrice: number;
  isEn: boolean;
  isUnlocked: boolean;
  isWeeklyFree: boolean;
  p1Role: number;
  isP2Selected: boolean;
  teamFormat: TeamFormat;
  pickingSide: 1 | 2;
  isFocused: boolean;
  isSlotSelected: boolean;
  masteryPoints: number;
  onFocus: (id: CharacterId) => void;
  onSelect: (id: CharacterId) => void;
  onDoubleActivate: (id: CharacterId) => void;
}

const ArmoryBaseHeroCard = memo(function ArmoryBaseHeroCard({
  charId,
  displayName,
  tierLabel,
  accentColor,
  formsCount,
  goldPrice,
  diamondPrice,
  isEn,
  isUnlocked,
  isWeeklyFree,
  p1Role,
  isP2Selected,
  teamFormat,
  pickingSide,
  isFocused,
  isSlotSelected,
  masteryPoints,
  onFocus,
  onSelect,
  onDoubleActivate,
}: ArmoryBaseHeroCardProps) {
  const canSelect = pickingSide === 2 || isUnlocked;
  return (
    <div
      role="button"
      tabIndex={0}
      data-char-p1={pickingSide === 1 ? charId : undefined}
      data-char-p2={pickingSide === 2 ? charId : undefined}
      style={{
        contentVisibility: 'auto',
        containIntrinsicSize: '180px 240px',
        contain: 'layout style paint',
      }}
      onClick={() => onFocus(charId)}
      onDoubleClick={() => onDoubleActivate(charId)}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onFocus(charId);
        }
      }}
      className={`group relative flex flex-col w-full overflow-hidden rounded-xl border-2 bg-[#0b1326] text-left transition-colors duration-100 cursor-pointer ${
        isFocused
          ? 'border-amber-400 ring-2 ring-amber-300/70 shadow-xl'
          : isSlotSelected
            ? 'border-emerald-400/85'
            : p1Role !== -1
              ? 'border-red-500/80'
              : isP2Selected
                ? 'border-sky-400/80'
                : 'border-slate-800 hover:border-slate-600'
      }`}
    >
      <div className="relative w-full aspect-[4/5] overflow-hidden shrink-0">
        <CharacterPortrait
          id={charId}
          alt={`${displayName} anime portrait`}
          className="absolute inset-0 w-full h-full"
          imgClassName="w-full h-full object-cover object-[50%_18%]"
        />

        <div className="inset-x-0 top-0 absolute flex items-center justify-between px-2 py-1.5 bg-gradient-to-b from-black/80 via-black/25 to-transparent text-[10px] font-bold">
          <span
            className="px-1.5 py-0.5 rounded-md text-[10px] font-black tracking-wider border border-white/15 bg-black/75 shadow"
            style={{ color: accentColor }}
          >
            {tierLabel}
          </span>
          {isWeeklyFree ? (
            <span className="px-1.5 py-0.5 rounded bg-black/80 text-emerald-300 text-[9.5px] truncate max-w-[96px]">
              {isEn ? 'Weekly Free' : 'Xoay Tua Tuần'}
            </span>
          ) : p1Role === 0 ? (
            <span className="px-1.5 py-0.5 rounded bg-black/80 text-red-300 text-[9.5px]">
              {isEn ? 'P1 Lead' : 'P1 Chính'}
            </span>
          ) : p1Role > 0 && teamFormat === '3v3' ? (
            <span className="px-1.5 py-0.5 rounded bg-black/80 text-amber-200 text-[9.5px]">
              {isEn ? `Assist ${p1Role}` : `Hỗ Trợ ${p1Role}`}
            </span>
          ) : isP2Selected ? (
            <span className="px-1.5 py-0.5 rounded bg-black/80 text-sky-300 text-[9.5px]">
              P2 / AI
            </span>
          ) : !isUnlocked ? (
            <span className="rounded-md bg-black/80 p-1 text-amber-300 border border-amber-400/25">
              <Lock className="w-3 h-3" />
            </span>
          ) : null}
        </div>
        <RoleBadge role={getHeroRole(charId)} isEn={isEn} className="absolute left-2 bottom-2" />
        {masteryPoints > 0 && <MasteryBadge points={masteryPoints} px={52} isEn={isEn} className="!absolute right-1 bottom-0.5" />}
      </div>

      {/* Dedicated opaque footer below portrait: zero overlap on artwork or price */}
      <div className="flex flex-col gap-1.5 bg-[#0b1326] border-t border-white/10 px-2.5 py-2 min-w-0">
        <div className="min-w-0">
          <div className="font-display text-xs sm:text-sm font-black text-white leading-tight truncate">
            {displayName}
          </div>
          <div className="text-[10.5px] text-slate-300 truncate mt-0.5 [word-spacing:normal]">
            {isUnlocked
              ? isEn
                ? `✓ Owned · ${formsCount} Forms`
                : `✓ Đã sở hữu · ${formsCount} Dạng`
              : isEn
                ? `${goldPrice.toLocaleString('en-US')} Gold / ${diamondPrice.toLocaleString('en-US')} Gems`
                : `${goldPrice.toLocaleString('en-US')} Vàng / ${diamondPrice.toLocaleString('en-US')} KC`}
          </div>
        </div>

        {isFocused && (
          <div className="pt-0.5" onClick={(e) => e.stopPropagation()}>
            {isSlotSelected ? (
              <div className="w-full inline-flex items-center justify-center gap-1 rounded-md border border-emerald-400/60 bg-emerald-950/90 px-2 py-1 text-[11px] font-black text-emerald-300">
                <Check className="w-3 h-3 shrink-0" />
                <span>{isEn ? 'Selected' : 'Đang Chọn'}</span>
              </div>
            ) : canSelect ? (
              <button
                type="button"
                data-testid={`armory-card-select-${charId}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect(charId);
                }}
                className="w-full inline-flex items-center justify-center gap-1 rounded-md bg-emerald-500 hover:bg-emerald-400 px-2 py-1 text-[11px] font-black text-stone-950 shadow cursor-pointer"
              >
                <Check className="w-3 h-3 shrink-0" />
                <span>
                  {isWeeklyFree && pickingSide === 1
                    ? isEn
                      ? 'Select (Free)'
                      : 'Chọn (Tuần)'
                    : isEn
                      ? 'Select'
                      : 'Chọn'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled
                data-testid={`armory-card-locked-${charId}`}
                onClick={(e) => e.stopPropagation()}
                className="w-full inline-flex items-center justify-center gap-1 rounded-md border border-slate-600 bg-slate-900/95 px-2 py-1 text-[11px] font-bold text-slate-400 opacity-80 cursor-not-allowed"
              >
                <Lock className="w-3 h-3 shrink-0" />
                <span>{isEn ? 'Locked' : 'Đã Khóa'}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

interface ArmoryFormHeroCardProps {
  fm: RosterTransformationFormEntry;
  isEn: boolean;
  isBaseOwned: boolean;
  isFormUnlocked: boolean;
  unlockedMaxAwakenTier: number;
  upgradeGold: number;
  upgradeDiamonds: number;
  onInspectForm: (
    baseId: FighterId,
    formTierIndex: number,
    subMode: RosterTransformationFormEntry['subMode']
  ) => void;
}

const ArmoryFormHeroCard = memo(function ArmoryFormHeroCard({
  fm,
  isEn,
  isBaseOwned,
  isFormUnlocked,
  unlockedMaxAwakenTier,
  upgradeGold,
  upgradeDiamonds,
  onInspectForm,
}: ArmoryFormHeroCardProps) {
  return (
    <button
      type="button"
      data-testid={`roster-form-card-${fm.id}`}
      data-form-card={fm.id}
      style={{
        contentVisibility: 'auto',
        containIntrinsicSize: '180px 240px',
        contain: 'layout style paint',
      }}
      onClick={() => onInspectForm(fm.baseId, fm.formTierIndex, fm.subMode ?? 'boundman')}
      className={`group relative flex flex-col w-full overflow-hidden rounded-xl border-2 bg-[#0b1326] text-left transition-colors duration-100 cursor-pointer ${
        isFormUnlocked
          ? 'border-emerald-400/75 hover:border-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.2)]'
          : isBaseOwned
            ? 'border-amber-400/70 hover:border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.2)]'
            : 'border-amber-500/45 hover:border-amber-300/80'
      }`}
    >
      <div className="relative w-full aspect-[4/5] overflow-hidden shrink-0">
        <CharacterPortrait
          id={fm.baseId}
          formId={fm.formPortraitId}
          isGear5={fm.id === 'luffy_gear5'}
          alt={isEn ? fm.displayNameEn : fm.displayNameVi}
          className="absolute inset-0 w-full h-full"
          imgClassName="w-full h-full object-cover object-[50%_15%]"
        />

        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            background: `radial-gradient(circle at 50% 15%, ${fm.accentHex}55 0%, transparent 65%)`,
          }}
        />

        <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-1 px-2 py-1.5 bg-gradient-to-b from-black/85 via-black/35 to-transparent">
          <span
            className="px-2 py-0.5 rounded-md text-[10px] font-black tracking-wider border border-white/20 bg-black/75 shadow"
            style={{ color: fm.accentHex }}
          >
            {isEn ? `Tier ${fm.tier}` : `Hạng ${fm.tier}`}
          </span>
          {!isFormUnlocked && (
            <span className="rounded-md bg-black/75 p-1 text-amber-300 border border-amber-400/25">
              <Lock className="w-3 h-3" />
            </span>
          )}
        </div>
      </div>

      {/* Dedicated opaque footer below portrait */}
      <div className="bg-[#0b1326] border-t border-white/10 px-2.5 py-2 space-y-0.5 min-w-0">
        <div className="text-[9px] font-black tracking-wide text-amber-300/95 truncate">
          {isEn ? 'AWAKENED FORM · LUFFY TS' : 'DẠNG THỨC TỈNH · LUFFY TS'}
        </div>
        <div className="font-display text-xs sm:text-sm font-black text-white leading-tight truncate">
          {isEn ? fm.displayNameEn : fm.displayNameVi}
        </div>

        {!isBaseOwned ? (
          <div className="text-[10.5px] font-semibold text-amber-200/95 truncate">
            {upgradeGold.toLocaleString('en-US')} {isEn ? 'Gold' : 'Vàng'} / {upgradeDiamonds}{' '}
            {isEn ? 'Gems' : 'KC'}
          </div>
        ) : unlockedMaxAwakenTier < fm.requiredAwakenTier ? (
          <div className="text-[10.5px] font-bold text-amber-300 truncate">
            {isEn ? 'Upgrade:' : 'Nâng cấp:'} {upgradeGold.toLocaleString('en-US')}{' '}
            {isEn ? 'Gold' : 'Vàng'} / {upgradeDiamonds} {isEn ? 'Gems' : 'KC'}
          </div>
        ) : (
          <div className="text-[10.5px] font-bold text-emerald-300 truncate">
            {isEn ? '✓ Form Unlocked · View 3D' : '✓ Đã mở dạng · Xem 3D'}
          </div>
        )}
      </div>
    </button>
  );
});

interface TitleScreenProps {
  p1Id: CharacterId;
  p2Id: CharacterId;
  p1SquadIds: [CharacterId, CharacterId, CharacterId];
  p2SquadIds: [CharacterId, CharacterId, CharacterId];
  mode: GameMode;
  teamFormat: TeamFormat;
  difficulty: AIDifficulty;
  stage: StageId;
  weather: WeatherId;
  graphicsQuality: GraphicsQuality;
  customVrmLoaded: boolean;
  customVrmName: string | null;
  isRecordingVideo: boolean;
  muted: boolean;
  profile: ClientUserProfile | null;
  rtState: RealtimeStateSnapshot;
  activeLiveOpsModal: ActiveLiveOpsModal;
  onSelectSquadMember: (slot: 1 | 2, roleIdx: 0 | 1 | 2, id: CharacterId) => void;
  onSetMode: (mode: GameMode) => void;
  onSetTeamFormat: (fmt: TeamFormat) => void;
  onSetDifficulty: (diff: AIDifficulty) => void;
  onSetStage: (stage: StageId) => void;
  onSetWeather: (weather: WeatherId) => void;
  onSetGraphicsQuality: (quality: GraphicsQuality) => void;
  onUploadVrm: (file: File) => void;
  onClearVrm: () => void;
  onStart: (opts?: {
    teamSize?: 1 | 2 | 3;
    offlineKind?: 'solo_ai' | 'local_pvp' | 'arcade' | 'survival' | 'training';
    bypassDraft?: boolean;
    initialP1FighterId?: CharacterId;
  }) => void;
  onStartMobaBotDemo?: (mapTheme?: MobaMapThemeId) => void;
  onStartRelayMode?: (opts: {
    kind:
      | 'solo_3v3_bot'
      | 'team_relay_bot'
      | 'online_solo_3v3'
      | 'online_team_room'
      | 'online_team_autofill';
    p1SquadIds: [CharacterId, CharacterId, CharacterId];
    stage?: StageId;
  }) => void;
  onOpenMoveList: () => void;
  onOpenSettings?: () => void;
  onZoomLobby?: (delta: number) => void;
  onToggleMute: () => void;
  onToggleVideoRecord: () => void;
  onTestShowcaseAwaken: () => void;
  onOpenLiveOps: (modal: ActiveLiveOpsModal, tab?: QuestTabId) => void;
  onOpenWantedPoster: () => void;
  onOpenModelStudio?: () => void;
  onInspectHero: (id: FighterId) => void;
  onLinkGoogle: () => void;
  onOpenAuth?: () => void;
  onRequireAuth?: (reasonVi: string, reasonEn: string, afterLogin: () => void) => void;
  onOpenFriendsHub?: (mode?: 'FRIENDS' | 'MY_PROFILE') => void;
  onOpenLandingPage?: () => void;
  onOpenFeatureTour?: () => void;
  onJoinOnlineQueue: (mode: OnlineQueueMode) => void;
  onCreatePrivateRoom: (mode: OnlineQueueMode) => void;
  onJoinPrivateRoom: (code: string) => void;
  onHubScreenChange?: (screen: HubScreenId) => void;
  isOccluded?: boolean;
}

export const TitleScreen = memo(function TitleScreen({
  p1Id,
  p2Id,
  p1SquadIds,
  p2SquadIds,
  mode,
  teamFormat,
  difficulty,
  stage,
  weather,
  graphicsQuality,
  customVrmLoaded,
  customVrmName,
  isRecordingVideo,
  muted,
  profile,
  rtState,
  activeLiveOpsModal,
  onSelectSquadMember,
  onSetMode,
  onSetTeamFormat,
  onSetDifficulty,
  onSetStage,
  onSetWeather,
  onSetGraphicsQuality,
  onUploadVrm,
  onClearVrm,
  onStart,
  onStartMobaBotDemo,
  onStartRelayMode,
  onOpenMoveList,
  onOpenSettings,
  onZoomLobby,
  onToggleMute,
  onToggleVideoRecord,
  onTestShowcaseAwaken,
  onOpenLiveOps,
  onOpenWantedPoster,
  onInspectHero,
  onLinkGoogle,
  onOpenAuth,
  onRequireAuth,
  onOpenFriendsHub,
  onOpenLandingPage,
  onOpenFeatureTour,
  onJoinOnlineQueue,
  onCreatePrivateRoom,
  onJoinPrivateRoom,
  onHubScreenChange,
  isOccluded = false,
}: TitleScreenProps) {
  const isOccludedRef = useRef(isOccluded);
  isOccludedRef.current = isOccluded;
  const { lang, setLang, isEn, t, stageLabel } = useI18n();
  const [hubScreen, setHubScreen] = useState<HubScreenId>('LOBBY_3D');
  useEffect(() => {
    onHubScreenChange?.(hubScreen);
  }, [hubScreen, onHubScreenChange]);
  const [pickingSide, setPickingSide] = useState<1 | 2>(1);
  const [pickingRoleIdx, setPickingRoleIdx] = useState<0 | 1 | 2>(0);
  const [focusedArmoryId, setFocusedArmoryId] = useState<CharacterId>(p1Id);
  useEffect(() => {
    if (hubScreen !== 'FIGHTERS') return;
    const slotHero =
      pickingSide === 1 ? p1SquadIds[pickingRoleIdx] : p2SquadIds[pickingRoleIdx];
    if (slotHero) {
      setFocusedArmoryId(slotHero);
    }
  }, [hubScreen, pickingSide, pickingRoleIdx, p1SquadIds, p2SquadIds]);

  useEffect(() => {
    if (hubScreen !== 'FIGHTERS' || heroShowcaseModalPrefetched) return;
    const prefetch = () => {
      heroShowcaseModalPrefetched = true;
      void import('./HeroShowcaseModal').catch(() => {
        heroShowcaseModalPrefetched = false;
      });
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const idleId = w.requestIdleCallback(prefetch, { timeout: 2500 });
      return () => w.cancelIdleCallback?.(idleId);
    }
    const timer = window.setTimeout(prefetch, 600);
    return () => window.clearTimeout(timer);
  }, [hubScreen]);
  const [tierFilter, setTierFilter] = useState<ExcitementTier | 'ALL'>('ALL');
  const [eraFilter, setEraFilter] = useState<RosterEraFilter>('ALL_ERAS');
  const [roleFilter, setRoleFilter] = useState<HeroRole | 'ALL'>('ALL');
  const [ownFilter, setOwnFilter] = useState<OwnFilter>('ALL');
  const heroMastery = (profile as { heroMastery?: Record<string, HeroMasteryRecord> } | null)?.heroMastery;
  const [petModalOpen, setPetModalOpen] = useState(false);
  const [shipModalOpen, setShipModalOpen] = useState(false);
  const [petBusy, setPetBusy] = useState(false);
  const [petToast, setPetToast] = useState<{ message: string; isError: boolean } | null>(null);
  const petToastTimerRef = useRef<number | null>(null);
  const [masteryModalOpen, setMasteryModalOpen] = useState(false);
  const [masteryInitialHero, setMasteryInitialHero] = useState<FighterId>('luffy');
  const [accountProgressionOpen, setAccountProgressionOpen] = useState(false);
  const [accountProgressionTab, setAccountProgressionTab] =
    useState<AccountProgressionTabId>('LEVELS');
  const [mapPickerOpen, setMapPickerOpen] = useState(false);
  const [selectedMobaMapTheme, setSelectedMobaMapTheme] = useState<MobaMapThemeId>('grandline_classic');
  const [failedMapThumbs, setFailedMapThumbs] = useState<Record<string, boolean>>({});
  const [zenHidden, setZenHidden] = useState(false);
  const touch = useTouchScreen();
  const wide = useWideScreen() && !touch;
  const phone = !wide;
  const [phoneDetail, setPhoneDetail] = useState(false);
  const [heroSearch, setHeroSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const clearPhoneFilters = () => {
    setHeroSearch('');
    setRoleFilter('ALL');
    setOwnFilter('ALL');
    setTierFilter('ALL');
    setEraFilter('ALL_ERAS');
  };
  useEffect(() => {
    setMenuOpen(false);
    setPhoneDetail(false);
    setFiltersOpen(false);
  }, [hubScreen, phone]);
  const [dragOver, setDragOver] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [modesSquadScale, setModesSquadScale] = useState<'1v1' | '2v2' | '3v3'>(() =>
    teamFormat === '3v3' ? '3v3' : '1v1'
  );
  const [offlinePreset, setOfflinePreset] = useState<'VS_AI' | 'ARCADE' | 'SURVIVAL'>('VS_AI');
  const [privateCreateMode, setPrivateCreateMode] = useState<OnlineQueueMode>('RANKED_1V1');
  const [subTourScope, setSubTourScope] = useState<OnboardingTourScope | null>(null);
  useEffect(() => {
    if (activeLiveOpsModal || phone) return;
    if (hubScreen === 'MODES' && shouldAutoTriggerFirstIpGuide('MODES')) {
      const t = window.setTimeout(() => setSubTourScope('MODES'), 220);
      return () => window.clearTimeout(t);
    }
    if (hubScreen === 'FIGHTERS' && shouldAutoTriggerFirstIpGuide('FIGHTERS')) {
      const t = window.setTimeout(() => setSubTourScope('FIGHTERS'), 220);
      return () => window.clearTimeout(t);
    }
  }, [hubScreen, activeLiveOpsModal, phone]);
  const [loggingOut, setLoggingOut] = useState(false);
  const [modesCategory, setModesCategory] = useState<ModesCategoryFilterId>('ALL');
  const [urfFormat, setUrfFormat] = useState<'1v1' | '3v3'>('1v1');
  const [urfOpponentMode, setUrfOpponentMode] = useState<'1p_ai' | '2p_local'>('1p_ai');
  const [urfStage, setUrfStage] = useState<StageId>('onigashima');
  const [rouletteRoll, setRouletteRoll] = useState<MysteryRoulette3v3Roll>(() =>
    rollMysteryAllRandom3v3()
  );
  const [storyProgress, setStoryProgress] = useState<StorySagaProgressState>(() =>
    loadStorySagaProgress()
  );
  const vrmInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const syncSaga = () => {
      setStoryProgress(loadStorySagaProgress());
    };
    const handleStorage = (ev: StorageEvent) => {
      if (!ev.key || ev.key === STORY_SAGA_STORAGE_KEY) {
        syncSaga();
      }
    };
    window.addEventListener(STORY_SAGA_UPDATED_EVENT, syncSaga);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(STORY_SAGA_UPDATED_EVENT, syncSaga);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  useEffect(() => {
    if (!mapPickerOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (isOccludedRef.current) return;
      if (e.key === 'Escape' || e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setMapPickerOpen(false);
      }
    };
    window.addEventListener('keydown', handleEscape, true);
    return () => window.removeEventListener('keydown', handleEscape, true);
  }, [mapPickerOpen]);

  useEffect(() => {
    if (teamFormat === '1v1' && modesSquadScale !== '1v1') {
      setModesSquadScale('1v1');
    } else if (teamFormat === '3v3' && modesSquadScale === '1v1') {
      setModesSquadScale('3v3');
    }
  }, [teamFormat]);

  const characters = useMemo(() => getCharactersData().characters, []);
  const charactersById = useMemo(() => {
    const map = new Map<CharacterId, (typeof characters)[number]>();
    for (const c of characters) {
      map.set(c.id, c);
    }
    return map;
  }, [characters]);
  const p1Spec = charactersById.get(p1Id) ?? characters[0];
  const p2Spec = charactersById.get(p2Id) ?? characters[1] ?? characters[0];
  const p1Catalog = FIGHTER_CATALOG[p1Id];
  const p1DisplayName = getLocalizedFighterName(p1Id, lang);
  const p2DisplayName = getLocalizedFighterName(p2Id, lang);
  const p1DisplayEpithet = getLocalizedFighterEpithet(p1Id, lang);
  const rankMeta = getBountyTierMeta(profile?.rankTier ?? 'ROOKIE');

  const playableSet = useMemo(
    () =>
      new Set<CharacterId>([
        'luffy',
        ...(profile?.ownedFighters ?? []),
        ...(profile?.weeklyFreeFighters ?? []),
      ]),
    [profile?.ownedFighters, profile?.weeklyFreeFighters]
  );

  const permanentlyOwnedSet = useMemo(
    () => new Set<FighterId>(['luffy', ...(profile?.ownedFighters ?? [])]),
    [profile?.ownedFighters]
  );

  const rawProfileMastery =
    (profile as (ClientUserProfile & { masteryLevels?: Record<string, number> }) | null)
      ?.masteryLevels ?? {};

  const ownedPets = profile?.ownedPets ?? [];
  const equippedPetId = profile?.equippedPetId ?? null;
  const petLevels = profile?.petLevels ?? {};
  const equippedPetMeta = getPetById(equippedPetId);
  const equippedPetLevel = equippedPetId ? clampPetLevel(petLevels[equippedPetId] ?? 1) : 1;

  const shipState = useMemo(() => resolveProfileShipState(profile), [profile]);
  const equippedShipEntry = SHIPS_CATALOG[shipState.equippedShipId];
  const equippedShipDisplayName = getLocalizedShipName(
    equippedShipEntry.id,
    equippedShipEntry.name,
    lang
  );
  const equippedShipDisplayRoleBadge = getLocalizedShipRoleBadge(
    equippedShipEntry.id,
    equippedShipEntry.activeCannon.roleBadgeVi,
    lang
  );
  const equippedShipLevel = shipState.shipLevels[shipState.equippedShipId] ?? 1;
  const isAdminAccount = (profile as ProfileWithShips | null)?.isAdmin === true;

  const resolvedVipLevel = useMemo(() => {
    if (!profile) return 0;
    const rawExplicit = (profile as ClientUserProfile & { vipLevel?: unknown }).vipLevel;
    if (typeof rawExplicit === 'number' && Number.isFinite(rawExplicit)) {
      return Math.max(0, Math.min(12, Math.floor(rawExplicit)));
    }
    const status = resolvePlayerVipStatus({
      vipActive: profile.vipActive,
      vipExpiresAtMs: profile.vipExpiresAtMs,
      isPremiumPass: profile.isPremiumPass,
      firstTopUpPackagesUsed: profile.firstTopUpPackagesUsed,
      ownedSkins: profile.ownedSkins,
      ownedFighters: profile.ownedFighters,
    });
    const lv = profile.vipActive ? Math.max(1, status.vipLevel) : status.vipLevel;
    return Math.max(0, Math.min(12, Math.floor(lv)));
  }, [profile]);
  const vipTierMeta = useMemo(
    () => getVipTierMeta(Math.max(1, resolvedVipLevel)),
    [resolvedVipLevel]
  );

  const accountProgression = useMemo(
    () =>
      resolveAccountProgressionSummary(
        profile as ProfileWithAccountProgression | null,
        storyProgress.clearedChapters
      ),
    [profile, storyProgress.clearedChapters]
  );

  const isSignedInNow = Boolean(profile && !profile.isGuest);

  const guardGuestFeature = (reasonVi: string, reasonEn: string, action: () => void) => {
    if (isSignedInNow) {
      action();
      return;
    }
    if (onRequireAuth) {
      onRequireAuth(reasonVi, reasonEn, action);
    } else {
      (onOpenAuth ?? onLinkGoogle)();
    }
  };

  useEffect(() => {
    if (!isSignedInNow && (hubScreen === 'RANKED' || hubScreen === 'MODES')) {
      setHubScreen('LOBBY_3D');
    }
  }, [isSignedInNow, hubScreen]);

  const openAccountProgressionHub = (preferredTab?: AccountProgressionTabId) => {
    guardGuestFeature(
      'Đăng nhập Hải Tặc để xem Cấp Tài Khoản & Tiến Trình Tứ Hoàng!',
      'Sign in as a Pirate to view Account Level & Yonko Progression!',
      () => {
    onOpenLiveOps(null);
    if (preferredTab) {
      setAccountProgressionTab(preferredTab);
    } else if (accountProgression.claimableLevelMilestones.length > 0) {
      setAccountProgressionTab('LEVELS');
    } else if (accountProgression.claimableIslandIndices.length > 0) {
      setAccountProgressionTab('ISLANDS');
    } else if (accountProgression.claimableContractsCount > 0) {
      setAccountProgressionTab('CONTRACTS');
    } else {
      setAccountProgressionTab('LEVELS');
    }
    setAccountProgressionOpen(true);
      }
    );
  };

  const showPetToast = (message: string, isError = false) => {
    setPetToast({ message, isError });
    if (petToastTimerRef.current !== null) {
      window.clearTimeout(petToastTimerRef.current);
    }
    petToastTimerRef.current = window.setTimeout(() => {
      setPetToast(null);
      petToastTimerRef.current = null;
    }, 3800);
  };

  const handleUnlockPet = async (
    petId: PetId,
    method: 'GOLD' | 'DIAMONDS' | 'EVENT' | 'VIP'
  ) => {
    if (petBusy) return;
    setPetBusy(true);
    try {
      const res = await liveOpsClient.unlockPet(petId, method);
      const meta = getPetById(res.petId);
      const petDisplay = getLocalizedPetName(res.petId, meta?.nameVi ?? res.petId, lang);
      showPetToast(
        isEn
          ? `Unlocked companion: ${petDisplay}!`
          : `Đã chiêu mộ thành công linh vật: ${petDisplay}!`,
        false
      );
    } catch (err: unknown) {
      showPetToast(
        err instanceof Error
          ? getLocalizedServerNotice(err.message, lang)
          : isEn
            ? 'Unable to unlock pet right now. Check Gold / Diamonds / Event progress!'
            : 'Chưa đủ Vàng / Kim Cương / Điều kiện Sự Kiện để mở khóa linh vật này!',
        true
      );
    } finally {
      setPetBusy(false);
    }
  };

  const handleFeedPet = async (petId: PetId, currency: 'GOLD' | 'DIAMONDS') => {
    if (petBusy) return;
    setPetBusy(true);
    try {
      const res = await liveOpsClient.feedPet(petId, currency);
      const meta = getPetById(res.petId);
      const petDisplay = getLocalizedPetName(res.petId, meta?.nameVi ?? res.petId, lang);
      showPetToast(
        isEn
          ? `${petDisplay} leveled up to Lv.${res.newLevel}!`
          : `${petDisplay} đã tăng lên Cấp Thân Mật Lv.${res.newLevel}!`,
        false
      );
    } catch (err: unknown) {
      showPetToast(
        err instanceof Error
          ? getLocalizedServerNotice(err.message, lang)
          : isEn
            ? 'Not enough Gold / Diamonds to feed this companion!'
            : 'Không đủ Vàng / Kim Cương để cho thú cưng ăn lúc này!',
        true
      );
    } finally {
      setPetBusy(false);
    }
  };

  const handleEquipPet = async (petId: PetId | null) => {
    if (petBusy) return;
    setPetBusy(true);
    try {
      const res = await liveOpsClient.equipPet(petId);
      const meta = getPetById(res.equippedPetId);
      const equippedPetDisplay = res.equippedPetId
        ? getLocalizedPetName(res.equippedPetId, meta?.nameVi ?? res.equippedPetId, lang)
        : '';
      showPetToast(
        res.equippedPetId
          ? isEn
            ? `${equippedPetDisplay} is now following you in 3D!`
            : `Đã cho ${equippedPetDisplay} xuất chiến cùng chủ nhân!`
          : isEn
            ? 'Companion returned to the Sanctuary.'
            : 'Đã cho thú cưng nghỉ ngơi tại Vườn Linh Vật.',
        false
      );
    } catch (err: unknown) {
      showPetToast(
        err instanceof Error
          ? getLocalizedServerNotice(err.message, lang)
          : isEn
            ? 'Could not update equipped pet right now.'
            : 'Không thể đổi trạng thái xuất chiến thú cưng lúc này.',
        true
      );
    } finally {
      setPetBusy(false);
    }
  };

  const tierRankWeight: Record<ExcitementTier, number> = {
    'SSS+': 7,
    SSS: 6,
    SS: 5,
    S: 4,
    A: 3,
    B: 2,
    C: 1,
  };

  type UnifiedRosterGridItem =
    | { kind: 'BASE'; tier: ExcitementTier; char: (typeof characters)[number] }
    | { kind: 'FORM'; tier: ExcitementTier; form: RosterTransformationFormEntry };

  const rosterItemRole = (item: UnifiedRosterGridItem): HeroRole =>
    getHeroRole(item.kind === 'BASE' ? item.char.id : item.form.baseId);
  const isRosterItemPreTs = (item: UnifiedRosterGridItem): boolean => {
    if (item.kind === 'BASE') {
      return PRE_TS_HERO_IDS.has(String(item.char.id));
    }
    if (POST_TS_FORM_ID_OVERRIDES.has(item.form.id)) {
      return false;
    }
    return PRE_TS_HERO_IDS.has(String(item.form.baseId));
  };

  const cardTypeFilteredItems: UnifiedRosterGridItem[] = useMemo(
    () =>
      [
        ...characters.map(
          (c): UnifiedRosterGridItem => ({
            kind: 'BASE',
            tier: FIGHTER_CATALOG[c.id]?.tier ?? 'S',
            char: c,
          })
        ),
        ...CURATED_LUFFY_ROSTER_FORMS.map(
          (fm): UnifiedRosterGridItem => ({
            kind: 'FORM',
            tier: fm.tier,
            form: fm,
          })
        ),
      ].sort((a, b) => {
        const diff = tierRankWeight[b.tier] - tierRankWeight[a.tier];
        if (diff !== 0) return diff;
        if (a.kind !== b.kind) return a.kind === 'BASE' ? -1 : 1;
        return 0;
      }),
    [characters]
  );

  const roleCounts = useMemo(() => {
    const counts: Partial<Record<HeroRole, number>> = {};
    // the numbers count heroes; the extra cards of a hero's forms are not heroes
    for (const item of cardTypeFilteredItems) {
      if (item.kind !== 'BASE') continue;
      const role = rosterItemRole(item);
      counts[role] = (counts[role] ?? 0) + 1;
    }
    return counts;
  }, [cardTypeFilteredItems]);

  const roleItems = useMemo(
    () => (roleFilter === 'ALL' ? cardTypeFilteredItems : cardTypeFilteredItems.filter((item) => rosterItemRole(item) === roleFilter)),
    [cardTypeFilteredItems, roleFilter]
  );

  const eraCounts = useMemo(() => {
    let preTs = 0;
    let postTs = 0;
    for (const item of roleItems) {
      if (item.kind !== 'BASE') continue;
      if (isRosterItemPreTs(item)) preTs += 1;
      else postTs += 1;
    }
    return {
      ALL_ERAS: preTs + postTs,
      PRE_TS: preTs,
      POST_TS: postTs,
    } as Record<RosterEraFilter, number>;
  }, [roleItems]);

  const countByEra = (targetEra: RosterEraFilter): number => eraCounts[targetEra] ?? 0;

  const allModeFilteredItems: UnifiedRosterGridItem[] = useMemo(
    () =>
      eraFilter === 'ALL_ERAS'
        ? roleItems
        : roleItems.filter((item) =>
            eraFilter === 'PRE_TS' ? isRosterItemPreTs(item) : !isRosterItemPreTs(item)
          ),
    [roleItems, eraFilter]
  );

  const tierCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: 0 };
    for (const item of allModeFilteredItems) {
      if (item.kind !== 'BASE') continue;
      counts.ALL += 1;
      counts[item.tier] = (counts[item.tier] ?? 0) + 1;
    }
    return counts;
  }, [allModeFilteredItems]);

  const countByTier = (targetTier: ExcitementTier | 'ALL'): number => tierCounts[targetTier] ?? 0;

  const displayedRosterItems = useMemo(
    () =>
      tierFilter === 'ALL'
        ? allModeFilteredItems
        : allModeFilteredItems.filter((item) => item.tier === tierFilter),
    [allModeFilteredItems, tierFilter]
  );

  /** The same cards in groups: the heroes of the account, the ones lent this week, and those still to be opened. */
  const rosterShelves = useMemo(() => {
    const groups: Record<RosterShelfId, UnifiedRosterGridItem[]> = { MINE: [], LENT: [], LOCKED: [] };
    for (const item of displayedRosterItems) {
      if (item.kind === 'BASE') {
        const id = item.char.id;
        groups[permanentlyOwnedSet.has(id) ? 'MINE' : playableSet.has(id) ? 'LENT' : 'LOCKED'].push(item);
      } else {
        const { baseId, requiredAwakenTier } = item.form;
        const opened = profile?.loadouts?.[baseId]?.unlockedMaxAwakenTier ?? (baseId === 'luffy' ? 2 : 1);
        groups[permanentlyOwnedSet.has(baseId) && opened >= requiredAwakenTier ? 'MINE' : 'LOCKED'].push(item);
      }
    }
    return (['MINE', 'LENT', 'LOCKED'] as const)
      .filter((id) => ownFilter === 'ALL' || (ownFilter === 'MINE') === (id === 'MINE'))
      .map((id) => ({ id, items: groups[id] }))
      .filter((shelf) => shelf.items.length > 0);
  }, [displayedRosterItems, ownFilter, permanentlyOwnedSet, playableSet, profile?.loadouts]);

  const phoneCards = useMemo(() => {
    if (!phone || hubScreen !== 'FIGHTERS') return [];
    const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/đ/g, 'd');
    const q = fold(heroSearch.trim());
    return rosterShelves.flatMap(group => group.items.map(item => {
      const id = item.kind === 'BASE' ? item.char.id : item.form.baseId;
      const name = item.kind === 'BASE' ? getLocalizedFighterName(id, lang)
        : isEn ? item.form.displayNameEn : item.form.displayNameVi;
      return {item, id, name: isOriginalHeroEdition() && item.kind === 'FORM' ? sanitizeOriginalIpText(name, lang) : name};
    })).filter(({name,id}) => fold(name + ' ' + id).includes(q));
  }, [phone, hubScreen, heroSearch, rosterShelves, lang, isEn]);

  const openMasteryZone = (heroId?: FighterId) => {
    guardGuestFeature(
      'Đăng nhập Hải Tặc để nâng Tinh Luyện Trái Ác Quỷ, Haki & Bảng Ngọc!',
      'Sign in as a Pirate to upgrade Devil Fruit Mastery & Runes!',
      () => {
        setMasteryInitialHero(heroId ?? focusedArmoryId);
        setMasteryModalOpen(true);
      }
    );
  };

  const triggerInspectHeroForm = (
    baseId: FighterId,
    formTierIndex: number,
    subMode: RosterTransformationFormEntry['subMode'] = 'boundman'
  ) => {
    const detail = {
      fighterId: baseId,
      formTier: formTierIndex,
      subMode: subMode ?? 'boundman',
    };
    const winWithPending = window as Window & { __gldPendingInspectHeroForm?: unknown };
    winWithPending.__gldPendingInspectHeroForm = detail;
    window.dispatchEvent(new CustomEvent('gld:inspect-hero-form', { detail }));
    startTransition(() => onInspectHero(baseId));
  };

  const playableSetRef = useRef(playableSet);
  playableSetRef.current = playableSet;
  const pickingSideRef = useRef(pickingSide);
  pickingSideRef.current = pickingSide;
  const pickingRoleIdxRef = useRef(pickingRoleIdx);
  pickingRoleIdxRef.current = pickingRoleIdx;
  const onSelectSquadMemberRef = useRef(onSelectSquadMember);
  onSelectSquadMemberRef.current = onSelectSquadMember;
  const onInspectHeroRef = useRef(onInspectHero);
  onInspectHeroRef.current = onInspectHero;
  const triggerInspectHeroFormRef = useRef(triggerInspectHeroForm);
  triggerInspectHeroFormRef.current = triggerInspectHeroForm;

  const handleArmoryFocus = useCallback((id: CharacterId) => {
    setFocusedArmoryId(id);
  }, []);
  const handleArmorySelect = useCallback((id: CharacterId) => {
    setFocusedArmoryId(id);
    if (pickingSideRef.current === 1 && !playableSetRef.current.has(id)) {
      return;
    }
    onSelectSquadMemberRef.current(pickingSideRef.current, pickingRoleIdxRef.current, id);
  }, []);
  const handleArmoryDoubleActivate = useCallback((id: CharacterId) => {
    setFocusedArmoryId(id);
    if (pickingSideRef.current === 2 || playableSetRef.current.has(id)) {
      onSelectSquadMemberRef.current(pickingSideRef.current, pickingRoleIdxRef.current, id);
      return;
    }
    startTransition(() => onInspectHeroRef.current(id));
  }, []);
  const handleArmoryFormClick = useCallback(
    (
      baseId: FighterId,
      formTierIndex: number,
      subMode: RosterTransformationFormEntry['subMode'] = 'boundman'
    ) => {
      setFocusedArmoryId(baseId);
      triggerInspectHeroFormRef.current(baseId, formTierIndex, subMode);
    },
    []
  );

  useEffect(() => {
    const handleOpenPetSanctuary = () => {
      if (!profile || profile.isGuest) {
        onRequireAuth?.(
          'Đăng nhập Hải Tặc để mở Khu Thú Cưng Đồng Hành!',
          'Sign in to open Companion Pet Sanctuary!',
          () => {
            onOpenLiveOps(null);
            setPetModalOpen(true);
          }
        );
        return;
      }
      onOpenLiveOps(null);
      setPetModalOpen(true);
    };
    const handleOpenShipDock = () => {
      if (!profile || profile.isGuest) {
        onRequireAuth?.(
          'Đăng nhập Hải Tặc để mở Xưởng Chiến Hạm 3D!',
          'Sign in to open the 3D Flagship Dockyard!',
          () => {
            onOpenLiveOps(null);
            setShipModalOpen(true);
          }
        );
        return;
      }
      onOpenLiveOps(null);
      setShipModalOpen(true);
    };
    const handleOpenAccountProgression = (e: Event) => {
      const detail = (e as CustomEvent<{ tab?: AccountProgressionTabId }>).detail;
      onOpenLiveOps(null);
      if (detail?.tab) {
        setAccountProgressionTab(detail.tab);
      }
      setAccountProgressionOpen(true);
    };
    const handleSwitchHubScreen = (e: Event) => {
      const detail = (e as CustomEvent<{ screen?: HubScreenId }>).detail;
      if (detail?.screen) {
        onOpenLiveOps(null);
        setHubScreen(detail.screen);
      }
    };
    window.addEventListener('gld:open-pet-sanctuary', handleOpenPetSanctuary);
    window.addEventListener('gld:open-ship-dock', handleOpenShipDock);
    window.addEventListener(OPEN_ACCOUNT_PROGRESSION_EVENT, handleOpenAccountProgression);
    window.addEventListener('gld:switch-hub-screen', handleSwitchHubScreen);
    return () => {
      window.removeEventListener('gld:open-pet-sanctuary', handleOpenPetSanctuary);
      window.removeEventListener('gld:open-ship-dock', handleOpenShipDock);
      window.removeEventListener(OPEN_ACCOUNT_PROGRESSION_EVENT, handleOpenAccountProgression);
      window.removeEventListener('gld:switch-hub-screen', handleSwitchHubScreen);
      if (petToastTimerRef.current !== null) {
        window.clearTimeout(petToastTimerRef.current);
      }
    };
  }, [onOpenLiveOps, profile, onRequireAuth]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isOccludedRef.current) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.code === 'KeyH') {
        setZenHidden((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleDropVrm = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onUploadVrm(file);
    }
  };

  const switchScreen = (screen: HubScreenId) => {
    if (screen === 'RANKED') {
      guardGuestFeature(
        'Người mới chưa đăng nhập chỉ có thể Đấu Tập & Xem Tướng — Đăng nhập để mở Đấu Hạng!',
        'Unauthenticated guests can only inspect Fighters & use Training Lab — Sign in to enter Ranked!',
        () => {
          onOpenLiveOps(null);
          setHubScreen('RANKED');
        }
      );
      return;
    }
    if (screen === 'MODES') {
      guardGuestFeature(
        'Người mới chưa đăng nhập chỉ có thể Đấu Tập & Xem Tướng — Đăng nhập để vào Chế Độ Đấu!',
        'Unauthenticated guests can only inspect Fighters & use Training Lab — Sign in to unlock all Modes!',
        () => {
          onOpenLiveOps(null);
          setHubScreen('MODES');
        }
      );
      return;
    }
    onOpenLiveOps(null);
    setHubScreen(screen);
  };

  const handleTopBarLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await liveOpsClient.logoutToGuest();
      toast.success(isEn ? 'Signed out successfully!' : 'Đã đăng xuất tài khoản!');
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? getLocalizedServerNotice(err.message, lang)
          : isEn
            ? 'Could not sign out right now.'
            : 'Không thể đăng xuất lúc này.'
      );
    } finally {
      setLoggingOut(false);
    }
  };

  const getCharDisplayName = (fid: FighterId): string =>
    getLocalizedFighterName(fid, lang);

  const handleLaunchRaidBossSolo = (boss: RaidBossCatalogEntry) => {
    const isTeam = modesSquadScale !== '1v1';
    const resolvedSize: 1 | 2 | 3 =
      modesSquadScale === '2v2' ? 2 : modesSquadScale === '3v3' ? 3 : 1;
    onSetMode('1p_ai');
    onSetTeamFormat(isTeam ? '3v3' : '1v1');
    onSetDifficulty('yonko');
    onSetStage(boss.stage);
    onSetWeather(boss.weather);
    onSelectSquadMember(2, 0, boss.bossId);
    onSelectSquadMember(2, 1, boss.commanderSquadIds[1]);
    onSelectSquadMember(2, 2, boss.commanderSquadIds[2]);

    dispatchSpecialModeLaunch({
      specialMode: 'BOSS_RAID_SOLO',
      bossId: boss.bossId,
      bossFormId: boss.portraitFormId,
      stage: boss.stage,
      weather: boss.weather,
      gameMode: '1p_ai',
      teamFormat: isTeam ? '3v3' : '1v1',
      teamSize: resolvedSize,
      difficulty: 'yonko',
      p2SquadIds: boss.commanderSquadIds,
      bannerTitleVi: `SĂN BOSS: ${boss.nameVi.toUpperCase()}!`,
      bannerTitleEn: `BOSS RAID: ${boss.nameEn.toUpperCase()}!`,
      bannerSubtitleVi: `${boss.arenaLabelVi} · HẠ BOSS NHẬN ${boss.goldBadgeVi}`,
      bannerSubtitleEn: `${boss.arenaLabelEn} · DEFEAT BOSS FOR ${boss.goldBadgeEn}`,
      bannerAccentHex: boss.accentHex,
      bossModifiers: {
        bossHp: boss.raidHp,
        bossScaleMultiplier: boss.bossScaleMultiplier,
        bossStartFormTier: boss.bossStartFormTier,
        goldBonusPct: boss.goldBonusPct,
        roundDurationSec: 180,
      },
    });

    onStart({
      teamSize: resolvedSize,
      offlineKind: 'solo_ai',
      bypassDraft: true,
    });
  };

  const handleLaunchRaidBossCoop = (boss: RaidBossCatalogEntry) => {
    onSetStage(boss.stage);
    onSetWeather(boss.weather);
    onSelectSquadMember(2, 0, boss.bossId);
    dispatchSpecialModeLaunch({
      specialMode: 'BOSS_RAID_COOP',
      bossId: boss.bossId,
      bossFormId: boss.portraitFormId,
      stage: boss.stage,
      weather: boss.weather,
      bossModifiers: {
        bossHp: boss.raidHp,
        bossScaleMultiplier: boss.bossScaleMultiplier,
        bossStartFormTier: boss.bossStartFormTier,
        goldBonusPct: boss.goldBonusPct,
        roundDurationSec: 180,
      },
    });
    onJoinOnlineQueue('COOP_BOSS_RAID');
  };

  const handleLaunchUrfHyperHaki = () => {
    const rivalLead: FighterId =
      urfOpponentMode === '1p_ai' && p2Id === p1Id ? 'kaido' : p2Id;
    onSetMode(urfOpponentMode);
    onSetTeamFormat(urfFormat);
    if (urfOpponentMode === '1p_ai') {
      onSetDifficulty('yonko');
    }
    onSetStage(urfStage);
    onSetWeather('storm');
    if (rivalLead !== p2Id) {
      onSelectSquadMember(2, 0, rivalLead);
    }

    dispatchSpecialModeLaunch({
      specialMode: 'URF_HYPER_HAKI',
      stage: urfStage,
      weather: 'storm',
      gameMode: urfOpponentMode,
      teamFormat: urfFormat,
      teamSize: urfFormat === '3v3' ? 3 : 1,
      difficulty: 'yonko',
      bannerTitleVi: '⚡ ĐẠI CHIẾN VÔ CỰC · URF HAKI BÙNG NỔ!',
      bannerTitleEn: '⚡ URF HYPER HAKI · UNLIMITED AWAKENING!',
      bannerSubtitleVi:
        '300% NỘ KHỞI ĐẦU · TỰ THỨC TỈNH ĐỈNH CAO · -80% HỒI CHIÊU · ĐẠI PHÁO LIÊN THANH!',
      bannerSubtitleEn:
        '300 MAX RAGE START · AUTO MAX FORM · 80% CDR · RAPID SHIP BROADSIDES!',
      bannerAccentHex: '#facc15',
      urfModifiers: URF_HYPER_HAKI_MODIFIERS,
    });

    onStart({
      teamSize: urfFormat === '3v3' ? 3 : 1,
      offlineKind: urfOpponentMode === '2p_local' ? 'local_pvp' : 'solo_ai',
      bypassDraft: true,
    });
  };

  const handleLaunchStoryChapter = (chapter: StorySagaChapterEntry) => {
    const status = getStoryChapterStatus(storyProgress, chapter.chapterNumber);
    if (status === 'LOCKED') {
      toast.info(
        isEn
          ? `Clear Chapter ${chapter.chapterNumber - 1} first to unlock ${chapter.titleEn}!`
          : `Hãy vượt Đảo 0${chapter.chapterNumber - 1} trước để mở khóa ${chapter.titleVi}!`
      );
      return;
    }

    const updated = setActiveStorySagaChapter(chapter.chapterNumber);
    setStoryProgress(updated);

    const isTeam3v3 = modesSquadScale === '3v3';
    onSetMode('1p_ai');
    onSetTeamFormat(isTeam3v3 ? '3v3' : '1v1');
    onSetDifficulty(chapter.difficulty);
    onSetStage(chapter.stage);
    onSetWeather(chapter.weather);
    onSelectSquadMember(2, 0, chapter.enemySquadIds[0]);
    onSelectSquadMember(2, 1, chapter.enemySquadIds[1]);
    onSelectSquadMember(2, 2, chapter.enemySquadIds[2]);

    dispatchSpecialModeLaunch({
      specialMode: 'GRAND_LINE_SAGA',
      chapterNumber: chapter.chapterNumber,
      chapterId: chapter.chapterId,
      bossId: chapter.bossId,
      bossFormId: chapter.bossFormId,
      stage: chapter.stage,
      weather: chapter.weather,
      gameMode: '1p_ai',
      teamFormat: isTeam3v3 ? '3v3' : '1v1',
      teamSize: isTeam3v3 ? 3 : 1,
      difficulty: chapter.difficulty,
      p2SquadIds: chapter.enemySquadIds,
      bannerTitleVi: `ĐẢO 0${chapter.chapterNumber}: ${chapter.titleVi.toUpperCase()}`,
      bannerTitleEn: `CHAPTER ${chapter.chapterNumber}: ${chapter.titleEn.toUpperCase()}`,
      bannerSubtitleVi: `ĐỐI ĐẦU ${chapter.bossNameVi.toUpperCase()} · THƯỞNG +${chapter.rewardGold} VÀNG`,
      bannerSubtitleEn: `VS ${chapter.bossNameEn.toUpperCase()} · REWARD +${chapter.rewardGold} GOLD`,
      bannerAccentHex: chapter.accentHex,
      storyModifiers: {
        chapterNumber: chapter.chapterNumber,
        chapterId: chapter.chapterId,
        bossHpMultiplier: chapter.bossHpMultiplier,
        bossStartFormTier: chapter.bossStartFormTier,
        rewardGold: chapter.rewardGold,
        rewardDiamonds: chapter.rewardDiamonds,
      },
    });

    onStart({
      teamSize: isTeam3v3 ? 3 : 1,
      offlineKind: 'arcade',
      bypassDraft: true,
    });
  };

  const handleLaunchMysteryAllRandom3v3 = () => {
    const activeRoll = rouletteRoll;
    onSetMode('1p_ai');
    onSetTeamFormat('3v3');
    onSetDifficulty('warlord');
    onSetStage(activeRoll.stage);
    onSetWeather(activeRoll.weather);
    onSelectSquadMember(1, 0, activeRoll.p1SquadIds[0]);
    onSelectSquadMember(1, 1, activeRoll.p1SquadIds[1]);
    onSelectSquadMember(1, 2, activeRoll.p1SquadIds[2]);
    onSelectSquadMember(2, 0, activeRoll.p2SquadIds[0]);
    onSelectSquadMember(2, 1, activeRoll.p2SquadIds[1]);
    onSelectSquadMember(2, 2, activeRoll.p2SquadIds[2]);

    dispatchSpecialModeLaunch({
      specialMode: 'MYSTERY_ALL_RANDOM_3V3',
      stage: activeRoll.stage,
      weather: activeRoll.weather,
      gameMode: '1p_ai',
      teamFormat: '3v3',
      teamSize: 3,
      difficulty: 'warlord',
      p1SquadIds: activeRoll.p1SquadIds,
      p2SquadIds: activeRoll.p2SquadIds,
      p1ShipId: activeRoll.p1ShipId,
      p2ShipId: activeRoll.p2ShipId,
      p1ShipLevel: activeRoll.shipLevel,
      p2ShipLevel: activeRoll.shipLevel,
      bannerTitleVi: '🎲 HỖN CHIẾN 3 TƯỚNG NGẪU NHIÊN!',
      bannerTitleEn: '🎲 ALL-RANDOM 3-HERO ROULETTE!',
      bannerSubtitleVi: `${getLocalizedShipName(activeRoll.p1ShipId, SHIPS_CATALOG[activeRoll.p1ShipId].name, 'vi')} VS ${getLocalizedShipName(activeRoll.p2ShipId, SHIPS_CATALOG[activeRoll.p2ShipId].name, 'vi')} · ĐẤU LOẠI 3V3!`,
      bannerSubtitleEn: `${getLocalizedShipName(activeRoll.p1ShipId, SHIPS_CATALOG[activeRoll.p1ShipId].name, 'en')} VS ${getLocalizedShipName(activeRoll.p2ShipId, SHIPS_CATALOG[activeRoll.p2ShipId].name, 'en')} · 3V3 ELIMINATION!`,
      bannerAccentHex: '#22d3ee',
    });

    setRouletteRoll(rollMysteryAllRandom3v3());
    onStart({
      teamSize: 3,
      offlineKind: 'solo_ai',
      bypassDraft: true,
    });
  };

  const handleLaunchImpelSurvival = () => {
    const impelSquad: [FighterId, FighterId, FighterId] = [
      'magellan_venom',
      'akainu_magma',
      'blackbeard_dark',
    ];
    const isTeam = modesSquadScale !== '1v1';
    const resolvedSize: 1 | 2 | 3 =
      modesSquadScale === '2v2' ? 2 : modesSquadScale === '3v3' ? 3 : 1;

    onSetMode('1p_ai');
    onSetTeamFormat(isTeam ? '3v3' : '1v1');
    onSetDifficulty('yonko');
    onSetStage('impel_down');
    onSetWeather('moonlight');
    setOfflinePreset('SURVIVAL');
    onSelectSquadMember(2, 0, impelSquad[0]);
    onSelectSquadMember(2, 1, impelSquad[1]);
    onSelectSquadMember(2, 2, impelSquad[2]);

    dispatchSpecialModeLaunch({
      specialMode: 'IMPEL_SURVIVAL',
      bossId: 'magellan_venom',
      stage: 'impel_down',
      weather: 'moonlight',
      gameMode: '1p_ai',
      teamFormat: isTeam ? '3v3' : '1v1',
      teamSize: resolvedSize,
      difficulty: 'yonko',
      p2SquadIds: impelSquad,
      bannerTitleVi: '🔥 ĐỊA NGỤC IMPEL DOWN · SINH TỒN BẤT TẬN!',
      bannerTitleEn: '🔥 IMPEL DOWN GAUNTLET · ENDLESS SURVIVAL!',
      bannerSubtitleVi: 'PHÁ NGỤC 6 TẦNG SÂU · HỒI +25% HP MỖI BẠI TƯỚNG · +30% VÀNG!',
      bannerSubtitleEn: 'DESCEND 6 PRISON LEVELS · +25% HP ON KO · +30% GOLD!',
      bannerAccentHex: '#ef4444',
      survivalModifiers: {
        waveStartHpMultiplier: 1.15,
        healPerWavePct: 25,
        goldBonusPct: 30,
      },
    });

    onStart({
      teamSize: resolvedSize,
      offlineKind: 'survival',
      bypassDraft: true,
    });
  };

  const rankTierId = rankMeta.id as string;
  const rankTextColor =
    rankTierId === 'PIRATE_KING'
      ? 'text-amber-300'
      : rankTierId === 'EMPEROR'
        ? 'text-rose-400'
        : rankTierId === 'FIFTH_EMPEROR' || rankTierId === 'COMMANDER'
          ? 'text-orange-400'
          : rankTierId === 'WARLORD'
            ? 'text-violet-400'
            : rankTierId === 'SUPERNOVA'
              ? 'text-sky-400'
              : rankTierId === 'RISING_STAR'
                ? 'text-cyan-300'
                : 'text-slate-300';

  const currentBountyElo = profile?.bountyElo ?? INITIAL_BOUNTY_ELO;
  const pirateKingUnlocked =
    rankTierId === 'PIRATE_KING' || currentBountyElo > 6_000_000_000;
  const pirateKingRemaining = pirateKingUnlocked
    ? 0
    : Math.max(0, 6_000_000_001 - currentBountyElo);
  const pirateKingProgressPct = Math.max(
    0,
    Math.min(100, (currentBountyElo / 6_000_000_000) * 100)
  );
  const isLoggedInUser = Boolean(profile && !profile.isGuest);

  return (
    <div
      data-phone-screen={phone ? hubScreen : undefined}
      data-menu-open={phone && menuOpen}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDropVrm}
      className={`fixed inset-0 z-20 flex flex-col justify-between pointer-events-none select-none ${
        dragOver ? 'ring-4 ring-inset ring-sky-400 bg-sky-950/30' : ''
      }`}
    >
      <input
        ref={vrmInputRef}
        type="file"
        accept=".vrm,.glb,.gltf,.fbx"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onUploadVrm(f);
          e.target.value = '';
        }}
      />

      {phone && hubScreen !== 'LOBBY_3D' && !activeLiveOpsModal && (
        <header className="sea-heading">
          <button type="button" data-testid="phone-back" onClick={() => phoneDetail ? setPhoneDetail(false) : switchScreen('LOBBY_3D')}>
            <PhoneBack size={18}/>{phoneDetail ? (isEn ? 'Heroes' : 'Kho tướng') : (isEn ? 'Lobby' : 'Sảnh')}
          </button>
          <h1>{hubScreen === 'FIGHTERS' ? phoneDetail ? getLocalizedFighterName(focusedArmoryId, lang) : t('roster.title')
            : hubScreen === 'RANKED' ? (isEn ? 'Ranked' : 'Đấu hạng') : (isEn ? 'Modes' : 'Chế độ')}</h1>
          {hubScreen === 'FIGHTERS' && <>
            {!phoneDetail && <small>{phoneCards.length}</small>}
            <button type="button" onClick={() => openMasteryZone(focusedArmoryId)}><Flame size={16}/>{isEn ? 'Mastery' : 'Tinh luyện'}</button>
            <button type="button" aria-label={isEn ? 'Guide' : 'Hướng dẫn'} onClick={() => setSubTourScope('FIGHTERS')}>?</button>
          </>}
        </header>
      )}
      {/* ==================== PERSISTENT 3-ZONE AAA NAVAL-GOLD TOP HEADER ==================== */}
      <header className="hub-header relative z-30 pointer-events-auto flex items-center justify-between gap-2 2xl:gap-3 px-3 xl:px-4 2xl:px-5 py-2 lp:py-1 bg-gradient-to-r from-[#060a15]/98 via-[#0b1224]/98 to-[#060a15]/98 border-b border-amber-400/30 shadow-[0_6px_28px_rgba(3,5,14,0.8)] min-w-0">
        {/* Zone 1: Sleek Naval Gold Crest + Brand Wordmark */}
        <button
          type="button"
          onClick={() => switchScreen('LOBBY_3D')}
          className="inline-flex items-center gap-2 font-display text-xs sm:text-sm 2xl:text-base font-black tracking-wide text-amber-300 hover:text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BrandEmblem className="h-8 w-8 shrink-0 object-contain drop-shadow-[0_0_10px_rgba(251,191,36,0.45)]" />
          <span className="max-[440px]:hidden">GRAND BATTLE GROUNDS</span>
        </button>

        {/* Zone 2: Spacious Inline Primary Navigation Tabs ONLY on 2xl+ (>= 1536px), flex-wrap & zero overflow left-clipping */}
        <nav className="hidden 2xl:flex flex-1 min-w-0 flex-wrap items-center justify-center gap-1 px-1">
          <button
            type="button"
            onClick={() => switchScreen('LOBBY_3D')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
              hubScreen === 'LOBBY_3D' && !activeLiveOpsModal
                ? 'bg-amber-400/15 text-amber-300 border-amber-400/45 shadow-[inset_0_-2px_0_0_#fbbf24]'
                : 'text-slate-300 hover:text-amber-200 hover:bg-white/[0.04] border-transparent'
            }`}
          >
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? 'Lobby' : 'Đại Sảnh'}</span>
          </button>
          <button
            type="button"
            data-testid="nav-fighters-btn"
            onClick={() => switchScreen('FIGHTERS')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
              hubScreen === 'FIGHTERS' && !activeLiveOpsModal
                ? 'bg-amber-400/15 text-amber-300 border-amber-400/45 shadow-[inset_0_-2px_0_0_#fbbf24]'
                : 'text-slate-300 hover:text-amber-200 hover:bg-white/[0.04] border-transparent'
            }`}
          >
            <Shield className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? 'Fighters' : 'Kho Tướng'}</span>
          </button>
          <button
            type="button"
            onClick={() => switchScreen('RANKED')}
            data-testid="nav-ranked-btn"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
              hubScreen === 'RANKED' && !activeLiveOpsModal
                ? 'bg-amber-400/15 text-amber-300 border-amber-400/45 shadow-[inset_0_-2px_0_0_#fbbf24]'
                : 'text-slate-300 hover:text-amber-200 hover:bg-white/[0.04] border-transparent'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? 'Ranked' : 'Đấu Hạng'}</span>
            {!isLoggedInUser && <Lock className="w-3 h-3 text-amber-400/80 shrink-0" />}
          </button>
          <button
            type="button"
            onClick={() => switchScreen('MODES')}
            data-testid="nav-modes-btn"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
              hubScreen === 'MODES' && !activeLiveOpsModal
                ? 'bg-amber-400/15 text-amber-300 border-amber-400/45 shadow-[inset_0_-2px_0_0_#fbbf24]'
                : 'text-slate-300 hover:text-amber-200 hover:bg-white/[0.04] border-transparent'
            }`}
          >
            <Swords className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? 'Modes' : 'Chế Độ'}</span>
            {!isLoggedInUser && <Lock className="w-3 h-3 text-amber-400/80 shrink-0" />}
          </button>
          <button
            type="button"
            data-testid="nav-shop-vip-btn"
            onClick={() => onOpenLiveOps('SHOP_VIP')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
              activeLiveOpsModal === 'SHOP_VIP'
                ? 'bg-amber-400/15 text-amber-300 border-amber-400/45 shadow-[inset_0_-2px_0_0_#fbbf24]'
                : 'text-slate-300 hover:text-amber-200 hover:bg-white/[0.04] border-transparent'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
            <span className="min-[1720px]:hidden">{isEn ? 'Shop' : 'Cửa Hàng'}</span>
            <span className="hidden min-[1720px]:inline">
              {isEn ? 'Shop & VIP' : 'Cửa Hàng & VIP'}
            </span>
          </button>
          <button
            type="button"
            data-testid="nav-events-btn"
            onClick={() => onOpenLiveOps('QUESTS_LOGIN')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
              activeLiveOpsModal === 'BOUNTY_PASS' ||
              activeLiveOpsModal === 'QUESTS_LOGIN' ||
              activeLiveOpsModal === 'LEADERBOARD'
                ? 'bg-amber-400/15 text-amber-300 border-amber-400/45 shadow-[inset_0_-2px_0_0_#fbbf24]'
                : 'text-slate-300 hover:text-amber-200 hover:bg-white/[0.04] border-transparent'
            }`}
          >
            <Gift className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? 'Events' : 'Sự Kiện'}</span>
          </button>
          <button
            type="button"
            data-testid="nav-landing-portal-btn"
            onClick={() => {
              if (onOpenLandingPage) {
                onOpenLandingPage();
              } else {
                window.dispatchEvent(new CustomEvent('gld:open-landing-page'));
              }
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] text-amber-200/90 hover:text-amber-200 hover:border-amber-400/45 text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>{isEn ? 'Portal' : 'Trang Chủ'}</span>
          </button>
        </nav>

        {/* Zone 3: Unified Captain Resource Capsule, Language Switcher, Settings & Non-Redundant Auth */}
        <div className="flex items-center gap-1.5 shrink-0 min-w-0">
          <div className="hidden sm:inline-flex items-center gap-1.5 xl:gap-2 bg-[#0b1224]/90 border border-amber-400/25 rounded-xl px-2 xl:px-2.5 py-1 text-xs text-slate-200 tabular-nums">
            {/* Gleaming Clickable Account Level Lv. 1–100 + Mini XP Bar Pill */}
            <button
              type="button"
              data-testid="topbar-account-level-btn"
              onClick={() => openAccountProgressionHub()}
              title={
                isEn
                  ? `Account Lv.${accountProgression.levelState.level}/100 (${accountProgression.levelState.titleEn}) · ${pirateKingUnlocked ? 'Pirate King (> 6B ฿)' : accountProgression.yonkoUnlocked ? `Yonko Unlocked · > 6B ฿ → Pirate King (${pirateKingProgressPct.toFixed(1)}%)` : `> 3B ฿ → Yonko (${accountProgression.yonkoProgressPct.toFixed(1)}%) · > 6B ฿ → Pirate King`}`
                  : `Cấp Tài Khoản Lv.${accountProgression.levelState.level}/100 (${accountProgression.levelState.titleVi}) · ${pirateKingUnlocked ? 'Vua Hải Tặc (> 6 Tỷ ฿)' : accountProgression.yonkoUnlocked ? `Tứ Hoàng Đã Mở · > 6 Tỷ ฿ → Vua Hải Tặc (${pirateKingProgressPct.toFixed(1)}%)` : `> 3 Tỷ ฿ → Tứ Hoàng (${accountProgression.yonkoProgressPct.toFixed(1)}%) · > 6 Tỷ ฿ → Vua Hải Tặc`}`
              }
              className="relative inline-flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-gradient-to-r from-amber-500/20 via-[#15203c] to-rose-500/15 hover:border-amber-300 hover:from-amber-500/30 px-2 py-0.5 transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="flex flex-col items-start leading-none">
                <span className="font-mono text-[11px] font-black text-amber-200 tracking-tight">
                  LV.{accountProgression.levelState.level}
                </span>
                <span className="mt-0.5 block h-1 w-9 overflow-hidden rounded-full bg-slate-950/90">
                  <span
                    className="block h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.max(8, accountProgression.levelState.progressPct)}%`,
                      background: `linear-gradient(90deg, ${accountProgression.levelState.accentHex}, #fbbf24)`,
                    }}
                  />
                </span>
              </span>
              {accountProgression.totalClaimableCount > 0 && (
                <span
                  data-testid="topbar-account-level-dot"
                  className="absolute -top-1 -right-1 flex h-2.5 w-2.5"
                >
                  <span className="absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75 animate-ping" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-gradient-to-tr from-rose-500 to-amber-300 ring-1 ring-slate-950" />
                </span>
              )}
            </button>
            <span aria-hidden="true" className="hidden lg:inline-block h-3.5 w-px bg-slate-700/80" />
            <div className="relative hidden lg:inline-flex items-center group">
              <button
                type="button"
                onClick={onOpenWantedPoster}
                title={
                  pirateKingUnlocked
                    ? isEn
                      ? `${t('nav.wantedPng')} · 👑 PIRATE KING (> 6B ฿)`
                      : `${t('nav.wantedPng')} · 👑 VUA HẢI TẶC (> 6 TỶ ฿)`
                    : accountProgression.yonkoUnlocked
                      ? isEn
                        ? `${t('nav.wantedPng')} · 👑 YONKO (> 3B ฿) · > 6B ฿ → Pirate King (${formatBountyCompact(pirateKingRemaining, 'en')} left)`
                        : `${t('nav.wantedPng')} · 👑 TỨ HOÀNG (> 3 Tỷ ฿) · > 6 Tỷ ฿ → Vua Hải Tặc (còn ${formatBountyCompact(pirateKingRemaining, 'vi')})`
                      : isEn
                        ? `${t('nav.wantedPng')} · > 3B ฿ → Yonko (${formatBountyCompact(accountProgression.yonkoRemaining, 'en')} left) · > 6B ฿ → Pirate King`
                        : `${t('nav.wantedPng')} · > 3 Tỷ ฿ → Tứ Hoàng (còn thiếu ${formatBountyCompact(accountProgression.yonkoRemaining, 'vi')}) · > 6 Tỷ ฿ → Vua Hải Tặc`
                }
                className="inline-flex items-center gap-1.5 text-left hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                {!isLoggedInUser && (
                  <VipAvatarFrame
                    fighterId={profile?.showcaseFighterId ?? p1Id}
                    customAvatarUrl={profile?.customAvatarUrl ?? null}
                    avatarFrameId={profile?.avatarFrameId ?? null}
                    vipLevel={resolvedVipLevel}
                    vipActive={Boolean(profile?.vipActive)}
                    shape="circle"
                    sizeClass="w-6 h-6"
                    showSparkles={false}
                  />
                )}
                <span className={`font-mono font-bold ${rankTextColor}`}>
                  {formatBountyCompact(currentBountyElo, lang)}
                </span>
              </button>

              {/* Live > 3 Tỷ ฿ → Tứ Hoàng & > 6 Tỷ ฿ → Vua Hải Tặc Hover Bounty Progress Tooltip */}
              <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute right-0 top-full mt-2 z-50 w-72 rounded-xl border border-amber-400/45 bg-[#090f20]/98 p-3 shadow-[0_14px_38px_rgba(0,0,0,0.88)] space-y-2">
                <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase border-b border-slate-800 pb-1.5">
                  <span className={rankTextColor}>
                    {isEn ? rankMeta.titleEn : rankMeta.titleVi}
                  </span>
                  <span className="font-mono text-amber-200">
                    {formatBountyCompact(currentBountyElo, lang)}
                  </span>
                </div>

                {/* Gate 1: > 3 Tỷ ฿ → Tứ Hoàng */}
                <div>
                  <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase">
                    <span className={accountProgression.yonkoUnlocked ? 'text-amber-300' : 'text-rose-300'}>
                      {accountProgression.yonkoUnlocked
                        ? isEn
                          ? '👑 > 3B ฿ → YONKO UNLOCKED'
                          : '👑 > 3 Tỷ ฿ → Tứ Hoàng (Đạt)'
                        : isEn
                          ? '> 3B ฿ → YONKO'
                          : '> 3 Tỷ ฿ → Tứ Hoàng'}
                    </span>
                    <span className="font-mono text-amber-200">
                      {accountProgression.yonkoProgressPct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-950 border border-white/10">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(3, accountProgression.yonkoProgressPct)}%`,
                        background: accountProgression.yonkoUnlocked
                          ? 'linear-gradient(90deg, #ef4444, #fbbf24)'
                          : 'linear-gradient(90deg, #38bdf8, #f97316, #ef4444)',
                      }}
                    />
                  </div>
                </div>

                {/* Gate 2: > 6 Tỷ ฿ → Vua Hải Tặc */}
                <div>
                  <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase">
                    <span className={pirateKingUnlocked ? 'text-amber-300' : 'text-amber-200/90'}>
                      {pirateKingUnlocked
                        ? isEn
                          ? '👑 > 6B ฿ → PIRATE KING'
                          : '👑 > 6 Tỷ ฿ → Vua Hải Tặc (Đạt)'
                        : isEn
                          ? '> 6B ฿ → PIRATE KING'
                          : '> 6 Tỷ ฿ → Vua Hải Tặc'}
                    </span>
                    <span className="font-mono text-amber-200">
                      {pirateKingProgressPct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-950 border border-white/10">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(2, pirateKingProgressPct)}%`,
                        background: 'linear-gradient(90deg, #ef4444, #f59e0b, #fde047)',
                      }}
                    />
                  </div>
                </div>

                <div className="text-[10px] text-slate-300 leading-snug pt-0.5">
                  {pirateKingUnlocked
                    ? isEn
                      ? 'Surpassed 6,000,000,000 ฿! Supreme Pirate King of the Seas.'
                      : 'Đã vượt mốc 6,000,000,000 ฿! Đỉnh cao Vua Hải Tặc.'
                    : accountProgression.yonkoUnlocked
                      ? isEn
                        ? `Need ${formatBountyCompact(pirateKingRemaining, 'en')} more for > 6B ฿ Pirate King!`
                        : `Cần thêm ${formatBountyCompact(pirateKingRemaining, 'vi')} để vượt > 6 Tỷ ฿ lên Vua Hải Tặc!`
                      : isEn
                        ? `Need ${formatBountyCompact(accountProgression.yonkoRemaining, 'en')} more to reach > 3B ฿ Yonko!`
                        : `Cần thêm ${formatBountyCompact(accountProgression.yonkoRemaining, 'vi')} để vượt > 3 Tỷ ฿ lên Tứ Hoàng!`}
                </div>
              </div>
            </div>
            <span aria-hidden="true" className="hidden lg:inline-block h-3.5 w-px bg-slate-700/80" />
            <button
              type="button"
              onClick={() => onOpenLiveOps('QUESTS_LOGIN')}
              title={isEn ? 'Gold (Berry)' : 'Vàng'}
              className="inline-flex items-center gap-1 text-amber-300 font-mono font-bold hover:text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{(profile?.gold ?? 2400).toLocaleString('en-US')}</span>
            </button>
            <span aria-hidden="true" className="h-3.5 w-px bg-slate-700/80" />
            <button
              type="button"
              onClick={() => onOpenLiveOps('SHOP_VIP')}
              title={isEn ? 'Top-Up Gems' : 'Nạp Kim Cương'}
              className="inline-flex items-center gap-1 text-cyan-300 font-mono font-bold hover:text-cyan-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Gem className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>{(profile?.diamonds ?? 160).toLocaleString('en-US')}</span>
              <span className="ml-0.5 rounded bg-amber-400/90 px-1 text-[9px] font-black text-stone-950 leading-tight">
                +
              </span>
            </button>
          </div>

          {/* Instant Bilingual Toggle (VN | EN) */}
          <div
            role="group"
            aria-label="Language switcher"
            data-testid="header-lang-switcher"
            className="inline-flex items-center rounded-lg border border-amber-400/25 bg-[#0b1224]/95 p-0.5 text-[10px] font-black shrink-0"
          >
            <button
              type="button"
              onClick={() => setLang('vi')}
              className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
                lang === 'vi' ? 'bg-amber-400 text-stone-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              VN
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
                lang === 'en' ? 'bg-amber-400 text-stone-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              EN
            </button>
          </div>

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label={t('nav.settings')}
              title={t('nav.settings')}
              className="inline-flex items-center justify-center p-1.5 rounded-lg border border-amber-400/25 bg-[#0b1224]/90 hover:border-amber-400/65 text-slate-200 hover:text-amber-300 text-xs font-bold transition-colors cursor-pointer shrink-0"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          )}

          {isAdminAccount && (
            <button
              type="button"
              data-testid="header-admin-portal-btn"
              title={isEn ? 'Admin Portal' : 'Quản Trị Admin'}
              onClick={() => {
                window.history.pushState({}, '', '/admin');
                window.dispatchEvent(new PopStateEvent('popstate'));
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 hover:from-amber-200 hover:to-yellow-300 text-stone-950 font-black text-[11px] cursor-pointer whitespace-nowrap shrink-0 shadow-[0_0_14px_rgba(251,191,36,0.38)] border border-amber-100/70"
            >
              <Crown className="w-3 h-3 shrink-0" />
              <span>Admin</span>
            </button>
          )}

          {profile && !profile.isGuest ? (
            <div className="inline-flex items-center gap-1.5 shrink-0">
              {resolvedVipLevel > 0 && (
                <button
                  type="button"
                  data-testid="header-vip-badge"
                  onClick={() => onOpenLiveOps('SHOP_VIP')}
                  title={`VIP ${resolvedVipLevel} · ${isEn ? vipTierMeta.titleEn : vipTierMeta.titleVi}`}
                  className="inline-flex items-center gap-1 px-1.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider border cursor-pointer whitespace-nowrap shrink-0 transition-colors hover:brightness-115"
                  style={{
                    borderColor: `${vipTierMeta.badgeHex}95`,
                    backgroundColor: `${vipTierMeta.badgeHex}22`,
                    color: vipTierMeta.badgeHex,
                  }}
                >
                  <Crown className="w-3 h-3 shrink-0" />
                  <span>VIP {resolvedVipLevel}</span>
                </button>
              )}
              <button
                type="button"
                data-testid="header-account-btn"
                onClick={onOpenAuth ?? onOpenWantedPoster}
                title={profile.username || t('nav.accountBadge')}
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#0b1224]/95 border border-amber-400/45 hover:border-amber-300 text-amber-200 font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
              >
                <VipAvatarFrame
                  fighterId={profile.showcaseFighterId ?? p1Id}
                  customAvatarUrl={profile.customAvatarUrl ?? null}
                  avatarFrameId={profile.avatarFrameId ?? null}
                  vipLevel={resolvedVipLevel}
                  vipActive={Boolean(profile.vipActive)}
                  shape="circle"
                  sizeClass="w-6 h-6"
                  showSparkles={resolvedVipLevel > 0 || Boolean(profile.vipActive)}
                />
                <span className="max-w-[88px] 2xl:max-w-[108px] truncate">
                  {profile.username || t('nav.accountBadge')}
                </span>
              </button>
              <button
                type="button"
                data-testid="topbar-logout-btn"
                disabled={loggingOut}
                onClick={() => void handleTopBarLogout()}
                title={isEn ? 'Log Out' : 'Đăng Xuất'}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-rose-400/45 bg-rose-950/55 hover:bg-rose-600 text-rose-200 hover:text-white font-bold text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{isEn ? 'Log Out' : 'Đăng Xuất'}</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              data-testid="header-auth-btn"
              onClick={onOpenAuth ?? onLinkGoogle}
              title={t('nav.loginRegister')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 hover:from-amber-200 hover:to-amber-400 text-stone-950 font-black text-xs cursor-pointer whitespace-nowrap shrink-0 shadow-[0_0_14px_rgba(251,191,36,0.28)]"
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden 2xl:inline">{t('nav.loginRegister')}</span>
              <span className="2xl:hidden">{t('nav.loginShort')}</span>
            </button>
          )}
        </div>
      </header>

      {/* Row 2 Primary Lobby Navigation Bar (shown on ALL screens below 2xl < 1536px — flex-wrap guarantees ZERO clipped or hidden tabs!) */}
      <div
        role="navigation"
        onClick={e => { if ((e.target as HTMLElement).closest('button') && menuOpen) setMenuOpen(false); }}
        aria-label={isEn ? 'Primary Lobby Navigation' : 'Thanh Điều Hướng Đại Sảnh'}
        className="phone-tabs relative z-20 2xl:hidden pointer-events-auto bg-[#080d1b]/96 border-b border-amber-400/25 px-3 py-1.5 lp:py-1 flex flex-wrap lp:flex-nowrap items-center justify-center lp:justify-start gap-1.5 lp:overflow-x-auto no-scrollbar lp:[&>*]:shrink-0"
      >
        {(
          [
            { id: 'LOBBY_3D', label: isEn ? 'Lobby' : 'Đại Sảnh', icon: Compass },
            { id: 'FIGHTERS', label: isEn ? 'Fighters' : 'Kho Tướng', icon: Shield },
            { id: 'RANKED', label: isEn ? 'Ranked' : 'Đấu Hạng', icon: Trophy },
            { id: 'MODES', label: isEn ? 'Modes' : 'Chế Độ', icon: Swords },
          ] as const
        ).map((tab) => {
          const IconComp = tab.icon;
          const isCurrent = hubScreen === tab.id && !activeLiveOpsModal;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchScreen(tab.id)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                isCurrent
                  ? 'bg-amber-400 text-stone-950 border-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.28)]'
                  : 'bg-[#0c1428] text-slate-200 border-amber-400/20 hover:border-amber-400/50 hover:text-amber-200'
              }`}
            >
              <IconComp className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => openAccountProgressionHub()}
          className="sm:hidden relative inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black bg-gradient-to-r from-amber-500/20 to-rose-500/15 text-amber-200 border border-amber-400/45 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>LV.{accountProgression.levelState.level}/100</span>
          {accountProgression.totalClaimableCount > 0 && (
            <span className="ml-0.5 h-2 w-2 rounded-full bg-rose-500" />
          )}
        </button>
        <button
          type="button"
          onClick={() => onOpenLiveOps('SHOP_VIP')}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
            activeLiveOpsModal === 'SHOP_VIP'
              ? 'bg-amber-400 text-stone-950 border-amber-300'
              : 'bg-[#0c1428] text-amber-200 border-amber-400/25 hover:border-amber-400/55'
          }`}
        >
          <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
          <span>{isEn ? 'Shop & VIP' : 'Cửa Hàng & VIP'}</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenLiveOps('BOUNTY_PASS')}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
            activeLiveOpsModal === 'BOUNTY_PASS' ||
            activeLiveOpsModal === 'QUESTS_LOGIN' ||
            activeLiveOpsModal === 'LEADERBOARD'
              ? 'bg-amber-400 text-stone-950 border-amber-300'
              : 'bg-[#0c1428] text-amber-200 border-amber-400/25 hover:border-amber-400/55'
          }`}
        >
          <Gift className="w-3.5 h-3.5 shrink-0" />
          <span>{isEn ? 'Events' : 'Sự Kiện'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onOpenLiveOps(null);
            if (onOpenFriendsHub) {
              onOpenFriendsHub('FRIENDS');
            } else {
              window.dispatchEvent(new CustomEvent('gld:open-friends-hub'));
            }
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#0c1428] text-slate-200 border border-amber-400/25 hover:border-amber-400/55 hover:text-amber-200 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <Users className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>{isEn ? 'Friends & Profile' : 'Bạn Bè & Hồ Sơ'}</span>
        </button>
        <button
          type="button"
          data-testid="mobile-open-ship-dock-btn"
          onClick={() => {
            onOpenLiveOps(null);
            setShipModalOpen(true);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#0c1428] text-amber-200 border border-amber-400/35 hover:border-amber-400/65 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <NavalShipHelmIcon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>{isEn ? 'Ship' : 'Chiến Hạm'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onOpenLiveOps(null);
            setPetModalOpen(true);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#0c1428] text-slate-200 border border-amber-400/25 hover:border-amber-400/55 hover:text-amber-200 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <CompanionPawIcon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>{isEn ? 'Pets' : 'Thú Cưng'}</span>
        </button>
        {phone ? <button type="button" className="sea-menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? <X size={17}/> : <PhoneMenu size={17}/>}{menuOpen ? (isEn ? 'Close' : 'Đóng') : (isEn ? 'More' : 'Thêm')}
        </button> : (        <button
          type="button"
          onClick={() => {
            if (onOpenLandingPage) {
              onOpenLandingPage();
            } else {
              window.dispatchEvent(new CustomEvent('gld:open-landing-page'));
            }
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#0c1428] text-amber-200 border border-amber-400/25 hover:border-amber-400/55 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <Globe className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>{isEn ? 'Portal' : 'Trang Chủ'}</span>
        </button>)}

      </div>

      {/* ===================================================================== */}
      {/* SCREEN 1: UNOBSTRUCTED 3D LIVE SHOWCASE LOBBY                         */}
      {/* ===================================================================== */}
      {hubScreen === 'LOBBY_3D' && !activeLiveOpsModal && wide && (
        <div className="relative flex-1 min-h-0 flex flex-col px-4 py-2.5 xl:px-6 xl:py-3.5 pointer-events-none">
          {/* The wheel zooms the 3D lobby behind the panels */}
          <div
            role="presentation"
            onWheel={(e) => onZoomLobby?.(e.deltaY * 0.0012)}
            className="pointer-events-auto fixed inset-0 z-0"
          />
          <LobbyHud
            profile={profile}
            heroId={p1Id}
            forms={p1Spec.forms.length}
            squad={teamFormat === '3v3' ? p1SquadIds : p1SquadIds.slice(0, 1)}
            muted={muted}
            recording={isRecordingVideo}
            hidden={zenHidden}
            onHide={() => setZenHidden((v) => !v)}
            onSquad={(idx) => {
              setPickingSide(1);
              setPickingRoleIdx(idx as 0 | 1 | 2);
              switchScreen('FIGHTERS');
            }}
            onInspect={() => onInspectHero(p1Id)}
            onAwaken={onTestShowcaseAwaken}
            onMoves={onOpenMoveList}
            onRecord={onToggleVideoRecord}
            onMute={onToggleMute}
            onZoom={onZoomLobby}
            onTour={onOpenFeatureTour}
            onEvents={() => onOpenLiveOps('QUESTS_LOGIN')}
            onWheel={() => onOpenLiveOps('QUESTS_LOGIN', 'SPIN')}
            onShop={() => onOpenLiveOps('SHOP_VIP')}
            onSignIn={onOpenAuth ?? onLinkGoogle}
            level={{
              level: accountProgression.levelState.level,
              claimable: accountProgression.totalClaimableCount,
              pct: Math.max(4, accountProgression.yonkoUnlocked ? pirateKingProgressPct : accountProgression.yonkoProgressPct),
              goal: pirateKingUnlocked
                ? isEn ? 'Pirate King: 6B ฿ passed' : 'Vua Hải Tặc: đã qua 6 tỷ ฿'
                : accountProgression.yonkoUnlocked
                  ? isEn ? 'Next: Pirate King at 6B ฿' : 'Tới Vua Hải Tặc: 6 tỷ ฿'
                  : isEn ? 'Next: Yonko at 3B ฿' : 'Tới Tứ Hoàng: 3 tỷ ฿',
              onOpen: () => openAccountProgressionHub(),
            }}
            tiles={[
              {
                id: 'friends',
                testId: 'open-friends-hub-btn',
                icon: <Users />,
                label: isEn ? 'Friends' : 'Bạn bè',
                onOpen: () => {
                  onOpenLiveOps(null);
                  if (onOpenFriendsHub) onOpenFriendsHub('FRIENDS');
                  else window.dispatchEvent(new CustomEvent('gld:open-friends-hub'));
                },
              },
              {
                id: 'pets',
                testId: 'open-pet-sanctuary-btn',
                icon: <CompanionPawIcon />,
                label: isEn ? 'Pets' : 'Thú cưng',
                mark: equippedPetMeta ? `Lv.${equippedPetLevel}` : `${ownedPets.length}/10`,
                onOpen: () =>
                  guardGuestFeature(
                    'Đăng nhập Hải Tặc để mở Thú Cưng Đồng Hành!',
                    'Sign in as a Pirate to access Companion Pets!',
                    () => {
                      onOpenLiveOps(null);
                      setPetModalOpen(true);
                    }
                  ),
              },
              {
                id: 'ship',
                testId: 'open-ship-dock-btn',
                icon: <Ship />,
                label: isEn ? 'Ship dock' : 'Chiến hạm',
                mark: `Lv.${equippedShipLevel}`,
                onOpen: () =>
                  guardGuestFeature(
                    'Đăng nhập Hải Tặc để mở Xưởng Chiến Hạm 3D!',
                    'Sign in as a Pirate to open the 3D Flagship Dockyard!',
                    () => {
                      onOpenLiveOps(null);
                      setShipModalOpen(true);
                    }
                  ),
              },
              {
                id: 'mastery',
                testId: 'open-mastery-zone-btn',
                icon: <Flame />,
                label: isEn ? 'Haki & Fruit' : 'Haki & Trái',
                onOpen: () => openMasteryZone(p1Id),
              },
              { id: 'poster', icon: <ScrollText />, label: isEn ? 'Wanted poster' : 'Lệnh truy nã', onOpen: onOpenWantedPoster },
              { id: 'board', icon: <Trophy />, label: isEn ? 'Leaderboards' : 'Xếp hạng', onOpen: () => onOpenLiveOps('LEADERBOARD') },
            ]}
            stage={{
              name: stageLabel(stage),
              place: (isEn ? LOBBY_STAGE_VISUAL_META[stage]?.arcPillEn : LOBBY_STAGE_VISUAL_META[stage]?.arcPillVi) ?? '',
              art: LOBBY_STAGE_VISUAL_META[stage]?.artworkPath ?? `/assets/maps/map_${stage}.jpg`,
              onPick: () => setMapPickerOpen(true),
            }}
            ping={Number.isFinite(rtState.pingMs) ? Math.max(0, Math.round(rtState.pingMs)) : 0}
            online={rtState.onlinePlayers}
            modeName={mode === '1p_ai' ? t('lobby.modeAi') : mode === '2p_local' ? t('lobby.mode2p') : t('lobby.modeTraining')}
            onTrain={() => {
              dispatchSpecialModeLaunch({ specialMode: 'NONE' });
              onStart({ offlineKind: 'training' });
            }}
            onRift={() => {
              dispatchSpecialModeLaunch({ specialMode: 'NONE' });
              onStartMobaBotDemo?.(selectedMobaMapTheme);
            }}
            onModes={() => switchScreen('MODES')}
            onBattle={() => {
              dispatchSpecialModeLaunch({ specialMode: 'NONE' });
              onStart();
            }}
          />
        </div>
      )}
      {/* The same lobby on phones and in very small windows */}
      {hubScreen === 'LOBBY_3D' && !activeLiveOpsModal && !wide && (
        <div className="phone-lobby relative flex-1 min-h-0 flex flex-col justify-between gap-2 px-4 py-2.5 xl:px-6 xl:py-3.5 pointer-events-none">
          {/* Transparent background wheel zoom layer for unobstructed 3D lobby */}
          <div
            role="presentation"
            onWheel={(e) => onZoomLobby?.(e.deltaY * 0.0012)}
            className="pointer-events-auto fixed inset-0 z-0"
          />

          {/* Top & Side Anchors: Left Captain Showcase Card + Right Utility Strip & Naval Feature Dock */}
          <div className="relative z-10 flex-1 min-h-0 overflow-hidden flex flex-col sm:flex-row items-stretch sm:items-start justify-between gap-2.5 sm:gap-4">
            {!zenHidden && (
              <div className="pointer-events-auto flex flex-col gap-2 w-[min(calc(100vw-2rem),288px)] sm:w-[288px] xl:w-[296px] lp:w-[236px] max-h-full overflow-y-auto no-scrollbar rounded-2xl border border-amber-400/35 bg-[#090f1f]/95 p-3 lp:p-1.5 xl:p-3.5 shadow-[0_14px_44px_rgba(3,5,14,0.78)] shrink-0">
                <div className="flex items-center gap-3">
                  <div className="relative shrink-0 p-[1.5px] rounded-xl bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 shadow-[0_0_16px_rgba(251,191,36,0.28)]">
                    <CharacterPortrait
                      id={p1Id}
                      alt={`${p1DisplayName} portrait`}
                      className="w-15 h-19 lp:w-10 lp:h-10 rounded-[10px]"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="inline-flex lp:hidden items-center gap-1 rounded-md bg-amber-400/15 border border-amber-400/35 px-2 py-0.5 text-[10px] font-black text-amber-300">
                      {t('lobby.tierForms', {
                        tier: p1Catalog?.tier ?? 'S',
                        count: p1Spec.forms.length,
                      })}
                    </div>
                    <h2 className="mt-1 lp:mt-0 font-display text-lg lp:text-sm font-black text-white truncate drop-shadow">
                      {p1DisplayName}
                    </h2>
                    <p className="text-[11px] text-slate-300 truncate">
                      {p1DisplayEpithet}
                    </p>
                    <div className="mt-1.5 flex lp:hidden flex-wrap gap-1 text-[10px] font-bold">
                      <span className="px-1.5 py-0.5 rounded bg-slate-900/90 border border-amber-400/25 text-amber-200 whitespace-nowrap">
                        {(profile?.loadouts?.[p1Id]?.equippedCustomSkills?.length ?? 0)}{' '}
                        {isEn ? 'Custom Skills' : 'Chiêu Tự Đặt'}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-900/90 border border-slate-700 text-slate-200 whitespace-nowrap">
                        {(profile?.loadouts?.[p1Id]?.equippedComboTechs?.length ?? 0)}{' '}
                        {isEn ? 'Combos' : 'Liên Chiêu'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Active 3v3 Squad Portraits Preview */}
                <div className="lp:hidden">
                  <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                    <span>{t('lobby.squadHeader', { format: teamFormat.toUpperCase() })}</span>
                    <button
                      type="button"
                      onClick={() => switchScreen('FIGHTERS')}
                      className="text-amber-300 hover:text-amber-200 font-semibold cursor-pointer"
                    >
                      {t('lobby.changeFighter')}
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(teamFormat === '3v3' ? [0, 1, 2] : [0]).map((idx) => {
                      const sqId = p1SquadIds[idx as 0 | 1 | 2];
                      const sqDisplayName = getLocalizedFighterName(sqId, lang);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setPickingSide(1);
                            setPickingRoleIdx(idx as 0 | 1 | 2);
                            switchScreen('FIGHTERS');
                          }}
                          className="group relative overflow-hidden rounded-lg border border-slate-700/90 hover:border-amber-400 bg-[#10182b] aspect-[4/5] cursor-pointer"
                        >
                          <CharacterPortrait
                            id={sqId}
                            alt={sqDisplayName}
                            className="w-full h-full"
                          />
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-1.5 py-1 text-left">
                            <div className="text-[10px] font-bold text-white truncate">
                              {sqDisplayName}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Quick 3D Action Tools */}
                <div className="flex lp:hidden flex-col gap-1.5 pt-2 border-t border-amber-400/15">
                  <button
                    type="button"
                    onClick={() => onInspectHero(p1Id)}
                    className="w-full flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 hover:from-amber-200 hover:to-amber-400 text-stone-950 text-xs font-black cursor-pointer whitespace-nowrap shadow-[0_0_12px_rgba(251,191,36,0.22)]"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('lobby.inspectHero')}</span>
                  </button>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={onTestShowcaseAwaken}
                      className="flex-1 min-w-fit flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border border-amber-400/25 bg-[#0e162c] hover:border-amber-300 text-amber-200 text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
                      <span>{t('lobby.transform3d')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenMoveList}
                      className="flex-1 min-w-fit flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border border-slate-700/80 bg-[#0e162c] hover:border-amber-400/50 text-slate-200 text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <BookOpen className="w-3 h-3 text-amber-300 shrink-0" />
                      <span>{t('lobby.moveList')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onToggleVideoRecord}
                      className={`flex-1 min-w-fit flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                        isRecordingVideo
                          ? 'border-rose-400 bg-rose-600 text-white'
                          : 'border-slate-700/80 bg-[#0e162c] hover:border-amber-400/50 text-slate-200'
                      }`}
                    >
                      <Film className="w-3 h-3 shrink-0" />
                      <span>
                        {isRecordingVideo ? t('lobby.saveWebm') : t('lobby.recordF9')}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Right Column: Compact Utility Bar + Sleek Vertical Naval-Gold Feature Dock */}
            <div className="pointer-events-auto sm:ml-auto min-w-0 max-h-full flex-1 flex flex-col items-end gap-2">
              {/* Top-Right Compact Utility Controls */}
              <div className="flex flex-wrap items-center justify-end gap-1.5 max-w-full">
                {!zenHidden && (
                  <>
                    <button
                      type="button"
                      data-testid="open-landing-page-btn"
                      onClick={() => {
                        if (onOpenLandingPage) {
                          onOpenLandingPage();
                        } else {
                          window.dispatchEvent(new CustomEvent('gld:open-landing-page'));
                        }
                      }}
                      className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-amber-400/30 bg-[#090f1f]/90 hover:border-amber-300 text-xs font-bold text-amber-200 hover:text-amber-100 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Globe className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>{isEn ? 'Official Website' : 'Trang Chủ Giới Thiệu'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenLiveOps('QUESTS_LOGIN')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-amber-400/30 bg-[#090f1f]/90 hover:border-amber-300 text-xs font-bold text-amber-200 hover:text-amber-100 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>{isEn ? 'Quests & 7D' : 'Nhiệm Vụ 7 Ngày'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenLiveOps('LEADERBOARD')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-amber-400/25 bg-[#090f1f]/90 hover:border-amber-300 text-xs font-bold text-slate-200 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>{t('lobby.top100')}</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={
                    muted
                      ? isEn
                        ? 'Unmute audio'
                        : 'Bật âm thanh'
                      : isEn
                        ? 'Mute audio'
                        : 'Tắt âm thanh'
                  }
                  className="p-1.5 rounded-lg border border-amber-400/25 bg-[#090f1f]/90 text-slate-200 hover:border-amber-300 hover:text-white cursor-pointer"
                >
                  {muted ? (
                    <VolumeX className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-amber-300" />
                  )}
                </button>
                {onZoomLobby && (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onZoomLobby(-0.14)}
                      aria-label={isEn ? 'Zoom in 3D lobby' : 'Phóng to sảnh 3D'}
                      title={isEn ? 'Zoom In' : 'Phóng to'}
                      className="p-1.5 rounded-lg border border-amber-400/25 bg-[#090f1f]/90 text-amber-300 hover:border-amber-400 cursor-pointer"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onZoomLobby(0.14)}
                      aria-label={isEn ? 'Zoom out 3D lobby' : 'Thu nhỏ sảnh 3D'}
                      title={isEn ? 'Zoom Out' : 'Thu nhỏ'}
                      className="p-1.5 rounded-lg border border-amber-400/25 bg-[#090f1f]/90 text-amber-300 hover:border-amber-400 cursor-pointer"
                    >
                      <ZoomOut className="w-4 h-4" />
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setZenHidden((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-400/25 bg-[#090f1f]/90 text-xs font-semibold text-slate-200 hover:border-amber-300 hover:text-white cursor-pointer whitespace-nowrap"
                >
                  {zenHidden ? (
                    <ChevronUp className="w-3.5 h-3.5 text-amber-300" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-amber-300" />
                  )}
                  <span>{zenHidden ? t('lobby.showHud') : t('lobby.zen3d')}</span>
                </button>
              </div>

              {/* Cohesive Naval-Gold Vertical Feature Dock (Friends, Pets, Mastery 100M, Wanted Poster) */}
              {!zenHidden && (
                <aside
                  aria-label={isEn ? 'Captain Feature Dock' : 'Đài Chỉ Huy Thuyền Trưởng'}
                  className="hidden md:flex lp:hidden flex-col gap-1.5 w-[268px] max-h-full min-h-0 overflow-y-auto no-scrollbar rounded-2xl border border-amber-400/30 bg-[#090f1f]/95 p-2 shadow-[0_14px_40px_rgba(3,5,14,0.78)]"
                >
                  <div className="flex items-center justify-between px-2 pt-0.5 pb-0.5 text-[9px] font-black uppercase tracking-[0.16em] text-amber-300/80">
                    <span>{isEn ? 'Captain Dock' : 'Đài Chỉ Huy Hải Tặc'}</span>
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  </div>

                  {/* 0. Account Level Lv. 1-100 & Road to > 3B Yonko / > 6B Pirate King Bounty Hub */}
                  <button
                    type="button"
                    data-testid="dock-account-progression-btn"
                    onClick={() => openAccountProgressionHub()}
                    className="group flex flex-col gap-1.5 rounded-xl border border-amber-400/40 bg-gradient-to-r from-[#18132c] via-[#111c37] to-[#1a1020] hover:border-amber-300 px-2.5 py-2 text-left transition-all cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-300/60 bg-amber-400/15 font-mono text-[10px] font-black text-amber-200">
                          L{accountProgression.levelState.level}
                        </span>
                        <span className="min-w-0 flex flex-col leading-tight">
                          <span className="truncate text-xs font-black text-amber-100 group-hover:text-amber-200">
                            {isEn
                              ? `Lv.${accountProgression.levelState.level}/100 · Bounty Road`
                              : `Cấp ${accountProgression.levelState.level}/100 · Lộ Trình Truy Nã`}
                          </span>
                          <span
                            className={`truncate text-[10px] font-bold ${
                              pirateKingUnlocked ? 'text-amber-300' : 'text-rose-300'
                            }`}
                          >
                            {pirateKingUnlocked
                              ? isEn
                                ? '👑 > 6B ฿ → Pirate King!'
                                : '👑 > 6 Tỷ ฿ → Vua Hải Tặc!'
                              : accountProgression.yonkoUnlocked
                                ? isEn
                                  ? '> 6B ฿ → Pirate King'
                                  : '> 6 Tỷ ฿ → Vua Hải Tặc'
                                : isEn
                                  ? '> 3B ฿ → Yonko · > 6B ฿ → PK'
                                  : '> 3 Tỷ ฿ → Tứ Hoàng'}
                          </span>
                        </span>
                      </span>
                      {accountProgression.totalClaimableCount > 0 ? (
                        <span className="shrink-0 rounded-full bg-rose-500 px-1.5 py-0.5 font-mono text-[10px] font-black text-white">
                          {accountProgression.totalClaimableCount}
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-md border border-amber-400/35 bg-amber-400/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-200">
                          {(accountProgression.yonkoUnlocked
                            ? pirateKingProgressPct
                            : accountProgression.yonkoProgressPct
                          ).toFixed(0)}
                          %
                        </span>
                      )}
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-950/90">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(
                            4,
                            accountProgression.yonkoUnlocked
                              ? pirateKingProgressPct
                              : accountProgression.yonkoProgressPct
                          )}%`,
                          background: pirateKingUnlocked
                            ? 'linear-gradient(90deg, #f59e0b, #fde047)'
                            : accountProgression.yonkoUnlocked
                              ? 'linear-gradient(90deg, #ef4444, #fbbf24)'
                              : 'linear-gradient(90deg, #38bdf8, #f97316, #ef4444)',
                        }}
                      />
                    </div>
                  </button>

                  {/* 1. Friends & Captain Dossier */}
                  <button
                    type="button"
                    data-testid="open-friends-hub-btn"
                    onClick={() => {
                      onOpenLiveOps(null);
                      if (onOpenFriendsHub) {
                        onOpenFriendsHub('FRIENDS');
                      } else {
                        window.dispatchEvent(new CustomEvent('gld:open-friends-hub'));
                      }
                    }}
                    className="group flex items-center justify-between gap-2 rounded-xl border border-amber-400/20 bg-[#0d162c]/90 hover:bg-[#13203f] hover:border-amber-300/65 px-2.5 py-2 text-left transition-all cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-400/35 bg-amber-400/10 text-amber-300 group-hover:bg-amber-400/20">
                        <Users className="w-3.5 h-3.5" />
                      </span>
                      <span className="truncate text-xs font-bold text-slate-100 group-hover:text-amber-200">
                        {isEn ? 'Friends & Profile' : 'Bạn Bè & Hồ Sơ'}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-md border border-sky-400/35 bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-200">
                      Online
                    </span>
                  </button>

                  {/* 2. Companion Pet Sanctuary */}
                  <button
                    type="button"
                    data-testid="open-pet-sanctuary-btn"
                    onClick={() =>
                      guardGuestFeature(
                        'Đăng nhập Hải Tặc để mở Thú Cưng Đồng Hành!',
                        'Sign in as a Pirate to access Companion Pets!',
                        () => {
                          onOpenLiveOps(null);
                          setPetModalOpen(true);
                        }
                      )
                    }
                    className="group flex items-center justify-between gap-2 rounded-xl border border-amber-400/20 bg-[#0d162c]/90 hover:bg-[#13203f] hover:border-amber-300/65 px-2.5 py-2 text-left transition-all cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-400/35 bg-amber-400/10 text-amber-300 group-hover:bg-amber-400/20">
                        <CompanionPawIcon className="w-3.5 h-3.5" />
                      </span>
                      <span className="truncate text-xs font-bold text-slate-100 group-hover:text-amber-200">
                        {isEn ? 'Companion Pets' : 'Thú Cưng Đồng Hành'}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-md border border-amber-400/35 bg-amber-400/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-200">
                      {equippedPetMeta ? `Lv.${equippedPetLevel}` : `${ownedPets.length}/10`}
                    </span>
                  </button>

                  {/* 2B. 3D Pirate Ship Dockyard (Chiến Hạm · Xưởng Thuyền 3D) */}
                  <button
                    type="button"
                    data-testid="open-ship-dock-btn"
                    onClick={() =>
                      guardGuestFeature(
                        'Đăng nhập Hải Tặc để mở Xưởng Chiến Hạm 3D!',
                        'Sign in as a Pirate to open the 3D Flagship Dockyard!',
                        () => {
                          onOpenLiveOps(null);
                          setShipModalOpen(true);
                        }
                      )
                    }
                    className="group flex items-center justify-between gap-2 rounded-xl border border-amber-400/35 bg-[#0d162c]/95 hover:bg-[#13203f] hover:border-amber-300/75 px-2.5 py-2 text-left transition-all cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                      <span className="relative h-8 w-11 shrink-0 overflow-hidden rounded-lg border border-amber-300/60 bg-slate-950 shadow">
                        <img
                          src={resolveShipArtworkPath(equippedShipEntry)}
                          alt={equippedShipDisplayName}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </span>
                      <span className="min-w-0 flex-1 flex flex-col leading-tight overflow-hidden">
                        <span className="truncate text-xs font-bold text-slate-100 group-hover:text-amber-200">
                          {isEn ? 'Flagship · Ship Dock' : 'Chiến Hạm · Xưởng Thuyền'}
                        </span>
                        <span className="truncate text-[10px] font-semibold text-amber-300/90">
                          {equippedShipDisplayName}
                        </span>
                      </span>
                    </span>
                    <span className="shrink-0 rounded-md border border-cyan-400/40 bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-cyan-200">
                      Lv.{equippedShipLevel}
                    </span>
                  </button>

                  {/* 3. Devil Fruit & Haki Mastery (100M Beri) */}
                  <button
                    type="button"
                    data-testid="open-mastery-zone-btn"
                    onClick={() => openMasteryZone(p1Id)}
                    className="group flex items-center justify-between gap-2 rounded-xl border border-amber-400/25 bg-[#0d162c]/90 hover:bg-[#13203f] hover:border-amber-300/70 px-2.5 py-2 text-left transition-all cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-400/35 bg-amber-400/10 text-amber-300 group-hover:bg-amber-400/20">
                        <Flame className="w-3.5 h-3.5" />
                      </span>
                      <span className="truncate text-xs font-bold text-slate-100 group-hover:text-amber-200">
                        {isEn ? 'Haki & DF Mastery' : 'Tinh Luyện Haki & DF'}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-md border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                      100M ฿
                    </span>
                  </button>

                  {/* 4. Wanted Poster & Invite Code */}
                  <button
                    type="button"
                    onClick={onOpenWantedPoster}
                    className="group flex items-center justify-between gap-2 rounded-xl border border-amber-400/20 bg-[#0d162c]/90 hover:bg-[#13203f] hover:border-amber-300/65 px-2.5 py-2 text-left transition-all cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-400/35 bg-amber-400/10 text-amber-300 group-hover:bg-amber-400/20">
                        <Share2 className="w-3.5 h-3.5" />
                      </span>
                      <span className="truncate text-xs font-bold text-slate-100 group-hover:text-amber-200">
                        {isEn ? 'Wanted & Invite' : 'Lệnh Truy Nã & Mã Mời'}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-md border border-slate-700 bg-slate-900/90 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-300">
                      PNG
                    </span>
                  </button>
                </aside>
              )}
            </div>
          </div>

          {/* Bottom Showcase Bar: Stage Selector + Primary Battle Launch */}
          {!zenHidden && (
            <div className="phone-dock relative z-10 pointer-events-auto flex flex-wrap items-end justify-between gap-3">
              {/* Bottom-left stack: BGM + Feature Tour pills cleanly above Stage Selector */}
              {(() => {
                const livePingMs = Number.isFinite(rtState.pingMs)
                  ? Math.max(1, Math.round(rtState.pingMs))
                  : 0;
                const pingStyle = getLobbyPingStyle(livePingMs);
                const stageMeta = LOBBY_STAGE_VISUAL_META[stage];
                const thumbSrc = stageMeta?.artworkPath ?? `/assets/maps/map_${stage}.jpg`;
                return (
                  <div className="flex flex-col gap-2 lp:gap-1.5 w-full sm:w-auto sm:min-w-[330px] lp:min-w-[300px] max-w-[min(100%,480px)]">
                    <div className="flex flex-wrap items-center gap-2">
                      <LobbyMusicToggle lang={lang} compact />
                      <PhoneControls en={isEn} />
                      {onOpenFeatureTour && (
                        <button
                          type="button"
                          data-testid="open-feature-tour-btn"
                          onClick={onOpenFeatureTour}
                          className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-slate-950/90 px-3 py-1.5 text-[11px] font-black text-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.2)] backdrop-blur-md transition hover:border-amber-300 hover:bg-amber-500/20 hover:text-white cursor-pointer"
                        >
                          <span>✨</span>
                          <span>{isEn ? 'Feature Tour' : 'Khám Phá Game'}</span>
                        </button>
                      )}
                    </div>
                    <div className="w-full rounded-2xl border border-amber-400/30 bg-[#090f1f]/95 px-3.5 py-2.5 lp:p-1.5 shadow-[0_10px_34px_rgba(3,5,14,0.75)]">
                    <div className="flex lp:hidden items-center justify-between gap-2 text-[11px] font-semibold mb-1.5 min-w-0">
                      <div className="flex items-center gap-1.5 text-amber-200/90 min-w-0">
                        <span
                          className={`h-2 w-2 rounded-full animate-pulse shrink-0 ${pingStyle.dotClass}`}
                        />
                        <span className="truncate">
                          {rtState.onlinePlayers > 1
                            ? isEn
                              ? `3D Arena · ${rtState.onlinePlayers.toLocaleString('en-US')} online`
                              : `Sàn Đấu 3D · ${rtState.onlinePlayers.toLocaleString('en-US')} trực tuyến`
                            : isEn
                              ? '3D Arena · Ready to fight'
                              : 'Sàn Đấu 3D · Sẵn sàng chiến'}
                        </span>
                      </div>
                      <span
                        data-testid="lobby-live-ping"
                        title={
                          isEn
                            ? `Live server latency: ${livePingMs}ms`
                            : `Độ trễ máy chủ trực tiếp: ${livePingMs}ms`
                        }
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border font-mono text-[10px] font-black tabular-nums whitespace-nowrap shrink-0 ${pingStyle.pillClass}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${pingStyle.dotClass}`} />
                        <span>{livePingMs > 0 ? `${livePingMs}ms` : '--ms'}</span>
                      </span>
                    </div>
                    <button
                      type="button"
                      data-testid="lobby-map-picker-btn"
                      onClick={() => setMapPickerOpen(true)}
                      aria-expanded={mapPickerOpen}
                      className="w-full flex items-center justify-between gap-2.5 px-2.5 py-1.5 rounded-xl border border-amber-400/45 bg-[#0d1528]/95 hover:bg-[#13203b] hover:border-amber-300 text-left transition-all cursor-pointer group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`relative w-15 h-9 rounded-lg overflow-hidden border border-amber-300/45 shrink-0 bg-gradient-to-br ${
                            stageMeta?.gradient ?? 'from-slate-800 to-slate-950'
                          }`}
                        >
                          {!failedMapThumbs[stage] && (
                            <img
                              src={thumbSrc}
                              alt={stageLabel(stage)}
                              decoding="async"
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                              onError={() =>
                                setFailedMapThumbs((prev) =>
                                  prev[stage] ? prev : { ...prev, [stage]: true }
                                )
                              }
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{
                                backgroundColor: STAGE_DOT_COLORS[stage as string] ?? '#fbbf24',
                              }}
                            />
                            <span className="text-xs font-black text-amber-200 group-hover:text-amber-100 truncate">
                              {stageLabel(stage)}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {isEn ? stageMeta?.arcPillEn : stageMeta?.arcPillVi} ·{' '}
                            {LOBBY_STAGE_LIST.length} {isEn ? 'Arenas' : 'Đấu Trường'}
                          </div>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400/15 border border-amber-400/40 group-hover:bg-amber-400 group-hover:text-stone-950 text-[11px] font-bold text-amber-300 transition-colors shrink-0 whitespace-nowrap">
                        <span>{isEn ? 'Change Map' : 'Đổi Map'}</span>
                        <ChevronDown className="w-3.5 h-3.5" />
                      </span>
                    </button>
                    </div>
                  </div>
                );
              })()}

              {/* Dominant Focal Anchor: Free Training Lab CTA (Always Open) + Mode / Battle CTAs */}
              <div className="phone-actions flex flex-wrap items-center justify-end gap-2.5 ml-auto">
                <button
                  type="button"
                  data-testid="lobby-launch-training-btn"
                  onClick={() => {
                    dispatchSpecialModeLaunch({ specialMode: 'NONE' });
                    onStart({ offlineKind: 'training' });
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-sky-300/70 bg-gradient-to-r from-sky-900/95 via-indigo-900/95 to-cyan-900/95 hover:border-sky-200 hover:brightness-115 text-sky-100 font-black text-xs shadow-xl cursor-pointer whitespace-nowrap"
                >
                  <span className="phone-short">{isEn ? 'Training' : 'Đấu tập'}</span>
                  <span>
                    {isEn
                      ? '🥊 Free Training Lab (No Login)'
                      : '🥊 Đấu Tập Thử Tướng (Miễn Phí)'}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="lobby-launch-moba-bot-demo"
                  onClick={() => {
                    dispatchSpecialModeLaunch({ specialMode: 'NONE' });
                    onStartMobaBotDemo?.(selectedMobaMapTheme);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-3 rounded-xl border border-emerald-400/55 bg-gradient-to-r from-emerald-950/95 via-teal-950/95 to-cyan-950/95 hover:border-emerald-300 hover:brightness-110 text-emerald-200 font-black text-xs shadow-xl cursor-pointer whitespace-nowrap"
                >
                  <span className="phone-short">{isEn ? '5v5 bots' : '5v5 Bot'}</span>
                  <span>
                    {isEn
                      ? '🗺️ Normal 5v5 vs Bots (Map Demo)'
                      : '🗺️ Đấu Thường 5vs5 vs Bot (Demo Map)'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => switchScreen('MODES')}
                  className="px-3.5 py-3 rounded-xl border border-amber-400/40 bg-[#090f1f]/95 hover:bg-[#131f3a] hover:border-amber-300 text-amber-200 font-bold text-xs shadow-xl cursor-pointer whitespace-nowrap"
                >
                  <span className="phone-short">{isEn ? 'Modes' : 'Chế độ'}</span>
                  <span>{t('lobby.changeMode', {
                    mode:
                      mode === '1p_ai'
                        ? t('lobby.modeAi')
                        : mode === '2p_local'
                          ? t('lobby.mode2p')
                          : t('lobby.modeTraining'),
                  })}</span>
                </button>
                <button
                  type="button"
                  data-start="true"
                  onClick={() => {
                    dispatchSpecialModeLaunch({ specialMode: 'NONE' });
                    onStart();
                  }}
                  className="flex items-center gap-2.5 px-7 py-3 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-orange-500 hover:brightness-110 active:translate-y-0.5 text-white border-2 border-amber-300 font-display text-base xl:text-lg font-black tracking-wider shadow-[0_4px_0_#7f1d1d,0_0_26px_rgba(239,68,68,0.45)] cursor-pointer whitespace-nowrap"
                >
                  <span className="phone-short">{isEn ? 'Battle' : 'Vào trận'}</span>
                  <Swords className="w-5 h-5" />
                  <span>{t('lobby.startBattle')}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SCREEN 2: FULL-PAGE ANIME FIGHTER PORTRAIT GALLERY & SQUAD BUILDER    */}
      {/* ===================================================================== */}
      {hubScreen === 'FIGHTERS' && !activeLiveOpsModal && (
        <div
          data-testid="fighters-page"
          className="pointer-events-auto flex-1 min-h-0 overflow-y-auto lg:overflow-hidden bg-[#080d18]/92 px-3.5 sm:px-6 pt-3 sm:pt-4 short:pt-2.5 lg:pb-4 short:pb-2.5 flex flex-col gap-3 max-lg:gap-2.5 short:gap-2"
        >
          {phone && !phoneDetail && <>
            <div className="sea-tools">
              <label><RosterSearch size={16}/><input type="search" aria-label={isEn ? 'Search heroes' : 'Tìm tướng'} placeholder={isEn ? 'Search heroes' : 'Tìm tướng'} value={heroSearch} onChange={e => setHeroSearch(e.target.value)}/></label>
              <select aria-label={isEn ? 'Squad slot' : 'Vị trí đội hình'} value={pickingSide === 2 ? 3 : pickingRoleIdx}
                onChange={e => {
                  const slot = Number(e.target.value);
                  setPickingSide(slot === 3 ? 2 : 1);
                  setPickingRoleIdx(slot === 3 ? 0 : slot as 0 | 1 | 2);
                }}>
                <option value={0}>{isEn ? 'Lead' : 'Đội trưởng'} · {getCallName(p1SquadIds[0], lang)}</option>
                {teamFormat === '3v3' && [1,2].map(i => <option key={i} value={i}>{isEn ? 'Assist' : 'Hỗ trợ'} {i} · {getCallName(p1SquadIds[i], lang)}</option>)}
                <option value={3}>{isEn ? 'Opponent' : 'Đối thủ'} · {getCallName(p2SquadIds[0], lang)}</option>
              </select>
              <button type="button" aria-expanded={filtersOpen} data-active={filtersOpen || tierFilter !== 'ALL' || ownFilter !== 'ALL' || eraFilter !== 'ALL_ERAS'} onClick={() => setFiltersOpen(v => !v)}><RosterFilter size={16}/>{isEn ? 'Filter' : 'Lọc'}</button>
            </div>
            {filtersOpen && <div className="sea-filters">
              <select aria-label={isEn ? 'Ownership' : 'Sở hữu'} value={ownFilter} onChange={e=>setOwnFilter(e.target.value as OwnFilter)}>
                <option value="ALL">{isEn ? 'All' : 'Tất cả'}</option><option value="MINE">{isEn ? 'Owned' : 'Đã có'}</option><option value="LOCKED">{isEn ? 'Missing' : 'Chưa có'}</option>
              </select>
              <select aria-label={isEn ? 'Tier' : 'Hạng'} value={tierFilter} onChange={e=>setTierFilter(e.target.value as typeof tierFilter)}>
                <option value="ALL">{isEn ? 'All tiers' : 'Mọi hạng'}</option>
                {[...EXCITEMENT_TIER_ORDER].reverse().map(tier=><option key={tier}>{tier}</option>)}
              </select>
              <select aria-label={isEn ? 'Era' : 'Thời kỳ'} value={eraFilter} onChange={e=>setEraFilter(e.target.value as RosterEraFilter)}>
                <option value="ALL_ERAS">{isEn ? 'All eras' : 'Mọi thời kỳ'}</option>
                <option value="PRE_TS">{isEn ? 'Pre-skip' : 'Trước 2 năm'}</option>
                <option value="POST_TS">{isEn ? 'New World' : 'Tân thế giới'}</option>
              </select>
              <button type="button" onClick={clearPhoneFilters}>{isEn ? 'Reset' : 'Đặt lại'}</button>
            </div>}
            <HeroRoleBar value={roleFilter} onChange={setRoleFilter} counts={roleCounts} total={characters.length} isEn={isEn} />
          </>}
          {phone && <div className="sea-grid" hidden={phoneDetail} key={[roleFilter,ownFilter,eraFilter,tierFilter,heroSearch].join(':')}>
            {phoneCards.length === 0 && <button type="button" className="sea-empty" onClick={clearPhoneFilters}>
              {isEn ? 'No results · Clear filters' : 'Không tìm thấy tướng · Xóa bộ lọc'}
            </button>}
            {phoneCards.map(({ item, name, id }) => {
              const fm = item.kind === 'FORM' ? item.form : null;
              const selected = id === (pickingSide === 1 ? p1SquadIds[pickingRoleIdx] : p2SquadIds[0]);
              const available = playableSet.has(id) && (!fm || (profile?.loadouts?.[id]?.unlockedMaxAwakenTier ?? (id === 'luffy' ? 2 : 1)) >= fm.requiredAwakenTier);
              return <button key={fm?.id ?? id} type="button" className="sea-card" data-selected={selected && !fm} data-tier={item.tier}
                data-char-p1={pickingSide === 1 && !fm ? id : undefined} data-char-p2={pickingSide === 2 && !fm ? id : undefined}
                onClick={() => {
                  if (fm) handleArmoryFormClick(id, fm.formTierIndex, fm.subMode);
                  else { handleArmoryFocus(id); setPhoneDetail(true); }
                }}>
                <CharacterPortrait id={id} alt="" formId={fm?.formPortraitId} isGear5={fm?.id === 'luffy_gear5'} className="absolute inset-0 w-full h-full" imgClassName="w-full h-full object-cover object-[50%_18%]"/>
                <b>{item.tier}</b>
                <i>{available ? selected && !fm ? <Check size={15}/> : <Shield size={13}/> : <Lock size={13}/>}</i>
                <span>{name}</span>
              </button>;
            })}
          </div>}
          {!phone && <>
          {/* Gallery Top Controls: Title + 100M Mastery CTA + P1 / P2 Squad Slot Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3 max-lg:gap-2 pb-3 max-lg:pb-2.5 short:pb-2 border-b border-slate-800">
            <div className="flex flex-wrap items-center gap-3 max-lg:gap-2">
              <h1 className="font-display text-2xl max-sm:text-lg lp:text-lg short:text-xl font-black text-white">
                {t('roster.title')}
              </h1>

              <button
                type="button"
                data-testid="fighters-open-mastery-zone-btn"
                onClick={() => openMasteryZone(focusedArmoryId)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-400/45 bg-[#0c1428] hover:border-amber-300 hover:bg-[#131f3d] text-amber-200 font-black text-xs shadow-lg cursor-pointer whitespace-nowrap"
              >
                <Flame className="w-4 h-4 text-amber-400" />
                <span>
                  {isOriginalHeroEdition()
                    ? isEn
                      ? 'Core & Sovereign Mastery'
                      : 'Tinh Luyện Linh Hạch & Bá Khí'
                    : isEn
                      ? 'Devil Fruit & Haki'
                      : 'Tinh Luyện Trái Ác Quỷ & Haki'}
                </span>
              </button>
              <button
                type="button"
                data-testid="open-fighters-guide-btn"
                onClick={() => setSubTourScope('FIGHTERS')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-400/55 bg-amber-500/15 hover:bg-amber-400 hover:text-stone-950 text-amber-200 font-black text-xs cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'Guide' : 'Hướng dẫn'}</span>
              </button>
            </div>

            {/* P1 / P2 Squad Slot Buttons */}
            <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full max-lg:w-full max-lg:flex-nowrap max-lg:overflow-x-auto no-scrollbar">
              {(teamFormat === '3v3'
                ? [
                    { side: 1 as const, role: 0 as const, label: t('roster.slotP1Lead') },
                    { side: 1 as const, role: 1 as const, label: t('roster.slotP1Sub1') },
                    { side: 1 as const, role: 2 as const, label: t('roster.slotP1Sub2') },
                    { side: 2 as const, role: 0 as const, label: t('roster.slotP2') },
                  ]
                : [
                    { side: 1 as const, role: 0 as const, label: t('roster.slotP1Solo') },
                    { side: 2 as const, role: 0 as const, label: t('roster.slotP2') },
                  ]
              ).map((slotBtn) => {
                const active =
                  pickingSide === slotBtn.side && pickingRoleIdx === slotBtn.role;
                const currentCharId =
                  slotBtn.side === 1
                    ? p1SquadIds[slotBtn.role]
                    : p2SquadIds[slotBtn.role];
                const currentDisplayName = getCallName(currentCharId, lang);
                return (
                  <button
                    key={`${slotBtn.side}_${slotBtn.role}`}
                    type="button"
                    onClick={() => {
                      setPickingSide(slotBtn.side);
                      setPickingRoleIdx(slotBtn.role);
                    }}
                    className={`flex items-center gap-2 max-w-full max-lg:shrink-0 max-lg:max-w-[72vw] px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-amber-400 text-stone-950 border-amber-200'
                        : 'bg-[#11192d] text-slate-200 border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    <CharacterPortrait
                      id={currentCharId}
                      className="w-6 h-6 rounded object-cover shrink-0"
                    />
                    <span className="min-w-0 truncate">
                      {slotBtn.label}: {currentDisplayName}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <HeroRoleBar value={roleFilter} onChange={setRoleFilter} counts={roleCounts} total={characters.length} isEn={isEn} />

          {/* Tier Tabs + Era Filter + Custom VRM Loader */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Tier Tabs with Exact Counts per Tier */}
            <div className="flex flex-wrap items-center gap-1.5 max-lg:w-full max-lg:flex-nowrap max-lg:overflow-x-auto no-scrollbar *:shrink-0 short:[&_button]:px-2.5 short:[&_button]:py-1">
              <OwnFilterChips
                value={ownFilter}
                onChange={setOwnFilter}
                mine={permanentlyOwnedSet.size}
                missing={Math.max(0, characters.length - permanentlyOwnedSet.size)}
                isEn={isEn}
              />
              <button
                type="button"
                data-testid="roster-tier-ALL"
                onClick={() => setTierFilter('ALL')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                  tierFilter === 'ALL'
                    ? 'bg-amber-400 text-stone-950 shadow-[0_0_12px_rgba(251,191,36,0.3)]'
                    : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                }`}
              >
                {isEn ? 'All tiers' : 'Mọi hạng'} <span className="opacity-60">{countByTier('ALL')}</span>
              </button>
              {[...EXCITEMENT_TIER_ORDER].reverse().filter((k) => countByTier(k) > 0 || k === tierFilter).map((tierKey) => (
                <button
                  key={tierKey}
                  type="button"
                  data-testid={`roster-tier-${tierKey}`}
                  onClick={() => setTierFilter(tierKey)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                    tierFilter === tierKey
                      ? 'bg-amber-400 text-stone-950 shadow-[0_0_12px_rgba(251,191,36,0.3)]'
                      : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                  }`}
                >
                  {tierKey} <span className="opacity-60">{countByTier(tierKey)}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
              {/* Era Filter Chips: All Eras | Pre-Time-Skip | New World & Legends */}
              <div
                role="group"
                aria-label={isEn ? 'Pirate Era Filter' : 'Bộ lọc Kỷ Nguyên Hải Tặc'}
                className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-amber-400/25 bg-[#0b1224]/95 p-1 max-lg:max-w-full max-lg:flex-nowrap max-lg:overflow-x-auto no-scrollbar *:shrink-0"
              >
                {(
                  [
                    {
                      id: 'ALL_ERAS' as const,
                      testId: 'roster-era-ALL_ERAS',
                      label: isEn ? 'Any era' : 'Mọi thời kỳ',
                      count: countByEra('ALL_ERAS'),
                    },
                    {
                      id: 'PRE_TS' as const,
                      testId: 'roster-era-PRE_TS',
                      label: isEn ? 'First voyage' : 'Trước 2 năm',
                      count: countByEra('PRE_TS'),
                    },
                    {
                      id: 'POST_TS' as const,
                      testId: 'roster-era-POST_TS',
                      label: isEn ? 'New World' : 'Tân Thế Giới',
                      count: countByEra('POST_TS'),
                    },
                  ] as const
                ).map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    data-testid={chip.testId}
                    onClick={() => setEraFilter(chip.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      eraFilter === chip.id
                        ? 'bg-amber-400 text-stone-950 shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {chip.label} <span className="opacity-60">{chip.count}</span>
                  </button>
                ))}
              </div>

              {/* loading one's own model file is a thing of the big screen */}
              <div className="flex items-center gap-1.5 max-lg:hidden">
                <button
                  type="button"
                  onClick={() => vrmInputRef.current?.click()}
                  title={isEn ? 'Load your own .VRM / .GLB model' : 'Nạp mô hình .VRM / .GLB của bạn'}
                  aria-label={isEn ? 'Load your own .VRM / .GLB model' : 'Nạp mô hình .VRM / .GLB của bạn'}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0b1224] hover:bg-slate-800 border border-amber-400/30 text-amber-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5 text-amber-400" />
                  {customVrmLoaded && <span className="max-w-[140px] truncate">{customVrmName}</span>}
                </button>
                {customVrmLoaded && (
                  <button
                    type="button"
                    onClick={onClearVrm}
                    aria-label={isEn ? 'Remove custom model' : 'Gỡ model tùy chỉnh'}
                    className="p-1.5 rounded-lg bg-rose-950 text-rose-300 border border-rose-500/40 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          </>}
          {/* Main Split: Tall Portrait Cards Grid + Selected Fighter Dossier */}
          {(!phone || phoneDetail) && <div className="sea-split lg:flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-5 max-lg:gap-3">
            {/* Unified Base Heroes & Transformation Form Cards Grid */}
            {!phone && <div className="lg:col-span-8 xl:col-span-9 lg:overflow-y-auto lg:pr-1 flex flex-col gap-3.5">
              {rosterShelves.length === 0 && (
                <div className="col-span-full grid place-items-center gap-3 py-14 text-center text-sm text-slate-300" data-testid="roster-empty">
                  {isEn ? 'No hero matches these filters.' : 'Không có tướng nào khớp bộ lọc này.'}
                  <button type="button" onClick={() => { setRoleFilter('ALL'); setEraFilter('ALL_ERAS'); setTierFilter('ALL'); setOwnFilter('ALL'); }}
                    className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-black text-stone-950 cursor-pointer">
                    {isEn ? 'Show every hero' : 'Xem tất cả tướng'}
                  </button>
                </div>
              )}
              {rosterShelves.map((shelf) => (
                <RosterShelf
                  key={shelf.id}
                  id={shelf.id}
                  isEn={isEn}
                  isGuest={!isSignedInNow}
                  count={shelf.items.length}
                  owned={shelf.id === 'MINE' ? permanentlyOwnedSet.size : undefined}
                  total={shelf.id === 'MINE' ? characters.length : undefined}
                  grid="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3.5 content-start auto-rows-max"
                >
              {shelf.items.map((item) => {
                if (item.kind === 'BASE') {
                  const char = item.char;
                  const catalog = FIGHTER_CATALOG[char.id];
                  const isUnlocked = playableSet.has(char.id);
                  const isWeeklyFree = Boolean(
                    profile?.weeklyFreeFighters?.includes(char.id) &&
                      !profile?.ownedFighters?.includes(char.id) &&
                      char.id !== 'luffy'
                  );
                  const p1Role = p1SquadIds.indexOf(char.id);
                  const isP2Selected = p2Id === char.id;
                  const activeSlotId =
                    pickingSide === 1
                      ? p1SquadIds[pickingRoleIdx]
                      : p2SquadIds[pickingRoleIdx];
                  const isSlotSelected = activeSlotId === char.id;
                  const isFocused = focusedArmoryId === char.id;

                  return (
                    <ArmoryBaseHeroCard
                      key={`base_${char.id}`}
                      charId={char.id}
                      displayName={getLocalizedFighterName(char.id, lang)}
                      tierLabel={
                        isEn ? `Tier ${catalog?.tier ?? 'S'}` : `Hạng ${catalog?.tier ?? 'S'}`
                      }
                      accentColor={catalog?.accentColor ?? '#fcd34d'}
                      formsCount={char.forms.length}
                      goldPrice={pay(catalog?.goldPrice)}
                      diamondPrice={payHeroGems(char.id, catalog?.diamondPrice)}
                      isEn={isEn}
                      isUnlocked={isUnlocked}
                      isWeeklyFree={isWeeklyFree}
                      p1Role={p1Role}
                      isP2Selected={isP2Selected}
                      teamFormat={teamFormat}
                      pickingSide={pickingSide}
                      isFocused={isFocused}
                      isSlotSelected={isSlotSelected}
                      masteryPoints={heroMastery?.[char.id]?.points ?? 0}
                      onFocus={handleArmoryFocus}
                      onSelect={handleArmorySelect}
                      onDoubleActivate={handleArmoryDoubleActivate}
                    />
                  );
                }

                // ==================== CURATED LUFFY GEAR AWAKENING CARD ====================
                const fm = item.form;
                const isBaseOwned = permanentlyOwnedSet.has(fm.baseId);
                const unlockedMaxAwakenTier =
                  profile?.loadouts?.[fm.baseId]?.unlockedMaxAwakenTier ??
                  (fm.baseId === 'luffy' ? 2 : 1);
                const isFormUnlocked =
                  isBaseOwned && unlockedMaxAwakenTier >= fm.requiredAwakenTier;
                const upgradeCost = resolveFormUpgradeCost(fm);

                return (
                  <ArmoryFormHeroCard
                    key={`form_${fm.id}`}
                    fm={fm}
                    isEn={isEn}
                    isBaseOwned={isBaseOwned}
                    isFormUnlocked={isFormUnlocked}
                    unlockedMaxAwakenTier={unlockedMaxAwakenTier}
                    upgradeGold={upgradeCost.gold}
                    upgradeDiamonds={upgradeCost.diamonds}
                    onInspectForm={handleArmoryFormClick}
                  />
                );
              })}
                </RosterShelf>
              ))}
            </div>}

            {/* Right Selected Fighter Dossier & Customization Panel */}
            {(() => {
              const focusedSpec =
                charactersById.get(focusedArmoryId) ??
                (pickingSide === 1 ? p1Spec : p2Spec);
              const focusedCat = FIGHTER_CATALOG[focusedArmoryId] ?? FIGHTER_CATALOG.luffy;
              const focusedDisplayName = getLocalizedFighterName(focusedArmoryId, lang);
              const focusedCrit = getLocalizedCritPassive(focusedArmoryId, lang);
              const masteryMeta = CHARACTER_MASTERY_CATALOG[focusedArmoryId];
              const masteryLv = Math.max(
                0,
                Math.min(10, Math.floor(rawProfileMastery[focusedArmoryId] ?? 0))
              );
              const equippedCount = normalizeRuneSlots(
                profile?.loadouts?.[focusedArmoryId]?.equippedRuneIds
              ).filter(Boolean).length;
              const isFocusedOwned = playableSet.has(focusedArmoryId)
                ? permanentlyOwnedSet.has(focusedArmoryId)
                : false;
              const isFocusedWeeklyFree =
                Boolean(profile?.weeklyFreeFighters?.includes(focusedArmoryId)) &&
                !isFocusedOwned &&
                focusedArmoryId !== 'luffy';
              const isFocusedSelectable =
                pickingSide === 2 || isFocusedOwned || isFocusedWeeklyFree;
              const currentSlotFighterId =
                pickingSide === 1 ? p1SquadIds[pickingRoleIdx] : p2SquadIds[pickingRoleIdx];
              const isFocusedEquippedInSlot = currentSlotFighterId === focusedArmoryId;
              const focusedSlotLabel =
                pickingSide === 2
                  ? 'P2 / AI'
                  : pickingRoleIdx === 0
                    ? isEn
                      ? 'P1 Lead'
                      : 'P1 Chính'
                    : isEn
                      ? `Assist ${pickingRoleIdx}`
                      : `Hỗ Trợ ${pickingRoleIdx}`;

              return (
                <>
                <aside className="lg:col-span-4 xl:col-span-3 flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0e1526] p-4 lg:overflow-y-auto">
                  <div>
                    <div className="relative overflow-hidden rounded-xl border border-amber-400/40 aspect-[4/3]">
                      <CharacterPortrait
                        id={focusedArmoryId}
                        alt="Focused fighter portrait"
                        className="w-full h-full"
                        imgClassName="w-full h-full object-cover object-[50%_18%]"
                      />
                      <div className="absolute top-2.5 right-2.5">
                        {isFocusedEquippedInSlot ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/60 bg-black/80 px-2 py-0.5 text-[10px] font-black text-emerald-300">
                            <Check className="w-3 h-3" />
                            <span>{isEn ? 'Selected' : 'Đang chọn'}</span>
                          </span>
                        ) : isFocusedOwned ? (
                          <span className="rounded-md border border-emerald-400/40 bg-black/80 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                            {isEn ? '✓ Owned' : '✓ Đã sở hữu'}
                          </span>
                        ) : isFocusedWeeklyFree ? (
                          <span className="rounded-md border border-cyan-400/50 bg-black/80 px-2 py-0.5 text-[10px] font-bold text-cyan-300">
                            {isEn ? 'Weekly Free' : 'Xoay tua tuần'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/50 bg-black/85 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                            <Lock className="w-3 h-3" />
                            <span>{isEn ? 'Not Owned' : 'Chưa sở hữu'}</span>
                          </span>
                        )}
                      </div>
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/65 to-transparent p-3 pt-8">
                        <div className="text-xs font-bold text-amber-300">
                          {isEn ? `PREVIEWING FOR ${focusedSlotLabel}` : `ĐANG XEM CHO ${focusedSlotLabel}`}
                        </div>
                        <div
                          className={`font-display font-black text-white leading-tight line-clamp-2 ${
                            focusedDisplayName.length > 26 ? 'text-base' : 'text-2xl'
                          }`}
                        >
                          {focusedDisplayName}
                        </div>
                        <div className="text-[11px] font-medium text-slate-300 line-clamp-2 leading-snug">
                          {getLocalizedFighterArchetype(focusedArmoryId, lang)}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 space-y-2">
                      <MasteryProgress record={heroMastery?.[focusedArmoryId]} isEn={isEn} />
                      <RiftBuilds key={focusedArmoryId} hero={focusedArmoryId} en={isEn} />
                      <div className="rounded-lg border border-amber-400/30 bg-[#12192f] p-2.5 text-[11px] space-y-1">
                        <div className="flex items-center justify-between font-bold text-amber-300">
                          <span>
                            {isEn
                              ? `ATK ${focusedCat.combatStats.attackPower} · Crit ${focusedCat.combatStats.critRatePct}%`
                              : `Công ${focusedCat.combatStats.attackPower} · Chí Mạng ${focusedCat.combatStats.critRatePct}%`}
                          </span>
                          <span className="text-cyan-300">
                            {equippedCount}/18 {isEn ? 'Runes' : 'Ngọc'}
                          </span>
                        </div>
                        <div className="text-slate-300 leading-snug">
                          <strong className="text-white">{focusedCrit.name}:</strong>{' '}
                          {focusedCrit.description}
                        </div>
                        {pickingSide === 1 && !isFocusedOwned && !isFocusedWeeklyFree && (
                          <div className="pt-1 border-t border-white/10 flex items-center justify-between font-bold text-amber-200">
                            <span>{isEn ? 'Unlock Cost:' : 'Giá mở khóa:'}</span>
                            <span>
                              {pay(focusedCat?.goldPrice).toLocaleString('en-US')}{' '}
                              {isEn ? 'Gold' : 'Vàng'} / {focusedCat ? <HeroGems id={focusedCat.id} base={focusedCat.diamondPrice} /> : 0}{' '}
                              {isEn ? 'Gems' : 'KC'}
                            </span>
                          </div>
                        )}
                      </div>

                      {masteryMeta && (
                        <button
                          type="button"
                          onClick={() => openMasteryZone(focusedArmoryId)}
                          className="w-full rounded-lg border border-purple-400/40 bg-gradient-to-r from-purple-950/60 via-slate-900 to-rose-950/50 hover:border-amber-400 p-2.5 text-left text-[11px] transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between font-black text-amber-300">
                            <span className="inline-flex items-center gap-1">
                              {masteryMeta.path === 'DEVIL_FRUIT' ? (
                                <>
                                  <Sparkles className="w-3 h-3 text-purple-300 shrink-0" />
                                  <span>
                                    {isEn ? 'Devil Fruit Awakening' : 'Thức Tỉnh Trái Ác Quỷ'}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <Zap className="w-3 h-3 text-amber-300 shrink-0" />
                                  <span>
                                    {isEn ? 'Three-Color Haki' : 'Tôi Luyện Tam Sắc Haki'}
                                  </span>
                                </>
                              )}
                            </span>
                            <span className="font-mono text-cyan-300">
                              {isEn ? `Lv.${masteryLv}/10 →` : `Cấp ${masteryLv}/10 →`}
                            </span>
                          </div>
                          <div className="mt-0.5 text-slate-200 font-semibold truncate">
                            {isEn ? masteryMeta.powerNameEn : masteryMeta.powerNameVi}
                          </div>
                        </button>
                      )}

                      <div className="text-xs font-semibold text-slate-300">
                        {isEn
                          ? 'Awakening & Transformation Tiers:'
                          : 'Các Cấp Biến Hình & Thức Tỉnh:'}
                      </div>
                      <div className="flex flex-col gap-1.5">
                        {focusedSpec.forms.map((fm) => (
                          <button
                            key={fm.id}
                            type="button"
                            onClick={() => triggerInspectHeroForm(focusedArmoryId, fm.tier)}
                            className="flex items-center justify-between rounded-lg border border-slate-800 hover:border-amber-400/60 bg-[#131c33] px-3 py-1.5 text-xs text-left cursor-pointer"
                          >
                            <span className="font-bold text-white truncate">
                              {getLocalizedFormName(fm.id, fm.name, lang)}
                            </span>
                            <span className="font-mono text-[11px] text-amber-300 shrink-0">
                              {isEn ? `Key [${fm.hotkey}]` : `Phím [${fm.hotkey}]`}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-800 flex flex-col gap-2">
                    {isFocusedEquippedInSlot ? (
                      <button
                        type="button"
                        disabled
                        data-testid="fighters-select-hero-btn"
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg border border-emerald-400/50 bg-emerald-950/75 text-emerald-300 font-black text-xs cursor-default whitespace-nowrap"
                      >
                        <Check className="w-4 h-4 shrink-0" />
                        <span>
                          {isEn ? `Selected · ${focusedSlotLabel}` : `Đã Chọn · ${focusedSlotLabel}`}
                        </span>
                      </button>
                    ) : isFocusedSelectable ? (
                      <button
                        type="button"
                        data-testid="fighters-select-hero-btn"
                        onClick={() =>
                          onSelectSquadMember(pickingSide, pickingRoleIdx, focusedArmoryId)
                        }
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-400 hover:brightness-110 text-stone-950 font-black text-xs cursor-pointer whitespace-nowrap shadow-[0_4px_16px_rgba(16,185,129,0.35)]"
                      >
                        <Check className="w-4 h-4 shrink-0" />
                        <span>
                          {isFocusedWeeklyFree && pickingSide === 1
                            ? isEn
                              ? 'Select Hero (Weekly Free)'
                              : 'Chọn Tướng (Xoay Tua Tuần)'
                            : isEn
                              ? `Select Hero · ${focusedSlotLabel}`
                              : `Chọn Tướng · ${focusedSlotLabel}`}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        data-testid="fighters-select-hero-btn"
                        title={
                          isEn
                            ? `Purchase ${focusedDisplayName} first to select for battle`
                            : `Hãy mua ${focusedDisplayName} trước để chọn xuất chiến`
                        }
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg border border-slate-700 bg-slate-900/90 text-slate-400 font-black text-xs opacity-75 cursor-not-allowed whitespace-nowrap"
                      >
                        <Lock className="w-4 h-4 shrink-0" />
                        <span>
                          {isEn ? 'Locked · Purchase Required' : 'Đã Khóa · Chưa Mua Tướng'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      data-testid="fighters-launch-training-btn"
                      onClick={() => {
                        dispatchSpecialModeLaunch({ specialMode: 'NONE' });
                        onStart({
                          offlineKind: 'training',
                          initialP1FighterId: focusedArmoryId,
                        });
                      }}
                      className="w-full py-2.5 px-3 rounded-lg bg-gradient-to-r from-sky-400 to-cyan-300 hover:brightness-110 text-slate-950 font-black text-xs leading-snug text-balance cursor-pointer shadow"
                    >
                      {isEn
                        ? '🥊 Test Fighter in Training Lab (Free)'
                        : '🥊 Vào Đấu Tập Thử Tướng Này (Miễn Phí)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onInspectHero(focusedArmoryId)}
                      className="w-full py-2.5 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-xs leading-snug text-balance cursor-pointer"
                    >
                      {pickingSide === 1 && !isFocusedOwned
                        ? isEn
                          ? 'Open 3D Studio · Preview & Buy'
                          : 'Mở Giao Diện 3D · Xem & Mua Tướng'
                        : isEn
                          ? 'Open Hero Studio · Forms, Outfits & Runes'
                          : 'Mở Giao Diện Riêng · Xem Từng Dạng & Lắp Ngọc'}
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenLiveOps('ROSTER')}
                        className="py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs cursor-pointer whitespace-nowrap"
                      >
                        {isEn ? 'Skins & Skills' : 'Kho Skin & Chiêu'}
                      </button>
                      <button
                        type="button"
                        onClick={onOpenMoveList}
                        className="py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold text-xs cursor-pointer whitespace-nowrap"
                      >
                        {isEn ? 'Move List' : 'Bảng Chiêu'}
                      </button>
                    </div>
                    {pickingSide === 1 && focusedArmoryId !== p1Id && (
                      <div className="text-center text-[11px] text-slate-400 truncate">
                        {isEn ? `Active lead: ${p1DisplayName}` : `Đội hình hiện tại: ${p1DisplayName}`}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        dispatchSpecialModeLaunch({ specialMode: 'NONE' });
                        onStart();
                      }}
                      className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-red-600 hover:bg-red-500 text-white border border-amber-300 font-display text-base font-black tracking-wider cursor-pointer whitespace-nowrap"
                    >
                      <Swords className="w-4 h-4" />
                      <span>{isEn ? 'DEPLOY TO BATTLE' : 'XUẤT CHIẾN NGAY'}</span>
                    </button>
                  </div>
                </aside>

                {/* Phones and tablets: the panel above lies below all cards, so the chosen hero stays in reach here */}
                <div
                  data-testid="fighters-focus-bar"
                  className="lg:hidden sticky bottom-0 z-20 -mx-3.5 sm:-mx-6 px-3.5 sm:px-6 py-2 flex items-center gap-2 border-t border-amber-400/45 bg-[#0b1224] shadow-[0_-10px_24px_rgba(0,0,0,0.55)]"
                >
                  <CharacterPortrait
                    id={focusedArmoryId}
                    className="w-10 h-10 rounded-lg border border-amber-400/50 overflow-hidden shrink-0"
                    imgClassName="w-full h-full object-cover object-[50%_18%]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-black text-white leading-tight line-clamp-2">
                      {focusedDisplayName}
                    </div>
                    {!isFocusedOwned && (
                      <div className="text-[10.5px] text-slate-300 truncate [word-spacing:normal]">
                        {isFocusedWeeklyFree
                          ? isEn
                            ? 'Free this week'
                            : 'Miễn phí tuần này'
                          : isEn
                            ? 'Not owned'
                            : 'Chưa sở hữu'}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    data-testid="fighters-bar-details"
                    onClick={() => onInspectHero(focusedArmoryId)}
                    className="shrink-0 rounded-lg border border-amber-400/60 bg-amber-500/15 px-3 py-2.5 text-xs font-black text-amber-200 cursor-pointer whitespace-nowrap"
                  >
                    {isEn ? 'Details' : 'Chi Tiết'}
                  </button>
                  {isFocusedEquippedInSlot ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-950/75 px-3 py-2.5 text-xs font-black text-emerald-300 whitespace-nowrap">
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      {isEn ? 'Selected' : 'Đang Chọn'}
                    </span>
                  ) : (
                    <button
                      type="button"
                      data-testid="fighters-bar-select"
                      onClick={() =>
                        isFocusedSelectable
                          ? onSelectSquadMember(pickingSide, pickingRoleIdx, focusedArmoryId)
                          : onInspectHero(focusedArmoryId)
                      }
                      className={`shrink-0 rounded-lg px-3.5 py-2.5 text-xs font-black text-stone-950 cursor-pointer whitespace-nowrap ${
                        isFocusedSelectable
                          ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                          : 'bg-amber-400'
                      }`}
                    >
                      {isFocusedSelectable
                        ? isEn
                          ? 'Select'
                          : 'Chọn Tướng'
                        : isEn
                          ? 'Unlock'
                          : 'Mở Khóa'}
                    </button>
                  )}
                </div>
                </>
              );
            })()}
          </div>}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SCREEN 3A: DEDICATED PIRATE RANKED LADDER (1V1, 2V2 RƯƠNG, 3V3)       */}
      {/* ===================================================================== */}
      {hubScreen === 'RANKED' && !activeLiveOpsModal && (
        // The fallback fills the page: an empty one let the menu bar drop to the bottom until the screen arrived.
        <Suspense fallback={<div aria-busy="true" className="relative z-10 flex-1 min-h-0 pointer-events-auto bg-[#060b14]/90" />}>
          <RankedArenaScreen
            profile={profile}
            rtState={rtState}
            onJoinOnlineQueue={onJoinOnlineQueue}
            onOpenShipDock={() => {
              onOpenLiveOps(null);
              setShipModalOpen(true);
            }}
          />
        </Suspense>
      )}

      {/* ===================================================================== */}
      {/* SCREEN 3B: SPECIAL GAME MODES & 8-ISLAND GRAND LINE CAMPAIGN HUB      */}
      {/* ===================================================================== */}
      {hubScreen === 'MODES' && !activeLiveOpsModal && (
        <div
          data-testid="modes-hub-screen"
          className="pointer-events-auto flex-1 min-h-0 overflow-y-auto bg-[#070c18]/95 px-4 sm:px-6 py-4 sm:py-5 flex flex-col gap-5"
        >
          {/* Top Command Header + Match Scale, Hero Shortcut, Weather & Graphics */}
          <div className="flex flex-col gap-3.5 pb-4 border-b border-amber-400/20">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-amber-400/35 bg-amber-400/10 text-[10px] font-black uppercase tracking-widest text-amber-300">
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span>
                    {isEn
                      ? 'GRAND LINE SPECIAL ARENA · PLAYABLE EVENT & CAMPAIGN HUB'
                      : 'TRUNG TÂM CHẾ ĐỘ ĐẶC BIỆT · CHIẾN DỊCH 8 ĐẢO & SĂN BOSS TỨ HOÀNG'}
                  </span>
                </div>
                <h1 className="mt-1 font-display text-2xl sm:text-3xl font-black tracking-wide text-white">
                  {isEn
                    ? 'Special Modes & Grand Line Saga'
                    : 'Chế Độ Đặc Biệt & Chiến Dịch Đại Hải Trình'}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs min-w-0 max-w-full">
                <button
                  type="button"
                  data-testid="open-modes-guide-btn"
                  onClick={() => setSubTourScope('MODES')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-400/55 bg-amber-500/15 hover:bg-amber-400 hover:text-stone-950 text-amber-200 font-black cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? 'Modes Guide' : 'Hướng Dẫn Chế Độ'}</span>
                </button>
                {/* Active Lead Hero Quick Switch */}
                <button
                  type="button"
                  onClick={() => switchScreen('FIGHTERS')}
                  className="inline-flex items-center gap-2 max-w-full px-2.5 py-1.5 rounded-xl border border-amber-400/40 bg-[#0d162c] hover:border-amber-300 text-amber-200 font-bold cursor-pointer whitespace-nowrap"
                >
                  <span className="w-6 h-6 rounded-lg overflow-hidden border border-amber-400/60 shrink-0 bg-slate-950">
                    <CharacterPortrait
                      id={p1Id}
                      alt={p1DisplayName}
                      className="w-full h-full"
                      imgClassName="w-full h-full object-cover object-[50%_18%]"
                    />
                  </span>
                  <span className="min-w-0 truncate">
                    {isEn ? `P1: ${p1DisplayName}` : `Tướng: ${p1DisplayName}`}
                  </span>
                  <span className="shrink-0">{isEn ? '· Change' : '· Đổi'}</span>
                </button>

                {/* Format 1vs1 / 2vs2 / 5vs5 */}
                <div
                  role="group"
                  aria-label={isEn ? 'Match Scale' : 'Quy mô trận đấu'}
                  className="flex items-center gap-1 rounded-xl bg-slate-900 p-1 border border-amber-400/35"
                >
                  {(
                    [
                      {
                        id: '1v1' as const,
                        labelVi: '1vs1 Đấu Đơn',
                        labelEn: '1vs1 Solo',
                      },
                      {
                        id: '2v2' as const,
                        labelVi: '2vs2 Đấu Đội',
                        labelEn: '2vs2 Squad',
                      },
                      {
                        id: '3v3' as const,
                        labelVi: '5vs5 Đấu Đội',
                        labelEn: '5vs5 Squad',
                      },
                    ] as const
                  ).map((scaleOpt) => {
                    const active = modesSquadScale === scaleOpt.id;
                    return (
                      <button
                        key={scaleOpt.id}
                        type="button"
                        data-testid={`modes-scale-${scaleOpt.id}`}
                        onClick={() => {
                          setModesSquadScale(scaleOpt.id);
                          if (scaleOpt.id === '1v1') {
                            onSetTeamFormat('1v1');
                            setPrivateCreateMode('RANKED_1V1');
                          } else {
                            onSetTeamFormat('3v3');
                            setPrivateCreateMode(
                              scaleOpt.id === '2v2' ? 'TREASURE_RUSH_2V2' : 'RANKED_3V3'
                            );
                          }
                        }}
                        className={`px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-amber-400 text-stone-950 font-black'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {isEn ? scaleOpt.labelEn : scaleOpt.labelVi}
                      </button>
                    );
                  })}
                </div>

                {/* Weather */}
                <div className="flex items-center gap-1 rounded-xl bg-slate-900 p-1 border border-slate-800">
                  {(
                    [
                      { id: 'sunset', label: t('modes.weatherSunset') },
                      { id: 'storm', label: t('modes.weatherStorm') },
                      { id: 'moonlight', label: t('modes.weatherMoon') },
                    ] as const
                  ).map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => onSetWeather(w.id)}
                      className={`px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                        weather === w.id
                          ? 'bg-sky-400 text-stone-950 font-bold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>

                {/* Graphics */}
                <div className="flex items-center gap-1 rounded-xl bg-slate-900 p-1 border border-slate-800">
                  {(
                    [
                      { id: 'low', label: t('modes.qualLow') },
                      { id: 'medium', label: t('modes.qualMed') },
                      { id: 'high', label: t('modes.qualHigh') },
                      { id: 'ultra', label: t('modes.qualUltra') },
                    ] as const
                  ).map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => onSetGraphicsQuality(q.id as GraphicsQuality)}
                      className={`px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                        (graphicsQuality as string) === q.id
                          ? 'bg-emerald-400 text-stone-950 font-bold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Category Filter Tabs */}
            <div
              role="tablist"
              aria-label={isEn ? 'Game Mode Categories' : 'Danh mục chế độ chơi'}
              className="flex flex-wrap items-center gap-2"
            >
              {MODES_CATEGORY_TABS.map((cat) => {
                const isSelected = modesCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    data-testid={`modes-cat-tab-${cat.id}`}
                    onClick={() => setModesCategory(cat.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
                      isSelected
                        ? 'bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-500 text-stone-950 border-amber-200 shadow-[0_0_18px_rgba(251,191,36,0.35)]'
                        : 'bg-[#0d1528] text-slate-200 border-slate-700/80 hover:border-amber-400/50 hover:text-amber-200'
                    }`}
                  >
                    {isEn ? cat.labelEn : cat.labelVi}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ================================================================= */}
          {/* CASUAL UNRANKED ROOM & FRIEND INVITE HUB (1v1 · 2v2 · 5v5)         */}
          {/* ================================================================= */}
          <section
            data-testid="casual-unranked-room-hub"
            className="rounded-2xl border border-sky-400/50 bg-gradient-to-r from-[#0a162b] via-[#0e1a33] to-[#0a1a28] p-3.5 sm:p-4 shadow-[0_10px_30px_rgba(0,0,0,0.45)] flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-sky-400/20 border border-sky-300/50 text-sky-200">
                  <Users className="w-4 h-4" />
                </span>
                <div>
                  <div className="text-xs sm:text-sm font-black text-white uppercase tracking-wider">
                    {isEn
                      ? '🏠 Create Casual Room & Invite Friends (1v1 · 2v2 · 5v5)'
                      : '🏠 Tạo Phòng Đấu Thường & Mời Bạn Bè (1vs1 · 2vs2 · 5vs5)'}
                  </div>
                  <div className="text-[10.5px] text-sky-200/85 font-semibold">
                    {isEn
                      ? 'Invite friends, share room code, vote flagship & fill bots just like Ranked — strictly UNRANKED (no stars gained/lost).'
                      : 'Tạo phòng, gửi lời mời bạn bè, chia sẻ mã phòng, bình chọn chiến hạm bình thường — KHÔNG cộng/trừ sao Rank (vẫn nhận Berry & EXP).'}
                  </div>
                </div>
              </div>
              <span className="rounded-full border border-emerald-400/55 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-black text-emerald-200 uppercase tracking-wider">
                {isEn ? '✓ UNRANKED · NO RANK CHANGE' : '✓ KHÔNG LÊN / KHÔNG TỤT RANK'}
              </span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              <button
                type="button"
                data-testid="casual-create-room-1v1"
                onClick={() => {
                  dispatchSpecialModeLaunch({ specialMode: 'NONE' });
                  setPrivateCreateMode('RANKED_1V1');
                  onCreatePrivateRoom('RANKED_1V1');
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/60 bg-amber-500/15 hover:bg-amber-500/28 px-3 py-2.5 text-xs font-black text-amber-100 transition-all cursor-pointer"
              >
                <Swords className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>{isEn ? '🏠 Room 1v1 (3 Heroes)' : '🏠 Phòng 1vs1 (3 Tướng)'}</span>
              </button>
              <button
                type="button"
                data-testid="casual-create-room-1v1-relay"
                onClick={() => {
                  dispatchSpecialModeLaunch({ specialMode: 'NONE' });
                  setPrivateCreateMode('RANKED_1V1_TEAM_RELAY');
                  onCreatePrivateRoom('RANKED_1V1_TEAM_RELAY');
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-pink-400/60 bg-pink-500/15 hover:bg-pink-500/28 px-3 py-2.5 text-xs font-black text-pink-100 transition-all cursor-pointer"
              >
                <Users className="w-3.5 h-3.5 text-pink-300 shrink-0" />
                <span>{isEn ? '🏠 Room 1v1 · 3 Players' : '🏠 Phòng 1vs1 · 3 Người'}</span>
              </button>
              <button
                type="button"
                data-testid="casual-create-room-2v2"
                onClick={() => {
                  dispatchSpecialModeLaunch({ specialMode: 'NONE' });
                  setPrivateCreateMode('TREASURE_RUSH_2V2');
                  onCreatePrivateRoom('TREASURE_RUSH_2V2');
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-400/60 bg-cyan-500/15 hover:bg-cyan-500/28 px-3 py-2.5 text-xs font-black text-cyan-100 transition-all cursor-pointer"
              >
                <Users className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                <span>{isEn ? '🏠 Room 2v2 · Invite' : '🏠 Phòng 2vs2 · Mời Bạn'}</span>
              </button>
              <button
                type="button"
                data-testid="casual-create-room-3v3"
                onClick={() => {
                  dispatchSpecialModeLaunch({ specialMode: 'NONE' });
                  setPrivateCreateMode('RANKED_3V3');
                  onCreatePrivateRoom('RANKED_3V3');
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/65 bg-emerald-500/18 hover:bg-emerald-500/30 px-3 py-2.5 text-xs font-black text-emerald-100 transition-all cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>{isEn ? '🏠 Room 5v5 MOBA' : '🏠 Phòng 5vs5 MOBA'}</span>
              </button>
            </div>
          </section>

          {/* ================================================================= */}
          {/* SECTION 0A: 1VS1 LUÂN PHIÊN 3 TƯỚNG (2 KIỂU · VÔ HẠN THỜI GIAN)    */}
          {/* ================================================================= */}
          {(modesCategory === 'ALL' ||
            modesCategory === 'SPECIAL' ||
            (modesCategory as string) === 'PVP') && (
            <section className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 text-sm font-black uppercase tracking-wider text-pink-300">
                  <Swords className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>
                    {isEn
                      ? '1v1 Tag-Relay · 3 Heroes · Unlimited Time (2 Styles)'
                      : 'Solo 1vs1 Luân Phiên 3 Tướng · Vô Hạn Thời Gian (2 Kiểu)'}
                  </span>
                </div>
                <span className="rounded-full border border-amber-400/45 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-black text-amber-200">
                  {isEn
                    ? '∞ KO ALL 3 HEROES · BOT AUTO-FILL READY'
                    : '∞ HẠ HẾT 3 TƯỚNG MỚI THẮNG · HỖ TRỢ TẠO BOT GHÉP'}
                </span>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {/* KIỂU 1: SOLO 1VS1 · CHỌN 3 TƯỚNG LUÂN PHIÊN */}
                <div
                  data-testid="relay-card-solo-1v1-3heroes"
                  className="group relative flex flex-col justify-between rounded-2xl border border-amber-400/60 bg-gradient-to-br from-[#1f1608] via-[#0c1326] to-[#070b15] overflow-hidden shadow-[0_12px_36px_rgba(0,0,0,0.58)]"
                >
                  <div className="relative p-4 sm:p-5 flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-300 to-orange-400 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-stone-950">
                        <Swords className="w-3 h-3 shrink-0" />
                        <span>{isEn ? 'STYLE 1 · SOLO 1V1' : 'KIỂU 1 · SOLO 1VS1'}</span>
                      </span>
                      <span className="rounded-full border border-cyan-400/45 bg-cyan-950/70 px-2.5 py-0.5 text-[10px] font-black text-cyan-200">
                        ∞ {isEn ? 'Unlimited · 3 Heroes' : 'Không Giới Hạn · 3 Tướng'}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-display text-lg sm:text-xl font-black text-white">
                        {isEn
                          ? '⚔️ Solo 1v1 · Pick 3 Heroes Relay'
                          : '⚔️ Solo 1vs1 · Tự Chọn 3 Tướng Luân Phiên'}
                      </h3>
                      <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                        {fillKeys(
                          isEn
                            ? 'Match 1v1 against another player or AI Bot. Pick 3 distinct heroes, swap freely with [{tag}] and [{tag_alt}], and battle with unlimited time until all 3 heroes reach 0 HP!'
                            : '1 mình ghép trận với 1 người khác (hoặc Bot). Tự chọn 3 tướng khác nhau, đổi tướng tự do bằng [{tag}] và [{tag_alt}], đấu không giới hạn thời gian đến khi cả 3 tướng hết HP!',
                          isEn
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-slate-950/70 p-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 shrink-0 px-1">
                        {isEn ? 'Your 3:' : '3 Tướng:'}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        {p1SquadIds.map((fid, i) => (
                          <span
                            key={`solo-relay-${i}-${fid}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-[#0d1528] px-2 py-0.5 text-[10.5px] font-bold text-white"
                          >
                            <span className="text-amber-300 font-mono text-[9.5px]">#{i + 1}</span>
                            <span className="truncate max-w-[82px]">{getCharDisplayName(fid)}</span>
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                      <button
                        type="button"
                        data-testid="launch-relay-solo-bot"
                        onClick={() => {
                          dispatchSpecialModeLaunch({ specialMode: 'NONE' });
                          onStartRelayMode?.({
                            kind: 'solo_3v3_bot',
                            p1SquadIds,
                            stage,
                          });
                        }}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 hover:brightness-110 px-3 py-2.5 text-[11px] font-black text-stone-950 shadow-[0_6px_20px_rgba(245,158,11,0.35)] cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                        <span>{isEn ? 'VS Bot Now' : '🤖 Đấu Bot Ngay'}</span>
                      </button>
                      <button
                        type="button"
                        data-testid="launch-relay-solo-room"
                        onClick={() => {
                          dispatchSpecialModeLaunch({ specialMode: 'NONE' });
                          setPrivateCreateMode('RANKED_1V1');
                          onCreatePrivateRoom('RANKED_1V1');
                        }}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-300/70 bg-sky-500/18 hover:bg-sky-500/30 px-3 py-2.5 text-[11px] font-black text-sky-100 cursor-pointer"
                      >
                        <Users className="w-3.5 h-3.5 shrink-0" />
                        <span>{isEn ? 'Create / Invite' : '🏠 Tạo Phòng Mời'}</span>
                      </button>
                      <button
                        type="button"
                        data-testid="launch-relay-solo-online"
                        onClick={() => {
                          dispatchSpecialModeLaunch({ specialMode: 'NONE' });
                          if (onStartRelayMode) {
                            onStartRelayMode({
                              kind: 'online_solo_3v3',
                              p1SquadIds,
                              stage,
                            });
                          } else {
                            onJoinOnlineQueue('RANKED_1V1');
                          }
                        }}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300/70 bg-amber-500/15 hover:bg-amber-500/25 px-3 py-2.5 text-[11px] font-black text-amber-100 cursor-pointer"
                      >
                        <Swords className="w-3.5 h-3.5 shrink-0" />
                        <span>{isEn ? 'Match Online' : '🌐 Ghép Online'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* KIỂU 2: PHÒNG 3 NGƯỜI LUÂN PHIÊN · YÊU CẦU ĐỔI NGƯỜI [V] */}
                <div
                  data-testid="relay-card-team-3p-tagv"
                  className="group relative flex flex-col justify-between rounded-2xl border border-pink-400/60 bg-gradient-to-br from-[#260b21] via-[#11132b] to-[#070b15] overflow-hidden shadow-[0_12px_36px_rgba(0,0,0,0.58)]"
                >
                  <div className="relative p-4 sm:p-5 flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-pink-400 via-fuchsia-400 to-purple-400 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-stone-950">
                        <Users className="w-3 h-3 shrink-0" />
                        <span>{isEn ? 'STYLE 2 · 3 PLAYERS' : 'KIỂU 2 · PHÒNG 3 NGƯỜI'}</span>
                      </span>
                      <span className="rounded-full border border-pink-400/45 bg-pink-950/70 px-2.5 py-0.5 text-[10px] font-black text-pink-200">
                        {fillKeys(
                          isEn ? '3 Unique Heroes · Press [{tag}]' : '3 Tướng Khác Nhau · Bấm [{tag}]',
                          isEn
                        )}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-display text-lg sm:text-xl font-black text-white">
                        {isEn
                          ? '⚡ 3-Player Team Relay · Ask to swap in'
                          : '⚡ Phòng 3 Người Luân Phiên · Xin Đổi Người'}
                      </h3>
                      <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                        {fillKeys(
                          isEn
                            ? 'Form a 3-player room (invite friends, auto-match, or fill with Bots). 3 unique heroes per team! A waiting ally presses [{tag}] to ask for a swap; the active fighter accepts with [{tag}] (ally 1) or [{tag_alt}] (ally 2), until all 3 fall!'
                            : 'Lập phòng 3 người (mời bạn, ghép tự động hoặc tự tạo Bot ghép). 3 người chọn 3 tướng khác nhau! Đồng đội chờ bấm [{tag}] xin vào; người đang đánh đồng ý bằng [{tag}] (người 1) hoặc [{tag_alt}] (người 2), đến khi 3 tướng hết HP!',
                          isEn
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                      <span className="rounded-lg border border-pink-400/40 bg-pink-950/50 px-2 py-1 text-pink-100">
                        {fillKeys(isEn ? '1️⃣ Ally asks with [{tag}]' : '1️⃣ Đồng đội bấm [{tag}] xin vào', isEn)}
                      </span>
                      <span className="rounded-lg border border-emerald-400/40 bg-emerald-950/50 px-2 py-1 text-emerald-100">
                        {fillKeys(isEn ? '2️⃣ Fighter accepts: [{tag}] / [{tag_alt}]' : '2️⃣ Người đánh đồng ý: [{tag}] / [{tag_alt}]', isEn)}
                      </span>
                      <span className="rounded-lg border border-cyan-400/40 bg-cyan-950/50 px-2 py-1 text-cyan-100">
                        {isEn ? '3️⃣ Auto-swap on KO' : '3️⃣ Tự ra sân khi đồng đội KO'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                      <button
                        type="button"
                        data-testid="launch-relay-team-room"
                        onClick={() => {
                          dispatchSpecialModeLaunch({ specialMode: 'NONE' });
                          if (onStartRelayMode) {
                            onStartRelayMode({
                              kind: 'online_team_room',
                              p1SquadIds,
                              stage,
                            });
                          } else {
                            onCreatePrivateRoom('RANKED_1V1_TEAM_RELAY');
                          }
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-pink-500 via-fuchsia-500 to-purple-500 hover:brightness-110 px-2.5 py-2.5 text-[11px] font-black text-white shadow-[0_6px_20px_rgba(236,72,153,0.35)] cursor-pointer"
                      >
                        <span>{isEn ? '🏠 Create 3P Room' : '🏠 Lập Phòng 3N'}</span>
                      </button>
                      <button
                        type="button"
                        data-testid="launch-relay-team-autofill"
                        onClick={() => {
                          dispatchSpecialModeLaunch({ specialMode: 'NONE' });
                          onStartRelayMode?.({
                            kind: 'online_team_autofill',
                            p1SquadIds,
                            stage,
                          });
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-cyan-300/70 bg-cyan-500/18 hover:bg-cyan-500/28 px-2.5 py-2.5 text-[11px] font-black text-cyan-100 cursor-pointer"
                      >
                        <span>{isEn ? '🤖 Auto-Match + Bot' : '🤖 Tự Tạo Bot Ghép'}</span>
                      </button>
                      <button
                        type="button"
                        data-testid="launch-relay-team-local-bot"
                        onClick={() => {
                          dispatchSpecialModeLaunch({ specialMode: 'NONE' });
                          onStartRelayMode?.({
                            kind: 'team_relay_bot',
                            p1SquadIds,
                            stage,
                          });
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-amber-300/70 bg-amber-500/18 hover:bg-amber-500/28 px-2.5 py-2.5 text-[11px] font-black text-amber-100 cursor-pointer"
                      >
                        <span>{isEn ? '⚡ Instant Bot Allies' : '⚡ Đấu Nhanh Với Bot'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ================================================================= */}
          {/* SECTION 0: GRAND LINE RIFT 5V5 MOBA BOT DEMO (INSTANT 1-CLICK)     */}
          {/* ================================================================= */}
          {(modesCategory === 'ALL' ||
            modesCategory === 'SPECIAL' ||
            (modesCategory as string) === 'PVP') && (
            <section className="flex flex-col gap-3">
              <div
                data-testid="special-card-moba-bot-demo"
                className="group relative flex flex-col rounded-2xl border border-emerald-400/55 bg-[#091522] overflow-hidden shadow-[0_14px_40px_rgba(0,0,0,0.58)]"
              >
                <div className="relative h-48 sm:h-52 overflow-hidden border-b border-emerald-400/35">
                  <div className="absolute inset-0 bg-gradient-to-br from-emerald-950 via-cyan-950 to-slate-950" />
                  {(() => {
                    const activeMobaTheme =
                      MOBA_MAP_THEMES.find((t) => t.id === selectedMobaMapTheme) ??
                      MOBA_MAP_THEMES[0];
                    return !failedMapThumbs[`moba_banner_${activeMobaTheme.id}`] ? (
                      <img
                        src={activeMobaTheme.bannerImage}
                        alt={isEn ? activeMobaTheme.nameEn : activeMobaTheme.nameVi}
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 w-full h-full object-cover opacity-90 transition-all duration-500 group-hover:scale-105"
                        onError={() =>
                          setFailedMapThumbs((prev) =>
                            prev[`moba_banner_${activeMobaTheme.id}`]
                              ? prev
                              : { ...prev, [`moba_banner_${activeMobaTheme.id}`]: true }
                          )
                        }
                      />
                    ) : null;
                  })()}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#091522] via-[#091522]/55 to-black/35" />

                  <div className="relative z-10 h-full p-4 sm:p-5 flex flex-col justify-between">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 text-stone-950 text-[10.5px] font-black uppercase tracking-wider shadow-[0_0_16px_rgba(16,185,129,0.55)]">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span>
                          {isEn ? 'MAP DEMO · INSTANT PLAY' : 'DEMO MAP · 1 CHẠM VÀO NGAY'}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-950/90 border border-emerald-400/45 text-[10px] font-black text-emerald-300">
                        <span>
                          {isEn
                            ? '5V5 MOBA · GRAND LINE RIFT'
                            : 'MOBA 5VS5 · ĐẤU TRƯỜNG 3 ĐƯỜNG'}
                        </span>
                      </span>
                    </div>

                    <div className="flex items-end justify-between gap-3">
                      <div>
                        <h3 className="font-display text-xl sm:text-2xl font-black text-white drop-shadow">
                          {isEn
                            ? '⚔️ Normal 5v5 · Grand Line Rift (VS Bots / Map Demo)'
                            : '⚔️ Đấu Thường 5vs5 · Grand Line Rift (Đấu Bot / Demo Bản Đồ)'}
                        </h3>
                        <p className="text-xs text-emerald-100/95 font-semibold mt-0.5">
                          {isEn
                            ? 'Drop straight into the full 3-lane Rift with 5 smart bots — zero queue wait, zero rank risk.'
                            : 'Vào thẳng bản đồ 3 đường cùng 5 Bot thông minh — không cần ghép trận, trải nghiệm ngay mọi cơ chế.'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-4 sm:p-5 flex flex-col gap-4">
                  {/* 6-Map Theme Picker Grid */}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                        {isEn
                          ? '🗺️ Select MOBA Rift Map (6 Iconic Worlds)'
                          : '🗺️ Chọn Bản Đồ MOBA 5vs5 (6 Thế Giới Huyền Thoại)'}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-400">
                        {isEn ? 'All 6 maps ready in Bot Demo' : 'Trải nghiệm ngay cả 6 bản đồ'}
                      </span>
                    </div>
                    <div
                      data-testid="moba-map-theme-picker"
                      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3"
                    >
                      {MOBA_MAP_THEMES.map((theme) => {
                        const isSelected = selectedMobaMapTheme === theme.id;
                        const imgFailed = Boolean(failedMapThumbs[`moba_card_${theme.id}`]);
                        return (
                          <button
                            key={theme.id}
                            type="button"
                            data-testid={`moba-map-theme-card-${theme.id}`}
                            onClick={() => setSelectedMobaMapTheme(theme.id)}
                            className={`group/map text-left rounded-2xl border overflow-hidden transition-all cursor-pointer flex flex-col ${
                              isSelected
                                ? 'border-amber-300 bg-[#0d172c] ring-2 ring-amber-400/65 shadow-[0_0_26px_rgba(251,191,36,0.38)] -translate-y-0.5'
                                : 'border-slate-700/85 bg-slate-950/85 hover:border-amber-400/65 hover:bg-[#0b1426] hover:-translate-y-0.5'
                            }`}
                          >
                            <div
                              className="relative h-32 sm:h-36 w-full overflow-hidden border-b border-white/10"
                              style={{ background: theme.previewGradient }}
                            >
                              {!imgFailed && (
                                <img
                                  src={theme.previewImage}
                                  alt={isEn ? theme.nameEn : theme.nameVi}
                                  loading="lazy"
                                  decoding="async"
                                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover/map:scale-108"
                                  onError={() =>
                                    setFailedMapThumbs((prev) =>
                                      prev[`moba_card_${theme.id}`]
                                        ? prev
                                        : { ...prev, [`moba_card_${theme.id}`]: true }
                                    )
                                  }
                                />
                              )}
                              <div className="absolute inset-0 bg-gradient-to-t from-[#091224] via-transparent to-black/40" />
                              <div className="relative z-10 flex items-start justify-between p-2">
                                <span
                                  className="rounded-md px-2 py-0.5 text-[9px] font-black uppercase tracking-wider bg-slate-950/88 backdrop-blur-sm border shadow"
                                  style={{
                                    borderColor: `${theme.accentHex}cc`,
                                    color: theme.accentHex,
                                  }}
                                >
                                  {isEn ? theme.badgeEn : theme.badgeVi}
                                </span>
                                {isSelected && (
                                  <span className="rounded-md bg-amber-400 px-2 py-0.5 text-[9px] font-black text-stone-950 inline-flex items-center gap-0.5 shadow-lg">
                                    <Check className="w-3 h-3 stroke-[3]" />
                                    <span>{isEn ? 'PICKED' : 'ĐÃ CHỌN'}</span>
                                  </span>
                                )}
                              </div>
                              <div className="absolute bottom-1.5 left-2 right-2 z-10 flex items-center justify-between text-[9px] font-extrabold text-white/95 drop-shadow">
                                <span className="rounded bg-black/55 px-1.5 py-0.5 border border-white/15">
                                  {isEn ? '3 Lanes · 20 Towers' : '3 Đường · 20 Trụ'}
                                </span>
                                <span className="rounded bg-black/55 px-1.5 py-0.5 border border-white/15">
                                  🐉 Sea King &amp; Kraken
                                </span>
                              </div>
                            </div>

                            <div className="p-2.5 flex flex-col gap-0.5">
                              <div
                                className={`text-[11.5px] font-black leading-snug ${
                                  isSelected
                                    ? 'text-amber-200'
                                    : 'text-white group-hover/map:text-amber-100'
                                }`}
                              >
                                {isEn ? theme.nameEn : theme.nameVi}
                              </div>
                              <div className="text-[10px] text-slate-300/85 leading-snug line-clamp-2">
                                {isEn ? theme.subtitleEn : theme.subtitleVi}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2 flex-1 text-[11px]">
                      <div className="rounded-xl border border-emerald-400/30 bg-slate-950/80 px-3 py-2 text-emerald-200 font-semibold">
                        {isEn
                          ? '🗺️ 240×240 Map · 3 Lanes · 20 Turrets'
                          : '🗺️ Bản Đồ 240×240 · 3 Đường · 20 Trụ'}
                      </div>
                      <div className="rounded-xl border border-cyan-400/30 bg-slate-950/80 px-3 py-2 text-cyan-200 font-semibold">
                        {isEn
                          ? '🤖 4 Bot Allies + 5 Bot Enemies'
                          : '🤖 4 Đồng Đội Bot + 5 Địch Bot'}
                      </div>
                      <div className="rounded-xl border border-amber-400/30 bg-slate-950/80 px-3 py-2 text-amber-200 font-semibold">
                        {isEn
                          ? '🛒 6-Slot Shop · Fog of War · Jungle'
                          : '🛒 Shop 6 Ô · Sương Mù · Quái Rừng'}
                      </div>
                      <div className="rounded-xl border border-sky-400/30 bg-slate-950/80 px-3 py-2 text-sky-200 font-semibold">
                        {isEn
                          ? '⚡ No Queue Wait · No Ranked RP Loss'
                          : '⚡ Không Chờ Ghép · Không Trừ Sao Rank'}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 max-w-full shrink-0">
                      <button
                        type="button"
                        data-testid="launch-moba-casual-room"
                        onClick={() => {
                          dispatchSpecialModeLaunch({ specialMode: 'NONE' });
                          setPrivateCreateMode('RANKED_3V3');
                          onCreatePrivateRoom('RANKED_3V3');
                        }}
                        className="inline-flex items-center justify-center gap-1.5 py-3 px-4 rounded-xl border border-sky-300/75 bg-sky-500/20 hover:bg-sky-500/32 text-sky-100 text-xs font-black tracking-wide cursor-pointer whitespace-nowrap"
                      >
                        <Users className="w-4 h-4 shrink-0" />
                        <span>
                          {isEn
                            ? 'CREATE 5V5 ROOM · INVITE (UNRANKED)'
                            : '🏠 TẠO PHÒNG 5VS5 · MỜI BẠN (KO RANK)'}
                        </span>
                      </button>

                      <button
                        type="button"
                        data-testid="launch-moba-bot-demo"
                        onClick={() => {
                          dispatchSpecialModeLaunch({ specialMode: 'NONE' });
                          onStartMobaBotDemo?.(selectedMobaMapTheme);
                        }}
                        className="inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 hover:brightness-110 text-stone-950 font-display text-xs sm:text-sm font-black tracking-wider shadow-[0_0_24px_rgba(20,184,166,0.45)] cursor-pointer whitespace-nowrap"
                      >
                        <Play className="w-4 h-4 fill-current shrink-0" />
                        <span>
                          {isEn
                            ? 'PLAY 5V5 VS BOTS NOW'
                            : 'ĐẤU THƯỜNG 5VS5 VS BOT'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ================================================================= */}
          {/* SECTION 1: FEATURED SPECIAL MODES (URF HYPER HAKI & 3V3 ROULETTE) */}
          {/* ================================================================= */}
          {(modesCategory === 'ALL' || modesCategory === 'SPECIAL') && (
            <section className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 text-sm font-black uppercase tracking-wider text-amber-300">
                  <Zap className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    {isEn
                      ? 'Featured Fan-Favorite Special Modes'
                      : 'Chế Độ Giải Trí Siêu Cấp · Độc Quyền Đại Hải Trình'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {/* CARD A: URF HYPER HAKI */}
                <div
                  data-testid="special-card-urf"
                  className="group relative flex flex-col justify-between rounded-2xl border border-amber-400/50 bg-[#0d152a] overflow-hidden shadow-[0_12px_36px_rgba(0,0,0,0.55)]"
                >
                  {/* Illustrated Map & Awakened Duo Header Banner */}
                  <div className="relative h-44 overflow-hidden border-b border-amber-400/30">
                    <div className="absolute inset-0 bg-gradient-to-br from-amber-900 via-purple-950 to-slate-950" />
                    {!failedMapThumbs[urfStage] && (
                      <img
                        src={`/assets/maps/map_${urfStage}.jpg`}
                        alt={stageLabel(urfStage)}
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 w-full h-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-105"
                        onError={() =>
                          setFailedMapThumbs((prev) =>
                            prev[urfStage] ? prev : { ...prev, [urfStage]: true }
                          )
                        }
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0d152a] via-[#0d152a]/45 to-black/35" />

                    <div className="relative z-10 h-full p-4 flex flex-col justify-between">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-400 text-stone-950 text-[10px] font-black uppercase tracking-wider shadow-[0_0_16px_rgba(251,191,36,0.65)]">
                          <Zap className="w-3 h-3 shrink-0" />
                          <span>{isEn ? 'NEW · FAN FAVORITE' : 'MỚI · CỰC CUỐN'}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-950/85 border border-cyan-400/45 text-[10px] font-black text-cyan-300">
                          <span>300 RAGE · -80% CDR · MAX AWAKEN</span>
                        </span>
                      </div>

                      <div className="flex items-end justify-between gap-3">
                        <div>
                          <h3 className="font-display text-xl sm:text-2xl font-black text-white drop-shadow">
                            {isEn
                              ? '⚡ URF Hyper Haki · Infinite Clash'
                              : '⚡ Đại Chiến Vô Cực · URF Haki Bùng Nổ'}
                          </h3>
                          <p className="text-xs text-amber-200/95 font-semibold mt-0.5">
                            {isEn
                              ? '300% Max Rage · Instant Max Form · Rapid Skills'
                              : '300% Nộ Tối Đa · Hóa Dạng Cuối · Xả Chiêu Liên Hoàn'}
                          </p>
                        </div>

                        <div className="hidden sm:flex items-center -space-x-2.5 shrink-0">
                          <div className="w-14 h-14 rounded-xl overflow-hidden border-2 border-amber-300 shadow-lg bg-slate-950">
                            <CharacterPortrait
                              id="luffy_post_ts"
                              formId="luffy_gear5"
                              isGear5
                              alt={isOriginalHeroEdition() ? 'Kaelen Solar Zenith' : 'Luffy Gear 5'}
                              className="w-full h-full"
                              imgClassName="w-full h-full object-cover object-[50%_18%]"
                            />
                          </div>
                          <div className="w-14 h-14 rounded-xl overflow-hidden border-2 border-rose-400 shadow-lg bg-slate-950">
                            <CharacterPortrait
                              id="shanks_crimson"
                              alt={isOriginalHeroEdition() ? 'Valerius' : 'Shanks'}
                              className="w-full h-full"
                              imgClassName="w-full h-full object-cover object-[50%_18%]"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Body + Controls + Launch CTA */}
                  <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <div className="rounded-xl border border-amber-400/25 bg-slate-950/75 px-3 py-2 text-amber-200 font-semibold">
                          {isEn
                            ? '⚡ 300/300 Rage & Instant Max Form'
                            : '⚡ Đầy 3 Thanh Nộ & Hóa Dạng Cuối Ngay'}
                        </div>
                        <div className="rounded-xl border border-cyan-400/25 bg-slate-950/75 px-3 py-2 text-cyan-200 font-semibold">
                          {isEn
                            ? '♾️ -80% Skill Cooldowns & 5x Energy'
                            : '♾️ Giảm 80% Hồi Chiêu & x5 Hồi Năng Lượng'}
                        </div>
                        <div className="rounded-xl border border-purple-400/25 bg-slate-950/75 px-3 py-2 text-purple-200 font-semibold">
                          {isEn
                            ? '🚢 3.5x Pirate Ship Cannon Broadsides'
                            : '🚢 Nã Đại Pháo Chiến Hạm Nhanh Gấp 3.5 Lần'}
                        </div>
                        <div className="rounded-xl border border-rose-400/25 bg-slate-950/75 px-3 py-2 text-rose-200 font-semibold">
                          {isEn
                            ? '💥 Pure Cinema Ultimate Clashes'
                            : '💥 Đọ Tuyệt Kỹ & Haki Bá Vương Liên Tục'}
                        </div>
                      </div>

                      {/* URF Format + Opponent + Stage Selectors */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <div className="inline-flex items-center gap-1 rounded-xl bg-slate-950 p-1 border border-slate-800">
                          {(
                            [
                              { id: '1v1' as const, vi: '1vs1 Siêu Tốc', en: '1v1 Duel' },
                              { id: '3v3' as const, vi: '3 Tướng Đại Chiến', en: '3-Hero Tag Chaos' },
                            ] as const
                          ).map((fmt) => (
                            <button
                              key={fmt.id}
                              type="button"
                              onClick={() => setUrfFormat(fmt.id)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                                urfFormat === fmt.id
                                  ? 'bg-amber-400 text-stone-950 font-black'
                                  : 'text-slate-300 hover:text-white'
                              }`}
                            >
                              {isEn ? fmt.en : fmt.vi}
                            </button>
                          ))}
                        </div>

                        <div className="inline-flex items-center gap-1 rounded-xl bg-slate-950 p-1 border border-slate-800">
                          {(
                            [
                              { id: '1p_ai' as const, vi: 'Đấu AI Tứ Hoàng', en: 'VS Yonko AI' },
                              { id: '2p_local' as const, vi: '2P Cùng Máy', en: '2P Local' },
                            ] as const
                          ).map((op) => (
                            <button
                              key={op.id}
                              type="button"
                              onClick={() => setUrfOpponentMode(op.id)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                                urfOpponentMode === op.id
                                  ? 'bg-cyan-400 text-stone-950 font-black'
                                  : 'text-slate-300 hover:text-white'
                              }`}
                            >
                              {isEn ? op.en : op.vi}
                            </button>
                          ))}
                        </div>

                        <div className="inline-flex items-center gap-1 rounded-xl bg-slate-950 p-1 border border-slate-800">
                          {(
                            [
                              { id: 'onigashima' as const, label: 'Onigashima' },
                              { id: 'egghead_island' as const, label: 'Egghead' },
                              { id: 'marineford' as const, label: 'Marineford' },
                            ] as const
                          ).map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => setUrfStage(st.id)}
                              className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                                urfStage === st.id
                                  ? 'bg-purple-500 text-white'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              {st.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid="launch-urf-btn"
                      onClick={handleLaunchUrfHyperHaki}
                      className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 hover:brightness-110 text-stone-950 font-display text-sm font-black tracking-wider shadow-[0_0_22px_rgba(251,191,36,0.4)] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Zap className="w-4 h-4 shrink-0" />
                      <span>
                        {isEn
                          ? `LAUNCH URF HYPER HAKI (${urfFormat.toUpperCase()})`
                          : `BÙNG NỔ URF VÔ CỰC NGAY (${urfFormat.toUpperCase()})`}
                      </span>
                    </button>
                  </div>
                </div>

                {/* CARD B: MYSTERY ALL-RANDOM 3-HERO ROULETTE */}
                <div
                  data-testid="special-card-roulette"
                  className="group relative flex flex-col justify-between rounded-2xl border border-cyan-400/45 bg-[#0d152a] overflow-hidden shadow-[0_12px_36px_rgba(0,0,0,0.55)]"
                >
                  {/* Illustrated Dynamic Rolled Stage Header */}
                  <div className="relative h-44 overflow-hidden border-b border-cyan-400/30">
                    <div className="absolute inset-0 bg-gradient-to-br from-cyan-950 via-indigo-950 to-slate-950" />
                    {!failedMapThumbs[rouletteRoll.stage] && (
                      <img
                        src={`/assets/maps/map_${rouletteRoll.stage}.jpg`}
                        alt={stageLabel(rouletteRoll.stage)}
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 w-full h-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-105"
                        onError={() =>
                          setFailedMapThumbs((prev) =>
                            prev[rouletteRoll.stage]
                              ? prev
                              : { ...prev, [rouletteRoll.stage]: true }
                          )
                        }
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0d152a] via-[#0d152a]/45 to-black/35" />

                    <div className="relative z-10 h-full p-4 flex flex-col justify-between">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-400 text-stone-950 text-[10px] font-black uppercase tracking-wider shadow-[0_0_16px_rgba(34,211,238,0.6)]">
                          <Dices className="w-3 h-3 shrink-0" />
                          <span>
                            {isEn ? 'ALL-RANDOM 3-HERO ROULETTE' : 'VÒNG QUAY ĐỊNH MỆNH 3 TƯỚNG'}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-950/85 border border-amber-400/40 text-[10px] font-bold text-amber-200">
                          <MapPin className="w-3 h-3 text-amber-400 shrink-0" />
                          <span>{stageLabel(rouletteRoll.stage)}</span>
                        </span>
                      </div>

                      <div>
                        <h3 className="font-display text-xl sm:text-2xl font-black text-white drop-shadow">
                          {isEn
                            ? '🎲 Mystery All-Random 3-Hero Showdown'
                            : '🎲 Hỗn Chiến Ngẫu Nhiên · 3 Tướng Định Mệnh'}
                        </h3>
                        <p className="text-xs text-cyan-200/95 font-semibold mt-0.5">
                          {isEn
                            ? '6 Random Legends · 2 Lv.8 Warships · Random Arena'
                            : '6 Tướng Ngẫu Nhiên · 2 Chiến Hạm Lv.8 · Đảo Ngẫu Nhiên'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Live 3v3 Squad Preview + Reroll & Launch Buttons */}
                  <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 flex flex-wrap items-center justify-between gap-3">
                        {/* P1 Random Trio */}
                        <div className="flex items-center gap-2">
                          <div className="flex items-center -space-x-1.5">
                            {rouletteRoll.p1SquadIds.map((fid, idx) => (
                              <div
                                key={`r-p1-${fid}-${idx}`}
                                title={getCharDisplayName(fid)}
                                className="w-11 h-11 rounded-xl overflow-hidden border-2 border-cyan-400 bg-slate-900 shadow"
                              >
                                <CharacterPortrait
                                  id={fid}
                                  alt={getCharDisplayName(fid)}
                                  className="w-full h-full"
                                  imgClassName="w-full h-full object-cover object-[50%_18%]"
                                />
                              </div>
                            ))}
                          </div>
                          <div className="text-[11px] space-y-1">
                            <div className="font-black text-cyan-300">
                              {isEn ? 'YOUR RANDOM CREW' : 'ĐỘI HÌNH CỦA BẠN'}
                            </div>
                            <div className="inline-flex items-center gap-1.5 text-slate-200 font-bold">
                              <img
                                src={resolveShipArtworkPath(SHIPS_CATALOG[rouletteRoll.p1ShipId])}
                                alt={getLocalizedShipName(
                                  rouletteRoll.p1ShipId,
                                  SHIPS_CATALOG[rouletteRoll.p1ShipId].name,
                                  lang
                                )}
                                loading="lazy"
                                decoding="async"
                                className="w-7 h-4.5 rounded object-cover border border-cyan-400/60 shrink-0"
                              />
                              <span className="truncate">
                                {getLocalizedShipName(
                                  rouletteRoll.p1ShipId,
                                  SHIPS_CATALOG[rouletteRoll.p1ShipId].name,
                                  lang
                                )}
                              </span>
                            </div>
                          </div>
                        </div>

                        <span className="font-display text-sm font-black text-amber-400 px-1">
                          VS
                        </span>

                        {/* P2 Random Trio */}
                        <div className="flex items-center gap-2">
                          <div className="text-[11px] text-right space-y-1">
                            <div className="font-black text-rose-300">
                              {isEn ? 'RIVAL FLEET' : 'HẠM ĐỘI ĐỐI ĐẦU'}
                            </div>
                            <div className="inline-flex items-center justify-end gap-1.5 text-slate-200 font-bold">
                              <span className="truncate">
                                {getLocalizedShipName(
                                  rouletteRoll.p2ShipId,
                                  SHIPS_CATALOG[rouletteRoll.p2ShipId].name,
                                  lang
                                )}
                              </span>
                              <img
                                src={resolveShipArtworkPath(SHIPS_CATALOG[rouletteRoll.p2ShipId])}
                                alt={getLocalizedShipName(
                                  rouletteRoll.p2ShipId,
                                  SHIPS_CATALOG[rouletteRoll.p2ShipId].name,
                                  lang
                                )}
                                loading="lazy"
                                decoding="async"
                                className="w-7 h-4.5 rounded object-cover border border-rose-400/60 shrink-0"
                              />
                            </div>
                          </div>
                          <div className="flex items-center -space-x-1.5">
                            {rouletteRoll.p2SquadIds.map((fid, idx) => (
                              <div
                                key={`r-p2-${fid}-${idx}`}
                                title={getCharDisplayName(fid)}
                                className="w-11 h-11 rounded-xl overflow-hidden border-2 border-rose-400 bg-slate-900 shadow"
                              >
                                <CharacterPortrait
                                  id={fid}
                                  alt={getCharDisplayName(fid)}
                                  className="w-full h-full"
                                  imgClassName="w-full h-full object-cover object-[50%_18%]"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold">
                        <span className="rounded-lg border border-cyan-400/35 bg-cyan-950/45 px-2.5 py-1 text-cyan-200">
                          ⚡ {isEn ? 'All 42 Heroes Free' : '42 Đấu Sĩ Miễn Phí'}
                        </span>
                        <span className="rounded-lg border border-amber-400/35 bg-amber-950/45 px-2.5 py-1 text-amber-200">
                          👑 {isEn ? 'Includes SSS+ Yonko' : 'Gồm Tứ Hoàng SSS+'}
                        </span>
                        <span className="rounded-lg border border-purple-400/35 bg-purple-950/45 px-2.5 py-1 text-purple-200">
                          🚢 {isEn ? 'Lv.8 Warships' : 'Chiến Hạm Lv.8'}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        data-testid="reroll-roulette-btn"
                        onClick={() => setRouletteRoll(rollMysteryAllRandom3v3())}
                        className="inline-flex items-center justify-center gap-1.5 py-3 px-3.5 rounded-xl border border-cyan-400/50 bg-slate-900 hover:bg-slate-800 text-cyan-200 font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                        <span>{isEn ? 'Reroll Crew' : 'Đổi Quẻ Khác'}</span>
                      </button>

                      <button
                        type="button"
                        data-testid="launch-roulette-3v3-btn"
                        onClick={handleLaunchMysteryAllRandom3v3}
                        className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-blue-500 hover:brightness-110 text-stone-950 font-display text-sm font-black tracking-wider shadow-[0_0_22px_rgba(34,211,238,0.38)] cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Dices className="w-4 h-4 shrink-0" />
                        <span>
                          {isEn ? 'LAUNCH RANDOM 3 HEROES' : 'XUẤT CHIẾN 3 TƯỚNG NGẪU NHIÊN'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ================================================================= */}
          {/* SECTION 2: 4 SELECTABLE YONKO & MYTHIC RAID BOSSES                */}
          {/* ================================================================= */}
          {(modesCategory === 'ALL' || modesCategory === 'BOSS_RAID') && (
            <section className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 text-sm font-black uppercase tracking-wider text-rose-300">
                  <Crown className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>
                    {isEn
                      ? 'Yonko & Mythic Boss Raid Gauntlet · 4 Selectable Colossal Bosses'
                      : 'Săn Boss Tứ Hoàng & Thần Thoại · Chọn 1 Trong 4 Đại Boss Khổng Lồ'}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-slate-400">
                  {isEn ? 'Instant Solo Raid · Co-op Online' : 'Săn Đơn Tức Thì · Tổ Đội Co-op'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-4 gap-4">
                {RAID_BOSS_GAUNTLET_CATALOG.map((boss) => (
                  <div
                    key={boss.id}
                    data-testid={`raid-boss-card-${boss.bossId}`}
                    className="group flex flex-col justify-between rounded-2xl border border-rose-500/35 hover:border-amber-400/70 bg-[#0e162b] overflow-hidden transition-colors shadow-[0_10px_28px_rgba(0,0,0,0.5)]"
                  >
                    {/* Illustrated Arena & Boss Portrait Banner */}
                    <div>
                      <div className="relative h-36 overflow-hidden border-b border-white/10">
                        <div className={`absolute inset-0 bg-gradient-to-br ${boss.gradientFrom}`} />
                        {!failedMapThumbs[boss.stage] && (
                          <img
                            src={boss.mapBannerUrl}
                            alt={isEn ? boss.arenaLabelEn : boss.arenaLabelVi}
                            loading="lazy"
                            decoding="async"
                            className="absolute inset-0 w-full h-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-105"
                            onError={() =>
                              setFailedMapThumbs((prev) =>
                                prev[boss.stage] ? prev : { ...prev, [boss.stage]: true }
                              )
                            }
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-[#0e162b] via-[#0e162b]/45 to-black/30" />

                        <div className="relative z-10 h-full p-3 flex flex-col justify-between">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="px-2 py-0.5 rounded-md bg-slate-950/85 border border-white/15 text-[10px] font-bold text-slate-200">
                              {isEn ? boss.arenaLabelEn : boss.arenaLabelVi}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-amber-400 text-stone-950 text-[10px] font-black shadow">
                              {isEn ? boss.goldBadgeEn : boss.goldBadgeVi}
                            </span>
                          </div>

                          <div className="flex items-end gap-2.5">
                            <div
                              className="w-14 h-14 rounded-xl overflow-hidden border-2 shrink-0 bg-slate-950 shadow-lg"
                              style={{ borderColor: boss.accentHex }}
                            >
                              <CharacterPortrait
                                id={boss.bossId}
                                formId={boss.portraitFormId}
                                alt={isEn ? boss.nameEn : boss.nameVi}
                                className="w-full h-full"
                                imgClassName="w-full h-full object-cover object-[50%_18%]"
                              />
                            </div>
                            <div className="min-w-0">
                              <div
                                className="text-[10px] font-black uppercase tracking-wider"
                                style={{ color: boss.accentHex }}
                              >
                                {boss.raidHp.toLocaleString('en-US')} HP · RAID BOSS
                              </div>
                              <h3 className="font-display text-base font-black text-white leading-tight drop-shadow">
                                {isEn ? boss.nameEn : boss.nameVi}
                              </h3>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div
                        title={isEn ? boss.descEn : boss.descVi}
                        className="px-3.5 py-2.5"
                      >
                        <div className="text-[11px] font-bold text-amber-200/95 truncate">
                          {isEn ? boss.epithetEn : boss.epithetVi}
                        </div>
                      </div>
                    </div>

                    <div className="px-3.5 pb-3.5 pt-1 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid={`raid-solo-btn-${boss.bossId}`}
                        onClick={() => handleLaunchRaidBossSolo(boss)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs cursor-pointer whitespace-nowrap shrink-0 shadow"
                      >
                        <Swords className="w-3.5 h-3.5 shrink-0" />
                        <span>{isEn ? 'Solo Raid' : 'Săn Đơn Ngay'}</span>
                      </button>

                      <button
                        type="button"
                        data-testid={`raid-coop-btn-${boss.bossId}`}
                        onClick={() => handleLaunchRaidBossCoop(boss)}
                        className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-amber-400/45 bg-slate-900 hover:bg-amber-400 hover:text-stone-950 text-amber-200 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Users className="w-3.5 h-3.5 shrink-0" />
                        <span>{isEn ? 'Co-op' : 'Tổ Đội'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ================================================================= */}
          {/* SECTION 3: GRAND LINE SAGA — 8-ISLAND STORY CAMPAIGN TOWER        */}
          {/* ================================================================= */}
          {(modesCategory === 'ALL' || modesCategory === 'CAMPAIGN') && (
            <section className="flex flex-col gap-3.5">
              <div className="rounded-2xl border border-amber-400/35 bg-gradient-to-r from-[#0c162c] via-[#111d38] to-[#0c162c] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-2 text-sm font-black uppercase tracking-wider text-amber-300">
                    <Compass className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      {isEn
                        ? 'Grand Line Saga · Conquer 8 Legendary Canon Islands'
                        : 'Chiến Dịch Đại Hải Trình · Vượt 8 Đảo Huyền Thoại'}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-300">
                    {isEn
                      ? `Cleared ${storyProgress.clearedChapters.length}/${GRAND_LINE_SAGA_CHAPTERS.length} Islands`
                      : `Đã vượt ${storyProgress.clearedChapters.length}/${GRAND_LINE_SAGA_CHAPTERS.length} Đảo Huyền Thoại`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {/* 8-Step Visual Progress Dots */}
                  <div className="hidden sm:flex items-center gap-1.5">
                    {GRAND_LINE_SAGA_CHAPTERS.map((ch) => {
                      const st = getStoryChapterStatus(storyProgress, ch.chapterNumber);
                      return (
                        <span
                          key={`prog-dot-${ch.chapterId}`}
                          title={`${ch.chapterNumber}. ${isEn ? ch.titleEn : ch.titleVi}`}
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-black border ${
                            st === 'CLEARED'
                              ? 'bg-emerald-500 text-stone-950 border-emerald-300'
                              : st === 'CURRENT'
                                ? 'bg-amber-400 text-stone-950 border-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.65)]'
                                : 'bg-slate-900 text-slate-500 border-slate-700'
                          }`}
                        >
                          {st === 'CLEARED' ? '✓' : ch.chapterNumber}
                        </span>
                      );
                    })}
                  </div>

                  {(() => {
                    const currentCh =
                      GRAND_LINE_SAGA_CHAPTERS.find(
                        (c) => c.chapterNumber === storyProgress.unlockedUpToChapter
                      ) ?? GRAND_LINE_SAGA_CHAPTERS[0];
                    return (
                      <button
                        type="button"
                        data-testid="saga-continue-current-btn"
                        onClick={() => handleLaunchStoryChapter(currentCh)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-xs cursor-pointer whitespace-nowrap shrink-0 shadow-[0_0_16px_rgba(251,191,36,0.35)]"
                      >
                        <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                        <span>
                          {isEn
                            ? `Play Ch.${currentCh.chapterNumber}: ${currentCh.stage === 'elbaf_yggdrasil' ? 'Elbaf' : currentCh.titleEn}`
                            : `Đánh Đảo 0${currentCh.chapterNumber} Hiện Tại`}
                        </span>
                      </button>
                    );
                  })()}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {GRAND_LINE_SAGA_CHAPTERS.map((ch) => {
                  const status = getStoryChapterStatus(storyProgress, ch.chapterNumber);
                  const isLocked = status === 'LOCKED';
                  const isCleared = status === 'CLEARED';
                  return (
                    <div
                      key={ch.chapterId}
                      data-testid={`saga-chapter-card-${ch.chapterNumber}`}
                      className={`group flex flex-col justify-between rounded-2xl border overflow-hidden transition-all ${
                        status === 'CURRENT'
                          ? 'border-amber-400 ring-1 ring-amber-400/45 bg-[#101a33] shadow-[0_0_24px_rgba(251,191,36,0.18)]'
                          : isCleared
                            ? 'border-emerald-400/45 bg-[#0d172c] hover:border-emerald-300'
                            : 'border-slate-800 bg-[#0b1222]/90 opacity-85'
                      }`}
                    >
                      <div>
                        {/* Island Map Banner + Boss Portrait */}
                        <div className="relative h-32 overflow-hidden border-b border-white/10">
                          <div className="absolute inset-0 bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950" />
                          {!failedMapThumbs[ch.stage] && (
                            <img
                              src={ch.mapBannerUrl}
                              alt={isEn ? ch.titleEn : ch.titleVi}
                              loading="lazy"
                              decoding="async"
                              className={`absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                                isLocked ? 'grayscale-[45%] opacity-60' : 'opacity-85'
                              }`}
                              onError={() =>
                                setFailedMapThumbs((prev) =>
                                  prev[ch.stage] ? prev : { ...prev, [ch.stage]: true }
                                )
                              }
                            />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-[#0d162a] via-[#0d162a]/35 to-black/35" />

                          <div className="relative z-10 h-full p-2.5 flex flex-col justify-between">
                            <div className="flex items-center justify-between gap-1">
                              <span className="px-2 py-0.5 rounded-md bg-slate-950/85 border border-white/15 text-[9.5px] font-black tracking-wide text-slate-200">
                                {isEn ? ch.arcBadgeEn : ch.arcBadgeVi}
                              </span>

                              {isCleared ? (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-emerald-400 text-stone-950 text-[9.5px] font-black shrink-0">
                                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                                  <span>{isEn ? 'Cleared ✓' : 'Đã Vượt ✓'}</span>
                                </span>
                              ) : status === 'CURRENT' ? (
                                <span className="px-2 py-0.5 rounded-md bg-amber-400 text-stone-950 text-[9.5px] font-black shrink-0">
                                  {isEn ? 'Current Chapter' : 'Đảo Hiện Tại'}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/90 border border-slate-700 text-slate-400 text-[9.5px] font-bold shrink-0">
                                  <Lock className="w-2.5 h-2.5" />
                                  <span>{isEn ? 'Locked' : 'Khóa'}</span>
                                </span>
                              )}
                            </div>

                            <div className="flex items-end gap-2">
                              <div
                                className="w-11 h-11 rounded-lg overflow-hidden border-2 shrink-0 bg-slate-950 shadow"
                                style={{ borderColor: ch.accentHex }}
                              >
                                <CharacterPortrait
                                  id={ch.bossId}
                                  formId={ch.bossFormId}
                                  alt={isEn ? ch.bossNameEn : ch.bossNameVi}
                                  className="w-full h-full"
                                  imgClassName="w-full h-full object-cover object-[50%_18%]"
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="text-[10px] font-bold text-amber-300">
                                  {isEn ? ch.difficultyLabelEn : ch.difficultyLabelVi} · +
                                  {ch.rewardGold} {isEn ? 'Gold' : 'Vàng'}
                                </div>
                                <h4 className="font-display text-sm font-black text-white leading-tight drop-shadow">
                                  {isEn ? ch.titleEn : ch.titleVi}
                                </h4>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div
                          title={isEn ? ch.descEn : ch.descVi}
                          className="px-3 py-2 flex items-center justify-between gap-1.5"
                        >
                          <div className="text-[11px] font-bold text-slate-200 truncate">
                            {isEn ? `Boss: ${ch.bossNameEn}` : `Boss: ${ch.bossNameVi}`}
                          </div>
                        </div>
                      </div>

                      <div className="px-3 pb-3">
                        <button
                          type="button"
                          data-testid={`saga-play-btn-${ch.chapterNumber}`}
                          onClick={() => handleLaunchStoryChapter(ch)}
                          className={`w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-black transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            isLocked
                              ? 'bg-slate-900 border border-slate-800 text-slate-500 hover:border-slate-700'
                              : isCleared
                                ? 'bg-emerald-500/20 border border-emerald-400/50 hover:bg-emerald-500 hover:text-stone-950 text-emerald-200'
                                : 'bg-amber-400 hover:bg-amber-300 text-stone-950 shadow'
                          }`}
                        >
                          {isLocked ? (
                            <>
                              <Lock className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {isEn
                                  ? `Clear Ch.${ch.chapterNumber - 1} First`
                                  : `Vượt Đảo 0${ch.chapterNumber - 1} Trước`}
                              </span>
                            </>
                          ) : (
                            <>
                              <Swords className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {isCleared
                                  ? isEn
                                    ? `Replay Ch.${ch.chapterNumber}`
                                    : `Đánh Lại Đảo 0${ch.chapterNumber}`
                                  : isEn
                                    ? `Challenge Ch.${ch.chapterNumber}`
                                    : `Vào Đảo 0${ch.chapterNumber} Ngay`}
                              </span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* ================================================================= */}
          {/* SECTION 4: IMPEL SURVIVAL · CLASSIC OFFLINE · 1-CLICK PRIVATE     */}
          {/* ================================================================= */}
          {(modesCategory === 'ALL' ||
            modesCategory === 'CLASSIC_PRIVATE' ||
            modesCategory === 'SPECIAL') && (
            <section className="flex flex-col gap-3">
              <div className="inline-flex items-center gap-2 text-sm font-black uppercase tracking-wider text-sky-300">
                <Swords className="w-4 h-4 text-sky-400 shrink-0" />
                <span>
                  {isEn
                    ? 'Impel Survival · Classic Practice / 2P Local · 1-Click Private Room'
                    : 'Sinh Tồn Ngục Ngầm · Đấu Tập / 2P Bàn Phím · Phòng Riêng Bạn Bè'}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Card 1: Impel Down Endless Survival */}
                <div
                  data-testid="special-card-impel-survival"
                  className="group flex flex-col justify-between rounded-2xl border border-red-500/40 bg-[#0e1528] overflow-hidden shadow-[0_10px_28px_rgba(0,0,0,0.45)]"
                >
                  <div>
                    <div className="relative h-32 overflow-hidden border-b border-red-500/25">
                      <div className="absolute inset-0 bg-gradient-to-br from-red-950 via-rose-950 to-stone-950" />
                      {!failedMapThumbs.impel_down && (
                        <img
                          src="/assets/maps/map_impel_down.jpg"
                          alt="Impel Down"
                          loading="lazy"
                          decoding="async"
                          className="absolute inset-0 w-full h-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-105"
                          onError={() =>
                            setFailedMapThumbs((prev) => ({ ...prev, impel_down: true }))
                          }
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0e1528] via-[#0e1528]/40 to-black/30" />

                      <div className="relative z-10 h-full p-3 flex flex-col justify-between">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-black uppercase">
                            <Skull className="w-3 h-3 shrink-0" />
                            <span>{isEn ? 'ENDLESS GAUNTLET' : 'SINH TỒN BẤT TẬN'}</span>
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-amber-400 text-stone-950 text-[10px] font-black">
                            {isEn ? '+30% Gold' : '+30% Vàng'}
                          </span>
                        </div>

                        <div className="flex items-end justify-between gap-2">
                          <h3 className="font-display text-lg font-black text-white drop-shadow">
                            {isEn
                              ? 'Impel Down Survival'
                              : 'Địa Ngục Impel Down · Sinh Tồn'}
                          </h3>
                          <div className="flex items-center -space-x-2 shrink-0">
                            <div className="w-10 h-10 rounded-lg overflow-hidden border border-red-400 bg-slate-950">
                              <CharacterPortrait
                                id="magellan_venom"
                                alt="Magellan"
                                className="w-full h-full"
                                imgClassName="w-full h-full object-cover object-[50%_18%]"
                              />
                            </div>
                            <div className="w-10 h-10 rounded-lg overflow-hidden border border-orange-400 bg-slate-950">
                              <CharacterPortrait
                                id="akainu_magma"
                                alt="Akainu"
                                className="w-full h-full"
                                imgClassName="w-full h-full object-cover object-[50%_18%]"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div
                      title={
                        isEn
                          ? 'Descend into Impel Down Level 6 against relentless Yonko-tier wardens & admirals! Recover +25% HP per knockout and see how deep your streak goes.'
                          : 'Phá ngục tầng 6 đối đầu liên hoàn Tổng Giám Ngục Magellan, Đô Đốc Akainu & Tứ Hoàng Râu Đen! Hồi +25% HP mỗi lần hạ địch, thử thách giới hạn sinh tồn.'
                      }
                      className="p-3.5 flex flex-wrap gap-1.5 text-[10.5px] font-bold"
                    >
                      <span className="rounded-lg border border-red-400/35 bg-red-950/45 px-2.5 py-1 text-red-200">
                        ☠️ {isEn ? 'Level 6 Endless' : 'Tầng 6 Vô Tận'}
                      </span>
                      <span className="rounded-lg border border-emerald-400/35 bg-emerald-950/45 px-2.5 py-1 text-emerald-200">
                        ❤️ {isEn ? '+25% HP / KO' : '+25% HP / Hạ Địch'}
                      </span>
                      <span className="rounded-lg border border-amber-400/35 bg-amber-950/45 px-2.5 py-1 text-amber-200">
                        💰 {isEn ? '+30% Bonus Gold' : '+30% Vàng Thưởng'}
                      </span>
                    </div>
                  </div>

                  <div className="px-4 pb-4">
                    <button
                      type="button"
                      data-testid="launch-impel-survival-btn"
                      onClick={handleLaunchImpelSurvival}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:brightness-110 text-white font-black text-xs cursor-pointer whitespace-nowrap shrink-0 shadow"
                    >
                      <Flame className="w-4 h-4 shrink-0" />
                      <span>
                        {isEn ? 'Enter Impel Down Gauntlet' : 'Khiêu Chiến Ngục Impel Down'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Card 2: Classic Offline Modes (VS AI, Arcade, Survival, 2P Local, Training Lab) */}
                <div className="group flex flex-col justify-between rounded-2xl border border-sky-400/35 bg-[#0e1528] overflow-hidden shadow-[0_10px_28px_rgba(0,0,0,0.45)]">
                  <div>
                    <div className="relative h-32 overflow-hidden border-b border-sky-400/20">
                      <div className="absolute inset-0 bg-gradient-to-br from-sky-950 via-blue-950 to-slate-950" />
                      {!failedMapThumbs[stage] && (
                        <img
                          src={`/assets/maps/map_${stage}.jpg`}
                          alt={stageLabel(stage)}
                          loading="lazy"
                          decoding="async"
                          className="absolute inset-0 w-full h-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-105"
                          onError={() =>
                            setFailedMapThumbs((prev) =>
                              prev[stage] ? prev : { ...prev, [stage]: true }
                            )
                          }
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0e1528] via-[#0e1528]/40 to-black/30" />

                      <div className="relative z-10 h-full p-3 flex flex-col justify-between">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-400 text-stone-950 text-[10px] font-black uppercase">
                            <Swords className="w-3 h-3 shrink-0" />
                            <span>{isEn ? 'OFFLINE · NO LOGIN' : 'OFFLINE · CHƠI NGAY'}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setMapPickerOpen(true)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/85 border border-amber-400/45 text-[10px] font-bold text-amber-200 hover:border-amber-300 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <MapPin className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                            <span>{stageLabel(stage)}</span>
                          </button>
                        </div>

                        <div className="flex items-end justify-between gap-2">
                          <h3 className="font-display text-lg font-black text-white drop-shadow">
                            {t('modes.offlineTitle')}
                          </h3>
                          <div className="flex items-center -space-x-2 shrink-0">
                            <div className="w-10 h-10 rounded-lg overflow-hidden border border-sky-400 bg-slate-950">
                              <CharacterPortrait
                                id={p1Id}
                                alt={p1DisplayName}
                                className="w-full h-full"
                                imgClassName="w-full h-full object-cover object-[50%_18%]"
                              />
                            </div>
                            <div className="w-10 h-10 rounded-lg overflow-hidden border border-amber-400 bg-slate-950">
                              <CharacterPortrait
                                id={p2Id}
                                alt={p2DisplayName}
                                className="w-full h-full"
                                imgClassName="w-full h-full object-cover object-[50%_18%]"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 space-y-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            {
                              key: 'VS_AI',
                              modeId: '1p_ai' as const,
                              label: isEn ? 'VS AI' : 'Đấu AI',
                            },
                            {
                              key: 'ARCADE',
                              modeId: '1p_ai' as const,
                              label: isEn ? 'Arcade Ladder' : 'Vượt Ải Arcade',
                            },
                            {
                              key: 'SURVIVAL',
                              modeId: '1p_ai' as const,
                              label: isEn ? 'Survival' : 'Sinh Tồn',
                            },
                            {
                              key: 'LOCAL_2P',
                              modeId: '2p_local' as const,
                              label: isEn ? '2P Local' : '2P Cùng Máy',
                            },
                            {
                              key: 'TRAINING',
                              modeId: 'training' as const,
                              label: isEn ? 'Training Lab' : 'Phòng Tập',
                            },
                          ] as const
                        ).map((m) => {
                          const isSelected =
                            m.modeId === '1p_ai'
                              ? mode === '1p_ai' && offlinePreset === m.key
                              : mode === m.modeId;
                          return (
                            <button
                              key={m.key}
                              type="button"
                              onClick={() => {
                                onSetMode(m.modeId);
                                if (
                                  m.key === 'VS_AI' ||
                                  m.key === 'ARCADE' ||
                                  m.key === 'SURVIVAL'
                                ) {
                                  setOfflinePreset(m.key);
                                  if (m.key === 'ARCADE') onSetDifficulty('warlord');
                                  if (m.key === 'SURVIVAL') onSetDifficulty('yonko');
                                }
                              }}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                                isSelected
                                  ? 'bg-amber-400 text-stone-950'
                                  : 'bg-slate-900 text-slate-300 border border-slate-700 hover:border-slate-500'
                              }`}
                            >
                              {m.label}
                            </button>
                          );
                        })}
                      </div>

                      {mode === '1p_ai' && (
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="text-[11px] text-slate-400 mr-1">AI:</span>
                          {(
                            [
                              { id: 'rookie', label: isEn ? 'Rookie' : 'Tân Binh' },
                              { id: 'warlord', label: isEn ? 'Warlord' : 'Thất Vũ Hải' },
                              { id: 'yonko', label: isEn ? 'Yonko' : 'Tứ Hoàng' },
                            ] as const
                          ).map((d) => (
                            <button
                              key={d.id}
                              type="button"
                              onClick={() => onSetDifficulty(d.id)}
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                                difficulty === d.id
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              {d.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-4 pb-4">
                    <button
                      type="button"
                      onClick={() => {
                        dispatchSpecialModeLaunch({ specialMode: 'NONE' });
                        onStart({
                          teamSize:
                            modesSquadScale === '2v2'
                              ? 2
                              : modesSquadScale === '3v3'
                                ? 3
                                : 1,
                          offlineKind:
                            mode === 'training'
                              ? 'training'
                              : mode === '2p_local'
                                ? 'local_pvp'
                                : offlinePreset === 'ARCADE'
                                  ? 'arcade'
                                  : offlinePreset === 'SURVIVAL'
                                    ? 'survival'
                                    : 'solo_ai',
                        });
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-stone-950 font-black text-xs cursor-pointer whitespace-nowrap shrink-0 shadow"
                    >
                      <Swords className="w-4 h-4 shrink-0" />
                      <span>{t('modes.offlineCta')}</span>
                    </button>
                  </div>
                </div>

                {/* Card 3: 1-Click Private Friend Room (?room=) */}
                <div className="group flex flex-col justify-between rounded-2xl border border-purple-500/40 bg-[#0e1528] overflow-hidden shadow-[0_10px_28px_rgba(0,0,0,0.45)]">
                  <div>
                    <div className="relative h-32 overflow-hidden border-b border-purple-500/25">
                      <div className="absolute inset-0 bg-gradient-to-br from-purple-950 via-indigo-950 to-slate-950" />
                      {!failedMapThumbs.dressrosa && (
                        <img
                          src="/assets/maps/map_dressrosa.jpg"
                          alt="Corrida Colosseum"
                          loading="lazy"
                          decoding="async"
                          className="absolute inset-0 w-full h-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-105"
                          onError={() =>
                            setFailedMapThumbs((prev) => ({ ...prev, dressrosa: true }))
                          }
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0e1528] via-[#0e1528]/40 to-black/30" />

                      <div className="relative z-10 h-full p-3 flex flex-col justify-between">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-500 text-white text-[10px] font-black uppercase">
                            <Users className="w-3 h-3 shrink-0" />
                            <span>{isEn ? 'FRIEND LOBBY' : 'PHÒNG BẠN BÈ'}</span>
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-slate-950/85 border border-purple-400/35 text-[10px] font-bold text-purple-200">
                            1v1 · 2v2 · 5v5
                          </span>
                        </div>

                        <div className="flex items-end justify-between gap-2">
                          <h3 className="font-display text-lg font-black text-white drop-shadow">
                            {t('modes.privateTitle')}
                          </h3>
                          <div className="flex items-center -space-x-2 shrink-0">
                            <div className="w-10 h-10 rounded-lg overflow-hidden border border-purple-400 bg-slate-950">
                              <CharacterPortrait
                                id="law_surgeon"
                                alt="Trafalgar Law"
                                className="w-full h-full"
                                imgClassName="w-full h-full object-cover object-[50%_18%]"
                              />
                            </div>
                            <div className="w-10 h-10 rounded-lg overflow-hidden border border-amber-400 bg-slate-950">
                              <CharacterPortrait
                                id="luffy_post_ts"
                                alt="Luffy"
                                className="w-full h-full"
                                imgClassName="w-full h-full object-cover object-[50%_18%]"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 space-y-2.5">
                      <p
                        title={t('modes.privateDesc')}
                        className="text-[11px] leading-snug text-slate-300 line-clamp-1"
                      >
                        {t('modes.privateDesc')}
                      </p>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1">
                        {(
                          [
                            { id: 'RANKED_1V1' as const, label: '1v1 (3T)' },
                            { id: 'RANKED_1V1_TEAM_RELAY' as const, label: isEn ? '3 Players' : '3 Người' },
                            { id: 'TREASURE_RUSH_2V2' as const, label: '2vs2' },
                            { id: 'RANKED_3V3' as const, label: '5v5 MOBA' },
                          ] as const
                        ).map((rm) => (
                          <button
                            key={rm.id}
                            type="button"
                            onClick={() => setPrivateCreateMode(rm.id)}
                            className={`flex-1 py-1 px-2 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                              privateCreateMode === rm.id
                                ? 'bg-purple-500 text-white'
                                : 'bg-slate-900 border border-slate-700 text-slate-300'
                            }`}
                          >
                            {rm.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={joinCodeInput}
                          onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                          placeholder={t('modes.roomPlaceholder')}
                          maxLength={10}
                          className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (joinCodeInput.trim().length >= 4) {
                              dispatchSpecialModeLaunch({ specialMode: 'NONE' });
                              onJoinPrivateRoom(joinCodeInput.trim());
                              setJoinCodeInput('');
                            }
                          }}
                          className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {t('modes.joinRoom')}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="px-4 pb-4">
                    <button
                      type="button"
                      onClick={() => {
                        dispatchSpecialModeLaunch({ specialMode: 'NONE' });
                        onCreatePrivateRoom(privateCreateMode);
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Share2 className="w-4 h-4 shrink-0" />
                      <span>
                        {t('modes.createRoom')} (
                        {privateCreateMode === 'RANKED_1V1'
                          ? isEn
                            ? '1vs1 · 3 Heroes'
                            : '1vs1 · 3 Tướng'
                          : privateCreateMode === 'RANKED_1V1_TEAM_RELAY'
                            ? isEn
                              ? '3-player team, one by one'
                              : 'Đội 3 người thay phiên'
                            : privateCreateMode === 'TREASURE_RUSH_2V2'
                              ? '2vs2'
                              : '5vs5 MOBA'}
                        )
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Visual 3D Ship Dockyard Access Bar with Framed Ship Artwork */}
          <div className="rounded-2xl border border-amber-400/35 bg-[#0a1224] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-xl border border-amber-300/65 bg-slate-950 shadow-lg">
                <img
                  src={resolveShipArtworkPath(equippedShipEntry)}
                  alt={equippedShipDisplayName}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
                <span className="absolute top-0.5 left-0.5 rounded bg-slate-950/90 border border-amber-300/60 px-1 py-0 font-mono text-[8.5px] font-black text-amber-300">
                  #{equippedShipEntry.powerRankOrder}
                </span>
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-black uppercase tracking-wide text-white">
                  <span>{equippedShipDisplayName}</span>
                  <span className="rounded border border-cyan-400/45 bg-cyan-950/60 px-1.5 py-0.5 font-mono text-[10px] text-cyan-200">
                    Lv.{equippedShipLevel}
                  </span>
                </div>
                <div className="text-[11px] font-semibold text-amber-200/90 truncate">
                  ⚓ {equippedShipDisplayRoleBadge} ·{' '}
                  {isEn ? 'Auto-Fires at 100% Ship Rage' : '100% Nộ Tự Động Khai Hỏa'}
                </div>
              </div>
            </div>

            <button
              type="button"
              data-testid="modes-open-ship-dock-btn"
              onClick={() => {
                onOpenLiveOps(null);
                setShipModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/75 bg-amber-400/20 hover:bg-amber-400 hover:text-stone-950 px-3.5 py-2 text-xs font-black text-amber-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <NavalShipHelmIcon className="w-4 h-4 shrink-0" />
              <span>{isEn ? '3D Ship Dockyard' : 'Xưởng Đóng Thuyền 3D'}</span>
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* VISUAL MAP PICKER MODAL (11 ANIME ARENAS · 16:9 IMAGE CARDS)          */}
      {/* ===================================================================== */}
      {mapPickerOpen && (
        <div
          className="fixed inset-0 z-[125] pointer-events-auto flex items-center justify-center bg-slate-950/92 p-3 sm:p-6"
          onClick={() => setMapPickerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? 'Select Battle Arena' : 'Chọn Đấu Trường'}
        >
          <div
            data-testid="lobby-map-picker-popover"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl max-h-[92vh] rounded-2xl border border-amber-400/50 bg-[#080d1d]/98 shadow-[0_24px_64px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-slate-800/90 flex items-center justify-between gap-3 bg-gradient-to-r from-[#0b1224] via-[#101932] to-[#0b1224]">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-400/50 bg-amber-400/15 text-amber-300">
                  <MapPin className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-display text-sm sm:text-base font-black uppercase tracking-wider text-amber-300 truncate">
                    {isEn
                      ? `Select Battle Arena (${LOBBY_STAGE_LIST.length} Worlds)`
                      : `Chọn Đấu Trường Grand Line (${LOBBY_STAGE_LIST.length} Bản Đồ)`}
                  </h3>
                  <p className="text-[11px] text-slate-400 truncate">
                    {isEn ? 'Current:' : 'Đang chọn:'}{' '}
                    <span className="text-slate-200 font-semibold">{stageLabel(stage)}</span>
                    <span className="hidden sm:inline text-slate-500">
                      {' '}
                      · {isEn ? 'Click any arena for instant 3D switch' : 'Nhấn 1 chạm để chuyển sàn 3D ngay'}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMapPickerOpen(false)}
                aria-label={isEn ? 'Close arena picker' : 'Đóng bảng chọn đấu trường'}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-900 hover:border-amber-400/60 text-xs font-bold text-slate-300 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                <span>{isEn ? 'Close' : 'Đóng'}</span>
              </button>
            </div>

            <div className="p-3.5 overflow-y-auto grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {LOBBY_STAGE_LIST.map((stId) => {
                const selected = stage === stId;
                const meta = LOBBY_STAGE_VISUAL_META[stId];
                const dotColor = STAGE_DOT_COLORS[stId as string] ?? '#fbbf24';
                const thumbFailed = Boolean(failedMapThumbs[stId]);
                const localizedSubtitle = isEn
                  ? meta?.subtitleEn ?? STAGE_SUBTITLES[stId]
                  : STAGE_SUBTITLES[stId];
                const mapArtworkSrc = meta?.artworkPath ?? `/assets/maps/map_${stId}.jpg`;
                return (
                  <button
                    key={stId}
                    type="button"
                    data-testid={`lobby-map-card-${stId}`}
                    onClick={() => {
                      onSetStage(stId);
                      setMapPickerOpen(false);
                    }}
                    title={`${stageLabel(stId)} — ${localizedSubtitle}`}
                    className={`group relative aspect-video w-full rounded-xl overflow-hidden border text-left cursor-pointer transition-all ${
                      selected
                        ? 'border-amber-400 ring-2 ring-amber-400/55 shadow-[0_0_24px_rgba(251,191,36,0.42)]'
                        : 'border-slate-700/85 hover:border-amber-300/75 hover:scale-[1.015]'
                    }`}
                  >
                    <div
                      className={`absolute inset-0 bg-gradient-to-br ${
                        meta?.gradient ?? 'from-slate-800 via-slate-900 to-slate-950'
                      }`}
                    />
                    {thumbFailed && (
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 opacity-35"
                        style={{
                          backgroundImage: `radial-gradient(circle at 75% 25%, ${dotColor}55, transparent 58%)`,
                        }}
                      />
                    )}
                    {!thumbFailed && (
                      <img
                        src={mapArtworkSrc}
                        alt={stageLabel(stId)}
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        onError={() =>
                          setFailedMapThumbs((prev) =>
                            prev[stId] ? prev : { ...prev, [stId]: true }
                          )
                        }
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#040711]/95 via-[#040711]/28 to-black/30" />

                    <div className="relative z-10 h-full p-2.5 flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-1">
                        <span className="inline-flex min-w-0 items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-950/92 border border-white/15 text-[9px] font-bold uppercase tracking-wide text-slate-200">
                          <span
                            className="h-1.5 w-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: dotColor }}
                          />
                          <span className="truncate">
                            {isEn ? meta?.arcPillEn ?? stId : meta?.arcPillVi ?? stId}
                          </span>
                        </span>
                        {selected && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-400 text-stone-950 text-[9px] font-black uppercase tracking-wider shadow-[0_0_12px_rgba(251,191,36,0.75)] shrink-0">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                            <span>{isEn ? 'Active' : 'Đang Chọn'}</span>
                          </span>
                        )}
                      </div>

                      <div>
                        <div
                          className={`text-xs font-black leading-tight truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
                            selected ? 'text-amber-300' : 'text-white group-hover:text-amber-200'
                          }`}
                        >
                          {stageLabel(stId)}
                        </div>
                        <div className="text-[9.5px] leading-snug text-slate-300/90 line-clamp-2 mt-0.5">
                          {localizedSubtitle}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 100,000,000 BERI DEVIL FRUIT & HAKI MASTERY SANCTUM MODAL             */}
      {/* ===================================================================== */}
      {masteryModalOpen && (
        <CharacterMasteryZoneModal
          isOpen={masteryModalOpen}
          initialFighterId={masteryInitialHero}
          profile={profile}
          onClose={() => setMasteryModalOpen(false)}
          onInspectHero={(fid) => onInspectHero(fid)}
          onGoToRanked={() => switchScreen('RANKED')}
        />
      )}

      {/* ===================================================================== */}
      {/* ONE PIECE COMPANION PET & MASCOT SANCTUARY MODAL                      */}
      {/* ===================================================================== */}
      {petModalOpen && (
        <div className="fixed inset-0 z-[120] pointer-events-auto">
          <Suspense fallback={null}>
            <PetSanctuaryModal
              open={petModalOpen}
              onClose={() => setPetModalOpen(false)}
              profile={profile}
              ownedPetIds={ownedPets}
              equippedPetId={equippedPetId}
              petLevels={petLevels}
              busy={petBusy}
              onUnlockPet={(petId, method) => void handleUnlockPet(petId, method)}
              onFeedPet={(petId, currency) => void handleFeedPet(petId, currency)}
              onEquipPet={(petId) => void handleEquipPet(petId)}
              onOpenTopUp={() => {
                setPetModalOpen(false);
                onOpenLiveOps('SHOP_VIP');
              }}
              onOpenEvents={() => {
                setPetModalOpen(false);
                onOpenLiveOps('QUESTS_LOGIN');
              }}
            />
          </Suspense>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 3D PIRATE SHIP DOCKYARD & NAVAL FLEET HANGAR MODAL                     */}
      {/* ===================================================================== */}
      {shipModalOpen && (
        <ShipDockModal
          open={shipModalOpen}
          onClose={() => setShipModalOpen(false)}
          profile={profile}
          activeFighterId={p1Id}
          onOpenTopUp={() => {
            setShipModalOpen(false);
            onOpenLiveOps('SHOP_VIP');
          }}
        />
      )}

      {/* ===================================================================== */}
      {/* ACCOUNT LEVEL (LV. 1-100) & ROAD TO YONKO (> 3 BILLION ฿) HUB MODAL   */}
      {/* ===================================================================== */}
      {accountProgressionOpen && (
        <AccountLevelBountyModal
          open={accountProgressionOpen}
          initialTab={accountProgressionTab}
          onClose={() => setAccountProgressionOpen(false)}
          profile={profile as ProfileWithAccountProgression | null}
          onLaunchStoryIsland={(islandIndex) => {
            const chapter = GRAND_LINE_SAGA_CHAPTERS.find(
              (ch) => ch.chapterNumber === islandIndex
            );
            if (chapter) {
              handleLaunchStoryChapter(chapter);
            } else {
              setModesCategory('CAMPAIGN');
              switchScreen('MODES');
            }
          }}
          onNavigateAction={(action) => {
            switch (action) {
              case 'RANKED':
                switchScreen('RANKED');
                break;
              case 'MODES_STORY':
                setModesCategory('CAMPAIGN');
                switchScreen('MODES');
                break;
              case 'MODES_BOSS':
                setModesCategory('BOSS_RAID');
                switchScreen('MODES');
                break;
              case 'ROSTER':
                switchScreen('FIGHTERS');
                break;
              case 'SHIP_DOCK':
                onOpenLiveOps(null);
                setShipModalOpen(true);
                break;
              case 'QUESTS':
                onOpenLiveOps('QUESTS_LOGIN');
                break;
            }
          }}
        />
      )}

      {/* Sub-Page Interactive Arrow Tour for Modes & Fighters */}
      <SpotlightFeatureTour
        open={Boolean(subTourScope) && !activeLiveOpsModal}
        scope={subTourScope ?? 'MODES'}
        onClose={() => setSubTourScope(null)}
        onQuickStartBot3v3={() => {
          dispatchSpecialModeLaunch({ specialMode: 'NONE' });
          onStartMobaBotDemo?.(selectedMobaMapTheme);
        }}
      />

      {/* Non-blocking Pet Sanctuary Feedback Toast (z-[130] above modal) */}
      {petToast && (
        <div className="fixed top-5 left-1/2 z-[130] -translate-x-1/2 pointer-events-auto">
          <div
            className={`flex items-center gap-3 rounded-xl border px-4 py-2.5 text-xs font-bold shadow-2xl ${
              petToast.isError
                ? 'border-rose-400/70 bg-[#24101c] text-rose-100'
                : 'border-emerald-400/70 bg-[#0d2224] text-emerald-100'
            }`}
          >
            <span>{petToast.message}</span>
            <button
              type="button"
              onClick={() => setPetToast(null)}
              aria-label={isEn ? 'Close notification' : 'Đóng thông báo'}
              className="rounded p-1 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
